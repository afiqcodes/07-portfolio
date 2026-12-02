# The Node server serves the frontend and sends contact inquiries through Gmail.
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY frontend-web ./frontend-web

USER node
EXPOSE 8080
CMD ["node", "server/index.js"]
