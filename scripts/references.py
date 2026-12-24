#!/usr/bin/env python3
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
MOTIF = re.compile(r"^\s*(?://|/\*)\s*\[([A-Z]{3}-\d{2})\]\s*(?:\*/)?\s*$")
DOC = RACINE / "docs" / "REFERENCES.md"
PLACEHOLDER = "À documenter."


def codes():
    trouves = {}
    fichiers = sorted((RACINE / "src-tauri" / "src").glob("*.rs"))
    fichiers += sorted(p for p in (RACINE / "web").iterdir() if p.suffix in {".js", ".css"})
    fichiers += sorted((RACINE / "scripts").glob("*.mjs"))
    for fichier in fichiers:
        lignes = fichier.read_text(encoding="utf-8").splitlines()
        for i, ligne in enumerate(lignes):
            if not (m := MOTIF.match(ligne)):
                continue
            if m[1] in trouves:
                sys.exit(f"{m[1]} est utilisé deux fois.")
            extrait = [l.strip()[:110] for l in lignes[i + 1 :] if l.strip() and not l.strip().startswith("#[")][:1]
            trouves[m[1]] = (fichier.relative_to(RACINE).as_posix(), extrait[0])
    return trouves


def definitions():
    if not DOC.exists():
        return {}
    texte = DOC.read_text(encoding="utf-8")
    return dict(re.findall(r"^### ([A-Z]{3}-\d{2})\n\n(.+?)\n\n", texte, re.M | re.S))


def generer():
    connues = definitions()
    sortie = ["# Références du code\n", "Chaque code `[MOD-NN]` présent dans les sources est défini ici, avec la première ligne du bloc concerné.\nMise à jour : `python3 scripts/references.py`. Seules les définitions s'écrivent à la main.\n"]
    module = None
    for code, (fichier, extrait) in sorted(codes().items()):
        if code[:3] != module:
            module = code[:3]
            sortie.append(f"## {module}\n")
        langue = {".rs": "rust", ".js": "js", ".mjs": "js"}.get(pathlib.Path(fichier).suffix, "css")
        sortie.append(f"### {code}\n\n{connues.get(code, PLACEHOLDER)}\n\n`{fichier}`\n\n```{langue}\n{extrait}\n```\n")
    return "\n".join(sortie)


attendu = generer()
if "--check" in sys.argv:
    if PLACEHOLDER in attendu or not DOC.exists() or DOC.read_text(encoding="utf-8") != attendu:
        sys.exit("docs/REFERENCES.md n'est pas à jour : lancez python3 scripts/references.py puis complétez les définitions.")
    print("Références à jour.")
else:
    DOC.write_text(attendu, encoding="utf-8", newline="\n")
    print(f"{DOC.relative_to(RACINE)} écrit.")
