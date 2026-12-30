# Desarrollo

## Estructura

```text
src/                Editor compartido por web y Android (TypeScript)
├── editor.ts       Punto de entrada: crea los módulos y los une
├── interfaz/       Controles, ajustes, vista previa, panel y botones de guardar
├── motor/          Dibujo con WebGL 2
│   └── efectos/    Un archivo por efecto
├── exportar/       Medidas, PNG, MP4, códecs y lectura de cuadros
├── medios/         Abrir fotos y videos, y recordar el último
└── plataforma/     Guardar y copiar en Android, Claude o el navegador
rust/               Conversión SIMD de píxeles para el PNG
web/                Página lista para abrir, con el JavaScript compilado
src-tauri/          Aplicación de Windows que integra la carpeta web/
android/            App: actividad, Galería y servicio en segundo plano
windows/            Conversor de Python y FFmpeg con motor en C++, también para Linux y macOS
pruebas/            Pruebas de web, Rust y conversor
```

Lo que varía está detrás de una interfaz, para añadir sin tocar el resto:

- **Un efecto:** crea su archivo en [efectos](../src/motor/efectos/) y súmalo a [index.ts](../src/motor/efectos/index.ts). El menú y el sombreador lo toman de ahí. [efecto.ts](../src/motor/efectos/efecto.ts) explica qué puede usar.
- **Una paleta:** añade una línea a [paletas.ts](../src/motor/paletas.ts). El menú la toma de ahí.
- **Un ajuste:** pon el control en [index.html](../web/index.html), y su id y su conversión en [ajustes.ts](../src/interfaz/ajustes.ts). El motor y la exportación reciben un objeto `Ajustes` y no leen la página.
- **Una plataforma:** cumple [plataforma.ts](../src/plataforma/plataforma.ts) y añádela a [index.ts](../src/plataforma/index.ts).
- **Otra forma de leer video:** [cuadros.ts](../src/exportar/cuadros.ts) entrega los cuadros uno a uno. El creador de MP4 no sabe de dónde salen.

## Editor

Usa Node.js 20 o posterior y ejecuta `npm ci`.

| Comando | Qué hace |
| --- | --- |
| `npm run check` | Comprueba los tipos en modo estricto |
| `npm run build` | Comprueba los tipos y genera `web/editor.js` |
| `npm run pwa` | Sirve `web/` solo en este equipo mediante Python 3 |
| `npm run windows` | Compila el editor y empaqueta la aplicación de Windows |
| `npm run format` | Aplica Prettier a `src/` y `web/editor.css` |
| `npm test` | Recompila y ejecuta las pruebas en Chrome. Necesita FFmpeg y FFprobe |
| `npm run wasm` | Compila `rust/png.rs`. Necesita `rustup target add wasm32-unknown-unknown` |

Incluye `web/editor.js` en el mismo commit que los cambios de TypeScript: la página se abre directamente desde el disco.

- **Video:** Mediabunny y WebCodecs leen los cuadros en secuencia. Si no pueden, se usa el reproductor del navegador. El control admite hasta 840 letras por fila y empieza en 528. El MP4 reserva al menos 4 píxeles de ancho por letra, así que un video de 720 píxeles de ancho admite 180 letras por fila. La pista de audio compatible se copia sin recodificar. Android escribe los bloques directamente en MediaStore y completa el índice antes de publicar el archivo. En modo equilibrado se ajusta la tasa de bits para intentar mantener el video por debajo de 2 GB. Máxima calidad elimina ese objetivo y conserva los topes de 55 Mbps por hardware y 240 Mbps por software.
- **PNG:** En automático, cada letra es la mayor que cabe en 4319 píxeles de ancho y 50 megapíxeles, hasta 80 × 120. WebGL escribe en la memoria de WebAssembly y Rust convierte cada franja a RGB. Sin SIMD se usa TypeScript. La prueba compara los bytes de ambas rutas.

## PWA local

Abre [http://127.0.0.1:4173/](http://127.0.0.1:4173/) después de ejecutar `npm run pwa`. Detén el servidor con Ctrl+C. Para instalar la PWA utiliza siempre la misma dirección y puerto. El ZIP abierto por doble clic funciona sin registrar el servicio de caché.

Si cambia algún archivo de `web/`, `npm test` falla y dice qué revisión poner en `web/sw.js`: sin eso, quien instaló la web se queda con la versión anterior. Si añades archivos necesarios para el editor, inclúyelos en `recursos`. Cierra las ventanas de la versión anterior para que se active la nueva.

## Windows

Para compilar se necesitan Rust con el destino MSVC, las herramientas de C++ de Visual Studio y el SDK de Windows. Ejecuta `npm ci` y después `npm run windows` desde la raíz. Tauri genera el instalador NSIS en `src-tauri/target/release/bundle/nsis/`. La aplicación incorpora los archivos de `web/` y se instala para el usuario actual.

## Android

Ejecuta `npm run build` si cambiaste TypeScript. Después:

```powershell
pwsh -File android/compilar.ps1
```

Necesita PowerShell 7.3, JDK 21, Android SDK 36, Build Tools 36.0.0 y la clave de depuración de Android Studio en `%USERPROFILE%\.android\debug.keystore`. `ANDROID_HOME` y `JAVA_HOME` indican otras rutas. El APK se firma con esa clave de depuración, y cada versión publica su [SHA-256](https://github.com/gamurigm/ASCIIW/releases/latest/download/SHA256SUMS.txt). Guarda una copia de la clave fuera de la PC: sin ella, los celulares que ya tienen la app no aceptan versiones nuevas.

## Conversor

Es una herramienta simple para convertir archivos desde la terminal, aparte del editor. Tiene su propio motor, con un solo efecto y sin paletas ni resplandor. **Está congelado:** solo recibe arreglos. Lo nuevo va en el editor, para no hacerlo dos veces.

### Windows

| Entrada | Lanzador | Salida junto al original |
| --- | --- | --- |
| Foto | `convertir.cmd` | PNG y TXT |
| Foto | `live.cmd` | MP4 en bucle de 10 segundos |
| Video, GIF o WebP animado | Cualquiera | MP4 con el movimiento original |

`--columnas`, `--resolucion` (720, 1080, 1440 o 2160) y `--segundos` (de 1 a 600) cambian los valores automáticos. Los lanzadores no sobrescriben resultados. Usar `ascii.exe` directamente recorta el fondo a 16:9 y sí reemplaza sus archivos.

```powershell
.\compilar.cmd
python -B pruebas/test_convertir.py
```

### Linux y macOS

El editor web se abre en Chrome igual que en Windows. El conversor necesita Python 3.10, FFmpeg y un compilador de C++ (`g++`, o `xcode-select --install` en macOS). Se compila solo la primera vez:

```sh
./convertir.sh retrato.jpg --columnas 90
./convertir.sh paisaje.png --animar --segundos 12
python3 -B pruebas/test_convertir.py
```

Las letras salen de [letras.h](../windows/letras.h), dibujadas con DejaVu Sans Mono, así que no son idénticas a las de Windows. Convertir el fondo de escritorio solo existe en Windows.

## Pruebas y publicación

Con cada push, [GitHub](https://github.com/gamurigm/ASCIIW/actions) ejecuta todas las pruebas en Windows, Linux y macOS, y comprueba que la app compila.

Si tocas `src/motor/`, mira qué se ve distinto. Sin indicar una versión, compara con el último commit:

```sh
npm run build
node pruebas/comparar.cjs v1.8.0
```

Para publicar, sube `versionCode` y `versionName` en [AndroidManifest.xml](../android/AndroidManifest.xml) y `version` en [Cargo.toml](../src-tauri/Cargo.toml), haz push a `main` y espera a que pasen las pruebas. Después:

```powershell
pwsh -File publicar.ps1 -Titulo 'Videos largos' -Notas notas.md
```

Compila a partir del commit, comprueba la firma y sube el APK, el instalador de Windows, el ZIP de la web y sus SHA-256. Se ejecuta en la PC para que la clave de firma no salga de ella. Con `-Ensayo` hace todo menos publicar.
