FROM node:22-alpine

WORKDIR /app

COPY app/package*.json ./

RUN npm ci

COPY app/ ./

RUN npm run build

ENV NODE_ENV=production

EXPOSE 10000

CMD ["npm", "start"]