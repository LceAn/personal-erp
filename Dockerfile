FROM node:22-alpine

WORKDIR /app

# 先复制依赖清单，利用 Docker 层缓存
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# 复制源码
COPY Web/ ./Web/
COPY server/ ./server/

# 数据目录（挂载点）
RUN mkdir -p /app/data
VOLUME /app/data

ENV HOST=0.0.0.0
ENV PORT=4173
ENV ERP_DATA_FILE=/app/data/state.json

EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:4173/api/health || exit 1

CMD ["node", "server/index.js"]
