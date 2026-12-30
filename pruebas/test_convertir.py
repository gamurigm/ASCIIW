import json
import math
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


def comprobar_salida(archivo, proporcion):
    datos = subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", archivo])
    (video,) = json.loads(datos)["streams"]
    assert video["codec_type"] == "video"
    assert math.isclose(video["width"] / video["height"], proporcion, rel_tol=0.01)
    return video


def test_convertir():
    proyecto = Path(__file__).resolve().parents[1]
    windows = os.name == "nt"
    convertir = proyecto / ("convertir.cmd" if windows else "convertir.sh")
    animar = [proyecto / "live.cmd"] if windows else [convertir, "--animar"]
    with TemporaryDirectory(prefix="prueba ASCII ") as carpeta:
        ruta = Path(carpeta)
        foto = ruta / "foto vertical.png"
        video = ruta / "video horizontal.mp4"
        generar = ["ffmpeg", "-v", "error", "-f", "lavfi", "-i"]
        subprocess.check_call([*generar, "testsrc2=s=64x96", "-frames:v", "1", foto])
        subprocess.check_call([*generar, "testsrc2=s=128x72:r=30", "-frames:v", "6", video])

        subprocess.check_call([convertir, foto, "--columnas", "32"])
        png = ruta / "foto vertical_ascii.png"
        texto = ruta / "foto vertical_ascii.txt"
        comprobar_salida(png, 2 / 3)
        filas = texto.read_text(encoding="ascii").splitlines()
        assert len(filas) == 32 and all(len(fila) == 32 for fila in filas)
        assert any(fila.strip() for fila in filas)
        anteriores = png.read_bytes(), texto.read_bytes()
        assert subprocess.call([convertir, foto], stdin=subprocess.DEVNULL) != 0
        assert anteriores == (png.read_bytes(), texto.read_bytes())

        alfa = ruta / "transparente.png"
        subprocess.check_call([*generar, "color=red:s=64x64,format=rgba,colorchannelmixer=aa=0", "-frames:v", "1", alfa])
        subprocess.check_call([convertir, alfa], stdin=subprocess.DEVNULL)
        assert not (ruta / "transparente_ascii.txt").read_text(encoding="ascii").strip(" .\n")

        nota = ruta / "nota.txt"
        nota.write_text("hola", encoding="ascii")
        fallo = subprocess.run([convertir, nota], check=False, stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8")
        assert fallo.returncode == 1 and "Command" not in fallo.stderr

        subprocess.check_call([convertir, video], stdin=subprocess.DEVNULL)
        assert int(comprobar_salida(ruta / "video horizontal_ascii.mp4", 16 / 9)["nb_frames"]) == 6

        girado = ruta / "cámara.mp4"
        subprocess.check_call([
            "ffmpeg", "-v", "error", "-display_rotation", "90", "-i", video, "-c", "copy", girado
        ])
        subprocess.check_call([convertir, girado, "--resolucion", "720"])
        assert comprobar_salida(ruta / "cámara_ascii.mp4", 9 / 16)["width"] == 720

        subprocess.check_call([*animar, foto, "--segundos", "1"], stdin=subprocess.DEVNULL)
        animacion = ruta / "foto vertical_ascii.mp4"
        pista = comprobar_salida(animacion, 2 / 3)
        assert pista["avg_frame_rate"] == "30/1" and int(pista["nb_frames"]) == 30
        cuadros = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", animacion, "-vf", "scale=64:96,format=gray", "-f", "rawvideo", "-"
        ])
        tam = 64 * 96
        assert len(cuadros) == 30 * tam
        assert cuadros[:tam] != cuadros[15 * tam:16 * tam]


if __name__ == "__main__":
    test_convertir()
