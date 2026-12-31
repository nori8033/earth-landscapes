"""Image metrics between two capture folders: CIEDE2000, SSIM and changed pixels.

python3 bench/compare.py before/ after/ [--sheet out.png]
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def delta_e2000(a, b):
    L1, a1, b1 = a[..., 0], a[..., 1], a[..., 2]
    L2, a2, b2 = b[..., 0], b[..., 1], b[..., 2]
    C = (np.hypot(a1, b1) + np.hypot(a2, b2)) / 2
    G = 0.5 * (1 - np.sqrt(C**7 / (C**7 + 25.0**7)))
    a1, a2 = (1 + G) * a1, (1 + G) * a2
    C1, C2 = np.hypot(a1, b1), np.hypot(a2, b2)
    h1, h2 = np.degrees(np.arctan2(b1, a1)) % 360, np.degrees(np.arctan2(b2, a2)) % 360
    dL, dC = L2 - L1, C2 - C1
    dh = h2 - h1
    dh = np.where(dh > 180, dh - 360, np.where(dh < -180, dh + 360, dh))
    dh = np.where(C1 * C2 == 0, 0, dh)
    dH = 2 * np.sqrt(C1 * C2) * np.sin(np.radians(dh / 2))
    Lm, Cm = (L1 + L2) / 2, (C1 + C2) / 2
    hs = h1 + h2
    hm = np.where(np.abs(h1 - h2) > 180, (hs + 360) / 2, hs / 2)
    hm = np.where(C1 * C2 == 0, hs, hm)
    T = (1 - 0.17 * np.cos(np.radians(hm - 30)) + 0.24 * np.cos(np.radians(2 * hm))
         + 0.32 * np.cos(np.radians(3 * hm + 6)) - 0.2 * np.cos(np.radians(4 * hm - 63)))
    SL = 1 + 0.015 * (Lm - 50) ** 2 / np.sqrt(20 + (Lm - 50) ** 2)
    SC, SH = 1 + 0.045 * Cm, 1 + 0.015 * Cm * T
    theta = 30 * np.exp(-(((hm - 275) / 25) ** 2))
    RT = -np.sin(np.radians(2 * theta)) * 2 * np.sqrt(Cm**7 / (Cm**7 + 25.0**7))
    return np.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH))


def box(x, r=5):
    s = np.cumsum(np.cumsum(np.pad(x, ((r + 1, r), (r + 1, r)), mode="edge"), 0), 1)
    n = 2 * r + 1
    return (s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]) / n**2


def ssim(a, b):
    a, b = a @ [0.299, 0.587, 0.114], b @ [0.299, 0.587, 0.114]
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a), box(b)
    va, vb, cov = box(a * a) - ma * ma, box(b * b) - mb * mb, box(a * b) - ma * mb
    return float(np.mean((2 * ma * mb + c1) * (2 * cov + c2) / ((ma**2 + mb**2 + c1) * (va + vb + c2))))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--sheet", type=Path, help="write before | after | difference rows")
    args = parser.parse_args()
    rows, worst = [], []
    print(f"{'view':28} {'dE mean':>8} {'dE p99':>8} {'SSIM':>7} {'>3dE %':>7}")
    for path in sorted(args.before.glob("*.png")):
        other = args.after / path.name
        if not other.exists():
            continue
        a = np.asarray(Image.open(path).convert("RGB"), np.float64)
        b = np.asarray(Image.open(other).convert("RGB"), np.float64)
        d = delta_e2000(lab(a), lab(b))
        print(f"{path.stem:28} {d.mean():8.3f} {np.percentile(d, 99):8.2f} {ssim(a, b):7.4f} {100 * (d > 3).mean():7.2f}")
        worst.append(d.mean())
        if args.sheet:
            heat = np.stack([np.clip(d * 25, 0, 255), np.clip(d * 8, 0, 255), np.zeros_like(d)], -1)
            heat = np.clip(heat + a @ np.array([[0.2], [0.2], [0.2]]), 0, 255)
            row = np.concatenate([a, b, heat], 1).astype(np.uint8)
            image = Image.fromarray(row).resize((row.shape[1] // 3, row.shape[0] // 3), Image.LANCZOS)
            ImageDraw.Draw(image).text((6, 4), path.stem, fill=(255, 255, 0))
            rows.append(image)
    if worst:
        print(f"views {len(worst)}, mean of means {np.mean(worst):.3f}")
    if args.sheet and rows:
        sheet = Image.new("RGB", (rows[0].width, sum(r.height for r in rows)))
        y = 0
        for row in rows:
            sheet.paste(row, (0, y))
            y += row.height
        sheet.save(args.sheet)


if __name__ == "__main__":
    main()
