#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#include <gdiplus.h>
#include <fcntl.h>
#include <io.h>
#pragma comment(lib, "gdiplus.lib")
#pragma comment(lib, "user32.lib")
#pragma comment(lib, "advapi32.lib")
using namespace Gdiplus;
#else
#include "letras.h"
using BYTE = unsigned char;
#endif
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <vector>
#include <fstream>
#include <iostream>
#include <iterator>
#include <stdexcept>
#include <string>
#include <string_view>

constexpr int width = 3840, height = 2160;
constexpr int cellW = 8, cellH = 12;
constexpr int cols = width / cellW, rows = height / cellH;
constexpr std::wstring_view ramp = L" .:!|/()1IL7TFJYZXCVU2536P9KOAD8QGHNBR%MW#@";
static_assert(cols * cellW == width && rows * cellH == height);

void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}

int glyph(int r, int g, int b, unsigned cell) {
    // Variar caracteres por celda sin introducir parpadeo entre fotogramas.
    unsigned hash = (cell ^ (cell >> 7)) * 2654435769u;
    int light = (299*r + 587*g + 114*b) / 1000;
    int offset = int(hash >> 28) - 8;
    return std::clamp(light + offset, 0, 255) * int(ramp.size()) / 256;
}

float fraction(float x) { return x - std::floor(x); }

float randomColumn(unsigned x) {
    x *= 2654435769u;
    x ^= x >> 16;
    return ((x * 2246822519u) >> 8) / 16777216.f;
}

// Un numero entero de recorridos por columna cierra el bucle sin duplicar el inicio.
void animate(int x, int y, int nx, int ny, float t, int& symbol, int ink[]) {
    float phase = fraction((1 + int(2 * randomColumn(x+77))) * t
                           + randomColumn(x+811) - y / (ny * 1.22f));
    float tail = std::max(0.f, 1 - phase * 6);
    tail *= tail * std::min(1.f, phase * 90);
    float head = std::max(0.f, 1 - std::abs(phase * 70 - 1));
    float wave = fraction(t - .32f*x/nx - .62f*y/ny);
    float shine = std::max(0.f, 1 - std::abs(wave*9 - 4.5f));
    if (head > .18f) symbol = 16 + int(26 * randomColumn(y*nx+x+19));
    const int glow[] = {8, 93, 115};
    for (int k = 0; k < 3; ++k) {
        float light = glow[k] * tail + 151 * head;
        ink[k] = std::min(255, int(ink[k] * (.92f + .23f*shine) + light));
    }
}

// repeat = 0 lee un video. Una foto se lee una vez y se reutiliza en memoria.
template<bool legacy>
void video(int nx, int ny, int repeat, const std::filesystem::path::value_type* textPath = nullptr) {
    check(nx > 0 && nx <= 640 && ny > 0 && ny <= 640 && nx*ny <= 120000 &&
          repeat >= 0 && repeat <= 18000, "Dimensiones o duracion fuera de rango.");
    constexpr int tileW = legacy ? cellW : 12, tileH = legacy ? cellH : 18;
    const int stride = nx*tileW;
    std::ofstream txt;
    if (textPath) {
        txt.open(textPath, std::ios::binary);
        check(txt.is_open(), "No se pudo crear el texto ASCII.");
    }
    BYTE masks[ramp.size()][tileH][tileW]{};
#ifdef _WIN32
    check(_setmode(_fileno(stdin), _O_BINARY) != -1 &&
          _setmode(_fileno(stdout), _O_BINARY) != -1, "Error de flujo binario.");
    // Rasterizar cada caracter una sola vez para todo el video.
    Font font(L"Lucida Console", tileH == 12 ? 13.f : 18.f, FontStyleBold, UnitPixel);
    check(font.GetLastStatus() == Ok, "Falta la fuente Lucida Console.");
    SolidBrush white(Color(255,255,255));
    for (int i = 0; i < int(ramp.size()); ++i) {
        Bitmap tile(tileW, tileH);
        {
            Graphics g(&tile);
            g.Clear(Color(0,0,0));
            g.SetTextRenderingHint(TextRenderingHintAntiAliasGridFit);
            check(g.DrawString(&ramp[i], 1, &font, PointF(0,0),
                               StringFormat::GenericTypographic(), &white) == Ok,
                  "Error al preparar la fuente.");
        }
        for (int y = 0; y < tileH; ++y)
            for (int x = 0; x < tileW; ++x) {
                Color c;
                check(tile.GetPixel(x, y, &c) == Ok, "Error al leer la fuente.");
                masks[i][y][x] = c.GetR();
            }
    }
#else
    static_assert(!legacy && std::size(letras) == ramp.size());
    for (int i = 0; i < int(ramp.size()); ++i)
        for (int k = 0; k < tileW*tileH; ++k) {
            const char c = letras[i][k];
            masks[i][k/tileW][k%tileW] = BYTE((c <= '9' ? c - '0' : c - 'a' + 10) * 17);
        }
#endif
    std::vector<BYTE> input(nx*ny*3), frame(stride*ny*tileH*3);
    int count = 0;
    while (!repeat || count < repeat) {
        if (!repeat || !count) {
            size_t n = fread(input.data(), 1, input.size(), stdin);
            if (!n) break;
            check(n == input.size(), "Fotograma incompleto.");
        }
        #pragma omp parallel for if(!textPath && nx*ny > 6000) num_threads(4)
        for (int i = 0; i < nx*ny; ++i) {
            const BYTE* rgb = input.data() + i*3;
            int symbol = glyph(rgb[0], rgb[1], rgb[2], i);
            int peak = std::max({legacy ? 116 : 125, int(rgb[0]), int(rgb[1]), int(rgb[2])});
            // Solo el modo clasico colorea entre los trazos. El resto son letras sobre negro.
            int base[3], ink[3];
            for (int k = 0; k < 3; ++k) {
                base[k] = legacy ? rgb[k] * 3 / 8 : 0;
                ink[k] = rgb[k]*255/peak;
            }
            if (repeat > 1) animate(i%nx, i/nx, nx, ny, float(count)/repeat, symbol, ink);
            if (textPath) {
                txt.put(char(ramp[symbol]));
                if ((i+1)%nx == 0) txt.put('\n');
            }
            int start = (i/nx*tileH*stride + i%nx*tileW)*3;
            for (int y = 0; y < tileH; ++y) {
                BYTE* out = frame.data() + start + y*stride*3;
                for (BYTE alpha : masks[symbol][y])
                    for (int k = 0; k < 3; ++k)
                        *out++ = BYTE(base[k] + alpha * (ink[k]-base[k]) / 255);
            }
        }
        check(fwrite(frame.data(), 1, frame.size(), stdout) == frame.size(),
              "Error al enviar el fotograma.");
        ++count;
    }
    check(count && !ferror(stdin) && fflush(stdout) == 0, "Error de video.");
    if (textPath) {
        txt.close();
        check(!txt.fail(), "No se pudo guardar el texto ASCII.");
    }
    std::cerr << count << " fotogramas ASCII procesados.\n";
}

#ifdef _WIN32
void render(const wchar_t* path) {
    Bitmap source(path);
    check(source.GetLastStatus() == Ok, "No se pudo abrir la imagen.");
    const int w = source.GetWidth(), h = source.GetHeight();
    // Recorte centrado con la misma proporcion que la salida.
    const double scale = std::min(double(w) / width, double(h) / height);
    const int cw = std::max(1, int(width * scale + 0.5));
    const int ch = std::max(1, int(height * scale + 0.5));
    Bitmap samples(cols, rows);
    {
        Graphics g(&samples);
        g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
        check(g.DrawImage(&source, Rect(0, 0, cols, rows), (w-cw)/2, (h-ch)/2,
                          cw, ch, UnitPixel) == Ok, "Error al reducir la imagen.");
    }

    Bitmap output(width, height, PixelFormat24bppRGB);
    std::ofstream txt("fondo_ascii.txt", std::ios::binary);
    check(txt.is_open(), "No se pudo crear fondo_ascii.txt.");
    {
        Graphics g(&output);
        g.Clear(Color(0, 0, 0));
        g.SetTextRenderingHint(TextRenderingHintAntiAliasGridFit);
        Font font(L"Lucida Console", 12, FontStyleBold, UnitPixel);
        check(font.GetLastStatus() == Ok, "Falta la fuente Lucida Console.");
        SolidBrush ink(Color(255, 255, 255));
        for (int y = 0; y < rows; ++y) {
            for (int x = 0; x < cols; ++x) {
                Color c;
                check(samples.GetPixel(x, y, &c) == Ok, "Error al leer el color.");
                int r = c.GetR(), green = c.GetG(), b = c.GetB();
                const wchar_t symbol = ramp[glyph(r, green, b, y*cols+x)];
                txt.put(static_cast<char>(symbol));
                if (symbol == L' ') continue;
                // Compensar el espacio negro entre los trazos sin cambiar el tono.
                const float gain = std::min(2.2f, 255.f / std::max({r, green, b}));
                ink.SetColor(Color(BYTE(r*gain), BYTE(green*gain), BYTE(b*gain)));
                check(g.DrawString(&symbol, 1, &font, PointF(float(x*cellW), float(y*cellH)),
                                   StringFormat::GenericTypographic(), &ink) == Ok,
                      "Error al dibujar el texto.");
            }
            txt.put('\n');
        }
    }
    txt.close();
    check(!txt.fail(), "Error al guardar el texto.");
    const CLSID png = {0x557cf406,0x1a04,0x11d3,{0x9a,0x73,0,0,0xf8,0x1e,0xf3,0x2e}};
    check(output.Save(L"fondo_ascii_4k.png", &png) == Ok, "Error al guardar el PNG.");
    std::cout << "Listos fondo_ascii_4k.png (3840x2160) y fondo_ascii.txt (480x180)\n";
}

std::wstring desktopWallpaper() {
    // LiteWallpaper registra una imagen por monitor y conserva el fondo global.
    struct {
        BYTE header[24];
        wchar_t path[512];
    } cache{};
    DWORD size = sizeof(cache);
    if (RegGetValueW(HKEY_CURRENT_USER, L"Control Panel\\Desktop",
                     L"TranscodedImageCache_000", RRF_RT_REG_BINARY, nullptr,
                     &cache, &size) == ERROR_SUCCESS && size > sizeof(cache.header)
        && wmemchr(cache.path, 0, std::size(cache.path))
        && GetFileAttributesW(cache.path) != INVALID_FILE_ATTRIBUTES)
        return cache.path;

    wchar_t wallpaper[MAX_PATH]{};
    check(SystemParametersInfoW(SPI_GETDESKWALLPAPER, MAX_PATH, wallpaper, 0)
          && wallpaper[0], "No se encontro el fondo. Indica una imagen.");
    return wallpaper;
}

int wmain(int argc, wchar_t** argv) {
    GdiplusStartupInput input;
    ULONG_PTR token;
    if (GdiplusStartup(&token, &input, nullptr) != Ok) return 1;
    int result = 0;
    try {
        if (argc == 2 && std::wstring_view(argv[1]) == L"--video") {
            video<true>(cols, rows, 0);
        } else if (argc >= 2 && std::wstring_view(argv[1]) == L"--frames") {
            check(argc == 5 || argc == 6, "Uso: --frames columnas filas repeticiones [texto]");
            video<false>(std::stoi(argv[2]), std::stoi(argv[3]), std::stoi(argv[4]),
                         argc == 6 ? argv[5] : nullptr);
        } else {
            const std::wstring path = argc > 1 ? argv[1] : desktopWallpaper();
            std::wcout << L"Imagen: " << path << L'\n';
            render(path.c_str());
        }
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        result = 1;
    }
    GdiplusShutdown(token);
    return result;
}
#else
int main(int argc, char** argv) {
    try {
        check((argc == 5 || argc == 6) && std::string_view(argv[1]) == "--frames",
              "Uso: --frames columnas filas repeticiones [texto]");
        video<false>(std::stoi(argv[2]), std::stoi(argv[3]), std::stoi(argv[4]),
                     argc == 6 ? argv[5] : nullptr);
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
}
#endif
