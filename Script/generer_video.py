#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generer_video.py — Génère web/video_risque_inondation_60s.mp4 à partir de
web/presentationen_60s.html sous Windows (CPU uniquement, mémoire maîtrisée).

Étapes :
  1. Démarre un serveur HTTP local éphémère sur web/ et ouvre ?render=1 en 1280x720
     via Playwright (Chromium headless, sans GPU).
  2. Appelle window.setT(t) pour 1800 images (30 i/s, t = 0 à 60 s) -> PNG.
  3. Lit window.CAP et génère un MP3 fr-FR par sous-titre avec edge-tts.
     Vérifie avec ffprobe que chaque audio tient dans sa fenêtre [début, fin] ;
     signale tout dépassement sans jamais tronquer l'audio.
  4. Assemble les images + pistes audio (adelay + amix) via ffmpeg en H.264,
     yuv420p, 30 i/s, 1280x720, durée exacte 60 s.
  5. Vérifie la durée finale et la présence de la piste audio avec ffprobe.
"""

import argparse
import asyncio
import functools
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
import edge_tts

FPS = 30
DUREE_TOTALE = 60.0
NB_IMAGES = int(FPS * DUREE_TOTALE)  # 1800 images
LARGEUR = 1280
HAUTEUR = 720
VOIX_DEFAUT = "fr-FR-HenriNeural"


def verifier_outils():
    """Vérifie la présence de ffmpeg et ffprobe dans le PATH."""
    for outil in ("ffmpeg", "ffprobe"):
        if shutil.which(outil) is None:
            sys.exit(f"Erreur : '{outil}' est introuvable dans le PATH.")


def duree_media(chemin: Path) -> float:
    """Retourne la durée en secondes d'un fichier média via ffprobe."""
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(chemin)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(res.stdout.strip())


def demarrer_serveur(dossier_web: Path):
    """Démarre un serveur HTTP local silencieux sur un port libre."""
    class Silencieux(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

    handler = functools.partial(Silencieux, directory=str(dossier_web))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def capturer_images(url: str, dossier_frames: Path) -> list:
    """Capture les 1800 images PNG via Playwright et retourne le tableau CAP."""
    dossier_frames.mkdir(parents=True, exist_ok=True)
    print(f"[1/4] Capture de {NB_IMAGES} images (1280x720 @ {FPS} i/s)...")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--disable-gpu", "--disable-gpu-compositing", "--no-sandbox"]
        )
        page = browser.new_page(viewport={"width": LARGEUR, "height": HAUTEUR})
        page.goto(url, wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        cap = page.evaluate("window.CAP")
        cdp = page.context.new_cdp_session(page)

        import base64
        for i in range(NB_IMAGES):
            t = i / FPS
            page.evaluate(f"window.setT({t:.6f})")
            res = cdp.send("Page.captureScreenshot", {"format": "png"})
            (dossier_frames / f"frame_{i:04d}.png").write_bytes(base64.b64decode(res["data"]))
            if (i + 1) % 300 == 0 or i == NB_IMAGES - 1:
                print(f"    Image {i + 1}/{NB_IMAGES} (t = {t:.1f} s)")

        browser.close()
    return cap


async def generer_audios_tts(cap: list, dossier_audio: Path, voix: str, debit: str) -> list:
    """Génère un MP3 edge-tts par sous-titre et vérifie la durée dans [début, fin]."""
    dossier_audio.mkdir(parents=True, exist_ok=True)
    print(f"[2/4] Génération de {len(cap)} pistes audio ({voix})...")
    pistes = []
    depassements = []

    for idx, (debut, fin, texte) in enumerate(cap):
        fenetre = float(fin) - float(debut)
        fichier_mp3 = dossier_audio / f"cap_{idx:02d}.mp3"
        comm = edge_tts.Communicate(texte, voice=voix, rate=debit)
        await comm.save(str(fichier_mp3))

        duree = duree_media(fichier_mp3)
        statut = "OK"
        if duree > fenetre:
            statut = "DÉPASSEMENT"
            depassements.append((idx, debut, fin, fenetre, duree, texte))

        print(f"    [{statut}] CAP[{idx}] {debut:.1f}-{fin:.1f}s (fenêtre {fenetre:.2f}s) -> audio {duree:.2f}s")
        pistes.append({"index": idx, "debut": float(debut), "fin": float(fin), "duree": duree, "fichier": fichier_mp3})

    if depassements:
        print("\nERREUR : Certains audios dépassent leur fenêtre [début, fin] (aucune troncature effectuée) :")
        for idx, deb, fin, fen, dur, txt in depassements:
            print(f"  - CAP[{idx}] [{deb}s, {fin}s] : audio = {dur:.2f}s > fenêtre = {fen:.2f}s | \"{txt}\"")
        print("Conseil : relancer avec --rate=+10% ou allonger la fenêtre dans CAP.")
        sys.exit(1)

    return pistes


def assembler_video(dossier_frames: Path, pistes: list, sortie_mp4: Path):
    """Mixe les pistes audio avec adelay + amix et encode la vidéo finale en H.264 CPU."""
    print(f"[3/4] Assemblage vidéo + audio avec ffmpeg -> {sortie_mp4}...")
    cmd = [
        "ffmpeg", "-y",
        "-framerate", str(FPS),
        "-i", str(dossier_frames / "frame_%04d.png"),
    ]
    for p in pistes:
        cmd.extend(["-i", str(p["fichier"])])

    filtres = []
    labels = []
    for k, p in enumerate(pistes, start=1):
        delai_ms = int(round(p["debut"] * 1000))
        lbl = f"a{k}"
        filtres.append(f"[{k}:a]adelay={delai_ms}|{delai_ms}[{lbl}]")
        labels.append(f"[{lbl}]")

    filtres.append(f"{''.join(labels)}amix=inputs={len(pistes)}:duration=longest:normalize=0,apad=whole_dur={DUREE_TOTALE}[aout]")

    cmd.extend([
        "-filter_complex", ";".join(filtres),
        "-map", "0:v",
        "-map", "[aout]",
        "-c:v", "libx264",
        "-preset", "medium",
        "-pix_fmt", "yuv420p",
        "-r", str(FPS),
        "-s", f"{LARGEUR}x{HAUTEUR}",
        "-threads", "2",
        "-c:a", "aac",
        "-b:a", "192k",
        "-t", str(DUREE_TOTALE),
        "-movflags", "+faststart",
        str(sortie_mp4)
    ])
    subprocess.run(cmd, check=True)


def verifier_sortie(sortie_mp4: Path):
    """Vérifie avec ffprobe la durée exacte, les dimensions et la piste audio."""
    print(f"[4/4] Vérification ffprobe de {sortie_mp4}...")
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate",
        "-of", "json",
        str(sortie_mp4)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    meta = json.loads(res.stdout)
    streams = meta.get("streams", [])
    v_streams = [s for s in streams if s.get("codec_type") == "video"]
    a_streams = [s for s in streams if s.get("codec_type") == "audio"]
    duree = float(meta["format"]["duration"])

    assert v_streams, "Aucune piste vidéo trouvée !"
    assert a_streams, "Aucune piste audio trouvée !"
    print(f"    Vidéo : {v_streams[0]['codec_name']} {v_streams[0]['width']}x{v_streams[0]['height']} @ {v_streams[0]['r_frame_rate']}")
    print(f"    Audio : {a_streams[0]['codec_name']} (piste présente)")
    print(f"    Durée : {duree:.3f} s")
    if abs(duree - DUREE_TOTALE) > 0.25:
        sys.exit(f"Erreur : durée finale ({duree:.3f} s) éloignée de {DUREE_TOTALE} s.")
    print("Succès : vidéo finale prête et conforme.")


def main():
    parser = argparse.ArgumentParser(description="Génère la vidéo MP4 60s avec narration edge-tts.")
    parser.add_argument("--voice", default=VOIX_DEFAUT, help="Voix edge-tts (défaut: fr-FR-HenriNeural)")
    parser.add_argument("--rate", default="+0%", help="Débit vocal edge-tts (ex: +5%%, +10%%)")
    parser.add_argument("--keep-temp", action="store_true", help="Conserver les images et MP3 temporaires")
    args = parser.parse_args()

    verifier_outils()
    racine = Path(__file__).resolve().parent.parent
    dossier_web = racine / "web"
    sortie_mp4 = dossier_web / "video_risque_inondation_60s.mp4"

    if not (dossier_web / "presentationen_60s.html").exists():
        sys.exit(f"Introuvable : {dossier_web / 'presentationen_60s.html'}")

    tmp = Path(tempfile.mkdtemp(prefix="video_inondation_"))
    httpd, port = demarrer_serveur(dossier_web)
    try:
        url = f"http://127.0.0.1:{port}/presentationen_60s.html?render=1"
        cap = capturer_images(url, tmp / "frames")
        pistes = asyncio.run(generer_audios_tts(cap, tmp / "audio", args.voice, args.rate))
        assembler_video(tmp / "frames", pistes, sortie_mp4)
        verifier_sortie(sortie_mp4)
    finally:
        httpd.shutdown()
        if not args.keep_temp:
            shutil.rmtree(tmp, ignore_errors=True)
        else:
            print(f"Fichiers temporaires conservés dans : {tmp}")


if __name__ == "__main__":
    main()
