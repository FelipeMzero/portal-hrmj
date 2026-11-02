const http = require('http');

async function consultarOllama(mensagem) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: process.env.OLLAMA_MODEL || 'llama3:latest',
      prompt: `Você é o Assistente Virtual de Tecnologia da Informação do Hospital Regional Menino Jesus (HRMJ - Instituto Mais Saúde).
Orientação: Seja objetivo, prestativo e cordial. Forneça instruções sobre sistemas hospitalares (Tasy, GLPI, ramais, impressoras, rede, chamados).
Nunca solicite nem compartilhe senhas, dados confidenciais de colaboradores ou prontuários de pacientes.

Pergunta do usuário: ${mensagem}
Resposta:`,
      stream: false
    });

    const req = http.request({
      hostname: '127.0.0.1',
      port: 11434,
      path: '/api/generate',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 2500
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json && json.response) {
            resolve(json.response.trim());
          } else {
            reject(new Error('Resposta vazia do Ollama'));
          }
        } catch(e) {
          reject(e);
        }
      });
    });

    req.on('error', err => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout Ollama'));
    });

    req.write(postData);
    req.end();
  });
}

function responderBaseConhecimento(texto) {
  const t = (texto || '').toLowerCase().trim();

  if (t.includes('chamado') || t.includes('glpi') || t.includes('suporte') || t.includes('abrir chamado')) {
    return 'Para abrir chamados de TI, acesse o sistema GLPI Interno pelo menu lateral ou link rápido. Informe o setor, patrimônio da máquina e detalhe a ocorrência. Para urgências assistenciais graves, ligue imediatamente no Ramal 761/762 da TI.';
  }

  if (t.includes('tasy') || t.includes('prontuario') || t.includes('sistema lento')) {
    return 'Se o Tasy apresentar travamento ou desconexão: 1) Feche e abra o navegador; 2) Verifique se a sua estação está na Rede Institucional pelo teste de conexão do portal; 3) Se o erro persistir, abra chamado informando o módulo do Tasy afetado.';
  }

  if (t.includes('ramal') || t.includes('telefone') || t.includes('contato') || t.includes('ligar')) {
    return 'Você pode localizar qualquer ramal do HRMJ no campo de busca rápida da barra lateral esquerda. Principais ramais: TI Coordenação: 761 | TI Suporte: 762 | Diretoria: 701 | NEP/Treinamentos: 750 | Recepção Central: 710.';
  }

  if (t.includes('impressora') || t.includes('toner') || t.includes('papel') || t.includes('imprimir')) {
    return 'Para substituição de toners ou caixas de manutenção de impressoras, abra chamado no GLPI na categoria "Equipamentos / Impressoras". A equipe técnica realiza a troca e registra a saída de insumos.';
  }

  if (t.includes('senha') || t.includes('esqueci') || t.includes('bloqueada') || t.includes('login')) {
    return 'Para trocar sua senha do Windows/AD: pressione Ctrl + Alt + Del no teclado e clique em "Alterar uma senha". Caso sua conta esteja bloqueada, o técnico de TI pode realizar o desbloqueio mediante validação de identidade.';
  }

  if (t.includes('wifi') || t.includes('internet') || t.includes('rede') || t.includes('conexao')) {
    return 'Para verificar a integridade da sua rede, use o botão "[Testar conexão]" na barra superior do portal. O sistema verifica a conexão com a Internet, servidor Tasy e Controlador de Domínio.';
  }

  if (t.includes('cardapio') || t.includes('almoco') || t.includes('comida') || t.includes('refeitorio')) {
    return 'O cardápio do refeitório é publicado pela equipe de Nutrição e pode ser consultado no card principal desta página ou clicando em "Cardápio Mensal".';
  }

  if (t.includes('huddle') || t.includes('presenca')) {
    return 'O Safety Huddle ocorre diariamente com as lideranças assistenciais. Para registrar sua presença, clique no card "Presença SAFETY HUDDLE" ou acesse /huddle.';
  }

  if (t.includes('ola') || t.includes('oi') || t.includes('bom dia') || t.includes('boa tarde') || t.includes('boa noite')) {
    return 'Olá! Sou o assistente de TI do HRMJ. Posso ajudar com dúvidas técnicas sobre GLPI, Tasy, ramais, impressoras, internet e sistemas institucionais. Como posso te auxiliar hoje? Lembre-se: não envie senhas nem dados de pacientes.';
  }

  return 'Entendido. Para orientações detalhadas sobre sua solicitação, você pode consultar nossos ramais internos (TI no Ramal 761/762) ou abrir um chamado diretamente no GLPI Interno. Se precisar de ajuda com Tasy, rede, impressoras ou senhas, me informe!';
}

async function processarMensagem(mensagem) {
  try {
    const respostaOllama = await consultarOllama(mensagem);
    return {
      resposta: respostaOllama,
      motor: 'OLLAMA',
      statusMotor: 'IA local ativa',
      aviso: 'Respostas podem precisar de validação pela equipe de TI.'
    };
  } catch (err) {
    // Fallback inteligente para base de conhecimento especializada
    const respostaLocal = responderBaseConhecimento(mensagem);
    return {
      resposta: respostaLocal,
      motor: 'OLLAMA / Motor Local HRMJ',
      statusMotor: 'IA local configurável',
      aviso: 'Respostas podem precisar de validação pela equipe de TI.'
    };
  }
}

module.exports = {
  processarMensagem
};
