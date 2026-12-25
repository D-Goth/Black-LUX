// [ANA-01]
const DEFINITIONS = new Set(["FunctionDeclaration", "FunctionDefinition", "MethodDeclaration", "ConstructorDeclaration", "FunctionItem", "FunctionDecl", "MethodDecl"]);
const EXPRESSIONS = new Set(["ArrowFunction", "FunctionExpression"]);
const CLASSES = new Set(["ClassDeclaration", "ClassExpression", "ClassDefinition", "ClassSpecifier", "StructSpecifier", "TraitDeclaration", "InterfaceDeclaration", "EnumDeclaration", "ImplItem", "TraitItem", "ObjectExpression"]);
const NOMS = ["VariableDefinition", "PropertyDefinition", "PrivatePropertyDefinition", "Name", "BoundIdentifier", "Definition", "FieldName", "DefName", "VariableName", "TypeIdentifier"];
const CORPS = ["Block", "Body", "CompoundStatement", "ConstructorBody"];
const LIBRES = new Set(["VariableName", "Identifier"]);
const SOI = new Set(["this", "self", "$this", "static", "cls", "Self"]);

const enfant = (n, noms) => {
  for (const nom of noms) {
    const c = n.getChild(nom);
    if (c) return c;
  }
  return null;
};
const declarateur = (n) => {
  let d = n;
  while (d && d.name !== "FunctionDeclarator") d = enfant(d, ["FunctionDeclarator", "PointerDeclarator", "ReferenceDeclarator"]);
  return d;
};

// [ANA-02]
function definition(n, lire) {
  if (DEFINITIONS.has(n.name)) {
    const corps = enfant(n, CORPS);
    if (!corps) return null;
    const d = declarateur(n);
    if (d) {
      const portee = d.getChild("ScopedIdentifier");
      const nom = portee ? portee.lastChild : enfant(d, ["Identifier", "FieldIdentifier"]);
      return nom && { nom, corps, classe: portee ? lire(portee.firstChild) : undefined };
    }
    const nom = enfant(n, NOMS);
    if (!nom) return null;
    if (n.name !== "MethodDecl") return { nom, corps };
    const receveur = n.getChild("Parameters")?.getChild("Parameter");
    const type = receveur && (receveur.getChild("TypeName") ?? receveur.getChild("PointerType")?.getChild("TypeName"));
    const soi = receveur?.getChild("DefName");
    return { nom, corps, classe: type ? lire(type) : null, soi: soi && lire(soi) };
  }
  if (n.name === "Property" || n.name === "PropertyDeclaration") {
    const nom = enfant(n, ["PropertyDefinition", "PrivatePropertyDefinition"]);
    const f = [...EXPRESSIONS].map((e) => n.getChild(e)).find(Boolean);
    const corps = (f ?? n).getChild("Block");
    return nom && (f || corps) ? { nom, corps } : null;
  }
  if (EXPRESSIONS.has(n.name) && n.parent?.name === "VariableDeclaration") {
    const nom = n.prevSibling?.name === "Equals" ? n.prevSibling.prevSibling : null;
    return nom?.name === "VariableDefinition" ? { nom, corps: n.getChild("Block") } : null;
  }
  return null;
}
function nomDeClasse(n, lire) {
  if (n.name === "ObjectExpression") {
    const v = n.parent?.name === "VariableDeclaration" && n.prevSibling?.name === "Equals" ? n.prevSibling.prevSibling : null;
    return v?.name === "VariableDefinition" ? lire(v) : null;
  }
  if (n.name === "ImplItem") {
    const t = n.getChildren("TypeIdentifier").at(-1) ?? n.getChildren("GenericType").at(-1)?.getChild("TypeIdentifier");
    return t ? lire(t) : null;
  }
  const nom = enfant(n, NOMS);
  return nom ? lire(nom) : null;
}

// [ANA-03]
function usage(n, lire) {
  const p = n.parent;
  if (!p) return null;
  const vise = (cible) => cible && { cible: lire(cible) };
  if (n.name === "PropertyName" || n.name === "PrivatePropertyName") return p.name === "MemberExpression" ? vise(p.firstChild) : null;
  if (n.name === "FieldIdentifier") return p.name === "FieldExpression" && p.parent?.name === "CallExpression" ? vise(p.firstChild) : null;
  if (n.name === "FieldName") return p.name === "SelectorExpr" ? vise(p.firstChild) : null;
  if (n.name === "Name") {
    if (p.name === "MemberExpression" && p.parent?.name === "CallExpression") return vise(p.firstChild);
    if (p.name === "ClassMemberName" && p.parent?.name === "ScopedExpression") return vise(p.parent.firstChild);
    return p.name === "CallExpression" && p.firstChild.from === n.from ? { appel: true } : null;
  }
  if (!LIBRES.has(n.name)) return null;
  if (p.name === "MethodName") return p.prevSibling?.name === "." ? vise(p.parent.firstChild) : { appel: true, implicite: true };
  if (p.name === "ScopedIdentifier") return n.prevSibling ? vise(p.firstChild) : null;
  if (p.name === "MacroInvocation" || /Declarator$/.test(p.name)) return null;
  const appel = (p.name === "CallExpression" || p.name === "CallExpr") && p.firstChild.from === n.from;
  return { appel, implicite: true };
}
const locale = (n) => {
  const p = n.parent?.name;
  if (["VariableDefinition", "DefName", "BoundIdentifier"].includes(n.name)) return true;
  if (n.name === "Identifier") return p === "ParameterDeclaration" || p === "InitDeclarator";
  return n.name === "VariableName" && (p === "ParamList" || (p === "AssignStatement" && n.nextSibling?.name === "AssignOp"));
};

// [ANA-04]
export function analyser(arbre, lire) {
  const fonctions = [];
  const debuts = new Map();
  const definis = [];
  const parcours = (visite) => {
    const pile = [];
    arbre.iterate({
      enter(r) {
        const n = r.node;
        const cle = `${n.name}:${n.from}`;
        visite(n, pile, cle);
        if (debuts.has(cle)) pile.push(debuts.get(cle));
      },
      leave(r) {
        if (debuts.has(`${r.name}:${r.from}`)) pile.pop();
      },
    });
  };
  const noms = new Set();
  parcours((n, pile, cle) => {
    const d = definition(n, lire);
    if (d) {
      const dessus = pile.at(-1);
      const f = { nom: lire(d.nom), classe: d.classe !== undefined ? d.classe : dessus?.classes ? dessus : null, soi: d.soi, from: d.nom.from, to: d.nom.to, debut: n.from, fin: n.to, corps: d.corps && { from: d.corps.from, to: d.corps.to }, usages: [] };
      fonctions.push(f);
      debuts.set(cle, f);
      noms.add(d.nom.from);
    } else if (CLASSES.has(n.name)) debuts.set(cle, { classes: true, nom: nomDeClasse(n, lire) });
    if (locale(n)) definis.push([n.from, lire(n)]);
  });
  const locaux = new Set(definis.filter(([de]) => !noms.has(de)).map(([, nom]) => nom));
  const nomClasse = (f) => (f.classe?.classes ? f.classe.nom : f.classe);
  const seule = (liste) => (liste.length === 1 ? liste[0] : null);
  parcours((n, pile) => {
    if (noms.has(n.from)) return;
    const u = usage(n, lire);
    if (!u) return;
    const nom = lire(n);
    const dans = pile.filter((x) => !x.classes).at(-1) ?? null;
    const classe = pile.filter((x) => x.classes).at(-1) ?? null;
    const methode = pile.find((x) => !x.classes && x.classe);
    const freres = fonctions.filter((f) => f.nom === nom);
    const membre = (c) => freres.filter((f) => f.classe && (f.classe === c || (c?.nom ?? c) === (nomClasse(f) ?? NaN)));
    let f = null;
    if (u.cible !== undefined) {
      const soi = SOI.has(u.cible) || (methode?.soi && u.cible === methode.soi);
      f = seule(soi ? membre(classe ?? methode?.classe) : membre(u.cible));
    } else if (u.appel || !locaux.has(nom)) {
      f = seule(freres.filter((x) => !x.classe));
      if (!f && u.implicite && !freres.some((x) => !x.classe) && ["MethodName", "CallExpression"].includes(n.parent.name) && n.name === "Identifier") f = seule(membre(classe ?? methode?.classe));
    }
    if (f) f.usages.push({ from: n.from, to: n.to, dans });
  });
  return fonctions;
}

// [ANA-05]
export function liees(f, chaine) {
  const vues = new Map([[f, 0]]);
  for (const [g, rang] of vues) {
    if (rang && !chaine) break;
    for (const u of g.usages) if (u.dans && !vues.has(u.dans)) vues.set(u.dans, rang + 1);
  }
  return vues;
}
