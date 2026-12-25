# Références du code

Chaque code `[MOD-NN]` présent dans les sources est défini ici, avec la première ligne du bloc concerné.
Mise à jour : `python3 scripts/references.py`. Seules les définitions s'écrivent à la main.

## ACC

### ACC-01

Liste des dossiers et fichiers que l'utilisateur a ouverts lui-même. C'est la seule zone du disque que l'interface peut atteindre.

`src-tauri/src/acces.rs`

```rust
pub struct Droits {
```

### ACC-02

Relit la liste au démarrage et retire ce qui n'existe plus.

`src-tauri/src/acces.rs`

```rust
pub fn charger(registre: PathBuf, recents: bool) -> Self {
```

### ACC-03

Ajoute un chemin choisi dans une boîte de dialogue, déposé dans la fenêtre ou passé en argument. Jamais appelé avec un chemin venant de l'interface.

`src-tauri/src/acces.rs`

```rust
pub fn autoriser(&self, chemins: &[PathBuf]) -> Resultat<Ouvertures> {
```

### ACC-04

Contrôle fait avant chaque lecture ou écriture : le chemin est résolu (liens et `..` compris), puis comparé à la liste.

`src-tauri/src/acces.rs`

```rust
pub fn verifier(&self, chemin: &Path) -> Resultat<PathBuf> {
```

### ACC-05

Oublie un dossier ou un fichier fermé : il n'est plus lisible ensuite.

`src-tauri/src/acces.rs`

```rust
pub fn retirer(&self, chemin: &Path) -> Resultat<()> {
```

### ACC-06

Autorise de nouveau un fichier que l'utilisateur vient de fermer, et aucun autre.

`src-tauri/src/acces.rs`

```rust
pub fn rouvrir(&self, chemin: &Path) -> Resultat<()> {
```

### ACC-07

Garde l'accès à un fichier rangé dans un dossier de Black L.U.X., même si son dossier d'origine est fermé ou absent un moment.

`src-tauri/src/acces.rs`

```rust
pub fn epingler(&self, chemin: &Path) -> Resultat<()> {
```

### ACC-08

Ce qui est écrit sur le disque. Si l'utilisateur ne veut pas retenir ses fichiers et dossiers, seuls restent les fichiers aux modifications non enregistrées et ceux rangés dans un dossier créé. Les accès de la session en cours ne changent pas.

`src-tauri/src/acces.rs`

```rust
struct Memoire {
```

## AFF

### AFF-01

Dessine l'arborescence de gauche, avec la pastille des dossiers contenant des modifications.

`web/app.js`

```js
const LIMITE_ARBRE = 400;
```

### AFF-02

Dessine les onglets du dossier choisi.

`web/app.js`

```js
function barreOnglets() {
```

### AFF-03

Met à jour la barre d'état : position, nombre de lignes, fins de ligne, encodage, langage.

`web/app.js`

```js
function etatBarre() {
```

### AFF-04

Affiche ou masque l'aperçu selon le type du fichier actif.

`web/app.js`

```js
function rendu() {
```

## AID

### AID-01

Mots d'un texte et mots-clés d'un langage, gardés en mémoire tant que le texte ne change pas.

`web/aide.js`

```js
const LIMITE = 300000;
```

### AID-02

Propose la fin du mot : mots du fichier d'abord, puis du langage, puis des fichiers ouverts du même langage. Rien dans la prose, les commentaires et les chaînes, sauf avec Ctrl+Espace. Entrée n'accepte une proposition que si elle a été choisie avec les flèches, Tab accepte la première.

`web/aide.js`

```js
const PROSE = new Set(["markdown", "xml", "json", "yaml"]);
```

### AID-03

Langages dont l'analyse est assez fiable pour signaler une erreur, et tournures valides que l'analyseur ne reconnaît pas.

`web/aide.js`

```js
const VERIFIES = new Set(["JavaScript", "JSON", "CSS", "HTML", "XML", "YAML", "Python", "PHP", "Rust"]);
```

### AID-04

Une erreur par ligne, 20 au plus. Si une tournure connue pour tromper l'analyseur est rencontrée, rien n'est signalé dans le fichier.

`web/aide.js`

```js
export function fautes(arbre, texte, nom) {
```

### AID-05

Souligne les erreurs 0,7 seconde après la frappe et transmet leur nombre à la barre du bas.

`web/aide.js`

```js
const POIDS = 400000;
```

### AID-06

Nombre d'erreurs de syntaxe dans la barre du bas. Un clic mène à la première.

`web/app.js`

```js
let premiereFaute = 0;
```

## ANA

### ANA-01

Noms donnés par les analyseurs aux fonctions, classes et identifiants, tous langages confondus.

`web/analyse.js`

```js
const DEFINITIONS = new Set(["FunctionDeclaration", "FunctionDefinition", "MethodDeclaration", "ConstructorDec
```

### ANA-02

Reconnaît une définition de fonction ou de méthode, son nom, son corps et sa classe.

`web/analyse.js`

```js
function definition(n, lire) {
```

### ANA-03

Reconnaît une utilisation : appel, fonction passée en argument, ou méthode avec l'objet sur lequel elle est appelée.

`web/analyse.js`

```js
function usage(n, lire) {
```

### ANA-04

Relie chaque utilisation à sa définition. Le lien est abandonné si deux fonctions portent le même nom, si une variable locale le masque, ou si l'objet d'une méthode est inconnu.

`web/analyse.js`

```js
export function analyser(arbre, lire) {
```

### ANA-05

Fonctions touchées, directement ou en chaîne, avec leur distance.

`web/analyse.js`

```js
export function liees(f, chaine) {
```

## APE

### APE-01

Détermine si un fichier a un aperçu : Markdown, HTML ou SVG.

`web/apercu.js`

```js
export const genre = (nom, langage) => (langage === "Markdown" ? "md" : langage === "HTML" ? "html" : /\.svg$/
```

### APE-02

Gère le cadre d'aperçu. Le cadre est isolé et n'a pas le droit d'exécuter de script.

`web/apercu.js`

```js
export function apercu(cadre) {
```

### APE-03

Fait défiler l'aperçu Markdown en proportion du code.

`web/apercu.js`

```js
suivre(defil) {
```

## APP

### APP-01

Lit les chemins donnés en ligne de commande, relatifs au dossier courant.

`src-tauri/src/lib.rs`

```rust
fn arguments(liste: impl IntoIterator<Item = String>, depuis: &Path) -> Vec<PathBuf> {
```

### APP-02

Autorise des chemins puis prévient l'interface qu'elle doit les ouvrir.

`src-tauri/src/lib.rs`

```rust
fn ouvrir(app: &AppHandle, chemins: &[PathBuf]) {
```

### APP-03

Refuse toute navigation hors de l'application, y compris depuis un lien de l'aperçu.

`src-tauri/src/lib.rs`

```rust
fn navigation_permise(adresse: &tauri::Url) -> bool {
```

### APP-04

Point d'entrée : instance unique, stockage, fenêtre, commandes.

`src-tauri/src/lib.rs`

```rust
pub fn lancer() -> tauri::Result<()> {
```

### APP-05

Applique les réglages d'apparence. Le fond n'est recalculé que si l'image ou le flou change.

`web/app.js`

```js
let fondPeint = "";
```

### APP-06

Démarrage de l'interface : polices, réglages, dossiers, puis reprise de la session.

`web/app.js`

```js
async function demarrer() {
```

### APP-07

Taille, position et agrandissement de la fenêtre, gardés d'un lancement à l'autre.

`src-tauri/src/lib.rs`

```rust
fn retenu() -> StateFlags {
```

## ARB

### ARB-01

Charge un dossier, crée un onglet par fichier et active le dernier consulté. Le contenu n'est lu qu'à l'affichage.

`web/app.js`

```js
async function charger(n) {
```

### ARB-02

Déplie l'arborescence jusqu'au dossier de la session précédente.

`web/app.js`

```js
async function reveler(chemin) {
```

### ARB-03

Ouvre un fichier depuis l'arborescence et rétablit les dossiers dépliés au démarrage.

`web/app.js`

```js
async function ouvrirDans(n, f) {
```

### ARB-04

Menu d'un dossier et choix de sa couleur. Rien ne change sur le disque.

`web/app.js`

```js
const NUANCES = ["#ff5c67", "#f2a65e", "#e8c93f", "#5bb974", "#4fc0cf", "#5aa7f0", "#9a7bf0", "#e07ac0"];
```

### ARB-05

Relit les dossiers visibles toutes les quatre secondes et au retour dans la fenêtre. Un nouveau fichier reçoit un onglet sans prendre la main ; un fichier modifié ici garde le sien même s'il disparaît du disque.

`web/app.js`

```js
let rafraichit = false;
```

## ASC

### ASC-01

Génère les inscriptions au registre de Windows à partir de la liste des langages. Les types exécutables sont exclus.

`scripts/associations.mjs`

```js
export function generer() {
```

## ASS

### ASS-01

Types de fichiers associés sous Linux.

`src-tauri/src/associations.rs`

```rust
const TYPES: &[&str] = &[
```

### ASS-02

Ouvre le choix des applications par défaut de Windows, ou fait l'association sous Linux.

`src-tauri/src/associations.rs`

```rust
pub async fn associer() -> Resultat<String> {
```

## ATE

### ATE-01

Actions sur les thèmes personnels.

`web/app.js`

```js
const idTheme = () => R.theme.slice(PREFIXE.length);
```

### ATE-02

Détecte si une police est installée, en comparant des largeurs de texte.

`web/app.js`

```js
function policePresente(police) {
```

### ATE-03

Ouvre l'atelier sur une copie du thème actuel, ou sur un thème personnel à modifier.

`web/app.js`

```js
let atelier = null;
```

### ATE-04

Applique le thème à l'essai pendant les réglages et signale les couleurs peu lisibles.

`web/app.js`

```js
function essai() {
```

## CLA

### CLA-01

Dossiers créés dans Black L.U.X. : création, nom, suppression.

`web/app.js`

```js
const VIRTUEL = "classeur:";
```

### CLA-02

Range un fichier dans un de ces dossiers ou l'en retire, sans le déplacer sur le disque.

`web/app.js`

```js
const detacher = async (chemin) => R.classeurs.some((c) => c.fichiers.includes(chemin)) || (await appeler("det
```

### CLA-03

Menu d'un onglet ou d'un fichier de l'arborescence.

`web/app.js`

```js
function menuFichier(e, d, f, n) {
```

## CLV

### CLV-01

Raccourcis clavier de l'application.

`web/app.js`

```js
const RACCOURCIS = {
```

### CLV-02

Relie chaque bouton et réglage à son action.

`web/app.js`

```js
const clic = {
```

### CLV-03

Barre centrale : largeur de l'aperçu à la souris ou aux flèches.

`web/app.js`

```js
const poignee = $("poignee");
```

### CLV-04

Rend le clavier à l'éditeur après un clic dans l'aperçu.

`web/app.js`

```js
addEventListener("blur", () => setTimeout(() => {
```

### CLV-05

Sous Linux, WebKit colle dans l'éditeur après tout clic du bouton du milieu, même sur un onglet. Ce collage est bloqué si le clic a eu lieu hors d'une zone de texte. Dans le texte, il reste actif. Un clic du milieu sur la barre d'onglets laisse le curseur dans l'éditeur.

`web/app.js`

```js
let moletteHorsTexte = false;
```

## CMD

### CMD-01

Envoie à l'interface tout ce dont elle a besoin au démarrage, en un seul appel.

`src-tauri/src/commandes.rs`

```rust
pub async fn demarrer(
```

### CMD-02

Boîtes de dialogue d'ouverture : le chemin choisi est autorisé côté Rust.

`src-tauri/src/commandes.rs`

```rust
fn chemins(choix: Option<Vec<FilePath>>) -> Vec<PathBuf> {
```

### CMD-03

Commandes de lecture, toutes précédées du contrôle ACC-04.

`src-tauri/src/commandes.rs`

```rust
pub async fn lister_dossier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<Contenu> {
```

### CMD-04

Enregistre un document existant. Recrée le fichier s'il a disparu et que l'utilisateur le confirme.

`src-tauri/src/commandes.rs`

```rust
pub async fn enregistrer(
```

### CMD-05

Enregistre sous un nouveau nom choisi dans la boîte de dialogue.

`src-tauri/src/commandes.rs`

```rust
pub async fn enregistrer_sous(
```

### CMD-06

Liste et lit les versions précédentes d'un fichier autorisé.

`src-tauri/src/commandes.rs`

```rust
pub async fn lister_versions(
```

### CMD-07

Enregistre les réglages et la session.

`src-tauri/src/commandes.rs`

```rust
pub async fn garder_reglages(
```

### CMD-08

Lit et conserve le fond d'écran personnel.

`src-tauri/src/commandes.rs`

```rust
pub async fn choisir_image(app: AppHandle) -> Resultat<Response> {
```

### CMD-09

Actions proposées dans la palette de commandes.

`web/app.js`

```js
const langage = (l) => {
```

### CMD-10

Contenu à écrire : texte, encodage et fins de ligne, validés dès leur arrivée côté Rust.

`src-tauri/src/commandes.rs`

```rust
pub struct Ecrit {
```

### CMD-11

Recherche dans un dossier autorisé. Une nouvelle recherche interrompt la précédente.

`src-tauri/src/commandes.rs`

```rust
pub async fn chercher_dossier(
```

### CMD-12

Remplace dans les fichiers cochés. Chaque fichier est contrôlé et traité séparément, avec son propre résultat.

`src-tauri/src/commandes.rs`

```rust
pub async fn remplacer_dossier(
```

### CMD-13

Liste, enregistre et supprime les thèmes personnels.

`src-tauri/src/commandes.rs`

```rust
pub async fn lister_themes(themes: State<'_, Collection>) -> Resultat<Vec<Range>> {
```

### CMD-14

Importe et exporte des fichiers `.luxtheme` choisis dans une boîte de dialogue.

`src-tauri/src/commandes.rs`

```rust
pub async fn importer_themes(
```

### CMD-15

Ouvre la boîte d'impression du système.

`src-tauri/src/commandes.rs`

```rust
pub fn imprimer(fenetre: tauri::WebviewWindow) -> Resultat<()> {
```

### CMD-16

Rouvre un fichier fermé pendant la session.

`src-tauri/src/commandes.rs`

```rust
pub async fn rouvrir_fichier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
```

### CMD-17

Attache ou détache un fichier rangé.

`src-tauri/src/commandes.rs`

```rust
pub async fn epingler(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
```

### CMD-18

Ouvre un dossier dans le gestionnaire de fichiers du système, ou le dossier d'un fichier. Le chemin doit déjà être autorisé. Le séparateur final évite que Windows lance un programme du même nom que le dossier.

`src-tauri/src/commandes.rs`

```rust
pub async fn montrer_dossier(acces: State<'_, Acces>, chemin: PathBuf) -> Resultat<()> {
```

## DEF

### DEF-01

Rattle, le langage à preuves d'Anthropic proche de Rust : contrats (`requires`, `ensures`), blocs `ghost`, attributs. Extension `.rt`.

`web/definitions.js`

```js
export const rattle = g({
```

### DEF-02

AnTT, le langage de preuve qui accompagne Rattle. Mots-clés repris de la grammaire officielle. Extension `.antt`.

`web/definitions.js`

```js
export const antt = g({
```

### DEF-03

Journaux système et web : dates, adresses IP, niveaux d'erreur.

`web/definitions.js`

```js
export const journal = g({
```

### DEF-04

Formats système et fichiers techniques : Makefile, Batch, registre Windows, cron, fichiers HEX.

`web/definitions.js`

```js
export const makefile = g({
```

### DEF-05

Langages de Notepad++ absents de CodeMirror.

`web/definitions.js`

```js
export const assembleur = g({
```

### DEF-06

Langages récents absents de CodeMirror.

`web/definitions.js`

```js
export const zig = g({ ligne: ["//", "\\\\"], extras: [[/@\w+/, "macroName"], [/[ui]\d+\b/, "typeName"]], mots
```

## DOC

### DOC-01

Fiche d'un document ouvert et calcul de l'état « modifié » (texte, encodage ou fins de ligne).

`web/app.js`

```js
const etatDe = (d) => (d.id === actif ? ed.vue.state : d.etat);
```

### DOC-02

Lit le contenu d'un document à son premier affichage et y replace un éventuel brouillon.

`web/app.js`

```js
async function remplir(d) {
```

### DOC-03

Change de document actif en conservant l'historique d'annulation et le défilement de chacun.

`web/app.js`

```js
function ranger() {
```

## EDT

### EDT-01

Couleurs de la coloration syntaxique, liées au thème par des variables CSS.

`web/editeur.js`

```js
export const teintes = HighlightStyle.define([
```

### EDT-02

Traduction des textes de CodeMirror.

`web/editeur.js`

```js
const PHRASES = {
```

### EDT-03

Trie les lignes sélectionnées, ou tout le fichier.

`web/editeur.js`

```js
export function trier(vue) {
```

### EDT-04

Crée l'éditeur CodeMirror et ses fonctions de pilotage.

`web/editeur.js`

```js
export function creer({ parent, surChange, surCurseur, surDefilement, surFautes, voisins, nomLangage }) {
```

## ENC

### ENC-01

Encodages et fins de ligne pris en charge.

`src-tauri/src/encodage.rs`

```rust
pub enum Encodage {
```

### ENC-02

Détecte l'encodage et les fins de ligne. Un fichier non UTF-8 est lu en Windows-1252, qui conserve tous les octets.

`src-tauri/src/encodage.rs`

```rust
pub fn decoder(octets: &[u8]) -> Resultat<Decode> {
```

### ENC-03

Réencode le texte. Refuse l'enregistrement si un caractère serait perdu.

`src-tauri/src/encodage.rs`

```rust
pub fn encoder(texte: &str, encodage: Encodage, fins: Fins) -> Resultat<Vec<u8>> {
```

## ENR

### ENR-01

Enregistrement depuis l'interface, avec choix en cas de conflit.

`web/app.js`

```js
async function enregistrer(d = D(), force = false) {
```

### ENR-02

Au retour dans la fenêtre, recharge les fichiers modifiés ailleurs, sauf ceux qui sont en cours de modification.

`web/app.js`

```js
async function recharger(d) {
```

### ENR-03

Propose les versions précédentes et rétablit celle choisie, sans l'enregistrer.

`web/app.js`

```js
async function versions() {
```

## ERR

### ERR-01

Erreurs de l'application, avec le texte affiché à l'utilisateur.

`src-tauri/src/erreurs.rs`

```rust
pub enum Erreur {
```

### ERR-02

Convertit les erreurs système en erreurs compréhensibles.

`src-tauri/src/erreurs.rs`

```rust
impl From<std::io::Error> for Erreur {
```

### ERR-03

Transmet l'erreur à l'interface sous forme de texte.

`src-tauri/src/erreurs.rs`

```rust
impl Serialize for Erreur {
```

## ETA

### ETA-01

État de l'interface : réglages, dossiers, documents, ordre des onglets.

`web/app.js`

```js
let R = null;
```

## FER

### FER-01

Question posée à l'utilisateur, notamment avant de fermer un document modifié.

`web/app.js`

```js
let reponse = null;
```

### FER-02

Retient les vingt derniers onglets fermés, modifications comprises, pour les rouvrir.

`web/app.js`

```js
const fermes = [];
```

## FIC

### FIC-01

Extensions binaires, masquées dans les dossiers.

`src-tauri/src/fichiers.rs`

```rust
pub const BINAIRES: &[&str] = &[
```

### FIC-02

Empreinte d'un fichier (taille et date) servant à détecter une modification extérieure.

`src-tauri/src/fichiers.rs`

```rust
fn empreinte_de(meta: &Metadata) -> String {
```

### FIC-03

Lit un fichier texte, dans la limite de 20 Mo.

`src-tauri/src/fichiers.rs`

```rust
pub fn lire(chemin: &Path) -> Resultat<Document> {
```

### FIC-04

Liste un dossier, fichiers cachés compris, sans descendre dans les sous-dossiers.

`src-tauri/src/fichiers.rs`

```rust
pub fn lister(dossier: &Path) -> Resultat<Contenu> {
```

### FIC-05

Enregistre un fichier : contrôle du conflit, copie de l'ancienne version, puis écriture.

`src-tauri/src/fichiers.rs`

```rust
pub fn enregistrer(
```

### FIC-06

Écrit dans un fichier temporaire puis remplace l'original d'un seul coup, en gardant droits et propriétaire. Écrit directement si ce n'est pas possible (lien physique, dossier protégé).

`src-tauri/src/fichiers.rs`

```rust
fn remplacer(chemin: &Path, octets: &[u8], meta: &Metadata) -> Resultat<()> {
```

## FIL

### FIL-01

Analyse le fichier en arrière-plan après une pause dans la frappe. Entre-temps, les positions suivent les modifications. Chaque fonction garde sa couleur tant que le fichier est ouvert.

`web/fils.js`

```js
const LIMITE = 300000;
```

### FIL-02

Fonction sous le curseur, fonction qui entoure le curseur, et fonctions dont les fils sont affichés.

`web/fils.js`

```js
const fonctionsDe = (state) => state.field(analyse, false)?.fonctions ?? [];
```

### FIL-03

Surligne les noms reliés et réserve la place des fils dans la marge.

`web/fils.js`

```js
const marques = EditorView.decorations.compute([affichees], (state) => {
```

### FIL-04

Dessine les fils, dans la marge ou à travers le code, et les boutons qui mènent aux utilisations hors de l'écran.

`web/fils.js`

```js
const arrondi = (x) => Math.round(x * 10) / 10;
```

### FIL-05

Réunit les fils pour l'éditeur selon les réglages, et résume l'impact pour la barre du bas.

`web/fils.js`

```js
export const socle = [analyse, suivi];
```

## FON

### FON-01

Fonds d'écran dessinés par l'application.

`web/fonds.js`

```js
export const FONDS = {
```

### FON-02

Outils de dessin des fonds d'écran.

`web/fonds.js`

```js
const W=1600,H=1000;
```

### FON-03

Importe une image personnelle, réduite à 2560 pixels de large au plus.

`web/fonds.js`

```js
export async function importer(octets) {
```

### FON-04

Calcule le flou une seule fois, sur une image réduite, pour ne rien coûter pendant la frappe.

`web/fonds.js`

```js
export function flou(cle, rayon) {
```

## FOU

### FOU-01

Ouvre le panneau de recherche dans le dossier, avec la sélection en cours.

`web/app.js`

```js
let fouilleDossier = null;
```

### FOU-02

Lance la recherche et résume le résultat.

`web/app.js`

```js
async function fouiller() {
```

### FOU-03

Affiche les résultats par fichier. Un clic mène à la ligne.

`web/app.js`

```js
function dessinerFouille() {
```

### FOU-04

Remplace dans les fichiers cochés après confirmation. Refuse si un de ces fichiers a des modifications non enregistrées.

`web/app.js`

```js
async function toutRemplacer() {
```

## GEN

### GEN-01

Fabrique de coloration : décrit un langage par ses commentaires, chaînes, mots-clés et motifs propres.

`web/generique.js`

```js
export function generique({ ligne = [], blocs = [], chaines = `"'`, mots = "", types = "", atomes = "", foncti
```

### GEN-02

Suit un commentaire ou une chaîne sur plusieurs lignes, imbriqués ou non.

`web/generique.js`

```js
const fermer = (flux, etat) => {
```

### GEN-03

Découpe une ligne en éléments colorés. Avance toujours d'au moins un caractère.

`web/generique.js`

```js
token(flux, etat) {
```

## IMP

### IMP-01

Recopie un Markdown mis en page en ne gardant que les balises et attributs sûrs, avant impression.

`web/impression.js`

```js
export function assainir(html) {
```

### IMP-02

Prépare le code à imprimer : fichier entier, coloré et numéroté.

`web/impression.js`

```js
export function feuilleCode(etat) {
```

### IMP-03

Imprime le fichier actif sur fond blanc, avec les couleurs d'un thème clair.

`web/app.js`

```js
const LIGNES_IMPRIMABLES = 20000;
```

## LNG

### LNG-01

Coloration des fichiers Apache et `.htaccess`.

`web/langages.js`

```js
const apache = {
```

### LNG-02

Langages pris en charge, extensions et couleur de repère.

`web/langages.js`

```js
const js = () => javascript({ jsx: true });
```

### LNG-03

Devine le langage : nom du fichier, dossier (`/etc/nginx`, `/etc/apache2`), extension, puis première ligne.

`web/langages.js`

```js
export function deviner(chemin, premiere = "") {
```

## MAJ

### MAJ-01

Version publiée sur GitHub, et ce qui en est transmis à l'interface.

`src-tauri/src/maj.rs`

```rust
struct Publication {
```

### MAJ-02

Ne retient qu'une version stable et plus récente que celle installée.

`src-tauri/src/maj.rs`

```rust
fn plus_recente(candidate: &str, actuelle: &str) -> bool {
```

### MAJ-03

Une copie s'installe toute seule si elle vient du `.deb` ou de l'installateur Windows et si la clé publique est présente.

`src-tauri/src/maj.rs`

```rust
pub fn installee() -> bool {
```

### MAJ-04

Demande à GitHub la dernière version publiée. C'est la seule connexion faite sans action de l'utilisateur.

`src-tauri/src/maj.rs`

```rust
pub async fn verifier_maj(app: AppHandle) -> Resultat<Option<Nouveaute>> {
```

### MAJ-05

Télécharge, vérifie la signature, installe puis redémarre. Une signature invalide arrête tout.

`src-tauri/src/maj.rs`

```rust
pub async fn installer_maj(app: AppHandle) -> Resultat<()> {
```

### MAJ-06

Ouvre dans le navigateur une page du dépôt, et aucune autre adresse.

`src-tauri/src/maj.rs`

```rust
pub async fn ouvrir_lien(adresse: String) -> Resultat<()> {
```

## MEN

### MEN-01

Contenu des menus. Une action impossible apparaît grisée.

`web/app.js`

```js
const pleinEcran = async () => fenetre.setFullscreen(!(await fenetre.isFullscreen()));
```

### MEN-02

Ouvre et ferme les menus déroulants.

`web/app.js`

```js
let menuOuvert = null;
```

### MEN-03

Navigation dans les menus au clavier, à partir de F10.

`web/app.js`

```js
addEventListener("keydown", (e) => {
```

### MEN-04

Menu ouvert par un clic droit, gardé dans la fenêtre.

`web/app.js`

```js
function derouler(e, lignes) {
```

## MSG

### MSG-01

Message court en bas de la fenêtre.

`web/app.js`

```js
let minuterie;
```

## NOU

### NOU-01

Annonce une nouvelle version. La vérification du démarrage reste muette en cas d'échec ou de version ignorée.

`web/app.js`

```js
let nouveaute = null;
```

### NOU-02

Garde la session, brouillons compris, avant d'installer.

`web/app.js`

```js
async function installerMaj() {
```

## PAL

### PAL-01

Palette de recherche des fichiers et des commandes.

`web/app.js`

```js
let source = [];
```

## PLI

### PLI-01

Repli d'après l'indentation, pour les langages sans analyse complète.

`web/fils.js`

```js
const retrait = foldService.of((state, debut) => {
```

### PLI-02

Calcule la partie repliable d'une fonction et applique un ensemble de replis en une fois.

`web/fils.js`

```js
const plage = (state, f) => {
```

### PLI-03

Replie le bloc sous le curseur, toutes les fonctions, ou celles qui ne sont pas liées à la fonction choisie.

`web/fils.js`

```js
export function replierIci(vue) {
```

## RCH

### RCH-01

Panneau de recherche et de remplacement.

`web/recherche.js`

```js
function panneau(vue) {
```

### RCH-02

Compte les résultats, jusqu'à 5000.

`web/recherche.js`

```js
const compter = () => {
```

## REC

### REC-01

Recherche demandée par l'interface et résultats renvoyés.

`src-tauri/src/recherche.rs`

```rust
pub struct Requete {
```

### REC-02

Compteur qui permet d'abandonner une recherche dépassée.

`src-tauri/src/recherche.rs`

```rust
pub struct Tours(AtomicU64);
```

### REC-03

Construit le motif. Le moteur choisi a un temps d'exécution borné : aucun motif ne peut bloquer l'application.

`src-tauri/src/recherche.rs`

```rust
pub fn motif(&self) -> Resultat<Regex> {
```

### REC-04

Parcourt le dossier sans suivre les liens symboliques, dans la limite de 2000 résultats.

`src-tauri/src/recherche.rs`

```rust
pub fn chercher(
```

### REC-05

Cherche dans un fichier et calcule ligne et colonne, dans l'unité utilisée par l'éditeur.

`src-tauri/src/recherche.rs`

```rust
fn examiner(
```

### REC-06

Compose le texte de remplacement d'une expression régulière : `$1` à `$9`, `$&`, `$$`, `\n` et `\t`.

`src-tauri/src/recherche.rs`

```rust
fn developper(modele: &str, captures: &Captures<'_>, sortie: &mut String) {
```

### REC-07

Remplace dans un fichier en gardant encodage, fins de ligne et ancienne version. Refuse un fichier modifié depuis la recherche.

`src-tauri/src/recherche.rs`

```rust
pub fn remplacer(
```

## REG

### REG-01

Réglages d'apparence. Un réglage absent prend sa valeur par défaut : une mise à jour n'efface donc rien.

`src-tauri/src/reglages.rs`

```rust
pub struct Reglages {
```

### REG-02

Ramène les valeurs hors limites dans un intervalle valide.

`src-tauri/src/reglages.rs`

```rust
pub fn borner(mut self) -> Self {
```

### REG-03

Dossier créé dans Black L.U.X. : nom, couleur et chemins des fichiers rangés.

`src-tauri/src/reglages.rs`

```rust
pub struct Classeur {
```

## SES

### SES-01

Session conservée entre deux lancements, brouillons non enregistrés compris.

`src-tauri/src/reglages.rs`

```rust
pub struct Session {
```

### SES-02

Garde la session peu après chaque changement et à la fermeture.

`web/app.js`

```js
let gardeur;
```

## STO

### STO-01

Crée un dossier de données lisible par le seul utilisateur.

`src-tauri/src/stockage.rs`

```rust
pub fn creer_prive(dossier: &Path) -> Resultat<()> {
```

### STO-02

Écrit un fichier de données d'un seul coup.

`src-tauri/src/stockage.rs`

```rust
pub fn ecrire_prive(cible: &Path, octets: &[u8]) -> Resultat<()> {
```

### STO-03

Lit un fichier de données. S'il est abîmé, il est mis de côté et non supprimé.

`src-tauri/src/stockage.rs`

```rust
pub fn lire_json<T: DeserializeOwned + Default>(cible: &Path) -> T {
```

## STY

### STY-01

Couleurs et règles communes.

`web/style.css`

```css
:root{--tint:#151214;--ink:#f3ecea;--soft:#b9adab;--acc:#ff5c67;--on:#1b0507;--op:58%;--code:76%;--blur:none;-
```

### STY-02

Fond d'écran, verre et grille générale.

`web/style.css`

```css
#fond{position:fixed;inset:0;background:center/cover no-repeat}
```

### STY-03

Barre supérieure.

`web/style.css`

```css
#barre{grid-column:1/-1;display:flex;align-items:center;gap:4px;padding:0 6px 0 14px}
```

### STY-04

Arborescence.

`web/style.css`

```css
#cote{padding:12px 8px;display:flex;flex-direction:column;gap:8px}
```

### STY-05

Onglets, zone d'édition et aperçu.

`web/style.css`

```css
#corps{display:flex;flex-direction:column;overflow:hidden}
```

### STY-06

Éditeur et panneau de recherche.

`web/style.css`

```css
.cm-editor{height:100%;background:none}
```

### STY-07

Barre d'état, volets et messages.

`web/style.css`

```css
#etat{grid-column:1/-1;display:flex;align-items:center;gap:2px;padding:0 6px;font-size:13px;color:var(--soft);
```

### STY-08

Panneau de recherche dans le dossier.

`web/style.css`

```css
#fouille{flex:0 0 46%;display:flex;flex-direction:column;border-top:1px solid color-mix(in srgb,var(--ink) 26%
```

### STY-09

Atelier de thème.

`web/style.css`

```css
#tchoix{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
```

### STY-10

Menus.

`web/style.css`

```css
#menus{display:flex;margin-right:6px}
```

### STY-11

Mise en page pour l'impression.

`web/style.css`

```css
#papier{display:none}
```

### STY-12

Couleurs des dossiers, fichiers dans l'arborescence et saisie d'un nom.

`web/style.css`

```css
.dossier.teinte>svg{color:var(--repere);fill:color-mix(in srgb,var(--repere) 38%,transparent)}
```

## THE

### THE-01

Contenu d'un thème partageable : couleurs, styles et nom de police, rien d'autre.

`src-tauri/src/themes.rs`

```rust
pub struct Theme {
```

### THE-02

Couleur au format `#rrggbb` uniquement, contrôlée à la lecture.

`src-tauri/src/themes.rs`

```rust
struct Couleur(String);
```

### THE-03

Contrôle le format, les noms et la police. Un fichier reçu ne peut pas glisser de style ou d'adresse dans l'interface.

`src-tauri/src/themes.rs`

```rust
fn valider(mut self) -> Resultat<Self> {
```

### THE-04

Identifiant d'un thème, tiré de son nom et sans caractère de chemin.

`src-tauri/src/themes.rs`

```rust
pub fn identifiant_valide(id: &str) -> bool {
```

### THE-05

Thèmes de l'utilisateur, un fichier chacun, dans le dossier de configuration.

`src-tauri/src/themes.rs`

```rust
pub struct Collection {
```

### THE-06

Enregistre un thème sans écraser un autre thème du même nom.

`src-tauri/src/themes.rs`

```rust
pub fn garder(&self, id: Option<String>, theme: Theme) -> Resultat<String> {
```

## THM

### THM-01

Palettes des quatre thèmes fournis.

`web/themes.js`

```js
const s = (couleur, italique = false, gras = false) => ({ couleur, gras, italique });
```

### THM-02

Regroupe thèmes fournis, thèmes personnels et thème à l'essai.

`web/themes.js`

```js
const perso = new Map();
```

### THM-03

Mesure la lisibilité d'une couleur sur le fond, selon le calcul du WCAG.

`web/themes.js`

```js
const composantes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
```

### THM-04

Traduit un thème en variables CSS.

`web/themes.js`

```js
export const pile = (police) => `${police ? `"${police}",` : ""}"JetBrains Mono",Consolas,monospace`;
```

### THM-05

Couleur de sélection : texte sélectionné, dossier actif, ligne choisie dans un menu ou dans la palette. Elle vient des options, puis du thème, sinon d'un mélange de l'accent et du fond.

`web/themes.js`

```js
const melanger = (a, b, part) => `#${composantes(a).map((x, i) => Math.round(x * part + composantes(b)[i] * (1
```

## TRD

### TRD-01

Langues disponibles et langue active. Sans choix enregistré, la première langue du système qui est traduite est prise, sinon l'anglais. Pour ajouter une langue : créer `web/langues/xx.json` sur le modèle de `en.json`, puis l'ajouter à `LANGUES`.

`web/langue.js`

```js
export const LANGUES = { fr: { nom: "Français", textes: {} }, en };
```

### TRD-02

`T` traduit un texte : le texte français sert de clé, et reste affiché s'il n'a pas de traduction. `{nom}` est remplacé par sa valeur, `{n|ligne|lignes}` choisit le singulier ou le pluriel selon la langue. `touche` adapte l'écriture des raccourcis.

`web/langue.js`

```js
const nombre = (n) => n.toLocaleString(locale());
```

### TRD-03

Traduit les messages d'erreur envoyés par Rust, y compris ceux qui contiennent une valeur ou une autre erreur (`{0}`, `{1}`).

`web/langue.js`

```js
export function traduireErreur(e) {
```

### TRD-04

Relève une fois les textes, infobulles et libellés français de la page, puis les remplace à chaque changement de langue.

`web/langue.js`

```js
const ATTRIBUTS = ["title", "aria-label", "placeholder"];
```

### TRD-05

Applique la langue choisie dans Options à toute l'interface, sans relancer ni toucher aux fichiers ouverts.

`web/app.js`

```js
let systeme = "";
```

## VER

### VER-01

Copies des versions précédentes, rangées dans les données de l'application et jamais à côté du fichier, pour ne pas exposer une configuration sur un site.

`src-tauri/src/versions.rs`

```rust
pub struct Versions {
```

### VER-02

Dossier des versions d'un fichier, nommé par l'empreinte SHA-256 de son chemin.

`src-tauri/src/versions.rs`

```rust
fn dossier(&self, chemin: &Path) -> PathBuf {
```

### VER-03

Garde une version, sans doublon, dans la limite de 20 par fichier.

`src-tauri/src/versions.rs`

```rust
pub fn garder(&self, chemin: &Path, octets: &[u8]) -> Resultat<()> {
```

### VER-04

Liste les versions, de la plus récente à la plus ancienne.

`src-tauri/src/versions.rs`

```rust
pub fn lister(&self, chemin: &Path) -> Resultat<Vec<Version>> {
```
