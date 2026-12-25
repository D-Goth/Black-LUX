import { Facet, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, GutterMarker, ViewPlugin, gutter } from "@codemirror/view";
import { StreamLanguage, ensureSyntaxTree, foldAll, foldEffect, foldService, foldable, foldedRanges, language, unfoldAll, unfoldEffect } from "@codemirror/language";
import { analyser, liees } from "./analyse.js";
import { T } from "./langue.js";

export { unfoldAll };

// [FIL-01]
const LIMITE = 300000;
const reglage = Facet.define({ combine: (v) => v[0] ?? { trace: "marge", chaine: false, tous: false } });
const poser = StateEffect.define();
const calculer = (state) => {
  if (state.doc.length > LIMITE || !state.facet(language) || state.facet(language) instanceof StreamLanguage) return [];
  const arbre = ensureSyntaxTree(state, state.doc.length, 150);
  return arbre && analyser(arbre, (n) => state.sliceDoc(n.from, n.to));
};
const deplacer = (fonctions, changes) => {
  const neuves = new Map(fonctions.map((f) => [f, { ...f, from: changes.mapPos(f.from, 1), to: changes.mapPos(f.to, -1), debut: changes.mapPos(f.debut, 1), fin: changes.mapPos(f.fin, -1), corps: f.corps && { from: changes.mapPos(f.corps.from, 1), to: changes.mapPos(f.corps.to, -1) } }]));
  for (const f of neuves.values()) f.usages = f.usages.map((u) => ({ from: changes.mapPos(u.from, 1), to: changes.mapPos(u.to, -1), dans: neuves.get(u.dans) ?? null }));
  return [...neuves.values()];
};
const identite = (f) => `${f.classe?.nom ?? (f.classe?.classes ? "" : f.classe) ?? ""}.${f.nom}`;
const colorer = (fonctions, rangs) => {
  for (const f of fonctions) {
    const cle = identite(f);
    if (!rangs.has(cle)) rangs.set(cle, rangs.size);
    f.couleur = `oklch(var(--fl) .15 ${((20 + rangs.get(cle) * 137.508) % 360).toFixed(1)})`;
  }
  return fonctions;
};
const analyse = StateField.define({
  create: () => ({ fonctions: [], rangs: new Map(), aJour: false }),
  update(v, tr) {
    for (const e of tr.effects) if (e.is(poser)) return { fonctions: colorer(e.value, v.rangs), rangs: v.rangs, aJour: true };
    return tr.docChanged ? { fonctions: deplacer(v.fonctions, tr.changes), rangs: v.rangs, aJour: false } : v;
  },
});
const langueChangee = (u) => u.startState.facet(language) !== u.state.facet(language);
const suivi = ViewPlugin.fromClass(
  class {
    constructor(vue) {
      this.vue = vue;
      this.essais = 0;
      this.attendre(30);
    }
    update(u) {
      if (u.docChanged || langueChangee(u)) {
        this.essais = 0;
        this.attendre(300);
      }
    }
    attendre(ms) {
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => {
        const f = calculer(this.vue.state);
        if (f) this.vue.dispatch({ effects: poser.of(f) });
        else if (++this.essais < 20) this.attendre(150);
      }, ms);
    }
    destroy() {
      clearTimeout(this.minuteur);
    }
  },
);

// [FIL-02]
const fonctionsDe = (state) => state.field(analyse, false)?.fonctions ?? [];
const nommee = (state) => {
  const p = state.selection.main.head;
  return fonctionsDe(state).find((f) => (p >= f.from && p <= f.to) || f.usages.some((u) => p >= u.from && p <= u.to)) ?? null;
};
const entourante = (state) => {
  const p = state.selection.main.head;
  return fonctionsDe(state).filter((f) => f.corps && p >= f.debut && p <= f.fin).sort((a, b) => a.fin - a.debut - (b.fin - b.debut))[0] ?? null;
};
const montrees = (state) => {
  const { chaine, tous } = state.facet(reglage);
  if (tous) return new Map(fonctionsDe(state).map((f) => [f, 0]));
  const f = nommee(state);
  return f ? (chaine ? liees(f, true) : new Map([[f, 0]])) : new Map();
};
const affichees = StateField.define({
  create: montrees,
  update: (v, tr) => (tr.docChanged || tr.selection || tr.reconfigured || tr.effects.some((e) => e.is(poser)) ? montrees(tr.state) : v),
});

// [FIL-03]
const marques = EditorView.decorations.compute([affichees], (state) => {
  const l = [];
  for (const [f, rang] of state.field(affichees)) {
    if (!f.usages.length && rang) continue;
    const poserMarque = (de, a, classe) => a > de && l.push(Decoration.mark({ class: `fil ${classe}`, attributes: { style: `--f:${f.couleur}` } }).range(de, a));
    poserMarque(f.from, f.to, "source");
    if (f.usages.length) for (const u of f.usages) poserMarque(u.from, u.to, rang ? "loin" : "");
  }
  return Decoration.set(l, true);
});
const colonnes = (state) => {
  const prises = [];
  return [...state.field(affichees)].filter(([f]) => f.usages.length).map(([f, rang]) => {
    const pos = [f.from, ...f.usages.map((u) => u.from)];
    const [a, b] = [Math.min(...pos), Math.max(...pos)];
    let c = prises.findIndex((l) => l.every(([x, y]) => b < x || a > y));
    if (c < 0) c = prises.push([]) - 1;
    prises[c].push([a, b]);
    return { f, rang, c };
  });
};
const largeur = (state) => {
  const { trace, chaine, tous } = state.facet(reglage);
  if (trace !== "marge" || !fonctionsDe(state).length) return 0;
  const n = Math.max(0, ...colonnes(state).map((p) => p.c + 1));
  return 16 + 9 * Math.min(14, Math.max(chaine || tous ? 4 : 1, n));
};
class Cale extends GutterMarker {
  constructor(l) {
    super();
    this.l = l;
  }
  eq(o) {
    return o.l === this.l;
  }
  toDOM() {
    const e = document.createElement("div");
    e.style.width = `${this.l}px`;
    return e;
  }
}
const voie = gutter({ class: "voie", initialSpacer: (v) => new Cale(largeur(v.state)), updateSpacer: (s, u) => new Cale(largeur(u.state)) });

// [FIL-04]
const arrondi = (x) => Math.round(x * 10) / 10;
const traits = {
  marge({ x, large, c, y, bouts }) {
    const cx = large - 12 - Math.min(c, 13) * 9;
    return bouts.filter((b) => Math.abs(b.y - y) > 4).map((b) => {
      const s = Math.sign(b.y - y);
      const r = Math.min(6, Math.abs(b.y - y) / 2);
      return { d: `M${large - 3} ${y}H${cx + r}Q${cx} ${y} ${cx} ${y + r * s}V${b.y - r * s}Q${cx} ${b.y} ${cx + r} ${b.y}H${large - 3}`, x: large - 3, y: b.y };
    });
  },
  code({ x, y, h, bouts }) {
    return bouts.map((b) => {
      const s = Math.sign(b.y - y) || 1;
      const y0 = y + s * (h / 2 - 3);
      const y1 = b.y - s * (h / 2 - 3);
      const courbe = Math.min(120, Math.abs(y1 - y0) / 2);
      return { d: `M${x} ${y0}C${x} ${y0 + s * courbe} ${b.x} ${y1 - s * courbe} ${b.x} ${y1}`, x: b.x, y: y1 };
    });
  },
};
const SVG = "http://www.w3.org/2000/svg";
const forme = (nom, attributs) => {
  const e = document.createElementNS(SVG, nom);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  return e;
};
const dessin = ViewPlugin.fromClass(
  class {
    constructor(vue) {
      this.vue = vue;
      this.svg = forme("svg", { class: "fils", "aria-hidden": "true" });
      this.boutons = ["haut", "bas"].map((sens) => {
        const b = document.createElement("button");
        b.className = `horsvue ${sens}`;
        b.hidden = true;
        return vue.dom.appendChild(b);
      });
      this.defiler = () => this.demander();
      vue.scrollDOM.addEventListener("scroll", this.defiler, { passive: true });
      this.demander();
    }
    update() {
      this.demander();
    }
    destroy() {
      this.vue.scrollDOM.removeEventListener("scroll", this.defiler);
      this.svg.remove();
      this.boutons.forEach((b) => b.remove());
    }
    demander() {
      this.vue.requestMeasure({ key: this, read: (v) => this.lire(v), write: (m) => this.ecrire(m) });
    }
    lire(v) {
      const { state, scrollDOM } = v;
      const cadre = scrollDOM.getBoundingClientRect();
      const h = v.defaultLineHeight;
      const { trace, tous } = state.facet(reglage);
      const gauche = v.contentDOM.offsetLeft + 6;
      const situer = (p) => {
        const c = v.coordsAtPos(p, 1);
        if (c) return { x: arrondi(c.left - cadre.left + scrollDOM.scrollLeft + 5), y: arrondi((c.top + c.bottom) / 2 - cadre.top + scrollDOM.scrollTop) };
        const b = v.lineBlockAt(p);
        return { x: arrondi(gauche + Math.min(p - b.from, 60) * v.defaultCharacterWidth), y: arrondi(v.documentPadding.top + b.top + h / 2) };
      };
      const fente = v.dom.querySelector(".voie");
      const large = fente?.offsetWidth ?? 0;
      const lignes = colonnes(state).map(({ f, rang, c }) => {
        const bouts = [...new Map(f.usages.slice(0, 400).map((u) => situer(u.from)).map((b) => [trace === "marge" ? b.y : `${b.x},${b.y}`, b])).values()];
        return { couleur: f.couleur, rang, traits: (traits[trace] ?? traits.marge)({ ...situer(f.from), h, large, c, bouts }) };
      });
      const f = tous ? null : nommee(state);
      const [haut, bas] = [scrollDOM.scrollTop, scrollDOM.scrollTop + scrollDOM.clientHeight];
      const hors = [[], []];
      if (f) for (const u of [f, ...f.usages]) {
        const b = v.lineBlockAt(u.from);
        if (b.top + v.documentPadding.top + h / 2 < haut) hors[0].push(u);
        else if (b.top + v.documentPadding.top + h / 2 > bas) hors[1].push(u);
      }
      return { trace, tous, lignes, f, hors, gauche: trace === "marge" ? fente?.offsetLeft ?? 0 : 0 };
    }
    ecrire({ trace, tous, lignes, f, hors, gauche }) {
      const v = this.vue;
      const hote = trace === "marge" ? v.dom.querySelector(".cm-gutters") : v.scrollDOM;
      if (hote && this.svg.parentNode !== hote) hote.append(this.svg);
      this.svg.style.left = `${gauche}px`;
      this.svg.replaceChildren(...lignes.map((l) => {
        const g = forme("g", { opacity: trace === "marge" ? (l.rang ? 0.55 : 1) : tous ? 0.55 : l.rang ? 0.4 : 0.8, "stroke-width": l.rang ? 1.6 : 2.2 });
        g.style.color = l.couleur;
        g.append(...l.traits.flatMap((t) => [forme("path", { d: t.d }), forme("circle", { cx: t.x, cy: t.y, r: 2.7 })]));
        return g;
      }));
      this.boutons.forEach((b, i) => {
        const l = hors[i];
        b.hidden = !l.length;
        if (!l.length) return;
        const n = l.filter((u) => u !== f).length;
        const but = i ? l.reduce((a, u) => (u.from < a.from ? u : a)) : l.reduce((a, u) => (u.from > a.from ? u : a));
        b.style.setProperty("--f", f.couleur);
        b.textContent = n ? T(i ? "{n} {n|utilisation|utilisations} plus bas" : "{n} {n|utilisation|utilisations} plus haut", { n }) : T(i ? "Définition plus bas" : "Définition plus haut");
        b.onclick = () => v.dispatch({ effects: EditorView.scrollIntoView(but.from, { y: "center" }) });
      });
    }
  },
);

// [FIL-05]
export const socle = [analyse, suivi];
const visuel = [affichees, marques, voie, dessin];
export const fils = (r) => (r.fils === "non" ? [] : [reglage.of({ trace: r.fils, chaine: r.filsChaine, tous: r.filsTous }), visuel]);
export function impact(state) {
  if (!state.field(affichees, false) || state.facet(reglage).tous) return null;
  const f = nommee(state);
  if (!f) return null;
  const { chaine } = state.facet(reglage);
  const noms = [...new Set([...liees(f, chaine).keys()].filter((g) => g !== f).map((g) => g.nom))];
  return { nom: f.nom, couleur: f.couleur, n: f.usages.length, chaine, noms };
}

// [PLI-01]
const retrait = foldService.of((state, debut) => {
  if (!(state.facet(language) instanceof StreamLanguage)) return null;
  const marge = (t) => t.match(/^\s*/)[0].replace(/\t/g, "    ").length;
  const l = state.doc.lineAt(debut);
  if (!l.text.trim()) return null;
  const base = marge(l.text);
  let fin = l.to;
  for (let i = l.number + 1; i <= state.doc.lines; i++) {
    const s = state.doc.line(i);
    if (!s.text.trim()) continue;
    if (marge(s.text) <= base) break;
    fin = s.to;
  }
  return fin > l.to ? { from: l.to, to: fin } : null;
});
export const repli = [retrait];

// [PLI-02]
const plage = (state, f) => {
  const l = state.doc.lineAt(f.corps.from);
  const { from, to } = f.corps;
  const accolades = state.sliceDoc(from, from + 1) === "{";
  const r = accolades ? { from: from + 1, to: to - 1 } : { from: Math.min(l.to, from + 1), to };
  return r.to > r.from && state.doc.lineAt(r.to).number > l.number ? r : null;
};
const pli = (state, r) => {
  let trouve = null;
  foldedRanges(state).between(r.from, r.to, (from, to) => {
    if (from <= r.from + 1 && to >= r.to - 1) trouve = { from, to };
  });
  return trouve;
};
const aJour = (vue) => {
  if (vue.state.field(analyse).aJour) return;
  const f = calculer(vue.state);
  if (f) vue.dispatch({ effects: poser.of(f) });
};
const appliquer = (vue, plis) => {
  const effects = [];
  for (const [r, ferme] of plis) {
    const deja = pli(vue.state, r);
    if (ferme && !deja) effects.push(foldEffect.of(r));
    if (!ferme && deja) effects.push(unfoldEffect.of(deja));
  }
  if (effects.length) vue.dispatch({ effects });
  return true;
};

// [PLI-03]
export function replierIci(vue) {
  aJour(vue);
  const { state } = vue;
  const f = nommee(state) ?? entourante(state);
  let r = f?.corps && plage(state, f);
  const p = state.selection.main.head;
  for (let n = state.doc.lineAt(p).number; !r && n > 0; n--) {
    const l = state.doc.line(n);
    const c = foldable(state, l.from, l.to);
    if (c && c.to >= p) r = c;
  }
  return r ? appliquer(vue, [[r, !pli(state, r)]]) : false;
}
export function toutReplier(vue) {
  aJour(vue);
  const plis = fonctionsDe(vue.state).filter((f) => f.corps).map((f) => plage(vue.state, f)).filter(Boolean);
  return plis.length ? appliquer(vue, plis.map((r) => [r, true])) : foldAll(vue);
}
export const isolable = (state) => !!nommee(state);
export function isoler(vue) {
  aJour(vue);
  const { state } = vue;
  const f = nommee(state);
  if (!f) return false;
  const gardees = [...liees(f, state.facet(reglage).chaine).keys()];
  const utile = (g) => gardees.some((x) => x === g || (x.debut >= g.debut && x.fin <= g.fin));
  return appliquer(vue, fonctionsDe(state).filter((g) => g.corps).map((g) => [plage(state, g), !utile(g)]).filter(([r]) => r));
}
