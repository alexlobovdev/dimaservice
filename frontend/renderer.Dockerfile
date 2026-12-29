FROM node:24-alpine
WORKDIR /app
COPY render.mjs .
COPY server server
COPY public/index.html public/index.html
USER node
CMD ["node","render.mjs"]
