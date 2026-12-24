import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { highlightCode } from "@lezer/highlight";
import { teintes } from "./editeur.js";

const BALISES = new Set("A B BLOCKQUOTE BR CODE DEL DIV EM H1 H2 H3 H4 H5 H6 HR I IMG INPUT KBD LI OL P PRE S SPAN STRONG SUB SUP TABLE TBODY TD TH THEAD TR UL".split(" "));
const ATTRIBUTS = new Set(["align", "alt", "colspan", "rowspan", "start", "title", "checked"]);

// [IMP-01]
export function assainir(html) {
  const source = new DOMParser().parseFromString(html, "text/html").body;
  const copier = (noeud) => {
    if (noeud.nodeType === Node.TEXT_NODE) return document.createTextNode(noeud.data);
    if (noeud.nodeType !== Node.ELEMENT_NODE) return document.createTextNode("");
    if (["SCRIPT", "STYLE", "TEMPLATE", "IFRAME"].includes(noeud.tagName)) return document.createTextNode("");
    const enfants = [...noeud.childNodes].map(copier);
    if (!BALISES.has(noeud.tagName)) {
      const f = document.createDocumentFragment();
      f.append(...enfants);
      return f;
    }
    const e = document.createElement(noeud.tagName);
    for (const a of noeud.attributes) if (ATTRIBUTS.has(a.name)) e.setAttribute(a.name, a.value);
    if (e.tagName === "INPUT") e.type = "checkbox";
    if (e.tagName === "IMG" && /^data:image\/(png|jpeg|gif|webp);/.test(noeud.getAttribute("src") ?? "")) e.src = noeud.getAttribute("src");
    e.append(...enfants);
    return e;
  };
  const f = document.createDocumentFragment();
  f.append(...[...source.childNodes].map(copier));
  return f;
}

// [IMP-02]
export function feuilleCode(etat) {
  const code = etat.doc.toString();
  const arbre = ensureSyntaxTree(etat, code.length, 3000) ?? syntaxTree(etat);
  const liste = document.createElement("ol");
  let ligne = document.createElement("li");
  highlightCode(
    code,
    arbre,
    teintes,
    (texte, classes) => {
      if (!classes) return ligne.append(texte);
      const s = document.createElement("span");
      s.className = classes;
      s.textContent = texte;
      ligne.append(s);
    },
    () => {
      liste.append(ligne);
      ligne = document.createElement("li");
    },
  );
  if (ligne.childNodes.length) liste.append(ligne);
  return liste;
}
