import en from "./langues/en.json" with { type: "json" };

// [TRD-01]
export const LANGUES = { fr: { nom: "Français", textes: {} }, en };
let code = "fr";
export const langueSysteme = (preferees = navigator.languages) => preferees.map((l) => l.slice(0, 2).toLowerCase()).find((l) => Object.hasOwn(LANGUES, l)) ?? "en";
export const choisirLangue = (voulue) => (code = Object.hasOwn(LANGUES, voulue ?? "") ? voulue : langueSysteme());
export const locale = () => navigator.languages.find((l) => l.slice(0, 2).toLowerCase() === code) ?? code;

// [TRD-02]
const nombre = (n) => n.toLocaleString(locale());
const cherche = (texte) => (Object.hasOwn(LANGUES[code].textes, texte) ? LANGUES[code].textes[texte] : texte);
export function T(texte, valeurs = null) {
  const s = cherche(texte);
  if (!valeurs) return s;
  return s.replace(/\{(\w+)(?:\|([^|}]*)\|([^|}]*))?\}/g, (_, cle, un, plusieurs) => {
    const v = valeurs[cle];
    if (un !== undefined) return new Intl.PluralRules(code).select(v) === "one" ? un : plusieurs;
    return typeof v === "number" ? nombre(v) : v;
  });
}
export const touche = (t) => (t === "Ctrl+:" ? T(t) : t.replace("Maj", T("Maj")));

// [TRD-03]
export function traduireErreur(e) {
  const texte = String(e);
  const direct = cherche(texte);
  if (direct !== texte) return direct;
  for (const [cle, valeur] of Object.entries(LANGUES[code].textes)) {
    if (!cle.includes("{0}")) continue;
    const m = new RegExp(`^${cle.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.+)")}$`, "s").exec(texte);
    if (m) return valeur.replace(/\{(\d)\}/g, (_, i) => traduireErreur(m[+i + 1]));
  }
  return texte;
}

// [TRD-04]
const ATTRIBUTS = ["title", "aria-label", "placeholder"];
let reperes = null;
export function traduirePage() {
  if (!reperes) {
    reperes = [];
    const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (marche.nextNode()) {
      const n = marche.currentNode;
      if (n.nodeType === Node.TEXT_NODE) {
        if (n.data.trim()) reperes.push([(t) => (n.data = t), n.data]);
      } else for (const a of ATTRIBUTS) if (n.hasAttribute(a)) reperes.push([(t) => n.setAttribute(a, t), n.getAttribute(a)]);
    }
  }
  document.documentElement.lang = code;
  for (const [poser, texte] of reperes) poser(T(texte));
}
