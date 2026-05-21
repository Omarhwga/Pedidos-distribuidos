FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Receive build args from docker-compose and overwrite .env
ARG VITE_API_URL=http://localhost:8080
ARG VITE_NODE1_URL=http://localhost:8001
ARG VITE_NODE2_URL=http://localhost:8002
RUN printf "VITE_API_URL=%s\nVITE_NODE1_URL=%s\nVITE_NODE2_URL=%s\n" \
    "$VITE_API_URL" "$VITE_NODE1_URL" "$VITE_NODE2_URL" > .env

RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx-frontend.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
