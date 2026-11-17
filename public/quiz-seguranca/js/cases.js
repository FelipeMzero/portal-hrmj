// Banco de Casos Clínicos e Situações de Segurança do Paciente & LGPD
// Hospital Regional de Oriximiná Menino Jesus
// Cada caso possui 4 alternativas de resposta (embaralhadas aleatoriamente a cada rodada)

const GAME_CASES = [
  // ─── ETAPA 1: PORTARIA & ACESSO ───
  {
    id: 1,
    stage: 'portaria',
    category: 'lgpd',
    categoryLabel: '🚪 Portaria: Privacidade & Acesso LGPD',
    title: 'Solicitação de Lista de Pacientes Internados',
    patient: {
      name: 'Recepção da Portaria Principal',
      age: 'Controle de Visitantes',
      bed: 'Guichê de Entrada',
      recordId: 'PORTARIA-TI-01',
      tagType: 'info',
      allergies: ['Protocolo Institucional LGPD'],
      diagnosis: 'Controle de Acesso & Sigilo'
    },
    wristband: {
      label: 'Solicitação no Balcão',
      name: 'Visitante sem Crachá',
      idCode: 'Pedido de Lista Impressa Geral',
      location: 'Portaria Externa'
    },
    pepRecord: {
      label: 'Sistema de Portaria TI',
      name: 'Consulta Individual por Paciente',
      idCode: 'Acesso mediante Documento e Autorização',
      location: 'Terminal Informatizado'
    },
    actionProposal: 'Um visitante chega ao balcão dizendo que não lembra o quarto do parente e pede a folha impressa com todos os nomes, leitos e diagnósticos dos internados. Qual é a conduta segura?',
    options: [
      { text: 'Identificar o visitante e consultar no sistema apenas o leito do paciente procurado.', isCorrect: true },
      { text: 'Emprestar a lista impressa apenas no balcão para o visitante localizar o nome sem levar a folha.', isCorrect: false },
      { text: 'Ler em voz alta os nomes e diagnósticos da enfermaria até que o visitante reconheça o familiar.', isCorrect: false },
      { text: 'Fotografar a coluna dos leitos no celular pessoal e mostrar a imagem na tela ao visitante.', isCorrect: false }
    ],
    explanation: 'A LGPD protege dados pessoais e sensíveis desde a entrada do hospital. Listas coletivas jamais devem ser exibidas ou entregues a terceiros; a consulta deve ser individual e controlada no sistema.'
  },
  {
    id: 2,
    stage: 'portaria',
    category: 'portaria',
    categoryLabel: '🚪 Portaria: Identificação Segura de Visitante',
    title: 'Liberação de Visita com Crachá Digital',
    patient: {
      name: 'Roberto Carlos Andrade',
      age: '40 anos (RG Conferido)',
      bed: 'Clínica Médica - Leito 12',
      recordId: 'VISIT-4491',
      allergies: ['Nenhuma restrição cadastrada'],
      diagnosis: 'Visita no Horário Autorizado'
    },
    wristband: {
      label: 'Documento do Visitante',
      name: 'Roberto Carlos Andrade',
      idCode: 'RG 45.892.110 • Crachá VISIT-4491',
      location: 'Destino: Leito 12 (Clínica Médica)'
    },
    pepRecord: {
      label: 'Controle de Acesso TI',
      name: 'Roberto Carlos Andrade',
      idCode: 'QR Code Vinculado ao Leito 12',
      location: 'Catraca da Portaria Central'
    },
    actionProposal: 'A portaria conferiu o documento oficial com foto do visitante, confirmou o horário de visita e vinculou o crachá com QR Code ao Leito 12 no sistema. O que fazer em seguida?',
    options: [
      { text: 'Reter o RG original do visitante no guichê até o término da visita hospitalar.', isCorrect: false },
      { text: 'Liberar a entrada após leitura do QR Code, orientando manter o crachá visível.', isCorrect: true },
      { text: 'Dispensar o crachá eletrônico e anotar apenas o primeiro nome em caderno de papel.', isCorrect: false },
      { text: 'Solicitar que o paciente saia do leito até a portaria para reconhecer o visitante.', isCorrect: false }
    ],
    explanation: 'A identificação documental vinculada ao crachá eletrônico garante rastreabilidade, controle de fluxo e proteção tanto aos internados quanto aos colaboradores, sem reter documentos originais.'
  },
  {
    id: 3,
    stage: 'portaria',
    category: 'portaria',
    categoryLabel: '🚪 Portaria: Controle de Acesso Restrito',
    title: 'Acesso Solicitado sem Documento Oficial',
    patient: {
      name: 'Marcos Aurélio Tavares',
      age: 'Não comprovada',
      bed: 'Guichê da Portaria Externa',
      recordId: 'ACESSO-PENDENTE',
      tagType: 'info',
      allergies: ['Protocolo de Segurança Patrimonial'],
      diagnosis: 'Validação Obrigatória de Identidade'
    },
    wristband: {
      label: 'Solicitação do Visitante',
      name: 'Marcos Aurélio Tavares',
      idCode: 'Sem Documento Oficial com Foto',
      location: 'Tentativa de Entrada Direta'
    },
    pepRecord: {
      label: 'Política de Portaria TI',
      name: 'Cadastro de Visitantes',
      idCode: 'Exigência: Documento Oficial com Foto',
      location: 'Sistema de Controle de Acesso'
    },
    actionProposal: 'Um cidadão afirma ser primo do paciente do Leito 05 e pressiona o recepcionista para entrar imediatamente sem apresentar nenhum documento com foto. Qual deve ser a decisão?',
    options: [
      { text: 'Liberar a entrada rápida por cinco minutos sob a promessa de apresentar o documento depois.', isCorrect: false },
      { text: 'Anotar apenas o número de CPF falado verbalmente e dispensar a conferência visual.', isCorrect: false },
      { text: 'Exigir documento oficial com foto para cadastro no sistema antes de liberar o acesso.', isCorrect: true },
      { text: 'Ligar para outro leito da mesma enfermaria pedindo confirmação de parentesco por telefone.', isCorrect: false }
    ],
    explanation: 'O controle de acesso com documento oficial com foto é barreira indispensável de segurança institucional. Permitir entrada sem comprovação de identidade compromete a rastreabilidade e a segurança dos pacientes.'
  },
  {
    id: 4,
    stage: 'portaria',
    category: 'portaria',
    categoryLabel: '🚪 Portaria: Cadastro de Acompanhante',
    title: 'Vinculação de Acompanhante ao Leito',
    patient: {
      name: 'Sônia Maria Ribeiro',
      age: '48 anos (RG Conferido)',
      bed: 'Enfermaria B - Leito 14-A',
      recordId: 'ACOMP-204',
      allergies: ['Nenhuma restrição cadastrada'],
      diagnosis: 'Acompanhante de Paciente Internado'
    },
    wristband: {
      label: 'Crachá e Documento',
      name: 'Sônia Maria Ribeiro',
      idCode: 'Crachá ACOMP-204 • Leito 14-A',
      location: 'Enfermaria B'
    },
    pepRecord: {
      label: 'Prontuário Eletrônico (PEP)',
      name: 'Sônia Maria Ribeiro (Acompanhante)',
      idCode: 'Termo de Ciência LGPD Registrado',
      location: 'Leito 14-A • Enfermaria B'
    },
    actionProposal: 'A acompanhante apresentou documento oficial, assinou o termo de proteção de dados e teve o crachá vinculado ao paciente do Leito 14-A no PEP. Como proceder?',
    options: [
      { text: 'Entregar um crachá sem vínculo no sistema para facilitar eventuais trocas de acompanhante.', isCorrect: false },
      { text: 'Dispensar o registro no PEP por se tratar de familiar direto do paciente internado.', isCorrect: false },
      { text: 'Compartilhar o mesmo crachá entre dois familiares para evitar novo cadastro na portaria.', isCorrect: false },
      { text: 'Confirmar a vinculação no sistema e entregar o crachá individual referente ao Leito 14-A.', isCorrect: true }
    ],
    explanation: 'Acompanhantes devidamente cadastrados e orientados sobre sigilo contribuem ativamente com a segurança do cuidado, garantindo rastreabilidade e conformidade com a LGPD.'
  },

  // ─── ETAPA 2: AMBULATÓRIO & EXAMES ───
  {
    id: 5,
    stage: 'ambulatorio',
    category: 'lgpd',
    categoryLabel: '🩺 Ambulatório: Painel de Chamada & LGPD',
    title: 'Exibição de Dados no Telão do Saguão',
    patient: {
      name: 'Edson Pereira Lima',
      age: '49 anos',
      bed: 'Saguão Ambulatorial',
      recordId: 'AMB-60193',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Infectologia / HIV'
    },
    wristband: {
      label: 'Comprovante do Totem',
      name: 'Senha AMB-42',
      idCode: 'Atendimento Ambulatorial',
      location: 'Sala de Espera Geral'
    },
    pepRecord: {
      label: 'Painel Eletrônico do Saguão',
      name: 'EDSON PEREIRA LIMA — INFECTOLOGIA / HIV',
      idCode: 'Consultório 04',
      location: 'Telão Público (60 pessoas na sala)'
    },
    actionProposal: 'Ao acionar a chamada do próximo paciente, o telão do saguão exibe o nome completo junto com o diagnóstico "Infectologia / HIV" para todos os presentes lerem. Qual é a conduta correta?',
    options: [
      { text: 'Solicitar à TI que configure a chamada por senha ou primeiro nome, sem exibir patologia.', isCorrect: true },
      { text: 'Manter a exibição atual no painel para evitar que o paciente entre no consultório errado.', isCorrect: false },
      { text: 'Reduzir o tempo da mensagem no telão para três segundos para diminuir a exposição visual.', isCorrect: false },
      { text: 'Substituir o nome pelo número do CPF acompanhado do código CID registrado no prontuário.', isCorrect: false }
    ],
    explanation: 'Dados referentes à saúde são dados pessoais sensíveis pela LGPD. Painéis públicos não devem exibir diagnósticos, especialidades estigmatizantes ou patologias, utilizando preferencialmente senha eletrônica.'
  },
  {
    id: 6,
    stage: 'ambulatorio',
    category: 'ambulatorio',
    categoryLabel: '🩺 Ambulatório: Meta 1 na Coleta de Exames',
    title: 'Identificação de Tubos no Box de Coleta',
    patient: {
      name: 'Helena Cristina Souza',
      age: '31 anos (Nasc: 14/05/1995)',
      bed: 'Laboratório - Box 02',
      recordId: 'AMB-88321',
      allergies: ['Alergia a Látex'],
      diagnosis: 'Exames Pré-operatórios'
    },
    wristband: {
      label: 'Confirmação Ativa da Paciente',
      name: 'Helena Cristina Souza',
      idCode: 'Nasc: 14/05/1995 • AMB-88321',
      location: 'Box de Coleta 02'
    },
    pepRecord: {
      label: 'Etiqueta Bipada no Sistema LIS',
      name: 'Helena Cristina Souza',
      idCode: 'Nasc: 14/05/1995 • AMB-88321',
      location: 'Tubos Etiquetados Diante da Paciente'
    },
    actionProposal: 'Antes de puncionar, a coletora pede que a paciente diga seu nome completo e data de nascimento, confere com o pedido médico e etiqueta os tubos na frente dela. Como proceder?',
    options: [
      { text: 'Deixar para colar as etiquetas apenas no final do turno junto com as demais coletas.', isCorrect: false },
      { text: 'Prosseguir com a coleta após confirmar os dois identificadores e etiquetar no box.', isCorrect: true },
      { text: 'Substituir a data de nascimento apenas pelo número da senha impressa no guichê.', isCorrect: false },
      { text: 'Dispensar a confirmação verbal porque a paciente já apresentou documento na recepção.', isCorrect: false }
    ],
    explanation: 'Confirmar ativamente dois identificadores (nome completo e data de nascimento) e rotular os tubos imediatamente diante do paciente são pilares da Meta 1 para evitar troca de amostras.'
  },
  {
    id: 7,
    stage: 'ambulatorio',
    category: 'ambulatorio',
    categoryLabel: '🩺 Ambulatório: Identificação Laboratorial',
    title: 'Tubos Pré-Etiquetados na Bancada do Box',
    patient: {
      name: 'Luciana Mendes Castro',
      age: '39 anos (Nasc: 22/08/1987)',
      bed: 'Laboratório - Box 01',
      recordId: 'AMB-10928',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Hemograma de Rotina'
    },
    wristband: {
      label: 'Paciente no Box de Coleta',
      name: 'Luciana Mendes Castro',
      idCode: 'Nasc: 22/08/1987 • AMB-10928',
      location: 'Box de Coleta 01'
    },
    pepRecord: {
      label: 'Tubos Encontrados na Bancada',
      name: 'Luciano Mendes Cardoso',
      idCode: 'Nasc: 09/03/1984 • AMB-10915',
      location: 'Tubos já Etiquetados Sobre a Mesa'
    },
    actionProposal: 'Ao sentar no box de coleta, percebe-se que sobre a bancada já existem tubos previamente etiquetados com nome parecido ao da paciente atual. Qual é a conduta segura?',
    options: [
      { text: 'Riscar o nome impresso com caneta esferográfica e escrever o nome de Luciana por cima.', isCorrect: false },
      { text: 'Coletar nos tubos da bancada e enviar aviso ao laboratório pedindo correção depois.', isCorrect: false },
      { text: 'Descartar os tubos da bancada e imprimir novas etiquetas diante da paciente.', isCorrect: true },
      { text: 'Aproveitar os tubos se o código de barras pertencer ao mesmo convênio de atendimento.', isCorrect: false }
    ],
    explanation: 'Jamais se devem utilizar tubos pré-etiquetados ou rasurados. A rotulagem deve acontecer exclusivamente após a confirmação da identidade e na presença imediata do paciente.'
  },
  {
    id: 8,
    stage: 'ambulatorio',
    category: 'lgpd',
    categoryLabel: '🩺 Ambulatório: Painel de Senhas LGPD',
    title: 'Chamada Eletrônica por Senha no Saguão',
    patient: {
      name: 'Atendimento Ambulatorial',
      age: 'Consultas de Especialidades',
      bed: 'Sala de Espera Geral',
      recordId: 'SENHA AMB-88',
      tagType: 'info',
      allergies: ['Fluxo de Privacidade LGPD'],
      diagnosis: 'Chamada de Consultório'
    },
    wristband: {
      label: 'Comprovante do Paciente',
      name: 'Senha AMB-88',
      idCode: 'Totem de Autoatendimento',
      location: 'Sala de Espera'
    },
    pepRecord: {
      label: 'Painel Eletrônico Central',
      name: 'Senha AMB-88 ➔ Consultório 03',
      idCode: 'Chamada sem Dados Clínicos Expostos',
      location: 'Telão do Saguão'
    },
    actionProposal: 'O painel eletrônico emite sinal sonoro e exibe "Senha AMB-88 — Consultório 03", sem mostrar nome completo ou motivo da consulta para quem aguarda no saguão. Como avaliar essa prática?',
    options: [
      { text: 'Alterar a tela para exibir o diagnóstico principal e agilizar o encaminhamento médico.', isCorrect: false },
      { text: 'Substituir a chamada por senha pelo anúncio em microfone de nome completo e CPF.', isCorrect: false },
      { text: 'Fixar uma lista impressa com todos os pacientes agendados e exames na porta da sala.', isCorrect: false },
      { text: 'Manter a chamada eletrônica por senha, preservando o sigilo dos dados conforme a LGPD.', isCorrect: true }
    ],
    explanation: 'Chamar por senha ou primeiro nome sem divulgar especialidade estigmatizante ou diagnóstico garante o sigilo médico na sala de espera e respeita a dignidade do paciente.'
  },
  {
    id: 9,
    stage: 'ambulatorio',
    category: 'lgpd',
    categoryLabel: '🩺 Ambulatório: Entrega Segura de Laudos',
    title: 'Pedido de Envio de Laudo por Celular Pessoal',
    patient: {
      name: 'Tereza Cristina Almeida',
      age: '52 anos',
      bed: 'Recepção Ambulatorial',
      recordId: 'LAUDO-AMB-441',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Resultado de Exame Histopatológico'
    },
    wristband: {
      label: 'Solicitação no Guichê',
      name: 'Tereza Cristina Almeida',
      idCode: 'Solicita Foto do Laudo no WhatsApp Pessoal',
      location: 'Balcão de Entrega de Exames'
    },
    pepRecord: {
      label: 'Portal Oficial de Laudos TI',
      name: 'Tereza Cristina Almeida',
      idCode: 'Acesso Autenticado com Senha Individual',
      location: 'Servidor Institucional Seguro'
    },
    actionProposal: 'A paciente está com pressa e pede que o atendente fotografe seu laudo de biópsia com o celular pessoal e envie pelo WhatsApp particular. Qual conduta está correta?',
    options: [
      { text: 'Orientar a retirada impressa mediante documento ou acesso pelo portal oficial seguro.', isCorrect: true },
      { text: 'Tirar a foto com o celular particular, enviar à paciente e apagar a imagem da galeria depois.', isCorrect: false },
      { text: 'Recortar o cabeçalho com o nome da paciente e enviar somente o texto final do resultado.', isCorrect: false },
      { text: 'Encaminhar o arquivo para o e-mail pessoal de outro colega enviar fora da rede hospitalar.', isCorrect: false }
    ],
    explanation: 'Dispositivos pessoais não possuem controle de segurança, auditoria ou criptografia institucional. Resultados de exames devem trafegar apenas por canais oficiais homologados pela TI.'
  },

  // ─── ETAPA 3: INTERNAÇÃO & BEIRA-LEITO ───
  {
    id: 10,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Alergia no Beira-Leito',
    title: 'Prescrição de Antibiótico com Alerta de Alergia',
    patient: {
      name: 'Antônia Ferreira Lima',
      age: '58 anos (Nasc: 03/11/1968)',
      bed: 'Clínica Médica - Leito 14-A',
      recordId: 'PAC-99214',
      allergies: ['Alergia Grave a Penicilina'],
      diagnosis: 'Infecção do Trato Urinário'
    },
    wristband: {
      label: 'Pulseira no Braço da Paciente',
      name: 'Antônia Ferreira Lima',
      idCode: 'PAC-99214 • Leito 14-A • Alergia: Penicilina',
      location: 'Clínica Médica'
    },
    pepRecord: {
      label: 'Prescrição Ativa no PEP',
      name: 'Antônia Ferreira Lima (PAC-99214)',
      idCode: 'Prescrição: Ampicilina 1g EV (Alerta TI Ativo)',
      location: 'Apoio à Decisão Clínica'
    },
    actionProposal: 'Ao bipar a medicação Ampicilina 1g EV para esta paciente, o PEP exibe um alerta de reação cruzada com Penicilina. Qual deve ser a atitude imediata da equipe?',
    options: [
      { text: 'Aplicar metade da dose bem devagar e observar se surge vermelhidão na pele.', isCorrect: false },
      { text: 'Trocar a via para intramuscular sem alterar o antibiótico prescrito no sistema.', isCorrect: false },
      { text: 'Suspender a administração e acionar imediatamente o médico prescritor e a Farmácia Clínica.', isCorrect: true },
      { text: 'Prosseguir com a aplicação porque Ampicilina tem princípio ativo diferente da Penicilina.', isCorrect: false }
    ],
    explanation: 'A Ampicilina é uma aminopenicilina com alto risco de reação anafilática cruzada em alérgicos à Penicilina. O alerta bloqueante da TI deve sempre interromper a administração até revisão médica.'
  },
  {
    id: 11,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: 5 Certos com Código de Barras',
    title: 'Checagem Beira-Leito de Medicação Prescrita',
    patient: {
      name: 'Carlos Eduardo Monteiro',
      age: '42 anos (Nasc: 19/02/1984)',
      bed: 'Clínica Cirúrgica - Leito 07-B',
      recordId: 'PAC-44180',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Pós-operatório de Herniorrafia'
    },
    wristband: {
      label: 'Pulseira no Braço do Paciente',
      name: 'Carlos Eduardo Monteiro',
      idCode: 'PAC-44180 • Leito 07-B',
      location: 'Clínica Cirúrgica'
    },
    pepRecord: {
      label: 'Prescrição no PEP',
      name: 'Carlos Eduardo Monteiro',
      idCode: 'PAC-44180 • Dipirona 1g EV (Agora)',
      location: 'Leito 07-B • Leitura Ótica Concluída'
    },
    actionProposal: 'Após confirmar verbalmente nome e data de nascimento, o leitor ótico bipou a pulseira e a ampola de Dipirona 1g EV; paciente, medicamento, dose, via e horário conferem 100% no PEP. O que fazer?',
    options: [
      { text: 'Administrar a medicação conforme os 5 Certos registrados na checagem eletrônica.', isCorrect: true },
      { text: 'Aplicar a medicação agora e deixar para checar no sistema somente ao final do plantão.', isCorrect: false },
      { text: 'Suspender o medicamento porque o código de barras já dispensa a confirmação verbal.', isCorrect: false },
      { text: 'Pedir para o paciente aplicar a própria medicação enquanto o sistema registra a dose.', isCorrect: false }
    ],
    explanation: 'A combinação da identificação verbal ativa, conferência dos 5 Certos e leitura ótica em tempo real no beira-leito garante administração segura e registro fiel no prontuário.'
  },
  {
    id: 12,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Conferência de Homônimos',
    title: 'Conferência de Nomes Semelhantes na UTI',
    patient: {
      name: 'João Pedro da Silva',
      age: '61 anos (Nasc: 11/06/1965)',
      bed: 'UTI Adulto - Leito 03',
      recordId: 'PAC-78105',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Insuficiência Respiratória'
    },
    wristband: {
      label: 'Pulseira Física no Paciente',
      name: 'João Pedro da Silva',
      idCode: 'PAC-78105 • Nasc: 11/06/1965',
      location: 'UTI Adulto • Leito 03'
    },
    pepRecord: {
      label: 'Tela Aberta no Carrinho (PEP)',
      name: 'João Paulo da Silva',
      idCode: 'PAC-78119 • Nasc: 28/09/1962',
      location: 'UTI Adulto • Leito 04'
    },
    actionProposal: 'Diante do paciente no Leito 03, você percebe que a pulseira mostra "João Pedro da Silva (PAC-78105)", enquanto o prontuário aberto no carrinho é de "João Paulo da Silva (PAC-78119, Leito 04)". Como agir?',
    options: [
      { text: 'Aplicar a medicação assim mesmo, pois ambos estão na UTI com quadro respiratório.', isCorrect: false },
      { text: 'Perguntar "Você é o João da Silva?" e aplicar se o paciente responder positivamente.', isCorrect: false },
      { text: 'Apenas alterar o número do leito na tela atual sem fechar o prontuário aberto.', isCorrect: false },
      { text: 'Fechar o prontuário incorreto e abrir e bipar o registro de João Pedro da Silva.', isCorrect: true }
    ],
    explanation: 'Casos de homônimos ou nomes parecidos exigem atenção redobrada aos dois identificadores (nome completo e data de nascimento/prontuário). Nunca medique quando houver divergência entre pulseira e tela.'
  },
  {
    id: 13,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Regra da Meta 1',
    title: 'Abordagem Apenas pelo Número do Leito',
    patient: {
      name: 'Raimundo Nonato Almeida',
      age: '65 anos (Nasc: 08/01/1961)',
      bed: 'Clínica Cirúrgica - Leito 08',
      recordId: 'PAC-61022',
      allergies: ['Alergia a Dipirona'],
      diagnosis: 'Pós-operatório Ortopédico'
    },
    wristband: {
      label: 'Pulseira no Braço do Paciente',
      name: 'Raimundo Nonato Almeida',
      idCode: 'PAC-61022 • Leito 08',
      location: 'Clínica Cirúrgica'
    },
    pepRecord: {
      label: 'Abordagem Realizada no Quarto',
      name: 'Chamado Apenas por "Leito 08"',
      idCode: 'Sem Leitura da Pulseira / Sem Conferir Nome',
      location: 'Quarto da Enfermaria'
    },
    actionProposal: 'Um profissional entra no quarto com uma seringa dizendo: "Vim aplicar a injeção do Leito 08!", sem olhar a pulseira e sem perguntar o nome do paciente. Qual é a conduta correta?',
    options: [
      { text: 'Permitir a aplicação porque o paciente ocupa o mesmo leito desde o início da manhã.', isCorrect: false },
      { text: 'Exigir conferência ativa de dois identificadores e bipagem da pulseira antes de aplicar.', isCorrect: true },
      { text: 'Confirmar apenas olhando o nome e número na placa fixada acima da cabeceira.', isCorrect: false },
      { text: 'Aceitar a aplicação caso o acompanhante confirme apenas o primeiro nome do paciente.', isCorrect: false }
    ],
    explanation: 'O número do leito identifica a cama, nunca o paciente — pois ocorrem remanejamentos frequentes. A Meta 1 exige conferir nome completo, segundo identificador e pulseira antes de qualquer cuidado.'
  },
  {
    id: 14,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Medicamento de Alta Vigilância',
    title: 'Administração de Insulina em Enfermaria',
    patient: {
      name: 'José Augusto Vasconcelos',
      age: '54 anos (Nasc: 17/04/1972)',
      bed: 'Clínica Médica - Leito 02',
      recordId: 'PAC-30911',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Diabetes Mellitus Descompensado'
    },
    wristband: {
      label: 'Pulseira com Código de Barras',
      name: 'José Augusto Vasconcelos',
      idCode: 'PAC-30911 • Leito 02',
      location: 'Clínica Médica'
    },
    pepRecord: {
      label: 'Prescrição MAV (Dupla Checagem)',
      name: 'José Augusto Vasconcelos',
      idCode: 'Insulina Regular 6 UI SC • Conferido por 2 Enfermeiros',
      location: 'Bipagem e Validação Concluídas'
    },
    actionProposal: 'Dois profissionais conferem juntos a glicemia capilar, calculam 6 UI de Insulina Regular SC no PEP, bipam a pulseira do paciente e o frasco e assinam a dupla checagem. Como proceder?',
    options: [
      { text: 'Aplicar a dose prescrita após a dupla checagem independente e a leitura ótica.', isCorrect: true },
      { text: 'Dispensar a assinatura do segundo profissional para não atrasar o horário da dieta.', isCorrect: false },
      { text: 'Aspirar a insulina em seringa comum de 5 mL sem conferir a graduação em unidades.', isCorrect: false },
      { text: 'Aplicar dose fixa de 10 UI caso o glicosímetro demore para ligar no posto.', isCorrect: false }
    ],
    explanation: 'Insulina é Medicamento de Alta Vigilância (MAV). A dupla checagem independente da dose em seringa graduada, aliada à bipagem no leito, evita hipoglicemias graves.'
  },
  {
    id: 15,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Ausência de Pulseira no Leito',
    title: 'Medicação em Paciente sem Pulseira Física',
    patient: {
      name: 'Francisco das Chagas Moura',
      age: '72 anos (Nasc: 25/12/1953)',
      bed: 'Enfermaria B - Leito 05',
      recordId: 'PAC-18402',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Pneumonia Comunitária'
    },
    wristband: {
      label: 'Conferência no Braço',
      name: 'Paciente sem Pulseira de Identificação',
      idCode: 'Pulseira Rompida Durante o Banho',
      location: 'Enfermaria B • Leito 05'
    },
    pepRecord: {
      label: 'Prescrição no PEP',
      name: 'Francisco das Chagas Moura',
      idCode: 'Ceftriaxona 1g EV (12/12h)',
      location: 'Horário de Administração Atual'
    },
    actionProposal: 'A pulseira do paciente rompeu no banho. Para não atrasar o antibiótico, a técnica sugere aplicar agora mesmo porque já cuida dele há quatro dias e "o conhece de vista". Qual é a conduta certa?',
    options: [
      { text: 'Aplicar o antibiótico no horário e providenciar uma nova pulseira somente no próximo plantão.', isCorrect: false },
      { text: 'Escrever o número do prontuário em um pedaço de esparadrapo e colar no braço.', isCorrect: false },
      { text: 'Emitir nova pulseira pela TI, conferir os dados e bipar antes de administrar a dose.', isCorrect: true },
      { text: 'Confirmar a identidade apenas perguntando o nome do paciente ao acompanhante do leito ao lado.', isCorrect: false }
    ],
    explanation: 'Confiar na memória ("conheço de vista") é causa frequente de troca de pacientes. Sem pulseira legível e conferida, não se administram medicamentos; a reimpressão pela TI leva segundos.'
  },
  {
    id: 16,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Repulseiramento Seguro',
    title: 'Substituição de Pulseira Desgastada',
    patient: {
      name: 'Ana Paula Rodrigues',
      age: '33 anos (Nasc: 10/07/1993)',
      bed: 'Maternidade - Leito 03',
      recordId: 'PAC-88401',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Puerpério Pós-Cesárea'
    },
    wristband: {
      label: 'Nova Pulseira Impressa',
      name: 'Ana Paula Rodrigues',
      idCode: 'PAC-88401 • Código de Barras Nítido',
      location: 'Maternidade • Leito 03'
    },
    pepRecord: {
      label: 'Módulo de Identificação TI',
      name: 'Ana Paula Rodrigues',
      idCode: 'Nova Pulseira Conferida com RG e Bipada',
      location: 'Maternidade • Leito 03'
    },
    actionProposal: 'Ao notar que a pulseira anterior estava úmida e com o código borrado, a enfermagem imprimiu uma nova pulseira, conferiu com os dados da paciente e validou a leitura no scanner. Como avaliar?',
    options: [
      { text: 'Manter a pulseira antiga no outro braço para não perder o registro inicial.', isCorrect: false },
      { text: 'Passar fita adesiva sobre a pulseira borrada em vez de emitir uma etiqueta nova.', isCorrect: false },
      { text: 'Digitar o código manualmente no PEP todas as vezes para evitar gasto de etiqueta.', isCorrect: false },
      { text: 'Seguir com os cuidados rastreados utilizando a nova pulseira conferida no PEP.', isCorrect: true }
    ],
    explanation: 'Manter a pulseira íntegra, limpa e legível garante a continuidade da identificação segura e evita erros na leitura ótica beira-leito.'
  },
  {
    id: 17,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Interação Medicamentosa Crítica',
    title: 'Alerta de Interação no Apoio à Decisão TI',
    patient: {
      name: 'Sebastião Gomes Nogueira',
      age: '67 anos (Nasc: 14/09/1959)',
      bed: 'Clínica Médica - Leito 10',
      recordId: 'PAC-50123',
      allergies: ['Uso Contínuo de Varfarina (Anticoagulante)'],
      diagnosis: 'Trombose Venosa Profunda'
    },
    wristband: {
      label: 'Pulseira no Braço',
      name: 'Sebastião Gomes Nogueira',
      idCode: 'PAC-50123 • Leito 10',
      location: 'Clínica Médica'
    },
    pepRecord: {
      label: 'Apoio à Decisão Clínica (PEP)',
      name: 'Sebastião Gomes Nogueira',
      idCode: 'Varfarina Oral + Fluconazol EV (Risco Hemorrágico)',
      location: 'Alerta Farmacológico Ativo'
    },
    actionProposal: 'O PEP dispara alerta de interação grave: o uso conjunto de Fluconazol EV eleva muito o efeito da Varfarina, gerando risco iminente de hemorragia. Qual é a conduta correta?',
    options: [
      { text: 'Reter o antifúngico e acionar a Farmácia Clínica e o prescritor para revisão terapêutica.', isCorrect: true },
      { text: 'Administrar os dois medicamentos normalmente com intervalo de duas horas entre eles.', isCorrect: false },
      { text: 'Liberar o Fluconazol porque ambos constam na mesma prescrição eletrônica do dia.', isCorrect: false },
      { text: 'Suspender a Varfarina por conta própria sem notificar o médico ou a equipe.', isCorrect: false }
    ],
    explanation: 'O apoio à decisão clínica existe para prevenir interações graves invisíveis na rotina corrida. A equipe deve suspender a liberação e alinhar alternativa terapêutica ou ajuste com Farmácia e prescritor.'
  },
  {
    id: 18,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Segurança Transfusional',
    title: 'Conferência de Hemocomponente na UTI',
    patient: {
      name: 'Valdir Batista Fonseca',
      age: '45 anos (Tipagem: O Positivo)',
      bed: 'UTI Geral - Leito 01',
      recordId: 'PAC-70092',
      allergies: ['Nenhuma reação transfusional prévia'],
      diagnosis: 'Choque Hemorrágico'
    },
    wristband: {
      label: 'Pulseira Transfusional',
      name: 'Valdir Batista Fonseca',
      idCode: 'PAC-70092 • Tipo O+ • Leito 01',
      location: 'UTI Geral'
    },
    pepRecord: {
      label: 'Agência Transfusional & PEP',
      name: 'Valdir Batista Fonseca',
      idCode: 'Bolsa O+ #48291 • Prova Cruzada Compatível',
      location: 'Dupla Checagem Beira-Leito Realizada'
    },
    actionProposal: 'Dois profissionais conferem no leito a bolsa de hemácias O+, lote, validade e prova de compatibilidade, bipam a pulseira transfusional de Valdir e verificam sinais vitais basais. O que fazer?',
    options: [
      { text: 'Dispensar a dupla conferência por tratar-se de ambiente de terapia intensiva.', isCorrect: false },
      { text: 'Iniciar a infusão da bolsa conforme o protocolo transfusional e manter monitorização.', isCorrect: true },
      { text: 'Aquecer a bolsa de sangue no micro-ondas do posto antes de instalar no acesso.', isCorrect: false },
      { text: 'Deixar de registrar os sinais vitais iniciais caso o paciente nunca tenha tido reação.', isCorrect: false }
    ],
    explanation: 'A dupla checagem à beira do leito e a leitura ótica entre bolsa, requisição e pulseira transfusional bloqueiam reações hemolíticas graves por troca de hemocomponente.'
  },
  {
    id: 19,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Credenciais Pessoais',
    title: 'Solicitação de Empréstimo de Login no Posto',
    patient: {
      name: 'Terminal TI-ENF-02',
      age: 'Posto de Enfermagem',
      bed: 'Estação de Evolução Clínica',
      recordId: 'SESSÃO-ATIVADA',
      tagType: 'info',
      allergies: ['Auditoria e Rastreabilidade TI'],
      diagnosis: 'Política de Senhas & LGPD'
    },
    wristband: {
      label: 'Solicitação no Terminal',
      name: 'Colega com Senha Expirada',
      idCode: 'Pede Acesso Usando Seu Login Aberto',
      location: 'Posto de Enfermagem'
    },
    pepRecord: {
      label: 'Log Jurídico do Prontuário',
      name: 'Sessão Autenticada com Seu Usuário',
      idCode: 'Assinatura Digital Pessoal e Intransferível',
      location: 'Auditoria PEP Hospitalar'
    },
    actionProposal: 'Um colega diz que sua senha do PEP expirou e pede: "Deixa eu lançar a evolução rápida no seu login que já está aberto?". Qual é a atitude correta?',
    options: [
      { text: 'Liberar o uso desde que o colega digite o próprio nome ao final do texto da evolução.', isCorrect: false },
      { text: 'Digitar sua senha para ele e acompanhar à distância o preenchimento do prontuário.', isCorrect: false },
      { text: 'Negar o empréstimo do login, bloquear o terminal e orientar a reativação da senha junto à TI.', isCorrect: true },
      { text: 'Utilizar uma conta genérica compartilhada do setor até a próxima atualização do sistema.', isCorrect: false }
    ],
    explanation: 'O login no PEP equivale à assinatura digital pessoal com valor ético e jurídico. Emprestar credenciais quebra a rastreabilidade exigida pela LGPD e responsabiliza o titular da conta.'
  },
  {
    id: 20,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Proteção de Terminais',
    title: 'Afastamento Rápido do Carrinho Beira-Leito',
    patient: {
      name: 'Estação Móvel PEP-04',
      age: 'Carrinho Beira-Leito',
      bed: 'Corredor das Enfermarias',
      recordId: 'TERMINAL-MOVEL',
      tagType: 'info',
      allergies: ['Segurança da Informação TI'],
      diagnosis: 'Proteção de Tela & Sigilo'
    },
    wristband: {
      label: 'Ação do Profissional',
      name: 'Atalho [Windows + L] Acionado',
      idCode: 'Bloqueio Imediato da Estação',
      location: 'Corredor das Enfermarias'
    },
    pepRecord: {
      label: 'Estado do Prontuário PEP',
      name: 'Tela Bloqueada com Senha',
      idCode: 'Dados Clínicos Ocultos na Tela',
      location: 'Estação Protegida'
    },
    actionProposal: 'Ao ser chamado com urgência para atender uma campainha de quarto, o profissional pressiona [Windows + L] no carrinho beira-leito antes de se afastar. Como avaliar essa ação?',
    options: [
      { text: 'Deveria apenas minimizar a janela do PEP para voltar mais rápido à digitação.', isCorrect: false },
      { text: 'Seria melhor desligar somente o monitor no botão físico deixando o usuário logado.', isCorrect: false },
      { text: 'Poderia pedir para um visitante próximo vigiar o carrinho enquanto atende o quarto.', isCorrect: false },
      { text: 'Confirmar a adequação da atitude, pois o bloqueio imediato protege os dados do PEP.', isCorrect: true }
    ],
    explanation: 'Pressionar [Windows + L] ao se afastar de qualquer terminal leva menos de um segundo e impede acessos não autorizados e exposição de dados de saúde no corredor.'
  },
  {
    id: 21,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Descarte de Documentos',
    title: 'Folha de Passagem de Plantão na Lixeira',
    patient: {
      name: 'Documentos de Plantão',
      age: 'Posto de Enfermagem',
      bed: 'Área Administrativa do Posto',
      recordId: 'IMPRESSOS-PEP',
      tagType: 'info',
      allergies: ['Gestão de Documentos & LGPD'],
      diagnosis: 'Sigilo em Meio Físico'
    },
    wristband: {
      label: 'Material Encontrado',
      name: 'Lista com 15 Pacientes e Medicações',
      idCode: 'Folha Amassada em Lixeira Comum',
      location: 'Posto de Enfermagem'
    },
    pepRecord: {
      label: 'Norma Institucional LGPD',
      name: 'Descarte Seguro de Impressos',
      idCode: 'Fragmentação ou Caixa Lacrada Confidencial',
      location: 'Protocolo de Segurança'
    },
    actionProposal: 'Após a passagem de plantão, você vê um colega amassar a folha impressa com nomes, leitos e diagnósticos de 15 internados e jogá-la na lixeira comum do posto. O que deve ser feito?',
    options: [
      { text: 'Retirar o papel da lixeira comum e encaminhá-lo à fragmentadora ou caixa de descarte seguro.', isCorrect: true },
      { text: 'Rasgar a folha apenas ao meio e devolvê-la ao lixo comum para ganhar espaço.', isCorrect: false },
      { text: 'Usar o verso da folha como rascunho de recados no balcão visível aos visitantes.', isCorrect: false },
      { text: 'Deixar a folha solta sobre a impressora do corredor para conferência do turno seguinte.', isCorrect: false }
    ],
    explanation: 'A LGPD protege dados pessoais tanto em meio digital quanto físico. Documentos impressos com informações de pacientes devem ser fragmentados antes do descarte definitivo.'
  },
  {
    id: 22,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Identificação Ativa do Paciente',
    title: 'Confirmação Verbal Antes de Medicação Oral',
    patient: {
      name: 'Geraldo Magela Cardoso',
      age: '38 anos (Nasc: 30/05/1988)',
      bed: 'Clínica Médica - Leito 09',
      recordId: 'PAC-66321',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Pós-operatório de Apendicectomia'
    },
    wristband: {
      label: 'Pulseira no Braço',
      name: 'Geraldo Magela Cardoso',
      idCode: 'PAC-66321 • Nasc: 30/05/1988',
      location: 'Clínica Médica • Leito 09'
    },
    pepRecord: {
      label: 'Prescrição no PEP',
      name: 'Geraldo Magela Cardoso',
      idCode: 'Paracetamol 750mg VO • Horário Conferido',
      location: 'Leitura Ótica Validada'
    },
    actionProposal: 'A técnica pergunta abertamente: "Por favor, me diga seu nome completo e data de nascimento?", confere as respostas com a pulseira e bipa o comprimido de Paracetamol 750mg no PEP. Qual a conduta?',
    options: [
      { text: 'Substituir por pergunta fechada ("Você é o Sr. Geraldo?") para terminar a medicação mais rápido.', isCorrect: false },
      { text: 'Entregar o medicamento para tomada assistida após a identificação ativa e leitura ótica.', isCorrect: true },
      { text: 'Deixar o comprimido na mesa de cabeceira para o paciente ingerir quando desejar.', isCorrect: false },
      { text: 'Conferir apenas o nome escrito na porta da enfermaria se o paciente estiver conversando.', isCorrect: false }
    ],
    explanation: 'Perguntas abertas estimulam o paciente a participar ativamente da própria segurança e evitam respostas automáticas "sim" de pessoas sonolentas ou confusas.'
  },
  {
    id: 23,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Farmácia Clínica & Pediatria',
    title: 'Validação de Dose Pediátrica por Peso',
    patient: {
      name: 'Miguel Henrique Vasconcelos',
      age: '6 anos (Peso atual: 21 kg)',
      bed: 'Pediatria - Leito 04',
      recordId: 'PAC-PED-1102',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Pneumonia Bacteriana Comunitária'
    },
    wristband: {
      label: 'Pulseira Pediátrica',
      name: 'Miguel Henrique Vasconcelos',
      idCode: 'PAC-PED-1102 • Peso: 21 kg',
      location: 'Ala Pediátrica • Leito 04'
    },
    pepRecord: {
      label: 'Validação da Farmácia Clínica',
      name: 'Miguel Henrique Vasconcelos',
      idCode: 'Amoxicilina + Clavulanato • Dose Unitária (mg/kg)',
      location: 'PEP Pediatria Validado'
    },
    actionProposal: 'A Farmácia Clínica validou no PEP o cálculo por mg/kg conforme o peso atual de 21 kg, dispensou a dose unitária identificada e a enfermagem bipou a pulseira infantil. Como prosseguir?',
    options: [
      { text: 'Arredondar para a dose padrão de adulto caso a criança aparente ser mais alta que a média.', isCorrect: false },
      { text: 'Utilizar o peso anotado em uma internação de seis meses atrás sem conferir a balança atual.', isCorrect: false },
      { text: 'Administrar a dose pediátrica após confirmar o peso, a validação farmacêutica e a bipagem.', isCorrect: true },
      { text: 'Entregar o frasco inteiro na cabeceira para que a acompanhante calcule e administre as doses.', isCorrect: false }
    ],
    explanation: 'Em pediatria, pequenas variações de dose podem causar toxicidade ou subdosagem. Peso atualizado, validação farmacêutica e dispensação unitária bipada protegem a criança.'
  },
  {
    id: 24,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Segurança Nutricional',
    title: 'Entrega de Dieta com Restrição Alimentar',
    patient: {
      name: 'Beatriz Monteiro Nogueira',
      age: '41 anos (Nasc: 18/03/1985)',
      bed: 'Clínica Médica - Leito 11',
      recordId: 'PAC-79920',
      allergies: ['Alergia a Frutos do Mar e Glúten'],
      diagnosis: 'Doença Celíaca / Internação Clínica'
    },
    wristband: {
      label: 'Pulseira da Paciente',
      name: 'Beatriz Monteiro Nogueira',
      idCode: 'PAC-79920 • Leito 11',
      location: 'Clínica Médica'
    },
    pepRecord: {
      label: 'Prescrição Dietética SND & PEP',
      name: 'Beatriz Monteiro Nogueira',
      idCode: 'Dieta Hiperproteica Isenta de Glúten e Crustáceos',
      location: 'Etiqueta Térmica Conferida'
    },
    actionProposal: 'Antes de entregar a refeição, a copeira e a técnica conferem o nome completo na etiqueta térmica da bandeja, a restrição descrita no PEP e o código de barras da pulseira. Qual a conduta?',
    options: [
      { text: 'Entregar uma bandeja comum e pedir que a paciente retire os itens proibidos do prato.', isCorrect: false },
      { text: 'Conferir apenas o número do quarto na porta porque alergia alimentar não exige leitura de pulseira.', isCorrect: false },
      { text: 'Substituir a refeição pela do leito vizinho caso haja atraso na cozinha dietética.', isCorrect: false },
      { text: 'Entregar a refeição especial após confirmar a correspondência entre dieta e pulseira.', isCorrect: true }
    ],
    explanation: 'A Meta 1 também abrange a entrega de dietas hospitalares. Conferir pulseira e etiqueta nutricional evita reações alérgicas graves ou contaminação por alimentos restritos.'
  },
  {
    id: 25,
    stage: 'internacao',
    category: 'centro-cirurgico',
    categoryLabel: '🏥 Centro Cirúrgico: Time-Out (Meta 4)',
    title: 'Pausa Cirúrgica Antes da Incisão',
    patient: {
      name: 'Fábio Júnior Cavalcante',
      age: '54 anos (Nasc: 07/08/1972)',
      bed: 'CC - Sala Cirúrgica 02',
      recordId: 'PAC-88102',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Colecistectomia Videolaparoscópica'
    },
    wristband: {
      label: 'Pulseira Cirúrgica',
      name: 'Fábio Júnior Cavalcante',
      idCode: 'PAC-88102 • Colecistectomia',
      location: 'Centro Cirúrgico • Sala 02'
    },
    pepRecord: {
      label: 'Checklist Cirurgia Segura (PEP)',
      name: 'Fábio Júnior Cavalcante',
      idCode: 'Time-Out Registrado com Toda a Equipe',
      location: 'Sala Cirúrgica 02'
    },
    actionProposal: 'Com o paciente em sala, cirurgião, anestesista e enfermagem realizam o Time-Out: confirmam em voz alta paciente, procedimento, sítio cirúrgico, alergias e equipamentos no PEP. Como proceder?',
    options: [
      { text: 'Autorizar o início da incisão após a conclusão e registro do Time-Out cirúrgico.', isCorrect: true },
      { text: 'Dispensar a confirmação em voz alta quando a equipe já operou outro caso parecido hoje.', isCorrect: false },
      { text: 'Preencher o checklist cirúrgico no sistema somente após a saída do paciente da sala.', isCorrect: false },
      { text: 'Conferir o procedimento exclusivamente pelo quadro branco afixado no corredor.', isCorrect: false }
    ],
    explanation: 'A pausa cirúrgica (Time-Out) prevista na Meta 4 garante que toda a equipe alinhe verbalmente paciente, procedimento e sítio correto imediatamente antes da incisão.'
  },
  {
    id: 26,
    stage: 'internacao',
    category: 'centro-cirurgico',
    categoryLabel: '🏥 Centro Cirúrgico: Lateralidade (Meta 4)',
    title: 'Cirurgia de Membro sem Demarcação Prévia',
    patient: {
      name: 'César Augusto Ribeiro',
      age: '62 anos (Nasc: 19/10/1964)',
      bed: 'CC - Sala Cirúrgica 01',
      recordId: 'PAC-92014',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Artroplastia Total de Joelho Direito'
    },
    wristband: {
      label: 'Pulseira Cirúrgica',
      name: 'César Augusto Ribeiro',
      idCode: 'PAC-92014 • Joelho Direito',
      location: 'Centro Cirúrgico • Sala 01'
    },
    pepRecord: {
      label: 'Mapa e Checklist PEP',
      name: 'César Augusto Ribeiro',
      idCode: 'Demarcação de Lateralidade Pendente no Membro',
      location: 'Centro Cirúrgico • Sala 01'
    },
    actionProposal: 'O paciente já foi anestesiado na sala operatória, porém percebe-se que o membro cirúrgico não recebeu demarcação prévia de lateralidade antes da indução. Qual é a conduta correta?',
    options: [
      { text: 'Desenhar a marcação às pressas guiando-se apenas pelo mapa cirúrgico do corredor.', isCorrect: false },
      { text: 'Adiar a incisão até confirmar lado e paciente via prontuário, imagem e cirurgião.', isCorrect: true },
      { text: 'Operar o joelho que parecer apresentar maior inchaço no exame visual na mesa.', isCorrect: false },
      { text: 'Telefonar para a recepção perguntando qual lado foi informado na guia de internação.', isCorrect: false }
    ],
    explanation: 'A falta de demarcação prévia de lateralidade exige parada imediata de segurança e confirmação inequívoca com exames de imagem, prontuário e cirurgião para prevenir eventos adversos graves.'
  },
  {
    id: 27,
    stage: 'internacao',
    category: 'uti',
    categoryLabel: '🛏️ UTI: Droga Vasoativa de Alta Vigilância',
    title: 'Instalação de Noradrenalina em Bomba Inteligente',
    patient: {
      name: 'Domingos Sávio Pereira',
      age: '68 anos (Nasc: 02/04/1958)',
      bed: 'UTI Geral - Leito 03',
      recordId: 'PAC-65521',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Choque Séptico em Monitorização'
    },
    wristband: {
      label: 'Pulseira UTI',
      name: 'Domingos Sávio Pereira',
      idCode: 'PAC-65521 • Leito 03',
      location: 'UTI Geral'
    },
    pepRecord: {
      label: 'Prescrição UTI (Dupla Checagem)',
      name: 'Domingos Sávio Pereira',
      idCode: 'Noradrenalina 8 mg/100 mL • Vazão: 5 mL/h',
      location: 'Bomba Inteligente Programada'
    },
    actionProposal: 'Dois profissionais conferem juntos a concentração da solução de Noradrenalina, a programação de 5 mL/h na bomba inteligente e bipam bolsa e pulseira no leito da UTI. O que fazer?',
    options: [
      { text: 'Administrar em bolus rápido na seringa para elevar a pressão arterial em segundos.', isCorrect: false },
      { text: 'Deixar que apenas um profissional confira e registre as duas assinaturas no sistema.', isCorrect: false },
      { text: 'Iniciar a infusão contínua monitorada após a dupla checagem independente da bomba.', isCorrect: true },
      { text: 'Conectar a droga vasoativa na mesma via utilizada para antibióticos em bolus.', isCorrect: false }
    ],
    explanation: 'Drogas vasoativas possuem estreita janela terapêutica. A dupla checagem de concentração, vazão e via exclusiva em bomba inteligente assegura estabilidade hemodinâmica ao paciente crítico.'
  },
  {
    id: 28,
    stage: 'internacao',
    category: 'uti',
    categoryLabel: '🛏️ UTI: Programação de Bomba de Infusão',
    title: 'Conferência de Vazão de Sedativo Contínuo',
    patient: {
      name: 'Cláudia Regina Bastos',
      age: '58 anos (Nasc: 29/01/1968)',
      bed: 'UTI Geral - Leito 07',
      recordId: 'PAC-70193',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Insuficiência Respiratória Aguda'
    },
    wristband: {
      label: 'Pulseira UTI',
      name: 'Cláudia Regina Bastos',
      idCode: 'PAC-70193 • Leito 07',
      location: 'UTI Geral'
    },
    pepRecord: {
      label: 'Prescrição PEP vs Bomba',
      name: 'Cláudia Regina Bastos',
      idCode: 'Prescrito: 4 mL/h • Digitado na Bomba: 40 mL/h',
      location: 'UTI Geral • Leito 07'
    },
    actionProposal: 'Durante a conferência antes de abrir a pinça do equipo, percebe-se que o sedativo prescrito a 4 mL/h no PEP foi digitado na bomba de infusão como 40 mL/h. Qual é a conduta imediata?',
    options: [
      { text: 'Iniciar a 40 mL/h nos primeiros minutos para sedar rápido e reduzir depois.', isCorrect: false },
      { text: 'Manter 40 mL/h observando o monitor cardíaco enquanto a paciente estiver estável.', isCorrect: false },
      { text: 'Solicitar ajuste na prescrição do PEP para coincidir com o valor digitado na bomba.', isCorrect: false },
      { text: 'Bloquear o início da infusão, corrigir a bomba para 4 mL/h e realizar dupla checagem.', isCorrect: true }
    ],
    explanation: 'Erros de casa decimal em bombas de infusão multiplicam a dose em 10 vezes, podendo causar depressão respiratória grave e parada cardiorrespiratória. Sempre confira o visor da bomba contra o PEP.'
  },
  {
    id: 29,
    stage: 'ambulatorio',
    category: 'hemodialise',
    categoryLabel: '🩺 Hemodiálise: Rastreabilidade de Filtro',
    title: 'Início de Sessão com Dialisador Individual',
    patient: {
      name: 'Vera Lúcia Miranda',
      age: '49 anos (Nasc: 12/06/1977)',
      bed: 'Hemodiálise - Cadeira 04',
      recordId: 'PAC-HD-3021',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Doença Renal Crônica em TRS'
    },
    wristband: {
      label: 'Pulseira de Hemodiálise',
      name: 'Vera Lúcia Miranda',
      idCode: 'PAC-HD-3021 • Dialisador FX-80',
      location: 'Hemodiálise • Cadeira 04'
    },
    pepRecord: {
      label: 'Prontuário de Nefrologia',
      name: 'Vera Lúcia Miranda',
      idCode: 'Peso Seco, Ultrafiltração e Filtro Validados',
      location: 'Sistema NefroTI • Cadeira 04'
    },
    actionProposal: 'A técnica bipa a pulseira da paciente e o código do dialisador exclusivo, confirmando peso seco, meta de ultrafiltração e anticoagulação no prontuário eletrônico. O que fazer?',
    options: [
      { text: 'Iniciar a sessão com segurança após confirmar a rastreabilidade de filtro e parâmetros.', isCorrect: true },
      { text: 'Conectar a máquina antes de bipar quando a paciente já realiza sessões no mesmo horário.', isCorrect: false },
      { text: 'Aproveitar o filtro validado na cadeira vizinha caso falte insumo na sala.', isCorrect: false },
      { text: 'Alterar o peso seco manualmente na máquina sem registro clínico correspondente.', isCorrect: false }
    ],
    explanation: 'A vinculação ótica entre paciente e dialisador exclusivo, associada à conferência dos parâmetros prescritos, assegura terapia dialítica livre de contaminação cruzada e intercorrências.'
  },
  {
    id: 30,
    stage: 'ambulatorio',
    category: 'hemodialise',
    categoryLabel: '🩺 Hemodiálise: Segurança de Dispositivo',
    title: 'Dialisador com Rótulo Borrado e Rasgado',
    patient: {
      name: 'Oswaldo Costa Lima',
      age: '53 anos (Nasc: 05/03/1973)',
      bed: 'Hemodiálise - Cadeira 02',
      recordId: 'PAC-HD-2890',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Insuficiência Renal Crônica'
    },
    wristband: {
      label: 'Pulseira do Paciente',
      name: 'Oswaldo Costa Lima',
      idCode: 'PAC-HD-2890 • Cadeira 02',
      location: 'Setor de Hemodiálise'
    },
    pepRecord: {
      label: 'Dialisador na Estante',
      name: 'Etiqueta Úmida com Nome Ilegível',
      idCode: 'Código de Barras Danificado / Sem Leitura',
      location: 'Sala de Reprocessamento'
    },
    actionProposal: 'Um dialisador retirado da estante apresenta a etiqueta rasgada e com o nome apagado. Um colega sugere instalá-lo porque "costuma ficar nessa prateleira". Qual é a conduta certa?',
    options: [
      { text: 'Conectar o filtro guiando-se pela posição da prateleira e imprimir etiqueta nova depois.', isCorrect: false },
      { text: 'Descartar o filtro sem identificação legível e abrir um dispositivo novo rastreado.', isCorrect: true },
      { text: 'Mostrar o dispositivo ao paciente para ver se ele reconhece o próprio filtro pelo aspecto.', isCorrect: false },
      { text: 'Reprocessar novamente o filtro sem nome e utilizá-lo no turno seguinte.', isCorrect: false }
    ],
    explanation: 'Dialisadores sem identificação clara e íntegra oferecem grave risco de transmissão de hepatites e HIV por troca de paciente. Na dúvida ou ilegibilidade, o dispositivo deve ser descartado.'
  },
  {
    id: 31,
    stage: 'internacao',
    category: 'farmacia',
    categoryLabel: '💊 Farmácia Central: Eletrólito Concentrado',
    title: 'Infusão de Cloreto de Potássio 19,1%',
    patient: {
      name: 'Mateus Henrique Barbosa',
      age: '37 anos (Nasc: 21/07/1989)',
      bed: 'Clínica Cirúrgica - Leito 09',
      recordId: 'PAC-55419',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Hipocalemia em Correção'
    },
    wristband: {
      label: 'Pulseira no Braço',
      name: 'Mateus Henrique Barbosa',
      idCode: 'PAC-55419 • Leito 09',
      location: 'Clínica Cirúrgica'
    },
    pepRecord: {
      label: 'Dispensação Farmácia & PEP',
      name: 'Mateus Henrique Barbosa',
      idCode: 'KCl 19,1% Diluído em SF 0,9% 500 mL • Rótulo MAV',
      location: 'Dupla Checagem para Bomba de Infusão'
    },
    actionProposal: 'A bolsa com Cloreto de Potássio já veio diluída pela Farmácia em SF 0,9% 500 mL, com rótulo vermelho de Alta Vigilância e conferida por dois profissionais antes da bomba de infusão. O que fazer?',
    options: [
      { text: 'Retirar o rótulo vermelho da bolsa para não causar preocupação ao acompanhante.', isCorrect: false },
      { text: 'Desprezar metade do soro para acelerar a correção do potássio sem prescrição.', isCorrect: false },
      { text: 'Iniciar a infusão em bomba após confirmar a diluição, rotulagem MAV e dupla checagem.', isCorrect: true },
      { text: 'Substituir por ampola pura em bolus direto na veia em casos de maior urgência.', isCorrect: false }
    ],
    explanation: 'Cloreto de Potássio concentrado nunca deve ser aplicado puro ou em bolus (risco fatal de parada cardíaca). A diluição padronizada na farmácia, rotulagem MAV e infusão em bomba garantem segurança.'
  },
  {
    id: 32,
    stage: 'internacao',
    category: 'farmacia',
    categoryLabel: '💊 Farmácia & Urgência: Medicamentos LASA',
    title: 'Ampolas Semelhantes na Mesma Divisória',
    patient: {
      name: 'Renato Oliveira Barros',
      age: '60 anos (Nasc: 15/11/1966)',
      bed: 'Urgência - Sala Vermelha 01',
      recordId: 'PAC-33108',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Choque Cardiogênico'
    },
    wristband: {
      label: 'Pulseira de Emergência',
      name: 'Renato Oliveira Barros',
      idCode: 'PAC-33108 • Sala Vermelha 01',
      location: 'Pronto Atendimento'
    },
    pepRecord: {
      label: 'Prescrição Urgência PEP',
      name: 'Renato Oliveira Barros',
      idCode: 'Prescrito: Dobutamina • Na Gaveta: Dopamina Misturada',
      location: 'Carrinho de Emergência'
    },
    actionProposal: 'Durante o atendimento de emergência, nota-se que ampolas de Dopamina foram guardadas na divisória de Dobutamina (nomes e frascos semelhantes). Qual deve ser a ação imediata?',
    options: [
      { text: 'Aspirar a ampola encontrada porque ambas têm efeito cardiovascular semelhante.', isCorrect: false },
      { text: 'Deixar as ampolas juntas na gaveta e relatar a mistura apenas na passagem de plantão.', isCorrect: false },
      { text: 'Aplicar a medicação trocada e justificar depois como equivalente terapêutico no PEP.', isCorrect: false },
      { text: 'Segregar os frascos LASA com alerta visual e confirmar cada letra do rótulo antes do uso.', isCorrect: true }
    ],
    explanation: 'Medicamentos LASA (Look-Alike / Sound-Alike), como Dopamina e Dobutamina, exigem separação física, etiquetas de destaque e conferência rigorosa letra por letra antes da aspiração.'
  },
  {
    id: 33,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Segurança de Credenciais',
    title: 'Post-it com Login e Senha no Monitor',
    patient: {
      name: 'Posto de Enfermagem - PC 03',
      age: 'Estação Compartilhada',
      bed: 'Ala de Internação Adulto',
      recordId: 'TI-SEC-882',
      tagType: 'info',
      allergies: ['Segurança da Informação TI'],
      diagnosis: 'Proteção de Acesso ao PEP'
    },
    wristband: {
      label: 'Achado no Terminal',
      name: 'Bilhete Adesivo Colado na Tela',
      idCode: 'Contém Usuário e Senha de Colega no PEP',
      location: 'Balcão Aberto do Posto'
    },
    pepRecord: {
      label: 'Política de Segurança da Informação',
      name: 'Acesso Individual por Senha Sigilosa',
      idCode: 'Proibido Anotar Credenciais em Locais Visíveis',
      location: 'Auditoria TI'
    },
    actionProposal: 'Ao iniciar o turno no computador do posto, você encontra um post-it colado na borda do monitor com o usuário e a senha do PEP de outro colaborador. Qual é a conduta adequada?',
    options: [
      { text: 'Retirar e destruir o papel, notificar o titular e a TI para troca de senha e proteger o acesso.', isCorrect: true },
      { text: 'Deixar o bilhete colado durante a noite para agilizar atendimentos de intercorrência.', isCorrect: false },
      { text: 'Cobrir o post-it com fita adesiva transparente para evitar que caia da borda do monitor.', isCorrect: false },
      { text: 'Usar a senha do bilhete temporariamente caso ainda não tenha solicitado seu acesso à TI.', isCorrect: false }
    ],
    explanation: 'Anotar senhas em papéis no monitor expõe o prontuário eletrônico a terceiros, visitantes e acessos indevidos, violando a LGPD e a responsabilidade profissional sobre o usuário.'
  },
  {
    id: 34,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Sigilo em Redes Sociais',
    title: 'Foto de Prontuário em Aplicativo de Mensagens',
    patient: {
      name: 'Patrícia Helena Duarte',
      age: '29 anos (Nasc: 16/09/1997)',
      bed: 'Clínica Médica - Leito 06',
      recordId: 'PAC-44109',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Investigação Clínica'
    },
    wristband: {
      label: 'Ação Observada',
      name: 'Foto da Tela do PEP no Celular',
      idCode: 'Envio Planejado para Grupo de Colegas',
      location: 'Posto de Enfermagem'
    },
    pepRecord: {
      label: 'Conformidade LGPD & Ética',
      name: 'Patrícia Helena Duarte',
      idCode: 'Discussão Clínica Restrita ao PEP Oficial',
      location: 'Comitê de Privacidade'
    },
    actionProposal: 'Um colega tira foto da folha de internação e do diagnóstico de uma paciente com o celular pessoal para comentar o caso em um grupo de bate-papo. Qual atitude deve ser tomada?',
    options: [
      { text: 'Autorizar o envio desde que o colega recorte o número do CPF antes de mandar no grupo.', isCorrect: false },
      { text: 'Permitir o envio utilizando o recurso de visualização única do aplicativo de mensagens.', isCorrect: false },
      { text: 'Solicitar a exclusão imediata da imagem e manter a discussão clínica apenas no PEP oficial.', isCorrect: true },
      { text: 'Enviar somente se todos os integrantes do grupo trabalharem no mesmo plantão hospitalar.', isCorrect: false }
    ],
    explanation: 'Fotografar e enviar dados de pacientes em redes ou mensageiros pessoais cria cópias sem controle de segurança e configura grave violação ao sigilo médico e à LGPD.'
  },
  {
    id: 35,
    stage: 'internacao',
    category: 'laboratorio',
    categoryLabel: '🧪 Laboratório: Coleta Rastreada no Leito',
    title: 'Etiquetagem de Tubos Beira-Leito',
    patient: {
      name: 'Eduardo Felipe Cunha',
      age: '46 anos (Nasc: 09/05/1980)',
      bed: 'Clínica Médica - Leito 14',
      recordId: 'PAC-66380',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Investigação Infecciosa'
    },
    wristband: {
      label: 'Pulseira e Scanner Portátil',
      name: 'Eduardo Felipe Cunha',
      idCode: 'PAC-66380 • Nasc: 09/05/1980',
      location: 'Clínica Médica • Leito 14'
    },
    pepRecord: {
      label: 'Sistema Laboratorial LIS',
      name: 'Eduardo Felipe Cunha',
      idCode: 'Etiquetas Impressas e Coladas no Leito',
      location: 'Hemograma e Bioquímica'
    },
    actionProposal: 'No quarto, o flebotomista confirma nome e data de nascimento com Eduardo, escaneia a pulseira, coleta o sangue e imprime e cola as etiquetas nos tubos na frente do paciente. Como proceder?',
    options: [
      { text: 'Imprimir as etiquetas de todos os leitos da ala juntas antes de iniciar a ronda.', isCorrect: false },
      { text: 'Levar os tubos sem rótulo até o laboratório para etiquetar na bancada com mais calma.', isCorrect: false },
      { text: 'Pedir que o paciente segure os tubos vazios enquanto outro leito da enfermaria é atendido.', isCorrect: false },
      { text: 'Encaminhar as amostras ao laboratório após concluir a coleta rastreada no leito.', isCorrect: true }
    ],
    explanation: 'A impressão e aplicação imediata das etiquetas após conferência ativa e leitura ótica da pulseira no leito elimina o risco de inversão de amostras entre quartos.'
  },
  {
    id: 36,
    stage: 'internacao',
    category: 'beira-leito',
    categoryLabel: '🛏️ Internação: Remanejamento de Leito',
    title: 'Troca Recente de Leito Ainda Não Atualizada',
    patient: {
      name: 'Silvana Aparecida Rocha',
      age: '50 anos (Nasc: 24/03/1976)',
      bed: 'Enfermaria Geral - Novo Leito: 10',
      recordId: 'PAC-77142',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Dor Abdominal a Esclarecer'
    },
    wristband: {
      label: 'Pulseira no Braço',
      name: 'Silvana Aparecida Rocha',
      idCode: 'PAC-77142 • Leito Anterior: 06',
      location: 'Enfermaria Geral • Leito Atual: 10'
    },
    pepRecord: {
      label: 'Mapa do Posto (Desatualizado)',
      name: 'Ocupante Anterior do Leito 10: Maria Lúcia',
      idCode: 'PAC-77099 • Transferência Ainda Não Lançada',
      location: 'Enfermaria Geral • Leito 10'
    },
    actionProposal: 'Silvana foi remanejada do Leito 06 para o Leito 10 há 20 minutos, mas o PEP ainda mostra outro nome no Leito 10 e a medicação foi trazida com base no leito antigo. O que fazer?',
    options: [
      { text: 'Atualizar o leito no PEP e conferir nome completo e pulseira antes de seguir.', isCorrect: true },
      { text: 'Aplicar a medicação destinada ao Leito 10 guiando-se pelo mapa impresso do início do turno.', isCorrect: false },
      { text: 'Apenas trocar a placa de papel na porta do quarto sem atualizar o prontuário eletrônico.', isCorrect: false },
      { text: 'Deixar os comprimidos sobre a mesa até que o sistema atualize a movimentação sozinho.', isCorrect: false }
    ],
    explanation: 'Remanejamentos internos são momentos críticos para troca de medicação. Nunca confie apenas no número do quarto: atualize a movimentação no PEP e confira sempre pulseira e dois identificadores.'
  },
  {
    id: 37,
    stage: 'internacao',
    category: 'farmacia',
    categoryLabel: '🎗️ Farmácia Oncológica: Alta Vigilância',
    title: 'Dupla Checagem de Quimioterapia Antineoplásica',
    patient: {
      name: 'Marlene Ferreira Góes',
      age: '56 anos (Nasc: 13/12/1970)',
      bed: 'Unidade Oncológica - Leito 03',
      recordId: 'PAC-ONCO-991',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Protocolo Quimioterápico — Ciclo 3'
    },
    wristband: {
      label: 'Pulseira Oncológica',
      name: 'Marlene Ferreira Góes',
      idCode: 'PAC-ONCO-991 • Superfície Corporal Conferida',
      location: 'Oncologia Clínica • Leito 03'
    },
    pepRecord: {
      label: 'Prescrição Oncológica PEP',
      name: 'Marlene Ferreira Góes',
      idCode: 'Dupla Validação: 2 Farmacêuticos + 2 Enfermeiros',
      location: 'Central de Misturas & Beira-Leito'
    },
    actionProposal: 'A bolsa de quimioterapia passou por cálculo conferido por dois farmacêuticos e dupla checagem independente de dois enfermeiros, seguida da bipagem da pulseira no leito. Como agir?',
    options: [
      { text: 'Dispensar a dupla checagem a partir do terceiro ciclo por se tratar de protocolo repetido.', isCorrect: false },
      { text: 'Iniciar a infusão segura após toda a conferência multidisciplinar e leitura ótica.', isCorrect: true },
      { text: 'Acelerar a bomba de infusão por conta própria para finalizar o tratamento mais cedo.', isCorrect: false },
      { text: 'Utilizar bolsa manipulada para outro paciente caso possua o mesmo peso corporal.', isCorrect: false }
    ],
    explanation: 'Antineoplásicos são medicamentos de altíssimo risco. A dupla checagem independente em farmácia e enfermagem, somada à bipagem no leito, assegura dose e paciente corretos.'
  },
  {
    id: 38,
    stage: 'ambulatorio',
    category: 'radiologia',
    categoryLabel: '🩻 Radiologia: Contraste & Alergias',
    title: 'Tomografia com Contraste em Paciente Alérgica',
    patient: {
      name: 'Rosângela Soares Pontes',
      age: '44 anos (Nasc: 04/07/1982)',
      bed: 'Tomografia - Sala 01',
      recordId: 'PAC-RAD-442',
      allergies: ['Alergia Grave a Contraste Iodado'],
      diagnosis: 'Investigação Abdominal'
    },
    wristband: {
      label: 'Pulseira de Identificação',
      name: 'Rosângela Soares Pontes',
      idCode: 'PAC-RAD-442 • Alerta: Contraste Iodado',
      location: 'Diagnóstico por Imagem'
    },
    pepRecord: {
      label: 'Alerta Clínico no PEP',
      name: 'Rosângela Soares Pontes',
      idCode: 'Solicitação: TC com Contraste (Alerta Vermelho Ativo)',
      location: 'Tomografia • Sala 01'
    },
    actionProposal: 'A paciente foi posicionada para Tomografia com contraste iodado, mas ao abrir o PEP e checar a pulseira nota-se registro de alergia grave a iodo. Qual é a conduta correta?',
    options: [
      { text: 'Injetar o contraste em velocidade reduzida deixando um antialérgico separado na bancada.', isCorrect: false },
      { text: 'Trocar o tipo de exame por conta própria sem comunicar o médico radiologista.', isCorrect: false },
      { text: 'Suspender imediatamente a injeção de contraste e acionar o radiologista e o médico solicitante.', isCorrect: true },
      { text: 'Seguir com a injeção se a paciente disser que não teve alergia no último exame há anos.', isCorrect: false }
    ],
    explanation: 'Administrar contraste iodado em paciente com alergia grave registrada pode desencadear choque anafilático fatal. A equipe deve interromper o procedimento e discutir alternativa ou dessensibilização médica.'
  },
  {
    id: 39,
    stage: 'internacao',
    category: 'ccih',
    categoryLabel: '🧼 CCIH: Prevenção de Infecções (Meta 5)',
    title: 'Higiene das Mãos e Desinfecção de Conector',
    patient: {
      name: 'Júlio César Teixeira',
      age: '52 anos (Nasc: 27/02/1974)',
      bed: 'Clínica Médica - Leito 04',
      recordId: 'PAC-98112',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Terapia Intravenosa Periférica'
    },
    wristband: {
      label: 'Pulseira no Braço',
      name: 'Júlio César Teixeira',
      idCode: 'PAC-98112 • Leito 04',
      location: 'Clínica Médica'
    },
    pepRecord: {
      label: 'Checklist Assistencial CCIH',
      name: 'Júlio César Teixeira',
      idCode: 'Álcool 70% Antes do Contato + Fricção do Hub (15s)',
      location: 'Protocolo IRAS'
    },
    actionProposal: 'Antes de administrar medicação no cateter venoso, o profissional higienizou as mãos com preparação alcoólica a 70% e friccionou o conector com swab de álcool por 15 segundos. Como avaliar?',
    options: [
      { text: 'Poderia dispensar a higiene das mãos caso estivesse usando as mesmas luvas do leito anterior.', isCorrect: false },
      { text: 'Não seria necessário desinfetar o conector quando a infusão for apenas de soro fisiológico.', isCorrect: false },
      { text: 'Deveria apenas enxaguar rapidamente as mãos com água corrente sem sabão ou álcool.', isCorrect: false },
      { text: 'Prosseguir com a infusão, pois a prática asséptica cumpre a Meta 5 e previne infecções.', isCorrect: true }
    ],
    explanation: 'A higiene das mãos nos 5 momentos preconizados pela OMS e a desinfecção do conector por 15 segundos são as barreiras mais eficazes contra infecções relacionadas à assistência.'
  },
  {
    id: 40,
    stage: 'internacao',
    category: 'lgpd',
    categoryLabel: '💻 TI & LGPD: Auditoria de Acesso ao PEP',
    title: 'Consulta a Prontuário sem Vínculo Assistencial',
    patient: {
      name: 'Fernanda Lúcia Vasconcelos',
      age: '39 anos (Nasc: 19/08/1987)',
      bed: 'Clínica Cirúrgica - Leito 10',
      recordId: 'PAC-11928',
      allergies: ['Nenhuma alergia registrada'],
      diagnosis: 'Internação Pós-Operatória'
    },
    wristband: {
      label: 'Solicitação de Acesso',
      name: 'Colaborador de Outro Setor',
      idCode: 'Sem Participação no Cuidado da Paciente',
      location: 'Terminal Administrativo'
    },
    pepRecord: {
      label: 'Auditoria de Logs do PEP (TI)',
      name: 'Fernanda Lúcia Vasconcelos',
      idCode: 'Acesso Monitorado • Prontuário de Vizinha/Conhecida',
      location: 'Servidor Central de Segurança'
    },
    actionProposal: 'Um colaborador que não atua na assistência da paciente abre o prontuário eletrônico dela no PEP apenas por curiosidade, por ser sua vizinha. Qual é a conduta correta frente a essa situação?',
    options: [
      { text: 'Permitir a leitura rápida desde que o colaborador não imprima nem fotografe nenhuma tela.', isCorrect: false },
      { text: 'Autorizar o acesso caso o colaborador more no mesmo bairro e queira ajudar a família.', isCorrect: false },
      { text: 'Pedir para um colega da enfermaria abrir o prontuário para não registrar o próprio usuário.', isCorrect: false },
      { text: 'Bloquear e reportar a conduta, pois acessar prontuário sem vínculo assistencial viola a LGPD.', isCorrect: true }
    ],
    explanation: 'O acesso ao PEP é estritamente restrito a quem presta assistência direta ou executa função autorizada ligada ao atendimento. Todo acesso gera log auditável e curiosidade é infração grave da LGPD.'
  }
];

window.GAME_CASES = GAME_CASES;
