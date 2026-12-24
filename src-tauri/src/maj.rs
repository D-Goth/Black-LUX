use crate::erreurs::{Erreur, Resultat};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

const DEPOT: &str = "https://github.com/D-Goth/Black-LUX";
const DERNIERE: &str = "https://api.github.com/repos/D-Goth/Black-LUX/releases/latest";
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

// [MAJ-01]
#[derive(Debug, Deserialize)]
struct Publication {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Nouveaute {
    version: String,
    adresse: String,
    notes: String,
    installable: bool,
}

// [MAJ-02]
fn plus_recente(candidate: &str, actuelle: &str) -> bool {
    let lire = |v: &str| semver::Version::parse(v).ok();
    matches!((lire(candidate), lire(actuelle)), (Some(c), Some(a)) if c > a)
}

fn evaluer(p: Publication, actuelle: &str, installable: bool) -> Option<Nouveaute> {
    let version = p.tag_name.trim_start_matches('v').to_owned();
    if p.draft || p.prerelease || !plus_recente(&version, actuelle) {
        return None;
    }
    Some(Nouveaute {
        version,
        adresse: p.html_url,
        notes: p.body.unwrap_or_default().chars().take(4000).collect(),
        installable,
    })
}

// [MAJ-03]
pub fn installee() -> bool {
    use tauri::utils::{config::BundleType, platform::bundle_type};
    matches!(bundle_type(), Some(BundleType::Deb | BundleType::Nsis))
}

fn installable(app: &AppHandle) -> bool {
    let signee = app
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|u| u.get("pubkey"))
        .and_then(|c| c.as_str())
        .is_some_and(|c| !c.is_empty());
    signee && installee()
}

// [MAJ-04]
#[tauri::command]
pub async fn verifier_maj(app: AppHandle) -> Resultat<Option<Nouveaute>> {
    let reponse = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .user_agent(format!("Black-LUX/{VERSION}"))
        .build()?
        .get(DERNIERE)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await?;
    match reponse.status().as_u16() {
        200 => Ok(evaluer(reponse.json().await?, VERSION, installable(&app))),
        404 => Ok(None),
        403 | 429 => Err(Erreur::MiseAJour(
            "GitHub limite les requêtes, réessayez dans une heure.".into(),
        )),
        s => Err(Erreur::MiseAJour(format!("réponse HTTP {s} de GitHub."))),
    }
}

// [MAJ-05]
#[tauri::command]
pub async fn installer_maj(app: AppHandle) -> Resultat<()> {
    if !installable(&app) {
        return Err(Erreur::MiseAJour(
            "cette copie ne s'installe pas toute seule, téléchargez la nouvelle version.".into(),
        ));
    }
    let Some(maj) = app.updater()?.check().await? else {
        return Err(Erreur::MiseAJour("Black L.U.X. est déjà à jour.".into()));
    };
    let mut recu = 0_u64;
    let mut affiche = 0;
    let suivi = app.clone();
    let octets = maj
        .download(
            move |morceau, total| {
                recu += morceau as u64;
                let part = total.filter(|t| *t > 0).map_or(0, |t| recu * 100 / t);
                if part != affiche {
                    affiche = part;
                    let _ = suivi.emit("maj", part);
                }
            },
            || {},
        )
        .await?;
    maj.install(octets)?;
    app.restart()
}

// [MAJ-06]
#[tauri::command]
pub async fn ouvrir_lien(adresse: String) -> Resultat<()> {
    if !lien_permis(&adresse) {
        return Err(Erreur::AccesRefuse);
    }
    Ok(open::that_detached(adresse)?)
}

fn lien_permis(adresse: &str) -> bool {
    adresse
        .strip_prefix(DEPOT)
        .is_some_and(|r| r.is_empty() || r.starts_with('/'))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn publication(tag: &str) -> Publication {
        Publication {
            tag_name: tag.into(),
            html_url: format!("{DEPOT}/releases/tag/{tag}"),
            body: None,
            draft: false,
            prerelease: false,
        }
    }

    #[test]
    fn compare_les_versions() {
        assert!(plus_recente("0.10.0", "0.9.9"));
        assert!(plus_recente("1.0.0", "1.0.0-rc.1"));
        assert!(!plus_recente("0.1.0", "0.1.0"));
        assert!(!plus_recente("0.0.9", "0.1.0"));
        assert!(!plus_recente("nuit", "0.1.0"));
    }

    #[test]
    fn ignore_brouillons_preversions_et_anciennes() {
        assert!(evaluer(publication("v0.2.0"), "0.1.0", true).is_some());
        assert!(evaluer(publication("v0.1.0"), "0.1.0", true).is_none());
        let mut p = publication("v9.0.0");
        p.prerelease = true;
        assert!(evaluer(p, "0.1.0", true).is_none());
        let mut p = publication("v9.0.0");
        p.draft = true;
        assert!(evaluer(p, "0.1.0", true).is_none());
    }

    #[test]
    fn n_ouvre_que_les_pages_du_depot() {
        assert!(lien_permis(&format!("{DEPOT}/releases")));
        assert!(lien_permis(DEPOT));
        assert!(!lien_permis(&format!("{DEPOT}-faux/releases")));
        assert!(!lien_permis("https://exemple.fr"));
        assert!(!lien_permis("file:///etc/passwd"));
    }
}
