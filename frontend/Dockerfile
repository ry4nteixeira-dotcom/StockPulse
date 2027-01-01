# Servidor de desenvolvimento. A publicação usa o build estático (fase 7).
FROM node:22-alpine
WORKDIR /srv
RUN chown node:node /srv
COPY package.json package-lock.json ./
# node_modules fica somente leitura; só o cache do Vite pertence ao usuário.
RUN npm ci --no-audit --no-fund && mkdir node_modules/.vite && chown node:node node_modules/.vite
# O Vite grava arquivos temporários ao lado da configuração.
COPY --chown=node:node . .
USER node
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]
