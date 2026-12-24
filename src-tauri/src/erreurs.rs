use serde::{Serialize, Serializer};

// [ERR-01]
#[derive(Debug, thiserror::Error)]
pub enum Erreur {
    #[error("Ce chemin est en dehors des fichiers et dossiers ouverts.")]
    AccesRefuse,
    #[error("Ce fichier n'existe pas ou n'existe plus.")]
    Introuvable,
    #[error("Droits insuffisants pour ce fichier ou ce dossier.")]
    Droits,
    #[error("Ce fichier est binaire, il ne peut pas être édité.")]
    Binaire,
    #[error("Ce fichier dépasse {0} Mo, la limite de cette version.")]
    TropGros(u64),
    #[error("Le caractère « {0} » n'existe pas en {1}. Choisissez UTF-8 pour enregistrer.")]
    NonRepresentable(char, &'static str),
    #[error("Ce chemin n'est pas un fichier ordinaire.")]
    PasUnFichier,
    #[error("Motif invalide ou non pris en charge.")]
    Motif,
    #[error("Ce fichier a changé depuis la recherche.")]
    Change,
    #[error("Ce fichier mélange plusieurs fins de ligne, il a été laissé tel quel.")]
    Mixtes,
    #[error("Mise à jour impossible : {0}")]
    MiseAJour(String),
    #[error("Thème refusé : {0}")]
    Theme(String),
    #[error("Erreur système : {0}")]
    Systeme(String),
}

// [ERR-02]
impl From<std::io::Error> for Erreur {
    fn from(e: std::io::Error) -> Self {
        match e.kind() {
            std::io::ErrorKind::NotFound => Self::Introuvable,
            std::io::ErrorKind::PermissionDenied | std::io::ErrorKind::ReadOnlyFilesystem => {
                Self::Droits
            }
            _ => Self::Systeme(e.to_string()),
        }
    }
}

impl From<tauri::Error> for Erreur {
    fn from(e: tauri::Error) -> Self {
        Self::Systeme(e.to_string())
    }
}

impl From<reqwest::Error> for Erreur {
    fn from(e: reqwest::Error) -> Self {
        Self::MiseAJour(if e.is_connect() || e.is_timeout() {
            "GitHub est injoignable.".into()
        } else {
            e.to_string()
        })
    }
}

impl From<tauri_plugin_updater::Error> for Erreur {
    fn from(e: tauri_plugin_updater::Error) -> Self {
        Self::MiseAJour(match e {
            tauri_plugin_updater::Error::Minisign(_) => {
                "la signature est invalide, rien n'a été installé.".into()
            }
            autre => autre.to_string(),
        })
    }
}

impl From<serde_json::Error> for Erreur {
    fn from(e: serde_json::Error) -> Self {
        Self::Systeme(e.to_string())
    }
}

// [ERR-03]
impl Serialize for Erreur {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&self.to_string())
    }
}

pub type Resultat<T> = Result<T, Erreur>;
