use crate::erreurs::{Erreur, Resultat};
use crate::stockage;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub const EXTENSION: &str = "luxtheme";
const FORMAT: u32 = 1;
const LIMITE: u64 = 64 * 1024;
const MAXIMUM: usize = 200;

// [THE-01]
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Theme {
    format: u32,
    nom: String,
    #[serde(default)]
    auteur: String,
    mode: Mode,
    #[serde(default)]
    police: String,
    interface: Interface,
    syntaxe: Syntaxe,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Mode {
    Sombre,
    Clair,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Interface {
    fond: Couleur,
    texte: Couleur,
    discret: Couleur,
    accent: Couleur,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    selection: Option<Couleur>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Syntaxe {
    commentaire: Style,
    mot_cle: Style,
    chaine: Style,
    nombre: Style,
    definition: Style,
    attribut: Style,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Style {
    couleur: Couleur,
    #[serde(default)]
    gras: bool,
    #[serde(default)]
    italique: bool,
}

// [THE-02]
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(try_from = "String")]
struct Couleur(String);

impl TryFrom<String> for Couleur {
    type Error = String;

    fn try_from(v: String) -> Result<Self, String> {
        if v.len() == 7 && v.starts_with('#') && v[1..].bytes().all(|o| o.is_ascii_hexdigit()) {
            Ok(Self(v.to_ascii_lowercase()))
        } else {
            Err("couleur attendue sous la forme #rrggbb".into())
        }
    }
}

#[derive(Debug, Serialize)]
pub struct Range {
    id: String,
    theme: Theme,
}

impl Theme {
    // [THE-03]
    fn valider(mut self) -> Resultat<Self> {
        self.nom = self.nom.trim().to_owned();
        self.auteur = self.auteur.trim().to_owned();
        self.police = self.police.trim().to_owned();
        let affichable = |t: &str| t.chars().count() <= 60 && !t.chars().any(char::is_control);
        if self.format != FORMAT {
            return Err(Erreur::Theme(
                "il vient d'une version plus récente de Black L.U.X.".into(),
            ));
        }
        if self.nom.is_empty() || !affichable(&self.nom) || !affichable(&self.auteur) {
            return Err(Erreur::Theme(
                "le nom et l'auteur font 60 caractères au plus, et le nom est obligatoire.".into(),
            ));
        }
        if !affichable(&self.police)
            || !self
                .police
                .chars()
                .all(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '_'))
        {
            return Err(Erreur::Theme("le nom de la police est invalide.".into()));
        }
        Ok(self)
    }

    fn lire(chemin: &Path) -> Resultat<Self> {
        if fs::metadata(chemin)?.len() > LIMITE {
            return Err(Erreur::Theme("le fichier est trop gros.".into()));
        }
        serde_json::from_slice::<Self>(&fs::read(chemin)?)
            .map_err(|e| Erreur::Theme(format!("fichier incomplet ou mal formé ({e}).")))?
            .valider()
    }
}

// [THE-04]
pub fn identifiant_valide(id: &str) -> bool {
    (1..=70).contains(&id.len())
        && id
            .bytes()
            .all(|o| o.is_ascii_lowercase() || o.is_ascii_digit() || o == b'-')
}

fn identifiant(nom: &str) -> String {
    let mut id = String::new();
    for c in nom.to_lowercase().chars() {
        match c {
            'a'..='z' | '0'..='9' => id.push(c),
            'à' | 'â' | 'ä' => id.push('a'),
            'é' | 'è' | 'ê' | 'ë' => id.push('e'),
            'î' | 'ï' => id.push('i'),
            'ô' | 'ö' => id.push('o'),
            'ù' | 'û' | 'ü' => id.push('u'),
            'ç' => id.push('c'),
            _ if !id.is_empty() && !id.ends_with('-') => id.push('-'),
            _ => {}
        }
    }
    let id = id.trim_end_matches('-');
    if id.is_empty() {
        "theme".into()
    } else {
        id.into()
    }
}

// [THE-05]
pub struct Collection {
    dossier: PathBuf,
}

impl Collection {
    pub fn new(dossier: PathBuf) -> Self {
        Self { dossier }
    }

    fn chemin(&self, id: &str) -> Resultat<PathBuf> {
        if !identifiant_valide(id) {
            return Err(Erreur::Introuvable);
        }
        Ok(self.dossier.join(format!("{id}.{EXTENSION}")))
    }

    pub fn lister(&self) -> Vec<Range> {
        let mut liste: Vec<Range> = fs::read_dir(&self.dossier)
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| {
                let chemin = e.path();
                let id = chemin.file_stem()?.to_str()?.to_owned();
                if chemin.extension()? != EXTENSION || !identifiant_valide(&id) {
                    return None;
                }
                let theme = Theme::lire(&chemin).ok()?;
                Some(Range { id, theme })
            })
            .take(MAXIMUM)
            .collect();
        liste.sort_by_cached_key(|r| r.theme.nom.to_lowercase());
        liste
    }

    // [THE-06]
    pub fn garder(&self, id: Option<String>, theme: Theme) -> Resultat<String> {
        let theme = theme.valider()?;
        let id = match id {
            Some(id) => id,
            None => self.libre(&theme)?,
        };
        stockage::ecrire_json(&self.chemin(&id)?, &theme)?;
        Ok(id)
    }

    fn libre(&self, theme: &Theme) -> Resultat<String> {
        let base = identifiant(&theme.nom);
        for n in 1..=MAXIMUM {
            let id = if n == 1 {
                base.clone()
            } else {
                format!("{base}-{n}")
            };
            let chemin = self.chemin(&id)?;
            if !chemin.exists() || Theme::lire(&chemin).is_ok_and(|t| t == *theme) {
                return Ok(id);
            }
        }
        Err(Erreur::Theme("trop de thèmes portent ce nom.".into()))
    }

    pub fn importer(&self, source: &Path) -> Resultat<String> {
        self.garder(None, Theme::lire(source)?)
    }

    pub fn exporter(&self, id: &str, cible: &Path) -> Resultat<()> {
        let theme = Theme::lire(&self.chemin(id)?)?;
        let mut octets = serde_json::to_vec_pretty(&theme)?;
        octets.push(b'\n');
        Ok(fs::write(cible, octets)?)
    }

    pub fn supprimer(&self, id: &str) -> Resultat<()> {
        Ok(fs::remove_file(self.chemin(id)?)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn modele() -> serde_json::Value {
        let s = serde_json::json!({"couleur": "#AABBCC"});
        serde_json::json!({
            "format": 1, "nom": "Été à Tarbes !", "mode": "sombre", "inconnu": true,
            "interface": {"fond": "#000000", "texte": "#ffffff", "discret": "#888888", "accent": "#ff0000"},
            "syntaxe": {"commentaire": s, "motCle": s, "chaine": s, "nombre": s, "definition": s, "attribut": s}
        })
    }

    fn collection() -> (tempfile::TempDir, Collection) {
        let t = tempfile::tempdir().unwrap();
        let c = Collection::new(t.path().join("themes"));
        (t, c)
    }

    #[test]
    fn exporte_puis_reimporte_a_l_identique() {
        let (t, c) = collection();
        let theme: Theme = serde_json::from_value(modele()).unwrap();
        let id = c.garder(None, theme.clone()).unwrap();
        assert_eq!(id, "ete-a-tarbes");
        let f = t.path().join("x.luxtheme");
        c.exporter(&id, &f).unwrap();
        assert_eq!(c.importer(&f).unwrap(), id);
        c.supprimer(&id).unwrap();
        assert!(c.lister().is_empty());
        c.importer(&f).unwrap();
        assert_eq!(c.lister()[0].theme, theme);
    }

    #[test]
    fn la_selection_est_facultative_et_controlee() {
        let mut m = modele();
        let sans: Theme = serde_json::from_value(m.clone()).unwrap();
        assert!(!serde_json::to_string(&sans).unwrap().contains("selection"));
        m["interface"]["selection"] = "#49483E".into();
        let avec: Theme = serde_json::from_value(m.clone()).unwrap();
        assert!(serde_json::to_string(&avec).unwrap().contains("#49483e"));
        m["interface"]["selection"] = "url(x)".into();
        assert!(serde_json::from_value::<Theme>(m).is_err());
    }

    #[test]
    fn deux_themes_du_meme_nom_cohabitent() {
        let (_t, c) = collection();
        c.garder(None, serde_json::from_value(modele()).unwrap())
            .unwrap();
        let mut autre = modele();
        autre["mode"] = "clair".into();
        let id = c
            .garder(None, serde_json::from_value(autre).unwrap())
            .unwrap();
        assert_eq!(id, "ete-a-tarbes-2");
        assert_eq!(c.lister().len(), 2);
    }

    #[test]
    fn refuse_une_injection_de_style() {
        for (cle, valeur) in [
            ("police", "x\";background:url(https://exemple.fr)"),
            ("nom", ""),
            ("nom", "a\nb"),
        ] {
            let mut m = modele();
            m[cle] = valeur.into();
            let theme: Theme = serde_json::from_value(m).unwrap();
            assert!(theme.valider().is_err(), "{cle}");
        }
        for valeur in ["red", "#12345", "#12é45", "url(x)", "#gggggg"] {
            let mut m = modele();
            m["interface"]["fond"] = valeur.into();
            assert!(serde_json::from_value::<Theme>(m).is_err(), "{valeur}");
        }
        let mut m = modele();
        m["format"] = 2.into();
        assert!(
            serde_json::from_value::<Theme>(m)
                .unwrap()
                .valider()
                .is_err()
        );
    }

    #[test]
    fn refuse_un_identifiant_qui_sort_du_dossier() {
        let (_t, c) = collection();
        for id in ["../reglages", "a/b", "", "A", "a.b"] {
            assert!(c.supprimer(id).is_err(), "{id}");
        }
    }

    #[test]
    fn les_themes_du_depot_sont_valides() {
        let dossier = Path::new(env!("CARGO_MANIFEST_DIR")).join("../themes");
        let mut nombre = 0;
        for e in fs::read_dir(dossier).unwrap().flatten() {
            let chemin = e.path();
            if chemin.extension().is_some_and(|x| x == EXTENSION) {
                let theme =
                    Theme::lire(&chemin).unwrap_or_else(|e| panic!("{} : {e}", chemin.display()));
                assert_eq!(
                    chemin.file_stem().unwrap().to_str().unwrap(),
                    identifiant(&theme.nom)
                );
                nombre += 1;
            }
        }
        assert!(nombre > 0);
    }
}
