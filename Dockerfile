# Single-container production image (used for deploying to Render/Railway):
# builds the React client and serves it from the Express server on one URL.
FROM node:20-alpine AS client-build
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ .
RUN npm run build

FROM node:20-alpine
WORKDIR /app/server
ENV NODE_ENV=production
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=client-build /client/dist /app/client/dist
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
