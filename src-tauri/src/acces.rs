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
    pub epingles: BTreeSet<PathBuf>,
}

pub struct Acces {
    droits: Mutex<Droits>,
    fermes: Mutex<BTreeSet<PathBuf>>,
    memoire: Mutex<Memoire>,
    registre: PathBuf,
}

// [ACC-08]
struct Memoire {
    recents: bool,
    brouillons: BTreeSet<PathBuf>,
}

#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize)]
pub struct Ouvertures {
    pub dossiers: Vec<PathBuf>,
    pub fichiers: Vec<PathBuf>,
}

impl Acces {
    // [ACC-02]
    pub fn charger(registre: PathBuf, recents: bool) -> Self {
        let mut droits: Droits = stockage::lire_json(&registre);
        droits.dossiers.retain(|d| d.is_dir());
        droits.fichiers.retain(|f| f.is_file());
        Self {
            memoire: Mutex::new(Memoire {
                recents,
                brouillons: droits.fichiers.clone(),
            }),
            droits: Mutex::new(droits),
            fermes: Mutex::default(),
            registre,
        }
    }

    fn droits(&self) -> MutexGuard<'_, Droits> {
        self.droits.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn memoire(&self) -> MutexGuard<'_, Memoire> {
        self.memoire.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn garder(&self, droits: &Droits) -> Resultat<()> {
        let memoire = self.memoire();
        if memoire.recents {
            return stockage::ecrire_json(&self.registre, droits);
        }
        let reduits = Droits {
            dossiers: BTreeSet::new(),
            fichiers: memoire
                .brouillons
                .iter()
                .filter(|f| couvert(droits, f))
                .cloned()
                .collect(),
            epingles: droits.epingles.clone(),
        };
        stockage::ecrire_json(&self.registre, &reduits)
    }

    pub fn retenir(&self, recents: bool) -> Resultat<()> {
        let droits = self.droits();
        if std::mem::replace(&mut self.memoire().recents, recents) == recents {
            return Ok(());
        }
        self.garder(&droits)
    }

    pub fn brouillons(&self, chemins: BTreeSet<PathBuf>) -> Resultat<()> {
        let droits = self.droits();
        let mut memoire = self.memoire();
        if memoire.brouillons == chemins {
            return Ok(());
        }
        memoire.brouillons = chemins;
        let recents = memoire.recents;
        drop(memoire);
        if recents {
            Ok(())
        } else {
            self.garder(&droits)
        }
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
        self.garder(&droits)?;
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

    // [ACC-07]
    pub fn epingler(&self, chemin: &Path) -> Resultat<()> {
        self.verifier(chemin)?;
        let mut droits = self.droits();
        droits.fichiers.remove(chemin);
        droits.epingles.insert(chemin.to_path_buf());
        self.garder(&droits)
    }

    pub fn detacher(&self, chemin: &Path) -> Resultat<()> {
        let mut droits = self.droits();
        droits.epingles.remove(chemin);
        self.garder(&droits)
    }

    pub fn epingles(&self) -> Vec<PathBuf> {
        self.droits().epingles.iter().cloned().collect()
    }

    // [ACC-05]
    pub fn retirer(&self, chemin: &Path) -> Resultat<()> {
        let mut droits = self.droits();
        droits.dossiers.remove(chemin);
        if droits.fichiers.remove(chemin) {
            self.fermes().insert(chemin.to_path_buf());
        }
        self.garder(&droits)
    }

    fn fermes(&self) -> MutexGuard<'_, BTreeSet<PathBuf>> {
        self.fermes.lock().unwrap_or_else(PoisonError::into_inner)
    }

    // [ACC-06]
    pub fn rouvrir(&self, chemin: &Path) -> Resultat<()> {
        if !self.fermes().remove(chemin) {
            return Err(Erreur::AccesRefuse);
        }
        self.autoriser(&[chemin.to_path_buf()]).map(|_| ())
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
    droits.fichiers.contains(reel)
        || droits.epingles.contains(reel)
        || droits.dossiers.iter().any(|d| reel.starts_with(d))
        || droits
            .epingles
            .iter()
            .any(|e| dunce::canonicalize(e).is_ok_and(|e| e == reel))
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
        let acces = Acces::charger(base.join("acces.json"), true);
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
    fn ne_rouvre_que_ce_qui_a_ete_ferme() {
        let (_t, acces, base) = decor();
        let f = base.join("ouvert/a.txt");
        assert!(acces.rouvrir(&f).is_err());
        acces.autoriser(std::slice::from_ref(&f)).unwrap();
        acces.retirer(&f).unwrap();
        assert!(acces.verifier(&f).is_err());
        acces.rouvrir(&f).unwrap();
        assert!(acces.verifier(&f).is_ok());
        assert!(acces.rouvrir(&base.join("secret.txt")).is_err());
    }

    #[test]
    fn un_fichier_range_reste_accessible_sans_son_dossier() {
        let (_t, acces, base) = decor();
        let f = base.join("ouvert/a.txt");
        assert!(acces.epingler(&base.join("secret.txt")).is_err());
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        acces.epingler(&f).unwrap();
        acces.retirer(&base.join("ouvert")).unwrap();
        assert!(acces.verifier(&f).is_ok());
        fs::remove_file(&f).unwrap();
        let relu = Acces::charger(base.join("acces.json"), true);
        assert_eq!(relu.epingles(), std::slice::from_ref(&f));
        relu.detacher(&f).unwrap();
        fs::write(&f, "a").unwrap();
        assert!(relu.verifier(&f).is_err());
    }

    #[test]
    fn sans_memoire_seuls_les_brouillons_et_les_fichiers_ranges_restent() {
        let (_t, acces, base) = decor();
        let (a, b) = (base.join("ouvert/a.txt"), base.join("ouvert/b.txt"));
        fs::write(&b, "b").unwrap();
        acces
            .autoriser(&[base.join("ouvert"), base.join("secret.txt")])
            .unwrap();
        acces.epingler(&b).unwrap();
        acces.retenir(false).unwrap();
        let dehors = PathBuf::from("/ailleurs/x.txt");
        acces
            .brouillons(BTreeSet::from([a.clone(), dehors]))
            .unwrap();
        assert!(acces.verifier(&base.join("secret.txt")).is_ok());
        let relu = Acces::charger(base.join("acces.json"), false);
        assert_eq!(relu.liste().dossiers, Vec::<PathBuf>::new());
        assert_eq!(relu.liste().fichiers, std::slice::from_ref(&a));
        assert_eq!(relu.epingles(), std::slice::from_ref(&b));
        acces.retenir(true).unwrap();
        let relu = Acces::charger(base.join("acces.json"), true);
        assert_eq!(relu.liste().dossiers, [base.join("ouvert")]);
    }

    #[test]
    fn oublie_un_dossier_ferme() {
        let (_t, acces, base) = decor();
        acces.autoriser(&[base.join("ouvert")]).unwrap();
        acces.retirer(&base.join("ouvert")).unwrap();
        assert!(acces.verifier(&base.join("ouvert/a.txt")).is_err());
        let relu = Acces::charger(base.join("acces.json"), true);
        assert_eq!(relu.liste(), Ouvertures::default());
    }
}
