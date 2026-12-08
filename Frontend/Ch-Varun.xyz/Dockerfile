FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ARG VITE_SENTRY_DSN
ARG VITE_GA_MEASUREMENT_ID
ARG SENTRY_AUTH_TOKEN
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN \
    VITE_GA_MEASUREMENT_ID=$VITE_GA_MEASUREMENT_ID \
    SENTRY_AUTH_TOKEN=$SENTRY_AUTH_TOKEN
# prerender is browserless; it fetches the API at build time and falls back to static data
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1
