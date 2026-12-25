use crate::acces::{Acces, Ouvertures};
use crate::encodage::{self, Encodage, Fins};
use crate::erreurs::{Erreur, Resultat};
use crate::fichiers::{self, Contenu, Document, Ecriture};
use crate::recherche::{self, Cible, Requete, Tours, Trouvailles};
use crate::reglages::{Reglages, Session};
use crate::stockage;
use crate::themes::{Collection, EXTENSION, Range, Theme};
use crate::versions::{Version, Versions};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::{DialogExt, FilePath};

const LIMITE_IMAGE: u64 = 40 * 1_048_576;

pub struct Lieux {
    pub reglages: PathBuf,
    pub session: PathBuf,
    pub fond: PathBuf,
}

#[derive(Default)]
pub struct EnAttente(pub Mutex<Ouvertures>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Depart {
    reglages: Reglages,
    session: Session,
    ouverts: Ouvertures,
    demandes: Ouvertures,
    version: &'static str,
    systeme: &'static str,
    epingles: Vec<PathBuf>,
}

// [CMD-01]
#[tauri::command]
pub async fn demarrer(
    lieux: State<'_, Lieux>,
    acces: State<'_, Acces>,
    attente: State<'_, EnAttente>,
) -> Resultat<Depart> {
    let demandes = std::mem::take(&mut *attente.0.lock().unwrap_or_else(PoisonError::into_inner));
    Ok(Depart {
        reglages: stockage::lire_json::<Reglages>(&lieux.reglages).borner(),
        session: stockage::lire_json(&lieux.session),
        ouverts: acces.liste(),
        demandes,
        version: crate::maj::VERSION,
        systeme: std::env::consts::OS,
        epingles: acces.epingles(),
    })
}

// [CMD-02]
fn chemins(choix: Option<Vec<FilePath>>) -> Vec<PathBuf> {
    choix
        .unwrap_or_default()
        .into_iter()
        .filter_map(|c| c.into_path().ok())
        .collect()
}

#[tauri::command]
pub async fn choisir_fichiers(app: AppHandle, acces: State<'_, Acces>) -> Resultat<Ouvertures> {
    acces.autoriser(&chemins(app.dialog().file().blocking_pick_files()))
}

#[tauri::command]
pub async fn choisir_dossier(app: AppHandle, acces: State<'_, Acces>) -> Resultat<Ouvertures> {
    acces.autoriser(&chemins(
        app.dialog().file().blocking_pick_folder().map(|d| vec![d]),
    ))
}

#[tauri::command]
pub async fn fermer(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
    acces.retirer(&chemin)
}

// [CMD-03]
#[tauri::command]
pub async fn lister_dossier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<Contenu> {
    fichiers::lister(&acces.verifier(&chemin)?)
}

#[tauri::command]
pub async fn lire_fichier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<Document> {
    let mut document = fichiers::lire(&acces.verifier(&chemin)?)?;
    document.chemin = chemin;
    Ok(document)
}

#[tauri::command]
pub async fn empreintes(
    acces: State<'_, Acces>,
    chemins: Vec<PathBuf>,
) -> Resultat<Vec<Option<String>>> {
    Ok(chemins
        .iter()
        .map(|c| acces.verifier(c).and_then(|r| fichiers::empreinte(&r)).ok())
        .collect())
}

// [CMD-10]
#[derive(Deserialize)]
pub struct Ecrit {
    texte: String,
    encodage: Encodage,
    fins: Fins,
}

impl Ecrit {
    fn octets(&self) -> Resultat<Vec<u8>> {
        encodage::encoder(&self.texte, self.encodage, self.fins)
    }
}

// [CMD-04]
#[tauri::command]
pub async fn enregistrer(
    acces: State<'_, Acces>,
    versions: State<'_, Versions>,
    chemin: PathBuf,
    ecrit: Ecrit,
    empreinte: Option<String>,
) -> Resultat<Ecriture> {
    let octets = ecrit.octets()?;
    let reel = match acces.verifier(&chemin) {
        Err(Erreur::Introuvable) => recreer(&acces, &chemin)?,
        autre => autre?,
    };
    fichiers::enregistrer(&reel, &octets, empreinte.as_deref(), &versions)
}

fn recreer(acces: &Acces, chemin: &Path) -> Resultat<PathBuf> {
    let parent = chemin.parent().ok_or(Erreur::Introuvable)?;
    let nom = chemin.file_name().ok_or(Erreur::Introuvable)?;
    if acces.liste().fichiers.iter().any(|f| f == chemin) {
        return Ok(dunce::canonicalize(parent)?.join(nom));
    }
    Ok(acces.verifier(parent)?.join(nom))
}

// [CMD-11]
#[tauri::command]
pub async fn chercher_dossier(
    acces: State<'_, Acces>,
    tours: State<'_, Tours>,
    chemin: PathBuf,
    requete: Requete,
) -> Resultat<Option<Trouvailles>> {
    let tour = tours.suivant();
    recherche::chercher(&acces.verifier(&chemin)?, &requete, &|| tours.depasse(tour))
}

#[derive(Serialize)]
pub struct Remplacement {
    chemin: PathBuf,
    nombre: usize,
    erreur: Option<String>,
}

// [CMD-12]
#[tauri::command]
pub async fn remplacer_dossier(
    acces: State<'_, Acces>,
    versions: State<'_, Versions>,
    requete: Requete,
    remplacement: String,
    cibles: Vec<Cible>,
) -> Resultat<Vec<Remplacement>> {
    let motif = requete.motif()?;
    Ok(cibles
        .into_iter()
        .map(|cible| {
            let fait = acces.verifier(&cible.chemin).and_then(|reel| {
                recherche::remplacer(
                    &reel,
                    &cible.empreinte,
                    &motif,
                    requete.regex,
                    &remplacement,
                    &versions,
                )
            });
            Remplacement {
                chemin: cible.chemin,
                nombre: *fait.as_ref().unwrap_or(&0),
                erreur: fait.err().map(|e| e.to_string()),
            }
        })
        .collect())
}

// [CMD-05]
#[tauri::command]
pub async fn enregistrer_sous(
    app: AppHandle,
    acces: State<'_, Acces>,
    versions: State<'_, Versions>,
    nom: String,
    dossier: Option<PathBuf>,
    ecrit: Ecrit,
) -> Resultat<Option<Document>> {
    let octets = ecrit.octets()?;
    let mut dialogue = app.dialog().file().set_file_name(nom);
    if let Some(d) = dossier.filter(|d| d.is_dir()) {
        dialogue = dialogue.set_directory(d);
    }
    let Some(cible) = dialogue
        .blocking_save_file()
        .and_then(|c| c.into_path().ok())
    else {
        return Ok(None);
    };
    let reelle = dunce::canonicalize(&cible).unwrap_or(cible);
    fichiers::enregistrer(&reelle, &octets, None, &versions)?;
    acces.autoriser(std::slice::from_ref(&reelle))?;
    let reelle = dunce::canonicalize(&reelle)?;
    Ok(Some(fichiers::lire(&reelle)?))
}

// [CMD-06]
#[tauri::command]
pub async fn lister_versions(
    acces: State<'_, Acces>,
    versions: State<'_, Versions>,
    chemin: PathBuf,
) -> Resultat<Vec<Version>> {
    versions.lister(&acces.verifier(&chemin)?)
}

#[tauri::command]
pub async fn lire_version(
    acces: State<'_, Acces>,
    versions: State<'_, Versions>,
    chemin: PathBuf,
    id: u64,
) -> Resultat<String> {
    let octets = versions.lire(&acces.verifier(&chemin)?, id)?;
    Ok(encodage::decoder(&octets)?.texte)
}

// [CMD-07]
#[tauri::command]
pub async fn garder_reglages(
    lieux: State<'_, Lieux>,
    acces: State<'_, Acces>,
    reglages: Reglages,
) -> Resultat<()> {
    acces.retenir(reglages.recents)?;
    stockage::ecrire_json(&lieux.reglages, &reglages.borner())
}

#[tauri::command]
pub async fn garder_session(
    lieux: State<'_, Lieux>,
    acces: State<'_, Acces>,
    session: Session,
) -> Resultat<()> {
    let brouillons = session
        .onglets
        .iter()
        .filter(|o| o.brouillon.is_some())
        .filter_map(|o| o.chemin.as_ref().map(PathBuf::from))
        .collect();
    acces.brouillons(brouillons)?;
    stockage::ecrire_json(&lieux.session, &session)
}

// [CMD-18]
#[tauri::command]
pub async fn montrer_dossier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
    let reel = acces.verifier(&chemin)?;
    let dossier = if reel.is_dir() {
        reel.as_path()
    } else {
        reel.parent().ok_or(Erreur::Introuvable)?
    };
    Ok(open::that_detached(dossier.join(""))?)
}

// [CMD-08]
#[tauri::command]
pub async fn choisir_image(app: AppHandle) -> Resultat<Response> {
    let choix = app
        .dialog()
        .file()
        .add_filter("Images", &["jpg", "jpeg", "png", "webp", "gif", "bmp"])
        .blocking_pick_file()
        .and_then(|c| c.into_path().ok());
    let Some(chemin) = choix else {
        return Ok(Response::new(Vec::new()));
    };
    if std::fs::metadata(&chemin)?.len() > LIMITE_IMAGE {
        return Err(Erreur::TropGros(LIMITE_IMAGE / 1_048_576));
    }
    Ok(Response::new(std::fs::read(chemin)?))
}

#[tauri::command]
pub async fn lire_fond(lieux: State<'_, Lieux>) -> Resultat<Response> {
    Ok(Response::new(
        std::fs::read(&lieux.fond).unwrap_or_default(),
    ))
}

#[tauri::command]
pub fn garder_fond(lieux: State<'_, Lieux>, requete: Request<'_>) -> Resultat<()> {
    match requete.body() {
        InvokeBody::Raw(octets) if octets.len() as u64 <= LIMITE_IMAGE => {
            stockage::ecrire_prive(&lieux.fond, octets)
        }
        _ => Err(Erreur::Systeme("image refusée".into())),
    }
}

// [CMD-13]
#[tauri::command]
pub async fn lister_themes(themes: State<'_, Collection>) -> Resultat<Vec<Range>> {
    Ok(themes.lister())
}

#[tauri::command]
pub async fn garder_theme(
    themes: State<'_, Collection>,
    id: Option<String>,
    theme: Theme,
) -> Resultat<String> {
    themes.garder(id, theme)
}

#[tauri::command]
pub async fn supprimer_theme(themes: State<'_, Collection>, id: String) -> Resultat<()> {
    themes.supprimer(&id)
}

// [CMD-14]
#[tauri::command]
pub async fn importer_themes(
    app: AppHandle,
    themes: State<'_, Collection>,
) -> Resultat<Vec<String>> {
    let choix = app
        .dialog()
        .file()
        .add_filter("Black L.U.X.", &[EXTENSION])
        .blocking_pick_files();
    chemins(choix).iter().map(|c| themes.importer(c)).collect()
}

#[tauri::command]
pub async fn exporter_theme(
    app: AppHandle,
    themes: State<'_, Collection>,
    id: String,
) -> Resultat<bool> {
    let choix = app
        .dialog()
        .file()
        .add_filter("Black L.U.X.", &[EXTENSION])
        .set_file_name(format!("{id}.{EXTENSION}"))
        .blocking_save_file();
    let Some(cible) = choix.and_then(|c| c.into_path().ok()) else {
        return Ok(false);
    };
    themes.exporter(&id, &cible)?;
    Ok(true)
}

// [CMD-15]
#[tauri::command]
pub fn imprimer(fenetre: tauri::WebviewWindow) -> Resultat<()> {
    Ok(fenetre.print()?)
}

// [CMD-16]
#[tauri::command]
pub async fn rouvrir_fichier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
    acces.rouvrir(&chemin)
}

// [CMD-17]
#[tauri::command]
pub async fn epingler(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
    acces.epingler(&chemin)
}

#[tauri::command]
pub async fn detacher(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
    acces.detacher(&chemin)
}
