<div align="center">

# ASCIIW

**Convierte fotos y videos en arte ASCII. Dale movimiento a una imagen con lluvia de letras.**

[![Última versión](https://img.shields.io/github/v/release/gamurigm/ASCIIW?color=fbd126&label=versión)](https://github.com/gamurigm/ASCIIW/releases/latest)
[![Android](https://img.shields.io/badge/Android-10%2B-3ddc84?logo=android&logoColor=white)](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk)
[![Descargas](https://img.shields.io/github/downloads/gamurigm/ASCIIW/total?label=descargas&color=dc2447)](https://github.com/gamurigm/ASCIIW/releases)
[![Último commit](https://img.shields.io/github/last-commit/gamurigm/ASCIIW?label=actividad)](https://github.com/gamurigm/ASCIIW/commits/main)

[**Descargar APK**](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) · [**Descargar editor web**](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-web.zip) · [Windows](#windows) · [Compilación](#compilación)

![Editor de ASCIIW con un torii al atardecer dibujado con letras de colores](docs/capturas/editor.png)

</div>

ASCIIW convierte el brillo de cada zona en un carácter y conserva el color de la escena. Puedes elegir letras, números, katakana, bloques o escribir tu propio alfabeto. Todo se procesa en tu dispositivo, incluso la exportación de video.

## Del archivo al dibujo

1. Abre una foto o un video en el editor.
2. Ajusta **Letras por fila**. Prueba con 80 para distinguir los caracteres o con 300 para recuperar detalles finos.
3. Elige el color original o una tinta. Para animar una foto, activa **Lluvia de letras** y elige 5, 10 o 15 segundos.
4. Guarda el resultado como PNG o MP4, o copia el texto para pegarlo en un editor con fuente monoespaciada.

Para que los caracteres se distingan en el MP4, el editor web y Android reservan al menos 9 píxeles de ancho por letra. Por ejemplo, un video vertical de 720 píxeles de ancho admite hasta 80 letras por fila. El panel muestra el número que se guardará. Para incluir más letras, aumenta la resolución del video. El PNG conserva la cantidad elegida.

| Letras y números | Binario con tinta | Bloques |
| :---: | :---: | :---: |
| ![Letras en el editor móvil](docs/capturas/movil.png) | ![Ceros y unos en color carmesí](docs/capturas/binario.png) | ![Escena con bloques de color](docs/capturas/bloques.png) |

*Capturas del editor web en Chrome con la escena de ejemplo incluida. Las tres vistas móviles muestran el mismo dibujo.*

## Elige tu plataforma

### Android

Descarga [ASCIIW.apk](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) en Android 10 o superior. Abre el archivo para instalarlo. El APK está firmado con una clave de depuración para instalación directa. Puedes comparar su [SHA-256](https://github.com/gamurigm/ASCIIW/releases/latest/download/SHA256SUMS.txt) con el archivo descargado.

Las exportaciones aparecen en **Galería → ASCIIW**. El video sigue procesándose con la pantalla apagada. Si quitas la app de Recientes, la exportación se cancela. La app recuerda el último archivo y los ajustes en el dispositivo y funciona sin permiso de Internet.

### Web

Descomprime [ASCIIW-web.zip](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-web.zip) y abre `index.html` con un navegador actualizado. Mantén juntos el HTML, las fuentes y el módulo de video. Para servirlo desde otro equipo, usa HTTPS.

El editor web y Android exportan hasta 60 segundos por video. La resolución disponible depende del dispositivo y del soporte de WebCodecs. Los MP4 de todas las versiones se guardan **sin audio**.

### Windows

Descarga el [código fuente](https://github.com/gamurigm/ASCIIW/archive/refs/heads/main.zip) y descomprímelo. Necesitas Python 3.10 o superior, FFmpeg y FFprobe en el PATH y Visual Studio con las herramientas de C++ para escritorio. Ejecuta `compilar.cmd` una vez y arrastra un archivo sobre el lanzador.

| Entrada | Lanzador | Salida junto al original |
| --- | --- | --- |
| Foto | `convertir.cmd` | PNG y TXT |
| Foto | `live.cmd` | MP4 en bucle de 10 segundos |
| Video, GIF o WebP animado | Cualquiera | MP4 con el movimiento original |

Pulsa Enter para usar el ajuste automático o elige 720, 1080, 1440 o 2160. Los lanzadores respetan la orientación, añaden `_ascii` al nombre y evitan sobrescribir resultados. Usa los lanzadores para conservar el encuadre. El modo clásico de `ascii.exe` recorta el fondo a 16:9 y reemplaza sus archivos de salida.

También puedes ajustar la duración de la foto animada entre 1 y 600 segundos y el número de columnas desde PowerShell.

```powershell
.\convertir.cmd "retrato.jpg" --columnas 90
.\live.cmd "paisaje.png" --segundos 12 --resolucion 1440
.\convertir.cmd "mi viaje.mp4" --resolucion 1080
```

## Compilación

| Directorio | Contenido |
| --- | --- |
| [web](web/) | Editor, renderizado y exportación local de MP4 |
| [app](app/) | Aplicación Android, integración con la galería y servicio en segundo plano |
| [windows](windows/) | Motor C++ y conversión con Python y FFmpeg |

El APK empaqueta los recursos de `web/`. En Windows usa PowerShell 7.3 o posterior, JDK 21, Android SDK 36, Build Tools 36.0.0 y la clave de depuración de Android Studio en `%USERPROFILE%\.android\debug.keystore`. Puedes indicar el SDK y el JDK mediante `ANDROID_HOME` y `JAVA_HOME`.

```powershell
pwsh -File app/compilar.ps1
```

<details>
<summary>Pruebas locales</summary>

La prueba web usa Chrome, Playwright instalado globalmente con npm, FFmpeg y FFprobe.

```powershell
.\compilar.cmd
python -B windows/test_convertir.py
node web/test_web.js
```

</details>

## Créditos

[mp4-muxer 5.2.2](web/mp4-muxer.js) de Vanilagy se distribuye bajo MIT. Las fuentes [Dela Gothic One](web/fuentes/OFL-delagothicone.txt) y [Zen Kaku Gothic New](web/fuentes/OFL-zenkakugothicnew.txt) se distribuyen bajo SIL Open Font License.
