<div align="center">

# ASCIIW

**Convierte fotos y videos en arte ASCII con efectos de cine.**

[![Última versión](https://img.shields.io/github/v/release/gamurigm/ASCIIW?color=fbd126&label=versión)](https://github.com/gamurigm/ASCIIW/releases/latest)
[![Android](https://img.shields.io/badge/Android-10%2B-3ddc84?logo=android&logoColor=white)](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk)
[![Descargas](https://img.shields.io/github/downloads/gamurigm/ASCIIW/total?label=descargas&color=dc2447)](https://github.com/gamurigm/ASCIIW/releases)

[**Android**](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) · [**En línea**](https://asciiw.vercel.app/) · [Terminal](#terminal) · [Desarrollo](docs/desarrollo.md)

![Cuatro escenas hechas con letras: La Gioconda se descifra, un destello cruza el cielo, la noche estrellada salta al hiperespacio y El grito se vuelve ceniza](docs/galeria/portada.webp)

</div>

- **Catorce efectos en bucle** para dar movimiento a una foto o a un video.
- **Color a tu gusto:** el original, doce paletas o tus propias tintas.
- **PNG en 4K, MP4 o texto.**
- **Tu propio alfabeto:** letras, números, katakana, bloques o lo que escribas.
- **Privado:** todo se procesa en tu dispositivo.

## Editor Pro

Abre **Editor Pro · Línea de tiempo**. Pulsa **+ Clip** para unir videos y fotos en orden o **+ Archivo abierto** para importar el original del editor sencillo. Cada clip nuevo toma los ajustes ASCII actuales. Elige **Original** en el control Imagen del clip para quitar las letras.

- Toca un clip para seleccionarlo. Mueve el cursor y pulsa **Dividir aquí**. Ajusta el inicio en el original, la duración y la velocidad de cada parte. El reloj muestra minutos, segundos y cuadros a 30 fps.
- **+ Capa**, **+ Texto** y **+ Audio** añaden una pista en el cursor. Ajusta su posición y duración. Usa dos dedos o los botones de zoom para ampliar la línea de tiempo.
- Pulsa **Fijar clave**, avanza el cursor y cambia el centro, la escala o la opacidad para animar el clip. Las transiciones entre clips principales superponen hasta medio segundo de imagen y sonido.
- **Original** en la barra de reproducción permite comparar con la pista principal sin efectos. **Exportar** guarda el montaje editado en MP4. La resolución máxima depende del dispositivo. La velocidad también cambia el tono del sonido.

El montaje actual y los archivos importados se guardan en el almacenamiento local de la aplicación. Comprueba que indique **Guardado local** antes de salir. Al borrar los datos de la aplicación se pierde el montaje.

## Efectos

| Descifrado | Desintegración | Cine negro |
| :---: | :---: | :---: |
| ![Letras al azar que forman La Gioconda](docs/galeria/descifrado.webp) | ![El grito se deshace en ceniza](docs/galeria/desintegracion.webp) | ![La joven de la perla en blanco y negro con los labios rojos](docs/galeria/cine-negro.webp) |
| **Destello anamórfico** | **Hiperespacio** | **Cámara 3D** |
| ![Un destello azul cruza el cielo tras el caminante](docs/galeria/anamorfico.webp) | ![La noche estrellada se estira entre estelas](docs/galeria/hiperespacio.webp) | ![La cámara se mueve alrededor de La gran ola](docs/galeria/camara.webp) |

También: Lluvia de letras, Aurora, Pulso carmesí, Glitch prisma, Luciérnagas, Eclipse, Tormenta y Arcoíris.

## Paletas

![La joven de la perla en doce paletas de color](docs/galeria/paletas.webp)

Se eligen en **Color** y se combinan con cualquier efecto.

## Uso

1. Abre una foto o un video.
2. Ajusta **Letras por fila**: 80 para leer los caracteres, 300 para ver más detalle.
3. Elige un efecto en **Movimiento** y guarda.

En el móvil, pulsa **Ampliar** para ver la imagen o el video a pantalla completa. **Volver** muestra de nuevo los ajustes.

Para dibujar con el dedo o el ratón, pulsa **Pintar**. Prueba **Prisma** con **Espejo** para dibujar dos alas de colores con un solo gesto. Para retocar una celda, acerca la imagen con **Ver letras** antes de pintar y elige **1 letra**.

**Listo** te devuelve al editor. El último archivo y sus trazos se guardan en el dispositivo. Exporta el resultado antes de abrir otro archivo, que sustituirá el proyecto actual.

En el móvil, separa dos dedos para acercarte y arrastra para moverte. Desliza la barra bajo la vista para ajustar el espacio del panel.

El editor conserva la pista de audio compatible con MP4. Desmarca **Conservar audio original** para silenciar el video. **Máxima calidad** elimina el objetivo de 2 GB y puede ocupar más espacio.

En Android, guarda un video y pulsa **Usar último video guardado como fondo**. Confirma en el selector del sistema. El fondo se reproduce en silencio y necesita que conserves ese video en la Galería.

![Editor de ASCIIW con sus controles y la escena de ejemplo](docs/capturas/editor.png)

## Instalación

### Android

Instala [ASCIIW.apk](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW.apk) en Android 10 o superior. No pide permiso de Internet y guarda en **Galería → ASCIIW**.

### Web

Úsalo directamente en [asciiw.vercel.app](https://asciiw.vercel.app/) e instálalo como **PWA** desde Chrome o Edge sin ejecutar nada. También funciona sin conexión después de la primera carga.

Descomprime [ASCIIW-web.zip](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-web.zip) y abre `index.html` en Chrome, en Windows, Linux o macOS. No necesita servidor.

Para instalar la **PWA** desde el proyecto, ejecuta `npm run pwa` y abre [ASCIIW en este equipo](http://127.0.0.1:4173/) en Chrome o Edge. Pulsa **Instalar** cuando aparezca o usa el menú del navegador. La primera carga guarda el editor para usarlo sin conexión.

### Windows

Ejecuta [ASCIIW-setup.exe](https://github.com/gamurigm/ASCIIW/releases/latest/download/ASCIIW-setup.exe) y abre **ASCIIW** desde Inicio. Incluye el editor y usa WebView2. Si falta ese componente, el instalador necesita Internet para descargarlo.

### Terminal

Una herramienta simple para convertir archivos sin abrir el editor y sin sus efectos. Requiere Python 3.10, FFmpeg y un compilador de C++ (en Windows, el de Visual Studio).

En Windows, ejecuta `compilar.cmd` una vez y arrastra un archivo sobre `convertir.cmd`, o escribe:

```powershell
.\convertir.cmd "retrato.jpg" --columnas 90
.\live.cmd "paisaje.png" --segundos 12 --resolucion 1440
```

En Linux y macOS:

```sh
./convertir.sh "retrato.jpg" --columnas 90
./convertir.sh "paisaje.png" --animar --segundos 12 --resolucion 1440
```

> [!NOTE]
> El conversor de terminal crea MP4 sin audio.

## Desarrollo

```powershell
npm ci
npm run build
npm test
```

La [guía de desarrollo](docs/desarrollo.md) explica la estructura, cómo añadir un efecto y cómo generar el APK.

## Créditos

[Mediabunny](https://github.com/Vanilagy/mediabunny) ([MPL 2.0](web/MPL-2.0.txt)), de Vanilagy. Fuentes [Dela Gothic One](web/fuentes/OFL-delagothicone.txt) y [Zen Kaku Gothic New](web/fuentes/OFL-zenkakugothicnew.txt) (OFL).

La galería usa obras de dominio público de Leonardo da Vinci, Munch, Vermeer, Friedrich, Van Gogh y Hokusai, tomadas de Wikimedia Commons.
