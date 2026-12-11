"""Procedural art for the home page's seasonal banners.

Writes two SVGs, season-2026 and newyear-2027 (pure stdlib, fixed seeds). Both share one
composition: radial forms gathered on the right over a dark field, the left kept quiet for
the banner text. Season: snowflakes grown by six-fold recursive branching. New year:
phyllotaxis fireworks, each spark placed by the golden angle.

    /opt/homebrew/bin/python3 scripts/banners/make_season_banners.py <outdir>

Rasterize with headless Chrome at 1600x560, convert with cwebp, upload to R2:
    wrangler r2 object put pi-assets/season-2026.webp --file ... --content-type image/webp --remote
"""
import math, random, sys, pathlib

W, H = 1600, 560


def pt(x, y, a, r):
    return x + r * math.cos(a), y + r * math.sin(a)


def line(x1, y1, x2, y2, w):
    return f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke-width="{w:.2f}"/>'


def flake(rng, cx, cy, r, color, op):
    """One arm is drawn from random rules, then repeated six times."""
    arm = []

    def grow(x, y, a, length, w, depth):
        x2, y2 = pt(x, y, a, length)
        arm.append(line(x, y, x2, y2, w))
        if depth == 0:
            return
        for t, scale in rules[depth]:
            bx, by = x + (x2 - x) * t, y + (y2 - y) * t
            for s in (-1, 1):
                grow(bx, by, a + s * math.pi / 3, length * scale, w * 0.72, depth - 1)

    rules = {2: [(t, rng.uniform(0.2, 0.42) * (1.25 - t * 0.7)) for t in sorted(rng.sample([.3, .42, .54, .66, .78, .88], rng.choice([3, 4])))],
             1: [(t, rng.uniform(0.28, 0.45)) for t in rng.sample([.4, .6, .8], rng.choice([1, 2]))]}
    grow(0, 0, 0, r, max(1.1, r / 42), 2)
    core = r * rng.uniform(0.1, 0.18)
    hexa = ' '.join('%.1f,%.1f' % pt(0, 0, k * math.pi / 3 + math.pi / 6, core) for k in range(6))
    arm = ''.join(arm)
    body = ''.join(f'<g transform="rotate({k * 60})">{arm}</g>' for k in range(6))
    return (f'<g transform="translate({cx:.0f} {cy:.0f}) rotate({rng.uniform(0, 60):.0f})" fill="none" stroke="{color}" '
            f'stroke-linecap="round" opacity="{op:.2f}"><polygon points="{hexa}" stroke-width="{max(1, r/60):.1f}"/>{body}</g>')


def bauble(cx, cy, r, color):
    rings = ''.join(f'<circle r="{r * k:.1f}" fill="none" stroke="#FAFAF7" stroke-opacity=".28" stroke-width="1.4"/>' for k in (.78, .52, .26))
    return f'<g transform="translate({cx:.0f} {cy:.0f})"><circle r="{r}" fill="{color}"/>{rings}</g>'


def firework(rng, cx, cy, r, pal, n, spokes):
    golden = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        x1, y1 = pt(0, 0, a, r * .12)
        x2, y2 = pt(0, 0, a, r * rng.uniform(.62, 1.02))
        out.append(f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke="{rng.choice(pal)}" stroke-opacity=".34" stroke-width="1.3"/>')
    for i in range(1, n):
        f = math.sqrt(i / n)
        x, y = pt(0, 0, i * golden, r * f)
        c = pal[min(len(pal) - 1, int(f * len(pal)))]
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{(1.1 + 3.4 * f) * (r / 190) ** .5:.1f}" fill="{c}" opacity="{.95 - .45 * f ** 3:.2f}"/>')
    return f'<g transform="translate({cx} {cy})">' + ''.join(out) + '</g>'


def wrap(c1, c2, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            f'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#g)"/>{body}</svg>')


def dust(rng, n, colors, rmax):
    out = []
    for _ in range(n):
        x = W * (1 - rng.random() ** 1.7)
        out.append(f'<circle cx="{x:.0f}" cy="{rng.uniform(0, H):.0f}" r="{rng.uniform(.9, rmax):.1f}" fill="{rng.choice(colors)}" opacity="{rng.uniform(.25, .9):.2f}"/>')
    return ''.join(out)


def season():
    rng = random.Random(2026)
    snow, ice, gold, red = '#FAFAF7', '#A9D3CC', '#E3B95B', '#C8473D'
    b = dust(rng, 190, [snow, snow, ice, gold], 3.2)
    for cx, cy, r, c, o in [(1010, 130, 112, ice, .8), (1262, 300, 232, snow, .96), (1520, 110, 132, gold, .95),
                            (1010, 455, 100, snow, .75), (1515, 478, 108, ice, .85), (800, 130, 52, ice, .6),
                            (1172, 40, 44, gold, .8), (860, 500, 38, gold, .6), (690, 60, 30, snow, .5)]:
        b += flake(rng, cx, cy, r, c, o)
    for cx, cy, r, c in [(1395, 62, 17, red), (1120, 520, 21, red), (940, 290, 10, gold), (1378, 520, 13, gold), (1583, 305, 16, red), (915, 375, 9, red)]:
        b += bauble(cx, cy, r, c)
    return wrap('#0E2A2E', '#1F5A58', b)


def newyear():
    rng = random.Random(2027)
    gold = ['#FFF6DC', '#F6D98A', '#E9B44C', '#D98A3D']
    rose = ['#FFE9E2', '#F3A79A', '#E0625A', '#B8456B']
    teal = ['#F0FFFB', '#A5E0D2', '#5DB8AC', '#3C8C92']
    b = dust(rng, 170, ['#FAFAF7', '#E9B44C', '#A5E0D2'], 2.4)
    for a in ((1285, 270, 222, gold, 430, 64), (1015, 100, 92, teal, 140, 32), (1515, 118, 124, rose, 180, 36),
              (1000, 452, 104, rose, 140, 32), (1510, 462, 120, teal, 170, 36), (800, 490, 48, gold, 70, 20)):
        b += firework(rng, *a)
    return wrap('#141638', '#33224F', b)


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1])
    (out / 'season-2026.svg').write_text(season())
    (out / 'newyear-2027.svg').write_text(newyear())
