FROM node:24-alpine
WORKDIR /app
COPY server.js .
ENV HOST=0.0.0.0 PORT=8787 TABSTEAD_DB=/data/tabstead.db
VOLUME /data
EXPOSE 8787
USER node
CMD ["node", "server.js"]
