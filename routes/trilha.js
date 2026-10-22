const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const adSearch = require('../utils/adSearch');

const DATA_DIR = path.join(__dirname, '..', 'data');
const TRILHA_HISTORY_PATH = path.join(DATA_DIR, 'trilha_history.json');
const TRILHA_RANKING_PATH = path.join(DATA_DIR, 'trilha_ranking.json');

function readJSON(filePath, defaultVal = []) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error(`Erro ao ler ${filePath}:`, e.message);
  }
  return defaultVal;
}

function writeJSON(filePath, data) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error(`Erro ao salvar ${filePath}:`, e.message);
    return false;
  }
}

// 6 Metas Internacionais de Segurança do Paciente (OMS / Ministério da Saúde)
// 6 Metas Internacionais de Segurança do Paciente (OMS / Ministério da Saúde)
const METAS = [
  { id: 1, name: 'Identificação Correta do Paciente', short: 'Identificação', emoji: '🏷️', color: '#0284c7', dark: '#0369a1', count: 8, setor: 'Recepção Central, Admissão & Triagem', setorIcon: '🏥' },
  { id: 2, name: 'Comunicação Efetiva', short: 'Comunicação', emoji: '💬', color: '#16a34a', dark: '#15803d', count: 8, setor: 'Posto de Enfermagem & Prescrição', setorIcon: '📋' },
  { id: 3, name: 'Segurança na Prescrição e Administração de Medicamentos', short: 'Medicação', emoji: '💊', color: '#d97706', dark: '#b45309', count: 8, setor: 'Farmácia Hospitalar & Preparo', setorIcon: '💊' },
  { id: 4, name: 'Cirurgia Segura', short: 'Cirurgia', emoji: '🩺', color: '#dc2626', dark: '#b91c1c', count: 8, setor: 'Centro Cirúrgico & RPA', setorIcon: '🩺' },
  { id: 5, name: 'Higienização das Mãos', short: 'Higiene', emoji: '🧼', color: '#9333ea', dark: '#7e22ce', count: 8, setor: 'Lavatórios Cirúrgicos, CME & CCIH', setorIcon: '🧼' },
  { id: 6, name: 'Prevenção de Quedas e Lesões por Pressão', short: 'Quedas & LPP', emoji: '🛡️', color: '#0d9488', dark: '#0f766e', count: 8, setor: 'Enfermaria & UTI Especializada', setorIcon: '🛏️' }
];

// Banco Expandido de Perguntas - Trilha da Segurança do Paciente (71 Desafios Especializados)
const QUESTIONS_LIST = [
  // ── META 1: Identificação Correta do Paciente (11 Desafios) ──────────────────
  {
    id: 'm1_q1',
    metaId: 1,
    q: 'Qual é o principal objetivo da Meta 1 de Segurança do Paciente?',
    opts: [
      'Garantir que todos os pacientes utilizem pulseiras da mesma cor.',
      'Garantir que o paciente seja corretamente identificado antes da realização de cuidados e procedimentos.',
      'Identificar apenas pacientes internados na UTI.',
      'Evitar que o paciente precise informar seu nome durante a assistência.'
    ],
    a: 1,
    exp: 'O principal objetivo da Meta 1 é assegurar a identificação correta do paciente antes de qualquer cuidado, exame ou procedimento.'
  },
  {
    id: 'm1_q2',
    metaId: 1,
    q: 'Antes de administrar um medicamento, qual é a conduta correta?',
    opts: [
      'Confirmar apenas o número do leito.',
      'Perguntar o nome do paciente somente se houver dúvida.',
      'Conferir pelo menos dois identificadores do paciente antes da administração.',
      'Utilizar o diagnóstico como principal forma de identificação.'
    ],
    a: 2,
    exp: 'Devem ser conferidos no mínimo dois identificadores (ex.: nome completo e data de nascimento) antes de qualquer administração medicamentosa.'
  },
  {
    id: 'm1_q3',
    metaId: 1,
    q: 'Qual das opções abaixo NÃO deve ser utilizada como identificador do paciente?',
    opts: [
      'Nome completo.',
      'Data de nascimento.',
      'Número do prontuário, conforme protocolo institucional.',
      'Número do quarto ou leito.'
    ],
    a: 3,
    exp: 'O número do quarto ou leito nunca deve ser usado como identificador, pois leitos são rotativos e transferências são frequentes.'
  },
  {
    id: 'm1_q4',
    metaId: 1,
    q: 'Ao perguntar o nome ao paciente, qual abordagem é mais segura?',
    opts: [
      '"Você é o João da Silva?"',
      '"Seu nome é João, certo?"',
      '"Qual é o seu nome completo?"',
      '"Você é o paciente do leito 10?"'
    ],
    a: 2,
    exp: 'Perguntas ativas e abertas como "Qual é o seu nome completo?" exigem confirmação falada pelo próprio paciente ou responsável, evitando respostas automáticas.'
  },
  {
    id: 'm1_q5',
    metaId: 1,
    q: 'Em qual situação a identificação correta do paciente deve ser verificada?',
    opts: [
      'Somente na admissão hospitalar.',
      'Apenas antes de cirurgias.',
      'Somente na administração de medicamentos de alto risco.',
      'Antes de procedimentos, administração de medicamentos e outros cuidados que necessitem confirmação da identidade.'
    ],
    a: 3,
    exp: 'A verificação da identidade deve ocorrer antes de qualquer cuidado, exame, medicamento ou procedimento invasivo.'
  },
  {
    id: 'm1_q6',
    metaId: 1,
    q: 'Em caso de pacientes homônimos (nomes iguais ou semelhantes) internados na mesma enfermaria, qual é a conduta preventiva adequada?',
    opts: [
      'Sinalizar visualmente o prontuário, o leito e a pulseira com alerta de homônimo, reforçando o uso de data de nascimento e nome da mãe.',
      'Transferir imediatamente um dos pacientes de hospital.',
      'Alterar o nome de um dos pacientes no prontuário para diferenciá-los.',
      'Suspender as medicações de ambos até a alta hospitalar.'
    ],
    a: 0,
    exp: 'A presença de homônimos exige alerta visual destacado e dupla conferência com identificadores secundários (data de nascimento e nome da mãe).'
  },
  {
    id: 'm1_q7',
    metaId: 1,
    q: 'Como deve ser realizada a identificação correta de um recém-nascido na sala de parto?',
    opts: [
      'Colocar duas pulseiras padronizadas (punho e tornozelo) contendo nome completo da mãe, prontuário, sexo e data/hora do nascimento, ainda na sala de parto.',
      'Colocar apenas uma fita adesiva simples no tórax do bebê.',
      'Aguardar o registro civil em cartório antes de identificar a criança.',
      'Identificar apenas pelo número do berço no alojamento conjunto.'
    ],
    a: 0,
    exp: 'O recém-nascido deve receber duas pulseiras com os dados maternos e do parto ainda na sala de parto, na presença da mãe.'
  },
  {
    id: 'm1_q8',
    metaId: 1,
    q: 'Um paciente inconsciente e desacompanhado é admitido na sala de emergência. Como deve ser feita sua identificação inicial?',
    opts: [
      'Atribuir um código de identificação provisório padronizado institucionalmente até a confirmação documental oficial.',
      'Inventar um nome fictício aleatório sem registro de pendência.',
      'Não colocar pulseira até que um familiar chegue com os documentos.',
      'Utilizar apenas o número da maca do SAMU como identificação.'
    ],
    a: 0,
    exp: 'Pacientes não identificados devem receber registro provisório padronizado (ex: Desconhecido + número de atendimento) com pulseira imediata.'
  },
  {
    id: 'm1_q9',
    metaId: 1,
    q: 'Durante o banho no leito, a pulseira de identificação do paciente foi danificada e precisou ser retirada. Qual é a conduta correta?',
    opts: [
      'Recolocar uma nova pulseira imediatamente, reconfirmando os dados cadastrais diretamente com o paciente ou acompanhante.',
      'Deixar o paciente sem pulseira até o momento da alta hospitalar.',
      'Guardar a pulseira danificada na gaveta da mesa de cabeceira.',
      'Escrever o nome do paciente com caneta diretamente na pele do braço.'
    ],
    a: 0,
    exp: 'Se a pulseira for danificada, a equipe deve emitir e recolocar uma nova imediatamente, reconferindo os dados ativos com o paciente.'
  },
  {
    id: 'm1_q10',
    metaId: 1,
    q: 'Na coleta de exames laboratoriais de sangue à beira do leito, em que momento os tubos devem ser etiquetados?',
    opts: [
      'Imediatamente à beira do leito na presença do paciente, logo após a conferência de sua identificação.',
      'Na bancada do laboratório central, após o transporte de todos os tubos da ala.',
      'No posto de enfermagem, antes de entrar nos quartos dos pacientes.',
      'Somente após o resultado da análise bioquímica sair do analisador.'
    ],
    a: 0,
    exp: 'A rotulagem de amostras biológicas deve ocorrer impreterivelmente à beira do leito na presença do paciente para evitar trocas.'
  },
  {
    id: 'm1_q11',
    metaId: 1,
    q: 'Qual tecnologia é recomendada como barreira adicional de segurança no processo de identificação do paciente?',
    opts: [
      'Leitura de código de barras ou QR Code na pulseira integrada ao prontuário eletrônico.',
      'Reconhecimento apenas visual da fisionomia do paciente pela equipe.',
      'Anotação do nome do paciente em papel solto no bolso do jaleco.',
      'Fixação do prontuário impresso na porta do quarto sem conferência de pulseira.'
    ],
    a: 0,
    exp: 'Sistemas com código de barras ou QR code vinculados ao prontuário eletrônico proporcionam checagem por beira-leito altamente confiável.'
  },

  // ── META 2: Comunicação Efetiva (11 Desafios) ─────────────────────────────────
  {
    id: 'm2_q1',
    metaId: 2,
    q: 'Qual é o principal objetivo da Meta 2?',
    opts: [
      'Reduzir o número de profissionais envolvidos na assistência.',
      'Garantir que as informações importantes sobre o paciente sejam transmitidas de forma clara, completa e segura.',
      'Fazer com que toda comunicação seja realizada somente por escrito.',
      'Evitar a comunicação entre diferentes setores.'
    ],
    a: 1,
    exp: 'A Meta 2 visa aprimorar a comunicação interpessoal e intersetorial, garantindo transmissão clara, objetiva e segura das informações clínicas.'
  },
  {
    id: 'm2_q2',
    metaId: 2,
    q: 'Durante a passagem de plantão, qual conduta contribui para uma comunicação segura?',
    opts: [
      'Transmitir apenas as informações que o profissional considerar mais importantes.',
      'Realizar a passagem rapidamente, sem necessidade de confirmação.',
      'Transmitir informações relevantes de forma clara, organizada e completa, permitindo esclarecimento de dúvidas.',
      'Evitar mencionar alterações recentes do quadro clínico.'
    ],
    a: 2,
    exp: 'Passagens de plantão estruturadas e organizadas, com oportunidade para tirar dúvidas, reduzem drasticamente falhas de comunicação.'
  },
  {
    id: 'm2_q3',
    metaId: 2,
    q: 'Ao receber uma informação verbal importante sobre um paciente, qual prática aumenta a segurança?',
    opts: [
      'Confiar apenas na memória.',
      'Confirmar a informação recebida, especialmente quando envolver dados críticos ou condutas assistenciais.',
      'Pedir que outro profissional interprete a informação posteriormente.',
      'Registrar somente no final do plantão.'
    ],
    a: 1,
    exp: 'A técnica de repetição com confirmação (Read-Back) e checagem imediata protege contra mal-entendidos e erros em ordens verbais e valores críticos.'
  },
  {
    id: 'm2_q4',
    metaId: 2,
    q: 'Qual situação representa uma falha na comunicação efetiva?',
    opts: [
      'Informar alterações importantes do quadro clínico à equipe responsável.',
      'Registrar informações relevantes no prontuário.',
      'Confirmar informações que possam gerar dúvidas.',
      'Deixar de comunicar à equipe uma mudança importante na condição clínica do paciente.'
    ],
    a: 3,
    exp: 'Deixar de comunicar mudanças no quadro clínico do paciente à equipe multidisciplinar é uma falha grave de comunicação assistencial.'
  },
  {
    id: 'm2_q5',
    metaId: 2,
    q: 'Na transferência de um paciente entre setores, qual é a conduta mais segura?',
    opts: [
      'Transferir o paciente e deixar que o setor de destino consulte posteriormente o prontuário.',
      'Comunicar somente o diagnóstico principal.',
      'Transmitir de forma estruturada as informações relevantes sobre identificação, quadro clínico, cuidados, riscos e condutas em andamento.',
      'Informar apenas os medicamentos utilizados pelo paciente.'
    ],
    a: 2,
    exp: 'Transferências seguras devem seguir comunicação padronizada (como o método SBAR), contemplando identificação, histórico, riscos e plano terapêutico.'
  },
  {
    id: 'm2_q6',
    metaId: 2,
    q: 'O que representa a metodologia SBAR, amplamente utilizada na comunicação clínica estruturada?',
    opts: [
      'Situação (Situation), Breve Histórico (Background), Avaliação (Assessment) e Recomendação (Recommendation).',
      'Sintomas, Batimentos, Alimentação e Respiração.',
      'Segurança, Bloqueio, Administração e Reavaliação.',
      'Sinalização, Biossegurança, Auditoria e Regulação.'
    ],
    a: 0,
    exp: 'O método SBAR padroniza a transmissão de informações clínicas críticas de forma rápida, objetiva e estruturada.'
  },
  {
    id: 'm2_q7',
    metaId: 2,
    q: 'O laboratório comunica por telefone um valor crítico de potássio (K+ = 7,2 mEq/L). Qual é a conduta obrigatória do profissional que atendeu a ligação?',
    opts: [
      'Anotar o resultado, realizar a leitura de volta (read-back) para confirmação imediata e comunicar com urgência a equipe médica.',
      'Apenas ouvir e esperar o próximo plantão para passar a informação.',
      'Desligar e solicitar que o laboratório envie apenas por e-mail formal.',
      'Confiar na memória e anotar no prontuário apenas no final do expediente.'
    ],
    a: 0,
    exp: 'Valores críticos exigem anotação imediata, repetição com checagem (read-back) e notificação urgente ao médico responsável.'
  },
  {
    id: 'm2_q8',
    metaId: 2,
    q: 'Em que situação a ordem médica verbal é permitida segundo as diretrizes de segurança do paciente?',
    opts: [
      'Exclusivamente em emergências agudas ou ressuscitação cardiopulmonar, devendo ser prescrita por escrito logo após a estabilização.',
      'Sempre que o médico estiver com pressa para sair do plantão.',
      'Para qualquer medicamento de rotina durante o período noturno.',
      'Em pedidos de exames eletivos para evitar burocracia.'
    ],
    a: 0,
    exp: 'Ordens verbais são restritas a emergências com risco iminente de morte, devendo ser registradas por escrito assim que o paciente estabilizar.'
  },
  {
    id: 'm2_q9',
    metaId: 2,
    q: 'O que deve ser rigorosamente evitado nas evoluções e prescrições para garantir uma comunicação escrita segura?',
    opts: [
      'Uso de siglas e abreviaturas não padronizadas pela instituição, além de caligrafia ilegível.',
      'Registro do horário em que o cuidado foi prestado.',
      'Identificação do número de registro profissional (CRM/COREN).',
      'Descrição minuciosa das queixas relatadas pelo próprio paciente.'
    ],
    a: 0,
    exp: 'Abreviaturas ambíguas e caligrafia ilegível são causas frequentes de erros graves de interpretação medicamentosa e diagnóstica.'
  },
  {
    id: 'm2_q10',
    metaId: 2,
    q: 'O que é o processo de reconciliação medicamentosa realizado na admissão ou transferência do paciente?',
    opts: [
      'A comparação metódica entre os medicamentos que o paciente já utilizava em casa e as novas prescrições hospitalares.',
      'O descarte de todos os medicamentos que o paciente trouxe de sua residência.',
      'A substituição de todos os medicamentos orais por via intravenosa.',
      'A administração de medicamentos sem necessidade de conferência da receita prévia.'
    ],
    a: 0,
    exp: 'A reconciliação medicamentosa previne omissões, duplicações terapêuticas e interações graves durante transições de cuidado.'
  },
  {
    id: 'm2_q11',
    metaId: 2,
    q: 'Durante uma crise clínica em equipe, o que caracteriza a técnica de "comunicação em alça fechada" (closed-loop)?',
    opts: [
      'O receptor confirma que ouviu a mensagem repetindo o comando, e o emissor valida explicitamente a confirmação.',
      'Falar baixo para que apenas uma pessoa consiga ouvir na sala.',
      'Emitir comandos para toda a sala sem direcionar a um profissional específico.',
      'Evitar responder ao colega para não interromper a concentração da equipe.'
    ],
    a: 0,
    exp: 'A comunicação em alça fechada garante que a ordem foi compreendida com exatidão antes de ser executada.'
  },

  // ── META 3: Segurança na Prescrição e Administração de Medicamentos (11 Desafios)
  {
    id: 'm3_q1',
    metaId: 3,
    q: 'Qual é o principal objetivo da Meta 3?',
    opts: [
      'Diminuir a quantidade de medicamentos prescritos.',
      'Garantir maior segurança no uso de medicamentos, especialmente os de alta vigilância.',
      'Permitir que qualquer profissional administre medicamentos.',
      'Substituir medicamentos injetáveis por medicamentos orais.'
    ],
    a: 1,
    exp: 'A Meta 3 foca na segurança em toda a cadeia medicamentosa (prescrição, dispensação, preparo e administração), com ênfase em medicamentos de alta vigilância.'
  },
  {
    id: 'm3_q2',
    metaId: 3,
    q: 'O que caracteriza um medicamento de alta vigilância (MAV)?',
    opts: [
      'É utilizado exclusivamente em pacientes da UTI.',
      'É um medicamento que possui alto risco de causar dano grave ao paciente quando ocorre um erro em sua utilização.',
      'É todo medicamento administrado por via intravenosa.',
      'É qualquer medicamento que necessita de receita médica.'
    ],
    a: 1,
    exp: 'Medicamentos de alta vigilância possuem risco aumentado de causar lesão irreversível ou óbito caso ocorra falha no processo de utilização.'
  },
  {
    id: 'm3_q3',
    metaId: 3,
    q: 'Qual prática aumenta a segurança na administração de medicamentos de alta vigilância?',
    opts: [
      'Realizar a administração sem conferência quando o profissional já conhece o paciente.',
      'Utilizar apenas o número do leito para identificar o paciente.',
      'Realizar as conferências previstas no protocolo institucional, incluindo dupla checagem independente quando indicada.',
      'Preparar antecipadamente os medicamentos de vários pacientes.'
    ],
    a: 2,
    exp: 'A dupla checagem independente e o cumprimento dos certos da medicação são barreiras essenciais para prevenir incidentes com MAV.'
  },
  {
    id: 'm3_q4',
    metaId: 3,
    q: 'Ao encontrar um medicamento com identificação ilegível ou incompleta, o profissional deve:',
    opts: [
      'Administrá-lo se reconhecer a embalagem.',
      'Perguntar ao paciente qual medicamento costuma utilizar.',
      'Não administrar até que a identificação e as informações necessárias sejam corretamente verificadas.',
      'Administrá-lo e registrar a dúvida posteriormente.'
    ],
    a: 2,
    exp: 'Nunca administre medicamento com rótulo ilegível ou dados incompletos. Deve-se interromper a administração e acionar a farmácia hospitalar.'
  },
  {
    id: 'm3_q5',
    metaId: 3,
    q: 'Qual situação representa uma prática insegura relacionada à Meta 3?',
    opts: [
      'Conferir paciente, medicamento, dose, via e horário antes da administração.',
      'Manter medicamentos de alta vigilância identificados conforme protocolo institucional.',
      'Esclarecer dúvidas relacionadas à prescrição antes da administração.',
      'Administrar um medicamento mesmo quando houver dúvida sobre a dose prescrita.'
    ],
    a: 3,
    exp: 'Administrar medicação sob dúvida quanto à dosagem, via ou paciente viola os princípios básicos de segurança farmacológica.'
  },
  {
    id: 'm3_q6',
    metaId: 3,
    q: 'O que define a prática de "dupla checagem independente" no preparo e administração de medicamentos de alta vigilância?',
    opts: [
      'Dois profissionais habilitados realizam a conferência completa dos cálculos, dose e via de forma separada e autônoma.',
      'O mesmo profissional realiza a conferência duas vezes seguidas no mesmo instante.',
      'Um profissional confere a medicação e pede para o paciente confirmar se o comprimido parece correto.',
      'Apenas a equipe da farmácia confere a medicação, dispensando checagem pela enfermagem.'
    ],
    a: 0,
    exp: 'A dupla checagem independente exige que dois profissionais realizem o processo sem induzir ou enviesar a resposta do outro.'
  },
  {
    id: 'm3_q7',
    metaId: 3,
    q: 'Medicamentos com som ou grafia semelhantes (LASA - Look-Alike, Sound-Alike) exigem qual medida preventiva?',
    opts: [
      'Armazenamento separado com destaque visual das letras diferenciadoras (Tall Man Lettering, ex.: DOPAmine vs DOBUTamine).',
      'Armazená-los na mesma gaveta para facilitar a busca rápida.',
      'Substituir seus nomes por códigos numéricos não informados à equipe.',
      'Proibir a utilização de medicamentos com nomes parecidos no hospital.'
    ],
    a: 0,
    exp: 'Diferenciação por Tall Man Lettering e segregação física reduzem drasticamente as trocas acidentais entre drogas LASA.'
  },
  {
    id: 'm3_q8',
    metaId: 3,
    q: 'Sobre a administração de eletrólitos concentrados intravenosos (ex.: Cloreto de Potássio a 19,1%), qual é o protocolo de segurança?',
    opts: [
      'Devem ser sempre diluídos em volume compatível e infundidos de forma lenta e controlada, nunca em injeção direta (bólus).',
      'Podem ser administrados rapidamente na veia se o paciente estiver hipocalêmico.',
      'Não necessitam de identificação com etiqueta de alta vigilância.',
      'Podem ser guardados livremente nas bancadas de enfermagem sem controle de estoque.'
    ],
    a: 0,
    exp: 'Injeção direta de KCl concentrado causa parada cardíaca súbita fatal. Sua infusão exige diluição rigorosa e controle.'
  },
  {
    id: 'm3_q9',
    metaId: 3,
    q: 'Quais são os consagrados "Certos da Administração de Medicamentos" praticados pela equipe de enfermagem?',
    opts: [
      'Paciente certo, medicamento certo, dose certa, via certa, horário certo, registro certo, orientação certa, forma certa e resposta certa.',
      'Quarto certo, médico certo, enfermeiro certo e preço certo.',
      'Apenas medicamento certo e paciente certo, sendo os outros itens opcionais.',
      'Diagnóstico certo, leito certo e acompanhante certo.'
    ],
    a: 0,
    exp: 'A checagem sistemática dos 9 certos é a barreira clínica operacional primária contra incidentes na terapia farmacológica.'
  },
  {
    id: 'm3_q10',
    metaId: 3,
    q: 'Um paciente relata alergia grave com choque anafilático prévio a anti-inflamatórios não esteroides (AINEs). Qual conduta deve ser adotada?',
    opts: [
      'Sinalizar a alergia no prontuário eletrônico, colocar pulseira de alerta vermelha e informar toda a equipe multiprofissional.',
      'Desconsiderar o relato do paciente se não houver laudo médico em mãos.',
      'Administrar uma dose reduzida do anti-inflamatório para testar a sensibilidade.',
      'Apenas anotar a informação em um papel e deixar no bolso da farda.'
    ],
    a: 0,
    exp: 'Alergias medicamentosas exigem sinalização visual imediata, barreira de sistema no prontuário e comunicação verbal à equipe.'
  },
  {
    id: 'm3_q11',
    metaId: 3,
    q: 'Qual é a conduta correta no fracionamento e identificação de medicamentos injetáveis aspirados em seringas?',
    opts: [
      'Rotular a seringa imediatamente com nome do paciente, nome da droga, dose, diluição, via, data, hora e assinatura de quem preparou.',
      'Deixar as seringas na bandeja sem rótulo se a administração for acontecer nos próximos minutos.',
      'Identificar apenas com uma caneta colorida sem escrever o nome do medicamento.',
      'Aspirar vários medicamentos na mesma seringa para economizar material.'
    ],
    a: 0,
    exp: 'Toda seringa preparada deve ser rotulada no exato momento da aspiração com dados completos do paciente e do fármaco.'
  },

  // ── META 4: Cirurgia Segura (11 Desafios) ─────────────────────────────────────
  {
    id: 'm4_q1',
    metaId: 4,
    q: 'Qual é o principal objetivo da Meta 4?',
    opts: [
      'Reduzir o tempo de realização das cirurgias.',
      'Garantir que o procedimento correto seja realizado no paciente correto e no local correto.',
      'Evitar cirurgias de longa duração.',
      'Garantir que apenas o cirurgião seja responsável pela segurança do procedimento.'
    ],
    a: 1,
    exp: 'A Meta 4 assegura que a intervenção correta seja executada no local/lateralidade correta e no paciente correto.'
  },
  {
    id: 'm4_q2',
    metaId: 4,
    q: 'Antes do início de um procedimento cirúrgico, qual medida é fundamental?',
    opts: [
      'Confirmar somente o nome do cirurgião.',
      'Verificar apenas se os materiais estão disponíveis.',
      'Confirmar paciente, procedimento e local correto, conforme protocolo institucional.',
      'Confirmar somente o número do leito do paciente.'
    ],
    a: 2,
    exp: 'A confirmação multiprofissional ativa de paciente, procedimento e sítio cirúrgico demarcado é obrigatória antes da incisão.'
  },
  {
    id: 'm4_q3',
    metaId: 4,
    q: 'O que é o Time Out na cirurgia segura?',
    opts: [
      'O período de descanso da equipe durante uma cirurgia longa.',
      'Uma pausa realizada pela equipe imediatamente antes do procedimento para confirmar informações essenciais de segurança.',
      'O tempo necessário para o paciente acordar da anestesia.',
      'O intervalo entre uma cirurgia e outra.'
    ],
    a: 1,
    exp: 'O Time Out é a pausa formal executada por toda a equipe antes da incisão cirúrgica para checagem coletiva de segurança.'
  },
  {
    id: 'm4_q4',
    metaId: 4,
    q: 'Qual é a finalidade do Checklist de Cirurgia Segura?',
    opts: [
      'Substituir o prontuário do paciente.',
      'Registrar apenas os materiais utilizados na cirurgia.',
      'Padronizar verificações importantes antes, durante e após o procedimento, reduzindo riscos e eventos adversos.',
      'Controlar exclusivamente o horário de entrada e saída da equipe.'
    ],
    a: 2,
    exp: 'O Checklist da OMS padroniza etapas críticas (Sign In, Time Out, Sign Out), minimizando riscos cirúrgicos e anestésicos.'
  },
  {
    id: 'm4_q5',
    metaId: 4,
    q: 'Ao perceber uma divergência entre o procedimento programado e as informações do paciente, o profissional deve:',
    opts: [
      'Prosseguir e comunicar a divergência depois da cirurgia.',
      'Corrigir a informação sozinho e iniciar o procedimento.',
      'Interromper o processo e esclarecer a divergência antes de prosseguir.',
      'Perguntar somente ao acompanhante e continuar a cirurgia.'
    ],
    a: 2,
    exp: 'Qualquer inconsistência documental ou clínica exige interrupção do procedimento até o total esclarecimento junto à equipe e cirurgião responsável.'
  },
  {
    id: 'm4_q6',
    metaId: 4,
    q: 'Quem deve participar ativamente da realização do Time-Out no centro cirúrgico antes da incisão?',
    opts: [
      'Toda a equipe presente na sala: cirurgião principal, anestesiologista, equipe de enfermagem circulante e instrumentador.',
      'Apenas o anestesiologista, enquanto o restante da equipe continua preparando o campo cirúrgico.',
      'Somente o cirurgião e o paciente, dispensando a equipe de enfermagem.',
      'Apenas a equipe de limpeza e recepção do bloco cirúrgico.'
    ],
    a: 0,
    exp: 'O Time-Out é uma pausa coletiva obrigatória onde todos na sala interrompem suas atividades e confirmam ativamente os dados de segurança.'
  },
  {
    id: 'm4_q7',
    metaId: 4,
    q: 'Quando e por quem deve ser realizada a demarcação do sítio cirúrgico (marcação de lateralidade)?',
    opts: [
      'Antes da indução anestésica, pelo médico responsável pelo procedimento, preferencialmente com a participação do paciente lúcido.',
      'Após a indução da anestesia geral, por qualquer membro da equipe.',
      'Na véspera da cirurgia, pelo recepcionista da internação.',
      'Não é necessária a marcação caso o prontuário descreva o lado a ser operado.'
    ],
    a: 0,
    exp: 'A demarcação prévia do sítio operatório com marcador cirúrgico pelo médico responsável previne cirurgias em membros ou órgãos errados.'
  },
  {
    id: 'm4_q8',
    metaId: 4,
    q: 'O que a equipe cirúrgica verifica na etapa do "Sign In" (antes da indução anestésica)?',
    opts: [
      'Identidade do paciente, confirmação do procedimento, sítio demarcado, consentimento cirúrgico, risco de via aérea difícil e de hemorragia.',
      'Apenas o valor do convênio e o horário de almoço da equipe.',
      'Se a família do paciente já foi para a sala de espera do hospital.',
      'Se todos os instrumentos já foram lavados e esterilizados para o dia seguinte.'
    ],
    a: 0,
    exp: 'O Sign In garante que o paciente esteja adequadamente avaliado e preparado clinicamente antes de receber sedação ou anestesia.'
  },
  {
    id: 'm4_q9',
    metaId: 4,
    q: 'Na etapa do "Sign Out" (antes do paciente sair da sala cirúrgica), qual checagem física é indispensável?',
    opts: [
      'A contagem completa e conferência de compressas, gazes, agulhas e instrumentais cirúrgicos utilizados.',
      'A pesagem do paciente na balança mecânica.',
      'A conferência do crachá de identificação de todos os visitantes do hospital.',
      'Apenas verificar se o ar-condicionado da sala estava regulado.'
    ],
    a: 0,
    exp: 'A contagem de compressas e instrumentais no Sign Out evita a retenção inadvertida de corpos estranhos no organismo do paciente.'
  },
  {
    id: 'm4_q10',
    metaId: 4,
    q: 'Se houver divergência na contagem de compressas cirúrgicas antes do fechamento da cavidade, o que a equipe deve fazer?',
    opts: [
      'Interromper o fechamento, realizar nova contagem minuciosa, explorar a ferida cirúrgica e, se necessário, realizar raio-X transoperatório.',
      'Fechar a cavidade rapidamente e aguardar o paciente apresentar sintomas no pós-operatório.',
      'Concluir o procedimento e culpar o instrumentador pela falta do material.',
      'Ignorar a divergência caso falte apenas uma compressa de tamanho pequeno.'
    ],
    a: 0,
    exp: 'Nunca se deve fechar a incisão sob suspeita de compressa retida; a busca exaustiva e confirmação radiológica são obrigatórias.'
  },
  {
    id: 'm4_q11',
    metaId: 4,
    q: 'Qual cuidado deve ser adotado na prevenção de infecção do sítio cirúrgico (ISC) em procedimentos operatórios?',
    opts: [
      'Administração de antibioticoprofilaxia na dose e momento preconizado (até 60 min antes da incisão) e antissepsia rigorosa da pele.',
      'Tricotomia com lâmina de barbear na véspera da cirurgia em todo o corpo do paciente.',
      'Manter o paciente em hipotermia intencional durante todo o ato cirúrgico.',
      'Suspender o banho pré-operatório do paciente no dia da cirurgia.'
    ],
    a: 0,
    exp: 'Antibiótico profilático antes da incisão, normotermia e antissepsia adequada reduzem drasticamente infecções pós-cirúrgicas.'
  },

  // ── META 5: Higienização das Mãos (11 Desafios) ───────────────────────────────
  {
    id: 'm5_q1',
    metaId: 5,
    q: 'Qual é o principal objetivo da Meta 5?',
    opts: [
      'Reduzir o consumo de luvas no hospital.',
      'Prevenir e reduzir infecções relacionadas à assistência à saúde por meio da correta higienização das mãos.',
      'Higienizar as mãos somente após procedimentos invasivos.',
      'Substituir o uso de equipamentos de proteção individual.'
    ],
    a: 1,
    exp: 'A higienização das mãos é a prática primordial para prevenir infecções relacionadas à assistência à saúde (IRAS).'
  },
  {
    id: 'm5_q2',
    metaId: 5,
    q: 'Em qual situação o profissional deve higienizar as mãos?',
    opts: [
      'Somente quando estiverem visivelmente sujas.',
      'Apenas no início e no final do plantão.',
      'Antes e após o contato com o paciente, entre outros momentos recomendados para a assistência segura.',
      'Apenas após retirar as luvas quando houver contato com sangue.'
    ],
    a: 2,
    exp: 'As mãos devem ser higienizadas rigorosamente nos 5 momentos estabelecidos pela Organização Mundial da Saúde.'
  },
  {
    id: 'm5_q3',
    metaId: 5,
    q: 'Sobre o uso de luvas, qual alternativa está correta?',
    opts: [
      'O uso de luvas substitui a higienização das mãos.',
      'Se estiver usando luvas, não é necessário higienizar as mãos após retirá-las.',
      'As mesmas luvas podem ser utilizadas em dois pacientes se não estiverem visivelmente sujas.',
      'O uso de luvas não substitui a necessidade de higienizar as mãos nos momentos indicados.'
    ],
    a: 3,
    exp: 'Luvas jamais substituem a higiene das mãos. A higienização é indispensável antes de calçar e logo após retirá-las.'
  },
  {
    id: 'm5_q4',
    metaId: 5,
    q: 'Quando as mãos estiverem visivelmente sujas, qual é a conduta mais adequada?',
    opts: [
      'Higienizá-las com água e sabonete.',
      'Limpar apenas com papel-toalha.',
      'Utilizar somente álcool e colocar luvas imediatamente.',
      'Colocar luvas sem realizar higienização.'
    ],
    a: 0,
    exp: 'Havendo sujidade visível ou fluidos corporais, a lavagem com água e sabão é mandatória para remoção mecânica dos resíduos.'
  },
  {
    id: 'm5_q5',
    metaId: 5,
    q: 'Qual dos seguintes corresponde a um dos 5 Momentos para Higienização das Mãos?',
    opts: [
      'Apenas antes de entrar no hospital.',
      'Antes de tocar o paciente.',
      'Somente após realizar procedimentos cirúrgicos.',
      'Apenas após contato com sangue.'
    ],
    a: 1,
    exp: '"Antes de tocar o paciente" é o momento 1 da OMS, fundamental para proteger o paciente de patógenos carreados nas mãos.'
  },
  {
    id: 'm5_q6',
    metaId: 5,
    q: 'Qual é a duração recomendada pela OMS para a lavagem correta das mãos com água e sabonete líquido?',
    opts: [
      'Entre 40 e 60 segundos, friccionando palmas, dorso, espaços interdigitais, polegares e punhos.',
      'Apenas 5 segundos, passando rapidamente as mãos sob a torneira.',
      'Exatamente 5 minutos em qualquer atendimento de rotina na enfermaria.',
      'Entre 10 e 15 segundos, lavando apenas a ponta dos dedos.'
    ],
    a: 0,
    exp: 'O tempo de 40 a 60 segundos assegura a ação mecânica e detergente necessária para remoção de sujidades e microrganismos transitórios.'
  },
  {
    id: 'm5_q7',
    metaId: 5,
    q: 'Para a fricção antisséptica das mãos com preparação alcoólica a 70% sem sujidade visível, qual é o tempo indicado?',
    opts: [
      'Entre 20 e 30 segundos, espalhando por todas as superfícies até a secagem completa das mãos.',
      'Apenas 2 segundos, secando o álcool imediatamente com papel-toalha.',
      'Mais de 3 minutos, esperando o álcool evaporar sem esfregar.',
      'O álcool deve ser enxaguado com água imediatamente após o contato.'
    ],
    a: 0,
    exp: 'A fricção alcoólica por 20 a 30 segundos com secagem natural ao ar é rápida, eficaz e microbiologicamente segura para mãos sem sujidade visível.'
  },
  {
    id: 'm5_q8',
    metaId: 5,
    q: 'Qual dos 5 Momentos da OMS visa especificamente a proteção do ambiente hospitalar contra germes do paciente?',
    opts: [
      'Momento 5: "Após tocar superfícies e objetos próximos ao paciente" (ao sair da unidade de internação).',
      'Momento 1: "Antes de tocar o paciente".',
      'Momento 2: "Antes de realizar procedimento limpo ou asséptico".',
      'Apenas ao chegar em casa após o término do plantão.'
    ],
    a: 0,
    exp: 'O Momento 5 previne a dispersão de microrganismos do leito para maçanetas, postos de enfermagem e outros leitos hospitalares.'
  },
  {
    id: 'm5_q9',
    metaId: 5,
    q: 'Sobre o uso de adornos (anéis, alianças, relógios e pulseiras) por profissionais na assistência direta ao paciente:',
    opts: [
      'É proibido pela NR-32 e normas de biossegurança, pois acumulam bactérias e impedem a higienização eficaz das mãos e punhos.',
      'É permitido desde que o profissional passe álcool em gel por cima das joias.',
      'É obrigatório o uso de relógio de pulso metálico durante procedimentos invasivos.',
      'Apenas anéis de ouro puro são permitidos na UTI e centro cirúrgico.'
    ],
    a: 0,
    exp: 'Adornos alojam biofilmes microbianos e rompem a barreira de luvas, sendo vedados pelas normas de segurança ocupacional e sanitária.'
  },
  {
    id: 'm5_q10',
    metaId: 5,
    q: 'Ao prestar cuidados a um paciente com infecção por Clostridioides difficile (produtor de esporos), qual é o método de higiene das mãos?',
    opts: [
      'Lavagem obrigatória com água e sabonete líquido, pois o álcool gel não destrói os esporos desse microrganismo.',
      'Uso exclusivo de álcool gel, dispensando o uso de água e sabão.',
      'Limpar as mãos apenas com compressa seca de algodão.',
      'Não é necessário higienizar as mãos se o profissional utilizou luvas de procedimento.'
    ],
    a: 0,
    exp: 'Esporos de Clostridioides são resistentes ao álcool, exigindo remoção física e mecânica com água corrente e sabonete.'
  },
  {
    id: 'm5_q11',
    metaId: 5,
    q: 'Qual é a principal via de disseminação de microrganismos multirresistentes (bactérias resistentes) em hospitais?',
    opts: [
      'As mãos dos profissionais de saúde quando não higienizadas nos momentos recomendados entre os atendimentos.',
      'O ar-condicionado das áreas administrativas.',
      'O contato visual entre os pacientes na sala de espera.',
      'A alimentação servida pelo serviço de nutrição e dietética.'
    ],
    a: 0,
    exp: 'A transmissão cruzada pelas mãos de profissionais é o vetor predominante de infecções hospitalares em todo o mundo.'
  },

  // ── META 6A: Prevenção de Quedas (8 Desafios) ──────────────────────────────────
  {
    id: 'm6a_q1',
    metaId: 6,
    subMeta: '6A',
    q: 'Qual é o principal objetivo das ações de prevenção de quedas?',
    opts: [
      'Impedir que todos os pacientes saiam do leito.',
      'Reduzir a ocorrência de quedas e os danos decorrentes delas durante a assistência.',
      'Permitir a deambulação apenas com profissionais de enfermagem.',
      'Manter todos os pacientes com grades elevadas continuamente.'
    ],
    a: 1,
    exp: 'O objetivo é reduzir a incidência de quedas e mitigar danos físicos e emocionais durante todo o período assistencial.'
  },
  {
    id: 'm6a_q2',
    metaId: 6,
    subMeta: '6A',
    q: 'Quando o risco de queda do paciente deve ser avaliado?',
    opts: [
      'Somente após ocorrer uma queda.',
      'Apenas quando o paciente apresentar dificuldade para caminhar.',
      'Na admissão e sempre que houver mudanças clínicas ou outras situações previstas no protocolo institucional.',
      'Somente em pacientes idosos.'
    ],
    a: 2,
    exp: 'A estratificação de risco de quedas deve ocorrer na admissão e ser reavaliada a cada mudança no quadro clínico do paciente.'
  },
  {
    id: 'm6a_q3',
    metaId: 6,
    subMeta: '6A',
    q: 'Qual medida contribui para a prevenção de quedas?',
    opts: [
      'Manter objetos e obstáculos no caminho para estimular a atenção do paciente.',
      'Orientar o paciente e acompanhante sobre o risco de queda e as medidas preventivas necessárias.',
      'Manter o leito sempre na posição mais alta.',
      'Permitir que pacientes de alto risco caminhem sozinhos.'
    ],
    a: 1,
    exp: 'Orientar o paciente e a família sobre medidas preventivas e solicitar auxílio para levantar são ações fundamentais de proteção.'
  },
  {
    id: 'm6a_q4',
    metaId: 6,
    subMeta: '6A',
    q: 'Ao identificar um paciente com risco de queda, o profissional deve:',
    opts: [
      'Adotar as medidas preventivas previstas no protocolo institucional e sinalizar o risco adequadamente.',
      'Apenas registrar o risco no prontuário.',
      'Solicitar que o paciente permaneça no leito durante toda a internação.',
      'Transferir automaticamente o paciente para uma unidade de maior complexidade.'
    ],
    a: 0,
    exp: 'A sinalização visual de risco e o pacote preventivo (grades elevadas, cama travada em posição baixa) devem ser instituídos prontamente.'
  },
  {
    id: 'm6a_q5',
    metaId: 6,
    subMeta: '6A',
    q: 'Qual situação representa uma prática insegura para um paciente com risco de queda?',
    opts: [
      'Manter o ambiente organizado e livre de obstáculos.',
      'Orientar o paciente a solicitar ajuda para se levantar quando necessário.',
      'Manter objetos de uso frequente ao alcance do paciente.',
      'Deixar o paciente de alto risco levantar-se sozinho, mesmo quando necessita de auxílio.'
    ],
    a: 3,
    exp: 'Permitir a deambulação desassistida de paciente com risco conhecido é conduta insegura com elevado potencial de evento adverso.'
  },
  {
    id: 'm6a_q6',
    metaId: 6,
    subMeta: '6A',
    q: 'Quais fatores clínicos aumentam substancialmente o risco de queda de um paciente hospitalizado?',
    opts: [
      'Uso de sedativos, histórico de quedas nos últimos 6 meses, fraqueza muscular, hipotensão postural e confusão mental.',
      'Estar jovem, alimentando-se bem e sem uso de qualquer medicação.',
      'Permanecer apenas sentado na poltrona lendo livros sem se movimentar.',
      'Ter alta mobilidade e independência motora preservada.'
    ],
    a: 0,
    exp: 'Polifarmácia (especialmente psicotrópicos e diuréticos), declínio cognitivo e histórico de quedas são fortes preditores de novos eventos.'
  },
  {
    id: 'm6a_q7',
    metaId: 6,
    subMeta: '6A',
    q: 'Ao posicionar no leito um paciente internado classificado com alto risco de queda, qual é o padrão seguro?',
    opts: [
      'Cama travada na menor altura possível, grades laterais elevadas, campainha acessível e iluminação de apoio mantida à noite.',
      'Cama na altura máxima para facilitar a saída rápida do paciente.',
      'Grades laterais abaixadas e piso molhado com sabão ao redor do leito.',
      'Manter o quarto em escuridão total e retirar a campainha de chamada do paciente.'
    ],
    a: 0,
    exp: 'Cama baixa com grades elevadas e acesso rápido à equipe de enfermagem reduzem drasticamente as quedas com lesão.'
  },
  {
    id: 'm6a_q8',
    metaId: 6,
    subMeta: '6A',
    q: 'Na assistência a pacientes pediátricos, qual instrumento validado é utilizado para rastreio do risco de quedas?',
    opts: [
      'Escala de Humpty Dumpty ou Escala de Little Schmidy, avaliando faixa etária, diagnóstico e histórico de quedas na infância.',
      'Escala de Glasgow para coma profundo.',
      'Apenas a medição da estatura da criança com fita métrica.',
      'Escala visual analógica de dor pós-operatória.'
    ],
    a: 0,
    exp: 'A escala de Humpty Dumpty é internacionalmente validada para estratificação de risco de quedas na população pediátrica internada.'
  },

  // ── META 6B: Prevenção de Lesão por Pressão (8 Desafios) ──────────────────────
  {
    id: 'm6b_q1',
    metaId: 6,
    subMeta: '6B',
    q: 'Qual é o principal objetivo das ações de prevenção de lesão por pressão?',
    opts: [
      'Evitar que o paciente permaneça sentado.',
      'Reduzir o risco de desenvolvimento de lesões por pressão durante a assistência.',
      'Realizar curativos em todos os pacientes internados.',
      'Manter todos os pacientes em repouso absoluto.'
    ],
    a: 1,
    exp: 'As intervenções preventivas visam proteger a integridade tecidual e evitar o aparecimento de lesões por pressão em pacientes internados.'
  },
  {
    id: 'm6b_q2',
    metaId: 6,
    subMeta: '6B',
    q: 'Qual paciente apresenta maior risco para desenvolver lesão por pressão?',
    opts: [
      'Paciente independente e com boa mobilidade.',
      'Paciente que caminha frequentemente sem auxílio.',
      'Paciente com mobilidade reduzida ou restrito ao leito.',
      'Paciente que realiza atividades físicas regularmente.'
    ],
    a: 2,
    exp: 'Pacientes acamados ou com mobilidade restrita sofrem compressão contínua sobre proeminências ósseas, demandando cuidado preventivo redobrado.'
  },
  {
    id: 'm6b_q3',
    metaId: 6,
    subMeta: '6B',
    q: 'Qual medida é importante para prevenir lesões por pressão?',
    opts: [
      'Manter o paciente sempre na mesma posição.',
      'Realizar mudança de decúbito/reposicionamento conforme avaliação individual e protocolo institucional.',
      'Massagear intensamente todas as regiões com vermelhidão.',
      'Utilizar somente curativos como forma de prevenção.'
    ],
    a: 1,
    exp: 'A alternância programada de decúbito alivia as áreas de pressão e restabelece a perfusão tecidual.'
  },
  {
    id: 'm6b_q4',
    metaId: 6,
    subMeta: '6B',
    q: 'Durante a avaliação da pele, o profissional identifica uma área de vermelhidão persistente em uma proeminência óssea. Qual é a conduta adequada?',
    opts: [
      'Ignorar, pois é uma alteração comum em pacientes acamados.',
      'Massagear vigorosamente a região.',
      'Avaliar a alteração, aliviar a pressão sobre a região e implementar as medidas preventivas necessárias.',
      'Aguardar a formação de uma ferida para iniciar os cuidados.'
    ],
    a: 2,
    exp: 'Eritema que não embranquece é sinal de dano tecidual precoce (LPP Estágio 1). Não massageie; deve-se despressurizar e proteger a região imediatamente.'
  },
  {
    id: 'm6b_q5',
    metaId: 6,
    subMeta: '6B',
    q: 'Qual das alternativas contribui para a prevenção de lesão por pressão?',
    opts: [
      'Avaliar o risco, inspecionar a pele, controlar a umidade, favorecer mobilidade/reposicionamento e considerar o estado nutricional.',
      'Avaliar a pele somente quando o paciente apresentar dor.',
      'Manter roupas de cama úmidas para diminuir o atrito.',
      'Reposicionar somente pacientes que já apresentam lesão.'
    ],
    a: 0,
    exp: 'O plano de prevenção eficaz reúne avaliação por escala (ex.: Braden), inspeção cutânea diária, hidratação, reposicionamento e suporte nutricional.'
  },
  {
    id: 'm6b_q6',
    metaId: 6,
    subMeta: '6B',
    q: 'Qual é o intervalo de tempo padrão recomendado para a mudança de decúbito de pacientes acamados com risco de LPP?',
    opts: [
      'A cada 2 horas, alternando posições (dorsal e laterais a 30 graus) com alívio dos pontos de pressão e uso de coxins.',
      'Apenas uma vez ao dia, durante o banho matinal.',
      'A cada 12 horas, na troca de turno da equipe.',
      'Somente se o paciente solicitar ou reclamar de desconforto.'
    ],
    a: 0,
    exp: 'A alternância a cada 2 horas restaura a microcirculação capilar das áreas comprimidas antes que ocorra necrose tecidual.'
  },
  {
    id: 'm6b_q7',
    metaId: 6,
    subMeta: '6B',
    q: 'Quais são as proeminências ósseas anatômicas com maior incidência de lesão por pressão em pacientes acamados?',
    opts: [
      'Região sacral, calcâneos, trocanteres do fêmur, cotovelos e região occipital (nuca).',
      'Palmas das mãos, abdômen e lobo da orelha.',
      'Planta dos pés, ponta do nariz e lábios.',
      'Unhas dos pés e arcada dentária superior.'
    ],
    a: 0,
    exp: 'Áreas sobre proeminências ósseas sofrem hipoperfusão por compressão direta contínua quando o paciente não é reposicionado.'
  },
  {
    id: 'm6b_q8',
    metaId: 6,
    subMeta: '6B',
    q: 'Na Escala de Braden, quais parâmetros clínicos são avaliados para determinar o grau de risco de desenvolver LPP?',
    opts: [
      'Percepção sensorial, umidade, atividade, mobilidade, nutrição, fricção e forças de cisalhamento.',
      'Temperatura corporal, tipo sanguíneo e número do quarto.',
      'Apenas o peso corporal e a pressão arterial sistêmica.',
      'Grau de escolaridade e tempo de internação anterior.'
    ],
    a: 0,
    exp: 'A Escala de Braden reúne 6 subescalas essenciais para planejar as intervenções de proteção da pele.'
  }
];

// Banco de Perguntas de Matemática - Ensino Fundamental 2 (Metas 1 a 6B - 35 Desafios para Área de Testes)
const MATH_QUESTIONS_LIST = [
  // ── META 1: Identificação Correta (Recepção Central, Admissão & Triagem) ───────
  {
    id: 'mat_m1_q1',
    metaId: 1,
    q: 'Na recepção do hospital, 180 pacientes deram entrada pela manhã. Sabendo que 35% desses pacientes foram encaminhados para triagem prioritária, quantos pacientes receberam atendimento prioritário?',
    opts: ['54 pacientes', '63 pacientes', '72 pacientes', '68 pacientes'],
    a: 1,
    exp: '35% de 180 = (35 / 100) * 180 = 0,35 * 180 = 63 pacientes.'
  },
  {
    id: 'mat_m1_q2',
    metaId: 1,
    q: 'O recepcionista precisa cadastrar um lote de 360 pulseiras de identificação. Ele já cadastrou 3/5 do total. Quantas pulseiras ainda faltam cadastrar?',
    opts: ['120 pulseiras', '136 pulseiras', '144 pulseiras', '150 pulseiras'],
    a: 2,
    exp: 'Se já cadastrou 3/5, restam 2/5 do total. (2/5) * 360 = (2 * 360) / 5 = 720 / 5 = 144 pulseiras restantes.'
  },
  {
    id: 'mat_m1_q3',
    metaId: 1,
    q: 'A média de idade de 4 pacientes atendidos na triagem foi de 28 anos. Três deles têm exatamente 22, 34 e 26 anos. Qual é a idade do quarto paciente?',
    opts: ['28 anos', '30 anos', '32 anos', '29 anos'],
    a: 1,
    exp: 'A soma das quatro idades é 4 * 28 = 112 anos. A soma dos três conhecidos é 22 + 34 + 26 = 82 anos. Logo, o quarto paciente tem 112 - 82 = 30 anos.'
  },
  {
    id: 'mat_m1_q4',
    metaId: 1,
    q: 'Uma impressora térmica hospitalar imprime 15 etiquetas de identificação a cada 2 minutos. Quantas etiquetas serão impressas em 18 minutos mantendo esse ritmo constante?',
    opts: ['120 etiquetas', '130 etiquetas', '135 etiquetas', '145 etiquetas'],
    a: 2,
    exp: 'Como 18 minutos é 9 vezes 2 minutos, teremos: 15 * 9 = 135 etiquetas impressas (Regra de três: 15/2 = x/18 -> 2x = 270 -> x = 135).'
  },
  {
    id: 'mat_m1_q5',
    metaId: 1,
    q: 'Resolva a equação do 1º grau que modela a conferência de prontuários na recepção: 4x - 15 = 2x + 25. Qual é o valor de x?',
    opts: ['x = 15', 'x = 18', 'x = 20', 'x = 25'],
    a: 2,
    exp: 'Isolando a incógnita x: 4x - 2x = 25 + 15 -> 2x = 40 -> x = 40 / 2 = 20.'
  },

  // ── META 2: Comunicação Efetiva (Posto de Enfermagem & Prescrição) ──────────────
  {
    id: 'mat_m2_q1',
    metaId: 2,
    q: 'No posto de enfermagem, um arquivo continha 240 prontuários. A razão entre prontuários de pacientes do sexo feminino e masculino é de 5 para 3 (5:3). Quantos prontuários são de pacientes do sexo feminino?',
    opts: ['120 prontuários', '140 prontuários', '150 prontuários', '160 prontuários'],
    a: 2,
    exp: 'A soma das partes da razão é 5 + 3 = 8 partes. Cada parte vale 240 / 8 = 30. O número de prontuários femininos é 5 * 30 = 150.'
  },
  {
    id: 'mat_m2_q2',
    metaId: 2,
    q: 'Um plantão de enfermagem tem duração total de 12 horas. Uma enfermeira dedicou 2 horas e 24 minutos para a passagem de plantão e relatórios. Essa duração corresponde a qual fração simplificada do plantão?',
    opts: ['1/4', '1/5', '2/9', '3/10'],
    a: 1,
    exp: 'Convertendo para minutos: 2h 24min = 144 minutos. O total de 12 horas = 720 minutos. A fração é 144 / 720 = 1/5 (equivalente a 20%).'
  },
  {
    id: 'mat_m2_q3',
    metaId: 2,
    q: 'O termômetro do refrigerador de hemocomponentes registrou as seguintes oscilações: iniciou em -3 °C, subiu 8 °C e depois caiu 2 °C. Qual foi a temperatura final registrada?',
    opts: ['+2 °C', '+3 °C', '+4 °C', '-1 °C'],
    a: 1,
    exp: 'Operações com números inteiros: -3 + 8 = +5. Em seguida, +5 - 2 = +3 °C.'
  },
  {
    id: 'mat_m2_q4',
    metaId: 2,
    q: 'O quadro de comunicação à vista do posto de enfermagem é retangular e mede 1,8 m de comprimento por 1,2 m de largura. Qual é a área total desse quadro?',
    opts: ['2,06 m²', '2,16 m²', '2,24 m²', '3,00 m²'],
    a: 1,
    exp: 'Área do retângulo = comprimento * largura = 1,8 * 1,2 = 2,16 m².'
  },
  {
    id: 'mat_m2_q5',
    metaId: 2,
    q: 'Qual é o resultado correto da expressão numérica com potências e operações fundamentais: 18 - 2 * (3² - 4) + 10 / 2?',
    opts: ['11', '13', '15', '21'],
    a: 1,
    exp: 'Ordem das operações: 3² = 9 -> parênteses: (9 - 4) = 5 -> multiplicações e divisões: 2 * 5 = 10 e 10 / 2 = 5 -> expressão: 18 - 10 + 5 = 13.'
  },

  // ── META 3: Segurança nos Medicamentos (Farmácia Hospitalar) ───────────────────
  {
    id: 'mat_m3_q1',
    metaId: 3,
    q: 'Uma ampola contém 500 mg de um antibiótico diluído em 10 mL de solução. Quantos miligramas (mg) do princípio ativo estão contidos em uma dose de 3,5 mL?',
    opts: ['150 mg', '165 mg', '175 mg', '185 mg'],
    a: 2,
    exp: 'A concentração é 500 mg / 10 mL = 50 mg/mL. Multiplicando pelo volume prescrito: 3,5 mL * 50 mg/mL = 175 mg.'
  },
  {
    id: 'mat_m3_q2',
    metaId: 3,
    q: 'Um frasco de soro fisiológico de 1000 mL deve ser infundido por bomba infusora ao longo de exatamente 8 horas. Qual deve ser a vazão programada em mL/hora?',
    opts: ['115 mL/h', '120 mL/h', '125 mL/h', '130 mL/h'],
    a: 2,
    exp: 'Vazão = Volume total / Tempo total = 1000 mL / 8 h = 125 mL/h.'
  },
  {
    id: 'mat_m3_q3',
    metaId: 3,
    q: 'A farmácia recebeu quatro remessas com os seguintes pesos em kg: 2,45 kg, 1,8 kg, 3,05 kg e 0,7 kg. Qual é o peso total das remessas recebidas?',
    opts: ['7,8 kg', '8,0 kg', '8,2 kg', '8,4 kg'],
    a: 1,
    exp: 'Somando os números decimais alinhando a vírgula: 2,45 + 1,80 + 3,05 + 0,70 = 8,00 kg.'
  },
  {
    id: 'mat_m3_q4',
    metaId: 3,
    q: 'Um medicamento de alta vigilância que custava R$ 80,00 por frasco sofreu um reajuste de 15%. Qual é o novo valor do frasco?',
    opts: ['R$ 88,00', 'R$ 90,00', 'R$ 92,00', 'R$ 96,00'],
    a: 2,
    exp: '15% de 80 = 0,15 * 80 = R$ 12,00 de aumento. Novo valor = 80 + 12 = R$ 92,00 (ou 80 * 1,15 = R$ 92,00).'
  },
  {
    id: 'mat_m3_q5',
    metaId: 3,
    q: 'Três recipientes de xarope pediátrico contêm respectivamente 1/4 L, 1/2 L e 1/8 L de solução. Qual é a fração total de litro ao juntar os três recipientes?',
    opts: ['5/8 L', '3/4 L', '7/8 L', '9/8 L'],
    a: 2,
    exp: 'Reduzindo ao mesmo denominador (MMC de 4, 2 e 8 = 8): 2/8 + 4/8 + 1/8 = 7/8 L (equivalente a 875 mL).'
  },

  // ── META 4: Cirurgia Segura (Centro Cirúrgico & RPA) ───────────────────────────
  {
    id: 'mat_m4_q1',
    metaId: 4,
    q: 'Uma sala de operação cirúrgica retangular tem 8 metros de comprimento por 6 metros de largura. Qual é a distância em linha reta entre dois cantos opostos (diagonal da sala)?',
    opts: ['9 metros', '10 metros', '11 metros', '12 metros'],
    a: 1,
    exp: 'Aplicando o Teorema de Pitágoras no triângulo retângulo: d² = 8² + 6² = 64 + 36 = 100 -> d = √100 = 10 metros.'
  },
  {
    id: 'mat_m4_q2',
    metaId: 4,
    q: 'Um procedimento cirúrgico com checklist completo durou exatamente 3 horas e 45 minutos. Se o procedimento começou às 08h30min, em que horário foi concluído?',
    opts: ['11h45min', '12h00min', '12h15min', '12h30min'],
    a: 2,
    exp: 'Somando as horas e minutos: 08h30min + 3h45min = 11h75min. Como 60 minutos equivalem a 1 hora, 11h75min = 12h15min.'
  },
  {
    id: 'mat_m4_q3',
    metaId: 4,
    q: 'O foco cirúrgico de luz foi regulado a partir de um ângulo reto de 90°. O cirurgião solicitou uma inclinação que reduziu o ângulo em 35°. Qual é a medida do novo ângulo formado?',
    opts: ['45°', '55°', '60°', '65°'],
    a: 1,
    exp: 'Trata-se de ângulos complementares: 90° - 35° = 55°.'
  },
  {
    id: 'mat_m4_q4',
    metaId: 4,
    q: 'Para uma operação de 5 horas foram gastos 3 cilindros de gases medicinais. Mantendo a mesma taxa de consumo, quantos cilindros seriam necessários para 15 horas de operação?',
    opts: ['6 cilindros', '8 cilindros', '9 cilindros', '10 cilindros'],
    a: 2,
    exp: 'Grandezas diretamente proporcionais: como o tempo triplicou (5 h * 3 = 15 h), a quantidade de cilindros também triplica: 3 * 3 = 9 cilindros (ou 3/5 = x/15 -> x = 9).'
  },
  {
    id: 'mat_m4_q5',
    metaId: 4,
    q: 'Em determinado mês foram realizadas 120 cirurgias no bloco. Em 75% delas o checklist cirúrgico foi preenchido com excelência antes da incisão. Quantas cirurgias atingiram esse padrão?',
    opts: ['80 cirurgias', '85 cirurgias', '90 cirurgias', '95 cirurgias'],
    a: 2,
    exp: '75% = 3/4. Calculando: (3/4) * 120 = 3 * 30 = 90 cirurgias com checklist de excelência (ou 120 * 0,75 = 90).'
  },

  // ── META 5: Higiene das Mãos (Lavatórios, CME & CCIH) ─────────────────────────
  {
    id: 'mat_m5_q1',
    metaId: 5,
    q: 'Um dispensador automático de sabonete líquido libera 1,5 mL a cada acionamento. Se foi acionado 400 vezes durante o dia, quantos litros (L) foram consumidos?',
    opts: ['0,5 L', '0,6 L', '6,0 L', '60 L'],
    a: 1,
    exp: 'Volume em mL = 400 * 1,5 = 600 mL. Sabendo que 1 L = 1000 mL, 600 / 1000 = 0,6 Litros.'
  },
  {
    id: 'mat_m5_q2',
    metaId: 5,
    q: 'Para preparar uma solução antisséptica hospitalar são misturadas 2 partes de detergente concentrado para 8 partes de água purificada. Qual é a porcentagem de detergente na solução?',
    opts: ['15%', '20%', '25%', '30%'],
    a: 1,
    exp: 'O total de partes é 2 + 8 = 10 partes. A proporção de detergente concentrado é 2 / 10 = 0,20 = 20%.'
  },
  {
    id: 'mat_m5_q3',
    metaId: 5,
    q: 'O protocolo recomenda 40 segundos para a lavagem correta das mãos. Se um profissional higienizou as mãos 15 vezes no plantão cumprindo esse tempo, quantos minutos ele totalizou nessa prática?',
    opts: ['8 minutos', '10 minutos', '12 minutos', '15 minutos'],
    a: 1,
    exp: 'Tempo total em segundos = 15 * 40 s = 600 segundos. Convertendo para minutos: 600 / 60 = 10 minutos.'
  },
  {
    id: 'mat_m5_q4',
    metaId: 5,
    q: 'A temperatura de esterilização na autoclave da CME é de 134 °C. Sabendo que o ponto de ebulição da água é 100 °C, qual é a razão irredutível entre a ebulição da água e a temperatura da autoclave?',
    opts: ['25/33', '50/67', '10/13', '5/7'],
    a: 1,
    exp: 'A razão é 100 / 134. Simplificando numerador e denominador por 2, obtemos a fração irredutível 50 / 67.'
  },
  {
    id: 'mat_m5_q5',
    metaId: 5,
    q: 'Uma cultura bacteriana de teste apresentava 2⁵ colônias. Após uma higienização rigorosa das superfícies, o número caiu para 2² colônias. Quantas colônias foram eliminadas?',
    opts: ['24 colônias', '28 colônias', '30 colônias', '32 colônias'],
    a: 1,
    exp: 'Calculando as potências: 2⁵ = 32 e 2² = 4. O número de colônias eliminadas foi 32 - 4 = 28 colônias.'
  },

  // ── META 6A: Prevenção de Quedas (Enfermaria & Fisioterapia) ───────────────────
  {
    id: 'mat_m6a_q1',
    metaId: 6,
    subMeta: '6A',
    q: 'A cama hospitalar tem altura mínima de 45 cm (posição segura ao dormir) e pode subir até 80 cm para exames. Qual é o aumento percentual aproximado de altura da posição mais baixa para a mais alta?',
    opts: ['65,5%', '70,0%', '77,8%', '82,2%'],
    a: 2,
    exp: 'O aumento em centímetros é 80 - 45 = 35 cm. Em porcentagem em relação à base: 35 / 45 = 7/9 ≈ 0,7777... = 77,8%.'
  },
  {
    id: 'mat_m6a_q2',
    metaId: 6,
    subMeta: '6A',
    q: 'Em uma enfermaria com 50 pacientes avaliados pela Escala de Morse, 20 apresentavam baixo risco de queda, 18 médio risco e os demais alto risco. Qual a porcentagem de pacientes com alto risco?',
    opts: ['18%', '20%', '24%', '28%'],
    a: 2,
    exp: 'Pacientes de alto risco = 50 - (20 + 18) = 50 - 38 = 12 pacientes. Em porcentagem: 12 / 50 = 24 / 100 = 24%.'
  },
  {
    id: 'mat_m6a_q3',
    metaId: 6,
    subMeta: '6A',
    q: 'O corredor da enfermaria de reabilitação é retangular com 25 metros de comprimento e 3 metros de largura. Qual é a área total que receberá piso antiderrapante para segurança dos pacientes?',
    opts: ['56 m²', '70 m²', '75 m²', '80 m²'],
    a: 2,
    exp: 'Área do retângulo = comprimento * largura = 25 * 3 = 75 m².'
  },
  {
    id: 'mat_m6a_q4',
    metaId: 6,
    subMeta: '6A',
    q: 'Durante a fisioterapia pós-queda, um paciente caminhou 120 m no 1º dia, 150 m no 2º e 180 m no 3º dia. Mantendo esse aumento constante diário (P.A.), quantos metros ele caminhará no 6º dia?',
    opts: ['240 metros', '260 metros', '270 metros', '300 metros'],
    a: 2,
    exp: 'Trata-se de uma progressão aritmética com a1 = 120 e razão r = 30. No 6º dia: a6 = a1 + 5*r = 120 + 5 * 30 = 120 + 150 = 270 metros.'
  },
  {
    id: 'mat_m6a_q5',
    metaId: 6,
    subMeta: '6A',
    q: 'Um tapete antiderrapante instalado ao lado do leito tem formato quadrado e seu perímetro total é de 4,8 metros. Qual é o comprimento de cada lado desse tapete?',
    opts: ['1,1 m', '1,2 m', '1,4 m', '1,6 m'],
    a: 1,
    exp: 'O quadrado possui quatro lados de medidas iguais: Lado = Perímetro / 4 = 4,8 / 4 = 1,2 metros.'
  },

  // ── META 6B: Prevenção de Lesões por Pressão (UTI & Cuidados Especiais) ───────
  {
    id: 'mat_m6b_q1',
    metaId: 6,
    subMeta: '6B',
    q: 'O protocolo para prevenção de lesões por pressão (LPP) recomenda mudança de decúbito a cada 2 horas ao longo das 24 horas do dia. Quantas mudanças são efetuadas em um paciente durante 3 dias completos?',
    opts: ['24 mudanças', '32 mudanças', '36 mudanças', '48 mudanças'],
    a: 2,
    exp: 'Por dia: 24 h / 2 h = 12 mudanças. Em 3 dias consecutivos: 12 * 3 = 36 mudanças programadas de decúbito.'
  },
  {
    id: 'mat_m6b_q2',
    metaId: 6,
    subMeta: '6B',
    q: 'Na Escala de Braden, três pacientes de leitos vizinhos obtiveram escores de 12, 14 e 16 pontos respectivamente. Qual é a média aritmética desses três escores?',
    opts: ['13 pontos', '14 pontos', '15 pontos', '16 pontos'],
    a: 1,
    exp: 'Média aritmética = (12 + 14 + 16) / 3 = 42 / 3 = 14 pontos.'
  },
  {
    id: 'mat_m6b_q3',
    metaId: 6,
    subMeta: '6B',
    q: 'Uma placa de hidrocoloide protetora quadrada mede 10 cm por 10 cm. O enfermeiro recortou um pedaço quadrado de 4 cm por 4 cm. Qual é a área restante da placa original em centímetros quadrados?',
    opts: ['76 cm²', '80 cm²', '84 cm²', '88 cm²'],
    a: 2,
    exp: 'Área original = 10 * 10 = 100 cm². Área recortada = 4 * 4 = 16 cm². Área remanescente = 100 - 16 = 84 cm².'
  },
  {
    id: 'mat_m6b_q4',
    metaId: 6,
    subMeta: '6B',
    q: 'Um colchão hospitalar articulado de pressão alternada possui 60 câmaras de ar. Durante um ciclo de descompressão, 2/3 das câmaras estão infladas. Quantas câmaras estão desinfladas nesse instante?',
    opts: ['15 câmaras', '20 câmaras', '25 câmaras', '30 câmaras'],
    a: 1,
    exp: 'Se 2/3 estão infladas, a fração desinflada é 1 - 2/3 = 1/3. Logo: (1/3) * 60 = 20 câmaras desinfladas.'
  },
  {
    id: 'mat_m6b_q5',
    metaId: 6,
    subMeta: '6B',
    q: 'Um pote com 200 gramas de creme barreira protetor teve 35% de seu conteúdo utilizado nas prevenções da semana. Quantos gramas de creme barreira restam no frasco?',
    opts: ['120 gramas', '130 gramas', '140 gramas', '150 gramas'],
    a: 1,
    exp: 'Foi utilizado 35% de 200 g = 0,35 * 200 = 70 g. O total restante é 200 - 70 = 130 gramas (ou 65% de 200 = 130 g).'
  }
];

// Função para embaralhar aleatoriamente as alternativas de resposta (Fisher-Yates)
function shuffleQuestion(question) {
  const items = question.opts.map((text, idx) => ({
    text,
    isCorrect: idx === question.a
  }));

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  const shuffledOpts = items.map(item => item.text);
  const newCorrectIndex = items.findIndex(item => item.isCorrect);

  return {
    id: question.id,
    metaId: question.metaId,
    subMeta: question.subMeta || null,
    q: question.q,
    opts: shuffledOpts,
    a: newCorrectIndex,
    exp: question.exp || ''
  };
}

// Mapeamento de compatibilidade retrógrada
const QUESTIONS_DB = {
  meta1_pos: QUESTIONS_LIST.filter(q => q.metaId === 1),
  meta1_neg: QUESTIONS_LIST.filter(q => q.metaId === 1),
  meta2_pos: QUESTIONS_LIST.filter(q => q.metaId === 2),
  meta2_neg: QUESTIONS_LIST.filter(q => q.metaId === 2),
  meta3_pos: QUESTIONS_LIST.filter(q => q.metaId === 3),
  meta3_neg: QUESTIONS_LIST.filter(q => q.metaId === 3),
  meta4_pos: QUESTIONS_LIST.filter(q => q.metaId === 4),
  meta4_neg: QUESTIONS_LIST.filter(q => q.metaId === 4),
  meta5_pos: QUESTIONS_LIST.filter(q => q.metaId === 5),
  meta5_neg: QUESTIONS_LIST.filter(q => q.metaId === 5),
  meta6_pos: QUESTIONS_LIST.filter(q => q.metaId === 6),
  meta6_neg: QUESTIONS_LIST.filter(q => q.metaId === 6)
};

// Gerador do Tabuleiro
function generateBoard() {
  const board = [];
  let spaceNum = 1;

  METAS.forEach((m) => {
    for (let i = 0; i < m.count; i++) {
      let type = 'normal'; // 'normal', 'positive', 'negative', 'recuo_2', 'recuo_4', 'recuo_5', 'perde_100'
      let specialAction = null;
      let recuoVal = 0;
      let ptsEffect = 0;
      let title = `Meta ${m.id} — ${m.short}`;
      let subtitle = m.name;
      let subMeta = null;
      let setorName = m.setor;
      let setorIcon = m.setorIcon;

      if (m.id === 6) {
        if (spaceNum <= 44) {
          subMeta = '6A';
          setorName = 'Enfermaria (Quedas)';
          setorIcon = '🛏️';
          title = 'Meta 6A — Prevenção de Quedas';
        } else {
          subMeta = '6B';
          setorName = 'UTI Especializada (LPP)';
          setorIcon = '🔄';
          title = 'Meta 6B — Prevenção de Lesões por Pressão';
        }
      }

      // Configuração balanceada de casas normais, desafios e casas especiais
      if (m.id === 1) {
        if (i === 1 || i === 7) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 3) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        } else if (i === 5) {
          // Casa 6
          type = 'recuo_2';
          specialAction = 'recuo_2';
          recuoVal = 2;
          title = `↩️ Volte 2 Casas — Quase Falha na Pulseira!`;
          subtitle = 'Pulseira de identificação ilegível. Volte 2 casas para conferência no cadastro.';
        }
      } else if (m.id === 2) {
        if (i === 7) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 1) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        } else if (i === 3) {
          // Casa 12
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 5) {
          // Casa 14
          type = 'recuo_4';
          specialAction = 'recuo_4';
          recuoVal = 4;
          title = `⏪ Volte 4 Casas — Falha de Comunicação!`;
          subtitle = 'Dado crítico omitido no relatório verbal. Volte 4 casas para alinhamento.';
        }
      } else if (m.id === 3) {
        if (i === 1) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 5) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        } else if (i === 3) {
          // Casa 20
          type = 'perde_100';
          specialAction = 'perde_100';
          ptsEffect = -100;
          title = `💥 Não Conformidade Grave — Perde 100 Pontos!`;
          subtitle = 'Medicamento de Alta Vigilância sem dupla checagem! Penalidade de 100 pontos no placar!';
        } else if (i === 7) {
          // Casa 24
          type = 'recuo_5';
          specialAction = 'recuo_5';
          recuoVal = 5;
          title = `⏪ Volte 5 Casas — Erro de Diluição em Eletrólito!`;
          subtitle = 'Eletrólito concentrado sem diluição segura. Volte 5 casas para farmacovigilância urgente.';
        }
      } else if (m.id === 4) {
        if (i === 1) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 7) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        } else if (i === 3) {
          // Casa 28
          type = 'recuo_4';
          specialAction = 'recuo_4';
          recuoVal = 4;
          title = `⏪ Volte 4 Casas — Time-Out Ignorado no Bloco!`;
          subtitle = 'Incisão iniciada sem confirmação ativa de toda a equipe. Volte 4 casas imediatamente.';
        } else if (i === 5) {
          // Casa 30
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        }
      } else if (m.id === 5) {
        if (i === 1) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (i === 7) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        } else if (i === 3) {
          // Casa 36
          type = 'recuo_2';
          specialAction = 'recuo_2';
          recuoVal = 2;
          title = `↩️ Volte 2 Casas — Mãos Não Higienizadas!`;
          subtitle = 'Contato com o leito sem assepsia prévia. Volte 2 casas para os lavatórios cirúrgicos.';
        } else if (i === 5) {
          // Casa 38
          type = 'perde_100';
          specialAction = 'perde_100';
          ptsEffect = -100;
          title = `💥 Surto Hospitalar — Perde 100 Pontos!`;
          subtitle = 'Quebra grave de isolamento de contato por patógeno multirresistente. Perde 100 pontos!';
        }
      } else if (m.id === 6) {
        if (spaceNum === 42) {
          // Casa 42
          type = 'recuo_5';
          specialAction = 'recuo_5';
          recuoVal = 5;
          title = `⏪ Volte 5 Casas — Grades do Leito Abaixadas!`;
          subtitle = 'Paciente de alto risco de queda desassistido. Volte 5 casas para medidas preventivas.';
        } else if (spaceNum === 43 || spaceNum === 48) {
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (spaceNum === 46) {
          // Casa 46
          type = 'positive';
          ptsEffect = 3;
          title = `⭐ Desafio Positivo (+3 pts) — ${m.short}`;
        } else if (spaceNum === 47) {
          type = 'negative';
          ptsEffect = -3;
          title = `⚠️ Desafio Crítico (-3 pts) — ${m.short}`;
        }
      }

      board.push({
        num: spaceNum,
        metaId: m.id,
        subMeta,
        metaName: m.name,
        metaShort: m.short,
        setorName,
        setorIcon,
        emoji: m.emoji,
        color: m.color,
        darkColor: m.dark,
        type,
        specialAction,
        recuoVal,
        ptsEffect,
        title,
        subtitle
      });

      spaceNum++;
    }
  });

  return board;
}

const GLOBAL_BOARD = generateBoard();
const TOTAL_BOARD_SPACES = GLOBAL_BOARD.length; // 48 casas

// Helpers de Ranking
function getCurrentMonthKey() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function getMonthDisplayName(monthKey) {
  if (!monthKey) return '';
  const [yyyy, mm] = monthKey.split('-');
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const idx = parseInt(mm, 10) - 1;
  return `${months[idx] || mm} de ${yyyy}`;
}

function getMonthlyRanking(monthKey = getCurrentMonthKey()) {
  const allRankings = readJSON(TRILHA_RANKING_PATH, []);
  const filtered = allRankings.filter(r => r.mes === monthKey);
  
  // Ordena por maior pontuação total, depois melhor pontuação em partida única, depois mais vitórias
  filtered.sort((a, b) => {
    if (b.pontos !== a.pontos) return b.pontos - a.pontos;
    if ((b.melhorPontuacao || 0) !== (a.melhorPontuacao || 0)) return (b.melhorPontuacao || 0) - (a.melhorPontuacao || 0);
    return (b.partidas || 0) - (a.partidas || 0);
  });

  return filtered;
}

function savePlayerScore({ nome, setor, username, pontosGanhos, acertos = 0, erros = 0, completou = false }) {
  if (!nome || !nome.trim()) return null;
  const cleanName = nome.trim();
  const cleanUser = (username || '').trim().toLowerCase();
  const cleanSetor = (setor || 'Geral').trim();
  const monthKey = getCurrentMonthKey();

  const allRankings = readJSON(TRILHA_RANKING_PATH, []);
  const key = `${cleanName.toLowerCase()}___${monthKey}`;

  let playerRecord = allRankings.find(r => r.key === key);

  if (!playerRecord) {
    playerRecord = {
      key,
      nome: cleanName,
      setor: cleanSetor,
      username: cleanUser,
      mes: monthKey,
      pontos: 0,
      partidas: 0,
      vitorias: 0,
      melhorPontuacao: 0,
      acertos: 0,
      erros: 0,
      ultimaPartida: new Date().toISOString()
    };
    allRankings.push(playerRecord);
  }

  playerRecord.partidas += 1;
  if (completou) playerRecord.vitorias += 1;
  playerRecord.pontos += Math.max(0, pontosGanhos);
  playerRecord.acertos += acertos;
  playerRecord.erros += erros;
  playerRecord.ultimaPartida = new Date().toISOString();
  if (pontosGanhos > (playerRecord.melhorPontuacao || 0)) {
    playerRecord.melhorPontuacao = pontosGanhos;
  }
  if (cleanSetor && (!playerRecord.setor || playerRecord.setor === 'Geral')) {
    playerRecord.setor = cleanSetor;
  }

  writeJSON(TRILHA_RANKING_PATH, allRankings);

  // Também registra histórico
  const history = readJSON(TRILHA_HISTORY_PATH, []);
  history.unshift({
    id: Date.now().toString(),
    nome: cleanName,
    setor: cleanSetor,
    username: cleanUser,
    pontos: pontosGanhos,
    acertos,
    erros,
    completou,
    data: new Date().toISOString(),
    mes: monthKey
  });

  if (history.length > 500) history.splice(500);
  writeJSON(TRILHA_HISTORY_PATH, history);

  // Retorna ranking atualizado do jogador
  const currentMonthRanking = getMonthlyRanking(monthKey);
  const rankIndex = currentMonthRanking.findIndex(r => r.key === key);

  return {
    rank: rankIndex !== -1 ? rankIndex + 1 : 1,
    totalPlayers: currentMonthRanking.length,
    playerRecord
  };
}

// ─────────────────────────────────────────────────────────────
// ROTAS
// ─────────────────────────────────────────────────────────────

// 1. Lobby Inicial da Trilha
router.get('/', (req, res) => {
  const currentMonthKey = getCurrentMonthKey();
  const rankingMes = getMonthlyRanking(currentMonthKey);
  const adUsers = adSearch.loadCachedUsers();

  res.render('trilha/index', {
    metas: METAS,
    rankingMes: rankingMes.slice(0, 5),
    totalJogadoresMes: rankingMes.length,
    mesAtualNome: getMonthDisplayName(currentMonthKey),
    adUsers: adUsers || [],
    error: req.session.error || null,
    success: req.session.success || null
  });
});

// 2. Tela de Jogo Solo / Individual
router.get('/jogo', (req, res) => {
  const adUsers = adSearch.loadCachedUsers();
  const personagem = req.query.personagem || 'tecnico';
  const isTeste = req.query.teste === '1' || req.query.teste === 'true';
  const mode = req.query.mode || (isTeste ? 'math' : 'safety');
  res.render('trilha/jogo', {
    board: GLOBAL_BOARD,
    totalCasas: TOTAL_BOARD_SPACES,
    metas: METAS,
    adUsers: adUsers || [],
    personagem,
    isTeste,
    mode
  });
});

// 3. API: Dados do Tabuleiro e Perguntas
router.get('/api/board-data', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.json({
    success: true,
    board: GLOBAL_BOARD,
    totalCasas: TOTAL_BOARD_SPACES,
    metas: METAS
  });
});

// 4. API: Obter Desafio / Pergunta para uma Casa
router.get('/api/question', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const metaId = parseInt(req.query.metaId, 10) || 1;
  const subMeta = req.query.subMeta || null;
  const type = req.query.type || 'pos'; // 'pos' or 'neg'
  const isTeste = req.query.teste === '1' || req.query.teste === 'true';
  // Modo de perguntas: 'safety' (Metas 1 a 6B OMS) ou 'math' (Ensino Fundamental 2)
  let mode = req.query.mode;
  if (!mode) {
    mode = isTeste ? 'math' : 'safety';
  }
  const usedParam = req.query.used || '';
  const usedIds = usedParam ? usedParam.split(',').map(s => s.trim()).filter(Boolean) : [];

  // Seleciona o banco de perguntas ativo:
  const currentBank = (mode === 'math') ? MATH_QUESTIONS_LIST : QUESTIONS_LIST;

  // Busca todas as perguntas da Meta solicitada
  let metaQuestions = currentBank.filter(q => q.metaId === metaId);

  // Se houver subMeta (ex: 6A ou 6B), prioriza essa sub-meta
  if (subMeta) {
    const subFiltered = metaQuestions.filter(q => q.subMeta === subMeta);
    if (subFiltered.length > 0) {
      metaQuestions = subFiltered;
    }
  }

  // Filtra as perguntas que ainda NÃO foram usadas nesta partida
  let pool = metaQuestions.filter(q => !usedIds.includes(q.id));

  // Fallback se todas as perguntas da meta já foram respondidas na partida atual
  if (pool.length === 0) {
    pool = metaQuestions.length > 0 ? metaQuestions : currentBank;
  }

  // Sorteia aleatoriamente uma pergunta não repetida
  const selectedQuestion = pool[Math.floor(Math.random() * pool.length)];

  // Embaralha as alternativas de resposta aleatoriamente a cada jogada (ordem nunca fixa)
  const randomizedQuestion = shuffleQuestion(selectedQuestion);

  res.json({
    success: true,
    metaId,
    subMeta: selectedQuestion.subMeta || subMeta,
    type,
    mode,
    question: randomizedQuestion
  });
});

// Flag de Modo de Manutenção: desativada para que a base principal marque pontuação oficial
const TRILHA_EM_MANUTENCAO = false;

// Previne duplo salvamento de partidas causados por disparos repetidos ou cliques duplos rápidos
const recentSubmissions = new Map();

// Limpeza periódica de submissões antigas (a cada 10 minutos)
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of recentSubmissions.entries()) {
    if (now - val.time > 60000) {
      recentSubmissions.delete(key);
    }
  }
}, 600000);

// 5. API: Salvar Partida Concluída no Ranking Mensal
router.post('/api/salvar-partida', (req, res) => {
  try {
    const { nome, setor, username, pontos, acertos, erros, completou, isTeste } = req.body;

    if (TRILHA_EM_MANUTENCAO) {
      return res.json({
        success: true,
        maintenance: true,
        message: 'Trilha em manutenção: a pontuação desta rodada não foi gravada no ranking oficial.',
        ranking: {
          rank: '-',
          totalPlayers: 0,
          playerRecord: {
            nome: nome || 'Colaborador',
            pontos: 0,
            partidas: 0
          }
        }
      });
    }

    // Se for partida na base de teste, não grava pontuação no placar oficial
    if (isTeste === true || isTeste === '1' || isTeste === 'true') {
      return res.json({
        success: true,
        isTeste: true,
        message: 'Base de teste: a pontuação desta rodada de homologação não foi gravada no placar oficial.',
        ranking: {
          rank: 'Teste',
          totalPlayers: 0,
          playerRecord: {
            nome: nome || 'Testador',
            pontos: parseInt(pontos, 10) || 0,
            partidas: 1
          }
        }
      });
    }

    if (!nome || !nome.trim()) {
      return res.status(400).json({ success: false, message: 'Nome do colaborador obrigatório.' });
    }

    const cleanName = nome.trim();
    const cleanKey = `${cleanName.toLowerCase()}___${getCurrentMonthKey()}`;
    const now = Date.now();
    const lastSub = recentSubmissions.get(cleanKey);

    // Se o mesmo colaborador enviou submissão nos últimos 4 segundos, ignora a duplicação
    if (lastSub && (now - lastSub.time) < 4000) {
      return res.json({
        success: true,
        duplicate: true,
        message: 'Partida já registrada com sucesso.',
        ranking: lastSub.result
      });
    }

    const result = savePlayerScore({
      nome: cleanName,
      setor: setor || '',
      username: username || '',
      pontosGanhos: parseInt(pontos, 10) || 0,
      acertos: parseInt(acertos, 10) || 0,
      erros: parseInt(erros, 10) || 0,
      completou: completou === true || completou === 'true'
    });

    recentSubmissions.set(cleanKey, { time: now, result });

    res.json({
      success: true,
      message: 'Partida salva no ranking mensal com sucesso!',
      ranking: result
    });
  } catch (err) {
    console.error('Erro ao salvar partida:', err);
    res.status(500).json({ success: false, message: 'Erro interno ao salvar resultado da partida.' });
  }
});

// 6. Tela Completa de Resultados e Ranking do Mês
router.get('/ranking', (req, res) => {
  const selectedMonth = req.query.mes || getCurrentMonthKey();
  const ranking = getMonthlyRanking(selectedMonth);

  // Lista de meses disponíveis nos registros
  const allRankings = readJSON(TRILHA_RANKING_PATH, []);
  const monthsSet = new Set([getCurrentMonthKey()]);
  allRankings.forEach(r => { if (r.mes) monthsSet.add(r.mes); });
  const availableMonths = Array.from(monthsSet).sort().reverse().map(m => ({
    key: m,
    name: getMonthDisplayName(m)
  }));

  res.render('trilha/resultados', {
    ranking,
    selectedMonth,
    selectedMonthName: getMonthDisplayName(selectedMonth),
    availableMonths,
    totalPartidas: ranking.reduce((acc, r) => acc + (r.partidas || 0), 0),
    mediaPontos: ranking.length ? Math.round(ranking.reduce((acc, r) => acc + (r.pontos || 0), 0) / ranking.length) : 0
  });
});

// 7. Rota de Histórico (alias de ranking)
router.get('/resultados', (req, res) => {
  res.redirect('/trilha/ranking');
});

// 8. API: Ranking em JSON
router.get('/api/ranking', (req, res) => {
  const selectedMonth = req.query.mes || getCurrentMonthKey();
  const ranking = getMonthlyRanking(selectedMonth);
  res.json({
    success: true,
    mes: selectedMonth,
    mesNome: getMonthDisplayName(selectedMonth),
    ranking
  });
});

// 9. API: Duelo Especial - Tirar 100 Pontos da Fila (DESATIVADO)
router.post('/api/tirar-pontos-fila', (req, res) => {
  res.json({
    success: false,
    message: 'A opção de tirar 100 pontos da fila foi desativada.'
  });
});

// 10. API: Penalidade na Pontuação Total do Ranking
router.post('/api/penalidade-total', (req, res) => {
  try {
    const { nome, pontos, isTeste } = req.body;
    if (isTeste === true || isTeste === '1' || isTeste === 'true') {
      return res.json({ success: true, message: 'Modo teste: penalidade não aplicada no placar oficial.' });
    }

    const cleanName = (nome || '').trim();
    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'Nome obrigatório.' });
    }

    const monthKey = getCurrentMonthKey();
    const allRankings = readJSON(TRILHA_RANKING_PATH, []);
    const key = `${cleanName.toLowerCase()}___${monthKey}`;
    const playerRecord = allRankings.find(r => r.key === key);

    const qtdPerda = parseInt(pontos, 10) || 100;
    let pontosRestantes = 0;

    if (playerRecord) {
      playerRecord.pontos = Math.max(0, (playerRecord.pontos || 0) - qtdPerda);
      pontosRestantes = playerRecord.pontos;
      writeJSON(TRILHA_RANKING_PATH, allRankings);
    }

    // Registra evento no histórico
    const history = readJSON(TRILHA_HISTORY_PATH, []);
    history.unshift({
      id: Date.now().toString(),
      tipo: 'penalidade_total',
      nome: cleanName,
      pontosPerdidos: qtdPerda,
      data: new Date().toISOString(),
      mes: monthKey
    });
    if (history.length > 500) history.splice(500);
    writeJSON(TRILHA_HISTORY_PATH, history);

    res.json({
      success: true,
      pontosPerdidos: qtdPerda,
      pontosRestantes,
      message: `Penalidade de ${qtdPerda} pontos aplicada na pontuação total.`
    });
  } catch (err) {
    console.error('Erro em penalidade-total:', err);
    res.status(500).json({ success: false, message: 'Erro interno ao processar penalidade.' });
  }
});

module.exports = router;
