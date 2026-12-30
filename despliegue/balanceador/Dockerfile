FROM nginxinc/nginx-unprivileged:1.27-alpine

USER root
RUN rm -f /var/log/nginx/access.log /var/log/nginx/error.log \
    && ln -s /dev/stdout /var/log/nginx/access.log \
    && ln -s /dev/stderr /var/log/nginx/error.log \
    && mkdir -p /registros \
    && chown nginx:nginx /registros
COPY nginx.conf /etc/nginx/nginx.conf
USER nginx
