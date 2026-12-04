# Imagen base con Node.js 22
FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

# Instalar dependencias de forma reproducible
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copiar el código de la aplicación y preparar carpeta persistente de certificados
COPY --chown=node:node . .
RUN mkdir -p /app/storage/certificates && chown -R node:node /app/storage

# Ejecutar el backend sin privilegios de root
USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
