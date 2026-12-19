"""ZIP payload accounting for BrowShelf APKs. Subtotals are non-additive."""
from collections import defaultdict
from pathlib import Path
import argparse
import os
import re
import subprocess
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('apk', type=Path)
args = parser.parse_args()
sdk = Path(os.environ.get('ANDROID_HOME', Path.home() / 'Android/Sdk'))
resources = subprocess.check_output(
    [sdk / 'build-tools/37.0.0/aapt', 'dump', '--values', 'resources', args.apk], text=True)
covers = set(re.findall(
    r'resource 0x[0-9a-f]+ [^\n]+:drawable/assets_covers_[^\n]+\n\s+\(string\d+\) "([^"]+)"', resources))
groups = defaultdict(list)
with zipfile.ZipFile(args.apk) as apk:
    for entry in apk.infolist():
        name = entry.filename
        if name.startswith('lib/') and name.endswith('.so'):
            group = 'native ' + name.split('/')[1]
            lib = name.split('/')[-1]
            groups['subset: all native'].append(entry)
            for prefix in ['libreactnative.', 'libhermesvm.', 'libhermestooling.',
                           'libexpo-', 'libexpo-sqlite.', 'libreanimated.', 'libworklets.']:
                if lib.startswith(prefix):
                    groups['subset: ' + prefix].append(entry)
        elif name == 'assets/index.android.bundle':
            group = 'Hermes bundle'
        elif re.fullmatch(r'classes\d*\.dex', name):
            group = 'DEX'
        elif name in covers:
            group = 'game covers'
        elif name.endswith(('.png', '.jpg', '.jpeg', '.webp', '.gif')):
            group = 'other raster images'
        elif name.endswith(('.ttf', '.otf', '.woff', '.woff2')):
            group = 'fonts'
        elif name.startswith('res/') or name in ('resources.arsc', 'AndroidManifest.xml'):
            group = 'other Android resources + manifest'
        elif name == 'DebugProbesKt.bin':
            group = 'Kotlin debug probes metadata'
        else:
            group = 'remaining entries'
        groups[group].append(entry)
    size = args.apk.stat().st_size
    print(f'{args.apk}: {size:,} bytes ({size / 2**20:.4f} MiB)')
    print(f'{"component":36} {"count":>6} {"stored bytes":>14} {"raw bytes":>14}')
    for group, items in sorted(groups.items()):
        print(f'{group:36} {len(items):6} {sum(e.compress_size for e in items):14,} '
              f'{sum(e.file_size for e in items):14,}')
    print('ZIP headers, alignment and signing:', size - sum(e.compress_size for e in apk.infolist()))
