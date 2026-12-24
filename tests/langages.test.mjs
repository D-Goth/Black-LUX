import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGAGES, deviner } from "../web/langages.js";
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
