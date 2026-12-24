use crate::erreurs::Resultat;
use crate::stockage;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAXIMUM: usize = 20;

// [VER-01]
pub struct Versions {
    racine: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
pub struct Version {
    pub id: u64,
    pub taille: u64,
}

impl Versions {
    pub fn new(racine: PathBuf) -> Self {
        Self { racine }
    }

    // [VER-02]
    fn dossier(&self, chemin: &Path) -> PathBuf {
        let condense = Sha256::digest(chemin.as_os_str().as_encoded_bytes());
        let nom: String = condense.iter().map(|o| format!("{o:02x}")).collect();
        self.racine.join(nom)
    }

    // [VER-03]
    pub fn garder(&self, chemin: &Path, octets: &[u8]) -> Resultat<()> {
        let dossier = self.dossier(chemin);
        let existantes = self.lister(chemin)?;
        if let Some(derniere) = existantes.first()
            && fs::read(dossier.join(derniere.id.to_string())).is_ok_and(|d| d == octets)
        {
            return Ok(());
        }
        let maintenant = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX));
        let id = existantes
            .first()
            .map_or(maintenant, |d| maintenant.max(d.id + 1));
        stockage::creer_prive(&self.racine)?;
        stockage::ecrire_prive(&dossier.join(id.to_string()), octets)?;
        for ancienne in existantes.iter().skip(MAXIMUM - 1) {
            let _ = fs::remove_file(dossier.join(ancienne.id.to_string()));
        }
        Ok(())
    }

    // [VER-04]
    pub fn lister(&self, chemin: &Path) -> Resultat<Vec<Version>> {
        let dossier = self.dossier(chemin);
        if !dossier.is_dir() {
            return Ok(Vec::new());
        }
        let mut liste: Vec<Version> = fs::read_dir(dossier)?
            .flatten()
            .filter_map(|e| {
                Some(Version {
                    id: e.file_name().to_str()?.parse().ok()?,
                    taille: e.metadata().ok()?.len(),
                })
            })
            .collect();
        liste.sort_by_key(|v| std::cmp::Reverse(v.id));
        Ok(liste)
    }

    pub fn lire(&self, chemin: &Path, id: u64) -> Resultat<Vec<u8>> {
        Ok(fs::read(self.dossier(chemin).join(id.to_string()))?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn garde_les_vingt_dernieres_sans_doublon() {
        let t = tempfile::tempdir().unwrap();
        let v = Versions::new(t.path().join("versions"));
        let f = Path::new("/etc/exemple.conf");
        for i in 0..25 {
            v.garder(f, format!("v{i}").as_bytes()).unwrap();
            v.garder(f, format!("v{i}").as_bytes()).unwrap();
        }
        let liste = v.lister(f).unwrap();
        assert_eq!(liste.len(), MAXIMUM);
        assert_eq!(v.lire(f, liste[0].id).unwrap(), b"v24");
        assert_eq!(v.lire(f, liste[19].id).unwrap(), b"v5");
    }
}
