use crate::encodage::{Encodage, Fins};
use crate::themes;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

// [REG-01]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Reglages {
    pub theme: String,
    pub fond: String,
    pub verre: bool,
    pub teinte: u8,
    pub teinte_code: u8,
    pub flou: u8,
    pub accent: Option<String>,
    pub selection: Option<String>,
    pub taille: u8,
    pub retour: bool,
    pub numeros: bool,
    pub apercu: bool,
    pub partage: u8,
    pub lateral: bool,
    pub maj_auto: bool,
    pub maj_ignoree: Option<String>,
    pub arbre_fichiers: bool,
    pub couleurs: BTreeMap<String, String>,
    pub classeurs: Vec<Classeur>,
    pub langue: Option<String>,
    pub recents: bool,
    pub espaces: bool,
    pub completion: bool,
    pub fautes: bool,
    pub fils: String,
    pub fils_chaine: bool,
    pub fils_tous: bool,
}

// [REG-03]
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Classeur {
    pub id: String,
    pub nom: String,
    pub couleur: Option<String>,
    pub fichiers: Vec<String>,
}

const COULEURS: usize = 1000;
const CLASSEURS: usize = 200;

fn couleur_valide(c: &str) -> bool {
    c.len() == 7 && c.starts_with('#') && c[1..].bytes().all(|o| o.is_ascii_hexdigit())
}

impl Default for Reglages {
    fn default() -> Self {
        Self {
            theme: "nuit".into(),
            fond: "cretes".into(),
            verre: true,
            teinte: 58,
            teinte_code: 76,
            flou: 9,
            accent: None,
            selection: None,
            taille: 15,
            retour: false,
            numeros: true,
            apercu: true,
            partage: 50,
            lateral: true,
            maj_auto: true,
            maj_ignoree: None,
            arbre_fichiers: false,
            couleurs: BTreeMap::new(),
            classeurs: Vec::new(),
            langue: None,
            recents: true,
            espaces: false,
            completion: true,
            fautes: true,
            fils: "marge".into(),
            fils_chaine: false,
            fils_tous: false,
        }
    }
}

impl Reglages {
    // [REG-02]
    pub fn borner(mut self) -> Self {
        let defaut = Self::default();
        let perso = self
            .theme
            .strip_prefix("perso:")
            .is_some_and(themes::identifiant_valide);
        if !perso && !["nuit", "fjord", "argent", "jour"].contains(&self.theme.as_str()) {
            self.theme = defaut.theme;
        }
        if !["cretes", "aurore", "labo", "dunes", "perso"].contains(&self.fond.as_str()) {
            self.fond = defaut.fond;
        }
        if !["non", "marge", "code"].contains(&self.fils.as_str()) {
            self.fils = defaut.fils;
        }
        self.teinte = self.teinte.clamp(35, 95);
        self.teinte_code = self.teinte_code.clamp(50, 100);
        self.flou = self.flou.min(20);
        self.taille = self.taille.clamp(10, 28);
        self.partage = self.partage.clamp(20, 80);
        self.accent = self.accent.filter(|a| couleur_valide(a));
        self.selection = self.selection.filter(|a| couleur_valide(a));
        self.langue = self
            .langue
            .filter(|l| l.len() == 2 && l.bytes().all(|o| o.is_ascii_lowercase()));
        self.couleurs = self
            .couleurs
            .into_iter()
            .filter(|(_, c)| couleur_valide(c))
            .take(COULEURS)
            .collect();
        self.classeurs.retain_mut(|c| {
            c.nom = c.nom.trim().chars().take(60).collect();
            c.couleur = c.couleur.take().filter(|c| couleur_valide(c));
            themes::identifiant_valide(&c.id)
                && !c.nom.is_empty()
                && !c.nom.chars().any(char::is_control)
        });
        self.classeurs.truncate(CLASSEURS);
        self
    }
}

// [SES-01]
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Session {
    pub dossier: Option<String>,
    pub actif: Option<usize>,
    pub onglets: Vec<Onglet>,
    pub deplies: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Onglet {
    pub chemin: Option<String>,
    pub nom: String,
    pub groupe: String,
    pub brouillon: Option<String>,
    pub encodage: Encodage,
    pub fins: Fins,
    pub empreinte: Option<String>,
    pub langage: Option<String>,
    pub curseur: usize,
    pub dernier: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn un_reglage_absent_prend_sa_valeur_par_defaut() {
        let r: Reglages = serde_json::from_str(r#"{"taille":20}"#).unwrap();
        assert_eq!(
            r,
            Reglages {
                taille: 20,
                ..Reglages::default()
            }
        );
    }

    #[test]
    fn couleurs_et_classeurs_invalides_sont_retires() {
        let r: Reglages = serde_json::from_str(
            r##"{"couleurs":{"/a":"rouge","/b":"#00ff00"},
                "classeurs":[{"id":"c1","nom":" Boulot ","couleur":"x"},{"id":"../x","nom":"a"},{"id":"c2"}]}"##,
        )
        .unwrap();
        let r = r.borner();
        assert_eq!(r.couleurs.len(), 1);
        assert_eq!(r.classeurs.len(), 1);
        assert_eq!(r.classeurs[0].nom, "Boulot");
        assert_eq!(r.classeurs[0].couleur, None);
    }

    #[test]
    fn une_langue_mal_formee_revient_a_celle_du_systeme() {
        let langue = |l: &str| {
            Reglages {
                langue: Some(l.into()),
                ..Reglages::default()
            }
            .borner()
            .langue
        };
        assert_eq!(langue("en").as_deref(), Some("en"));
        assert_eq!(langue("../x"), None);
        assert_eq!(langue("EN"), None);
    }

    #[test]
    fn les_valeurs_aberrantes_sont_ramenees() {
        let r = Reglages {
            theme: "x".into(),
            taille: 200,
            accent: Some("#12é45".into()),
            ..Reglages::default()
        }
        .borner();
        assert_eq!((r.theme.as_str(), r.taille, r.accent), ("nuit", 28, None));
    }
}
