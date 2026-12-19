"""Check the committed artwork and optionally Expo's generated Android icons."""
import argparse
from pathlib import Path
from xml.etree import ElementTree
from PIL import Image, ImageColor, ImageChops, ImageDraw

root = Path(__file__).resolve().parents[1]
assets = root / 'assets/branding'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--android', action='store_true')
args = parser.parse_args()


def check(condition, name):
    if not condition:
        raise SystemExit(f"Brand check failed for {name}")


def png(name, size, background, *inks):
    image = Image.open(assets / (name + '.png')).convert('RGBA')
    check(image.size == size, name)
    palette = {pixel for _, pixel in image.getcolors(size[0] * size[1])}
    for ink in inks:
        check((*ImageColor.getrgb(ink), 255) in palette, name + ' ' + ink)
    if background:
        check(image.getchannel('A').getextrema() == (255, 255), name + ' opacity')
        check(image.getpixel((0, 0))[:3] == ImageColor.getrgb(background), name + ' background')
    else:
        check(image.getchannel('A').getextrema() == (0, 255), name + ' alpha')
    svg = ElementTree.parse(assets / (name + '.svg')).getroot()
    check((int(svg.get('width')), int(svg.get('height'))) == size, name + ' SVG')
    check(all(node.tag.split('}')[-1] in ('svg', 'path', 'rect') for node in svg.iter()), name)
    return image


def safe(image, name):
    alpha = image.getchannel('A')
    w, h = image.size
    x0, y0, x1, y1 = alpha.getbbox()
    check(abs(x0 + x1 - w) <= 2 and abs(y0 + y1 - h) <= 2, name + ' centring')
    check(abs((y1 - y0) - h * 578.6 / 1024) <= 2, name + ' symbol height')
    # Check every visible pixel centre against Android's 66/108 safe circle.
    check(all((x + .5 - w/2)**2 + (y + .5 - h/2)**2 <= (w*33/108)**2
              for i, a in enumerate(alpha.tobytes()) if a
              for y, x in [divmod(i, w)]), name + ' safe zone')
    # Apply launcher masks to the central 72 dp viewport.
    inset = w // 6
    box = (inset, inset, w - inset - 1, w - inset - 1)
    for shape in ('ellipse', 'rectangle', 'rounded_rectangle'):
        mask = Image.new('L', image.size)
        options = {'radius': w // 6} if shape == 'rounded_rectangle' else {}
        getattr(ImageDraw.Draw(mask), shape)(box, fill=255, **options)
        check(not ImageChops.subtract(alpha, mask).getbbox(), name + ' ' + shape)
    return alpha


white = '#FFFFFF'
purple = '#7625C5'
for mode, bg, first, last in [('light', white, '#19151F', purple),
                              ('dark', '#141218', white, '#C9B6FF')]:
    png('wordmark-' + mode, (1440, 288), bg, first, last)
    png('inline-' + mode, (720, 144), None, first, last)

square = (1024, 1024)
inks = ('#671DAA', '#571695', '#9054CD')
icon = png('icon', square, white, *inks)
background = png('adaptive-background', square, white)
check(background.getcolors() == [(1024**2, (255, 255, 255, 255))], 'solid white')
check(ImageChops.difference(icon.convert('RGB'), background.convert('RGB')).getbbox()
      == (122, 117, 902, 907), 'centred legacy icon')
fg = safe(png('adaptive-foreground', square, None, *inks), 'foreground')
mono = safe(png('monochrome', square, None, '#000000'), 'monochrome')
check(fg.tobytes() == mono.tobytes(), 'matching alpha masks')
print('Brand images, dimensions, colours, transparency and safe zones passed.')

if args.android:
    res = root / 'android/app/src/main/res'
    for density, scale in [('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)]:
        folder = res / ('mipmap-' + density)
        for suffix in ['', '_round', '_foreground', '_monochrome']:
            file = folder / ('ic_launcher' + suffix + '.webp')
            image = Image.open(file).convert('RGBA')
            adaptive = suffix in ('_foreground', '_monochrome')
            edge = int((108 if adaptive else 48) * scale)
            check(image.size == (edge, edge), file)
            if adaptive:
                safe(image, str(file))
    print('Android launcher resources passed across five densities.')
