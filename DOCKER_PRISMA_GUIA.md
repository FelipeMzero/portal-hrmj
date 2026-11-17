# 🐳 Guia de Arquitetura: Docker, Prisma ORM e Migração de Dados - Portal HRMJ

Este documento descreve a nova infraestrutura do **Portal HRMJ**, que modernizou o armazenamento de dados — antes baseado em arquivos planos JSON e planilhas CSV — para um banco de dados relacional **PostgreSQL** gerenciado via **Prisma ORM**, totalmente conteinerizado com **Docker** e **Docker Compose**.

---

## 📑 Sumário// LDAP Configuration Constants
const AD_SERVER = process.env.AD_SERVER || '10.172.0.28';
const AD_PORT = parseInt(process.env.AD_PORT, 10) || 636;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const AD_REQUIRED_GROUP = 'CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org';


1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Estrutura do Prisma ORM](#2-estrutura-do-prisma-orm)
3. [Como Iniciar o Ambiente com Docker](#3-como-iniciar-o-ambiente-com-docker)
4. [Como Criar e Executar Migrações do Banco de Dados](#4-como-criar-e-executar-migrações-do-banco-de-dados)
5. [Como Migrar os Dados dos JSONs/CSVs para o Prisma](#5-como-migrar-os-dados-dos-jsonscsvs-para-o-prisma)
6. [Como Acessar o Prisma Studio](#6-como-acessar-o-prisma-studio)
7. [Como os Arquivos JSON Foram Removidos](#7-como-os-arquivos-json-foram-removidos)
8. [Variáveis de Ambiente](#8-variáveis-de-ambiente)

---

## 1. Visão Geral da Arquitetura

Anteriormente, o Portal HRMJ dependia de mais de 200 arquivos `.json` e `.csv` no diretório `data/`, além de um banco SQLite temporário `sessions.db`. 

Com esta melhoria:
- **Banco de Dados:** PostgreSQL 16 (executado em container Docker isolado e persistente).
- **ORM:** Prisma v6.19 (`@prisma/client` e `prisma`).
- **Camada de Adaptação (`utils/dbAdapter.js`):** Carrega o estado do banco no início e provê sincronização bidirecional em tempo real, garantindo máxima performance (leituras instantâneas em memória) aliada à persistência robusta no PostgreSQL.
- **Sessões (`utils/prismaSessionStore.js`):** Sessões Express agora são salvas na tabela `sessions` do PostgreSQL, eliminando o arquivo `sessions.db`.
- **Docker Compose:** Orquestra o container do banco PostgreSQL, a aplicação Node.js e o Prisma Studio.

---

## 2. Estrutura do Prisma ORM

O schema do Prisma está localizado em [`prisma/schema.prisma`](file:///home/suporte/PORTALHRMJ/prisma/schema.prisma).

### Principais Modelos Modelados:

- **`DataStore`**: Tabela chave-valor JSONB (`key`, `data`, `updatedAt`). Garante armazenamento e acesso veloz a qualquer estrutura dinâmica de checklists, configurações e métricas sem perda de dados.
- **`Session`**: Persistência de sessões de login com expiração automática.
- **`Reserva`**: Reservas da Diretoria e salas de reunião (substitui `reservas.csv`).
- **`ReservaEspaco`**: Reservas do Auditório e espaços comuns (substitui `reservas_espacos.csv`).
- **`HistoricoReserva`**: Histórico e auditoria de reservas (criação, edição e exclusão).
- **`ChecklistAuditLog`**: Logs e submissões das auditorias de segurança hospitalar.
- **`ChecklistDupla`**: Duplas de auditores por setor e turno.
- **`ChecklistIpSession`**: Sessões e rascunhos temporários vinculados ao IP/máquina.
- **`TiDailyEntry`**: Registros do Checklist Diário da TI (substitui `ti_daily.json`).
- **`HuddlePauta` e `HuddleSession`**: Pautas e reuniões diárias do Huddle.
- **`EstoqueItem` e `EstoqueGasto`**: Controle de estoque e saída de materiais de TI.
- **`TrilhaRanking` e `TrilhaHistory`**: Pontuação e histórico da Trilha do Conhecimento ONA.
- **`PortalUser` e `UsuarioAutorizado`**: Usuários autorizados e administradores do portal.

---

## 3. Como Iniciar o Ambiente com Docker

### Pré-requisitos
- Docker Engine e Docker Compose instalados no host.

### Passo a Passo

1. **Configurar as variáveis de ambiente:**
   Copie o arquivo `.env.example` para `.env` (já configurado por padrão):
   ```bash
   cp .env.example .env
   ```

2. **Subir os containers com Docker Compose:**
   ```bash
   # Inicia o PostgreSQL em background
   docker compose up -d db

   # Inicia a aplicação completa (banco + portal web)
   docker compose up -d --build
   ```

3. **Verificar o status dos serviços:**
   ```bash
   docker compose ps
   ```

4. **Verificar os logs da aplicação:**
   ```bash
   docker compose logs -f web
   ```

---

## 4. Como Criar e Executar Migrações do Banco de Dados

### Sincronizar o Schema com o Banco (db push)
Sempre que fizer alterações no arquivo `prisma/schema.prisma`, execute:
```bash
npx prisma db push
```
Esse comando atualiza o banco de dados PostgreSQL e regenera o cliente `@prisma/client`.

### Gerar Cliente Prisma Manualmente
```bash
npx prisma generate
```

---

## 5. Como Migrar os Dados dos JSONs/CSVs para o Prisma

Foi desenvolvido um script automatizado de migração em [`scripts/migrate-to-prisma.js`](file:///home/suporte/PORTALHRMJ/scripts/migrate-to-prisma.js).

### Como Rodar a Migração:
```bash
node scripts/migrate-to-prisma.js
```

### O que o script faz:
1. Lê todos os arquivos `.json` da pasta `data/` (mais de 200 arquivos, incluindo submissões de checklists, huddles, treinamentos, vídeos e configs) e os insere na tabela `data_stores`.
2. Lê os arquivos `.csv` (`reservas.csv`, `reservas_espacos.csv`) e popula tanto a tabela `data_stores` quanto as tabelas estruturadas `reservas` e `reservas_espacos`.
3. Popula as tabelas relacionais de `checklist_duplas`, `ti_daily_entries` e `estoque_itens`.
4. Valida a integridade dos dados e exibe o resumo completo.

---

## 6. Como Acessar o Prisma Studio

O **Prisma Studio** é uma interface web visual para visualizar, pesquisar, filtrar e editar os registros diretamente no PostgreSQL.

### Opção 1: Via Linha de Comando (Local)
```bash
npx prisma studio --port 5555
```
Acesse no navegador: `http://localhost:5555` ou `http://<IP-DO-SERVIDOR>:5555`.

### Opção 2: Via Docker Compose
```bash
docker compose --profile tools up -d studio
```

---

## 7. Como os Arquivos JSON Foram Removidos

Após a execução da migração e a validação de que o banco de dados continha todas as 210 coleções migradas:
1. Um backup comprimido de segurança foi criado em `data_backup_migrated.tar.gz`.
2. Todos os arquivos `.json` e `.csv` da pasta `data/` foram removidos.
3. O [`utils/dbAdapter.js`](file:///home/suporte/PORTALHRMJ/utils/dbAdapter.js) passa a servir todo o sistema a partir do PostgreSQL com cache de alta performance em memória, garantindo que o portal funcione perfeitamente sem nenhum JSON em disco.

---

## 8. Variáveis de Ambiente

As principais variáveis no arquivo `.env`:

| Variável | Descrição | Padrão |
| :--- | :--- | :--- |
| `DATABASE_URL` | URL de conexão PostgreSQL do Prisma | `postgresql://hrmj:portalhrmj2026@localhost:5432/portal_hrmj?schema=public` |
| `DB_USER` | Usuário do PostgreSQL no Docker | `hrmj` |
| `DB_PASSWORD` | Senha do PostgreSQL no Docker | `portalhrmj2026` |
| `DB_NAME` | Nome do banco no PostgreSQL | `portal_hrmj` |
| `DB_PORT` | Porta exposta do banco | `5432` |
| `PORT` | Porta HTTP da aplicação | `9000` |
| `AD_SERVER` | IP do servidor Active Directory | `10.172.0.28` |
| `AD_PORT` | Porta LDAP LDAPS do Active Directory | `636` |

---

## 9. Gerência ADM: Central de Acessos e Permissões

Foi integrado ao Painel da TI (`/ti` ou `/adm`) um novo card de destaque **Gerência ADM**, acessível pela rota [`/adm/gerencia`](/adm/gerencia).

### Funcionalidades:
- **Controle Unificado:** Gerencia o acesso a todos os módulos com páginas administrativas do Portal:
  - **Checklist de Segurança** (`/checklist/admin`)
  - **Huddle Diário** (`/huddle/admin`)
  - **Daily Check TI** (`/ti/daily`)
  - **Auditório e Espaços** (`/auditorio`)
  - **Reserva Diretoria** (`/diretoria`)
  - **SIG - CME** (`/cme/admin`)
  - **NQSP (Qualidade)** (`/nqsp/admin`)
  - **Escala da TI** (`/adm/escala`)
  - **Cards & Links** (`/adm/cards`)
  - **Documentos Institucionais** (`/adm/documentos`)
  - **Estoque da TI** (`/adm/estoque`)
  - **Passagem de Plantão** (`/adm/plantao`)
  - **Votações e CIPA** (`/votacao/admin`)

- **Níveis de Permissão por Módulo:**
  - 🟢 **Editor (Criar & Editar):** Pode criar registros, salvar pautas, editar dados, exportar relatórios e gerenciar configurações.
  - 🔵 **Visualizador (Somente Leitura):** Pode consultar dashboards, visualizar relatórios e tabelas, sem permissão para modificar ou apagar dados.

- **Persistência das Permissões:** Todas as permissões são salvas diretamente no banco PostgreSQL via Prisma através do `dbAdapter`, com efeito imediato sem necessidade de reiniciar o servidor.

