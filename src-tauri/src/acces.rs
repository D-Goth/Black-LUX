use crate::erreurs::{Erreur, Resultat};
use crate::stockage;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

// [ACC-01]
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Droits {
    pub dossiers: BTreeSet<PathBuf>,
    pub fichiers: BTreeSet<PathBuf>,
}

pub struct Acces {
    droits: Mutex<Droits>,
    registre: PathBuf,
}

#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize)]
pub struct Ouvertures {
    pub dossiers: Vec<PathBuf>,
    pub fichiers: Vec<PathBuf>,
}

impl Acces {
    // [ACC-02]
    pub fn charger(registre: PathBuf) -> Self {
        let mut droits: Droits = stockage::lire_json(&registre);
        droits.dossiers.retain(|d| d.is_dir());
        droits.fichiers.retain(|f| f.is_file());
        Self {
            droits: Mutex::new(droits),
            registre,
        }
    }

    fn droits(&self) -> MutexGuard<'_, Droits> {
        self.droits.lock().unwrap_or_else(PoisonError::into_inner)
    }

    // [ACC-03]
    pub fn autoriser(&self, chemins: &[PathBuf]) -> Resultat<Ouvertures> {
        let mut ouvertures = Ouvertures::default();
        let mut droits = self.droits();
        for chemin in chemins {
            let Ok(reel) = dunce::canonicalize(chemin) else {
                continue;
            };
            if reel.to_str().is_none() {
                continue;
            }
            if reel.is_dir() {
                droits.dossiers.insert(reel.clone());
                ouvertures.dossiers.push(reel);
            } else if reel.is_file() {
                if !couvert(&droits, &reel) {
                    droits.fichiers.insert(reel.clone());
                }
                ouvertures.fichiers.push(reel);
            }
        }
        stockage::ecrire_json(&self.registre, &*droits)?;
        Ok(ouvertures)
    }

    // [ACC-04]
    pub fn verifier(&self, chemin: &Path) -> Resultat<PathBuf> {
        let reel = dunce::canonicalize(chemin)?;
        if couvert(&self.droits(), &reel) {
            Ok(reel)
        } else {
            Err(Erreur::AccesRefuse)
        }
    }

    // [ACC-05]
    pub fn retirer(&self, chemin: &Path) -> Resultat<()> {
        let mut droits = self.droits();
        droits.dossiers.remove(chemin);
        droits.fichiers.remove(chemin);
        stockage::ecrire_json(&self.registre, &*droits)
    }

    pub fn liste(&self) -> Ouvertures {
        let droits = self.droits();
        Ouvertures {
            dossiers: droits.dossiers.iter().cloned().collect(),
            fichiers: droits.fichiers.iter().cloned().collect(),
        }
    }
}

fn couvert(droits: &Droits, reel: &Path) -> bool {
    droits.fichiers.contains(reel) || droits.dossiers.iter().any(|d| reel.starts_with(d))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn decor() -> (tempfile::TempDir, Acces, PathBuf) {
        let t = tempfile::tempdir().unwrap();
        let base = dunce::canonicalize(t.path()).unwrap();
        fs::create_dir(base.join("ouvert")).unwrap();
        fs::write(base.join("ouvert/a.txt"), "a").unwrap();
        fs::write(base.join("secret.txt"), "s").unwrap();
        let acces = Acces::charger(base.join("acces.json"));
        (t, acces, base)
    }

    #[test]
    fn refuse_tout_par_defaut() {
        let (_t, acces, base) = decor();
        assert!(matches!(
            acces.verifier(&base.join("secret.txt")),
            Err(Erreur::AccesRefuse)
        ));
    }

    #[test]
    fn refuse_la_remontee_de_dossier() {
        let (_t, acces, base) = decor();
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        assert!(acces.verifier(&base.join("ouvert/a.txt")).is_ok());
        assert!(matches!(
            acces.verifier(&base.join("ouvert/../secret.txt")),
            Err(Erreur::AccesRefuse)
        ));
    }

    #[test]
    fn refuse_un_dossier_au_prefixe_semblable() {
        let (_t, acces, base) = decor();
        fs::create_dir(base.join("ouvert-prive")).unwrap();
        fs::write(base.join("ouvert-prive/b.txt"), "b").unwrap();
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        assert!(acces.verifier(&base.join("ouvert-prive/b.txt")).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn refuse_un_lien_qui_sort_du_dossier() {
        let (_t, acces, base) = decor();
        std::os::unix::fs::symlink(base.join("secret.txt"), base.join("ouvert/lien")).unwrap();
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        assert!(matches!(
            acces.verifier(&base.join("ouvert/lien")),
            Err(Erreur::AccesRefuse)
        ));
    }

    #[test]
    fn oublie_un_dossier_ferme() {
        let (_t, acces, base) = decor();
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        acces.retirer(&base.join("ouvert")).unwrap();
        assert!(acces.verifier(&base.join("ouvert/a.txt")).is_err());
        let relu = Acces::charger(base.join("acces.json"));
        assert_eq!(relu.liste(), Ouvertures::default());
    }
}
