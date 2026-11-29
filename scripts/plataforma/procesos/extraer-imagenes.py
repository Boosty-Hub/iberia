"""
Extrae las imágenes que EXPLICAN algo de los archivos de un lote (diagramas, flujos, fotos de procedimiento) y las
deja listas para cargar en la plataforma. Sellos, firmas, logos y escaneos de página completa NO se extraen: se ven en
el original (Gabriel, 28-nov-2026).

  python scripts/plataforma/procesos/extraer-imagenes.py <lista.json> <carpeta-salida> [--conv <carpeta-conversiones>]

Entrada: la lista de un lote (documento_id, codigo, archivo = ruta relativa en «Procesos Iberia», texto…).
Salida:
  <salida>/imagenes.json   por entrada: las imágenes elegidas, en orden de aparición, con el contexto (el párrafo, la
                           diapositiva, la hoja o la página donde van) y su huella
  <imgs>/<huella>.webp     (carpeta común `plataforma/propuestas/macros/_continuar/imgs/`) la imagen optimizada
Se corre SIN `-I`: PIL, fitz y lxml viven en el sitio de usuario.

Filtros: ≥ 12 KB, ≥ 200×100 px, relación de aspecto ≤ 8:1, fuera de encabezados y pies, no repetida en 4 o más archivos
(`crc-frecuencia.json`, de `medir`), y en un PDF, no una página escaneada completa ni la misma figura en 2+ páginas.
"""
import sys, os, io, json, re, hashlib, zipfile, subprocess, shutil, tempfile, posixpath
from PIL import Image
import fitz
from lxml import etree

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
CARPETA_SGC = os.path.join(RAIZ, 'Procesos Iberia')
IMGS = os.path.join(RAIZ, 'plataforma', 'propuestas', 'macros', '_continuar', 'imgs')
FRECUENCIA = os.path.join(IMGS, 'crc-frecuencia.json')
SOFFICE = r'C:\Program Files\LibreOffice\program\soffice.exe'
LARGO_MAX = 1400
NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'v': 'urn:schemas-microsoft-com:vml',
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'rel': 'http://schemas.openxmlformats.org/package/2006/relationships',
}


def larga(p):
    return '\\\\?\\' + os.path.abspath(p)


def cargar_frecuencia():
    try:
        with open(FRECUENCIA, encoding='utf-8') as f:
            return {int(k): v for k, v in json.load(f).items()}
    except Exception:
        return {}


def medir(raiz):
    """Cuenta en cuántos archivos aparece cada imagen (por CRC) en todo el corpus OOXML. Se corre una vez."""
    cont = {}
    for d, _, fs in os.walk(raiz):
        for f in fs:
            if f.lower().rsplit('.', 1)[-1] not in ('docx', 'xlsx', 'pptx'):
                continue
            try:
                z = zipfile.ZipFile(larga(os.path.join(d, f)))
            except Exception:
                continue
            vistos = set()
            for i in z.infolist():
                if '/media/' in i.filename and i.file_size > 8000:
                    vistos.add(i.CRC)
            for c in vistos:
                cont[c] = cont.get(c, 0) + 1
    os.makedirs(IMGS, exist_ok=True)
    with open(FRECUENCIA, 'w', encoding='utf-8') as f:
        json.dump({str(k): v for k, v in cont.items() if v >= 2}, f)
    print('CRC repetidos (2+):', sum(1 for v in cont.values() if v >= 2), '· en 4+:', sum(1 for v in cont.values() if v >= 4))


def optimizar(datos):
    """Bytes originales → (webp, ancho, alto) o None si no sirve."""
    try:
        im = Image.open(io.BytesIO(datos))
        im.load()
    except Exception:
        return None
    ancho, alto = im.size
    if ancho < 200 or alto < 100 or max(ancho, alto) / max(1, min(ancho, alto)) > 8:
        return None
    if im.mode in ('P', 'LA') or 'transparency' in im.info:
        im = im.convert('RGBA')
        fondo = Image.new('RGB', im.size, (255, 255, 255))
        fondo.paste(im, mask=im.split()[-1])
        im = fondo
    elif im.mode != 'RGB':
        im = im.convert('RGB')
    if max(im.size) > LARGO_MAX:
        im.thumbnail((LARGO_MAX, LARGO_MAX), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=80, method=4)
    return b.getvalue(), im.size[0], im.size[1]


def guardar(datos, contexto, orden, salida):
    if len(datos) < 12000:
        return None
    r = optimizar(datos)
    if not r:
        return None
    webp, ancho, alto = r
    huella = hashlib.sha256(webp).hexdigest()
    ruta = os.path.join(IMGS, huella + '.webp')
    if not os.path.exists(ruta):
        with open(ruta, 'wb') as f:
            f.write(webp)
    salida.append({'huella': huella, 'ancho': ancho, 'alto': alto, 'bytes': len(webp), 'contexto': contexto[:240], 'orden': orden})
    return huella


def rels_de(z, parte):
    carpeta, nombre = posixpath.split(parte)
    ruta = posixpath.join(carpeta, '_rels', nombre + '.rels')
    if ruta not in z.namelist():
        return {}
    arbol = etree.fromstring(z.read(ruta))
    out = {}
    for rel in arbol:
        destino = rel.get('Target')
        if rel.get('TargetMode') == 'External':
            continue
        out[rel.get('Id')] = posixpath.normpath(posixpath.join(carpeta, destino)) if not destino.startswith('/') else destino.lstrip('/')
    return out


def de_docx(z, frec, salida):
    rels = rels_de(z, 'word/document.xml')
    arbol = etree.fromstring(z.read('word/document.xml'))
    cuerpo = arbol.find('w:body', NS)
    previo = ''
    orden = 0
    vistos = set()
    for p in cuerpo.iter('{%s}p' % NS['w']):
        texto = ''.join(t.text or '' for t in p.iter('{%s}t' % NS['w'])).strip()
        ids = [e.get('{%s}embed' % NS['r']) for e in p.iter('{%s}blip' % NS['a'])]
        ids += [e.get('{%s}id' % NS['r']) for e in p.iter('{%s}imagedata' % NS['v'])]
        for rid in ids:
            parte = rels.get(rid)
            if not parte or parte not in z.namelist() or parte in vistos:
                continue
            vistos.add(parte)
            info = z.getinfo(parte)
            if frec.get(info.CRC, 0) >= 4:
                continue
            orden += 1
            guardar(z.read(parte), 'después de: «%s» · en el párrafo: «%s»' % (previo[-120:], texto[:100]), orden, salida)
        if texto:
            previo = texto


def de_pptx(z, frec, salida):
    diaps = sorted((n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)), key=lambda n: int(re.findall(r'\d+', n)[-1]))
    orden = 0
    for n, parte in enumerate(diaps, 1):
        rels = rels_de(z, parte)
        arbol = etree.fromstring(z.read(parte))
        titulo = ' '.join((t.text or '') for t in arbol.iter('{%s}t' % NS['a']))[:100]
        for e in arbol.iter('{%s}blip' % NS['a']):
            img = rels.get(e.get('{%s}embed' % NS['r']))
            if not img or img not in z.namelist() or frec.get(z.getinfo(img).CRC, 0) >= 4:
                continue
            orden += 1
            guardar(z.read(img), 'diapositiva %d: «%s»' % (n, titulo), orden, salida)


def de_xlsx(z, frec, salida):
    orden = 0
    for parte in sorted(n for n in z.namelist() if re.fullmatch(r'xl/drawings/drawing\d+\.xml', n)):
        rels = rels_de(z, parte)
        arbol = etree.fromstring(z.read(parte))
        for e in arbol.iter('{%s}blip' % NS['a']):
            img = rels.get(e.get('{%s}embed' % NS['r']))
            if not img or img not in z.namelist() or frec.get(z.getinfo(img).CRC, 0) >= 4:
                continue
            orden += 1
            guardar(z.read(img), 'dibujo %s de la hoja de cálculo' % os.path.basename(parte), orden, salida)


def de_pdf(ruta, salida):
    doc = fitz.open(ruta)
    orden = 0
    por_xref = {}
    for pn in range(len(doc)):
        for im in doc[pn].get_images(full=True):
            por_xref.setdefault(im[0], []).append(pn)
    for xref, paginas in por_xref.items():
        if len(paginas) >= 2 and len(doc) > 2:  # la misma figura en varias páginas: logo o membrete
            continue
        pn = paginas[0]
        pag = doc[pn]
        # escaneo de página completa: es el contenido, no una figura
        cubre = False
        for r in pag.get_image_rects(xref):
            if r.width * r.height > 0.8 * pag.rect.width * pag.rect.height:
                cubre = True
        if cubre:
            continue
        try:
            pix = fitz.Pixmap(doc, xref)
            if pix.colorspace and pix.colorspace.n > 3 or pix.alpha:
                pix = fitz.Pixmap(fitz.csRGB, pix)
            datos = pix.tobytes('png')
        except Exception:
            continue
        ctx = ' '.join(pag.get_text().split())[:120]
        orden += 1
        guardar(datos, 'página %d: «%s»' % (pn + 1, ctx), orden, salida)


def convertir(ruta, conv, ext_destino):
    # Una carpeta por ruta de origen: dos archivos con el mismo nombre en carpetas distintas no comparten conversión.
    conv = os.path.join(conv, hashlib.sha1(ruta.encode('utf-8', 'surrogatepass')).hexdigest()[:10])
    os.makedirs(conv, exist_ok=True)
    base = os.path.splitext(os.path.basename(ruta))[0]
    destino = os.path.join(conv, base + '.' + ext_destino)
    if os.path.exists(destino):
        return destino
    perfil = tempfile.mkdtemp(prefix='lo-')
    try:
        subprocess.run([SOFFICE, '-env:UserInstallation=file:///' + perfil.replace('\\', '/'), '--headless', '--convert-to', ext_destino,
                        '--outdir', conv, ruta], capture_output=True, timeout=180)
    except Exception:
        return None
    finally:
        shutil.rmtree(perfil, ignore_errors=True)
    return destino if os.path.exists(destino) else None


def extraer(ruta, conv, frec):
    salida = []
    ext = ruta.lower().rsplit('.', 1)[-1]
    p = larga(ruta)
    try:
        if ext == 'pdf':
            de_pdf(p, salida)
        elif ext in ('docx', 'xlsx', 'pptx'):
            z = zipfile.ZipFile(p)
            {'docx': de_docx, 'xlsx': de_xlsx, 'pptx': de_pptx}[ext](z, frec, salida)
        elif ext in ('doc', 'xls', 'ppt'):
            nuevo = convertir(ruta, conv, ext + 'x')
            if nuevo:
                z = zipfile.ZipFile(nuevo)
                {'doc': de_docx, 'xls': de_xlsx, 'ppt': de_pptx}[ext](z, frec, salida)
            else:
                return salida, 'no se pudo convertir'
        elif ext in ('jpg', 'jpeg', 'png', 'tif', 'tiff'):
            return salida, 'imagen suelta: es el contenido, se transcribe'
    except Exception as e:
        return salida, 'error: %s' % e
    return salida, None


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == '--medir':
        medir(sys.argv[2])
        sys.exit(0)
    lista, salida_dir = sys.argv[1], sys.argv[2]
    conv = sys.argv[sys.argv.index('--conv') + 1] if '--conv' in sys.argv else os.path.join(salida_dir, '_conv')
    os.makedirs(IMGS, exist_ok=True)
    os.makedirs(salida_dir, exist_ok=True)
    frec = cargar_frecuencia()
    with open(lista, encoding='utf-8') as f:
        entradas = json.load(f)
    resultado = []
    for n, e in enumerate(entradas, 1):
        ruta = os.path.join(CARPETA_SGC, e['archivo'])
        imgs, nota = extraer(ruta, conv, frec)
        resultado.append({'n': n, 'documento_id': e['documento_id'], 'codigo': e['codigo'], 'archivo': e['archivo'], 'imagenes': imgs, **({'nota': nota} if nota else {})})
    with open(os.path.join(salida_dir, 'imagenes.json'), 'w', encoding='utf-8') as f:
        json.dump(resultado, f, ensure_ascii=False, indent=1)
    print('entradas:', len(resultado), '· con imágenes:', sum(1 for r in resultado if r['imagenes']), '· imágenes:', sum(len(r['imagenes']) for r in resultado),
          '· con nota:', sum(1 for r in resultado if r.get('nota')))
