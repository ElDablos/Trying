# Makes the small copies of the card paintings (art/s-*.webp) that the hand and the lists use:  python3 hexwake/tools/art/small.py
from pathlib import Path
from PIL import Image
art = Path(__file__).resolve().parents[2] / 'src/main/assets/game/art'
for f in sorted(art.glob('*.webp')):
    im = Image.open(f)
    if im.size == (720, 1000):
        im.convert('RGB').resize((360, 500), Image.LANCZOS).save(art / f's-{f.name}', quality=86, method=6)
