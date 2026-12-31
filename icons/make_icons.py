# Vygeneruje PNG ikony čistě z kódu (potřebuje Pillow).
from pathlib import Path
from PIL import Image, ImageDraw

big = Image.new('RGB', (2048, 2048), '#0f1220')
d = ImageDraw.Draw(big)
s = lambda pts: [(x * 4, y * 4) for x, y in pts]
d.polygon(s([(256,70),(410,138),(410,264),(390,330),(340,390),(256,444),(172,390),(122,330),(102,264),(102,138)]), fill='#7cf7c4')
d.polygon(s([(286,135),(180,285),(242,285),(222,385),(334,240),(268,240)]), fill='#0f1220')
for n in (192, 512):
    big.resize((n, n), Image.LANCZOS).save(Path(__file__).parent / f'icon-{n}.png')
