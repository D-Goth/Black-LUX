use crate::encodage::{Encodage, Fins};
use crate::themes;
use serde::{Deserialize, Serialize};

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
    pub taille: u8,
    pub retour: bool,
    pub numeros: bool,
    pub apercu: bool,
    pub partage: u8,
    pub lateral: bool,
    pub maj_auto: bool,
    pub maj_ignoree: Option<String>,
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
            taille: 15,
            retour: false,
            numeros: true,
            apercu: true,
            partage: 50,
            lateral: true,
            maj_auto: true,
            maj_ignoree: None,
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
        self.teinte = self.teinte.clamp(35, 95);
        self.teinte_code = self.teinte_code.clamp(50, 100);
        self.flou = self.flou.min(20);
        self.taille = self.taille.clamp(10, 28);
        self.partage = self.partage.clamp(20, 80);
        self.accent = self.accent.filter(|a| {
            a.len() == 7 && a.starts_with('#') && a[1..].bytes().all(|o| o.is_ascii_hexdigit())
        });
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
