# ─── Build stage ──────────────────────────────────────────────────────────────
# Use a specific LTS version for reproducibility
FROM node:20-alpine AS base

LABEL maintainer="NexusNews Dev"
LABEL description="News Portal Performance Audit — multi-page news portal with Lighthouse testing"

# Set working directory
WORKDIR /app

# Copy package files first (layer caching — only re-installs when deps change)
COPY package.json package-lock.json ./

# Install production dependencies only in the base image
RUN npm ci --omit=dev

# ─── App stage ────────────────────────────────────────────────────────────────
FROM base AS app

# Copy the rest of the source code
COPY data/        ./data/
COPY public/      ./public/
COPY server.js    ./server.js

# Expose the port the server listens on
EXPOSE 3000

# Run as non-root user for security
USER node

# Health check — polls /api/articles to ensure the server is responsive
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/articles > /dev/null || exit 1

# Start the server
CMD ["node", "server.js"]

# ─── Test stage ───────────────────────────────────────────────────────────────
# Includes Chromium + all devDependencies for running Puppeteer/Lighthouse tests
FROM node:20 AS test

WORKDIR /app

COPY package.json package-lock.json ./

# Full install (including devDeps — puppeteer, lighthouse)
# Skip Puppeteer's bundled Chromium download; we'll use system Chromium instead
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=false

RUN apt-get update && apt-get install -y \
    chromium \
    fonts-liberation \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnss3 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    xdg-utils \
    --no-install-recommends \
 && rm -rf /var/lib/apt/lists/*

RUN npm ci

COPY data/          ./data/
COPY public/        ./public/
COPY server.js      ./server.js
COPY tests/         ./tests/

# Point Puppeteer to the system Chromium binary
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

CMD ["sh", "-c", "node server.js & sleep 5 && npm run test:all"]
