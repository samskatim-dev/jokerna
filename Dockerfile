FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm install --no-audit --no-fund
COPY shared shared
COPY server server
COPY prisma prisma
ENV NODE_ENV=production PORT=2567 HOST=0.0.0.0
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:2567/health || exit 1
CMD ["npm", "run", "start", "-w", "@jokerna/server"]
