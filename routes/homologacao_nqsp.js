const { createChecklistRouter } = require('./checklist');

// Roteador dedicado do Ambiente de Homologação e Testes do Checklist NQSP
const homologacaoNqspRouter = createChecklistRouter({
  basePath: '/homologacao/nqsp',
  isHomologacao: true
});

module.exports = homologacaoNqspRouter;
