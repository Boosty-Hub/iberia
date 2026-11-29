"""Imagen (jpg, png, tif, psd…) → PDF de una página para la vista previa. Uso: python imagen-a-pdf.py <origen> <destino.pdf>
Se corre SIN `-I` (Pillow vive en el sitio de usuario)."""
import os
import sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
origen = os.path.abspath(sys.argv[1])
if os.name == 'nt' and len(origen) > 240:
    origen = '\\\\?\\' + origen
im = Image.open(origen)
im.load()
im = im.convert('RGB')
im.thumbnail((2000, 2000))
im.save(sys.argv[2], 'PDF', resolution=110, quality=75)
