# Stage 1: Build static SPA bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve with lightweight Nginx + runtime envsubst proxy
FROM nginx:1.27-alpine

ENV FINOS_API_URL=http://host.docker.internal:8000 \
    NGINX_ENVSUBST_FILTER=FINOS_API_URL

COPY --from=builder /app/dist /usr/share/nginx/html
COPY infra/nginx.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1
