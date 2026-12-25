// [THM-01]
const s = (couleur, italique = false, gras = false) => ({ couleur, gras, italique });
const interne = (nom, mode, [fond, texte, discret, accent, c1, c2, c3, c4, c5, c6]) => ({
  nom, mode, police: "",
  interface: { fond, texte, discret, accent },
  syntaxe: { commentaire: s(c1, true), motCle: s(c2), chaine: s(c3), nombre: s(c4), definition: s(c5), attribut: s(c6) },
});

export const THEMES = {
  nuit: interne("Chambre noire", "sombre", ["#151214", "#f3ecea", "#b9adab", "#ff5c67", "#978a88", "#ff8a8f", "#e8c07d", "#f2a65e", "#f6e3c5", "#c9a7c7"]),
  fjord: interne("Fjord", "sombre", ["#0f1c20", "#e6f0ef", "#a3b7b8", "#5ccfc0", "#7f9799", "#6fd3c7", "#c5dc92", "#f0b57a", "#a5cdf2", "#d3b4e8"]),
  argent: interne("Argentique", "sombre", ["#1c1c1c", "#f0f0ee", "#b4b4b0", "#e8e8e4", "#8d8d89", "#ffffff", "#c4c4be", "#dcd6c2", "#e6e6e0", "#adb3b8"]),
  jour: interne("Plein jour", "clair", ["#fbf8f4", "#231d1c", "#5e5452", "#b8273a", "#706663", "#a81f35", "#3d6b21", "#8f4a00", "#1d4f91", "#6d3a86"]),
};

export const INTERFACE = [["fond", "Fond"], ["texte", "Texte"], ["discret", "Texte discret"], ["accent", "Accent"], ["selection", "Sélection"]];
export const SYNTAXE = [["commentaire", "Commentaires"], ["motCle", "Mots-clés, balises"], ["chaine", "Chaînes de texte"], ["nombre", "Nombres, constantes"], ["definition", "Fonctions, types, titres"], ["attribut", "Attributs, propriétés"]];

// [THM-02]
const perso = new Map();
let essai = null;
export const PREFIXE = "perso:";
export const ranger = (liste) => {
  perso.clear();
  for (const { id, theme } of liste) perso.set(PREFIXE + id, theme);
};
export const essayer = (theme) => (essai = theme);
export const tousLesThemes = () => [...Object.entries(THEMES), ...perso];
export const estPerso = (cle) => perso.has(cle);
export const themeDe = (r) => essai ?? THEMES[r.theme] ?? perso.get(r.theme) ?? THEMES.nuit;

// [THM-03]
const composantes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const luminance = (c) => {
  const [r, v, b] = composantes(c).map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
export const contraste = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// [THM-05]
const melanger = (a, b, part) => `#${composantes(a).map((x, i) => Math.round(x * part + composantes(b)[i] * (1 - part)).toString(16).padStart(2, "0")).join("")}`;
export const selectionDe = (r) => {
  const { fond, accent, selection } = themeDe(r).interface;
  return (!essai && r.selection) || selection || melanger((!essai && r.accent) || accent, fond, 0.32);
};

// [THM-04]
export const pile = (police) => `${police ? `"${police}",` : ""}"JetBrains Mono",Consolas,monospace`;
export const couleurs = (r) => {
  const t = themeDe(r);
  const accent = (!essai && r.accent) || t.interface.accent;
  const selection = (!essai && r.selection) || t.interface.selection;
  const v = {
    "--sel": selection || `color-mix(in srgb,${accent} 32%,transparent)`, "--choix": selection || `color-mix(in srgb,${accent} 24%,transparent)`,
    "--tint": t.interface.fond, "--ink": t.interface.texte, "--soft": t.interface.discret, "--acc": accent,
    "--on": contraste(accent, "#111111") > contraste(accent, "#ffffff") ? "#111111" : "#ffffff",
    "--police": pile(t.police), "--fl": t.mode === "clair" ? ".52" : ".8", "--surf": t.mode === "clair" ? "#ffffff" : "#151214", "--faute": t.mode === "clair" ? "#c81e2b" : "#ff6b62",
  };
  SYNTAXE.forEach(([cle], i) => {
    const { couleur, gras, italique } = t.syntaxe[cle];
    v[`--c${i + 1}`] = couleur;
    v[`--g${i + 1}`] = gras ? "600" : "400";
    v[`--i${i + 1}`] = italique ? "italic" : "normal";
  });
  return v;
};
