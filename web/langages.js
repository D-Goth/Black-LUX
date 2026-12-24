import { StreamLanguage } from "@codemirror/language";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sql, MariaSQL } from "@codemirror/lang-sql";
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
import { c, csharp } from "@codemirror/legacy-modes/mode/clike";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { diff } from "@codemirror/legacy-modes/mode/diff";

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
export const LANGAGES = [
  { nom: "Texte", ext: "txt log", teinte: "#a59c9a", charge: () => [] },
  { nom: "Apache", ext: "htaccess htpasswd", teinte: "#e0685f", charge: flux(apache) },
  { nom: "Bash", ext: "sh bash zsh ksh bashrc zshrc profile bash_aliases", teinte: "#c9b458", charge: flux(shell) },
  { nom: "C", ext: "c h", teinte: "#7f9fd0", charge: flux(c) },
  { nom: "C++", ext: "cpp cc cxx hpp hh ino", teinte: "#7f9fd0", charge: cpp },
  { nom: "C#", ext: "cs", teinte: "#8f7fd0", charge: flux(csharp) },
  { nom: "CSS", ext: "css", teinte: "#4fa3e0", charge: css },
  { nom: "Diff", ext: "diff patch", teinte: "#5bb974", charge: flux(diff) },
  { nom: "Dockerfile", ext: "dockerfile containerfile", teinte: "#4aa3df", charge: flux(dockerFile) },
  { nom: "Go", ext: "go", teinte: "#4fc0cf", charge: go },
  { nom: "HTML", ext: "html htm xhtml", teinte: "#e58a4e", charge: html },
  { nom: "INI / systemd", ext: "ini env cfg conf cnf properties service socket timer mount target desktop editorconfig gitconfig", teinte: "#93a0a8", charge: flux(properties) },
  { nom: "Java", ext: "java", teinte: "#d08a5a", charge: java },
  { nom: "JavaScript", ext: "js mjs cjs jsx", teinte: "#e3c34b", charge: () => javascript({ jsx: true }) },
  { nom: "JSON", ext: "json webmanifest", teinte: "#c9a86a", charge: json },
  { nom: "Lua", ext: "lua", teinte: "#6f8fe0", charge: flux(lua) },
  { nom: "Markdown", ext: "md markdown", teinte: "#8fb0c9", charge: () => markdown({ base: markdownLanguage }) },
  { nom: "Nginx", ext: "nginx", teinte: "#5bb974", charge: flux(nginx) },
  { nom: "Perl", ext: "pl pm", teinte: "#7f9fd0", charge: flux(perl) },
  { nom: "PHP", ext: "php phtml", teinte: "#9a8be0", charge: php },
  { nom: "Python", ext: "py pyw", teinte: "#5c9bd1", charge: python },
  { nom: "Ruby", ext: "rb gemfile rakefile", teinte: "#d8605f", charge: flux(ruby) },
  { nom: "Rust", ext: "rs", teinte: "#df7f4f", charge: rust },
  { nom: "SQL", ext: "sql", teinte: "#5aa7d8", charge: () => sql({ dialect: MariaSQL }) },
  { nom: "TOML", ext: "toml lock", teinte: "#b98a6a", charge: flux(toml) },
  { nom: "TypeScript", ext: "ts tsx mts", teinte: "#4d8fd6", charge: () => javascript({ typescript: true, jsx: true }) },
  { nom: "XML", ext: "xml svg xsl xsd rss plist", teinte: "#d98b5f", charge: xml },
  { nom: "YAML", ext: "yml yaml", teinte: "#d86a8f", charge: yaml },
];

const INTERPRETES = { sh: "Bash", bash: "Bash", zsh: "Bash", dash: "Bash", python: "Python", python3: "Python", perl: "Perl", ruby: "Ruby", lua: "Lua", node: "JavaScript", php: "PHP" };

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
  if (nom === "cmakelists.txt") return LANGAGES[0];
  const ext = nom.split(".").pop();
  const trouve = LANGAGES.find((l) => l.ext.split(" ").includes(ext));
  if (trouve) return trouve;
  const interprete = premiere.match(/^#!\s*(?:\S*\/env\s+(?:-S\s+)?)?(?:\S*\/)?([a-z]+3?)/)?.[1];
  return parNom(INTERPRETES[interprete]);
}
