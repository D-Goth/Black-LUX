import { EditorState, Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { StreamLanguage, ensureSyntaxTree, language, syntaxTree } from "@codemirror/language";
import { acceptCompletion, autocompletion, closeCompletion, completionStatus, moveCompletionSelection, selectedCompletionIndex, startCompletion } from "@codemirror/autocomplete";
import { linter } from "@codemirror/lint";
import { T } from "./langue.js";

// [AID-01]
const LIMITE = 300000;
const cache = new WeakMap();
function motsDe(doc) {
  if (cache.has(doc)) return cache.get(doc);
  const compte = new Map();
  if (doc.length <= LIMITE) for (const [m] of doc.toString().matchAll(/[\p{L}_$][\p{L}\p{N}_$]{2,40}/gu)) compte.set(m, (compte.get(m) ?? 0) + 1);
  cache.set(doc, compte);
  return compte;
}
const clesParLangue = new WeakMap();
function motsCles(l) {
  if (!clesParLangue.has(l)) clesParLangue.set(l, l instanceof StreamLanguage ? [] : l.parser.nodeSet.types.map((t) => t.name).filter((n) => /^[a-z][a-z_]{2,}$/.test(n)));
  return clesParLangue.get(l);
}

// [AID-02]
const PROSE = new Set(["markdown", "xml", "json", "yaml"]);
const source = (voisins) => (c) => {
  const mot = c.matchBefore(/[\p{L}_$][\p{L}\p{N}_$]*/u);
  const l = c.state.facet(language);
  if (!c.explicit) {
    if (!mot || mot.to - mot.from < 2 || !l || PROSE.has(l.name)) return null;
    if (/comment|string/i.test(syntaxTree(c.state).resolveInner(c.pos, -1).name)) return null;
  }
  const saisi = mot?.text ?? "";
  const vus = new Map();
  if (l) for (const m of motsCles(l)) vus.set(m, 0);
  for (const doc of voisins()) for (const m of motsDe(doc).keys()) vus.set(m, -2);
  for (const [m, n] of motsDe(c.state.doc)) if (m !== saisi || n > 1) vus.set(m, 1);
  vus.delete(saisi);
  const autres = c.state.languageDataAt("autocomplete", c.pos).filter((f) => typeof f === "function" && !f.maison);
  for (const f of autres) {
    const r = f(c);
    if (r?.options) for (const o of r.options) vus.delete(o.label);
  }
  return vus.size ? { from: mot?.from ?? c.pos, options: [...vus].map(([label, boost]) => ({ label, boost })), validFor: /^[\p{L}\p{N}_$]*$/u } : null;
};
const accepter = (vue) => {
  if (completionStatus(vue.state) !== "active") return false;
  if (selectedCompletionIndex(vue.state) === null) moveCompletionSelection(true)(vue);
  return acceptCompletion(vue);
};
export const completion = (voisins) => {
  const donnees = [{ autocomplete: Object.assign(source(voisins), { maison: true }) }];
  return [
    EditorState.languageData.of(() => donnees),
    autocompletion({ icons: false, defaultKeymap: false, selectOnOpen: false, maxRenderedOptions: 40 }),
    Prec.highest(
      keymap.of([
        { key: "Ctrl-Space", run: startCompletion },
        { key: "Tab", run: accepter },
        { key: "Enter", run: acceptCompletion },
        { key: "Escape", run: closeCompletion },
        { key: "ArrowDown", run: moveCompletionSelection(true) },
        { key: "ArrowUp", run: moveCompletionSelection(false) },
        { key: "PageDown", run: moveCompletionSelection(true, "page") },
        { key: "PageUp", run: moveCompletionSelection(false, "page") },
      ]),
    ),
  ];
};

// [AID-03]
const VERIFIES = new Set(["JavaScript", "JSON", "CSS", "HTML", "XML", "YAML", "Python", "PHP", "Rust"]);
const EXCUSES = {
  JavaScript: (n, avant, apres) => n.parent?.name === "ImportDeclaration" || (/[\]}]\s*$/.test(avant) && /^=/.test(apres)),
  Python: (n) => /^(Yield|With|Literal)/.test(n.parent?.name ?? "") || n.parent?.name.endsWith("Pattern"),
  PHP: (n, avant, apres) => apres.startsWith("&$") || /(::|function)\s*$/.test(avant),
  XML: (n, avant, apres, texte) => /<!DOCTYPE[^>]*\[/.test(texte),
};
export const verifie = (nom) => VERIFIES.has(nom);

// [AID-04]
export function fautes(arbre, texte, nom) {
  if (!verifie(nom)) return [];
  const trouvees = [];
  let doute = false;
  arbre.iterate({
    mode: 8,
    enter(r) {
      if (doute || !r.type.isError) return !doute;
      const n = r.node;
      doute = !!EXCUSES[nom]?.(n, texte.slice(Math.max(0, r.from - 30), r.from), texte.slice(r.from, r.from + 30), texte);
      const ligne = texte.slice(trouvees.at(-1)?.from ?? 0, r.from);
      if (trouvees.length < 20 && (!trouvees.length || ligne.includes("\n"))) trouvees.push({ from: r.from, to: r.to });
      return !doute;
    },
  });
  return doute ? [] : trouvees;
}

// [AID-05]
const POIDS = 400000;
export const verification = (nom, bilan) =>
  linter(
    (vue) => {
      const { doc } = vue.state;
      const arbre = verifie(nom()) && doc.length <= POIDS ? ensureSyntaxTree(vue.state, doc.length, 200) : null;
      const liste = arbre ? fautes(arbre, doc.toString(), nom()) : [];
      const diagnostics = liste.map(({ from, to }) => {
        const manque = from === to;
        const l = doc.lineAt(from);
        const de = manque && from > l.from ? from - 1 : from;
        const a = Math.min(Math.max(manque ? from : to, de + 1), Math.max(l.to, de));
        return { from: de, to: a, severity: "error", message: T(manque ? "Il manque quelque chose ici, ou juste avant." : "Syntaxe inattendue.") };
      });
      bilan(diagnostics);
      return diagnostics;
    },
    { delay: 700 },
  );
