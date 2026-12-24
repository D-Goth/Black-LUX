use crate::encodage::{self, Encodage, Fins};
use crate::erreurs::{Erreur, Resultat};
use crate::versions::Versions;
use serde::Serialize;
use std::fs::{self, Metadata};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

pub const LIMITE_MO: u64 = 20;

// [FIC-01]
pub const BINAIRES: &[&str] = &[
    "7z", "a", "avi", "avif", "bin", "bmp", "bz2", "class", "db", "deb", "dll", "doc", "docx",
    "exe", "flac", "gif", "gz", "heic", "ico", "iso", "jar", "jpeg", "jpg", "lib", "m4a", "mkv",
    "mov", "mp3", "mp4", "msi", "o", "odp", "ods", "odt", "ogg", "otf", "pdb", "pdf", "png", "ppt",
    "pptx", "pyc", "rar", "rlib", "rmeta", "rpm", "so", "sqlite", "tar", "tgz", "ttf", "wav",
    "webm", "webp", "woff", "woff2", "xls", "xlsx", "xz", "zip", "zst",
];

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub chemin: PathBuf,
    pub nom: String,
    pub dossier: PathBuf,
    pub texte: String,
    pub encodage: Encodage,
    pub fins: Fins,
    pub mixtes: bool,
    pub empreinte: String,
    pub lecture_seule: bool,
}

#[derive(Debug, Serialize)]
pub struct Entree {
    pub nom: String,
    pub chemin: PathBuf,
}

#[derive(Debug, Default, Serialize)]
pub struct Contenu {
    pub dossiers: Vec<Entree>,
    pub fichiers: Vec<Entree>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "etat", rename_all = "camelCase")]
pub enum Ecriture {
    Enregistre { empreinte: String },
    Conflit,
}

// [FIC-02]
fn empreinte_de(meta: &Metadata) -> String {
    let date = meta
        .modified()
        .ok()
        .and_then(|d| d.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_nanos());
    format!("{}-{date}", meta.len())
}

pub fn empreinte(chemin: &Path) -> Resultat<String> {
    Ok(empreinte_de(&fs::metadata(chemin)?))
}

pub fn nom_de(chemin: &Path) -> String {
    chemin
        .file_name()
        .unwrap_or(chemin.as_os_str())
        .to_string_lossy()
        .into_owned()
}

// [FIC-03]
pub fn lire(chemin: &Path) -> Resultat<Document> {
    let meta = fs::metadata(chemin)?;
    if !meta.is_file() {
        return Err(Erreur::PasUnFichier);
    }
    if meta.len() > LIMITE_MO * 1_048_576 {
        return Err(Erreur::TropGros(LIMITE_MO));
    }
    let d = encodage::decoder(&fs::read(chemin)?)?;
    Ok(Document {
        nom: nom_de(chemin),
        dossier: chemin.parent().unwrap_or(chemin).to_path_buf(),
        chemin: chemin.to_path_buf(),
        texte: d.texte,
        encodage: d.encodage,
        fins: d.fins,
        mixtes: d.mixtes,
        empreinte: empreinte_de(&meta),
        lecture_seule: meta.permissions().readonly(),
    })
}

// [FIC-04]
pub fn lister(dossier: &Path) -> Resultat<Contenu> {
    let mut contenu = Contenu::default();
    for entree in fs::read_dir(dossier)?.flatten() {
        let chemin = entree.path();
        let Some(nom) = chemin.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        let element = Entree {
            nom: nom.to_owned(),
            chemin: chemin.clone(),
        };
        let Ok(meta) = fs::metadata(&chemin) else {
            continue;
        };
        if meta.is_dir() {
            contenu.dossiers.push(element);
        } else if meta.is_file() {
            let extension = chemin
                .extension()
                .and_then(|e| e.to_str())
                .map(str::to_ascii_lowercase);
            if !extension.is_some_and(|e| BINAIRES.contains(&e.as_str())) {
                contenu.fichiers.push(element);
            }
        }
    }
    for liste in [&mut contenu.dossiers, &mut contenu.fichiers] {
        liste.sort_by_cached_key(|e| e.nom.to_lowercase());
    }
    Ok(contenu)
}

// [FIC-05]
pub fn enregistrer(
    chemin: &Path,
    octets: &[u8],
    attendue: Option<&str>,
    versions: &Versions,
) -> Resultat<Ecriture> {
    match fs::metadata(chemin) {
        Ok(meta) => {
            if !meta.is_file() {
                return Err(Erreur::PasUnFichier);
            }
            if attendue.is_some_and(|a| a != empreinte_de(&meta)) {
                return Ok(Ecriture::Conflit);
            }
            if meta.permissions().readonly() {
                return Err(Erreur::Droits);
            }
            if meta.len() <= LIMITE_MO * 1_048_576 {
                versions.garder(chemin, &fs::read(chemin)?)?;
            }
            remplacer(chemin, octets, &meta)?;
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            if attendue.is_some() {
                return Ok(Ecriture::Conflit);
            }
            let mut fichier = fs::File::create_new(chemin)?;
            fichier.write_all(octets)?;
            fichier.sync_all()?;
        }
        Err(e) => return Err(e.into()),
    }
    Ok(Ecriture::Enregistre {
        empreinte: empreinte(chemin)?,
    })
}

// [FIC-06]
fn remplacer(chemin: &Path, octets: &[u8], meta: &Metadata) -> Resultat<()> {
    if let Some(temporaire) = preparer(chemin, octets, meta)
        && temporaire.persist(chemin).is_ok()
    {
        return Ok(());
    }
    let mut fichier = fs::OpenOptions::new()
        .write(true)
        .truncate(true)
        .open(chemin)?;
    fichier.write_all(octets)?;
    fichier.sync_all()?;
    Ok(())
}

fn preparer(chemin: &Path, octets: &[u8], meta: &Metadata) -> Option<tempfile::NamedTempFile> {
    let mut temporaire = tempfile::Builder::new()
        .prefix(".black-lux-")
        .tempfile_in(chemin.parent()?)
        .ok()?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        if meta.nlink() > 1 {
            return None;
        }
        let neuf = temporaire.as_file().metadata().ok()?;
        if (neuf.uid(), neuf.gid()) != (meta.uid(), meta.gid()) {
            std::os::unix::fs::chown(temporaire.path(), Some(meta.uid()), Some(meta.gid())).ok()?;
        }
    }
    temporaire.write_all(octets).ok()?;
    temporaire
        .as_file()
        .set_permissions(meta.permissions())
        .ok()?;
    temporaire.as_file().sync_all().ok()?;
    Some(temporaire)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn decor(texte: &str) -> (tempfile::TempDir, PathBuf, Versions) {
        let t = tempfile::tempdir().unwrap();
        let f = t.path().join("a.conf");
        fs::write(&f, texte).unwrap();
        let v = Versions::new(t.path().join("versions"));
        (t, f, v)
    }

    #[test]
    fn enregistre_et_garde_l_ancienne_version() {
        let (_t, f, v) = decor("avant");
        let e = empreinte(&f).unwrap();
        assert!(matches!(
            enregistrer(&f, b"apres", Some(&e), &v).unwrap(),
            Ecriture::Enregistre { .. }
        ));
        assert_eq!(fs::read(&f).unwrap(), b"apres");
        let liste = v.lister(&f).unwrap();
        assert_eq!(v.lire(&f, liste[0].id).unwrap(), b"avant");
    }

    #[test]
    fn detecte_une_modification_exterieure() {
        let (_t, f, v) = decor("avant");
        let e = empreinte(&f).unwrap();
        fs::write(&f, "changé ailleurs").unwrap();
        assert_eq!(
            enregistrer(&f, b"moi", Some(&e), &v).unwrap(),
            Ecriture::Conflit
        );
        assert_eq!(fs::read_to_string(&f).unwrap(), "changé ailleurs");
    }

    #[test]
    fn un_fichier_supprime_ailleurs_est_un_conflit() {
        let (_t, f, v) = decor("avant");
        let e = empreinte(&f).unwrap();
        fs::remove_file(&f).unwrap();
        assert_eq!(
            enregistrer(&f, b"moi", Some(&e), &v).unwrap(),
            Ecriture::Conflit
        );
    }

    #[cfg(unix)]
    #[test]
    fn conserve_les_droits_du_fichier() {
        use std::os::unix::fs::PermissionsExt;
        let (_t, f, v) = decor("#!/bin/sh");
        fs::set_permissions(&f, fs::Permissions::from_mode(0o751)).unwrap();
        enregistrer(&f, b"#!/bin/bash", None, &v).unwrap();
        let mode = fs::metadata(&f).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o751);
    }

    #[cfg(unix)]
    #[test]
    fn conserve_les_liens_physiques() {
        let (t, f, v) = decor("avant");
        let jumeau = t.path().join("jumeau");
        fs::hard_link(&f, &jumeau).unwrap();
        enregistrer(&f, b"apres", None, &v).unwrap();
        assert_eq!(fs::read(&jumeau).unwrap(), b"apres");
    }

    #[test]
    fn liste_sans_les_binaires() {
        let (t, _f, _v) = decor("x");
        fs::write(t.path().join("image.PNG"), "x").unwrap();
        fs::write(t.path().join(".htaccess"), "x").unwrap();
        fs::create_dir(t.path().join("sous")).unwrap();
        let c = lister(t.path()).unwrap();
        let noms: Vec<_> = c.fichiers.iter().map(|e| e.nom.as_str()).collect();
        assert_eq!(noms, [".htaccess", "a.conf"]);
        assert_eq!(c.dossiers[0].nom, "sous");
    }
}
