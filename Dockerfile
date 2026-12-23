FROM node:24-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# npm peut sauter sans rien dire un composant natif mal téléchargé. On s'arrête alors ici,
# pour que Docker ne garde pas cette installation incomplète : relancer suffit.
RUN npm ci && node -e "import('rolldown')"
COPY . .
RUN npm run build

# Uniquement des fichiers statiques : les livres restent sur le téléphone.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
