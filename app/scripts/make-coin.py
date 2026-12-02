"""Builds src/assets/coin.svg and coin-sm.svg: the TSB gold coin. Run: python3 scripts/make-coin.py (needs fonttools).
Letters are outlined from Inter Display Bold so the mark renders the same on every device."""
import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'
f = TTFont(FONT)
gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm

def word(text, size, cx, baseline, track=0.02):
    names = [cmap[ord(c)] for c in text]
    s = size / upm
    width = sum(gs[n].width for n in names) * s + track * size * (len(names) - 1)
    x = cx - width / 2
    pen = SVGPathPen(gs)
    for n in names:
        gs[n].draw(TransformPen(pen, (s, 0, 0, -s, x, baseline)))
        x += gs[n].width * s + track * size
    return pen.getCommands()

C, R = 64, 56            # face centre/radius (viewBox 128)
T = 5                    # visible edge thickness (coin seen slightly from above)
mark = word('TSB', 33, C, 72)

# Reeded edge: thin vertical grooves on the visible edge band.
reeds = ''.join(f'<rect x="{C - R + i * 2.8:.1f}" y="{C - 6}" width="1.1" height="{R + T + 8}" />' for i in range(int(2 * R / 2.8) + 1))
# Beaded border, like a minted coin.
beads = ''.join(
    f'<circle cx="{C + 46.5 * math.cos(a):.2f}" cy="{C + 46.5 * math.sin(a):.2f}" r="1.05" />'
    for a in (2 * math.pi * k / 60 for k in range(60)))

rings = ''.join(f'<circle cx="{C}" cy="{C}" r="{r}" stroke="{"#FFF6D0" if i % 2 else "#8A5E17"}" stroke-opacity=".08"/>' for i, r in enumerate(range(6, 41, 3)))

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{C - R - 1} {C - R - 1} {2 * R + 2} {2 * R + T + 2}" role="img" aria-label="TSB coin">
<defs>
<linearGradient id="edge" x1="0" x2="1"><stop offset="0" stop-color="#6E4A12"/><stop offset=".25" stop-color="#B98A2E"/><stop offset=".5" stop-color="#E6C266"/><stop offset=".75" stop-color="#A97A24"/><stop offset="1" stop-color="#5E3E0E"/></linearGradient>
<linearGradient id="rim" x1=".15" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#FFF4C9"/><stop offset=".28" stop-color="#F1CF71"/><stop offset=".6" stop-color="#C8962F"/><stop offset="1" stop-color="#7C5413"/></linearGradient>
<linearGradient id="step" x1=".15" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#8A5E17"/><stop offset=".5" stop-color="#C69434"/><stop offset="1" stop-color="#FCE7A6"/></linearGradient>
<radialGradient id="field" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#FFEDB0"/><stop offset=".35" stop-color="#EDC560"/><stop offset=".75" stop-color="#C99536"/><stop offset="1" stop-color="#A2721F"/></radialGradient>
<linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D6"/><stop offset=".55" stop-color="#F0CC6C"/><stop offset="1" stop-color="#C79232"/></linearGradient>
<radialGradient id="gloss" cx=".32" cy=".2" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="band"><path d="M{C - R} {C}a{R} {R} 0 0 0 {2 * R} 0v{T}a{R} {R} 0 0 1 -{2 * R} 0z"/></clipPath>
<clipPath id="face"><circle cx="{C}" cy="{C}" r="{R}"/></clipPath>
</defs>
<path d="M{C - R} {C}a{R} {R} 0 0 0 {2 * R} 0v{T}a{R} {R} 0 0 1 -{2 * R} 0z" fill="url(#edge)"/>
<g clip-path="url(#band)" fill="#3E2908" opacity=".35">{reeds}</g>
<circle cx="{C}" cy="{C}" r="{R}" fill="url(#rim)"/>
<circle cx="{C}" cy="{C}" r="{R - .6}" fill="none" stroke="#FFF7D8" stroke-opacity=".55" stroke-width=".8"/>
<circle cx="{C}" cy="{C}" r="50.5" fill="url(#step)"/>
<circle cx="{C}" cy="{C}" r="49" fill="url(#field)"/>
<g fill="none" stroke-width=".5">{rings}</g>
<g fill="#8C6219" opacity=".55" transform="translate(.35 .35)">{beads}</g>
<g fill="#FFF3C4" opacity=".9">{beads}</g>
<circle cx="{C}" cy="{C}" r="42" fill="none" stroke="#9A6B1E" stroke-opacity=".55" stroke-width="1"/>
<circle cx="{C}" cy="{C}" r="41.2" fill="none" stroke="#FFF1BF" stroke-opacity=".7" stroke-width=".7"/>
<path d="M82 37h9v9" fill="none" stroke="#7A5414" stroke-opacity=".7" stroke-width="2.6" transform="translate(.9 .9)"/>
<path d="M82 37h9v9" fill="none" stroke="#FFF4CC" stroke-width="2.6"/>
<path d="{mark}" fill="#6B470E" opacity=".6" transform="translate(.7 .85)"/>
<path d="{mark}" fill="#FFF8DE" opacity=".95" transform="translate(-.45 -.45)"/>
<path d="{mark}" fill="url(#ink)"/>
<path d="M{C - 30} 88h60" stroke="#8C6219" stroke-opacity=".45" stroke-width="1.2" transform="translate(.5 .6)"/>
<path d="M{C - 30} 88h60" stroke="#FFF3C4" stroke-opacity=".85" stroke-width="1.2"/>
<g clip-path="url(#face)"><ellipse cx="46" cy="30" rx="44" ry="30" fill="url(#gloss)" transform="rotate(-28 46 30)"/></g>
</svg>
'''
import re
svg = re.sub(r'(\d+\.\d{2})\d+', r'\1', svg)   # trim float noise
open('src/assets/coin.svg', 'w').write(svg)
print('src/assets/coin.svg', len(svg), 'bytes')

# Small sizes (24px and under): same coin with the fine detail left out, so the mark stays readable.
big = word('TSB', 40, C, 78, 0.0)
small = re.sub(r'<g fill="none" stroke-width=".5">.*?</g>\n', '', svg)
small = re.sub(r'<g fill="#8C6219".*?</g>\n<g fill="#FFF3C4".*?</g>\n', '', small)
small = re.sub(r'<circle cx="64" cy="64" r="4[12].*?/>\n', '', small)
small = re.sub(r'<path d="M82 37.*?/>\n', '', small)
small = re.sub(r'<path d="M34 88h60.*?/>\n', '', small)
small = small.replace(mark, big)
open('src/assets/coin-sm.svg', 'w').write(small)
print('src/assets/coin-sm.svg', len(small), 'bytes')
