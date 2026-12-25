# Journal des versions

## 0.7.0 — 25 décembre 2026

- **Fils entre fonctions** : placez le curseur sur le nom d'une fonction, des fils de couleur la relient à ses utilisations dans le fichier. Tracé au choix dans la marge ou à travers le code, impact direct ou en chaîne, une couleur par fonction. Pour JavaScript, TypeScript, PHP, Python, Rust, Java, C++ et Go.
- **Repli du code** : un bloc, tout le fichier, ou seulement ce qui n'est pas lié à la fonction choisie. Le repli fonctionne aussi dans les langages sans analyse, d'après l'indentation.
- **Complétion** : mots du langage, du fichier et des fichiers ouverts du même langage. `Tab` accepte, `Ctrl+Espace` demande.
- **Erreurs de syntaxe** soulignées pour JavaScript, JSON, CSS, HTML, XML, YAML, Python, PHP et Rust.
- Nouveau menu **Code**, et réglages « Aide au code » dans **Options**. Tout se désactive.

## 0.6.0 — 25 décembre 2026

- Couleur de sélection séparée de la couleur d'accent, dans **Options** et dans les thèmes. Sans choix, elle suit l'accent comme avant.

## 0.5.0 — 25 décembre 2026

- Espaces et tabulations visibles dans le code, en option.
- Option pour ne pas retenir les fichiers et dossiers ouverts. Les modifications non enregistrées restent gardées.
- Un clic droit ouvre un dossier, ou celui d'un fichier, dans le gestionnaire de fichiers du système.

## 0.4.1 — 25 décembre 2026

- Sous Linux, fermer un onglet avec le bouton du milieu de la souris ne colle plus le presse-papiers dans le fichier affiché.

## 0.4.0 — 24 décembre 2026

- Interface en français et en anglais. La langue du système est choisie au démarrage, et se change dans **Options** sans relancer.

## 0.3.0 — 24 décembre 2026

- Arborescence : les fichiers peuvent s'afficher sous leur dossier (menu **Affichage**), et les dossiers dépliés sont retrouvés au démarrage.
- Un fichier ajouté ou supprimé dans un dossier ouvert apparaît ou disparaît tout seul.
- Un fichier enregistré dans un nouveau sous-dossier fait apparaître ce sous-dossier dans l'arborescence.
- Création de dossiers dans Black L.U.X. pour regrouper des fichiers de n'importe où. Ils se renomment et se suppriment sans rien changer sur le disque.
- Clic droit sur un onglet ou un fichier pour le ranger dans un de ces dossiers.
- Clic droit sur un dossier pour lui donner une couleur, y chercher ou l'actualiser.

## 0.2.0 — 24 décembre 2026

- Correction : les fichiers non enregistrés qui n'étaient pas à l'écran à la fermeture réapparaissent bien au démarrage. Ceux de la version 0.1.0 reviennent aussi.
- Position du curseur et dernier fichier consulté de chaque dossier retrouvés au démarrage.
- Réouverture d'un onglet fermé, avec ses modifications (`Ctrl+Maj+T`).
- Taille, position et agrandissement de la fenêtre conservés.
- Association de fichiers : Black L.U.X. est proposé dans « Ouvrir avec », et **Options** mène au choix de l'application par défaut.

## 0.1.0 — 24 décembre 2026

Première version de Black L.U.X.

- Dossiers à gauche, fichiers du dossier choisi en onglets.
- Coloration de 137 langages, dont ceux de Notepad++.
- Aperçu côte à côte pour Markdown, HTML et SVG, sans exécution de script.
- Recherche et remplacement dans un fichier ou dans tout un dossier.
- Versions précédentes, détection des modifications extérieures, session restaurée.
- Quatre thèmes, fonds d'écran et verre fumé.
- Création de thèmes, à exporter et importer dans un fichier `.luxtheme`.
- Menus Fichier, Édition, Affichage et Options, impression, plein écran.
- Mises à jour signées, vérifiées au démarrage et installées à la demande.
