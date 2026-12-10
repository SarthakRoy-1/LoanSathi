FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# No install scripts: the build needs none, and the voice library's optional native add-ons are not used.
RUN npm ci --ignore-scripts
COPY tsconfig.json vite.config.ts ./
COPY web ./web
COPY server ./server
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV HOST=0.0.0.0 PORT=3000
COPY package.json ./
COPY server ./server
# The server checks a bank's pack with the same rules as the page, and recognises words naming a secret the same way.
COPY web/src ./web/src/
COPY --from=build /app/dist ./dist
# Sathi's database (banks, admins) lives here.
RUN mkdir data && chown node data
USER node
EXPOSE 3000
CMD ["node", "server/index.ts"]
