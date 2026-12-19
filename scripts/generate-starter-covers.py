"""Draw BrowShelf's original 600 × 660 starter covers using local vector geometry."""
from io import BytesIO
from pathlib import Path
import subprocess
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "assets/covers"


def draw(name, background, accent, symbol):
    rings = ''.join(f'<circle cx="300" cy="330" r="{r}" fill="none" stroke="{accent}" stroke-width="2" opacity=".13"/>' for r in range(180, 480, 42))
    sparks = ''.join(f'<path transform="translate({x} {y}) scale({k})" fill="#FFF3CF" d="M0 -17 Q2 -2 16 0 Q2 2 0 17 Q-2 2 -16 0 Q-2 -2 0 -17Z"/>' for x,y,k in [(110,166,.9),(469,486,1.1),(505,245,.6),(160,522,.5)])
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 660" width="1800" height="1980">
    <rect width="600" height="660" fill="{background}"/>{rings}{sparks}{symbol}</svg>'''
    png = subprocess.check_output(['rsvg-convert'], input=svg.encode())
    image = Image.open(BytesIO(png)).convert('RGB').resize((600, 660), Image.Resampling.LANCZOS)
    image.save(OUT / (name + '.jpg'), quality=95, subsampling=0, optimize=True)


# Hand-drawn strokes, no fonts. Lift the middle letter above its slot.
letters = [
    (183, 354, -13, '#CDB6FF', 'M-11 -28H24 M14 -28V10C14 34 -22 34 -22 12'),
    (300, 269, 5, '#FFCF82', 'M0 -28C-31 -28 -31 28 0 28C31 28 31 -28 0 -28Z'),
    (418, 338, 13, '#F1E9FF', 'M-24 -28L0 3L24 -28 M0 3V28'),
]
tiles = ''.join(f'''<g transform="translate({x} {y}) rotate({a})">
<rect x="-58" y="-58" width="116" height="116" rx="25" fill="{fill}"/>
<path d="{path}" fill="none" stroke="#351D52" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/></g>'''
                for x,y,a,fill,path in letters)
draw('word-puzzle', '#402264', '#D6BFFF', tiles + '''
<path d="M272 396H328" fill="none" stroke="#FFCF82" stroke-linecap="round" stroke-width="13"/>''')

draw('ocean-trivia', '#123954', '#82EDD9', '''
<g transform="rotate(-12 300 330)">
<path fill="#53DBCE" d="M150 330Q93 256 106 316L110 330L106 344Q93 404 150 344Q228 439 356 386Q409 366 432 329Q389 242 267 251Q199 257 150 330Z"/>
<path fill="#98F7DB" d="M206 387Q299 348 360 361L421 344Q398 373 356 386Q273 423 206 387Z"/>
<path fill="#388FAD" d="M263 307Q217 294 202 342Q239 349 263 307Z"/>
<circle cx="359" cy="308" r="13" fill="#112D49"/>
<path d="M379 341Q395 354 418 329" fill="none" stroke="#112D49" stroke-width="8" stroke-linecap="round"/>
</g>
<g fill="none" stroke="#ABFFF1" stroke-width="8">
<circle cx="451" cy="236" r="12"/><circle cx="420" cy="176" r="23"/></g>
<path d="M172 454q33 -19 66 0t66 0t66 0" fill="none" stroke="#58C7DB" stroke-width="10" stroke-linecap="round"/>''')
