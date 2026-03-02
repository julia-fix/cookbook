FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 3000

CMD ["sh", "-lc", "sh ./scripts/ensure-node-modules.sh && npm run db:migrate && npm run dev:docker"]
