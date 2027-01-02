FROM node:22-alpine

WORKDIR /app

COPY app/package*.json ./

RUN npm ci

COPY app/ ./

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate \
 && npm run build

ENV NODE_ENV=production

EXPOSE 10000

CMD ["npm", "start"]