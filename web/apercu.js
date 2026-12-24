import { Marked } from "marked";
import { couleurs, themeDe } from "./themes.js";

const marked = new Marked({ gfm: true, async: false });

export const enHtml = (texte) => marked.parse(texte);

// [APE-01]
export const genre = (nom, langage) => (langage === "Markdown" ? "md" : langage === "HTML" ? "html" : /\.svg$/i.test(nom) ? "svg" : null);

const feuille = (r, g) => {
  const c = couleurs(r);
  return `:root{color-scheme:${themeDe(r).mode === "clair" ? "light" : "dark"}}body{margin:0;padding:22px 26px;color:${c["--ink"]};font:16px/1.65 "Segoe UI",Ubuntu,system-ui,sans-serif;overflow-wrap:anywhere}h1,h2,h3,h4{line-height:1.2;margin:1.3em 0 .5em}h1{font-size:30px;margin-top:0}h2{font-size:22px}h3{font-size:18px}a{color:${c["--acc"]}}code,pre{font-family:${c["--police"]};font-size:14px;background:${c["--ink"]}18;border-radius:6px}code{padding:2px 6px}pre{padding:12px 14px;overflow:auto}pre code{padding:0;background:none}table{border-collapse:collapse}th,td{border:1px solid ${c["--ink"]}38;padding:6px 12px;text-align:left}blockquote{margin:1em 0;padding:10px 16px;background:${c["--acc"]}22;border-radius:8px}blockquote p{margin:0}img{max-width:100%}hr{border:0;border-top:1px solid ${c["--ink"]}38}li:has(>input){list-style:none;margin-left:-22px}${g === "svg" ? "body{display:grid;place-items:center;height:100vh;box-sizing:border-box}svg{width:100%;height:100%}" : ""}`;
};

// [APE-02]
export function apercu(cadre) {
  let montre = "";
  let cle = "";
  let texteMontre = null;
  const defileur = () => cadre.contentDocument?.scrollingElement;

  return {
    // [APE-03]
    suivre(defil) {
      const e = defileur();
      if (montre !== "md" || !e) return;
      const m = defil.scrollHeight - defil.clientHeight;
      e.scrollTop = m > 0 ? (defil.scrollTop / m) * (e.scrollHeight - e.clientHeight) : 0;
    },
    vider() {
      montre = "";
      texteMontre = null;
      cadre.onload = null;
      cadre.srcdoc = "";
    },
    montrer({ id, g, texte, r, defil }) {
      const c = `${id}|${g}|${JSON.stringify(couleurs(r))}`;
      if (c === cle && texte === texteMontre && montre) return;
      const meme = c === cle && montre === g;
      const corps = g === "md" ? marked.parse(texte) : g === "svg" ? texte.replace(/^\s*<\?xml[^>]*>/, "") : "";
      texteMontre = texte;
      if (g === "md" && meme && cadre.contentDocument?.body) {
        cadre.contentDocument.body.innerHTML = corps;
        this.suivre(defil);
        return;
      }
      const haut = meme ? (defileur()?.scrollTop ?? 0) : 0;
      montre = g;
      cle = c;
      cadre.style.background = g === "html" ? "#fff" : "";
      cadre.onload = () => {
        if (g === "md") this.suivre(defil);
        else if (defileur()) defileur().scrollTop = haut;
      };
      cadre.srcdoc = g === "html" ? texte : `<!DOCTYPE html><meta charset="utf-8"><style>${feuille(r, g)}</style><body>${corps}`;
    },
  };
}
