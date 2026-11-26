#!/usr/bin/env python3
"""
Pipeline d'images de Kevbistro.
Entrée : les PNG générés par Codex (art/out/*.png).
Sortie : public/img/*.webp, redimensionnées, rognées, et planches découpées en objets.
Usage : python3 outils/assets.py <dossier_png> [public/img]
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "art/out")
DST = Path(sys.argv[2] if len(sys.argv) > 2 else "public/img")
DST.mkdir(parents=True, exist_ok=True)

PLANCHES = {
    "planche_burger": ["pain_bas", "pain_haut", "steak_cru", "steak_cuit", "steak_brule", "fromage", "salade", "tomate", "patates", "frites", "limonade", "frites_brulees"],
    "planche_nouilles": ["bol_vide", "bol_bouillon", "nouilles_crues", "nouilles_cuites", "oeuf", "crevette_crue", "tempura", "tempura_brulee", "ciboule", "brochette_crue", "brochette", "the_glace"],
    "planche_crepes": ["pate", "crepe", "crepe_brulee", "chocolat", "fraises", "chantilly", "banane", "glace", "tasse_vide", "cafe", "chocolat_chaud", "caramel"],
    "planche_cuisine": ["grill", "friteuse", "distributeur", "marmite", "crepiere", "expresso", "assiette", "poubelle", "cagette", "barbecue", "sonnette", "plateau"],
    "planche_ui": ["piece", "pieces", "etoile", "etoile_vide", "coeur", "flamme", "chrono", "toque", "cadenas", "coeur_brise", "eclair", "sac"],
}
TAILLE_PLANCHE = {"planche_cuisine": 400, "planche_ui": 192}

# (largeur max, hauteur max, rogner l'alpha)
SIMPLES = {
    "titre": (960, 1440, False), "carte": (960, 1440, False),
    "fond_toit": (800, 1200, False), "fond_marche": (800, 1200, False), "fond_gare": (800, 1200, False),
    "plan_travail": (1080, 720, False),
    "comptoir_toit": (1100, 400, True), "comptoir_marche": (1100, 400, True), "comptoir_gare": (1100, 400, True),
    "chef_kev": (360, 360, True),
}


def rendre_alpha(im: Image.Image) -> Image.Image:
    """Garantit un canal alpha ; si le fond est uni et opaque, le détoure grossièrement."""
    im = im.convert("RGBA")
    a = np.asarray(im)[:, :, 3]
    if a.min() < 250:
        return im
    rgb = np.asarray(im)[:, :, :3].astype(int)
    coin = np.median(np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[-8:, -8:].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3)]), axis=0)
    dist = np.abs(rgb - coin).sum(axis=2)
    alpha = np.clip((dist - 18) * 8, 0, 255).astype(np.uint8)
    arr = np.asarray(im).copy()
    arr[:, :, 3] = alpha
    print("  (détourage automatique d'un fond uni)")
    return Image.fromarray(arr)


def rogner(im: Image.Image, marge: int = 4) -> Image.Image:
    bbox = im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    return im.crop((max(0, l - marge), max(0, t - marge), min(im.width, r + marge), min(im.height, b + marge)))


def adapter(im: Image.Image, lmax: int, hmax: int) -> Image.Image:
    k = min(lmax / im.width, hmax / im.height, 1.0)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS) if k < 1 else im


def sauver(im: Image.Image, nom: str, qualite: int = 84) -> None:
    im.save(DST / f"{nom}.webp", "WEBP", quality=qualite, method=6)
    print(f"  {nom}.webp {im.width}×{im.height}")


def composantes(masque: np.ndarray) -> list[tuple[int, int, int, int, int]]:
    """Étiquetage 4-connexe simple ; renvoie (x0, y0, x1, y1, aire)."""
    h, w = masque.shape
    vu = np.zeros_like(masque, dtype=bool)
    res = []
    for y in range(h):
        for x in range(w):
            if not masque[y, x] or vu[y, x]:
                continue
            q = deque([(y, x)])
            vu[y, x] = True
            x0 = x1 = x
            y0 = y1 = y
            aire = 0
            while q:
                cy, cx = q.popleft()
                aire += 1
                x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and masque[ny, nx] and not vu[ny, nx]:
                        vu[ny, nx] = True
                        q.append((ny, nx))
            res.append((x0, y0, x1 + 1, y1 + 1, aire))
    return res


def decouper(im: Image.Image, noms: list[str], taille: int) -> None:
    im = rendre_alpha(im)
    cols, lignes = 4, 3
    f = 4
    petit = np.asarray(im.getchannel("A").resize((im.width // f, im.height // f)))
    m = petit > 40
    for _ in range(0):  # dilatation pour souder les morceaux d'un même objet
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    cw, ch = im.width / cols, im.height / lignes
    boites: dict[int, list[int]] = {}
    for x0, y0, x1, y1, aire in composantes(m):
        if aire < 30:
            continue
        cx, cy = (x0 + x1) / 2 * f, (y0 + y1) / 2 * f
        k = min(lignes - 1, int(cy // ch)) * cols + min(cols - 1, int(cx // cw))
        b = boites.setdefault(k, [10**9, 10**9, -1, -1])
        b[0], b[1], b[2], b[3] = min(b[0], x0 * f), min(b[1], y0 * f), max(b[2], x1 * f), max(b[3], y1 * f)
    for k, nom in enumerate(noms):
        if k in boites:
            l, t, r, b = boites[k]
            obj = im.crop((max(0, l - 6), max(0, t - 6), min(im.width, r + 6), min(im.height, b + 6)))
        else:
            c, li = k % cols, k // cols
            obj = im.crop((int(c * cw), int(li * ch), int((c + 1) * cw), int((li + 1) * ch)))
            print(f"  ! {nom} : découpe de secours par grille")
        sauver(adapter(rogner(obj), taille, taille), nom, 88)


def main() -> None:
    for nom, (lmax, hmax, rog) in SIMPLES.items():
        p = SRC / f"{nom}.png"
        if not p.exists():
            print(f"manquant : {nom}")
            continue
        im = Image.open(p)
        im = rendre_alpha(im) if rog else im.convert("RGB")
        if rog:
            im = rogner(im)
        sauver(adapter(im, lmax, hmax), nom, 82)
    for p in sorted(SRC.glob("client_*.png")):
        sauver(adapter(rogner(rendre_alpha(Image.open(p))), 420, 420), p.stem, 86)
    for nom, noms in PLANCHES.items():
        p = SRC / f"{nom}.png"
        if not p.exists():
            print(f"manquant : {nom}")
            continue
        print(nom)
        decouper(Image.open(p), noms, TAILLE_PLANCHE.get(nom, 256))


if __name__ == "__main__":
    main()
