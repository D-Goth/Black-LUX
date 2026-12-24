use crate::erreurs::{Erreur, Resultat};

// [ASS-01]
#[cfg(any(target_os = "linux", test))]
const TYPES: &[&str] = &[
    "application/json",
    "application/sql",
    "application/toml",
    "application/x-php",
    "application/x-shellscript",
    "application/xml",
    "application/yaml",
    "text/css",
    "text/javascript",
    "text/markdown",
    "text/plain",
    "text/rust",
    "text/x-c++src",
    "text/x-csrc",
    "text/x-log",
    "text/x-python",
];

// [ASS-02]
#[tauri::command]
pub async fn associer() -> Resultat<String> {
    if !crate::maj::installee() {
        return Err(Erreur::Systeme(
            "seule la version installée peut être associée à des fichiers.".into(),
        ));
    }
    appliquer()
}

#[cfg(windows)]
fn appliquer() -> Resultat<String> {
    open::that_detached("ms-settings:defaultapps?registeredAppUser=Black%20LUX")?;
    Ok("Choisissez les types de fichiers dans la fenêtre de Windows.".into())
}

#[cfg(target_os = "linux")]
fn appliquer() -> Resultat<String> {
    let fait = std::process::Command::new("xdg-mime")
        .args(["default", "Black LUX.desktop"])
        .args(TYPES)
        .status()?;
    if fait.success() {
        Ok("Les fichiers texte et de code s'ouvrent maintenant avec Black L.U.X.".into())
    } else {
        Err(Erreur::Systeme("xdg-mime a refusé l'association.".into()))
    }
}

#[cfg(not(any(windows, target_os = "linux")))]
fn appliquer() -> Resultat<String> {
    Err(Erreur::Systeme(
        "ce système n'est pas pris en charge.".into(),
    ))
}

#[cfg(test)]
mod tests {
    use super::TYPES;

    #[test]
    fn chaque_type_est_declare_dans_le_paquet_linux() {
        let fiche = include_str!("../black-lux.desktop");
        let declares: Vec<&str> = fiche
            .lines()
            .find_map(|l| l.strip_prefix("MimeType="))
            .unwrap()
            .split(';')
            .collect();
        for t in TYPES {
            assert!(declares.contains(t), "{t}");
        }
    }
}
