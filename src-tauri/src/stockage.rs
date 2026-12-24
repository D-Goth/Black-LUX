use crate::erreurs::{Erreur, Resultat};
use serde::{Serialize, de::DeserializeOwned};
use std::fs;
use std::io::Write;
use std::path::Path;

// [STO-01]
pub fn creer_prive(dossier: &Path) -> Resultat<()> {
    fs::create_dir_all(dossier)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(dossier, fs::Permissions::from_mode(0o700))?;
    }
    Ok(())
}

// [STO-02]
pub fn ecrire_prive(cible: &Path, octets: &[u8]) -> Resultat<()> {
    let parent = cible.parent().ok_or(Erreur::Introuvable)?;
    creer_prive(parent)?;
    let mut temporaire = tempfile::NamedTempFile::new_in(parent)?;
    temporaire.write_all(octets)?;
    temporaire.as_file().sync_all()?;
    temporaire.persist(cible).map_err(|e| e.error)?;
    Ok(())
}

pub fn ecrire_json<T: Serialize>(cible: &Path, valeur: &T) -> Resultat<()> {
    ecrire_prive(cible, &serde_json::to_vec_pretty(valeur)?)
}

// [STO-03]
pub fn lire_json<T: DeserializeOwned + Default>(cible: &Path) -> T {
    let Ok(octets) = fs::read(cible) else {
        return T::default();
    };
    serde_json::from_slice(&octets).unwrap_or_else(|_| {
        let _ = fs::rename(cible, cible.with_extension("json.invalide"));
        T::default()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn un_fichier_abime_est_mis_de_cote() {
        let t = tempfile::tempdir().unwrap();
        let cible = t.path().join("x.json");
        fs::write(&cible, "{abime").unwrap();
        let lu: Vec<u8> = lire_json(&cible);
        assert!(lu.is_empty());
        assert!(t.path().join("x.json.invalide").exists());
    }
}
