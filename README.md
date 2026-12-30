<div align="center">

# ASCIIW

**Convierte fotos y videos en arte ASCII. Dale movimiento a una imagen con siete efectos animados.**

[![Última versión](https://img.shields.io/github/v/release/gamurigm/ASCIIW?color=fbd126&label=versión)](https://github.com/gamurigm/ASCIIW/releases/latest)
[![Android](https://img.shields.io/badge/Android-10%2B-3ddc84?logo=android&logoColor=white)](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk)
[![Descargas](https://img.shields.io/github/downloads/gamurigm/ASCIIW/total?label=descargas&color=dc2447)](https://github.com/gamurigm/ASCIIW/releases)
[![Último commit](https://img.shields.io/github/last-commit/gamurigm/ASCIIW?label=actividad)](https://github.com/gamurigm/ASCIIW/commits/main)

[**Descargar APK**](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) · [**Descargar editor web**](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-web.zip) · [Windows](#windows) · [Compilación](#compilación)

![Editor de ASCIIW con un rayo sobre un torii al atardecer, dibujado con letras de colores](docs/capturas/editor.png)

</div>

ASCIIW convierte el brillo de cada zona en un carácter y conserva el color de la escena. Puedes elegir letras, números, katakana, bloques o escribir tu propio alfabeto. Todo se procesa en tu dispositivo, incluso la exportación de video.

## Del archivo al dibujo

1. Abre una foto o un video en el editor.
2. Ajusta **Letras por fila**. Prueba con 80 para distinguir los caracteres o con 300 para recuperar detalles finos.
3. Elige el color original o una tinta. En **Movimiento** selecciona un efecto y ajusta la **Intensidad**. Para una foto, elige un bucle de 5, 10 o 15 segundos.
4. Guarda el resultado como PNG o MP4, o copia el texto para pegarlo en un editor con fuente monoespaciada.

| Efecto en web y Android | Movimiento | Intensidad sugerida |
| --- | --- | --- |
| Luciérnagas | Puntos dorados que se encienden y se apagan lentamente | 35 % |
| Aurora | Ondas violetas y verdes entre los caracteres | 45 % |
| Lluvia de letras | Columnas de símbolos que caen sobre el dibujo | 50 % |
| Pulso carmesí | Un doble anillo rojo ilumina los contornos | 55 % |
| Eclipse | Una sombra circular con una corona de luz en órbita | 60 % |
| Glitch prisma | Franjas con los canales de color desplazados | 65 % |
| Tormenta | Rayos azules que se ramifican por la imagen | 70 % |

Para que los caracteres se distingan en el MP4, el editor web y Android reservan al menos 9 píxeles de ancho por letra. Por ejemplo, un video vertical de 720 píxeles de ancho admite hasta 80 letras por fila. El panel muestra el número que se guardará. Para incluir más letras, aumenta la resolución del video. El PNG conserva la cantidad elegida.

| Letras y números, Aurora | Binario con tinta, Pulso carmesí | Bloques, Luciérnagas |
| :---: | :---: | :---: |
| ![Letras en el editor móvil](docs/capturas/movil.png) | ![Ceros y unos en color carmesí](docs/capturas/binario.png) | ![Escena con bloques de color](docs/capturas/bloques.png) |

*Capturas del editor web en Chrome con la escena de ejemplo incluida. Las tres vistas móviles muestran el mismo dibujo.*

## Elige tu plataforma

### Android

Descarga [ASCIIW.apk](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) en Android 10 o superior. Abre el archivo para instalarlo. El APK está firmado con una clave de depuración para instalación directa. Puedes comparar su [SHA-256](https://github.com/gamurigm/ASCIIW/releases/latest/download/SHA256SUMS.txt) con el archivo descargado.

Las exportaciones aparecen en **Galería → ASCIIW**. El video sigue procesándose con la pantalla apagada. Si quitas la app de Recientes, la exportación se cancela. La app recuerda el último archivo y los ajustes en el dispositivo y funciona sin permiso de Internet.

### Web

Descomprime [ASCIIW-web.zip](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-web.zip) y abre `index.html` con un navegador actualizado. Conserva todos los archivos y la carpeta de fuentes en su ubicación original. Para servirlo desde otro equipo, usa HTTPS.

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
| [rust](rust/) | Conversión SIMD de RGBA a filas RGB para PNG y prueba de equivalencia |
| [src](src/) | Código TypeScript del editor compartido por web y Android |
| [web](web/) | HTML, CSS, JavaScript compilado, fuentes, módulo MP4 y prueba de navegador |
| [app](app/) | Aplicación Android, integración con la galería y servicio en segundo plano |
| [windows](windows/) | Lanzador y dimensiones en `convertir.py`, FFmpeg en `medios.py` y motor en `ascii.cpp` |

### Editor compartido

Puedes abrir `web/index.html` sin instalar Node.js. Para modificar el editor usa Node.js 20 o posterior con npm. Desde la raíz del repositorio ejecuta `npm ci` para instalar las versiones de desarrollo fijadas en `package-lock.json`.

Edita [editor.ts](src/editor.ts) para cambiar los controles y la vista previa. [motor.ts](src/motor.ts) dibuja los caracteres con WebGL. [png.ts](src/png.ts) y [mp4.ts](src/mp4.ts) generan los archivos. [guardar.ts](src/guardar.ts) elige el destino y [memoria.ts](src/memoria.ts) recupera el último archivo abierto.

- `npm run check` comprueba los tipos en modo estricto.
- `npm run build` comprueba los tipos y genera `web/editor.js` con esbuild. Incluye ese archivo en el mismo commit que los cambios de TypeScript para mantener la apertura directa desde el disco.
- `npm run format` aplica Prettier al código de `src/` y a `web/editor.css`.
- `npm test` recompila el editor y ejecuta las pruebas de Chrome.

### Aceleración del editor

Los MP4 compatibles se leen en secuencia con Mediabunny y WebCodecs. Si el decodificador no está disponible, el editor usa el reproductor del navegador. El dibujo sigue usando WebGL 2.

Para el PNG, WebGL escribe en la memoria de WebAssembly y Rust convierte cada franja a RGB. Sin SIMD se usa TypeScript. El binario `src/png.wasm` se incluye dentro de `web/editor.js` para funcionar sin servidor. Solo necesitas Rust si modificas `rust/png.rs`. En ese caso ejecuta:

```powershell
rustup target add wasm32-unknown-unknown
npm run wasm
npm test
```

La prueba de píxeles compara los bytes de ambas rutas y mide la conversión de 50 franjas de 4200 × 256. Los tiempos excluyen la compresión y la escritura.

### Android

Si modificaste TypeScript, ejecuta `npm run build` antes de generar el APK.

El APK empaqueta los recursos de `web/`. En Windows usa PowerShell 7.3 o posterior, JDK 21, Android SDK 36, Build Tools 36.0.0 y la clave de depuración de Android Studio en `%USERPROFILE%\.android\debug.keystore`. Puedes indicar el SDK y el JDK mediante `ANDROID_HOME` y `JAVA_HOME`.

```powershell
pwsh -File app/compilar.ps1
```

<details>
<summary>Pruebas locales</summary>

La prueba web usa Chrome, Playwright local, FFmpeg y FFprobe. Ejecuta `npm ci` antes de la primera prueba.

```powershell
.\compilar.cmd
python -B windows/test_convertir.py
npm test
```

</details>

## Créditos

[Mediabunny 1.66.8](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) de Vanilagy se incluye bajo [MPL 2.0](web/MPL-2.0.txt).

[mp4-muxer 5.2.2](web/mp4-muxer.js) de Vanilagy se distribuye bajo MIT. Las fuentes [Dela Gothic One](web/fuentes/OFL-delagothicone.txt) y [Zen Kaku Gothic New](web/fuentes/OFL-zenkakugothicnew.txt) se distribuyen bajo SIL Open Font License.
