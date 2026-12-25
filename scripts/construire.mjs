import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await build({
  entryPoints: { app: "web/app.js", style: "web/style.css" },
  bundle: true,
  minify: true,
  target: ["safari16", "chrome110"],
  loader: { ".woff2": "file", ".woff": "empty" },
  assetNames: "polices/[name]-[hash]",
  outdir: "dist",
});
await cp("web/index.html", "dist/index.html");
await cp("web/logo.png", "dist/logo.png");
