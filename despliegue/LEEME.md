# Red local con balanceador y visitas

Este directorio levanta ASCIIW en este equipo con Docker Compose:

- **Balanceador Nginx** en `http://localhost:8080/` que reparte las peticiones entre tres réplicas estáticas.
- **Tres réplicas** Nginx sin privilegios, solo accesibles desde la red interna de Docker.
- **Registro de visitas** en formato combinado dentro del volumen `asciiw_registros`.
- **GoAccess** como panel TUI para consultar visitas, páginas, navegadores, sistemas y países.

## Uso diario

Desde una terminal de Ubuntu/WSL:

```bash
cd /mnt/c/Users/GABI/Documents/ASCIIW/despliegue
docker compose up -d --build
```

Abre [http://localhost:8080/](http://localhost:8080/) en el navegador. El puerto queda publicado solo en `127.0.0.1` por defecto.

Para ver las visitas en la terminal:

```bash
./visitas.sh
```

Dentro de GoAccess: `q` sale, `?` muestra la ayuda y las flechas o `Tab` cambian de panel. Las visitas únicas aparecen en **Unique Visitors** del panel inicial.

Para detener la red:

```bash
docker compose down
```

Los registros se conservan en el volumen `asciiw_registros`. Para borrarlos también: `docker compose down -v`.

## Comprobar el reparto

Con el balanceador levantado:

```bash
for i in $(seq 1 6); do
  curl -sS -o /dev/null -D - "http://127.0.0.1:8080/?debug=1" | grep -i '^x-replica'
done
```

La cabecera `X-Replica` solo se envía si se pide `?debug=1` y sirve para comprobar qué réplica atendió. No es necesaria para usar la web.

## Prueba de carga con k6

Con la red levantada, abre `./visitas.sh carga` en una terminal de Ubuntu/WSL y lanza k6 en otra de Windows, desde la raíz del repositorio:

```powershell
k6 run pruebas/k6_web.js
```

k6 entra por `http://127.0.0.1:8090`, que pasa por el mismo balanceador, las mismas réplicas que `:8080`, pero sin el límite de peticiones por IP y con su propio registro (`carga.log`), para no mezclar la carga con las visitas. Ese puerto solo se publica en este equipo, también cuando `:8080` está abierto a la LAN.

Para comprobar el límite, apunta k6 a `:8080`: cuando supere 50 peticiones por segundo verás respuestas `429`. Esas peticiones sí quedan en el registro de visitas.

```powershell
k6 run --env BASE_URL=http://127.0.0.1:8080 pruebas/k6_web.js
```

Todas las peticiones de k6 salen de la misma IP, así que GoAccess las cuenta como un solo visitante único. Para vaciar su registro:

```bash
docker compose exec lb sh -c ': > /registros/carga.log'
```

Desde Windows, con unos 200 usuarios empiezan los `connection refused`: es el puente entre Windows y WSL, no Nginx. Para medir más allá, ejecuta k6 dentro de la red de Docker:

```bash
docker run --rm -i --network asciiw-red_borde grafana/k6 run \
  --env BASE_URL=http://lb:8090 -s 5s:400 -s 30s:400 - < ../pruebas/k6_web.js
```

## Abrir a la LAN

Por defecto solo escucha en este equipo. Para abrirlo a la red local:

```bash
ASCIIW_ENLACE=0.0.0.0 docker compose up -d
```

En WSL2 con red NAT, además hay que permitir el acceso desde Windows a la IP de WSL (regla de firewall y `netsh interface portproxy`) o activar el modo de red reflejado de WSL (`networkingMode=mirrored` en `%USERPROFILE%\.wslconfig`, seguido de `wsl --shutdown`). Con el modo reflejado los clientes de la LAN conservan su IP real en el registro; con `portproxy` puede verse la IP de la puerta de enlace y contar menos visitantes únicos.

No hay HTTPS en este montaje local/LAN. Si se publica fuera de la red local, hay que poner TLS delante (por ejemplo Caddy o Nginx con Let's Encrypt) y añadir HSTS. La web es pública y estática: no hay autenticación de usuarios.

## Seguridad incluida

- Solo el balanceador publica puerto; las réplicas no tienen puertos publicados y viven en una red Docker interna (`internal: true`).
- Contenedores sin privilegios, sistema de archivos de solo lectura, `tmpfs` para temporales, todas las capacidades eliminadas y `no-new-privileges`.
- Límite de peticiones por IP en `:8080`: 50 por segundo con ráfaga de 250 y 100 conexiones simultáneas; responde `429` al excederlo. Deja entrar a unas 10 personas a la vez desde la misma IP.
- Solo se permiten `GET` y `HEAD`; cualquier otro método responde `405`.
- Cabeceras de seguridad: CSP estricta, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP` y `CORP`.
- Sin listado de directorios ni acceso a archivos ocultos; se ocultan cabeceras del servidor de atrás y la versión de Nginx.
- Límites de tiempo de conexión y cuerpo máximo de 1 MiB; compresión gzip para recursos de texto.
- Los registros de visitas se leen en modo solo lectura desde GoAccess.
- La cabecera `X-Replica` solo se activa con `?debug=1`; si algún día se publica en Internet, conviene quitar ese diagnóstico.

## Mantenimiento

- Los registros `access.log` y `carga.log` crecen dentro del volumen y no rotan solos; si se llenan mucho, archívalos o recrea el volumen.
- GoAccess se actualiza solo mientras está abierto. Si el panel se congela, vuelve a lanzar `./visitas.sh`: cierra el anterior y abre uno nuevo.
- Los contenedores usan imágenes oficiales; si quieres fijar versiones exactas para producción, fija etiquetas o digest en `docker-compose.yml`.
