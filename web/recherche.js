import { SearchQuery, closeSearchPanel, findNext, findPrevious, getSearchQuery, openSearchPanel, replaceAll, replaceNext, search, setSearchQuery } from "@codemirror/search";
import { T } from "./langue.js";
import { runScopeHandlers } from "@codemirror/view";

const PLAFOND = 5000;

const bouton = (texte, titre, action) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = T(texte);
  b.title = T(titre);
  b.setAttribute("aria-label", b.title);
  b.onclick = action;
  return b;
};

const champ = (titre) => {
  const i = document.createElement("input");
  i.placeholder = T(titre);
  i.setAttribute("aria-label", i.placeholder);
  i.spellcheck = false;
  return i;
};

// [RCH-01]
function panneau(vue) {
  const dom = document.createElement("div");
  dom.className = "recherche";
  const q = champ("Rechercher");
  q.setAttribute("main-field", "true");
  const r = champ("Remplacer par");
  const nombre = document.createElement("span");
  const bascule = (texte, titre) => {
    const b = bouton(texte, titre, () => {
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
      valider();
    });
    b.setAttribute("aria-pressed", "false");
    return b;
  };
  const casse = bascule("Aa", "Respecter la casse");
  const motif = bascule(".*", "Expression régulière");
  const actif = (b) => b.getAttribute("aria-pressed") === "true";

  // [RCH-02]
  const compter = () => {
    const requete = getSearchQuery(vue.state);
    if (!requete.search) return (nombre.textContent = "");
    if (!requete.valid) return (nombre.textContent = T("Motif invalide"));
    const { from, to } = vue.state.selection.main;
    let total = 0;
    let rang = 0;
    const curseur = requete.getCursor(vue.state);
    for (let m = curseur.next(); !m.done && total < PLAFOND; m = curseur.next()) {
      total++;
      if (m.value.from === from && m.value.to === to) rang = total;
    }
    const affiche = total === PLAFOND ? `${PLAFOND}+` : total;
    nombre.textContent = !total ? T("Aucun") : rang ? T("{rang} sur {total}", { rang, total: affiche }) : T("{affiche} {n|résultat|résultats}", { affiche, n: total });
  };

  const valider = () => {
    vue.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: q.value, replace: r.value, caseSensitive: actif(casse), regexp: actif(motif), literal: !actif(motif) })) });
    compter();
  };
  const lire = () => {
    const requete = getSearchQuery(vue.state);
    q.value = requete.search;
    r.value = requete.replace;
    casse.setAttribute("aria-pressed", requete.caseSensitive);
    motif.setAttribute("aria-pressed", requete.regexp);
    compter();
  };
  q.oninput = r.oninput = valider;
  dom.onkeydown = (e) => {
    if (runScopeHandlers(vue, e, "search-panel")) return e.preventDefault();
    if (e.key === "Escape") {
      e.preventDefault();
      closeSearchPanel(vue);
      vue.focus();
    } else if (e.key === "Enter" && e.target === q) {
      e.preventDefault();
      (e.shiftKey ? findPrevious : findNext)(vue);
    } else if (e.key === "Enter" && e.target === r) {
      e.preventDefault();
      replaceNext(vue);
    }
  };
  dom.append(
    q, casse, motif, nombre,
    bouton("↑", "Résultat précédent", () => findPrevious(vue)),
    bouton("↓", "Résultat suivant", () => findNext(vue)),
    r,
    bouton("Remplacer", "Remplacer ce résultat", () => replaceNext(vue)),
    bouton("Tout remplacer", "Remplacer tous les résultats", () => replaceAll(vue)),
    bouton("✕", "Fermer la recherche", () => {
      closeSearchPanel(vue);
      vue.focus();
    }),
  );
  let attente;
  return {
    dom,
    top: true,
    mount() {
      lire();
      q.focus();
      q.select();
    },
    update(m) {
      if (m.transactions.some((tr) => tr.effects.some((e) => e.is(setSearchQuery))) && document.activeElement !== q && document.activeElement !== r) lire();
      if (m.docChanged || m.selectionSet) {
        clearTimeout(attente);
        attente = setTimeout(compter, 120);
      }
    },
    destroy: () => clearTimeout(attente),
  };
}

export const recherche = () => search({ top: true, literal: true, createPanel: panneau });
export { closeSearchPanel, openSearchPanel };
