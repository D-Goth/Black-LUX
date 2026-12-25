import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, liees } from "../web/analyse.js";
import { LANGAGES } from "../web/langages.js";

const parseur = (nom) => {
  const c = LANGAGES.find((l) => l.nom === nom).charge();
  return (c.language ?? c).parser;
};
const analyse = (langage, code) => analyser(parseur(langage).parse(code), (n) => code.slice(n.from, n.to));
const bilan = (langage, code) => Object.fromEntries(analyse(langage, code).map((f) => [f.nom, f.usages.map((u) => u.dans?.nom ?? "")]));

const cas = {
  JavaScript: ["class A { m(){ this.n(); A.s(); f(); autre.n(); } static s(){} n = () => 1; }\nfunction f(){}\nconst g = () => f();\nconst o = { h(){ this.k(); }, k: function(){} };\no.h(); clic(g); if (x) g();", { m: [], s: ["m"], n: ["m"], f: ["m", "g"], g: ["", ""], h: [""], k: ["h"] }],
  PHP: ["<?php function f(){} class A { public function m(){ $this->n(); self::s(); A::s(); f(); $b->n(); } static function s(){} private function n(){} }", { f: ["m"], m: [], s: ["m", "m"], n: ["m"] }],
  Python: ["def f(): pass\nclass A:\n  def m(self):\n    self.n(); f(); A.n(); x(f); b.n()\n  def n(self): pass\n", { f: ["m", "m"], m: [], n: ["m", "m"] }],
  Rust: ["fn f(){} impl A { fn m(&self){ self.n(); Self::s(); A::s(); f(); println!(\"{}\", f()); b.n(); } fn n(&self){} fn s(){} }", { f: ["m", "m"], m: [], n: ["m"], s: ["m", "m"] }],
  Java: ["class A { void m(){ n(); this.n(); A.s(); b.n(); } void n(){} static void s(){} }", { m: [], n: ["m", "m"], s: ["m"] }],
  "C++": ["int f(int a){ return 1; }\nvoid A::m(){ f(2); this->n(); n(); A::n(); b.n(); }\nvoid A::n(){}", { f: ["m"], m: [], n: ["m", "m", "m"] }],
  Go: ["package p\nfunc f() {}\nfunc (a *A) m() { a.n(); f(); g(f); b.n() }\nfunc (a *A) n() {}", { f: ["m", "m"], m: [], n: ["m"] }],
};
for (const [langage, [code, attendu]] of Object.entries(cas)) test(`relie les fonctions en ${langage}`, () => assert.deepEqual(bilan(langage, code), attendu));

test("ne devine pas quand le nom est ambigu", () => {
  assert.deepEqual(bilan("JavaScript", "function a(){}\nfunction b(a){ c(a); }"), { a: [], b: [] });
  assert.deepEqual(analyse("JavaScript", "function a(){}\nfunction a(){}\na();").map((f) => f.usages.length), [0, 0]);
  assert.deepEqual(bilan("JavaScript", "class A { m(){} } class B { x(){ this.m(); } }"), { m: [], x: [] });
});

test("suit l'impact en chaîne sans boucler", () => {
  const [a] = analyse("JavaScript", "function a(){ c(); }\nfunction b(){ a(); }\nfunction c(){ b(); }\nfunction d(){}");
  assert.deepEqual([...liees(a, false)].map(([f, r]) => [f.nom, r]), [["a", 0], ["b", 1]]);
  assert.deepEqual([...liees(a, true)].map(([f, r]) => [f.nom, r]), [["a", 0], ["b", 1], ["c", 2]]);
});
