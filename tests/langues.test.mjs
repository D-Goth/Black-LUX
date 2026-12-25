import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { LANGUES, T, choisirLangue, langueSysteme, touche, traduireErreur } from "../web/langue.js";
import { LANGAGES } from "../web/langages.js";
import { FONDS } from "../web/fonds.js";
import { parser } from "@lezer/javascript";
import { INTERFACE, SYNTAXE, THEMES } from "../web/themes.js";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const chaine = (s) => JSON.parse(`"${s}"`);
const FRANCAIS = /[éèêàçùôîÉÀ«»…]|^(?:Assembleur|Texte)/;

function sources() {
  const s = new Set(["Maj", "Ctrl+:"]);
  const html = lire("web/index.html").replace(/<svg.*?<\/svg>/gs, "").replace(/<datalist.*?<\/datalist>/gs, "");
  const neutres = new Set(["Black L.U.X.", "Aa", ".*", "|ab|", "✕", "Langue / Language", "JetBrains Mono", "…", "Enter", "Escape", "Windows-1252", "dossier reste", "Digit0", "Ctrl-Space", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "JavaScript", "Python", "Rust", "ImportDeclaration", "Pattern"]);
  for (const m of html.split("<body>")[1].matchAll(/>([^<>]+)<|(?:title|aria-label|placeholder)="([^"]+)"/g)) {
    const t = m[1] ?? m[2];
    if (t.trim() && !neutres.has(t)) s.add(t);
  }
  for (const f of ["app.js", "recherche.js", "editeur.js", "aide.js", "fils.js"]) {
    const js = lire(`web/${f}`);
    parser.parse(js).iterate({
      enter(n) {
        const parent = n.node.parent;
        if (n.name !== "String" || parent.name === "ImportDeclaration" || (parent.name === "Property" && parent.firstChild.from === n.from)) return;
        const t = JSON.parse(js.slice(n.from, n.to).replace(/^'.*'$/s, '""'));
        const appel = parent.name === "ArgList" ? parent.parent : parent.parent.parent;
        const traduit = appel?.name === "CallExpression" && /^T\(/.test(js.slice(appel.from, n.from)) && !js.slice(appel.from, n.from).includes("{");
        if ((traduit && /\p{L}|%/u.test(t)) || /^\$ |[éèêàçùôîÉÀ«»…]|\p{L} \p{L}|^\p{Lu}\p{Ll}{3,}|\{n\|/u.test(t) && !neutres.has(t) && !/^Ctrl\+/.test(t)) s.add(t);
      },
    });
  }
  for (const nom of ["Fichier", "Édition", "Affichage", "Code"]) s.add(nom);
  for (const [, nom] of [...INTERFACE, ...SYNTAXE]) s.add(nom);
  for (const t of Object.values(THEMES)) s.add(t.nom);
  for (const [nom] of Object.values(FONDS)) s.add(nom);
  for (const l of LANGAGES) if (FRANCAIS.test(l.nom) || /erreurs|Registre|Ressources|Nuanceurs|Journal/.test(l.nom)) s.add(l.nom);
  for (const f of readdirSync(new URL("../src-tauri/src", import.meta.url))) {
    const rs = lire(`src-tauri/src/${f}`).split("#[cfg(test)]")[0];
    for (const m of rs.matchAll(/#\[error\("([^"]+)"\)\]|(?:MiseAJour|Theme|Systeme|Ok)\(\s*(?:format!\(\s*)?"([^"]+)"/g)) s.add((m[1] ?? m[2]).replace(/\{[a-z]+\}/g, "{0}"));
    for (const m of rs.matchAll(/"([^"]+\.)"\s*\.into\(\)/g)) s.add(m[1]);
  }
  return s;
}

const jetons = (t) => [...new Set([...t.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();

for (const [code, langue] of Object.entries(LANGUES).filter(([c]) => c !== "fr"))
  test(`la traduction ${code} est complète`, () => {
    const attendus = sources();
    const presents = Object.keys(langue.textes);
    assert.deepEqual([...attendus].filter((t) => !presents.includes(t)), [], "textes sans traduction");
    assert.deepEqual(presents.filter((t) => !attendus.has(t)), [], "traductions inutilisées");
    for (const [t, v] of Object.entries(langue.textes)) assert.equal(jetons(v), jetons(t), t);
  });

test("les valeurs, les pluriels et les erreurs sont traduits", () => {
  assert.equal(langueSysteme(["de-DE", "en-GB", "fr-FR"]), "en");
  assert.equal(langueSysteme(["fr-CA"]), "fr");
  assert.equal(langueSysteme(["ja"]), "en");
  choisirLangue("fr");
  assert.equal(T("{n} {n|octet|octets}", { n: 0 }), "0 octet");
  assert.equal(touche("Ctrl+Maj+S"), "Ctrl+Maj+S");
  choisirLangue("en");
  assert.equal(T("{n} {n|octet|octets}", { n: 0 }), "0 bytes");
  assert.equal(T("{nom} enregistré.", { nom: "{n}.txt" }), "{n}.txt saved.");
  assert.equal(T("constructor"), "constructor");
  assert.equal(touche("Ctrl+Maj+S"), "Ctrl+Shift+S");
  assert.equal(traduireErreur("Mise à jour impossible : GitHub est injoignable."), "Update failed: GitHub cannot be reached.");
  assert.equal(traduireErreur("Le caractère « ≠ » n'existe pas en Windows-1252. Choisissez UTF-8 pour enregistrer."), "The character “≠” does not exist in Windows-1252. Choose UTF-8 to save.");
});
