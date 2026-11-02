FROM node:20-alpine

# Instalar dependências de sistema (OpenSSL necessário para Prisma)
RUN apk add --no-cache openssl tzdata curl bash \
    && ln -snf /usr/share/zoneinfo/America/Sao_Paulo /etc/localtime \
    && echo "America/Sao_Paulo" > /etc/timezone

ENV TZ=America/Sao_Paulo
ENV PGTZ=America/Sao_Paulo
WORKDIR /app

# Copiar arquivos de dependências
COPY package*.json ./
COPY prisma ./prisma/

# Instalar dependências do projeto e gerar cliente do Prisma
RUN npm ci --only=production && npx prisma generate

# Copiar código fonte
COPY . .

# Criar diretórios de upload caso não existam
RUN mkdir -p /app/public/images /app/public/videos /app/data

EXPOSE 9000

# Script de inicialização: roda migração do prisma e inicia aplicação
CMD ["sh", "-c", "npx prisma db push --skip-generate && node server.js"]
