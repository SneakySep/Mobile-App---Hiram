FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
# Jest and the test renderer are dev-only; the web export does not need them.
RUN npm ci --omit=dev

COPY . .

# Relative URL: nginx proxies /api to the backend, so the browser only needs
# the frontend origin and the app also works over a LAN IP.
ARG EXPO_PUBLIC_API_URL=/api
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
ENV NODE_OPTIONS=--max-old-space-size=4096

RUN npx expo export --platform web

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
