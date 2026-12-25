# Thèmes pour Black L.U.X.

Ces thèmes ne sont pas inclus dans l'application, pour la garder légère. Chacun tient dans un petit fichier `.luxtheme`.

## Installer un thème

1. Ouvrez le fichier `.luxtheme` de votre choix sur cette page, puis cliquez sur **Download raw file**.
2. Dans Black L.U.X., ouvrez **Options › Importer…** et choisissez le fichier.

## Partager le vôtre

1. Dans l'application : **Options › Créer un thème…**, puis **Exporter…**.
2. Proposez le fichier dans ce dossier par une pull request. Son nom doit rester celui donné par l'application.

Chaque proposition est contrôlée automatiquement. Un thème ne contient que des couleurs, des styles et un nom de police : il ne peut rien exécuter. Il est publié sous la licence du projet, la [GPL-3.0](../LICENSE).

## Format

Un fichier JSON de 64 Ko au plus :

| Champ | Contenu |
|---|---|
| `format` | `1` |
| `nom`, `auteur` | 60 caractères au plus, auteur facultatif |
| `mode` | `sombre` ou `clair` |
| `police` | nom d'une police installée, ou vide pour JetBrains Mono |
| `interface` | `fond`, `texte`, `discret`, `accent`, et `selection` si elle ne doit pas suivre l'accent |
| `syntaxe` | `commentaire`, `motCle`, `chaine`, `nombre`, `definition`, `attribut` |

Les couleurs s'écrivent `#rrggbb`. Chaque élément de `syntaxe` a une `couleur`, et peut être en `gras` ou en `italique`.
