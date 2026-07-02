FROM node:20-alpine

WORKDIR /app

COPY frontend/package.json ./
RUN npm install --omit=dev

COPY frontend/server.js ./
COPY frontend/lib ./lib
COPY frontend/outputs ./outputs
COPY frontend/scripts ./scripts

ENV NODE_ENV=production
ENV PORT=4173
ENV HOST=0.0.0.0
ENV DATA_DIR=/data
ENV INCLUDE_DEMO_DATA=false
ENV TRUST_PROXY=true

VOLUME ["/data"]
EXPOSE 4173

CMD ["sh", "-c", "node scripts/setup.js && node server.js"]
