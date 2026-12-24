import { StreamLanguage } from "@codemirror/language";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { MSSQL, MariaSQL, sql } from "@codemirror/lang-sql";
import { php } from "@codemirror/lang-php";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { go } from "@codemirror/lang-go";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { c, csharp, dart, kotlin, objectiveC, scala } from "@codemirror/legacy-modes/mode/clike";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { asn1 } from "@codemirror/legacy-modes/mode/asn1";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { cmake } from "@codemirror/legacy-modes/mode/cmake";
import { cobol } from "@codemirror/legacy-modes/mode/cobol";
import { coffeeScript } from "@codemirror/legacy-modes/mode/coffeescript";
import { commonLisp } from "@codemirror/legacy-modes/mode/commonlisp";
import { crystal } from "@codemirror/legacy-modes/mode/crystal";
import { less, sCSS } from "@codemirror/legacy-modes/mode/css";
import { d } from "@codemirror/legacy-modes/mode/d";
import { elm } from "@codemirror/legacy-modes/mode/elm";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { forth } from "@codemirror/legacy-modes/mode/forth";
import { fortran } from "@codemirror/legacy-modes/mode/fortran";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { haxe } from "@codemirror/legacy-modes/mode/haxe";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { fSharp, oCaml } from "@codemirror/legacy-modes/mode/mllike";
import { nsis } from "@codemirror/legacy-modes/mode/nsis";
import { octave } from "@codemirror/legacy-modes/mode/octave";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { puppet } from "@codemirror/legacy-modes/mode/puppet";
import { r } from "@codemirror/legacy-modes/mode/r";
import { sas } from "@codemirror/legacy-modes/mode/sas";
import { sass } from "@codemirror/legacy-modes/mode/sass";
import { scheme } from "@codemirror/legacy-modes/mode/scheme";
import { smalltalk } from "@codemirror/legacy-modes/mode/smalltalk";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { tcl } from "@codemirror/legacy-modes/mode/tcl";
import { vb } from "@codemirror/legacy-modes/mode/vb";
import { verilog } from "@codemirror/legacy-modes/mode/verilog";
import { vhdl } from "@codemirror/legacy-modes/mode/vhdl";
import { wast } from "@codemirror/legacy-modes/mode/wast";
import * as def from "./definitions.js";

// [LNG-01]
const apache = {
  name: "apache",
  languageData: { commentTokens: { line: "#" } },
  token(flux) {
    if (flux.sol() && flux.match(/^\s*#.*/)) return "comment";
    if (flux.eatSpace()) return null;
    if (flux.match(/^<\/?[A-Za-z]+/) || flux.match(/^>/)) return "tagName";
    if (flux.match(/^"(?:[^"\\]|\\.)*"?/)) return "string";
    if (flux.match(/^%\{[^}]*\}/)) return "propertyName";
    if (flux.match(/^\[[A-Z][A-Za-z0-9=,]*\]/)) return "atom";
    if (flux.match(/^\d+\b/)) return "number";
    const mot = flux.match(/^[A-Za-z_][\w-]*/);
    if (mot) {
      if (/^(On|Off|all|always|denied|granted|set|unset|None|All)$/.test(mot[0])) return "atom";
      return /^\s*$/.test(flux.string.slice(0, flux.start)) ? "keyword" : null;
    }
    flux.next();
    return null;
  },
};

const flux = (mode) => () => StreamLanguage.define(mode);

// [LNG-02]
const js = () => javascript({ jsx: true });
const ts = () => javascript({ typescript: true, jsx: true });
const md = () => markdown({ base: markdownLanguage });
const maria = () => sql({ dialect: MariaSQL });
const mssql = () => sql({ dialect: MSSQL });

export const LANGAGES = [
  { nom: "Texte", ext: "txt nfo", teinte: "#a59c9a", charge: () => [] },
  { nom: "ActionScript", ext: "as", teinte: "#d8605f", charge: ts },
  { nom: "Ada", ext: "ada ads adb", teinte: "#5bb974", charge: def.ada },
  { nom: "AnTT", ext: "antt", teinte: "#c98a70", charge: def.antt },
  { nom: "Apache", ext: "htaccess htpasswd", teinte: "#e0685f", charge: flux(apache) },
  { nom: "ASN.1", ext: "asn asn1 mib", teinte: "#8f7fd0", charge: flux(asn1({})) },
  { nom: "ASP", ext: "asp aspx asa", teinte: "#d86a8f", charge: html },
  { nom: "Assembleur", ext: "asm s nasm masm", teinte: "#4fc0cf", charge: def.assembleur },
  { nom: "Astro", ext: "astro", teinte: "#8f7fd0", charge: html },
  { nom: "AutoIt", ext: "au3", teinte: "#d86a8f", charge: def.autoit },
  { nom: "AviSynth", ext: "avs avsi", teinte: "#5bb974", charge: def.avisynth },
  { nom: "BaanC", ext: "bc cln", teinte: "#b98a6a", charge: def.baanc },
  { nom: "Bash", ext: "sh bash zsh ksh fish bashrc zshrc profile bash_aliases bash_profile", teinte: "#c9b458", charge: flux(shell) },
  { nom: "Batch", ext: "bat cmd nt", teinte: "#5bb974", charge: def.lot },
  { nom: "Bicep", ext: "bicep", teinte: "#4fc0cf", charge: def.bicep },
  { nom: "BlitzBasic", ext: "bb", teinte: "#6f8fe0", charge: def.blitz },
  { nom: "C", ext: "c h", teinte: "#b98a6a", charge: flux(c) },
  { nom: "C++", ext: "cpp cc cxx hpp hh hxx ino", teinte: "#4fc0cf", charge: cpp },
  { nom: "C#", ext: "cs csx", teinte: "#5bb974", charge: flux(csharp) },
  { nom: "Carbon", ext: "carbon", teinte: "#b98a6a", charge: def.carbon },
  { nom: "Clojure", ext: "clj cljs cljc edn", teinte: "#d08a5a", charge: flux(clojure) },
  { nom: "CMake", ext: "cmake", teinte: "#6f8fe0", charge: flux(cmake) },
  { nom: "COBOL", ext: "cbl cob cpy cobol", teinte: "#b98a6a", charge: flux(cobol) },
  { nom: "CoffeeScript", ext: "coffee litcoffee", teinte: "#4fc0cf", charge: flux(coffeeScript) },
  { nom: "Cron", ext: "crontab", teinte: "#5bb974", charge: def.cron },
  { nom: "Crystal", ext: "cr", teinte: "#d86a8f", charge: flux(crystal) },
  { nom: "Csound", ext: "orc sco csd", teinte: "#7f9fd0", charge: def.csound },
  { nom: "CSS", ext: "css", teinte: "#4fa3e0", charge: css },
  { nom: "D", ext: "d", teinte: "#d86a8f", charge: flux(d) },
  { nom: "Dart", ext: "dart", teinte: "#d8605f", charge: flux(dart) },
  { nom: "Diff", ext: "diff patch", teinte: "#b98a6a", charge: flux(diff) },
  { nom: "Dockerfile", ext: "dockerfile containerfile", teinte: "#c9b458", charge: flux(dockerFile) },
  { nom: "Elixir", ext: "ex exs", teinte: "#8f7fd0", charge: def.elixir },
  { nom: "Elm", ext: "elm", teinte: "#c9b458", charge: flux(elm) },
  { nom: "Erlang", ext: "erl hrl", teinte: "#8f7fd0", charge: flux(erlang) },
  { nom: "ESCRIPT", ext: "src em", teinte: "#d86a8f", charge: def.escript },
  { nom: "F#", ext: "fs fsx fsi", teinte: "#d8605f", charge: flux(fSharp) },
  { nom: "Forth", ext: "forth fth 4th", teinte: "#d8605f", charge: flux(forth) },
  { nom: "Fortran", ext: "f for f90 f95 f03 f08 f2k f77", teinte: "#5bb974", charge: flux(fortran) },
  { nom: "FreeBASIC", ext: "bas bi", teinte: "#7f9fd0", charge: def.freebasic },
  { nom: "GDScript", ext: "gd", teinte: "#d86a8f", charge: def.gdscript },
  { nom: "Gleam", ext: "gleam", teinte: "#c9b458", charge: def.gleam },
  { nom: "Go", ext: "go", teinte: "#5bb974", charge: go },
  { nom: "GraphQL", ext: "graphql gql", teinte: "#d8605f", charge: def.graphql },
  { nom: "Groovy", ext: "groovy gradle jenkinsfile", teinte: "#c9b458", charge: flux(groovy) },
  { nom: "Gui4Cli", ext: "gc gui", teinte: "#d8605f", charge: def.gui4cli },
  { nom: "Haskell", ext: "hs lhs las", teinte: "#d86a8f", charge: flux(haskell) },
  { nom: "Haxe", ext: "hx", teinte: "#7f9fd0", charge: flux(haxe) },
  { nom: "Hollywood", ext: "hws", teinte: "#8f7fd0", charge: def.hollywood },
  { nom: "HTML", ext: "html htm xhtml shtml hta", teinte: "#e58a4e", charge: html },
  { nom: "INI / systemd", ext: "ini env cfg conf cnf inf url wer service socket timer mount target desktop editorconfig gitconfig", teinte: "#93a0a8", charge: flux(properties) },
  { nom: "Inno Setup", ext: "iss", teinte: "#d8605f", charge: def.inno },
  { nom: "Intel HEX", ext: "hex ihex", teinte: "#6f8fe0", charge: def.intelHex },
  { nom: "Java", ext: "java", teinte: "#c9b458", charge: java },
  { nom: "JavaScript", ext: "js mjs cjs jsx", teinte: "#e3c34b", charge: js },
  { nom: "Journal (log)", ext: "log", teinte: "#c9b458", charge: def.journal },
  { nom: "JSON", ext: "json webmanifest geojson luxtheme", teinte: "#c9a86a", charge: json },
  { nom: "JSON5", ext: "json5 jsonc", teinte: "#b98a6a", charge: js },
  { nom: "JSP", ext: "jsp", teinte: "#b98a6a", charge: html },
  { nom: "Julia", ext: "jl", teinte: "#8f7fd0", charge: flux(julia) },
  { nom: "Just", ext: "justfile just", teinte: "#5bb974", charge: def.just },
  { nom: "KiXtart", ext: "kix", teinte: "#8f7fd0", charge: def.kixtart },
  { nom: "Kotlin", ext: "kt kts", teinte: "#d8605f", charge: flux(kotlin) },
  { nom: "LaTeX / TeX", ext: "tex sty latex ltx bib", teinte: "#7f9fd0", charge: flux(stex) },
  { nom: "Lean", ext: "lean", teinte: "#d08a5a", charge: def.lean },
  { nom: "Less", ext: "less", teinte: "#b98a6a", charge: flux(less) },
  { nom: "Lisp", ext: "lsp lisp el cl", teinte: "#d86a8f", charge: flux(commonLisp) },
  { nom: "Liste d'erreurs", ext: "err", teinte: "#7f9fd0", charge: def.erreurs },
  { nom: "Lua", ext: "lua", teinte: "#7f9fd0", charge: flux(lua) },
  { nom: "Makefile", ext: "mak mk makefile gnumakefile", teinte: "#d86a8f", charge: def.makefile },
  { nom: "Markdown", ext: "md markdown mdx", teinte: "#8fb0c9", charge: md },
  { nom: "MATLAB", ext: "m", teinte: "#4fc0cf", charge: flux(octave) },
  { nom: "MMIXAL", ext: "mms", teinte: "#c9b458", charge: def.mmixal },
  { nom: "Mojo", ext: "mojo", teinte: "#d8605f", charge: def.mojo },
  { nom: "MSSQL", ext: "tsql", teinte: "#7f9fd0", charge: mssql },
  { nom: "Nginx", ext: "nginx", teinte: "#5bb974", charge: flux(nginx) },
  { nom: "Nim", ext: "nim nims", teinte: "#5bb974", charge: def.nim },
  { nom: "Nix", ext: "nix", teinte: "#4fc0cf", charge: def.nix },
  { nom: "nnCron", ext: "tab spf", teinte: "#5bb974", charge: def.cron },
  { nom: "NSIS", ext: "nsi nsh", teinte: "#b98a6a", charge: flux(nsis) },
  { nom: "Nuanceurs (GLSL, HLSL, WGSL)", ext: "glsl vert frag geom comp hlsl fx wgsl", teinte: "#4fc0cf", charge: def.nuanceur },
  { nom: "Nushell", ext: "nu", teinte: "#8f7fd0", charge: def.nushell },
  { nom: "Objective-C", ext: "mm", teinte: "#d8605f", charge: flux(objectiveC) },
  { nom: "OCaml", ext: "ml mli sml thy", teinte: "#7f9fd0", charge: flux(oCaml) },
  { nom: "Odin", ext: "odin", teinte: "#d08a5a", charge: def.odin },
  { nom: "OScript", ext: "osx", teinte: "#d86a8f", charge: def.oscript },
  { nom: "Pascal", ext: "pas p lpr dpr", teinte: "#c9b458", charge: flux(pascal) },
  { nom: "Perl", ext: "pl pm plx", teinte: "#4fc0cf", charge: flux(perl) },
  { nom: "PHP", ext: "php phtml php3 php4 php5 phps phpt", teinte: "#9a8be0", charge: php },
  { nom: "PostScript", ext: "ps eps", teinte: "#8f7fd0", charge: def.postscript },
  { nom: "PowerShell", ext: "ps1 psm1 psd1", teinte: "#6f8fe0", charge: flux(powerShell) },
  { nom: "Prisma", ext: "prisma", teinte: "#7f9fd0", charge: def.prisma },
  { nom: "Prolog", ext: "prolog plt", teinte: "#b98a6a", charge: def.prologIso },
  { nom: "Properties", ext: "properties", teinte: "#6f8fe0", charge: flux(properties) },
  { nom: "Protobuf", ext: "proto", teinte: "#6f8fe0", charge: flux(protobuf) },
  { nom: "Puppet", ext: "pp", teinte: "#d86a8f", charge: flux(puppet) },
  { nom: "PureBasic", ext: "pb pbi", teinte: "#d08a5a", charge: def.purebasic },
  { nom: "Python", ext: "py pyw pyi", teinte: "#5c9bd1", charge: python },
  { nom: "R", ext: "r", teinte: "#5bb974", charge: flux(r) },
  { nom: "Raku", ext: "raku rakumod rakutest p6 pm6", teinte: "#4fc0cf", charge: def.raku },
  { nom: "Rattle", ext: "rt", teinte: "#d97757", charge: def.rattle },
  { nom: "REBOL", ext: "r2 r3 reb", teinte: "#5bb974", charge: def.rebol },
  { nom: "Registre Windows", ext: "reg", teinte: "#c9b458", charge: def.registre },
  { nom: "Ressources (RC)", ext: "rc rc2", teinte: "#5bb974", charge: def.ressources },
  { nom: "Ruby", ext: "rb rbw gemfile rakefile", teinte: "#d86a8f", charge: flux(ruby) },
  { nom: "Rust", ext: "rs", teinte: "#df7f4f", charge: rust },
  { nom: "S-Record", ext: "mot srec s19 s28 s37", teinte: "#d8605f", charge: def.sRecord },
  { nom: "SAS", ext: "sas", teinte: "#8f7fd0", charge: flux(sas) },
  { nom: "Sass", ext: "sass", teinte: "#7f9fd0", charge: flux(sass) },
  { nom: "Scala", ext: "scala sc sbt", teinte: "#d08a5a", charge: flux(scala) },
  { nom: "Scheme", ext: "scm smd ss rkt", teinte: "#b98a6a", charge: flux(scheme) },
  { nom: "SCSS", ext: "scss", teinte: "#c9b458", charge: flux(sCSS) },
  { nom: "Séquences ANSI", ext: "ans", teinte: "#4fc0cf", charge: def.ansi },
  { nom: "Smalltalk", ext: "st", teinte: "#4fc0cf", charge: flux(smalltalk) },
  { nom: "Solidity", ext: "sol", teinte: "#6f8fe0", charge: def.solidity },
  { nom: "SPICE", ext: "cir ckt spice scp", teinte: "#5bb974", charge: def.spice },
  { nom: "SQL", ext: "sql", teinte: "#5aa7d8", charge: maria },
  { nom: "Structured Text", ext: "iecst scl stl", teinte: "#7f9fd0", charge: def.structure },
  { nom: "Svelte", ext: "svelte", teinte: "#b98a6a", charge: html },
  { nom: "Swift", ext: "swift", teinte: "#d8605f", charge: flux(swift) },
  { nom: "Tcl", ext: "tcl tk", teinte: "#8f7fd0", charge: flux(tcl) },
  { nom: "Tektronix HEX", ext: "tek", teinte: "#6f8fe0", charge: def.tektronix },
  { nom: "Terraform / HCL", ext: "tf tfvars hcl", teinte: "#5bb974", charge: def.hcl },
  { nom: "TOML", ext: "toml lock", teinte: "#b98a6a", charge: flux(toml) },
  { nom: "txt2tags", ext: "t2t", teinte: "#4fc0cf", charge: def.txt2tags },
  { nom: "TypeScript", ext: "ts tsx mts cts", teinte: "#b98a6a", charge: ts },
  { nom: "Typst", ext: "typ", teinte: "#d86a8f", charge: def.typst },
  { nom: "V", ext: "vv vsh", teinte: "#c9b458", charge: def.vlang },
  { nom: "Vala", ext: "vala vapi", teinte: "#d86a8f", charge: def.vala },
  { nom: "Verilog", ext: "v sv vh svh", teinte: "#d86a8f", charge: flux(verilog) },
  { nom: "VHDL", ext: "vhd vhdl", teinte: "#5bb974", charge: flux(vhdl) },
  { nom: "Visual Basic", ext: "vb vba vbs frm cls", teinte: "#5bb974", charge: flux(vb) },
  { nom: "Visual Prolog", ext: "pro pack ph", teinte: "#b98a6a", charge: def.prolog },
  { nom: "Vue", ext: "vue", teinte: "#d08a5a", charge: html },
  { nom: "WebAssembly", ext: "wat wast", teinte: "#d86a8f", charge: flux(wast) },
  { nom: "XML", ext: "xml svg xsl xslt xsd rss plist xaml kml vcxproj csproj", teinte: "#d98b5f", charge: xml },
  { nom: "YAML", ext: "yml yaml", teinte: "#d86a8f", charge: yaml },
  { nom: "Zig", ext: "zig zon", teinte: "#d86a8f", charge: def.zig },
];

const INTERPRETES = { sh: "Bash", bash: "Bash", zsh: "Bash", dash: "Bash", python: "Python", python3: "Python", perl: "Perl", ruby: "Ruby", lua: "Lua", fish: "Bash", pwsh: "PowerShell", node: "JavaScript", php: "PHP", nu: "Nushell", raku: "Raku", tclsh: "Tcl", make: "Makefile", elixir: "Elixir", just: "Just" };

export const parNom = (nom) => LANGAGES.find((l) => l.nom === nom) ?? LANGAGES[0];

// [LNG-03]
export function deviner(chemin, premiere = "") {
  const morceaux = chemin.replaceAll("\\", "/").toLowerCase().split("/");
  const nom = morceaux.pop();
  if (/^(httpd|apache2|ports)\.conf$/.test(nom)) return parNom("Apache");
  if (nom.endsWith(".conf") || !nom.includes(".")) {
    if (morceaux.includes("nginx")) return parNom("Nginx");
    if (morceaux.some((m) => m === "apache2" || m === "httpd")) return parNom("Apache");
  }
  if (/^\.env(\.|$)/.test(nom)) return parNom("INI / systemd");
  if (nom === "nginx.conf") return parNom("Nginx");
  if (nom === "cmakelists.txt") return parNom("CMake");
  if (morceaux.some((m) => /^cron\.d$/.test(m))) return parNom("Cron");
  const ext = nom.split(".").pop();
  const trouve = LANGAGES.find((l) => l.ext.split(" ").includes(ext));
  if (trouve) return trouve;
  const interprete = premiere.match(/^#!\s*(?:\S*\/env\s+(?:-S\s+)?)?(?:\S*\/)?([a-z]+3?)/)?.[1];
  return parNom(INTERPRETES[interprete]);
}
