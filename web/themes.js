// [THM-01]
const CLES = ["--tint", "--ink", "--soft", "--acc", "--on", "--c1", "--c2", "--c3", "--c4", "--c5", "--c6"];

export const THEMES = {
  nuit: { nom: "Chambre noire", mode: "dark", c: ["#151214", "#f3ecea", "#b9adab", "#ff5c67", "#1b0507", "#978a88", "#ff8a8f", "#e8c07d", "#f2a65e", "#f6e3c5", "#c9a7c7"] },
  fjord: { nom: "Fjord", mode: "dark", c: ["#0f1c20", "#e6f0ef", "#a3b7b8", "#5ccfc0", "#04211d", "#7f9799", "#6fd3c7", "#c5dc92", "#f0b57a", "#a5cdf2", "#d3b4e8"] },
  argent: { nom: "Argentique", mode: "dark", c: ["#1c1c1c", "#f0f0ee", "#b4b4b0", "#e8e8e4", "#111111", "#8d8d89", "#ffffff", "#c4c4be", "#dcd6c2", "#e6e6e0", "#adb3b8"] },
  jour: { nom: "Plein jour", mode: "light", c: ["#fbf8f4", "#231d1c", "#5e5452", "#b8273a", "#ffffff", "#706663", "#a81f35", "#3d6b21", "#8f4a00", "#1d4f91", "#6d3a86"] },
};

export const couleurs = (r) => {
  const t = THEMES[r.theme];
  const v = Object.fromEntries(CLES.map((k, i) => [k, t.c[i]]));
  if (r.accent) {
    const n = parseInt(r.accent.slice(1), 16);
    v["--acc"] = r.accent;
    v["--on"] = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140 ? "#111111" : "#ffffff";
  }
  return v;
};
