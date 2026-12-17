FROM node:20-bookworm-slim

# Install Chromium and common fonts for accurate HTML5 banner rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    fonts-liberation \
    fonts-freefont-ttf \
    && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js gif_converter.js ./
COPY public ./public

# Ensure runtime directories exist
RUN mkdir -p _uploads _extracted

EXPOSE 3000

CMD ["node", "server.js"]
