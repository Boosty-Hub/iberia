"""
Endereza las imágenes que salieron de un PDF volteadas (el PDF las guarda al revés y las voltea al dibujarlas).
Recorre los manifiestos, mira la matriz con que cada imagen se dibuja en su página y reescribe
`_continuar/imgs/<huella>.webp` ya derecha. La huella (el nombre) no cambia: las citas siguen valiendo. Deja la lista en
`_continuar/imgs/volteadas.txt` para volver a subirlas, y no endereza dos veces. Se corre SIN `-I`.

  python scripts/plataforma/procesos/corregir-volteadas.py
"""
import os, io, json, glob, hashlib, importlib.util
import fitz
from PIL import Image

aqui = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ex', os.path.join(aqui, 'extraer-imagenes.py'))
ex = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ex)
LISTA = os.path.join(ex.IMGS, 'volteadas.txt')
hechas = set(open(LISTA, encoding='utf-8').read().split()) if os.path.exists(LISTA) else set()

archivos = {}
for man in glob.glob(os.path.join(ex.RAIZ, 'plataforma', 'propuestas', 'macros', '*', 'lotes', '*', '_imgs', 'imagenes.json')) + glob.glob(os.path.join(ex.RAIZ, 'plataforma', 'propuestas', 'macros', '*', 'archivos', '_imgs', 'imagenes.json')):
    for e in json.load(open(man, encoding='utf-8')):
        if e['imagenes'] and e['archivo'].lower().endswith('.pdf'):
            archivos[e['archivo']] = {i['huella'] for i in e['imagenes']}

nuevas = []
for archivo, huellas in archivos.items():
    try:
        doc = fitz.open(ex.larga(os.path.join(ex.CARPETA_SGC, archivo)))
    except Exception:
        continue
    vistos = set()
    for pag in doc:
        for im in pag.get_images(full=True):
            xref = im[0]
            if xref in vistos:
                continue
            vistos.add(xref)
            try:
                rects = pag.get_image_rects(xref, transform=True)
                if not rects:
                    continue
                # Cómo se ve de verdad: la matriz de la imagen más el giro de la página.
                m = rects[0][1] * pag.rotation_matrix
                pix = fitz.Pixmap(doc, xref)
                if pix.colorspace and pix.colorspace.n > 3 or pix.alpha:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                r = ex.optimizar(pix.tobytes('png'))
            except Exception:
                continue
            if not r:
                continue
            huella = hashlib.sha256(r[0]).hexdigest()
            if huella not in huellas:
                continue
            # Solo volteos limpios (sin giro): eje horizontal o vertical invertido.
            limpio = abs(m.b) <= abs(m.a) * 0.1
            volteada = limpio and (m.a < 0 or m.d < 0)
            if not volteada and huella not in hechas:
                continue
            # Siempre desde la imagen cruda: correrlo dos veces no la voltea dos veces.
            img = Image.open(io.BytesIO(r[0])).convert('RGB')
            if volteada and m.d < 0:
                img = img.transpose(Image.FLIP_TOP_BOTTOM)
            if volteada and m.a < 0:
                img = img.transpose(Image.FLIP_LEFT_RIGHT)
            img.save(os.path.join(ex.IMGS, huella + '.webp'), 'WEBP', quality=80, method=4)
            hechas.add(huella)
            nuevas.append(huella)
with open(LISTA, 'w', encoding='utf-8') as f:
    f.write('\n'.join(sorted(hechas)))
print('PDF con imágenes:', len(archivos), '· enderezadas ahora:', len(nuevas), '· en total:', len(hechas))
