FROM node:22-alpine AS verify
WORKDIR /www
COPY public/ .
RUN for file in *.js; do node --check "$file" || exit 1; done
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY default.conf /etc/nginx/conf.d/default.conf
COPY --from=verify /www /apps/www
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/ || exit 1
