import { readFile, writeFile } from "node:fs/promises";
import { LANGAGES } from "../web/langages.js";

const CIBLE = new URL("../src-tauri/associations.nsh", import.meta.url);
const EXCLUES = new Set(["bat", "cmd", "desktop", "hta", "inf", "reg", "url", "vbs", "s"]);

// [ASC-01]
export function generer() {
  const ext = [...new Set([...LANGAGES.flatMap((l) => l.ext.split(" ")), "luxtheme", "gitignore", "csv", "srt"])].filter((e) => /^[a-z0-9_]+$/.test(e) && !EXCLUES.has(e)).sort();
  const liste = (macro) => ext.map((e) => `  !insertmacro ${macro} "${e}"`).join("\n");
  return `!define LUX_TYPE "BlackLUX.Fichier"
!define LUX_APPLI "Software\\Classes\\Applications\\black-lux.exe"
!define LUX_CLE "Software\\Black-Lab\\Black LUX"

!macro LUX_AJOUTER EXTENSION
  WriteRegStr SHCTX "Software\\Classes\\.\${EXTENSION}\\OpenWithProgids" "\${LUX_TYPE}" ""
  WriteRegStr SHCTX "\${LUX_CLE}\\Capabilities\\FileAssociations" ".\${EXTENSION}" "\${LUX_TYPE}"
  WriteRegStr SHCTX "\${LUX_APPLI}\\SupportedTypes" ".\${EXTENSION}" ""
!macroend

!macro LUX_RETIRER EXTENSION
  DeleteRegValue SHCTX "Software\\Classes\\.\${EXTENSION}\\OpenWithProgids" "\${LUX_TYPE}"
!macroend

!macro LUX_PREVENIR
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\\Classes\\\${LUX_TYPE}" "" "Document texte"
  WriteRegStr SHCTX "Software\\Classes\\\${LUX_TYPE}\\DefaultIcon" "" "$INSTDIR\\black-lux.exe,0"
  WriteRegStr SHCTX "Software\\Classes\\\${LUX_TYPE}\\shell\\open\\command" "" '"$INSTDIR\\black-lux.exe" "%1"'
  WriteRegStr SHCTX "\${LUX_APPLI}" "FriendlyAppName" "Black L.U.X."
  WriteRegStr SHCTX "\${LUX_APPLI}\\shell\\open\\command" "" '"$INSTDIR\\black-lux.exe" "%1"'
  WriteRegStr SHCTX "\${LUX_CLE}\\Capabilities" "ApplicationName" "Black L.U.X."
  WriteRegStr SHCTX "\${LUX_CLE}\\Capabilities" "ApplicationDescription" "Lightweight Universal teXt editor"
  WriteRegStr SHCTX "\${LUX_CLE}\\Capabilities" "ApplicationIcon" "$INSTDIR\\black-lux.exe,0"
  WriteRegStr SHCTX "Software\\RegisteredApplications" "Black LUX" "\${LUX_CLE}\\Capabilities"
${liste("LUX_AJOUTER")}
  !insertmacro LUX_PREVENIR
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
${liste("LUX_RETIRER")}
  DeleteRegKey SHCTX "Software\\Classes\\\${LUX_TYPE}"
  DeleteRegKey SHCTX "\${LUX_APPLI}"
  DeleteRegKey SHCTX "\${LUX_CLE}"
  DeleteRegValue SHCTX "Software\\RegisteredApplications" "Black LUX"
  !insertmacro LUX_PREVENIR
!macroend
`;
}

export const actuel = async () => (await readFile(CIBLE, "utf8").catch(() => "")).replaceAll("\r\n", "\n");
if (process.argv[1]?.endsWith("associations.mjs")) await writeFile(CIBLE, generer());
