# LIFEGEN AI — production image: builds the frontend, then starts the BACKEND.
# The backend (server/index.js) serves BOTH dist/ and /api/* on one origin,
# so login/registration never 404.
FROM node:20-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY server ./server
COPY public ./public
# Persistent volume mount point for SQLite + encryption key:
#   docker run -v lifegen-data:/app/server/data ...
VOLUME ["/app/server/data"]
EXPOSE 4173
CMD ["node", "server/index.js"]
