FROM node:24-alpine AS build
WORKDIR /mapa
COPY src/ ./src/
COPY config.json build.mjs ./
RUN node build.mjs

FROM node:24-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /mapa
COPY --from=build /mapa/public/index.html ./public/index.html
COPY --from=build /mapa/src/*.mjs ./src/
COPY server.mjs ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.mjs"]
