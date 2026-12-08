FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN addgroup -S medislot && adduser -S medislot -G medislot
USER medislot

EXPOSE 5000
CMD ["node", "server.js"]
