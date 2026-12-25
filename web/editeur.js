import { Compartment, EditorSelection, EditorState, Text } from "@codemirror/state";
import { EditorView, crosshairCursor, drawSelection, dropCursor, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, highlightWhitespace, keymap, lineNumbers, rectangularSelection } from "@codemirror/view";
import { copyLineDown, redo, selectAll, undo, defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { highlightSelectionMatches } from "@codemirror/search";
import { tags as t } from "@lezer/highlight";
import { T, locale } from "./langue.js";
import { recherche } from "./recherche.js";
import { completion, verification } from "./aide.js";
import { fils, impact, isolable, isoler, repli, replierIci, socle, toutReplier, unfoldAll } from "./fils.js";

const retour = new Compartment();
const numeros = new Compartment();
const espaces = new Compartment();
const langue = new Compartment();
const lecture = new Compartment();
const phrases = new Compartment();
const trame = new Compartment();
const saisie = new Compartment();
const controle = new Compartment();
const marge = [lineNumbers(), foldGutter(), highlightActiveLineGutter()];

// [EDT-01]
export const teintes = HighlightStyle.define([
  { tag: t.comment, color: "var(--c1)", fontWeight: "var(--g1)", fontStyle: "var(--i1)" },
  { tag: [t.keyword, t.tagName, t.angleBracket, t.operatorKeyword, t.modifier], color: "var(--c2)", fontWeight: "var(--g2)", fontStyle: "var(--i2)" },
  { tag: [t.string, t.special(t.string), t.regexp, t.quote, t.inserted], color: "var(--c3)", fontWeight: "var(--g3)", fontStyle: "var(--i3)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color], color: "var(--c4)", fontWeight: "var(--g4)", fontStyle: "var(--i4)" },
  { tag: [t.definition(t.variableName), t.function(t.variableName), t.function(t.propertyName), t.typeName, t.className, t.namespace, t.heading, t.link], color: "var(--c5)", fontWeight: "var(--g5)", fontStyle: "var(--i5)" },
  { tag: [t.attributeName, t.propertyName, t.meta, t.annotation, t.macroName, t.standard(t.variableName), t.labelName, t.monospace], color: "var(--c6)", fontWeight: "var(--g6)", fontStyle: "var(--i6)" },
  { tag: t.deleted, color: "var(--c2)", fontWeight: "var(--g2)", fontStyle: "var(--i2)" },
  { tag: [t.heading, t.strong], fontWeight: "600" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
]);

// [EDT-02]
const PHRASES = {
  "Fold line": "Replier la ligne",
  "Unfold line": "Déplier la ligne",
  "folded code": "code replié",
  unfold: "déplier",
  "Control character": "Caractère de contrôle",
  "replaced match on line $": "remplacé à la ligne $",
  "replaced $ matches": "$ remplacements",
  "current match": "résultat actuel",
  "on line": "à la ligne",
};

const phrasesTraduites = () => EditorState.phrases.of(Object.fromEntries(Object.entries(PHRASES).map(([k, v]) => [k, T(v)])));

// [EDT-03]
export function trier(vue) {
  const { state } = vue;
  const s = state.selection.main;
  const debut = state.doc.lineAt(s.from);
  let fin = state.doc.lineAt(s.to);
  if (fin.from === s.to && fin.number > debut.number) fin = state.doc.line(fin.number - 1);
  const [de, a] = s.empty ? [0, state.doc.length] : [debut.from, fin.to];
  const lignes = state.sliceDoc(de, a).split("\n");
  const reste = s.empty && lignes.at(-1) === "" ? [lignes.pop()] : [];
  lignes.sort((x, y) => x.localeCompare(y, locale(), { numeric: true }));
  vue.dispatch({ changes: { from: de, to: a, insert: [...lignes, ...reste].join("\n") }, userEvent: "input" });
  return true;
}

export { copyLineDown, impact, isolable, isoler, redo, replierIci, selectAll, toggleComment, toutReplier, undo, unfoldAll };

// [EDT-04]
export function creer({ parent, surChange, surCurseur, surDefilement, surFautes, voisins, nomLangage }) {
  const aide = completion(voisins);
  const verif = verification(nomLangage, surFautes);
  const base = [
    socle,
    repli,
    EditorState.allowMultipleSelections.of(true),
    indentUnit.of("    "),
    highlightSpecialChars(),
    history(),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    syntaxHighlighting(teintes),
    recherche(),
    keymap.of([
      { key: "Mod-:", run: toggleComment },
      { key: "Mod-Shift-d", run: copyLineDown },
      { key: "F9", run: trier },
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...historyKeymap,
      ...foldKeymap,
      indentWithTab,
    ]),
    EditorView.updateListener.of((m) => {
      if (m.docChanged) surChange();
      if (m.docChanged || m.selectionSet || m.transactions.some((t) => t.effects.length)) surCurseur();
    }),
    EditorView.domEventHandlers({
      scroll: surDefilement,
      keydown(e, v) {
        if (e.code === "KeyF" && e.ctrlKey && e.altKey && !e.shiftKey) return replierIci(v);
        if (e.code === "Digit0" && e.altKey && !e.ctrlKey) return e.shiftKey ? unfoldAll(v) || true : toutReplier(v) || true;
        return false;
      },
    }),
  ];
  const vue = new EditorView({ parent, state: EditorState.create({ doc: "" }) });

  return {
    vue,
    etat(texte, langage, curseur = 0) {
      const doc = Text.of(texte.split("\n"));
      return EditorState.create({
        doc,
        selection: EditorSelection.cursor(Math.min(curseur, doc.length)),
        extensions: [retour.of([]), numeros.of([]), trame.of([]), saisie.of([]), controle.of([]), espaces.of([]), lecture.of([]), phrases.of(phrasesTraduites()), langue.of(langage.charge()), base],
      });
    },
    options({ r, lectureSeule }) {
      vue.dispatch({
        effects: [
          retour.reconfigure(r.retour ? EditorView.lineWrapping : []),
          numeros.reconfigure(r.numeros ? marge : []),
          trame.reconfigure(fils(r)),
          saisie.reconfigure(r.completion ? aide : []),
          controle.reconfigure(r.fautes ? verif : []),
          espaces.reconfigure(r.espaces ? highlightWhitespace() : []),
          lecture.reconfigure(EditorState.readOnly.of(!!lectureSeule)),
          phrases.reconfigure(phrasesTraduites()),
        ],
      });
    },
    langage(l) {
      vue.dispatch({ effects: langue.reconfigure(l.charge()) });
    },
    aller(ligne, colonne, longueur) {
      const l = vue.state.doc.line(Math.min(ligne, vue.state.doc.lines));
      const de = Math.min(l.from + colonne, l.to);
      const a = Math.min(de + longueur, vue.state.doc.length);
      vue.dispatch({ selection: { anchor: de, head: a }, effects: EditorView.scrollIntoView(de, { y: "center" }) });
    },
    remplacer(texte) {
      vue.dispatch({ changes: { from: 0, to: vue.state.doc.length, insert: texte }, selection: { anchor: Math.min(vue.state.selection.main.head, texte.length) } });
    },
  };
}

export const texteDe = (chaine) => Text.of(chaine.split("\n"));
