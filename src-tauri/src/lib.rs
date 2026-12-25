mod acces;
mod associations;
mod commandes;
mod encodage;
mod erreurs;
mod fichiers;
mod maj;
mod recherche;
mod reglages;
mod stockage;
mod themes;
mod versions;

use acces::{Acces, Ouvertures};
use commandes::{EnAttente, Lieux};
use recherche::Tours;
use std::path::{Path, PathBuf};
use std::sync::PoisonError;
use tauri::{
    AppHandle, DragDropEvent, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_window_state::{AppHandleExt, StateFlags};
use themes::Collection;
use versions::Versions;

// [APP-07]
fn retenu() -> StateFlags {
    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED
}

#[tauri::command]
fn garder_fenetre(app: AppHandle) -> erreurs::Resultat<()> {
    app.save_window_state(retenu())
        .map_err(|e| erreurs::Erreur::Systeme(e.to_string()))
}

const FENETRE: &str = "principale";

// [APP-01]
fn arguments(liste: impl IntoIterator<Item = String>, depuis: &Path) -> Vec<PathBuf> {
    liste
        .into_iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .map(|a| depuis.join(a))
        .collect()
}

// [APP-02]
fn ouvrir(app: &AppHandle, chemins: &[PathBuf]) {
    let ouvertures = app.state::<Acces>().autoriser(chemins).unwrap_or_default();
    if ouvertures != Ouvertures::default() {
        let _ = app.emit_to(FENETRE, "ouvrir", ouvertures);
    }
}

// [APP-03]
fn navigation_permise(adresse: &tauri::Url) -> bool {
    match adresse.scheme() {
        "tauri" => adresse.host_str() == Some("localhost"),
        "http" | "https" => adresse.host_str() == Some("tauri.localhost"),
        "about" => true,
        _ => false,
    }
}

// [APP-04]
pub fn lancer() -> tauri::Result<()> {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, dossier| {
            if let Some(f) = app.get_webview_window(FENETRE) {
                let _ = f.unminimize();
                let _ = f.set_focus();
            }
            ouvrir(app, &arguments(args, Path::new(&dossier)));
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(retenu())
                .with_filename("fenetre.json")
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let config = app.path().app_config_dir()?;
            let donnees = app.path().app_local_data_dir()?;
            let reglages: reglages::Reglages = stockage::lire_json(&config.join("reglages.json"));
            let acces = Acces::charger(config.join("acces.json"), reglages.recents);
            let ici = std::env::current_dir().unwrap_or_default();
            let demandes = acces
                .autoriser(&arguments(std::env::args(), &ici))
                .unwrap_or_default();
            let attente = EnAttente::default();
            *attente.0.lock().unwrap_or_else(PoisonError::into_inner) = demandes;
            app.manage(acces);
            app.manage(attente);
            app.manage(Tours::default());
            app.manage(Versions::new(donnees.join("versions")));
            app.manage(Collection::new(config.join("themes")));
            app.manage(Lieux {
                reglages: config.join("reglages.json"),
                session: donnees.join("session.json"),
                fond: donnees.join("fond.jpg"),
            });
            WebviewWindowBuilder::new(app, FENETRE, WebviewUrl::default())
                .title("Black L.U.X.")
                .inner_size(1180.0, 760.0)
                .min_inner_size(420.0, 320.0)
                .decorations(false)
                .enable_clipboard_access()
                .on_navigation(navigation_permise)
                .build()?;
            Ok(())
        })
        .on_window_event(|fenetre, evenement| {
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = evenement {
                ouvrir(fenetre.app_handle(), paths);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commandes::demarrer,
            commandes::choisir_fichiers,
            commandes::choisir_dossier,
            commandes::fermer,
            commandes::lister_dossier,
            commandes::lire_fichier,
            commandes::empreintes,
            commandes::enregistrer,
            commandes::chercher_dossier,
            commandes::remplacer_dossier,
            commandes::enregistrer_sous,
            commandes::lister_versions,
            commandes::lire_version,
            commandes::garder_reglages,
            commandes::garder_session,
            commandes::montrer_dossier,
            commandes::choisir_image,
            commandes::lire_fond,
            commandes::garder_fond,
            commandes::lister_themes,
            commandes::garder_theme,
            commandes::supprimer_theme,
            commandes::importer_themes,
            commandes::exporter_theme,
            commandes::imprimer,
            commandes::rouvrir_fichier,
            commandes::epingler,
            commandes::detacher,
            garder_fenetre,
            associations::associer,
            maj::verifier_maj,
            maj::installer_maj,
            maj::ouvrir_lien,
        ])
        .run(tauri::generate_context!())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seule_l_application_est_navigable() {
        for (adresse, attendu) in [
            ("tauri://localhost/index.html", true),
            ("http://tauri.localhost/", true),
            ("about:srcdoc", true),
            ("https://exemple.fr/", false),
            ("file:///etc/passwd", false),
        ] {
            assert_eq!(navigation_permise(&adresse.parse().unwrap()), attendu);
        }
    }

    #[test]
    fn les_arguments_relatifs_partent_du_dossier_courant() {
        let a = ["black-lux", "--x", "notes.md"].map(String::from);
        assert_eq!(
            arguments(a, Path::new("/srv")),
            [Path::new("/srv").join("notes.md")]
        );
    }
}
