FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
ARG APP_REVISION=""
RUN case "$APP_REVISION" in *[!0-9a-f]*) exit 1 ;; esac \
 && printf 'export const build = { revision: "%s", builtAt: "%s" };\n' "$APP_REVISION" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > /usr/share/nginx/html/components/build.js
LABEL org.opencontainers.image.revision=$APP_REVISION
