FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --ignore-scripts --omit=dev --omit=optional
COPY packages ./packages
COPY apps/server ./apps/server
USER node
ENV HOST=0.0.0.0 PORT=5173
EXPOSE 5173
CMD ["node", "apps/server/index.ts"]
