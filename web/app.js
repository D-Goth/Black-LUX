import { closeSearchPanel, openSearchPanel } from "./recherche.js";
import { copyLineDown, creer, impact, isolable, isoler, redo, replierIci, selectAll, texteDe, toggleComment, toutReplier, trier, undo, unfoldAll } from "./editeur.js";
import { LANGAGES, deviner, parNom } from "./langages.js";
import { apercu, enHtml, genre } from "./apercu.js";
import { assainir, feuilleCode } from "./impression.js";
import { INTERFACE, PREFIXE, SYNTAXE, contraste, couleurs, essayer, estPerso, ranger as rangerThemes, themeDe, tousLesThemes, selectionDe } from "./themes.js";
import { LANGUES, T, choisirLangue, locale, touche, traduireErreur, traduirePage } from "./langue.js";
import { FONDS, aPerso, exporter, flou, importer, net, vignette } from "./fonds.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const fenetre = window.__TAURI__.window.getCurrentWindow();

const $ = (id) => document.getElementById(id);
const el = (nom, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(nom), props);
  e.append(...enfants);
  return e;
};
const icone = (trace) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", trace);
  s.append(p);
  return s;
};
const DOSSIER = "M3 18V6h6l2 2h10v10z";
const CROIX = "m6 6 12 12M18 6 6 18";
const CHEVRON = "m9 6 6 6-6 6";
const LIBRE = "libre";
const ENCODAGES = ["UTF-8", "UTF-8 BOM", "UTF-16 LE", "UTF-16 BE", "Windows-1252"];
const PLAFOND_ONGLETS = 150;

// [ETA-01]
let R = null;
let defauts = null;
const racines = [];
const docs = new Map();
const parChemin = new Map();
const ordre = new Map();
const dernier = new Map();
let courant = null;
let actif = null;
let compteur = 0;
let demande = 0;
let pret = false;

const nomDe = (chemin) => chemin.split(/[\\/]/).filter(Boolean).pop() ?? chemin;
const parentDe = (chemin) => chemin.replace(/[\\/][^\\/]*$/, "") || "/";
const noeud = (chemin, nom = nomDe(chemin)) => ({ chemin, nom, dossiers: null, fichiers: null, deplie: false });
const parcourir = function* (liste = [...racines, ...virtuels]) {
  for (const n of liste) {
    yield n;
    if (n.dossiers) yield* parcourir(n.dossiers);
  }
};
const trouver = (chemin) => {
  for (const n of parcourir()) if (n.chemin === chemin) return n;
  return null;
};
const onglets = (groupe) => {
  if (!ordre.has(groupe)) ordre.set(groupe, []);
  return ordre.get(groupe);
};
const D = () => docs.get(actif);

// [MSG-01]
let minuterie;
function dire(texte, duree = 4000) {
  $("message").textContent = T(texte);
  $("message").hidden = false;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => ($("message").hidden = true), duree);
}
const appeler = async (commande, args) => {
  try {
    return await invoke(commande, args);
  } catch (e) {
    dire(traduireErreur(e), 7000);
    return undefined;
  }
};

const ed = creer({
  parent: $("code"),
  surChange: () => plusTard(),
  surCurseur: () => etatBarre(),
  surDefilement: () => vitre.suivre(ed.vue.scrollDOM),
  surFautes: (l) => barreFautes(l),
  voisins: () => [...docs.values()].filter((d) => d.id !== actif && d.etat && d.langage === D()?.langage).map((d) => d.etat.doc),
  nomLangage: () => D()?.langage.nom,
});
const vitre = apercu($("vitre"));

// [DOC-01]
const etatDe = (d) => (d.id === actif ? ed.vue.state : d.etat);
const modifie = (d) => {
  const e = etatDe(d);
  if (!e) return d.brouillon != null;
  return d.encodage !== d.okEncodage || d.fins !== d.okFins || !e.doc.eq(d.ok);
};
function creerDoc(props) {
  const d = { id: ++compteur, chemin: null, nom: "", groupe: LIBRE, etat: null, ok: texteDe(""), encodage: "UTF-8", fins: "LF", empreinte: null, brouillon: null, curseur: 0, langage: null, defil: 0, ...props };
  d.langage ??= deviner(d.chemin ?? d.nom);
  d.okEncodage = d.encodage;
  d.okFins = d.fins;
  docs.set(d.id, d);
  if (d.chemin) parChemin.set(d.chemin, d.id);
  return d;
}
const montrerOnglet = (d) => {
  const l = onglets(d.groupe);
  if (!l.includes(d.id)) l.push(d.id);
};
function detruire(d) {
  docs.delete(d.id);
  if (d.chemin) parChemin.delete(d.chemin);
  ordre.set(d.groupe, onglets(d.groupe).filter((i) => i !== d.id));
}

// [DOC-02]
async function remplir(d) {
  if (d.etat) return true;
  if (!d.chemin) {
    d.etat = ed.etat(d.brouillon ?? "", d.langage, d.curseur);
    d.brouillon = null;
    return true;
  }
  let lu;
  try {
    lu = await invoke("lire_fichier", { chemin: d.chemin });
  } catch (e) {
    if (d.brouillon == null) {
      dire(T("{nom} : {erreur}", { nom: d.nom, erreur: traduireErreur(e) }), 7000);
      return false;
    }
    dire(T("{nom} n'est plus lisible sur le disque. Vos modifications sont conservées ici.", { nom: d.nom }), 7000);
  }
  if (d.etat) return true;
  const reprise = d.brouillon != null;
  if (lu) {
    d.ok = texteDe(lu.texte);
    d.okEncodage = lu.encodage;
    d.okFins = lu.fins;
    d.lectureSeule = lu.lectureSeule;
    if (!reprise) {
      d.encodage = lu.encodage;
      d.fins = lu.fins;
      d.empreinte = lu.empreinte;
      if (d.langage === LANGAGES[0]) d.langage = deviner(d.chemin, lu.texte.slice(0, 200));
      if (lu.mixtes) dire(T("{nom} mélange plusieurs fins de ligne. Elles seront unifiées en {fins} à l'enregistrement.", { nom: d.nom, fins: lu.fins }), 7000);
    } else if (d.empreinte !== lu.empreinte) {
      dire(T("{nom} a changé sur le disque depuis vos modifications.", { nom: d.nom }), 7000);
    }
  }
  d.etat = ed.etat(reprise ? d.brouillon : lu.texte, d.langage, d.curseur);
  d.brouillon = null;
  return true;
}

// [DOC-03]
function ranger() {
  const d = D();
  if (!d) return;
  d.etat = ed.vue.state;
  d.defil = ed.vue.scrollDOM.scrollTop;
}
async function activer(id) {
  const tour = ++demande;
  const d = docs.get(id);
  if (!d) return vide();
  if (!(await remplir(d))) {
    const groupe = d.groupe;
    detruire(d);
    if (tour !== demande) return peindre();
    const suite = onglets(groupe).find((i) => docs.get(i)?.etat);
    return suite ? activer(suite) : vide();
  }
  if (tour !== demande || !docs.has(id)) return;
  if (id !== actif) {
    ranger();
    actif = id;
    $("fautes").hidden = true;
    ed.vue.setState(d.etat);
    ed.options({ r: R, lectureSeule: d.lectureSeule });
    ed.vue.scrollDOM.scrollTop = d.defil;
  }
  courant = d.groupe;
  montrerOnglet(d);
  dernier.set(d.groupe, id);
  $("vide").hidden = true;
  $("code").hidden = false;
  peindre();
  ed.vue.focus();
  document.querySelector(".onglet.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function vide() {
  ranger();
  actif = null;
  $("vide").hidden = false;
  $("vdossier").textContent = T(estVirtuel(courant) ? "Ajouter des fichiers…" : "Ouvrir un dossier…");
  $("code").hidden = true;
  peindre();
}

// [ARB-01]
async function charger(n) {
  if (n.classeur) return true;
  const c = await appeler("lister_dossier", { chemin: n.chemin });
  if (!c) return false;
  appliquer(n, c);
  return true;
}
function appliquer(n, c) {
  const anciens = new Map((n.dossiers ?? []).map((x) => [x.chemin, x]));
  n.dossiers = c.dossiers.map((x) => anciens.get(x.chemin) ?? noeud(x.chemin, x.nom));
  n.fichiers = c.fichiers;
}
async function choisir(n) {
  const tour = ++demande;
  if (!(await charger(n)) || tour !== demande) return peindre();
  courant = n.chemin;
  const ids = n.fichiers.slice(0, PLAFOND_ONGLETS).map((f) => {
    const connu = docs.get(parChemin.get(f.chemin));
    if (connu && connu.groupe !== n.chemin) {
      ordre.set(connu.groupe, onglets(connu.groupe).filter((i) => i !== connu.id));
      connu.groupe = n.chemin;
    }
    return (connu ?? creerDoc({ chemin: f.chemin, nom: f.nom, groupe: n.chemin })).id;
  });
  const autres = onglets(n.chemin).filter((i) => !ids.includes(i) && docs.has(i) && (docs.get(i).etat || !docs.get(i).chemin || docs.get(i).brouillon != null));
  ordre.set(n.chemin, [...ids, ...autres]);
  if (n.fichiers.length > PLAFOND_ONGLETS) dire(T("{n} fichiers dans ce dossier : les {max} premiers sont en onglets, les autres par Ctrl+P.", { n: n.fichiers.length, max: PLAFOND_ONGLETS }), 6000);
  const l = onglets(n.chemin);
  const suite = l.includes(dernier.get(n.chemin)) ? dernier.get(n.chemin) : l[0];
  return suite ? activer(suite) : vide();
}
function ajouterRacine(chemin) {
  let n = racines.find((r) => r.chemin === chemin);
  if (!n) racines.push((n = noeud(chemin)));
  return n;
}
async function ouvrirFichier(chemin) {
  const connu = docs.get(parChemin.get(chemin));
  if (connu) return activer(connu.id);
  const parent = trouver(parentDe(chemin));
  const d = creerDoc({ chemin, nom: nomDe(chemin), groupe: parent ? parent.chemin : LIBRE });
  montrerOnglet(d);
  return activer(d.id);
}
async function accueillir(o) {
  if (!o) return;
  let premier = null;
  for (const c of o.dossiers) {
    const visible = await reveler(c);
    if (visible && !racines.includes(visible)) await appeler("fermer", { chemin: c });
    const n = visible ?? ajouterRacine(c);
    n.deplie = true;
    premier ??= n;
  }
  if (premier) await choisir(premier);
  for (const c of o.fichiers) await ouvrirFichier(c);
}
async function retirerRacine(n) {
  const dedans = [...docs.values()].filter((d) => d.groupe !== LIBRE && [...parcourir([n])].some((x) => x.chemin === d.groupe));
  for (const d of dedans.filter(modifie)) if (!(await liberer(d))) return;
  dedans.forEach((d) => {
    if (d.id === actif) actif = null;
    detruire(d);
  });
  racines.splice(racines.indexOf(n), 1);
  await appeler("fermer", { chemin: n.chemin });
  if (docs.has(actif)) return peindre();
  return racines[0] ? choisir(racines[0]) : onglets(LIBRE)[0] ? activer(onglets(LIBRE)[0]) : vide();
}

// [ENR-01]
async function enregistrer(d = D(), force = false) {
  if (!d) return false;
  if (!d.chemin) return enregistrerSous(d);
  if (!modifie(d) && !force) {
    dire("Aucune modification à enregistrer.");
    return true;
  }
  const doc = etatDe(d).doc;
  const { encodage, fins } = d;
  const res = await appeler("enregistrer", { chemin: d.chemin, ecrit: { texte: doc.toString(), encodage, fins }, empreinte: force ? null : d.empreinte });
  if (!res) return false;
  if (res.etat === "conflit") {
    const choix = await demander(T("{nom} a été modifié ou supprimé par un autre programme depuis son ouverture.", { nom: d.nom }), [["annuler", "Annuler"], ["recharger", "Reprendre la version du disque"], ["forcer", "Enregistrer la mienne"]], true);
    if (choix === "forcer") return enregistrer(d, true);
    if (choix === "recharger") await recharger(d);
    return false;
  }
  Object.assign(d, { ok: doc, okEncodage: encodage, okFins: fins, empreinte: res.empreinte });
  peindre();
  dire(T("{nom} enregistré.", { nom: d.nom }), 2200);
  return true;
}
async function enregistrerSous(d = D()) {
  if (!d) return false;
  const doc = etatDe(d).doc;
  const dossier = d.chemin ? parentDe(d.chemin) : d.groupe === LIBRE || estVirtuel(d.groupe) ? null : d.groupe;
  const classeur = virtuels.find((v) => v.chemin === d.groupe);
  const lu = await appeler("enregistrer_sous", { nom: d.nom, dossier, ecrit: { texte: doc.toString(), encodage: d.encodage, fins: d.fins } });
  if (!lu) return false;
  const double = docs.get(parChemin.get(lu.chemin));
  if (double && double !== d) detruire(double);
  if (d.chemin) parChemin.delete(d.chemin);
  ordre.set(d.groupe, onglets(d.groupe).filter((i) => i !== d.id));
  Object.assign(d, { chemin: lu.chemin, nom: lu.nom, ok: doc, okEncodage: d.encodage, okFins: d.fins, empreinte: lu.empreinte, lectureSeule: false });
  parChemin.set(d.chemin, d.id);
  const n = classeur && (await ranger1(classeur, lu.chemin)) ? classeur : await reveler(lu.dossier);
  if (n) await charger(n);
  d.groupe = n ? n.chemin : LIBRE;
  montrerOnglet(d);
  if (d.id === actif) {
    if (n && n.chemin !== courant) {
      dernier.set(n.chemin, d.id);
      await choisir(n);
    }
    if (d.id === actif) {
      courant = d.groupe;
      langage(deviner(d.chemin, doc.line(1).text));
    }
  }
  peindre();
  dire(T("{nom} enregistré.", { nom: d.nom }), 2200);
  return true;
}

// [ENR-02]
async function recharger(d) {
  const lu = await appeler("lire_fichier", { chemin: d.chemin });
  if (!lu) return;
  Object.assign(d, { ok: texteDe(lu.texte), okEncodage: lu.encodage, okFins: lu.fins, encodage: lu.encodage, fins: lu.fins, empreinte: lu.empreinte });
  if (d.id === actif) ed.remplacer(lu.texte);
  else d.etat = null;
  peindre();
}
async function surveiller() {
  const ouverts = [...docs.values()].filter((d) => d.chemin && d.empreinte && etatDe(d));
  if (!ouverts.length) return;
  const actuelles = await appeler("empreintes", { chemins: ouverts.map((d) => d.chemin) });
  if (!actuelles) return;
  for (const [i, d] of ouverts.entries()) {
    if (!docs.has(d.id) || actuelles[i] === d.empreinte || actuelles[i] === d.signale) continue;
    if (actuelles[i] && !modifie(d)) {
      await recharger(d);
      if (d.id === actif) dire(T("{nom} a changé sur le disque, il a été rechargé.", { nom: d.nom }));
    } else {
      d.signale = actuelles[i];
      dire(actuelles[i] ? T("{nom} a changé sur le disque alors que vous l'avez modifié ici.", { nom: d.nom }) : T("{nom} n'existe plus sur le disque.", { nom: d.nom }), 7000);
    }
  }
}

// [FER-02]
const fermes = [];
function retenir(d) {
  const e = etatDe(d);
  if (!d.chemin && !e?.doc.length) return;
  fermes.push({ chemin: d.chemin, nom: d.nom, groupe: d.groupe, encodage: d.encodage, fins: d.fins, empreinte: d.empreinte, langage: d.langage, curseur: e?.selection.main.head ?? 0, brouillon: modifie(d) || !d.chemin ? (e?.doc.toString() ?? d.brouillon) : null });
  if (fermes.length > 20) fermes.shift();
}
async function rouvrir() {
  const f = fermes.pop();
  if (!f) return dire("Aucun onglet fermé à rouvrir.");
  if (f.chemin && f.groupe === LIBRE) await appeler("rouvrir_fichier", { chemin: f.chemin });
  const connu = docs.get(parChemin.get(f.chemin));
  if (connu?.etat) return activer(connu.id);
  if (connu) detruire(connu);
  const d = creerDoc(f);
  montrerOnglet(d);
  return activer(d.id);
}

// [ENR-03]
async function versions() {
  const d = D();
  if (!d?.chemin) return dire("Ce fichier n'a pas encore été enregistré.");
  const liste = await appeler("lister_versions", { chemin: d.chemin });
  if (!liste) return;
  if (!liste.length) return dire("Aucune version précédente : elles sont créées à chaque enregistrement.");
  const date = new Intl.DateTimeFormat(locale(), { dateStyle: "full", timeStyle: "medium" });
  palette("Version à rétablir", liste.map((v) => [T("Remplacée le {date}", { date: date.format(v.id) }), T("{n} {n|octet|octets}", { n: v.taille }), async () => {
    const texte = await appeler("lire_version", { chemin: d.chemin, id: v.id });
    if (texte === undefined || d.id !== actif) return;
    ed.remplacer(texte);
    dire("Version rétablie dans l'éditeur, pas encore enregistrée. Ctrl+Z pour annuler.", 6000);
  }]));
}

// [FER-01]
let reponse = null;
function demander(texte, choix, prudent = false) {
  return new Promise((ok) => {
    reponse?.("annuler");
    reponse = (v) => {
      reponse = null;
      $("question").close();
      ok(v);
    };
    $("qtexte").textContent = T(texte);
    $("qchoix").replaceChildren(...choix.map(([v, t], i) => el("button", { textContent: T(t), className: i === choix.length - 1 ? "fort" : "", onclick: () => reponse?.(v) })));
    $("question").showModal();
    (prudent ? $("qchoix").firstChild : $("qchoix").lastChild).focus();
  });
}
async function saisir(texte, valeur, action) {
  const i = $("qsaisie");
  i.value = valeur;
  i.hidden = false;
  const attente = demander(texte, [["annuler", "Annuler"], ["oui", action]]);
  i.focus();
  i.select();
  i.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    reponse?.("oui");
  };
  const choix = await attente;
  i.hidden = true;
  return choix === "oui" ? i.value.trim() : null;
}
async function liberer(d) {
  if (!modifie(d)) return true;
  if (!(await remplir(d))) return true;
  const choix = await demander(T("Enregistrer les modifications de {nom} avant de fermer\u00a0?", { nom: d.nom }), [["annuler", "Annuler"], ["non", "Ne pas enregistrer"], ["oui", "Enregistrer"]]);
  return choix === "non" || (choix === "oui" && (await enregistrer(d)));
}
async function fermerOnglet(id) {
  const d = docs.get(id);
  if (!d || !(await liberer(d)) || !docs.has(id)) return;
  const l = onglets(d.groupe);
  const rang = l.indexOf(id);
  retenir(d);
  const etait = id === actif;
  if (etait) actif = null;
  detruire(d);
  if (d.groupe === LIBRE && d.chemin) appeler("fermer", { chemin: d.chemin });
  if (!etait) return peindre();
  const reste = onglets(d.groupe);
  return reste.length ? activer(reste[Math.min(rang, reste.length - 1)]) : vide();
}
function nouveau() {
  let n = 1;
  const nom = () => T("sans-titre-{n}.txt", { n: String(n) });
  while ([...docs.values()].some((d) => d.nom === nom())) n++;
  const d = creerDoc({ nom: nom(), groupe: courant ?? LIBRE });
  montrerOnglet(d);
  return activer(d.id);
}

// [SES-02]
let gardeur;
const garder = () => {
  clearTimeout(gardeur);
  gardeur = setTimeout(garderMaintenant, 800);
};
async function garderMaintenant() {
  clearTimeout(gardeur);
  if (!pret) return true;
  ranger();
  const texte = (d) => (d.etat ? d.etat.doc.length : d.brouillon?.length);
  const liste = [...docs.values()].filter((d) => !R.recents ? (d.chemin ? modifie(d) : texte(d)) : d.etat || d.brouillon != null || !d.chemin || d.id === actif || d.groupe === LIBRE);
  const session = {
    dossier: R.recents || estVirtuel(courant) ? courant : null,
    deplies: !R.recents ? [] : [...parcourir()].filter((n) => n.deplie).map((n) => n.chemin).slice(0, 200),
    actif: liste.findIndex((d) => d.id === actif),
    onglets: liste.map((d) => ({
      chemin: d.chemin, nom: d.nom, groupe: R.recents || estVirtuel(d.groupe) ? d.groupe : LIBRE, encodage: d.encodage, fins: d.fins, empreinte: d.empreinte, langage: d.langage.nom,
      brouillon: modifie(d) || !d.chemin ? (d.etat ? d.etat.doc.toString() : d.brouillon) : null,
      curseur: d.etat ? d.etat.selection.main.head : d.curseur,
      dernier: dernier.get(d.groupe) === d.id,
    })),
  };
  if (session.actif < 0) session.actif = null;
  try {
    await invoke("garder_session", { session });
    return true;
  } catch (e) {
    dire(T("La session n'a pas pu être gardée : {erreur}", { erreur: traduireErreur(e) }), 7000);
    return false;
  }
}
async function quitter() {
  if (!(await garderMaintenant())) {
    const choix = await demander("La session n'a pas pu être gardée. Les modifications non enregistrées seront perdues.", [["annuler", "Annuler"], ["quitter", "Quitter quand même"]], true);
    if (choix !== "quitter") return;
  }
  await invoke("garder_reglages", { reglages: R }).catch(() => {});
  await invoke("garder_fenetre").catch(() => {});
  await fenetre.destroy();
}

// [AFF-01]
const LIMITE_ARBRE = 400;
function ligneFichier(f, n, profondeur, sales) {
  const p = el("span", { className: "point" });
  p.style.background = (docs.get(parChemin.get(f.chemin))?.langage ?? deviner(f.chemin)).teinte;
  const b = el("button", { className: `dossier fichier${D()?.chemin === f.chemin ? " on" : ""}`, title: f.chemin, onclick: () => ouvrirDans(n, f) }, p, el("span", { className: "nom", textContent: f.nom }));
  b.style.paddingLeft = `${27 + profondeur * 14}px`;
  b.oncontextmenu = (e) => menuFichier(e, null, f, n);
  if (sales.has(f.chemin)) b.append(el("em", { title: T("Modifications non enregistrées") }));
  return b;
}
function ligne(n, profondeur, racine, sales) {
  const couleur = couleurDe(n);
  const b = el("button", { className: `dossier${n.chemin === courant ? " on" : ""}${couleur ? " teinte" : ""}${n.classeur ? " cree" : ""}`, title: n.classeur ? T("{nom}, dossier créé dans Black L.U.X.", { nom: n.nom }) : n.chemin });
  b.style.paddingLeft = `${4 + profondeur * 14}px`;
  if (couleur) b.style.setProperty("--repere", couleur);
  const pli = el("span", { className: `pli${n.deplie ? " ouvert" : ""}` }, icone(CHEVRON));
  if (n.dossiers && !n.dossiers.length && !(R.arbreFichiers && n.fichiers.length)) pli.style.visibility = "hidden";
  pli.onclick = async (e) => {
    e.stopPropagation();
    if (!n.dossiers) await charger(n);
    n.deplie = !n.deplie;
    peindre();
  };
  b.append(pli, icone(DOSSIER), el("span", { className: "nom", textContent: n.nom }));
  if (sales.has(n.chemin)) b.append(el("em", { title: T("Modifications non enregistrées") }));
  const plus = el("span", { className: "plus", textContent: "•••", title: T("Couleur et autres actions") });
  plus.onclick = (e) => {
    e.stopPropagation();
    menuDossier(e, n, racine);
  };
  b.append(plus);
  b.oncontextmenu = (e) => menuDossier(e, n, racine);
  if (racine) {
    const x = el("span", { className: "retirer", title: T("Retirer ce dossier de la liste") }, icone(CROIX));
    x.onclick = (e) => {
      e.stopPropagation();
      retirerRacine(n);
    };
    b.append(x);
  }
  b.onclick = () => {
    n.deplie = true;
    choisir(n);
  };
  if (!n.deplie) return [b];
  const lignes = [b, ...(n.dossiers ?? []).flatMap((x) => ligne(x, profondeur + 1, false, sales))];
  if (R.arbreFichiers && n.fichiers) {
    lignes.push(...n.fichiers.slice(0, LIMITE_ARBRE).map((f) => ligneFichier(f, n, profondeur + 1, sales)));
    const reste = n.fichiers.length - LIMITE_ARBRE;
    if (reste > 0) lignes.push(el("div", { className: "dossier reste", textContent: T("et {n} {n|autre|autres}, par Ctrl+P", { n: reste }) }));
  }
  return lignes;
}
function arbre() {
  const defil = $("arbre").scrollTop;
  const sales = new Set([...docs.values()].filter(modifie).flatMap((d) => [d.groupe, d.chemin]));
  const lignes = racines.flatMap((n) => ligne(n, 0, true, sales));
  lignes.push(...virtuels.flatMap((n) => ligne(n, 0, false, sales)));
  const libres = onglets(LIBRE);
  if (libres.length) {
    const b = el("button", { className: `dossier${courant === LIBRE ? " on" : ""}`, onclick: () => activer(onglets(LIBRE).includes(dernier.get(LIBRE)) ? dernier.get(LIBRE) : onglets(LIBRE)[0]) }, el("span", { className: "nom", textContent: T("Fichiers ouverts") }));
    if (sales.has(LIBRE)) b.append(el("em"));
    b.append(el("small", { textContent: libres.length }));
    lignes.push(b);
  }
  $("arbre").replaceChildren(...lignes);
  $("arbre").scrollTop = defil;
}

// [ARB-03]
async function ouvrirDans(n, f) {
  if (courant !== n.chemin) {
    const d = docs.get(parChemin.get(f.chemin)) ?? creerDoc({ chemin: f.chemin, nom: f.nom, groupe: n.chemin });
    dernier.set(n.chemin, d.id);
    await choisir(n);
  }
  await ouvrirFichier(f.chemin);
}
async function deplier(chemins) {
  const voulus = new Set(chemins);
  const visiter = async (liste) => {
    for (const n of liste) {
      if (!voulus.has(n.chemin)) continue;
      if (!n.dossiers && !(await charger(n))) continue;
      n.deplie = true;
      await visiter(n.dossiers);
    }
  };
  await visiter([...racines, ...virtuels]);
}

// [ARB-05]
let rafraichit = false;
const empreinteListe = (c) => [...c.dossiers, ...c.fichiers].map((x) => x.chemin).join("\n");
async function rafraichir() {
  if (rafraichit || !pret) return;
  rafraichit = true;
  let change = false;
  try {
    for (const n of [...parcourir()].filter((x) => !x.classeur && x.fichiers && (x.deplie || x.chemin === courant)).slice(0, 60)) {
      const c = await invoke("lister_dossier", { chemin: n.chemin }).catch(() => null);
      if (!c || empreinteListe(c) === empreinteListe(n)) continue;
      const connus = new Set(n.fichiers.map((f) => f.chemin));
      const presents = new Set(c.fichiers.map((f) => f.chemin));
      appliquer(n, c);
      change = true;
      if (n.chemin !== courant) continue;
      for (const f of c.fichiers) if (!connus.has(f.chemin) && !parChemin.has(f.chemin) && onglets(n.chemin).length < PLAFOND_ONGLETS) montrerOnglet(creerDoc({ chemin: f.chemin, nom: f.nom, groupe: n.chemin }));
      for (const i of [...onglets(n.chemin)]) {
        const d = docs.get(i);
        if (d.chemin && !presents.has(d.chemin) && connus.has(d.chemin) && !d.etat && d.brouillon == null) detruire(d);
      }
    }
  } finally {
    rafraichit = false;
  }
  if (change) peindre();
}

// [ARB-04]
const NUANCES = ["#ff5c67", "#f2a65e", "#e8c93f", "#5bb974", "#4fc0cf", "#5aa7f0", "#9a7bf0", "#e07ac0"];
const couleurDe = (n) => (n.classeur ? n.classeur.couleur : R.couleurs[n.chemin]) ?? null;
function colorer(n, couleur) {
  if (n.classeur) {
    n.classeur.couleur = couleur;
    regler({});
  } else {
    const couleurs = { ...R.couleurs };
    if (couleur) couleurs[n.chemin] = couleur;
    else delete couleurs[n.chemin];
    regler({ couleurs });
  }
  arbre();
}
function nuancier(n) {
  const actuelle = couleurDe(n);
  const pastille = (titre, enfonce, action, contenu = "") => {
    const b = el("button", { title: titre, onclick: () => action(b) }, contenu);
    b.setAttribute("aria-label", titre);
    b.setAttribute("aria-pressed", enfonce);
    return b;
  };
  const choisirCouleur = (c) => () => (fermerMenu(), colorer(n, c));
  const autre = (b) => {
    const i = $("teinteDossier");
    const { left, bottom } = b.getBoundingClientRect();
    i.style.left = `${left}px`;
    i.style.top = `${bottom}px`;
    i.value = actuelle ?? NUANCES[0];
    i.onchange = () => colorer(n, i.value);
    fermerMenu();
    i.click();
  };
  const presets = NUANCES.map((c, k) => {
    const b = pastille(T("Couleur {n}", { n: k + 1 }), actuelle === c, choisirCouleur(c));
    b.style.background = c;
    return b;
  });
  return el("div", { id: "nuances" }, ...presets, pastille(T("Autre couleur…"), !!actuelle && !NUANCES.includes(actuelle), autre, "…"), pastille(T("Sans couleur"), !actuelle, choisirCouleur(null), "✕"));
}
const montrer = (chemin) => appeler("montrer_dossier", { chemin });
function menuDossier(e, n, racine) {
  e.preventDefault();
  const actualiser = async () => ((await charger(n)) && n.chemin === courant ? choisir(n) : peindre());
  derouler(e, n.classeur
    ? [nuancier(n), null, ["Renommer…", "", () => renommerClasseur(n)], ["Ajouter des fichiers…", "", () => remplirClasseur(n)], null, ["Supprimer ce dossier", "", () => supprimerClasseur(n)]]
    : [nuancier(n), null, ["Rechercher dans ce dossier", "", () => ouvrirFouille(n.chemin)], ["Actualiser", "", actualiser], ["Ouvrir dans le gestionnaire de fichiers", "", () => montrer(n.chemin)], ...(racine ? [["Retirer de la liste", "", () => retirerRacine(n)]] : [])]);
}

// [CLA-01]
const VIRTUEL = "classeur:";
const estVirtuel = (groupe) => !!groupe?.startsWith(VIRTUEL);
let virtuels = [];
const noeudClasseur = (c) => ({ chemin: VIRTUEL + c.id, get nom() { return c.nom; }, classeur: c, dossiers: [], fichiers: c.fichiers.map((f) => ({ chemin: f, nom: nomDe(f) })), deplie: false });
async function creerClasseur() {
  const nom = await saisir("Nom du nouveau dossier. Il existe seulement dans Black L.U.X., rien n'est créé sur le disque.", "", "Créer");
  if (!nom) return null;
  let k = R.classeurs.length + 1;
  while (R.classeurs.some((c) => c.id === `c${k}`)) k++;
  const c = { id: `c${k}`, nom: nom.slice(0, 60), couleur: null, fichiers: [] };
  regler({ classeurs: [...R.classeurs, c] });
  const n = noeudClasseur(R.classeurs.at(-1));
  virtuels.push(n);
  return n;
}
const nouveauClasseur = async () => {
  const n = await creerClasseur();
  if (n) await choisir(n);
};
async function renommerClasseur(n) {
  const nom = await saisir("Nouveau nom du dossier, dans Black L.U.X. seulement.", n.nom, "Renommer");
  if (!nom) return;
  n.classeur.nom = nom.slice(0, 60);
  regler({});
  arbre();
}
async function supprimerClasseur(n) {
  const dedans = [...docs.values()].filter((d) => d.groupe === n.chemin);
  if (n.fichiers.length || dedans.length) {
    const choix = await demander(T("Supprimer le dossier « {nom} » de Black L.U.X. ? Les fichiers restent sur le disque.", { nom: n.nom }), [["annuler", "Annuler"], ["oui", "Supprimer"]], true);
    if (choix !== "oui") return;
  }
  for (const d of dedans.filter(modifie)) if (!(await liberer(d))) return;
  for (const d of dedans) {
    if (d.id === actif) actif = null;
    detruire(d);
  }
  virtuels = virtuels.filter((v) => v !== n);
  regler({ classeurs: R.classeurs.filter((c) => c !== n.classeur) });
  for (const f of n.classeur.fichiers) await detacher(f);
  if (docs.has(actif)) return peindre();
  return racines[0] ? choisir(racines[0]) : onglets(LIBRE)[0] ? activer(onglets(LIBRE)[0]) : vide();
}

// [CLA-02]
const detacher = async (chemin) => R.classeurs.some((c) => c.fichiers.includes(chemin)) || (await appeler("detacher", { chemin }));
async function ranger1(n, chemin) {
  if (n.classeur.fichiers.includes(chemin)) return true;
  if ((await appeler("epingler", { chemin })) === undefined) return false;
  n.classeur.fichiers.push(chemin);
  n.fichiers.push({ chemin, nom: nomDe(chemin) });
  regler({});
  return true;
}
async function rangerDans(d, n) {
  n ??= await creerClasseur();
  if (!n || (d.chemin && !(await ranger1(n, d.chemin)))) return peindre();
  ordre.set(d.groupe, onglets(d.groupe).filter((i) => i !== d.id));
  d.groupe = n.chemin;
  montrerOnglet(d);
  dernier.set(n.chemin, d.id);
  n.deplie = true;
  await choisir(n);
}
async function remplirClasseur(n) {
  const o = await appeler("choisir_fichiers");
  if (!o?.fichiers.length) return;
  for (const f of o.fichiers) await ranger1(n, f);
  n.deplie = true;
  await choisir(n);
}
async function sortir(n, chemin) {
  const d = docs.get(parChemin.get(chemin));
  if (d?.groupe === n.chemin) {
    if (!(await liberer(d))) return;
    if (d.id === actif) actif = null;
    detruire(d);
  }
  n.classeur.fichiers = n.classeur.fichiers.filter((f) => f !== chemin);
  n.fichiers = n.fichiers.filter((f) => f.chemin !== chemin);
  regler({});
  await detacher(chemin);
  if (docs.has(actif)) return peindre();
  return onglets(n.chemin)[0] ? activer(onglets(n.chemin)[0]) : vide();
}

// [CLA-03]
function menuFichier(e, d, f, n) {
  e.preventDefault();
  const chemin = d?.chemin ?? f?.chemin;
  const cible = () => d ?? docs.get(parChemin.get(chemin)) ?? creerDoc({ chemin, nom: f.nom, groupe: n.chemin });
  const ici = virtuels.find((v) => v.chemin === (d ? d.groupe : n?.chemin));
  derouler(e, [
    ...virtuels.filter((v) => v !== ici).map((v) => [T("Ranger dans « {nom} »", { nom: v.nom }), "", () => rangerDans(cible(), v)]),
    ["Ranger dans un nouveau dossier…", "", () => rangerDans(cible(), null)],
    ...(ici && chemin ? [[T("Retirer de « {nom} »", { nom: ici.nom }), "", () => sortir(ici, chemin)]] : []),
    ...(chemin ? [null, ["Ouvrir le dossier du fichier", "", () => montrer(chemin)]] : []),
    ...(d ? [null, ["Fermer l'onglet", "Ctrl+W", () => fermerOnglet(d.id)]] : []),
  ]);
}

// [AFF-02]
function barreOnglets() {
  const defil = $("onglets").scrollLeft;
  const liste = onglets(courant ?? LIBRE).map((i) => docs.get(i));
  $("onglets").replaceChildren(
    ...liste.map((d) => {
      const sale = modifie(d);
      const point = el("span", { className: "point" });
      point.style.background = d.langage.teinte;
      const ouvre = el("button", { role: "tab", title: d.chemin ?? d.nom, onclick: () => activer(d.id) }, point, d.nom);
      ouvre.setAttribute("aria-selected", d.id === actif);
      const ferme = el("button", { onclick: () => fermerOnglet(d.id) }, icone(CROIX));
      ferme.setAttribute("aria-label", T(sale ? "Fermer {nom}, non enregistré" : "Fermer {nom}", { nom: d.nom }));
      const o = el("div", { className: `onglet${d.id === actif ? " on" : ""}${sale ? " sale" : ""}`, onauxclick: (e) => e.button === 1 && fermerOnglet(d.id), oncontextmenu: (e) => menuFichier(e, d) }, ouvre, ferme);
      return o;
    }),
    el("button", { id: "plus", textContent: "＋", title: T("Nouveau fichier (Ctrl+N)"), onclick: nouveau }),
  );
  $("onglets").scrollLeft = defil;
}

// [AFF-03]
function etatBarre() {
  const d = D();
  for (const i of ["position", "longueur", "fins", "encodage", "langage"]) $(i).hidden = !d;
  if (!d) return;
  const s = ed.vue.state;
  const { head, from, to } = s.selection.main;
  const l = s.doc.lineAt(head);
  const total = s.selection.ranges.length;
  $("position").textContent = T("Ligne {l}, col. {c}", { l: String(l.number), c: String(head - l.from + 1) }) + (total > 1 ? ` (${T("{n} curseurs", { n: total })})` : to > from ? ` (${T("{n} {n|sélectionné|sélectionnés}", { n: to - from })})` : "");
  $("longueur").textContent = T(d.lectureSeule ? "{n} {n|ligne|lignes}, lecture seule" : "{n} {n|ligne|lignes}", { n: s.doc.lines });
  $("fins").textContent = d.fins;
  $("encodage").textContent = d.encodage;
  $("langage").textContent = T(d.langage.nom);
  const i = impact(s);
  $("fil").hidden = !i;
  if (i) {
    $("fil").style.setProperty("--f", i.couleur);
    const portee = i.noms.length ? T(i.chaine ? "impact en chaîne : {noms}" : "impact direct : {noms}", { noms: i.noms.join(", ") }) : "";
    $("fil").textContent = [T("{nom}, {n} {n|utilisation|utilisations}", { nom: i.nom, n: i.n }), portee].filter(Boolean).join(" · ");
    $("fil").title = $("fil").textContent;
  }
}

// [AID-06]
let premiereFaute = 0;
function barreFautes(liste) {
  $("fautes").hidden = !D() || !R.fautes || !liste.length;
  if (!liste.length) return;
  premiereFaute = liste[0].from;
  $("fautes").textContent = T("{n} {n|erreur|erreurs} de syntaxe, ligne {l}", { n: liste.length, l: String(ed.vue.state.doc.lineAt(premiereFaute).number) });
}
$("fautes").onclick = () => {
  ed.vue.dispatch({ selection: { anchor: Math.min(premiereFaute, ed.vue.state.doc.length) }, scrollIntoView: true });
  ed.vue.focus();
};

// [AFF-04]
function rendu() {
  const d = D();
  const g = d && genre(d.nom, d.langage.nom);
  const visible = !!g && R.apercu;
  $("bapercu").disabled = !g;
  $("bapercu").setAttribute("aria-pressed", visible);
  const avant = !$("vitre").hidden;
  $("vitre").hidden = $("poignee").hidden = !visible;
  if (visible) vitre.montrer({ id: d.id, g, texte: ed.vue.state.doc.toString(), r: R, defil: ed.vue.scrollDOM });
  else if (avant) vitre.vider();
}
function peindre() {
  arbre();
  barreOnglets();
  etatBarre();
  rendu();
  const d = D();
  fenetre.setTitle(d ? `${d.nom} · Black L.U.X.` : "Black L.U.X.").catch(() => {});
  garder();
}
let differe;
function plusTard() {
  clearTimeout(differe);
  differe = setTimeout(peindre, 150);
}

// [APP-05]
let fondPeint = "";
function peindreFond() {
  const cle = `${R.fond}|${R.flou}`;
  if (cle === fondPeint) return;
  fondPeint = cle;
  $("fond").style.backgroundImage = `url(${net(R.fond)})`;
  document.documentElement.style.setProperty("--blur", `url(${flou(R.fond, R.flou)})`);
}
const nomTheme = (cle, t) => (cle.startsWith(PREFIXE) ? t.nom : T(t.nom));
function apparence() {
  const racine = document.documentElement;
  for (const [k, v] of Object.entries(couleurs(R))) racine.style.setProperty(k, v);
  racine.style.colorScheme = themeDe(R).mode === "clair" ? "light" : "dark";
  racine.style.setProperty("--op", `${R.teinte}%`);
  racine.style.setProperty("--code", `${R.teinteCode}%`);
  racine.style.setProperty("--fs", `${R.taille}px`);
  racine.style.setProperty("--partage", `${R.partage}%`);
  document.body.classList.toggle("plein", !R.verre);
  $("app").classList.toggle("seul", !R.lateral);
  if (R.verre) peindreFond();
  ed.options({ r: R, lectureSeule: D()?.lectureSeule });
  ed.vue.requestMeasure();
  $("rverre").hidden = !R.verre;
  for (const k of ["teinte", "teinteCode", "flou", "taille"]) $(k).value = R[k];
  $("oteinte").value = T("{n} %", { n: R.teinte });
  $("oteinteCode").value = T("{n} %", { n: R.teinteCode });
  $("oflou").value = R.flou || T("aucun");
  $("otaille").value = `${R.taille} px`;
  $("accent").value = couleurs(R)["--acc"];
  $("selection").value = selectionDe(R);
  for (const k of ["verre", "retour", "numeros", "espaces", "completion", "filsChaine", "filsTous", "recents", "majAuto", "arbreFichiers"]) $(k).checked = R[k];
  $("controle").checked = R.fautes;
  $("fils").value = R.fils;
  for (const k of ["filsChaine", "filsTous"]) $(k).disabled = R.fils === "non";
  if (!R.fautes) $("fautes").hidden = true;
  $("bretour").textContent = T(R.retour ? "Retour auto" : "Lignes longues");
  $("themes").replaceChildren(
    ...tousLesThemes().map(([k, t]) => {
      const a = el("i", { textContent: "let " });
      a.style.background = t.interface.fond;
      a.style.color = t.syntaxe.motCle.couleur;
      const s = el("b", { textContent: '"a"' });
      s.style.color = t.syntaxe.chaine.couleur;
      a.append(s);
      const b = el("button", { onclick: () => regler({ theme: k, accent: null, selection: null }) }, a, el("span", { textContent: nomTheme(k, t) }));
      b.setAttribute("aria-pressed", k === R.theme);
      return b;
    }),
  );
  for (const i of ["tmodifier", "texporter", "tsupprimer"]) $(i).hidden = !estPerso(R.theme);
  for (const b of $("fonds").children) b.setAttribute("aria-pressed", b.dataset.cle === R.fond);
}
function vignettes() {
  const cles = [...Object.keys(FONDS), ...(aPerso() ? ["perso"] : [])];
  $("fonds").replaceChildren(
    ...cles.map((k) => {
      const i = el("i");
      i.style.backgroundImage = `url(${vignette(k)})`;
      const b = el("button", { onclick: () => regler({ fond: k, verre: true }) }, i, el("span", { textContent: T(k === "perso" ? "Votre image" : FONDS[k][0]) }));
      b.dataset.cle = k;
      return b;
    }),
  );
}
let gardeurReglages;
function regler(o) {
  Object.assign(R, o);
  apparence();
  rendu();
  clearTimeout(gardeurReglages);
  gardeurReglages = setTimeout(() => appeler("garder_reglages", { reglages: R }), 400);
}
async function choisirImage() {
  const octets = await appeler("choisir_image");
  if (!octets?.byteLength) return;
  try {
    await importer(octets);
  } catch {
    return dire("Cette image ne peut pas être lue.");
  }
  fondPeint = "";
  regler({ fond: "perso", verre: true });
  vignettes();
  apparence();
  await appeler("garder_fond", await exporter());
}

// [FOU-01]
let fouilleDossier = null;
let fouilleRequete = null;
let trouvailles = null;
let coches = new Set();
let fouilleAttente;
const enfonce = (id) => $(id).getAttribute("aria-pressed") === "true";
const requeteFouille = () => ({ texte: $("fq").value, casse: enfonce("fcasse"), mot: enfonce("fmot"), regex: enfonce("fregex"), sousDossiers: enfonce("fsous") });

async function ouvrirFouille(choisi) {
  const dossier = typeof choisi === "string" ? choisi : courant && courant !== LIBRE && !estVirtuel(courant) ? courant : racines[0]?.chemin;
  if (!dossier) return dire("Ouvrez d'abord un dossier.");
  const s = D() ? ed.vue.state.sliceDoc(ed.vue.state.selection.main.from, ed.vue.state.selection.main.to) : "";
  if (s && !s.includes("\n")) $("fq").value = s;
  fouilleDossier = dossier;
  $("fouille").hidden = false;
  $("fq").focus();
  $("fq").select();
  await fouiller();
}
function fermerFouille() {
  $("fouille").hidden = true;
  if (D()) ed.vue.focus();
}

// [FOU-02]
async function fouiller() {
  clearTimeout(fouilleAttente);
  const requete = requeteFouille();
  trouvailles = null;
  if (!requete.texte) {
    $("fbilan").textContent = T("Dossier : {nom}", { nom: nomDe(fouilleDossier) });
    return dessinerFouille();
  }
  $("fbilan").textContent = T("Recherche…");
  let res;
  try {
    res = await invoke("chercher_dossier", { chemin: fouilleDossier, requete });
  } catch (e) {
    $("fbilan").textContent = traduireErreur(e);
    return dessinerFouille();
  }
  if (!res) return;
  trouvailles = res;
  fouilleRequete = requete;
  coches = new Set(res.fichiers.map((f) => f.chemin));
  const notes = [
    res.tronque && T("liste incomplète, précisez la recherche"),
    res.illisibles && T("{n} {n|élément illisible|éléments illisibles}", { n: res.illisibles }),
    res.ignores && T("dossiers techniques ignorés (.git, node_modules, target, vendor…)"),
  ].filter(Boolean);
  $("fbilan").textContent = [res.total ? T("{n} {n|résultat|résultats} dans {f} {f|fichier|fichiers}", { n: res.total, f: res.fichiers.length }) : T("Aucun résultat"), nomDe(fouilleDossier), ...notes].join(" · ");
  dessinerFouille();
}

// [FOU-03]
function dessinerFouille() {
  $("ftout").disabled = !trouvailles?.total;
  $("fliste").replaceChildren(
    ...(trouvailles?.fichiers ?? []).map((f, rang) => {
      const coche = el("input", { type: "checkbox", checked: true, title: T("Inclure dans le remplacement") });
      coche.setAttribute("aria-label", T("Inclure {nom} dans le remplacement", { nom: f.relatif }));
      coche.onclick = (e) => e.stopPropagation();
      coche.onchange = () => coches[coche.checked ? "add" : "delete"](f.chemin);
      const d = el("details", { open: rang < 30 }, el("summary", {}, coche, el("span", { textContent: f.relatif }), el("small", { textContent: f.occurrences.length })));
      const remplir = () => {
        if (!d.open || d.children.length > 1) return;
        d.append(...f.occurrences.map((o) => el("button", { onclick: () => allerA(f.chemin, o) }, el("small", { textContent: o.ligne }), el("span", {}, o.avant, el("mark", { textContent: o.trouve }), o.apres))));
      };
      d.ontoggle = remplir;
      remplir();
      return d;
    }),
  );
}
async function allerA(chemin, o) {
  if (!parChemin.has(chemin)) {
    const n = await reveler(parentDe(chemin));
    if (n) await choisir(n);
  }
  await ouvrirFichier(chemin);
  if (D()?.chemin === chemin) ed.aller(o.ligne, o.colonne, o.longueur);
}

// [FOU-04]
async function toutRemplacer() {
  clearTimeout(fouilleAttente);
  if (!trouvailles || JSON.stringify(requeteFouille()) !== JSON.stringify(fouilleRequete)) await fouiller();
  if (!trouvailles?.total) return;
  if (trouvailles.tronque) return dire("La liste est incomplète : précisez la recherche avant de remplacer.");
  const requete = fouilleRequete;
  const remplacement = $("fr").value;
  const choisis = trouvailles.fichiers.filter((f) => coches.has(f.chemin));
  if (!choisis.length) return dire("Aucun fichier coché.");
  const sales = choisis.map((f) => docs.get(parChemin.get(f.chemin))).filter((d) => d && modifie(d));
  if (sales.length) return dire(T("Enregistrez d'abord : {noms}.", { noms: sales.map((d) => d.nom).join(", ") }), 7000);
  const total = choisis.reduce((n, f) => n + f.occurrences.length, 0);
  const valeurs = { n: total, texte: requete.texte, par: remplacement, f: choisis.length };
  const demande = remplacement
    ? T("Remplacer {n} {n|occurrence|occurrences} de « {texte} » par « {par} » dans {f} {f|fichier|fichiers}\u00a0?", valeurs)
    : T("Supprimer {n} {n|occurrence|occurrences} de « {texte} » dans {f} {f|fichier|fichiers}\u00a0?", valeurs);
  const choix = await demander(`${demande} ${T("L'ancienne version de chaque fichier sera conservée.")}`, [["annuler", "Annuler"], ["oui", "Remplacer"]], true);
  if (choix !== "oui") return;
  const res = await appeler("remplacer_dossier", { requete, remplacement, cibles: choisis.map(({ chemin, empreinte }) => ({ chemin, empreinte })) });
  if (!res) return;
  await surveiller();
  await fouiller();
  const faits = res.filter((r) => r.nombre);
  const rates = res.filter((r) => r.erreur);
  const bilan = T("{n} {n|remplacement|remplacements} dans {f} {f|fichier|fichiers}.", { n: faits.reduce((n, r) => n + r.nombre, 0), f: faits.length });
  dire(rates.length ? `${bilan} ${T("Non traités : {noms}", { noms: rates.map((r) => `${nomDe(r.chemin)} (${traduireErreur(r.erreur)})`).join(" ") })}` : bilan, rates.length ? 12000 : 5000);
}
for (const id of ["fcasse", "fmot", "fregex", "fsous"])
  $(id).onclick = () => {
    $(id).setAttribute("aria-pressed", !enfonce(id));
    fouiller();
  };
$("fq").oninput = () => {
  clearTimeout(fouilleAttente);
  fouilleAttente = setTimeout(fouiller, 300);
};
$("fq").onkeydown = (e) => {
  if (e.key === "Enter") fouiller();
};
$("fouille").addEventListener("keydown", (e) => {
  if (e.key === "Escape") fermerFouille();
});
$("ftout").onclick = toutRemplacer;
$("ffermer").onclick = fermerFouille;

// [NOU-01]
let nouveaute = null;
async function verifierMaj(auto) {
  if (!auto) dire("Vérification…");
  try {
    nouveaute = await invoke("verifier_maj");
  } catch (e) {
    if (!auto) dire(traduireErreur(e), 7000);
    return;
  }
  if (!nouveaute) {
    if (!auto) dire("Vous avez la dernière version.");
    return;
  }
  if (auto && nouveaute.version === R.majIgnoree) return;
  $("message").hidden = true;
  $("mtitre").textContent = T("Black L.U.X. {version} est disponible", { version: nouveaute.version });
  $("mnotes").textContent = nouveaute.notes;
  $("minstaller").hidden = !nouveaute.installable;
  $("apparence").hidden = true;
  $("maj").hidden = false;
}

// [NOU-02]
async function installerMaj() {
  if (!(await garderMaintenant())) return;
  const boutons = [...$("mchoix").children];
  boutons.forEach((b) => (b.disabled = true));
  $("mpart").hidden = false;
  $("mpart").value = 0;
  await appeler("installer_maj");
  boutons.forEach((b) => (b.disabled = false));
  $("mpart").hidden = true;
}
$("fassocier").onclick = async () => {
  const suite = await appeler("associer");
  if (suite) dire(suite, 7000);
};
$("mverifier").onclick = () => verifierMaj(false);
$("minstaller").onclick = installerMaj;
$("mvoir").onclick = () => appeler("ouvrir_lien", { adresse: nouveaute.adresse });
$("mtard").onclick = () => ($("maj").hidden = true);
$("mignorer").onclick = () => {
  regler({ majIgnoree: nouveaute.version });
  $("maj").hidden = true;
};

// [ATE-01]
const idTheme = () => R.theme.slice(PREFIXE.length);
async function chargerThemes() {
  rangerThemes((await appeler("lister_themes")) ?? []);
}
async function adopter(id) {
  await chargerThemes();
  regler({ theme: PREFIXE + id, accent: null, selection: null });
}
async function importerThemes() {
  const ids = await appeler("importer_themes");
  if (!ids?.length) return chargerThemes().then(apparence);
  await adopter(ids.at(-1));
  avisPolice(themeDe(R).police);
}
const exporterTheme = async () => (await appeler("exporter_theme", { id: idTheme() })) && dire("Thème exporté. Le fichier .luxtheme peut être partagé.");
async function supprimerTheme() {
  const choix = await demander(T("Supprimer le thème « {nom} » ?", { nom: themeDe(R).nom }), [["annuler", "Annuler"], ["oui", "Supprimer"]], true);
  if (choix !== "oui") return;
  if ((await appeler("supprimer_theme", { id: idTheme() })) === undefined) return;
  regler({ theme: "nuit", accent: null, selection: null });
  await chargerThemes();
  apparence();
}

// [ATE-02]
function policePresente(police) {
  if (!police || police === "JetBrains Mono") return true;
  const c = document.createElement("canvas").getContext("2d");
  const large = (pile) => ((c.font = `72px ${pile}`), c.measureText("mmmmwwwwiiii@#0123").width);
  return ["monospace", "serif", "sans-serif"].some((base) => large(`"${police}",${base}`) !== large(base));
}
const avisPolice = (police) => policePresente(police) || dire(T("La police {police} n'est pas installée sur cet ordinateur, JetBrains Mono la remplace.", { police }), 7000);

// [ATE-03]
let atelier = null;
function ouvrirAtelier(id) {
  const base = structuredClone(themeDe(R));
  const theme = { format: 1, nom: id ? base.nom : T("{nom} (copie)", { nom: nomTheme(R.theme, base) }), auteur: id ? base.auteur : "", mode: base.mode, police: base.police, interface: base.interface, syntaxe: base.syntaxe };
  if (!id && R.accent) theme.interface.accent = R.accent;
  if (!id && R.selection) theme.interface.selection = R.selection;
  atelier = { id, theme };
  $("anom").value = theme.nom;
  $("aauteur").value = theme.auteur;
  $("aclair").checked = theme.mode === "clair";
  $("apolice").value = theme.police;
  const pastille = (cible, cle, nom) => {
    const i = el("input", { type: "color", id: cible === theme.interface ? `nuance-${cle}` : "", value: cible[cle] ?? selectionDe(R), oninput: () => ((cible[cle] = i.value), essai()) });
    i.setAttribute("aria-label", nom);
    return i;
  };
  const bascule = (cible, cle, texte, titre) => {
    const b = el("button", { type: "button", title: titre, onclick: () => ((cible[cle] = !cible[cle]), b.setAttribute("aria-pressed", cible[cle]), essai()) }, texte);
    b.setAttribute("aria-label", titre);
    b.setAttribute("aria-pressed", cible[cle]);
    return b;
  };
  const rangee = (cle, nom, ...reste) => {
    const d = el("div", { className: "nuance" }, el("span", { textContent: nom }), el("small", { id: `avis-${cle}` }), ...reste);
    return d;
  };
  $("ainterface").replaceChildren(...INTERFACE.map(([cle, nom]) => rangee(cle, T(nom), pastille(theme.interface, cle, T(nom)))));
  $("asyntaxe").replaceChildren(
    ...SYNTAXE.map(([cle, source]) => {
      const nom = T(source);
      const style = theme.syntaxe[cle];
      return rangee(cle, nom, bascule(style, "gras", el("b", { textContent: "G" }), T("{nom} en gras", { nom })), bascule(style, "italique", el("i", { textContent: "I" }), T("{nom} en italique", { nom })), pastille(style, "couleur", nom));
    }),
  );
  $("apparence").hidden = true;
  $("atelier").hidden = false;
  essai();
}

// [ATE-04]
function essai() {
  const { theme } = atelier;
  essayer(theme);
  apparence();
  rendu();
  const { fond } = theme.interface;
  const juger = (cle, couleur) => ($(`avis-${cle}`).textContent = contraste(couleur, fond) < 3 ? T("peu lisible") : "");
  if (!theme.interface.selection) $("nuance-selection").value = selectionDe(R);
  $("avis-selection").textContent = contraste(theme.interface.texte, selectionDe(R)) < 3 ? T("peu lisible") : "";
  for (const cle of ["texte", "discret", "accent"]) juger(cle, theme.interface[cle]);
  for (const [cle] of SYNTAXE) juger(cle, theme.syntaxe[cle].couleur);
  $("aavis").textContent = T(policePresente(theme.police) ? "La police n'est pas incluse dans le fichier partagé, seulement son nom." : "Cette police n'est pas installée ici : JetBrains Mono la remplace.");
}
function fermerAtelier() {
  essayer(null);
  atelier = null;
  $("atelier").hidden = true;
  apparence();
  rendu();
}
async function garderAtelier() {
  const { id, theme } = atelier;
  const garde = await appeler("garder_theme", { id, theme });
  if (!garde) return;
  fermerAtelier();
  await adopter(garde);
  dire(T("Thème « {nom} » enregistré.", { nom: themeDe(R).nom }));
}
$("anom").oninput = () => (atelier.theme.nom = $("anom").value);
$("aauteur").oninput = () => (atelier.theme.auteur = $("aauteur").value);
$("aclair").onchange = () => ((atelier.theme.mode = $("aclair").checked ? "clair" : "sombre"), essai());
$("apolice").oninput = () => ((atelier.theme.police = $("apolice").value.replace(/[^\p{L}\p{N} _-]/gu, "").trim()), essai());
$("aannuler").onclick = fermerAtelier;
$("agarder").onclick = garderAtelier;
$("tcreer").onclick = () => ouvrirAtelier(null);
$("tmodifier").onclick = () => ouvrirAtelier(idTheme());
$("timporter").onclick = importerThemes;
$("texporter").onclick = exporterTheme;
$("tsupprimer").onclick = supprimerTheme;
$("tligne").onclick = () => appeler("ouvrir_lien", { adresse: "https://github.com/D-Goth/Black-LUX/tree/main/themes" });

// [CMD-09]
const langage = (l) => {
  const d = D();
  if (!d) return;
  d.langage = l;
  ed.langage(l);
  peindre();
};
const surVue = (action) => () => {
  if (D()) {
    ed.vue.focus();
    action(ed.vue);
  }
};
const basculerApercu = () => {
  const d = D();
  if (d && genre(d.nom, d.langage.nom)) regler({ apercu: !R.apercu });
  else dire("L'aperçu existe pour Markdown, HTML et SVG.");
};
const choisirLangage = () => D() && palette("Langage", LANGAGES.map((l) => [T(l.nom), l.ext, () => langage(l)]));
const choisirEncodage = () =>
  D() &&
  palette("Encodage d'enregistrement", ENCODAGES.map((e) => [e, e === D().encodage ? T("actuel") : "", () => {
    D().encodage = e;
    peindre();
  }]));
const ouvrirFichiers = async () => accueillir(await appeler("choisir_fichiers"));
const ouvrirDossier = async () => accueillir(await appeler("choisir_dossier"));
const chercher = surVue(openSearchPanel);

function commandes() {
  const fichiers = [...parcourir()].flatMap((n) => (n.fichiers ?? []).map((f) => [f.nom, n.nom, () => ouvrirFichier(f.chemin)]));
  const autres = [...docs.values()].filter((d) => d.groupe === LIBRE || !d.chemin).map((d) => [d.nom, T("ouvert"), () => activer(d.id)]);
  const actions = [
    ["Nouveau fichier", "Ctrl+N", nouveau],
    ["Ouvrir des fichiers…", "Ctrl+O", ouvrirFichiers],
    ["Ouvrir un dossier…", "Ctrl+Maj+O", ouvrirDossier],
    ["Créer un dossier dans Black L.U.X.…", "", nouveauClasseur],
    ["Enregistrer", "Ctrl+S", () => enregistrer()],
    ["Enregistrer sous…", "Ctrl+Maj+S", () => enregistrerSous()],
    ["Versions précédentes…", "", versions],
    ["Fermer l'onglet", "Ctrl+W", () => fermerOnglet(actif)],
    ["Rouvrir l'onglet fermé", "Ctrl+Maj+T", rouvrir],
    ["Rechercher et remplacer", "Ctrl+F", chercher],
    ["Rechercher et remplacer dans le dossier", "Ctrl+Maj+F", ouvrirFouille],
    ["Aperçu côte à côte", "Ctrl+E", basculerApercu],
    ["Commenter la ligne", "Ctrl+:", surVue(toggleComment)],
    ["Dupliquer la ligne", "Ctrl+Maj+D", surVue(copyLineDown)],
    ["Trier les lignes", "F9", surVue(trier)],
    ["Changer le langage…", "", choisirLangage],
    ["Changer l'encodage…", "", choisirEncodage],
    ["Afficher ou masquer les dossiers", "Ctrl+B", () => regler({ lateral: !R.lateral })],
    ["Montrer ou masquer les fichiers dans l'arborescence", "", basculerFichiers],
    ...(D() ? [["Replier ou déplier le bloc", "Ctrl+Alt+F", surVue(replierIci)], ["Tout replier", "Alt+0", surVue(toutReplier)], ["Tout déplier", "Alt+Maj+0", surVue(unfoldAll)]] : []),
    ...(D() && isolable(ed.vue.state) ? [["Garder seulement ce qui est lié à la fonction", "", surVue(isoler)]] : []),
    ["Montrer ou masquer les espaces et tabulations", "", () => regler({ espaces: !R.espaces })],
    ...(D()?.chemin ? [["Ouvrir le dossier du fichier", "", () => montrer(D().chemin)]] : []),
    ["Activer ou couper le verre", "", () => regler({ verre: !R.verre })],
    ["Retour à la ligne automatique", "", () => regler({ retour: !R.retour })],
    ["Vérifier les mises à jour", "", () => verifierMaj(false)],
    ["Imprimer…", "Ctrl+Maj+I", imprimer],
    ["Plein écran", "F11", pleinEcran],
    ["Options, apparence et thèmes…", "Ctrl+,", ouvrirOptions],
    ["Créer un thème…", "", () => ouvrirAtelier(null)],
    ["Importer des thèmes…", "", importerThemes],
    ...tousLesThemes().map(([k, t]) => [T("Thème : {nom}", { nom: nomTheme(k, t) }), "", () => regler({ theme: k, accent: null, selection: null })]),
    ...Object.entries(FONDS).map(([k, f]) => [T("Fond d'écran : {nom}", { nom: T(f[0]) }), "", () => regler({ fond: k, verre: true })]),
  ];
  return [...fichiers, ...autres, ...actions.map(([nom, t, action]) => [T(nom), touche(t), action])];
}

// [IMP-03]
const LIGNES_IMPRIMABLES = 20000;
async function imprimer() {
  const d = D();
  if (!d) return;
  const etat = ed.vue.state;
  if (etat.doc.lines > LIGNES_IMPRIMABLES) return dire(T("Ce fichier dépasse {n} lignes, il ne peut pas être imprimé.", { n: LIGNES_IMPRIMABLES }));
  let rendre = false;
  if (genre(d.nom, d.langage.nom) === "md") {
    const choix = await demander("Que voulez-vous imprimer ?", [["annuler", "Annuler"], ["code", "Le texte brut"], ["rendu", "La mise en page"]]);
    if (choix === "annuler") return;
    rendre = choix === "rendu";
  }
  const papier = $("papier");
  for (const [k, v] of Object.entries(couleurs({ theme: themeDe(R).mode === "clair" ? R.theme : "jour", accent: null }))) papier.style.setProperty(k, v);
  papier.style.setProperty("--police", couleurs(R)["--police"]);
  let contenu;
  if (rendre) contenu = assainir(enHtml(etat.doc.toString()));
  else {
    contenu = feuilleCode(etat);
    contenu.className = "code";
  }
  papier.replaceChildren(el("header", { textContent: `${d.nom} · ${new Date().toLocaleDateString(locale(), { dateStyle: "long" })}` }), contenu);
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  await appeler("imprimer");
}

// [MEN-01]
const pleinEcran = async () => fenetre.setFullscreen(!(await fenetre.isFullscreen()));
const ouvrirOptions = () => {
  $("palette").hidden = true;
  $("apparence").hidden = !$("apparence").hidden;
};
async function toutEnregistrer() {
  for (const d of [...docs.values()].filter(modifie)) if ((d.etat || d.id === actif) && !(await enregistrer(d))) return;
}
async function coller() {
  ed.vue.focus();
  if (document.execCommand("paste")) return;
  try {
    ed.vue.dispatch(ed.vue.state.replaceSelection(await navigator.clipboard.readText()), { userEvent: "input.paste", scrollIntoView: true });
  } catch {
    dire("Utilisez Ctrl+V pour coller.");
  }
}
const presse = (action) => surVue(() => document.execCommand(action));
const MENUS = {
  Fichier: () => [
    ["Nouveau fichier", "Ctrl+N", nouveau], ["Ouvrir des fichiers…", "Ctrl+O", ouvrirFichiers], ["Ouvrir un dossier…", "Ctrl+Maj+O", ouvrirDossier], ["Créer un dossier dans Black L.U.X.…", "", nouveauClasseur], null,
    ["Enregistrer", "Ctrl+S", () => enregistrer(), !D()], ["Enregistrer sous…", "Ctrl+Maj+S", () => enregistrerSous(), !D()], ["Tout enregistrer", "", toutEnregistrer, ![...docs.values()].some(modifie)], ["Versions précédentes…", "", versions, !D()?.chemin], null,
    ["Imprimer…", "Ctrl+Maj+I", imprimer, !D()], null,
    ["Fermer l'onglet", "Ctrl+W", () => fermerOnglet(actif), !D()], ["Rouvrir l'onglet fermé", "Ctrl+Maj+T", rouvrir, !fermes.length], ["Quitter", "Alt+F4", quitter],
  ],
  Édition: () => {
    const non = !D();
    return [
      ["Annuler la modification", "Ctrl+Z", surVue(undo), non], ["Rétablir", "Ctrl+Y", surVue(redo), non], null,
      ["Couper", "Ctrl+X", presse("cut"), non], ["Copier", "Ctrl+C", presse("copy"), non], ["Coller", "Ctrl+V", coller, non], ["Tout sélectionner", "Ctrl+A", surVue(selectAll), non], null,
      ["Rechercher et remplacer", "Ctrl+F", chercher, non], ["Rechercher dans le dossier", "Ctrl+Maj+F", ouvrirFouille], null,
      ["Commenter la ligne", "Ctrl+:", surVue(toggleComment), non], ["Dupliquer la ligne", "Ctrl+Maj+D", surVue(copyLineDown), non], ["Trier les lignes", "F9", surVue(trier), non],
    ];
  },
  Affichage: () => [
    [R.lateral ? "Masquer les dossiers" : "Afficher les dossiers", "Ctrl+B", () => regler({ lateral: !R.lateral })], [R.arbreFichiers ? "Masquer les fichiers dans l'arborescence" : "Montrer les fichiers dans l'arborescence", "", basculerFichiers], ["Aperçu côte à côte", "Ctrl+E", basculerApercu, !(D() && genre(D().nom, D().langage.nom))], [R.retour ? "Laisser les lignes longues" : "Retour à la ligne automatique", "", () => regler({ retour: !R.retour })], [R.espaces ? "Masquer les espaces et tabulations" : "Montrer les espaces et tabulations", "", () => regler({ espaces: !R.espaces })], null,
    ["Agrandir le texte", "Ctrl++", () => zoomer(1)], ["Réduire le texte", "Ctrl+-", () => zoomer(-1)], null,
    ["Changer le langage…", "", choisirLangage, !D()], ["Changer l'encodage…", "", choisirEncodage, !D()], ["Palette de commandes", "Ctrl+P", () => palette()], null,
    ["Plein écran", "F11", pleinEcran],
  ],
  Code: () => {
    const non = !D();
    const choisir = (r) => () => {
      regler(r);
      if (D()) ed.vue.focus();
    };
    const trace = (nom, v) => [nom, "", choisir({ fils: v }), R.fils === v];
    return [
      ["Replier ou déplier le bloc", "Ctrl+Alt+F", surVue(replierIci), non], ["Tout replier", "Alt+0", surVue(toutReplier), non], ["Tout déplier", "Alt+Maj+0", surVue(unfoldAll), non], ["Garder seulement ce qui est lié à la fonction", "", surVue(isoler), non || !isolable(ed.vue.state)], null,
      trace("Fils dans la marge", "marge"), trace("Fils à travers le code", "code"), trace("Fils désactivés", "non"), null,
      [R.filsChaine ? "Suivre seulement l'impact direct" : "Suivre l'impact en chaîne", "", choisir({ filsChaine: !R.filsChaine }), R.fils === "non"], [R.filsTous ? "Montrer seulement les fils de la fonction choisie" : "Montrer tous les fils", "", choisir({ filsTous: !R.filsTous }), R.fils === "non"],
    ];
  },
  Options: null,
};
const zoomer = (n) => regler({ taille: Math.min(28, Math.max(10, R.taille + n)) });

const basculerFichiers = () => {
  regler({ arbreFichiers: !R.arbreFichiers });
  arbre();
};

// [MEN-02]
let menuOuvert = null;
function fermerMenu() {
  menuOuvert?.setAttribute("aria-expanded", "false");
  menuOuvert = null;
  $("deroulant").hidden = true;
}
function remplirMenu(lignes) {
  $("deroulant").replaceChildren(
    ...lignes.map((l) => {
      if (!l) return el("hr");
      if (l instanceof Element) return l;
      const [nom, raccourci, action, inactif] = l;
      const i = el("button", { disabled: !!inactif, onclick: () => (fermerMenu(), action()) }, el("span", { textContent: T(nom) }), el("small", { textContent: touche(raccourci) }));
      i.setAttribute("role", "menuitem");
      i.onpointerenter = () => i.focus();
      return i;
    }),
  );
  $("palette").hidden = $("apparence").hidden = true;
  $("deroulant").hidden = false;
}
function ouvrirMenu(b, clavier) {
  fermerMenu();
  const lignes = MENUS[b.dataset.menu];
  if (!lignes) return;
  menuOuvert = b;
  b.setAttribute("aria-expanded", "true");
  remplirMenu(lignes());
  const { left, bottom } = b.getBoundingClientRect();
  $("deroulant").style.left = `${left}px`;
  $("deroulant").style.top = `${bottom + 9}px`;
  if (clavier) $("deroulant").querySelector("button:enabled")?.focus();
}

// [MEN-04]
function derouler(e, lignes) {
  fermerMenu();
  remplirMenu(lignes);
  const m = $("deroulant");
  const r = e.currentTarget.getBoundingClientRect();
  const x = e.clientX || r.left + 20;
  const y = e.clientY || r.bottom;
  m.style.left = `${Math.max(6, Math.min(x, innerWidth - m.offsetWidth - 6))}px`;
  m.style.top = `${Math.max(6, Math.min(y, innerHeight - m.offsetHeight - 6))}px`;
  m.querySelector("button:enabled")?.focus();
}
const boutonsMenu = Object.keys(MENUS).map((nom) => {
  const b = el("button");
  b.dataset.menu = nom;
  b.setAttribute("role", "menuitem");
  if (MENUS[nom]) {
    b.setAttribute("aria-haspopup", "menu");
    b.setAttribute("aria-expanded", "false");
  }
  b.onclick = (e) => {
    if (!MENUS[nom]) return fermerMenu(), ouvrirOptions();
    if (menuOuvert === b) fermerMenu();
    else ouvrirMenu(b, e.detail === 0);
  };
  b.onpointerenter = () => menuOuvert && menuOuvert !== b && MENUS[nom] && ouvrirMenu(b);
  return b;
});
$("menus").append(...boutonsMenu);

// [MEN-03]
addEventListener("keydown", (e) => {
  if ($("deroulant").hidden) {
    if (e.key === "F10" && !e.shiftKey) {
      e.preventDefault();
      ouvrirMenu(boutonsMenu[0], true);
    }
    return;
  }
  const liste = [...$("deroulant").querySelectorAll("button:enabled")];
  const rang = liste.indexOf(document.activeElement);
  const avecMenu = boutonsMenu.filter((b) => MENUS[b.dataset.menu]);
  const voisin = (n) => menuOuvert && ouvrirMenu(avecMenu[(avecMenu.indexOf(menuOuvert) + n + avecMenu.length) % avecMenu.length], true);
  const faire = {
    ArrowDown: () => liste[(rang + 1) % liste.length]?.focus(),
    ArrowUp: () => liste.at(rang <= 0 ? -1 : rang - 1)?.focus(),
    ArrowRight: () => voisin(1),
    ArrowLeft: () => voisin(-1),
    Escape: () => {
      fermerMenu();
      if (D()) ed.vue.focus();
    },
  }[e.key];
  if (faire) {
    e.preventDefault();
    e.stopImmediatePropagation();
    faire();
  }
}, true);

// [PAL-01]
let source = [];
let filtres = [];
let rang = 0;
const plat = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function filtrer() {
  const mots = plat($("pq").value).split(/\s+/).filter(Boolean);
  filtres = source.filter(([a, b]) => mots.every((m) => plat(`${a} ${b}`).includes(m))).slice(0, 200);
  rang = Math.max(0, Math.min(rang, filtres.length - 1));
  $("liste").replaceChildren(...filtres.map(([a, b], i) => el("button", { className: i === rang ? "on" : "", onclick: () => lancer(i) }, el("span", { textContent: a }), el("small", { textContent: b }))));
  if (!filtres.length) $("liste").append(el("p", { textContent: T("Aucun résultat") }));
  $("liste").querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
function palette(titre = "Fichier ou commande", liste = commandes()) {
  source = liste;
  rang = 0;
  $("apparence").hidden = true;
  $("palette").hidden = false;
  $("pq").value = "";
  $("pq").placeholder = T(titre);
  filtrer();
  $("pq").focus();
}
function lancer(i) {
  const c = filtres[i];
  if (!c) return;
  $("palette").hidden = true;
  if (D()) ed.vue.focus();
  c[2]();
}

// [CLV-01]
const RACCOURCIS = {
  "ctrl+n": nouveau, "ctrl+o": ouvrirFichiers, "ctrl+shift+o": ouvrirDossier, "ctrl+s": () => enregistrer(), "ctrl+shift+s": () => enregistrerSous(), "ctrl+shift+t": rouvrir, "ctrl+w": () => fermerOnglet(actif),
  "ctrl+f": chercher, "ctrl+shift+f": ouvrirFouille, "ctrl+h": chercher, "ctrl+e": basculerApercu, "ctrl+p": () => palette(), "ctrl+shift+p": () => palette(), "ctrl+b": () => regler({ lateral: !R.lateral }),
  "ctrl+shift+i": imprimer, "ctrl+,": ouvrirOptions, f11: pleinEcran, "ctrl++": () => zoomer(1), "ctrl+shift++": () => zoomer(1), "ctrl+=": () => zoomer(1), "ctrl+-": () => zoomer(-1),
  "ctrl+tab": () => tourner(1), "ctrl+shift+tab": () => tourner(-1), "ctrl+pagedown": () => tourner(1), "ctrl+pageup": () => tourner(-1),
};
function tourner(sens) {
  const l = onglets(courant ?? LIBRE);
  if (l.length) activer(l[(l.indexOf(actif) + sens + l.length) % l.length]);
}
addEventListener("keydown", (e) => {
  if ($("question").open) return;
  if (e.key === "Escape" && (!$("palette").hidden || !$("apparence").hidden)) {
    e.preventDefault();
    e.stopPropagation();
    $("palette").hidden = $("apparence").hidden = true;
    if (D()) ed.vue.focus();
    return;
  }
  if (e.key === "F5" || (e.ctrlKey && e.key.toLowerCase() === "r")) return e.preventDefault();
  if (e.altKey) return;
  const cle = `${e.ctrlKey || e.metaKey ? "ctrl+" : ""}${e.shiftKey ? "shift+" : ""}${e.key.toLowerCase()}`;
  const action = Object.hasOwn(RACCOURCIS, cle) ? RACCOURCIS[cle] : null;
  if (action) {
    e.preventDefault();
    e.stopPropagation();
    action();
  }
}, true);

// [CLV-05]
let moletteHorsTexte = false;
addEventListener("mousedown", (e) => {
  moletteHorsTexte = e.button === 1 && !e.target.closest(".cm-content, input, textarea");
  if (e.button === 1 && e.target.closest("#onglets")) e.preventDefault();
}, true);
addEventListener("keydown", () => (moletteHorsTexte = false), true);
addEventListener("paste", (e) => {
  if (!moletteHorsTexte) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);

// [CLV-02]
const clic = {
  bdossiers: () => regler({ lateral: !R.lateral }), bouvrir: ouvrirFichiers, benregistrer: () => enregistrer(), bapercu: basculerApercu, bpalette: () => palette(),
  bapparence: ouvrirOptions, breduire: () => fenetre.minimize(), bagrandir: () => fenetre.toggleMaximize(), bfermer: quitter,
  bdossier: ouvrirDossier, bclasseur: nouveauClasseur, vnouveau: nouveau, vdossier: () => (estVirtuel(courant) ? remplirClasseur(trouver(courant)) : ouvrirDossier()), bretour: () => regler({ retour: !R.retour }), langage: choisirLangage, encodage: choisirEncodage, image: choisirImage,
  fins: () => {
    D().fins = D().fins === "LF" ? "CRLF" : "LF";
    peindre();
  },
  origine: () => regler({ ...defauts, lateral: R.lateral, apercu: R.apercu, partage: R.partage }),
};
for (const [id, action] of Object.entries(clic)) $(id).onclick = action;
for (const k of ["teinte", "teinteCode", "taille"]) $(k).oninput = () => regler({ [k]: +$(k).value });
$("flou").onchange = () => regler({ flou: +$("flou").value });
$("accent").onchange = () => regler({ accent: $("accent").value });
$("selection").onchange = () => regler({ selection: $("selection").value });
$("recents").onchange = () => {
  regler({ recents: $("recents").checked });
  garderMaintenant();
};
$("arbreFichiers").onchange = () => basculerFichiers();
for (const k of ["verre", "retour", "numeros", "espaces", "completion", "filsChaine", "filsTous", "majAuto"]) $(k).onchange = () => regler({ [k]: $(k).checked });
$("controle").onchange = () => regler({ fautes: $("controle").checked });
$("fils").onchange = () => regler({ fils: $("fils").value });
$("langue").onchange = () => {
  regler({ langue: $("langue").value || null });
  parler();
};
$("pq").oninput = () => {
  rang = 0;
  filtrer();
};
$("pq").onkeydown = (e) => {
  const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (e.key === "Enter") {
    e.preventDefault();
    lancer(rang);
  } else if (pas) {
    e.preventDefault();
    rang += pas;
    filtrer();
  }
};
$("question").addEventListener("cancel", (e) => {
  e.preventDefault();
  reponse?.("annuler");
});
$("onglets").addEventListener("wheel", (e) => {
  if (e.deltaX) return;
  e.preventDefault();
  $("onglets").scrollLeft += e.deltaY;
}, { passive: false });
addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#palette, #bpalette, #langage, #encodage")) $("palette").hidden = true;
  if (!e.target.closest("#apparence, #bapparence, #menus")) $("apparence").hidden = true;
  if (!e.target.closest("#deroulant, #menus")) fermerMenu();
});
addEventListener("contextmenu", (e) => {
  if (!e.target.closest("#code, input")) e.preventDefault();
});
addEventListener("focus", surveiller);
addEventListener("focus", rafraichir);
setInterval(() => !document.hidden && rafraichir(), 4000);

// [CLV-04]
addEventListener("blur", () => setTimeout(() => {
  if (document.activeElement === $("vitre")) ed.vue.focus();
}));

// [CLV-03]
const poignee = $("poignee");
const partager = (n) => {
  R.partage = Math.round(Math.min(80, Math.max(20, n)));
  document.documentElement.style.setProperty("--partage", `${R.partage}%`);
};
poignee.onpointerdown = (e) => {
  poignee.setPointerCapture(e.pointerId);
  $("duo").classList.add("glisse");
};
poignee.onpointermove = (e) => {
  if (!poignee.hasPointerCapture(e.pointerId)) return;
  const b = $("duo").getBoundingClientRect();
  partager(((b.right - e.clientX) / b.width) * 100);
};
poignee.onlostpointercapture = () => {
  $("duo").classList.remove("glisse");
  regler({});
};
poignee.onkeydown = (e) => {
  const pas = { ArrowLeft: 4, ArrowRight: -4 }[e.key];
  if (!pas) return;
  e.preventDefault();
  partager(R.partage + pas);
  regler({});
};

// [TRD-05]
let systeme = "";
let version = "";
function parler() {
  choisirLangue(R.langue);
  traduirePage();
  for (const b of boutonsMenu) b.textContent = T(b.dataset.menu);
  $("langue").firstChild.textContent = T("Langue du système");
  $("langue").value = R.langue ?? "";
  $("faide").textContent = T(systeme === "windows" ? "Windows vous laisse choisir, type par type, ceux qui s'ouvrent avec Black L.U.X." : "Black L.U.X. devient l'éditeur par défaut pour les fichiers texte et de code.");
  $("mversion").textContent = T("Version installée : {version}", { version });
  vignettes();
  apparence();
  if (!pret) return;
  closeSearchPanel(ed.vue);
  if (!$("vide").hidden) vide();
  else peindre();
  if (!$("fouille").hidden) fouiller();
}
choisirLangue(null);
traduirePage();
$("langue").append(el("option", { value: "", textContent: T("Langue du système") }), ...Object.entries(LANGUES).map(([value, l]) => el("option", { value, textContent: l.nom, lang: value })));

// [APP-06]
async function demarrer() {
  const polices = ["400 15px", "600 15px", "italic 400 15px"].map((f) => document.fonts.load(`${f} "JetBrains Mono"`));
  await Promise.race([Promise.allSettled(polices), new Promise((ok) => setTimeout(ok, 250))]);
  const depart = await invoke("demarrer");
  R = depart.reglages;
  defauts = { theme: "nuit", fond: "cretes", verre: true, teinte: 58, teinteCode: 76, flou: 9, accent: null, selection: null, taille: 15, retour: false, numeros: true, espaces: false, completion: true, fautes: true, fils: "marge", filsChaine: false, filsTous: false };
  const image = await appeler("lire_fond");
  if (image?.byteLength) await importer(image).catch(() => {});
  if (R.fond === "perso" && !aPerso()) R.fond = "cretes";
  await chargerThemes();
  if (R.theme.startsWith(PREFIXE) && !estPerso(R.theme)) R.theme = "nuit";
  systeme = depart.systeme;
  version = depart.version;
  parler();

  const dedans = (c, r) => c !== r && c.startsWith(r) && (/[\\/]$/.test(r) || /[\\/]/.test(c[r.length]));
  depart.ouverts.dossiers.filter((c) => !depart.ouverts.dossiers.some((r) => dedans(c, r))).forEach(ajouterRacine);
  virtuels = R.classeurs.map(noeudClasseur);
  const s = depart.session;
  const permis = (o) => !o.chemin || depart.ouverts.fichiers.includes(o.chemin) || depart.epingles.includes(o.chemin) || depart.ouverts.dossiers.some((d) => o.chemin.startsWith(d));
  const repris = s.onglets.map((o) => {
    if (!permis(o) && o.brouillon == null) return null;
    const orphelin = estVirtuel(o.groupe) && !virtuels.some((v) => v.chemin === o.groupe);
    const d = creerDoc({ ...o, chemin: permis(o) ? o.chemin : null, groupe: permis(o) && !orphelin ? o.groupe : LIBRE, langage: o.langage ? parNom(o.langage) : null });
    montrerOnglet(d);
    return d;
  });
  for (const chemin of depart.ouverts.fichiers) if (!parChemin.has(chemin)) montrerOnglet(creerDoc({ chemin, nom: nomDe(chemin) }));

  await deplier(s.deplies);
  const choisi = repris[s.actif];
  const cible = s.dossier && s.dossier !== LIBRE ? await reveler(s.dossier) : null;
  repris.forEach((d, i) => d && s.onglets[i].dernier && dernier.set(d.groupe, d.id));
  if (choisi) dernier.set(choisi.groupe, choisi.id);
  if (cible) await choisir(cible);
  if (choisi && docs.has(choisi.id)) await activer(choisi.id);
  else if (!cible) await (racines[0] ? choisir(racines[0]) : onglets(LIBRE)[0] ? activer(onglets(LIBRE)[0]) : vide());
  pret = true;
  await listen("ouvrir", (e) => accueillir(e.payload));
  await fenetre.onCloseRequested((e) => {
    e.preventDefault();
    quitter();
  });
  await listen("maj", (e) => ($("mpart").value = e.payload));
  await accueillir(depart.demandes);
  if (R.majAuto) setTimeout(() => verifierMaj(true), 3000);
}

// [ARB-02]
async function reveler(chemin) {
  if (estVirtuel(chemin)) return virtuels.find((v) => v.chemin === chemin) ?? null;
  let n = racines.find((r) => chemin === r.chemin || (chemin.startsWith(r.chemin) && /[\\/]/.test(chemin[r.chemin.length] + r.chemin.at(-1))));
  while (n && n.chemin !== chemin) {
    if (!(await charger(n))) return null;
    n.deplie = true;
    n = n.dossiers.find((x) => chemin === x.chemin || chemin.startsWith(`${x.chemin}/`) || chemin.startsWith(`${x.chemin}\\`));
  }
  return n ?? null;
}

demarrer().catch((e) => dire(T("Démarrage impossible : {erreur}", { erreur: traduireErreur(e) }), 60000));
