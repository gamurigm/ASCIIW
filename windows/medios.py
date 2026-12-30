"""Inspección de medios y comunicación entre FFmpeg y el motor ASCII."""

import json
import os
import subprocess as sp
from pathlib import Path

MOTOR = Path(__file__).resolve().parents[1] / ("ascii.exe" if os.name == "nt" else "ascii")
FFMPEG = ["ffmpeg", "-nostdin", "-v", "error", "-xerror"]
FPS = 30


def analizar(archivo):
    # Dos cuadros distinguen incluso GIF y WebP animados sin recorrer todo el video.
    datos = json.loads(sp.check_output([
        "ffprobe", "-v", "error", "-select_streams", "V:0", "-read_intervals", "%+#2",
        "-show_entries", "frame=width,height,sample_aspect_ratio:frame_side_data=rotation:stream=nb_frames",
        "-of", "json", archivo,
    ]))
    cuadros = datos.get("frames", [])
    if not cuadros:
        raise ValueError("No se encontró una imagen o pista de video legible.")
    foto = len(cuadros) == 1 and datos["streams"][0].get("nb_frames", "1") == "1"
    cuadro = cuadros[0]
    ancho, alto = cuadro["width"], cuadro["height"]
    num, den = map(int, cuadro.get("sample_aspect_ratio", "1:1").split(":"))
    if num > 0 and den > 0:
        ancho *= num / den
    # El decodificador de FFmpeg ya aplica la rotación de cámara.
    if any(lado.get("rotation", 0) % 180 == 90 for lado in cuadro.get("side_data_list", [])):
        ancho, alto = alto, ancho
    return ancho, alto, foto


def procesar(entrada, motor, salida):
    # Cerrar las copias de las tuberías permite terminar si falla una etapa posterior.
    with (
        sp.Popen(entrada, stdout=sp.PIPE) as lector,
        sp.Popen(motor, stdin=lector.stdout, stdout=sp.PIPE) as dibujo,
    ):
        assert lector.stdout is not None and dibujo.stdout is not None
        lector.stdout.close()
        with dibujo.stdout:
            sp.run(salida, stdin=dibujo.stdout, check=True)
        if dibujo.wait() or lector.wait():
            raise ValueError("La conversión se interrumpió. No se guardó una salida parcial.")


def renderizar(archivo, destino, medidas, foto, repeticiones, *, texto=None):
    if not MOTOR.is_file():
        raise ValueError(f"Falta {MOTOR.name}. " + ("Ejecuta compilar.cmd primero." if os.name == "nt" else "Usa convertir.sh, que lo compila."))
    w, h, nx, ny = medidas
    # Un punto por carácter. El motor dibuja cada uno en 12x18 píxeles.
    filtro = ("" if foto else f"fps={FPS}:eof_action=pass,") + f"scale={nx}:{ny}:flags=area"
    # Lo transparente se dibuja sobre negro. Sin esto aparece el color oculto del archivo.
    filtro += ",format=gbrap,premultiply=inplace=1"
    entrada = [*FFMPEG, "-i", archivo, "-map", "0:V:0", "-an", "-vf", filtro]
    if foto:
        entrada += ["-frames:v", "1"]
    entrada += ["-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"]
    motor = [MOTOR, "--frames", str(nx), str(ny), str(repeticiones if foto else 0)]
    salida = [*FFMPEG, "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
              "-s", f"{nx*12}x{ny*18}", "-r", str(FPS), "-i", "pipe:0", "-an"]
    escala = f"scale={w}:{h}:flags=lanczos"
    if texto is not None:
        motor.append(texto)
        salida += ["-vf", escala + ",setsar=1", "-frames:v", "1", "-update", "1"]
    else:
        salida += ["-stats", "-vf", escala + ":out_color_matrix=bt709,setsar=1",
                   "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "14",
                   "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    procesar(entrada, motor, [*salida, destino])
