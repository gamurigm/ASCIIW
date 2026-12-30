/**
 * Prueba de carga k6 para ASCIIW
 *
 * Simula usuarios navegando la PWA: cargan la página y sus assets estáticos
 * igual que un navegador real haría en la primera visita (sin caché).
 *
 * Ataca el balanceador de despliegue/, que registra cada petición; se ve en
 * vivo con despliegue/visitas.sh carga. Los pasos están en despliegue/LEEME.md.
 *
 * Uso:
 *   k6 run pruebas/k6_web.js                                       (sin límite)
 *   k6 run --env BASE_URL=http://127.0.0.1:8080 pruebas/k6_web.js  (con límite: da 429)
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ── Configuración ────────────────────────────────────────────────────────────

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:8090';

// k6 no pide compresión por su cuenta; un navegador sí.
const NAVEGADOR = { headers: { 'Accept-Encoding': 'gzip, deflate, br' } };

// Métricas personalizadas
const tasaErrores   = new Rate('tasa_errores');
const latenciaTotal = new Trend('latencia_carga_pagina_ms', true);

// Escenario: rampa suave → pico → bajada
export const options = {
  stages: [
    { duration: '30s', target: 10 },   // calentamiento: sube a 10 usuarios
    { duration: '1m',  target: 25 },   // carga sostenida: 25 usuarios
    { duration: '30s', target: 50 },   // pico: 50 usuarios simultáneos
    { duration: '30s', target: 0  },   // bajada
  ],
  thresholds: {
    // El 95 % de las peticiones debe responder en menos de 500 ms
    http_req_duration: ['p(95)<500'],
    // Menos del 1 % de errores HTTP
    tasa_errores: ['rate<0.01'],
  },
};

// ── Assets de la PWA ─────────────────────────────────────────────────────────

// Lista de rutas que un navegador descarga en la primera visita.
// Refleja lo que index.html enlaza directamente.
const ASSETS = [
  '/',
  '/editor.css',
  '/editor.js',
  '/manifest.webmanifest',
  '/sw.js',
  '/icono-192.png',
  '/icono-512.png',
  '/icono-adaptable.png',
  '/fuentes/dela-400.woff2',
  '/fuentes/zen-500.woff2',
  '/fuentes/zen-700.woff2',
  '/fuentes/zen-900.woff2',
];

// ── Escenario de usuario ──────────────────────────────────────────────────────

export default function () {
  const inicio = Date.now();

  group('primera visita', () => {

    // 1. Página principal
    group('index.html', () => {
      const res = http.get(`${BASE_URL}/`, {
        ...NAVEGADOR,
        tags: { recurso: 'html' },
      });

      const ok = check(res, {
        'status 200':          r => r.status === 200,
        'tiene <title>ASCIIW': r => (r.body || '').includes('<title>ASCIIW'),
        'carga < 300 ms':      r => r.timings.duration < 300,
      });
      tasaErrores.add(!ok);
    });

    // 2. Assets en paralelo (igual que un navegador los pide)
    group('assets estaticos', () => {
      const urls = ASSETS.slice(1).map(ruta => `${BASE_URL}${ruta}`);
      const respuestas = http.batch(urls.map(url => ['GET', url, null, NAVEGADOR]));

      respuestas.forEach((res, i) => {
        const ruta = ASSETS.slice(1)[i];
        const ok = check(res, {
          [`${ruta} status 200`]:    r => r.status === 200,
          [`${ruta} carga < 500 ms`]: r => r.timings.duration < 500,
        });
        tasaErrores.add(!ok);
      });
    });

  });

  latenciaTotal.add(Date.now() - inicio);

  // Pausa entre 1 y 3 segundos: simula que el usuario abrió la app y la usa
  sleep(1 + Math.random() * 2);
}
