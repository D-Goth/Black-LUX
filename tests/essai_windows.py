import ctypes
import glob
import json
import os
import pathlib
import subprocess
import sys
import time
import winreg
from ctypes import wintypes

import pyautogui

u32 = ctypes.windll.user32
LOCAL = pathlib.Path(os.environ["LOCALAPPDATA"])
EXE = LOCAL / "Black LUX" / "black-lux.exe"
SESSION = LOCAL / "fr.black-lab.lux" / "session.json"
WM_CLOSE = 0x10


def attendre(condition, message, duree=40):
    fin = time.time() + duree
    while time.time() < fin:
        if valeur := condition():
            return valeur
        time.sleep(0.3)
    sys.exit(f"ECHEC : {message}")


def fenetre():
    trouvees = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def voir(h, _):
        if u32.IsWindowVisible(h) and titre(h).endswith("Black L.U.X."):
            trouvees.append(h)
        return True

    u32.EnumWindows(voir, 0)
    return trouvees[0] if trouvees else None


def titre(h):
    t = ctypes.create_unicode_buffer(300)
    u32.GetWindowTextW(h, t, 300)
    return t.value


def cadre(h):
    r = wintypes.RECT()
    u32.GetWindowRect(h, ctypes.byref(r))
    return r.left, r.top, r.right - r.left, r.bottom - r.top


def lancer(*arguments):
    p = subprocess.Popen([str(EXE), *map(str, arguments)])
    h = attendre(fenetre, "la fenêtre ne s'ouvre pas")
    attendre(lambda: " · " in titre(h), "aucun fichier affiché")
    time.sleep(2)
    u32.SetForegroundWindow(h)
    x, y, l, t = cadre(h)
    pyautogui.click(x + l // 2, y + t // 2)
    time.sleep(0.5)
    return p, h


def fermer(p, h):
    u32.PostMessageW(h, WM_CLOSE, 0, 0)
    try:
        p.wait(20)
    except subprocess.TimeoutExpired:
        sys.exit("ECHEC : l'application ne se ferme pas")


def valeur(chemin, nom=""):
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, chemin) as c:
            return winreg.QueryValueEx(c, nom)[0]
    except FileNotFoundError:
        return None


def verifier(condition, message):
    print(("ok     " if condition else "ECHEC  ") + message, flush=True)
    if not condition:
        sys.exit(1)


setup = glob.glob("src-tauri/target/release/bundle/nsis/*-setup.exe")[0]
subprocess.run([setup, "/S"], check=True, timeout=180)
attendre(EXE.exists, "application non installée")
time.sleep(2)

PROGID = "BlackLUX.Fichier"
CLE = r"Software\Black-Lab\Black LUX\Capabilities"
verifier(str(EXE).lower() in (valeur(rf"Software\Classes\{PROGID}\shell\open\command") or "").lower(), "commande d'ouverture inscrite")
verifier(valeur(r"Software\RegisteredApplications", "Black LUX") == CLE, "application déclarée à Windows")
for ext in (".txt", ".htaccess", ".rs", ".luxtheme"):
    verifier(valeur(rf"Software\Classes\{ext}\OpenWithProgids", PROGID) == "", f"{ext} dans « Ouvrir avec »")
    verifier(valeur(rf"{CLE}\FileAssociations", ext) == PROGID, f"{ext} dans les applications par défaut")
verifier(valeur(rf"Software\Classes\.bat\OpenWithProgids", PROGID) is None, ".bat laissé tranquille")

dossier = pathlib.Path(os.environ["TEMP"]) / "essai lux é"
dossier.mkdir(exist_ok=True)
(dossier / "a.conf").write_text("un\n")
(dossier / "b.txt").write_text("deux\n")

p, h = lancer(dossier)
for texte in ("premier", "second"):
    pyautogui.hotkey("ctrl", "n")
    time.sleep(1)
    pyautogui.write(texte, interval=0.05)
    time.sleep(1)
pyautogui.hotkey("ctrl", "tab")
time.sleep(1.5)
u32.MoveWindow(h, 60, 40, 900, 640, True)
time.sleep(1)
avant = cadre(h)
fermer(p, h)
brouillons = sorted(o["brouillon"] for o in json.loads(SESSION.read_text("utf-8"))["onglets"] if o["brouillon"])
verifier([b.replace("q", "a") for b in brouillons] == ["premier", "second"], f"brouillons gardés à la fermeture {brouillons}")

p, h = lancer()
verifier(cadre(h) == avant, f"fenêtre retrouvée {avant} {cadre(h)}")
vus = set()
for _ in range(5):
    vus.add(titre(h).split(" · ")[0])
    pyautogui.hotkey("ctrl", "tab")
    time.sleep(0.8)
verifier({"a.conf", "b.txt", "untitled-1.txt", "untitled-2.txt"} <= vus, f"onglets retrouvés, en anglais sur un Windows anglais {sorted(vus)}")
(dossier / "ajoute.md").write_text("# neuf\n")
time.sleep(6)
for _ in range(6):
    vus.add(titre(h).split(" · ")[0])
    pyautogui.hotkey("ctrl", "tab")
    time.sleep(0.8)
verifier("ajoute.md" in vus, "un fichier ajouté au dossier apparaît sans relancer")
subprocess.run([str(EXE), str(dossier / "b.txt")], timeout=20)
time.sleep(2)
verifier(titre(h).startswith("b.txt"), "un second lancement ouvre le fichier dans la même fenêtre")
fermer(p, h)

subprocess.run([str(EXE.parent / "uninstall.exe"), "/S"], check=True, timeout=120)
attendre(lambda: valeur(rf"Software\Classes\{PROGID}\shell\open\command") is None, "registre non nettoyé")
verifier(valeur(r"Software\Classes\.txt\OpenWithProgids", PROGID) is None, "registre nettoyé à la désinstallation")
verifier(SESSION.exists(), "session conservée après désinstallation")
