# 🏥 Portal Corporativo e Clínico HRMJ

Sistema integrado de gestão hospitalar, compliance assistencial, auditoria clínica e administração de infraestrutura de TI do **Hospital Regional do Menino Jesus (HRMJ)**.

Desenvolvido em **Node.js**, **Express**, **EJS** e integrado via **LDAPS** diretamente ao **Active Directory (Windows Server)** e ao cluster de virtualização **Proxmox VE**.

---

## 📋 Sumário
1. [Visão Geral dos Módulos](#-visão-geral-dos-módulos)
2. [Arquitetura e Tecnologias](#-arquitetura-e-tecnologias)
3. [Configuração do Windows Server & Active Directory](#-configuração-do-windows-server--active-directory)
   - [Onde Configurar no Projeto](#onde-configurar-no-projeto)
   - [Controladores de Domínio e Failover](#controladores-de-domínio-e-failover)
   - [Estrutura de OUs (Unidades Organizacionais)](#estrutura-de-ous-unidades-organizacionais)
4. [Matriz de Permissões e Perfis de Acesso](#-matriz-de-permissões-e-perfis-de-acesso)
5. [Mapeamento Completo de Rotas](#-mapeamento-completo-de-rotas)
6. [Daily Check da TI & Integração Proxmox](#-daily-check-da-ti--integração-proxmox)
7. [Checklist de Segurança do Paciente (NQSP)](#-checklist-de-segurança-do-paciente-nqsp)
8. [RSAT Web (Gestão do Active Directory)](#-rsat-web-gestão-do-active-directory)
9. [Instalação, Configuração e Serviço Systemd](#-instalação-configuração-e-serviço-systemd)

---

## 🚀 Visão Geral dos Módulos

### 1. Intranet & Portal Principal
- **Página Inicial:** Hub central com atalhos para todos os sistemas hospitalares (Tasy, Interact, DRG, GLPI, etc.).
- **Gestão de Atalhos (Cards):** Painel administrativo para adicionar, ocultar, reordenar e categorizar cards.
- **Cardápio Semanal:** Publicação do cardápio do refeitório do hospital com destaque para o dia atual.
- **Aniversariantes do Mês:** Exibição sincronizada dos aniversariantes hospitalares.
- **Vídeos Institucionais:** Repositório de vídeos de capacitação e treinamentos internos.
- **Informativos e Treinamentos:** Banners com datas de expiração automática para campanhas internas.

### 2. Checklist de Segurança do Paciente (NQSP)
- **Compliance das 6 Metas Internacionais de Segurança do Paciente:**
  1. Identificação Correta do Paciente
  2. Comunicação Efetiva
  3. Segurança nos Medicamentos de Alta Vigilância
  4. Cirurgia Segura
  5. Higienização das Mãos (Prevenção de Infecções)
  6. Prevenção de Quedas e Lesões por Pressão
- **Auditoria em Dupla:** Registro simultâneo de dois auditores para garantir a fidedignidade da avaliação.
- **Salvamento Automático:** Persistência em cache local do navegador para evitar perda de dados durante rondas em dispositivos móveis.
- **Painel Executivo NQSP:** Gráficos de conformidade geral e por meta, ranking setorial, exportação para Excel e gestão de ciclos avaliativos.
- **Ambiente de Homologação:** Rota `/checklist/homolog` isolada para treinamento de equipes sem contaminar a base de produção.

### 3. RSAT Web (Gestão de Active Directory no Navegador)
- **Gestão de Usuários:** Criação guiada de novos colaboradores com geração automática de logon (`nome.sobrenome`), senha padrão inicial (`hrmj@2026`) com solicitação de troca no primeiro logon.
- **Navegador de OUs:** Visualização em árvore de todas as Unidades Organizacionais do domínio `hrmj.pa.org`.
- **Inventário de Computadores:** Leitura de máquinas no AD, verificação de conectividade e IP em tempo real.
- **Grupos de Segurança:** Listagem e consulta de membros dos grupos do domínio.
- **Senhas Expiradas:** Relatório preventivo de contas com credenciais vencidas ou prestes a expirar.
- **Auditoria de Ações:** Log SQLite de todas as modificações realizadas no AD pelo portal.

### 4. Daily Check TI
- **Rotina Matinal de Verificação:** Formulário executado diariamente pelos técnicos de plantão (entrada até 08:30).
- **Telemetria ao Vivo do Proxmox:** Coleta automática via SSH/API dos storages (`local`, `hrmj-migration`, `hrmj-vm`), memória RAM dos nós PVE1 e PVE2, status das 31 VMs/LXC e jobs de backup.
- **Auditoria de Temperatura:** Registro dos sensores da sala de servidores e climatização.
- **Compliance e Escala:** Calendário interativo indicando conformidade, horário de preenchimento e técnico responsável.

### 5. Huddle Diário
- **Presença Intersetorial:** Registro de presença de gestores e representantes de setores na reunião diária de alinhamento.
- **Pauta Colaborativa:** Preenchimento e consolidação de indicadores, gargalos e pendências operacionais.
- **Relatórios Impressos:** Emissão de frequência em modelo para assinatura física e registro de ata.

### 6. CME (Central de Material e Esterilização)
- Controle de solicitações e recolhimentos de materiais estéreis e semicríticos entre os setores assistenciais e a CME.

### 7. Agendamento de Espaços
- **Auditório:** Solicitação, aprovação e calendário de eventos com equipamentos multimídia.
- **Sala de Reuniões da Diretoria:** Gestão de agenda executiva.

### 8. Gestão de Escalas e Estoque de TI
- **Escala de Plantão:** Controle de escalas 12x36 e diaristas com exportação oficial em formato Excel (.xlsx).
- **Estoque de Toners e Impressoras:** Controle de consumo de insumos de impressão por departamento.

### 9. CIPA
- Módulo de votação eletrônica segura com autenticação no Active Directory para eleição dos membros da comissão.

---

## 🛠️ Arquitetura e Tecnologias

```
PORTALHRMJ/
├── data/                  # Base de dados em arquivos JSON e SQLite
│   ├── ad_users_cache.json # Cache indexado de colaboradores do AD
│   ├── checklist_*.json   # Dados, duplas e auditorias de segurança
│   ├── escala_ti.json     # Rotação de plantões da equipe de TI
│   ├── ti_daily.json      # Histórico de checklists diários da TI
│   └── audit.db           # Banco SQLite de auditoria de operações AD
├── public/                # Assets estáticos (CSS, JS, Imagens, Fontes)
│   ├── css/               # Estilizações modulares
│   ├── js/                # Scripts de frontend (ti_daily.js, checklist.js, etc.)
│   └── images/            # Brasões, logos institucionais e banners
├── routes/                # Controladores Express
│   ├── auth.js            # Autenticação de sessões
│   ├── home.js            # Home, Daily TI, Huddle, Escalas, Estoque, Treinamentos
│   ├── checklist.js       # Checklist de Segurança do Paciente e Homologação
│   ├── rsatweb.js         # Ferramentas administrativas Active Directory
│   ├── cme.js             # Módulo Central de Material e Esterilização
│   ├── auditorio.js       # Agendamento do auditório
│   └── diretoria.js       # Agendamento da diretoria
├── utils/                 # Módulos auxiliares
│   ├── adClient.js        # Cliente LDAP com failover e autenticação segura
│   ├── adSearch.js        # Motor de busca aproximada e sincronização do cache AD
│   ├── escala.js          # Utilitário de montagem da grade de plantão
│   └── sqliteSessionStore.js # Gerenciador de sessões persistentes
├── views/                 # Templates EJS (HTML dinâmico)
├── server.js              # Ponto de entrada da aplicação
└── package.json           # Dependências do projeto
```

---

## 🖥️ Configuração do Windows Server & Active Directory

O Portal conecta-se aos Controladores de Domínio do hospital via protocolo seguro **LDAPS (porta 636)**.

### Onde Configurar no Projeto

1. **Variáveis de Ambiente (`.env` ou `portalhrmj.service`):**
   ```bash
   AD_SERVERS=10.172.0.28,10.172.0.27
   AD_SERVER=10.172.0.28
   AD_PORT=636
   PORT=9000
   ```

2. **No arquivo [`utils/adClient.js`](utils/adClient.js):**
   - `DEFAULT_SERVERS`: Lista prioritária dos IPs dos servidores (`['10.172.0.28', '10.172.0.27']`).
   - `AD_DOMAIN`: Domínio principal (`hrmj.pa.org`).
   - `SEARCH_BASE`: Base da busca no diretório (`OU=HRMJ,DC=hrmj,DC=pa,DC=org`).
   - `AD_PORT`: Porta segura padrão `636`.

3. **No arquivo [`routes/rsatweb.js`](routes/rsatweb.js):**
   - `SEARCH_BASE`: `OU=HRMJ,DC=hrmj,DC=pa,DC=org`
   - `AD_DOMAIN_UPN`: `hrmj.org.pa`
   - `AD_REQUIRED_GROUP_DN`: Grupo de permissão administrativa (`CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org`).

### Controladores de Domínio e Failover
O cliente LDAP implementa **alta disponibilidade com failover automático**:
- Tenta primeiramente o controlador principal: **`10.172.0.28`**.
- Caso o servidor principal não responda em 3.5 segundos, a requisição comuta instantaneamente para o secundário: **`10.172.0.27`**.

### Estrutura de OUs (Unidades Organizacionais)

A busca e criação de contas no portal assume a seguinte organização no Active Directory:

```text
DC=org
 └── DC=pa
      └── DC=hrmj
           └── OU=HRMJ
                ├── OU=Users
                │    ├── OU=ADM
                │    │    ├── OU=TI           <-- Técnicos e Administradores
                │    │    ├── OU=DIRETORIA    <-- Gestores Executivos
                │    │    ├── OU=QUALIDADE    <-- Equipe NQSP / Auditores
                │    │    ├── OU=SUPRIMENTOS  <-- Almoxarifado / Estoque
                │    │    ├── OU=SAME
                │    │    └── OU=RH
                │    └── OU=ASSISTENCIAL
                │         ├── OU=ENFERMAGEM
                │         ├── OU=MEDICOS
                │         ├── OU=FARMACIA
                │         └── OU=FISIOTERAPIA
                └── OU=Computers              <-- Máquinas do domínio (RSAT Web)
```

> [!TIP]
> **Adição de novos setores:** O portal lista as OUs dinamicamente a partir do `SEARCH_BASE`. Ao criar uma nova OU dentro de `OU=HRMJ`, ela ficará automaticamente disponível nos menus suspensos de criação de usuários no RSAT Web.

---

## 🔐 Matriz de Permissões e Perfis de Acesso

O portal utiliza verificação em multicamadas (Grupos AD + Atributos da Conta + Listas de Exceção):

| Perfil / Função | Critério de Reconhecimento no AD | Módulos Autorizados |
| :--- | :--- | :--- |
| **TI / Master Admin** | Usuário na `OU=TI`, grupo `CN=TI` ou listado em `DEFAULT_ADMIN_USERS` | Acesso total: Painel TI, RSAT Web, Configuração de Cards, Daily Check, Escalas, Estoque e Auditoria |
| **Admin Manual** | Registrado em [`data/usuarios_autorizados.json`](data/usuarios_autorizados.json) | Permissões administrativas equivalentes à TI |
| **NQSP / Qualidade** | Membros da `OU=NQSP`, `OU=QUALIDADE` ou permissão `auth_nqsp` | Gestão do Checklist do Paciente (cadastro de duplas, aprovação de ciclos, KPIs) e Documentos |
| **Huddle Admin** | Lista `HUDDLE_ADMIN_USERS` ou OUs TI, NQSP, SAME, QUALIDADE, DIRETORIA, NEP, RH | Criação e encerramento de pautas do Huddle, chamada geral e emissão de atas |
| **Suprimentos / Estoque** | Membros da `OU=SUPRIMENTOS`, `OU=ALMOXARIFADO`, `OU=CAF` | Gestão de saída e entrada de toners e mapeamento de impressoras em `/adm/estoque` |
| **Técnicos Daily Check** | Lista `TI_DAILY_TECNICOS` em `home.js` | Preenchimento do Daily Check de infraestrutura e Proxmox |
| **Auditor Checklist** | Duplas cadastradas em `checklist_duplas.json` | Realização e submissão de checklists nas unidades de internação |
| **Colaborador Padrão** | Qualquer conta ativa no domínio `hrmj.pa.org` | Acesso ao Portal, presença individual no Huddle, reservas e votações |

---

## 🗺️ Mapeamento Completo de Rotas

### Autenticação & Sessão
- `GET /auth/login` - Tela de logon geral
- `POST /auth/login` - Validação de credenciais no AD
- `GET /auth/logout` - Encerramento de sessão

### Portal & Administrativo Geral
- `GET /` - Página inicial com cards, cardápio, informativos e aniversariantes
- `GET /adm` ou `/ti` - Painel de controle administrativo
- `GET /adm/cards` - Gerenciador de atalhos e cards
- `POST /adm/cards/adicionar` - Criar novo atalho
- `POST /adm/cards/editar/:id` - Atualizar atalho existente
- `POST /adm/cards/toggle-status/:id` - Ativar/Desativar atalho
- `POST /adm/cards/remover/:id` - Excluir atalho
- `GET /adm/documentos` - Central de POPs e manuais institucionais
- `GET /adm/treinamentos` - Upload e controle de informativos com validade
- `GET /adm/aniversariantes` - Cadastro de colaboradores para o mural

### Daily Check da TI
- `GET /ti/daily` - Painel diário de monitoramento
- `GET /ti/daily/api/estrutura` - Estrutura dos formulários e perguntas
- `GET /ti/daily/api/proxmox` - Endpoint de telemetria ao vivo dos nós Proxmox (CPU, RAM, Storages, VMs)
- `GET /ti/daily/api/get` - Consulta do registro do dia
- `POST /ti/daily/api/save` - Salvar checklist do turno
- `GET /ti/daily/api/calendario` - Mapa de conformidade mensal (em dia/atrasado/pendente)
- `GET /ti/daily/api/dashboard` - KPIs consolidados, histórico de incidentes e gráficos

### Checklist de Segurança do Paciente
- `GET /checklist` - Tela de auditoria assistencial
- `GET /checklist/login` - Logon dos auditores (em dupla)
- `POST /checklist/api/salvar-rascunho` - Armazenamento de rascunho temporário
- `POST /checklist/api/enviar` - Envio definitivo da auditoria
- `GET /checklist/admin` - Painel executivo do NQSP
- `GET /checklist/admin/api/kpis` - Indicadores de conformidade por meta e setor
- `GET /checklist/admin/api/duplas-config` - Gestão de duplas autorizadas
- `POST /checklist/admin/api/fechar-ciclo` - Fechamento e arquivamento de ciclo
- `GET /checklist/homolog` - Rota isolada de homologação e testes de auditoria

### RSAT Web (Active Directory)
- `GET /rsatweb` - Portal de ferramentas AD
- `GET /rsatweb/menu` - Menu principal
- `GET /rsatweb/buscar` - Consulta de usuários no diretório
- `GET /rsatweb/criar` - Formulário de criação de conta
- `POST /rsatweb/criar` - Criação de usuário na OU especificada
- `GET /rsatweb/unidades` - Visualizador de Unidades Organizacionais e contas associadas
- `GET /rsatweb/computadores` - Lista de computadores registrados no domínio com teste de ping
- `GET /rsatweb/grupos` - Grupos de segurança e consulta de membros
- `GET /rsatweb/relatorio_expiradas` - Relatório de senhas expiradas
- `GET /rsatweb/auditoria` - Histórico de operações executadas

### Huddle & Pauta
- `GET /huddle` - Registro de presença diária
- `POST /huddle/api/checkin` - Check-in do gestor
- `GET /huddle/admin` - Painel de administração de presenças
- `GET /huddle/pauta` - Visualização e edição da pauta diária
- `GET /huddle/frequencias/imprimir` - Layout de impressão para assinatura

### Estoque & Escala
- `GET /escala` - Editor interativo da escala de TI (12x36)
- `POST /escala/salvar` - Gravar grade de horários
- `GET /escala/exportar/:ano/:mes` - Gerar planilha Excel formatada com logos oficiais
- `GET /adm/estoque` - Controle de estoque de toners e peças
- `POST /adm/estoque/setor-impressora/salvar` - Mapear impressora em setor

### Espaços & Outros
- `GET /auditorio` / `POST /auditorio/reservar` - Agendamento do auditório
- `GET /diretoria` / `POST /diretoria/reservar` - Agendamento da diretoria
- `GET /cipa` / `GET /cipa/votacao` - Votação CIPA
- `GET /cme` - Módulo de gestão de materiais esterilizados

---

## 📊 Daily Check da TI & Integração Proxmox

O Daily Check coleta automaticamente as métricas de infraestrutura via SSH direto no host Proxmox (`10.172.0.30`):
- **Comandos executados via API Proxmox (`pvesh`):**
  - `/nodes/pve1/status` e `/nodes/pve2/status`: Uso de CPU e Memória RAM.
  - `/nodes/pve1/storage` e `/nodes/pve2/storage`: Ocupação dos storages (`local`, `hrmj-migration`, `hrmj-vm`).
  - `/cluster/resources --type vm`: Contagem de máquinas virtuais ativas e inativas.
- **Regra de Compliance:** O preenchimento deve ser concluído impreterivelmente até as **08:30** no horário de Brasília (`America/Sao_Paulo` / UTC-3). Registros após esse horário são sinalizados automaticamente como `atrasado: true`.

---

## ⚙️ Instalação, Configuração e Serviço Systemd

### 1. Pré-requisitos
- Node.js versão **20.x** ou superior
- Pacote `sshpass` (para coleta de métricas do Proxmox)
- Servidores de Active Directory com porta LDAPS (636) aberta

### 2. Instalação das Dependências
```bash
cd /home/suporte/PORTALHRMJ
npm install --production
```

### 3. Configuração do Serviço Systemd
O portal é gerenciado como serviço em `/etc/systemd/system/portalhrmj.service`:

```ini
[Unit]
Description=Portal HRMJ Node.js Application
After=network.target

[Service]
Type=simple
User=suporte
WorkingDirectory=/home/suporte/PORTALHRMJ
ExecStart=/usr/bin/node /home/suporte/PORTALHRMJ/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=portalhrmj
Environment=NODE_ENV=production
Environment=PORT=9000
Environment=TZ=America/Sao_Paulo
Environment=AD_SERVER=10.172.0.28
Environment=AD_SERVERS=10.172.0.28,10.172.0.27
Environment=AD_PORT=636

[Install]
WantedBy=multi-user.target
```

### 4. Comandos de Gerenciamento do Serviço
```bash
# Reiniciar a aplicação
sudo systemctl restart portalhrmj.service

# Verificar status em tempo real
sudo systemctl status portalhrmj.service

# Visualizar logs da aplicação
sudo journalctl -u portalhrmj.service -f
```

### 5. Proxy Reverso no Nginx
A aplicação responde internamente na porta `9000` e é entregue na porta `80` pelo Nginx (`/etc/nginx/sites-enabled/default`):

```nginx
server {
    listen 80 default_server;
    server_name _;
    client_max_body_size 0;

    location / {
        proxy_pass http://127.0.0.1:9000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 👥 Mantenedor & Suporte
- **Equipe de Tecnologia da Informação** — Hospital Regional do Menino Jesus (HRMJ)
- **Repositório Oficial:** [https://github.com/FelipeMzero/portal-hrmj](https://github.com/FelipeMzero/portal-hrmj)
