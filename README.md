<img src="src-tauri/icons/128x128@2x.png" alt="" width="128">

# Black L.U.X.

**Lightweight Universal teXt editor**

Un éditeur de texte léger pour Linux et Windows, avec coloration syntaxique, fond d'écran et verre fumé. Il montre et il édite, il n'exécute rien : ce n'est pas un IDE.

**[Site](https://lux.black-lab.fr)** · **[Télécharger](https://github.com/D-Goth/Black-LUX/releases/latest)** · [Journal des versions](CHANGELOG.md)

![Fenêtre principale de Black L.U.X.](docs/apercu.png)

> En développement. Gardez une copie de vos fichiers importants.

## Voir ce qu'une fonction touche

Placez le curseur sur le nom d'une fonction : des fils de couleur la relient à chacune de ses utilisations dans le fichier.

![Fils entre fonctions sur un fichier replié](docs/fils.png)

- **Deux tracés** : dans la marge, ou à travers le code.
- **Impact direct ou en chaîne** : ce qui utilise la fonction, puis ce qui utilise ces fonctions à leur tour. La barre du bas en donne la liste.
- **Une couleur par fonction**, différente pour chacune dans le fichier.
- **Repli assorti** : « Garder seulement ce qui est lié à la fonction » replie tout le reste.

Les fils existent pour JavaScript, TypeScript, PHP, Python, Rust, Java, C++ et Go. Ils se limitent au fichier ouvert et n'apparaissent que si le lien est certain : un nom ambigu n'est pas relié.

## Fonctions

- **Dossiers à gauche, fichiers en haut** : seuls les fichiers du dossier choisi sont en onglets. L'arborescence peut aussi montrer les fichiers (menu **Affichage**).
- **Vos propres dossiers** : créez des dossiers dans Black L.U.X. pour regrouper des fichiers de n'importe où, sans rien déplacer sur le disque.
- **Couleurs** : un clic droit sur un dossier lui donne une couleur.
- **Actualisation automatique** : un fichier ajouté ou supprimé dans un dossier ouvert apparaît ou disparaît tout seul.
- **137 langages** : ceux de Notepad++, plus Apache (`.htaccess`), Nginx, systemd, journaux, Zig, Kotlin, Terraform, Rattle et d'autres.
- **Complétion** : mots du langage, du fichier et des fichiers ouverts du même langage.
- **Erreurs de syntaxe** soulignées pour JavaScript, JSON, CSS, HTML, XML, YAML, Python, PHP et Rust.
- **Repli du code** : un bloc, tout le fichier, ou ce qui n'est pas lié à une fonction.
- **Aperçu côte à côte** pour Markdown, HTML et SVG, sans exécution de script.
- **Rechercher et remplacer** dans un fichier ou dans tout un dossier, avec expressions régulières.
- **Versions précédentes** : les 20 dernières de chaque fichier sont conservées à l'enregistrement.
- **Session restaurée** : onglets, fichiers non enregistrés, taille et position de la fenêtre. Un onglet fermé par erreur se rouvre avec `Ctrl+Maj+T`.
- **Discrétion** : une option évite de retenir les fichiers et dossiers ouverts.
- **Espaces et tabulations visibles**, en option.
- **Gestionnaire de fichiers** : un clic droit y ouvre un dossier, ou celui d'un fichier.
- **Association de fichiers** : proposé dans « Ouvrir avec » pour les types pris en charge, et choix de l'application par défaut depuis **Options**.
- **Encodages respectés** : UTF-8, UTF-16, Windows-1252, fins de ligne LF et CRLF.
- **Thèmes personnalisables** : couleurs, sélection, gras, italique et police du code, à partager dans un fichier `.luxtheme`. D'autres thèmes sont dans le dossier [themes](themes).
- **Français et anglais** : la langue du système est reprise au démarrage et se change dans **Options**.
- **Apparence** : 4 thèmes, fonds d'écran ou image personnelle, teinte et flou réglables. Le verre se désactive.

## Installation

Téléchargez le paquet de votre système depuis la page [Releases](https://github.com/D-Goth/Black-LUX/releases).

Debian, Ubuntu et dérivés :

```bash
sudo apt install ./Black.LUX_*_amd64.deb
```

Windows : lancez l'installateur `.exe`.

> [!NOTE]
> **Windows SmartScreen peut afficher « Windows a protégé votre ordinateur ».** L'installateur n'est pas signé, car un certificat est payant. Si vous l'avez téléchargé depuis ce dépôt, cliquez sur **Informations complémentaires**, puis sur **Exécuter quand même**.

En ligne de commande : `black-lux fichier.conf` ou `black-lux dossier/`.

## Raccourcis

| Touche | Action |
|---|---|
| `Ctrl+P` | Fichiers et commandes |
| `Ctrl+O`, `Ctrl+Maj+O` | Ouvrir des fichiers, un dossier |
| `Ctrl+S`, `Ctrl+Maj+S` | Enregistrer, enregistrer sous |
| `Ctrl+Maj+T` | Rouvrir l'onglet fermé |
| `Ctrl+F` | Rechercher et remplacer |
| `Ctrl+Maj+F` | Rechercher et remplacer dans le dossier |
| `Ctrl+E` | Aperçu côte à côte |
| `Ctrl+B` | Afficher ou masquer les dossiers |
| `Ctrl+Espace`, `Tab` | Proposer la fin d'un mot, l'accepter |
| `Ctrl+Alt+F` | Replier ou déplier le bloc |
| `Alt+0`, `Alt+Maj+0` | Tout replier, tout déplier |
| `Ctrl+:` | Commenter la ligne |
| `Ctrl+Maj+D` | Dupliquer la ligne |
| `F9` | Trier les lignes |
| `Ctrl+Maj+I` | Imprimer |
| `Ctrl+,` | Options |
| `Ctrl++`, `Ctrl+-` | Taille du texte |
| `F10` | Menus au clavier |
| `F11` | Plein écran |
| `Ctrl+Tab` | Onglet suivant |

## Confidentialité et sécurité

- Aucun traqueur, aucune télémétrie. La seule connexion est la recherche de mises à jour sur GitHub au démarrage, sans donnée personnelle ajoutée. Elle se désactive dans **Options**.
- Une mise à jour ne s'installe qu'à votre demande, et seulement si sa signature est valide. Vos réglages ne sont jamais modifiés.
- L'application ne lit et n'écrit que dans les fichiers et dossiers que vous avez ouverts.
- Les images distantes d'un aperçu ne sont pas chargées.
- Les brouillons et versions précédentes sont stockés en clair dans vos données utilisateur, lisibles par votre seul compte sous Linux.

## Construire

Prérequis : Rust 1.88 ou plus, Node.js 22 et les [dépendances de Tauri](https://v2.tauri.app/start/prerequisites/).

```bash
npm ci
npm run tauri dev
npm run tauri build
```

Vérifications :

```bash
npm test
python3 scripts/references.py --check
cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
```

Les codes `[MOD-NN]` des sources sont expliqués dans [docs/REFERENCES.md](docs/REFERENCES.md).

## Limites actuelles

- Fichiers de 20 Mo au plus.
- Les fils et la complétion s'arrêtent à 300 000 caractères par fichier, la vérification à 400 000.
- La vérification porte sur la syntaxe, pas sur les variables ou les types.
- L'aperçu n'affiche pas encore les images et feuilles de style locales liées.
- Le texte de l'aperçu ne se sélectionne pas : copiez-le depuis le code.
- La recherche dans un dossier ignore les fichiers binaires, les liens symboliques et les dossiers `.git`, `node_modules`, `target`, `vendor` et assimilés.

## Licence

[GPL-3.0](LICENSE). Polices Figtree et JetBrains Mono sous licence SIL OFL 1.1, éditeur CodeMirror sous licence MIT.
