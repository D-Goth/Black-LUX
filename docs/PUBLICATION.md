# Publier une version de Black L.U.X.

Une version publiée contient un installateur Windows, un paquet `.deb` et un fichier `latest.json` signé, que l'application lit pour se mettre à jour. Rien ne part tant que le mainteneur n'a pas lancé le script de publication.

## Une seule fois : la clé de signature

L'application refuse toute mise à jour qui n'est pas signée par sa clé. Cette clé est propre à Black L.U.X.

1. Depuis un clone du dépôt, après `npm ci` :
   - Linux : `npm run tauri signer generate -- -w ~/.tauri/lux.key`
   - Windows : `npm run tauri signer generate -- -w "%USERPROFILE%\.tauri\lux.key"`
2. Dans le dépôt sur GitHub, **Settings › Secrets and variables › Actions › New repository secret** :
   - `TAURI_SIGNING_PRIVATE_KEY` : le contenu de `lux.key` ;
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` : son mot de passe.
3. Le contenu de `lux.key.pub`, qui est public, va dans `plugins.updater.pubkey` de `src-tauri/tauri.conf.json`.

La clé privée et son mot de passe ne doivent jamais entrer dans le dépôt. GitHub ne permet pas de relire un secret : gardez-en une copie en lieu sûr. Si la clé est perdue, chaque utilisateur devra réinstaller l'application à la main.

## Publier

1. Ajoutez une section `## x.y.z — date` en tête de `CHANGELOG.md` : elle devient le texte de la version.
2. Montez la version dans `src-tauri/Cargo.toml`, lancez `cargo check` pour mettre à jour `Cargo.lock`, puis fusionnez dans `main`.
3. Lancez `scripts/publier.sh` (Linux) ou `scripts\publier.bat` (Windows).

Le script lit la version de `main`, demande confirmation, puis pose le tag. GitHub construit, signe et publie. En cas d'échec, corrigez la cause et relancez le script : il propose de reposer le tag, et le brouillon est repris.

## Côté utilisateur

- La recherche de version se fait au démarrage. Elle se désactive dans **Apparence et réglages**.
- **Installer et redémarrer** garde la session, télécharge, vérifie la signature, installe et relance. Sous Linux, le mot de passe administrateur est demandé, car le paquet `.deb` s'installe pour tout le système.
- Une copie compilée depuis les sources signale la nouvelle version sans l'installer.
