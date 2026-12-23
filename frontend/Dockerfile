# Stage 1: Build production bundle
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
ARG VITE_AI_BASE_URL=http://localhost:8000
ARG VITE_USE_AI_MOCK=false
ARG VITE_AI_FALLBACK_TO_MOCK=true
ENV VITE_AI_BASE_URL=$VITE_AI_BASE_URL
ENV VITE_USE_AI_MOCK=$VITE_USE_AI_MOCK
ENV VITE_AI_FALLBACK_TO_MOCK=$VITE_AI_FALLBACK_TO_MOCK

RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
