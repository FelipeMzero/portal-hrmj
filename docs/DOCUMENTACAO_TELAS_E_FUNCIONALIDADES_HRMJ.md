# Documentação de Telas e Funcionalidades — Intranet HRMJ
### Hospital Regional Menino Jesus (HRMJ — Instituto Mais Saúde)

---

## 1. Visão Geral da Aplicação

O sistema compreende duas áreas operacionais principais:
1. **Portal Institucional (Visão do Usuário / Colaborador):** Ponto de acesso unificado aos sistemas clínicos e administrativos, cardápio do refeitório, comunicados institucionais, busca instantânea de ramais telefônicos, diagnóstico de conectividade em tempo real e assistente virtual inteligente integrado para suporte de TI.
2. **Painel de Gestão da Intranet (Visão Administrativa):** Plataforma de retaguarda para cadastro e governança de sistemas institucionais, campanhas educativas, comunicados, telefonia e ramais, gestão unificada de permissões de acesso e logs de auditoria administrativa.

---

## 2. Portal Institucional (Área do Colaborador)

### 2.1 Barra Superior (Header)
* **Identificação:** Logotipo oficial do Hospital Regional Menino Jesus (`/images/hrmj.png`).
* **Trilha de Navegação (Breadcrumbs):** Indicador contextual de localização (`Portal institucional > Início` ou tela correspondente).
* **Status de Conexão:**
  * Indicador visual com animação contínua: `● Rede institucional` (Verde).
  * Detecção de IP da Máquina: Exibe dinamicamente o IP de origem da estação (`IP: 172.60.0.2` ou IP real da rede interna).
  * Botão de ação: `[Testar conexão]` com acionamento do diagnóstico instantâneo.
* **Atalhos Rápidos:**
  * Busca Global unificada (`Ctrl + K`).
  * Link direto para o painel de **Gestão** (`/adm`).
  * Notificações e pendências do Safety Huddle.
  * Avatar institucional com iniciais: `HR` (ou iniciais do usuário autenticado).

### 2.2 Barra Lateral (Navegação Principal)
* **Navegação Rápida:**
  * Início (`#`)
  * Sistemas (`#secaoSistemas`)
  * Pesquisa de Ramais (`#widgetRamais`)
  * Minha estação (`[Testar conexão]`)
  * Diagnóstico de rede (`[Testar conexão]`)
  * Comunicados (`#secaoComunicados`)
  * Assistente de TI (`#secaoAssistenteTI`)
* **Widget de Busca de Ramais:**
  * Campo de busca com filtragem em tempo real (ex.: busca por `paulo`, `761`, `ti`, `diretoria`).
  * Card de resultado rápido com atualização dinâmica:
    * **Número:** `761`
    * **Setor / Descrição:** `Tecnologia da Informação - Coordenação`
    * **Responsável / Localização:** `Prédio Administrativo · Coordenação de TI`
* **Card de Suporte:**
  * Chamada: *"Precisa de suporte?"*
  * Instrução: *"Abra um chamado para a equipe de TI."*
  * Link direto: `Acessar suporte ↗` apontando para o GLPI Institucional.
* **Rodapé Lateral:**
  * Selo institucional: `● Ambiente Interno HRMJ`.

### 2.3 Seções da Página Principal
#### A. Cardápio de Hoje
* **Data Exibida:** Formatada por extenso em português (ex.: `Segunda-feira, 2 de novembro de 2026`).
* **Exibição Dinâmica:** Quando publicado pela Nutrição/Cozinha, exibe os pratos e opções do dia.
* **Estado Vazio:** Quando ainda não preenchido, exibe:
  * Status: *"Cardápio ainda não publicado"*.
  * Mensagem: *"A equipe da Cozinha/Nutrição poderá cadastrar as refeições no painel de gestão da intranet."*
* **Ação:** Botão `[Ver Cardápio Completo]` com abertura do modal mensal interativo.

#### B. Fique Informado — Comunicados e Avisos
* **Descrição:** Informações importantes e campanhas da rotina institucional.
* **Exibição:** Cards informativos com banners da ONA, avisos do NEP, NQSP e campanhas da OMS.
* **Estado Vazio:** *"Não há comunicados cadastrados. Os avisos aparecerão aqui quando forem publicados pelos setores responsáveis no painel de gestão."*

#### C. Assistente Inteligente (Assistente de TI HRMJ)
* **Subtítulo:** *"Como podemos ajudar?"*
* **Detalhes:** *"Assistente de TI integrado ao Ollama local, conforme configuração do servidor."*
* **Alerta de Segurança:** *"Não envie senhas, dados pessoais sensíveis ou informações de pacientes."*
* **Badges do Motor:** `OLLAMA` | `● IA local configurável` (Verde).
* **Interface de Chat:**
  * Mensagem inicial padronizada:
    > *"Olá! Sou o assistente de TI do HRMJ. Posso ajudar com orientações e procedimentos. Não envie senhas nem dados de pacientes."*
  * Campo de entrada: *"Descreva sua dúvida de TI..."* com botão `[Enviar]`.
  * Fallback automático de alta disponibilidade para procedimentos de Tasy, GLPI, ramais, impressoras e rede.
  * Nota de rodapé: *"Respostas podem precisar de validação pela equipe de TI."*

### 2.4 Modal / Janela Pop-up: Teste de Conexão (Diagnóstico Rápido)
* **Título:** Teste de conexão.
* **IP da Estação:** Exibe o IP da máquina do colaborador.
* **Itens Verificados:**
  1. **Internet:** Destino `8.8.8.8` (DNS Global) — `Internet OK` (Verde).
  2. **Sistema TASY:** Destino `10.0.10.11` (Prontuário) — `Comunicação com o TASY OK` (Verde).
  3. **Controlador de Domínio (AD):** Destino `10.172.0.28` (Autenticação) — `AD HRMJ OK` (Verde).
* **Ações:** Botão `[🔄 Testar novamente]` com execução assíncrona imediata.
* **Nota Técnica:** *"Os testes são executados pelo servidor da intranet."*

---

## 3. Gestão da Intranet (Painel Administrativo)

### 3.1 Menu Lateral Administrativo
* **Header da Barra Lateral:** Logotipo HRMJ + `GESTÃO DA INTRANET HRMJ`.
* **Seção GERENCIAMENTO:**
  * **Cardápio de hoje:** Gestão de refeições do SND / Refeitório (`/refeitorio`).
  * **Avisos institucionais:** Publicação de murais e comunicados (`/treinamentos`).
  * **Campanhas institucionais:** Governança das artes e metas do portal (`/adm/campanhas`).
  * **Sistemas institucionais:** Cadastro, ordem e URLs de atalhos (`/adm/sistemas` ou `/adm/cards`).
  * **Gestão de Ramais:** Cadastro telefônico e setores (`/adm/ramais`).
  * **Usuários e acessos:** Controle Central de Acessos da Gerência ADM (`/adm/gerencia`).
  * **Auditoria:** Rastreabilidade de ações administrativas (`/adm/auditoria`).
  * **Prisma Studio:** Interface visual do PostgreSQL (`/prisma` na porta 5555).
* **Rodapé do Administrador:**
  * Identificação: `TI - Administrador` com nome do usuário conectado.
  * Botão de logout com retorno à tela correspondente.

### 3.2 Módulo: Sistemas Institucionais
* **Formulário de Cadastro:**
  * **ID único (slug):** Identificador amigável (ex.: `glpi`, `sistema-rh`, `tasy`).
  * **Nome do sistema:** Nome oficial exibido no portal.
  * **Descrição:** Finalidade resumida do sistema para o colaborador.
  * **Categoria:** Select dropdown (`Suporte de TI`, `Administrativos`, `Assistenciais`, `Qualidade`, `Apoio`, `Acesso Rápido`).
  * **Endereço URL:** Endereço HTTP/HTTPS ou rota interna (`/documentos`).
  * **Ícone Lucide / FontAwesome:** Campo texto e atalhos rápidos (`Globe`, `TicketCheck`, `BriefcaseBusiness`, etc.).
  * **Cor / Tema:** Select dropdown (`blue`, `green`, `purple`, `amber`, `red`).
  * **Palavras-chave para pesquisa:** Termos de busca rápida (ex.: `rh, folha, chamado, ti`).
  * **Ordem de exibição:** Posição numérica de prioridade.
  * **Status:** Select dropdown (`Ativo` / `Inativo`).
  * **Comportamento de abertura:** `Nova Aba (_blank)` ou `Mesma Aba (_self)`.
  * **Aviso de Auditoria:** *"Alterações registradas na auditoria."*
* **Tabela de Sistemas Cadastrados:**
  * Contador dinâmico: `X sistema(s), incluindo os inativos.`
  * Colunas: `Sistema` (com slug e ícone) | `Categoria` | `Endereço` | `Ordem` | `Status` | `Ações`.

### 3.3 Módulo: Campanhas Institucionais
* **Cabeçalho:** `ADMINISTRAÇÃO DE CONTEÚDO > Campanhas institucionais`.
* **Subtítulo:** *"Gerencie as imagens das campanhas exibidas na página inicial."*
* **Data de Referência:** Segunda-feira, 2 de novembro de 2026 (ou data corrente formatada).
* **Formulário de Cadastro:**
  * Instrução: *"Envie a arte completa da campanha. PNG, JPEG ou WebP, máximo de 15 MB."*
  * Título interno para identificação (ex.: `Meta 6 — Prevenção de Quedas`).
  * Imagem da campanha com zona de drop e seleção de arquivo.
  * Nota técnica: *"A imagem será armazenada no PostgreSQL."*
  * Botão: `[+ Cadastrar campanha]`.
* **Tabela de Campanhas:**
  * Contador: `X campanha(s)`.
  * Colunas: `Campanha` | `Prévia` | `Status` | `Ações` (`Ativar/Desativar`, `Excluir`).

### 3.4 Módulo: Gestão de Ramais
* **Formulário de Cadastro/Edição:**
  * Número do Ramal (ex.: `761`).
  * Setor / Descrição (ex.: `Tecnologia da Informação - Coordenação`).
  * Responsável (ex.: `Coordenação de TI`).
  * Localização Física (ex.: `Prédio Administrativo - Sala TI`).
  * Categoria (`TI`, `Diretoria`, `Administrativo`, `Assistencial`, `Qualidade`, `Apoio`, `Educação`).
* **Tabela de Ramais:**
  * Filtro textual instantâneo.
  * Botões de edição em linha e exclusão com registro de auditoria.

### 3.5 Módulo: Auditoria de Ações
* **Armazenamento:** Persistência no PostgreSQL através da tabela `data_stores` com fallback JSON.
* **Colunas:** `Data / Hora` (horário oficial de Brasília UTC-3) | `Usuário` | `Módulo` | `Ação Realizada` | `Detalhes` | `IP Origem`.
* **Filtro:** Busca textual em tempo real por qualquer termo ou operador.

---

## 4. Arquitetura e Tecnologias

* **Backend:** Node.js (v20) / Express.js com arquitetura modular de rotas.
* **Banco de Dados:** PostgreSQL 16 em container Docker gerenciado via Prisma ORM.
* **Autenticação:** Active Directory (LDAP/LDAPS seguro com fallbacks locais) e sessões com expiração de 10 minutos.
* **Fuso Horário:** Padronizado para América/São Paulo (UTC-3).
* **IA Local:** Suporte a Ollama local na porta `11434` com motor autônomo e fallback para base de conhecimento especializada do HRMJ.
* **Identidade Visual:** Hospital Regional Menino Jesus (HRMJ), logotipo oficial em alta resolução, paleta de cores verde institucional (`#1a6b3c`, `#0f5c33`, `#1e8449`).
