import { StreamLanguage } from "@codemirror/language";

const NOMBRE = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)[a-zA-Z]?\w*/;
const MOT = /^[\p{L}_][\p{L}\p{N}_]*/u;

const ensemble = (texte, insensible) => new Set((insensible ? texte.toLowerCase() : texte).split(/\s+/).filter(Boolean));
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ancre = (r) => new RegExp(`^(?:${r.source})`, r.flags.replace("g", ""));

// [GEN-01]
export function generique({ ligne = [], blocs = [], chaines = `"'`, mots = "", types = "", atomes = "", fonctions = "", insensible = false, mot = MOT, nombre = NOMBRE, debut = [], extras = [], echappement = true, imbrique = false }) {
  const listes = [["keyword", mots], ["typeName", types], ["atom", atomes], ["variableName.standard", fonctions]].map(([t, m]) => [t, ensemble(m, insensible)]);
  const commentaire = ligne.length ? new RegExp(`^(?:${ligne.map(echapper).join("|")})`, insensible ? "i" : "") : null;
  const ouvre = blocs.map(([o, f, t = "comment"]) => ({ o, f, t }));
  const enTete = debut.map(([r, t]) => [ancre(r), t]);
  const partout = extras.map(([r, t]) => [ancre(r), t]);
  const reMot = ancre(mot);
  const reNombre = nombre && ancre(nombre);

  // [GEN-02]
  const fermer = (flux, etat) => {
    const { o, f, t } = etat.bloc;
    while (!flux.eol()) {
      if (flux.match(f)) {
        if (--etat.niveau === 0) {
          etat.bloc = null;
          return t;
        }
      } else if (imbrique && o !== f && flux.match(o)) etat.niveau++;
      else flux.next();
    }
    return t;
  };

  return StreamLanguage.define({
    name: "generique",
    startState: () => ({ bloc: null, niveau: 0 }),
    copyState: (e) => ({ ...e }),
    languageData: {
      commentTokens: { ...(ligne[0] ? { line: ligne[0] } : {}), ...(blocs[0] && (blocs[0][2] ?? "comment") === "comment" ? { block: { open: blocs[0][0], close: blocs[0][1] } } : {}) },
    },
    // [GEN-03]
    token(flux, etat) {
      if (etat.bloc) return fermer(flux, etat);
      if (flux.sol()) for (const [r, t] of enTete) if (flux.match(r)) return t;
      if (flux.eatSpace()) return null;
      for (const b of ouvre)
        if (flux.match(b.o)) {
          etat.bloc = b;
          etat.niveau = 1;
          return fermer(flux, etat);
        }
      if (commentaire && flux.match(commentaire)) {
        flux.skipToEnd();
        return "comment";
      }
      for (const [r, t] of partout) if (flux.match(r)) return t;
      const c = flux.peek();
      if (chaines.includes(c)) {
        flux.next();
        for (let x = flux.next(); x && x !== c; x = flux.next()) if (echappement && x === "\\") flux.next();
        return "string";
      }
      if (reNombre && flux.match(reNombre)) return "number";
      const m = flux.match(reMot);
      if (m && m[0]) {
        const cle = insensible ? m[0].toLowerCase() : m[0];
        for (const [t, l] of listes) if (l.has(cle)) return t;
        return flux.peek() === "(" ? "variableName.function" : null;
      }
      flux.next();
      return null;
    },
  });
}
