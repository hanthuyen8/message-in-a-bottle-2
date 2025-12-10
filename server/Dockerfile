FROM node:22.11.0-alpine AS build
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
COPY tsconfig.json ./
COPY src ./src
COPY assets /assets
RUN npm install
RUN npm run build

FROM node:22.11.0-alpine
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist .
COPY --from=build /assets /assets
CMD ["node", "Server.js"]