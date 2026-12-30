"""Convierte medios locales a ASCII en color con FFmpeg y el motor de ascii.cpp."""

import argparse
import subprocess as sp
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from .medios import FPS, analizar, renderizar
else:
    from medios import FPS, analizar, renderizar

RESOLUCIONES = 720, 1080, 1440, 2160


def dimensiones(ancho, alto, columnas, foto, animar, resolucion):
    fina = foto and not animar and columnas is None and resolucion is None
    if fina:
        # La cuadrícula más fina que admite el motor.
        filas_por_columna = alto / ancho * 12 / 18
        nx = max(1, int(min(640, 640 / filas_por_columna, (119000 / filas_por_columna) ** 0.5)))
        ny = min(640, max(1, round(nx * filas_por_columna)))
        return nx * 12, ny * 18, nx, ny  # Sin reescalar las letras de 12x18.
    largo, corto = max(ancho, alto), min(ancho, alto)
    escala = min(3840 / largo, 2160 / corto, max(1, (3840 if foto else 1920) / largo))
    if resolucion is not None:
        escala = min(resolucion * 16 / 9 / largo, resolucion / corto)
    # H.264 con muestreo 4:2:0 necesita dimensiones pares.
    w, h = (max(2, 2 * round(n * escala / 2)) for n in (ancho, alto))
    if columnas is None:
        letra = 10 if animar or not foto else 7.2
        nx, ny = max(1, round(w / letra)), max(1, round(h / letra / 1.5))
    else:
        nx, ny = columnas, max(1, round(columnas * h / w * 12 / 18))
    if not 1 <= nx <= 640 or ny > 640 or nx * ny > 120000:
        raise ValueError("La cuadrícula no cabe. Usa menos columnas o deja el tamaño automático.")
    return w, h, nx, ny


def convertir(archivo, animar, segundos, columnas, resolucion):
    archivo = archivo.resolve(strict=True)
    if not archivo.is_file():
        raise ValueError("Indica un archivo de imagen o video.")
    ancho, alto, foto = analizar(archivo)
    estatica = foto and not animar
    medidas = dimensiones(ancho, alto, columnas, foto, animar, resolucion)
    repeticiones = segundos * FPS if animar else 1
    extensiones = (".png", ".txt") if estatica else (".mp4",)
    nombres = [archivo.with_name(archivo.stem + "_ascii" + ext) for ext in extensiones]
    for destino in nombres:
        if destino.exists():
            raise ValueError(f"Ya existe {destino}. Renómbralo antes de continuar.")

    w, h, nx, ny = medidas
    print(f"{archivo.name} -> {w}x{h} ({nx} columnas x {ny} filas)", flush=True)
    with TemporaryDirectory(dir=archivo.parent, prefix=".ascii-") as carpeta:
        temporales = [Path(carpeta) / destino.name for destino in nombres]
        renderizar(archivo, temporales[0], medidas, foto, repeticiones,
                   texto=temporales[1] if estatica else None)
        for temporal, destino in zip(temporales, nombres):
            temporal.rename(destino)
            print(f"Listo: {destino}")


def preguntar_resolucion():
    print("Resolución: 720, 1080, 1440 (celular) o 2160 (4K). Enter = automática, la más fina.")
    while True:
        try:
            respuesta = input("> ").strip()
        except EOFError:
            return None
        if not respuesta:
            return None
        if respuesta in map(str, RESOLUCIONES):
            return int(respuesta)
        print("Escribe 720, 1080, 1440 o 2160, o pulsa Enter.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archivo", type=Path, help="Foto o video local")
    cli.add_argument("--animar", action="store_true", help="Crear un MP4 a partir de una foto")
    cli.add_argument("--segundos", type=int, default=10, help="Duración de la foto animada (1 a 600)")
    cli.add_argument("--columnas", type=int, help="Menos columnas dan letras más grandes")
    cli.add_argument("--resolucion", type=int, choices=RESOLUCIONES,
                     help="Píxeles del lado corto. 1440 va bien en celulares")
    args = cli.parse_args()
    if not 1 <= args.segundos <= 600:
        cli.error("La duración debe estar entre 1 y 600 segundos.")
    # Quien arrastra un archivo no puede escribir opciones.
    if args.resolucion is None and args.columnas is None and sys.stdin.isatty():
        args.resolucion = preguntar_resolucion()
    try:
        convertir(args.archivo, args.animar, args.segundos, args.columnas, args.resolucion)
    except sp.CalledProcessError:
        cli.exit(1, "Error: FFmpeg no pudo procesar el archivo. El motivo aparece arriba.\n")
    except (OSError, ValueError) as error:
        cli.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
