import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGAGES, deviner } from "../web/langages.js";
import { actuel, generer } from "../scripts/associations.mjs";
import { genre } from "../web/apercu.js";

test("devine le langage selon le nom, le dossier ou l'interprète", () => {
  for (const [chemin, premiere, attendu] of [
    ["/srv/www/.htaccess", "", "Apache"],
    ["/etc/apache2/sites-available/site.conf", "", "Apache"],
    ["/etc/nginx/nginx.conf", "", "Nginx"],
    ["/etc/nginx/sites-available/exemple", "", "Nginx"],
    ["C:\\projets\\src\\main.rs", "", "Rust"],
    ["/etc/systemd/system/x.service", "", "INI / systemd"],
    ["/srv/.env.local", "", "INI / systemd"],
    ["/srv/Dockerfile", "", "Dockerfile"],
    ["/usr/local/bin/outil", "#!/usr/bin/env python3", "Python"],
    ["/usr/local/bin/outil", "#!/bin/sh -e", "Bash"],
    ["/srv/projet/src/main.rt", "", "Rattle"],
    ["/srv/projet/proofs/Lib.antt", "", "AnTT"],
    ["/srv/CMakeLists.txt", "", "CMake"],
    ["/srv/Makefile", "", "Makefile"],
    ["/etc/crontab", "", "Cron"],
    ["/var/log/auth.log", "", "Journal (log)"],
    ["/tmp/inconnu", "", "Texte"],
    ["/tmp/CONSTRUCTOR", "#!/usr/bin/constructor", "Texte"],
  ])
    assert.equal(deviner(chemin, premiere).nom, attendu, chemin);
});

test("chaque langage se charge et aucune extension n'est en double", () => {
  const vues = new Set();
  for (const l of LANGAGES) {
    assert.ok(l.charge());
    for (const e of l.ext.split(" ")) {
      assert.ok(!vues.has(e), e);
      vues.add(e);
    }
  }
});

test("l'aperçu ne concerne que Markdown, HTML et SVG", () => {
  assert.deepEqual([genre("a.md", "Markdown"), genre("a.html", "HTML"), genre("a.svg", "XML"), genre("a.xml", "XML"), genre("a.php", "PHP")], ["md", "html", "svg", null, null]);
});

const HOSTILE = "a\n\t\"non fermé\n/* ouvert\n'\\\n{- [[ (( %% $$ «»\n\u001b[0m λ → é 😀 0x 1e\n#if @x :y =\n" + "(".repeat(50) + "\n--\n:10010000214601360121470136007EFE09D2190140\n";

const analyser = (l, texte) => {
  const c = l.charge();
  if (Array.isArray(c)) return null;
  return (c.language ?? c).parser.parse(texte);
};

test("aucun langage ne bloque sur un texte inattendu", () => {
  for (const l of LANGAGES) {
    const arbre = analyser(l, HOSTILE.repeat(3));
    if (arbre) assert.equal(arbre.length, HOSTILE.length * 3, l.nom);
  }
});

const jetons = (nom, texte) => {
  const vus = {};
  analyser(LANGAGES.find((l) => l.nom === nom), texte).iterate({ enter: (n) => void (vus[texte.slice(n.from, n.to)] ??= n.name) });
  return vus;
};

test("Rattle reconnaît contrats, preuves et attributs", () => {
  const v = jetons("Rattle", "#[total]\nfn max(x: u8) -> u8\n    ensures { result ≡ x → x ≤ 'a' }\n{ x } // fin\n");
  for (const mot of ["fn", "ensures"]) assert.equal(v[mot], "keyword");
  assert.equal(v["u8"], "typeName");
  assert.equal(v["#[total]"], "meta");
  assert.equal(v["// fin"], "comment");
  assert.equal(v["'a'"], "string");
});

test("AnTT reconnaît commentaires et mots entourés de symboles", () => {
  const v = jetons("AnTT", "-- note\nt = λ A a. let x : A = a in x\n{- bloc {- interne -} fin -}\n");
  assert.equal(v["-- note"], "comment");
  assert.equal(v["let"], "keyword");
  assert.equal(v["{- bloc {- interne -} fin -}"], "comment");
});

test("les associations de l'installateur suivent la liste des langages", async () => {
  assert.equal(await actuel(), generer(), "lancez node scripts/associations.mjs");
});
