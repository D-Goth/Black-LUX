import { test } from "node:test";
import assert from "node:assert/strict";
import { fautes } from "../web/aide.js";
import { LANGAGES } from "../web/langages.js";

const lignes = (nom, code) => {
  const c = LANGAGES.find((l) => l.nom === nom).charge();
  return fautes((c.language ?? c).parser.parse(code), code, nom).map((f) => code.slice(0, f.from).split("\n").length);
};

test("signale la ligne d'une erreur de syntaxe", () => {
  assert.deepEqual(lignes("JavaScript", "let a = 1;\nlet x = (1 + 2;\nfoo();"), [2]);
  assert.deepEqual(lignes("JSON", '{\n"a": 1,\n}'), [3]);
  assert.deepEqual(lignes("PHP", "<?php\nif ($a { echo 1; }"), [2]);
  assert.deepEqual(lignes("CSS", "a{color:red"), [1]);
  assert.equal(lignes("Python", "def f(:\n    x = 1\n")[0], 1);
});

test("se tait quand la tournure est valide ou le langage peu fiable", () => {
  assert.deepEqual(lignes("JavaScript", "const j = 1;\n[a[i], a[j]] = [a[j], a[i]];"), []);
  assert.deepEqual(lignes("Python", "def f():\n    yield\n"), []);
  assert.deepEqual(lignes("PHP", "<p><?php foreach ($a as &$b) { A::default(); } ?></p>"), []);
  assert.deepEqual(lignes("HTML", "<!doctype html><p>un<p>deux<ul><li>a<li>b</ul><br>"), []);
  assert.deepEqual(lignes("C++", "NS_BEGIN(x) {{"), []);
  assert.deepEqual(lignes("JSON5", "{a: 1, b: 2,}"), []);
});
