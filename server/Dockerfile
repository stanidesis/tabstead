FROM node:24-alpine
LABEL org.opencontainers.image.title="Tabstead sync server" \
      org.opencontainers.image.source="https://github.com/stanidesis/tabstead"
WORKDIR /app
COPY server.js .
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 TABSTEAD_DB=/data/tabstead.db
VOLUME /data
EXPOSE 8787
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
