FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node src ./src
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 DB_PATH=/data/noetivus.sqlite PORT=3000
EXPOSE 3000
CMD ["node","src/server.js"]
