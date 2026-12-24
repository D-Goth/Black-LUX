use crate::encodage;
use crate::erreurs::{Erreur, Resultat};
use crate::fichiers::{self, BINAIRES, Ecriture, LIMITE_MO};
use crate::versions::Versions;
use regex::{Captures, Regex, RegexBuilder};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

const PLAFOND: usize = 2000;
const IGNORES: &[&str] = &[
    ".git",
    ".hg",
    ".svn",
    ".venv",
    "__pycache__",
    "node_modules",
    "target",
    "vendor",
];

// [REC-01]
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Requete {
    pub texte: String,
    pub casse: bool,
    pub mot: bool,
    pub regex: bool,
    pub sous_dossiers: bool,
}

#[derive(Debug, Serialize)]
pub struct Occurrence {
    pub ligne: usize,
    pub colonne: usize,
    pub longueur: usize,
    pub avant: String,
    pub trouve: String,
    pub apres: String,
}

#[derive(Debug, Serialize)]
pub struct Trouve {
    pub chemin: PathBuf,
    pub relatif: PathBuf,
    pub empreinte: String,
    pub occurrences: Vec<Occurrence>,
}

#[derive(Debug, Default, Serialize)]
pub struct Trouvailles {
    pub fichiers: Vec<Trouve>,
    pub total: usize,
    pub tronque: bool,
    pub illisibles: usize,
    pub ignores: usize,
}

#[derive(Debug, Deserialize)]
pub struct Cible {
    pub chemin: PathBuf,
    pub empreinte: String,
}

// [REC-02]
#[derive(Default)]
pub struct Tours(AtomicU64);

impl Tours {
    pub fn suivant(&self) -> u64 {
        self.0.fetch_add(1, Ordering::Relaxed) + 1
    }

    pub fn depasse(&self, tour: u64) -> bool {
        self.0.load(Ordering::Relaxed) != tour
    }
}

impl Requete {
    // [REC-03]
    pub fn motif(&self) -> Resultat<Regex> {
        if self.texte.is_empty() {
            return Err(Erreur::Motif);
        }
        let source = if self.regex {
            self.texte.clone()
        } else {
            regex::escape(&self.texte)
        };
        let source = if self.mot {
            format!(r"\b{{start-half}}(?:{source})\b{{end-half}}")
        } else {
            source
        };
        RegexBuilder::new(&source)
            .case_insensitive(!self.casse)
            .multi_line(true)
            .build()
            .map_err(|_| Erreur::Motif)
    }
}

// [REC-04]
pub fn chercher(
    racine: &Path,
    requete: &Requete,
    depasse: &dyn Fn() -> bool,
) -> Resultat<Option<Trouvailles>> {
    let motif = requete.motif()?;
    let mut resultat = Trouvailles::default();
    let mut pile = vec![racine.to_path_buf()];
    fs::read_dir(racine)?;
    while let Some(dossier) = pile.pop() {
        let Ok(lecture) = fs::read_dir(&dossier) else {
            resultat.illisibles += 1;
            continue;
        };
        let mut entrees: Vec<_> = lecture.flatten().collect();
        entrees.sort_by_cached_key(|e| e.file_name().to_string_lossy().to_lowercase());
        let mut sous = Vec::new();
        for entree in entrees {
            if depasse() {
                return Ok(None);
            }
            let Ok(genre) = entree.file_type() else {
                continue;
            };
            let chemin = entree.path();
            if genre.is_dir() {
                if entree
                    .file_name()
                    .to_str()
                    .is_some_and(|n| IGNORES.contains(&n))
                {
                    resultat.ignores += 1;
                } else if requete.sous_dossiers {
                    sous.push(chemin);
                }
            } else if genre.is_file() && !binaire(&chemin) {
                match examiner(racine, &chemin, &motif, PLAFOND - resultat.total) {
                    Ok(Some((trouve, reste))) => {
                        resultat.total += trouve.occurrences.len();
                        resultat.fichiers.push(trouve);
                        if reste {
                            resultat.tronque = true;
                            return Ok(Some(resultat));
                        }
                    }
                    Ok(None) | Err(Erreur::Binaire) => {}
                    Err(_) => resultat.illisibles += 1,
                }
            }
        }
        pile.extend(sous.into_iter().rev());
    }
    Ok(Some(resultat))
}

fn binaire(chemin: &Path) -> bool {
    chemin.to_str().is_none()
        || chemin
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| BINAIRES.contains(&e.to_ascii_lowercase().as_str()))
}

// [REC-05]
fn examiner(
    racine: &Path,
    chemin: &Path,
    motif: &Regex,
    place: usize,
) -> Resultat<Option<(Trouve, bool)>> {
    let document = fichiers::lire(chemin)?;
    let texte = document.texte.as_str();
    let mut occurrences = Vec::new();
    let mut reste = false;
    let mut ligne = 1;
    let mut debut = 0;
    for m in motif.find_iter(texte).filter(|m| !m.is_empty()) {
        if occurrences.len() == place {
            reste = true;
            break;
        }
        let passe = &texte[debut..m.start()];
        ligne += passe.matches('\n').count();
        debut += passe.rfind('\n').map_or(0, |i| i + 1);
        let fin = texte[m.start()..]
            .find('\n')
            .map_or(texte.len(), |i| m.start() + i);
        let avant = &texte[debut..m.start()];
        occurrences.push(Occurrence {
            ligne,
            colonne: utf16(avant),
            longueur: utf16(m.as_str()),
            avant: fin_de(avant.trim_start(), 50),
            trouve: debut_de(&texte[m.start()..m.end().min(fin)], 200),
            apres: debut_de(&texte[m.end().min(fin)..fin], 150),
        });
    }
    if occurrences.is_empty() && !reste {
        return Ok(None);
    }
    Ok(Some((
        Trouve {
            chemin: chemin.to_path_buf(),
            relatif: chemin.strip_prefix(racine).unwrap_or(chemin).to_path_buf(),
            empreinte: document.empreinte,
            occurrences,
        },
        reste,
    )))
}

fn utf16(texte: &str) -> usize {
    texte.encode_utf16().count()
}

fn debut_de(texte: &str, maximum: usize) -> String {
    texte.chars().take(maximum).collect()
}

fn fin_de(texte: &str, maximum: usize) -> String {
    let trop = texte.chars().count().saturating_sub(maximum);
    let coupe: String = texte.chars().skip(trop).collect();
    if trop > 0 {
        format!("…{coupe}")
    } else {
        coupe
    }
}

// [REC-06]
fn developper(modele: &str, captures: &Captures<'_>, sortie: &mut String) {
    let mut signes = modele.chars().peekable();
    while let Some(c) = signes.next() {
        match (c, signes.peek().copied()) {
            ('\\', Some(s @ ('n' | 't' | '\\'))) => {
                signes.next();
                sortie.push(match s {
                    'n' => '\n',
                    't' => '\t',
                    autre => autre,
                });
            }
            ('$', Some('$')) => {
                signes.next();
                sortie.push('$');
            }
            ('$', Some('&')) => {
                signes.next();
                sortie.push_str(&captures[0]);
            }
            ('$', Some(s))
                if s.to_digit(10)
                    .is_some_and(|n| (n as usize) < captures.len()) =>
            {
                signes.next();
                let rang = s.to_digit(10).unwrap_or(0) as usize;
                sortie.push_str(captures.get(rang).map_or("", |g| g.as_str()));
            }
            _ => sortie.push(c),
        }
    }
}

// [REC-07]
pub fn remplacer(
    chemin: &Path,
    empreinte: &str,
    motif: &Regex,
    modele: bool,
    remplacement: &str,
    versions: &Versions,
) -> Resultat<usize> {
    let document = fichiers::lire(chemin)?;
    if document.empreinte != empreinte {
        return Err(Erreur::Change);
    }
    if document.mixtes {
        return Err(Erreur::Mixtes);
    }
    let texte = document.texte.as_str();
    let mut sortie = String::with_capacity(texte.len());
    let mut fin = 0;
    let mut nombre = 0;
    for captures in motif.captures_iter(texte) {
        let Some(m) = captures.get(0).filter(|m| !m.is_empty()) else {
            continue;
        };
        sortie.push_str(&texte[fin..m.start()]);
        if modele {
            developper(remplacement, &captures, &mut sortie);
        } else {
            sortie.push_str(remplacement);
        }
        fin = m.end();
        nombre += 1;
    }
    sortie.push_str(&texte[fin..]);
    if sortie == texte {
        return Ok(0);
    }
    if sortie.len() as u64 > LIMITE_MO * 1_048_576 {
        return Err(Erreur::TropGros(LIMITE_MO));
    }
    let octets = encodage::encoder(&sortie, document.encodage, document.fins)?;
    match fichiers::enregistrer(chemin, &octets, Some(empreinte), versions)? {
        Ecriture::Enregistre { .. } => Ok(nombre),
        Ecriture::Conflit => Err(Erreur::Change),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn requete(texte: &str) -> Requete {
        Requete {
            texte: texte.into(),
            sous_dossiers: true,
            ..Requete::default()
        }
    }

    fn decor() -> (tempfile::TempDir, PathBuf, Versions) {
        let t = tempfile::tempdir().unwrap();
        let r = t.path().join("site");
        fs::create_dir_all(r.join("sous")).unwrap();
        fs::create_dir_all(r.join("node_modules")).unwrap();
        fs::write(r.join("a.txt"), "é😀 port 80\nPort 80 et port 8080\n").unwrap();
        fs::write(r.join("sous/b.conf"), b"caf\xe9 port\r\nport\r\n").unwrap();
        fs::write(r.join("node_modules/c.txt"), "port").unwrap();
        fs::write(r.join("d.dat"), b"port\0").unwrap();
        let v = Versions::new(t.path().join("versions"));
        (t, r, v)
    }

    fn cherche(r: &Path, q: &Requete) -> Trouvailles {
        chercher(r, q, &|| false).unwrap().unwrap()
    }

    #[test]
    fn trouve_avec_la_bonne_position() {
        let (_t, r, _v) = decor();
        let t = cherche(&r, &requete("port"));
        assert_eq!((t.total, t.fichiers.len(), t.ignores), (5, 2, 1));
        let o = &t.fichiers[0].occurrences;
        assert_eq!((o[0].ligne, o[0].colonne, o[0].longueur), (1, 4, 4));
        assert_eq!((o[2].ligne, o[2].colonne), (2, 11));
        assert_eq!(o[2].avant, "Port 80 et ");
    }

    #[test]
    fn respecte_les_options() {
        let (_t, r, _v) = decor();
        let casse = Requete {
            casse: true,
            ..requete("Port")
        };
        assert_eq!(cherche(&r, &casse).total, 1);
        let mot = Requete {
            mot: true,
            ..requete("80")
        };
        assert_eq!(cherche(&r, &mot).total, 2);
        let plat = Requete {
            sous_dossiers: false,
            ..requete("port")
        };
        assert_eq!(cherche(&r, &plat).total, 3);
        assert_eq!(cherche(&r, &requete("p.rt")).total, 0);
    }

    #[test]
    fn refuse_un_motif_invalide_ou_vide() {
        let faux = Requete {
            regex: true,
            ..requete("(")
        };
        assert!(matches!(faux.motif(), Err(Erreur::Motif)));
        assert!(matches!(requete("").motif(), Err(Erreur::Motif)));
    }

    #[test]
    fn s_arrete_si_une_autre_recherche_commence() {
        let (_t, r, _v) = decor();
        assert!(chercher(&r, &requete("port"), &|| true).unwrap().is_none());
    }

    #[test]
    fn signale_une_liste_tronquee() {
        let (_t, r, _v) = decor();
        fs::write(r.join("a.txt"), "x ".repeat(PLAFOND + 1)).unwrap();
        let t = cherche(&r, &requete("x"));
        assert_eq!((t.total, t.tronque), (PLAFOND, true));
    }

    #[test]
    fn remplace_sans_toucher_encodage_ni_fins_de_ligne() {
        let (_t, r, v) = decor();
        let f = r.join("sous/b.conf");
        let e = fichiers::empreinte(&f).unwrap();
        let m = requete("port").motif().unwrap();
        assert_eq!(remplacer(&f, &e, &m, false, "$1é", &v).unwrap(), 2);
        assert_eq!(fs::read(&f).unwrap(), b"caf\xe9 $1\xe9\r\n$1\xe9\r\n");
        assert_eq!(v.lister(&f).unwrap().len(), 1);
    }

    #[test]
    fn remplace_avec_les_groupes_captures() {
        let (_t, r, v) = decor();
        let f = r.join("a.txt");
        let e = fichiers::empreinte(&f).unwrap();
        let q = Requete {
            regex: true,
            casse: true,
            ..requete(r"port (\d+)")
        };
        let n = remplacer(&f, &e, &q.motif().unwrap(), true, r"$1abc $$ [$&] $7", &v);
        assert_eq!(n.unwrap(), 2);
        assert_eq!(
            fs::read_to_string(&f).unwrap(),
            "é😀 80abc $ [port 80] $7\nPort 80 et 8080abc $ [port 8080] $7\n"
        );
    }

    #[test]
    fn refuse_un_fichier_change_ou_aux_fins_melangees() {
        let (_t, r, v) = decor();
        let f = r.join("a.txt");
        let m = requete("port").motif().unwrap();
        assert!(matches!(
            remplacer(&f, "0-0", &m, false, "x", &v),
            Err(Erreur::Change)
        ));
        fs::write(&f, "port\r\nport\n").unwrap();
        let e = fichiers::empreinte(&f).unwrap();
        assert!(matches!(
            remplacer(&f, &e, &m, false, "x", &v),
            Err(Erreur::Mixtes)
        ));
        assert_eq!(fs::read(&f).unwrap(), b"port\r\nport\n");
    }

    #[cfg(unix)]
    #[test]
    fn ne_suit_pas_les_liens() {
        let (t, r, _v) = decor();
        fs::write(t.path().join("secret.txt"), "port").unwrap();
        std::os::unix::fs::symlink(t.path().join("secret.txt"), r.join("lien.txt")).unwrap();
        std::os::unix::fs::symlink(&r, r.join("boucle")).unwrap();
        assert_eq!(cherche(&r, &requete("port")).total, 5);
    }
}
