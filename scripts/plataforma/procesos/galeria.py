"""
Prepara la galería de un documento contenedor de imágenes (banco de fotos, artes POP): una imagen por archivo, agrupadas
por carpeta, con el título de su transcripción como pie. No toca la base: escribe `_continuar/galerias/<código>.json`.
Se corre SIN `-I`.

  python scripts/plataforma/procesos/galeria.py --codigo S/C-2.9-05 --lista <json con {titulo, archivos}>
"""
import sys, os, io, json, glob, hashlib, ntpath, importlib.util
import fitz
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
aqui = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ex', os.path.join(aqui, 'extraer-imagenes.py'))
ex = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ex)

codigo = sys.argv[sys.argv.index('--codigo') + 1]
info = json.load(open(sys.argv[sys.argv.index('--lista') + 1], encoding='utf-8'))

titulos = {}
for f in glob.glob('plataforma/propuestas/macros/*/lotes/*/*.json') + glob.glob('plataforma/propuestas/macros/*/archivos/*.json'):
    try:
        t = json.load(open(f, encoding='utf-8'))
    except Exception:
        continue
    if isinstance(t, dict) and t.get('archivo') and t.get('titulo'):
        titulos[t['archivo']] = t['titulo']


def abrir(ruta):
    ext = ruta.lower().rsplit('.', 1)[-1]
    p = ex.larga(ruta)
    if ext in ('jpg', 'jpeg', 'png', 'tif', 'tiff', 'bmp', 'gif', 'psd'):
        im = Image.open(p)
        im.load()
        return im
    if ext in ('pdf', 'ai'):
        doc = fitz.open(p, filetype='pdf')
        pix = doc[0].get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
        return Image.open(io.BytesIO(pix.tobytes('png')))
    return None


os.makedirs(ex.IMGS, exist_ok=True)
secciones = {}
sin = []
huellas = set()
for ruta in info['archivos']:
    try:
        im = abrir(os.path.join(ex.CARPETA_SGC, ruta))
        if im is None:
            sin.append(ruta)
            continue
        if im.mode not in ('RGB',):
            fondo = Image.new('RGB', im.size, (255, 255, 255))
            im = im.convert('RGBA')
            fondo.paste(im, mask=im.split()[-1])
            im = fondo
        im.thumbnail((ex.LARGO_MAX, ex.LARGO_MAX), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, 'WEBP', quality=80, method=4)
    except Exception:
        sin.append(ruta)
        continue
    webp = b.getvalue()
    huella = hashlib.sha256(webp).hexdigest()
    if huella in huellas:
        continue
    huellas.add(huella)
    with open(os.path.join(ex.IMGS, huella + '.webp'), 'wb') as f:
        f.write(webp)
    partes = ruta.replace(chr(92), '/').split('/')
    grupo = ' · '.join(partes[-3:-1]) or 'Archivos'
    secciones.setdefault(grupo, []).append({'tipo': 'imagen', 'huella': huella, 'pie': (titulos.get(ruta) or ntpath.basename(ruta))[:280], 'ancho': im.size[0], 'alto': im.size[1], 'archivo': ruta})

salida = {'codigo': codigo, 'secciones': [{'titulo': k[:200], 'bloques': v} for k, v in sorted(secciones.items())], 'sin_vista': sin}
destino = 'plataforma/propuestas/macros/_continuar/galerias'
os.makedirs(destino, exist_ok=True)
json.dump(salida, open(os.path.join(destino, codigo.replace('/', '-') + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(codigo, '· archivos', len(info['archivos']), '· imágenes', len(huellas), '· secciones', len(secciones), '· sin vista', len(sin))
