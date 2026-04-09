FROM node:20-bullseye-slim

WORKDIR /app

# Install build tools to satisfy native modules (will be removed later)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential python3 make g++ ca-certificates && \
    rm -rf /var/lib/apt/lists/*

# Install dependencies (including dev tools momentarily) so we can generate Prisma client
COPY package.json package-lock.json ./
RUN npm ci

# Copy source
COPY . .

# Generate Prisma client (requires schema present in ./prisma)
RUN npx prisma generate

# Build frontend (Vite) so we can serve static `dist` from the API image
RUN npm run build

# Remove devDependencies to keep runtime image lean
RUN npm prune --production

# Expose application port
EXPOSE 3002

ENV NODE_ENV=production

# Run the server using tsx (installed as dependency)
CMD ["npx", "tsx", "src/server.ts"]
