const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const prisma = require('../utils/prisma');

const DATA_DIR = path.join(__dirname, '..', 'data');

async function migrateData() {
  console.log('====================================================');
  console.log('🚀 INICIANDO MIGRAÇÃO DO PORTAL HRMJ PARA PRISMA / POSTGRES');
  console.log('====================================================\n');

  if (!fs.existsSync(DATA_DIR)) {
    console.error('❌ Diretório data/ não encontrado!');
    process.exit(1);
  }

  const files = fs.readdirSync(DATA_DIR);
  let jsonMigrated = 0;
  let csvMigrated = 0;

  // ── 1. MIGRAÇÃO DE TODOS OS ARQUIVOS JSON PARA DATA_STORES ───────────────────
  console.log('📦 1. Migrando coleções JSON para tabela `data_stores`...');
  for (const file of files) {
    if (file.endsWith('.json') && !file.includes('.bak')) {
      const filePath = path.join(DATA_DIR, file);
      const key = path.basename(file, '.json');
      try {
        let content = fs.readFileSync(filePath, 'utf8');
        content = content.replace(/^\uFEFF/, '').trim();
        const parsed = JSON.parse(content);

        await prisma.dataStore.upsert({
          where: { key },
          update: { data: parsed },
          create: { key, data: parsed }
        });

        jsonMigrated++;
        console.log(`  ✓ JSON migrado com sucesso: ${file} (chave: ${key})`);
      } catch (err) {
        console.warn(`  ⚠️ Falha ao ler/migrar ${file}: ${err.message}`);
      }
    }
  }

  // ── 2. MIGRAÇÃO DE CSVs ───────────────────────────────────────────────────────
  console.log('\n📄 2. Migrando arquivos CSV...');
  for (const file of files) {
    if (file.endsWith('.csv')) {
      const filePath = path.join(DATA_DIR, file);
      const key = `${path.basename(file, '.csv')}_csv`;
      try {
        const rawContent = fs.readFileSync(filePath, 'utf8');
        await prisma.dataStore.upsert({
          where: { key },
          update: { data: { content: rawContent } },
          create: { key, data: { content: rawContent } }
        });
        csvMigrated++;
        console.log(`  ✓ CSV migrado para data_stores: ${file} (chave: ${key})`);
      } catch (err) {
        console.warn(`  ⚠️ Falha ao migrar CSV ${file}: ${err.message}`);
      }
    }
  }

  // ── 3. MIGRAÇÃO RELACIONAL ESTRUTURADA ────────────────────────────────────────
  console.log('\n📊 3. Populando tabelas relacionais especializadas...');

  // 3.1 Reservas (reservas.csv)
  const reservasPath = path.join(DATA_DIR, 'reservas.csv');
  if (fs.existsSync(reservasPath)) {
    try {
      const raw = fs.readFileSync(reservasPath, 'utf8');
      const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true });
      await prisma.reserva.deleteMany(); // limpa para evitar duplicatas na migração inicial
      let count = 0;
      for (const r of records) {
        await prisma.reserva.create({
          data: {
            usuario: r.usuario || '',
            pauta: r.pauta || '',
            responsavel: r.responsavel || '',
            data: r.data || '',
            horarioInicial: r.horario_inicial || '',
            horarioFinal: r.horario_final || ''
          }
        });
        count++;
      }
      console.log(`  ✓ ${count} registros migrados para tabela \`reservas\`.`);
    } catch (e) {
      console.warn('  ⚠️ Erro ao popular reservas:', e.message);
    }
  }

  // 3.2 Reservas Espaços (reservas_espacos.csv)
  const espacosPath = path.join(DATA_DIR, 'reservas_espacos.csv');
  if (fs.existsSync(espacosPath)) {
    try {
      const raw = fs.readFileSync(espacosPath, 'utf8');
      const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true });
      await prisma.reservaEspaco.deleteMany();
      let count = 0;
      for (const r of records) {
        await prisma.reservaEspaco.create({
          data: {
            usuario: r.usuario || '',
            local: r.local || 'Auditório',
            pauta: r.pauta || '',
            responsavel: r.responsavel || '',
            data: r.data || '',
            horarioInicial: r.horario_inicial || '',
            horarioFinal: r.horario_final || ''
          }
        });
        count++;
      }
      console.log(`  ✓ ${count} registros migrados para tabela \`reservas_espacos\`.`);
    } catch (e) {
      console.warn('  ⚠️ Erro ao popular reservas_espacos:', e.message);
    }
  }

  // 3.3 Checklist Duplas
  const duplasPath = path.join(DATA_DIR, 'checklist_duplas.json');
  if (fs.existsSync(duplasPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(duplasPath, 'utf8'));
      const duplas = Array.isArray(data) ? data : (data.duplas || []);
      await prisma.checklistDupla.deleteMany();
      let count = 0;
      for (const d of duplas) {
        await prisma.checklistDupla.create({
          data: {
            setor: d.setor || '',
            auditor1: d.auditor1 || '',
            auditor2: d.auditor2 || '',
            turno: d.turno || '',
            ativo: d.ativo !== false,
            data: d.data || ''
          }
        });
        count++;
      }
      console.log(`  ✓ ${count} duplas migradas para \`checklist_duplas\`.`);
    } catch (e) {
      console.warn('  ⚠️ Erro ao popular checklist_duplas:', e.message);
    }
  }

  // 3.4 TI Daily Entries
  const tiDailyPath = path.join(DATA_DIR, 'ti_daily.json');
  if (fs.existsSync(tiDailyPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(tiDailyPath, 'utf8'));
      const registros = data.registros || data;
      await prisma.tiDailyEntry.deleteMany();
      let count = 0;
      for (const [dia, val] of Object.entries(registros)) {
        const ent = val.entrada || val;
        await prisma.tiDailyEntry.create({
          data: {
            data: dia,
            criadoPor: ent.criado_por || '',
            horaRegistro: ent.hora_registro || '',
            atrasado: Boolean(ent.atrasado),
            respostas: ent.respostas || val
          }
        });
        count++;
      }
      console.log(`  ✓ ${count} dias migrados para \`ti_daily_entries\`.`);
    } catch (e) {
      console.warn('  ⚠️ Erro ao popular ti_daily_entries:', e.message);
    }
  }

  // 3.5 Estoque
  const estoquePath = path.join(DATA_DIR, 'estoque.json');
  if (fs.existsSync(estoquePath)) {
    try {
      const itens = JSON.parse(fs.readFileSync(estoquePath, 'utf8'));
      if (Array.isArray(itens)) {
        await prisma.estoqueItem.deleteMany();
        let count = 0;
        for (const it of itens) {
          await prisma.estoqueItem.create({
            data: {
              codigo: it.codigo || String(it.id || ''),
              nome: it.nome || it.descricao || 'Item',
              categoria: it.categoria || '',
              quantidade: parseInt(it.quantidade, 10) || 0,
              minimo: parseInt(it.minimo, 10) || 0,
              unidade: it.unidade || 'un'
            }
          });
          count++;
        }
        console.log(`  ✓ ${count} itens migrados para \`estoque_itens\`.`);
      }
    } catch (e) {
      console.warn('  ⚠️ Erro ao popular estoque_itens:', e.message);
    }
  }

  console.log('\n====================================================');
  console.log(`🎉 MIGRAÇÃO CONCLUÍDA! Total JSONs: ${jsonMigrated}, Total CSVs: ${csvMigrated}`);
  console.log('====================================================\n');
}

migrateData()
  .catch((e) => {
    console.error('❌ Falha fatal na migração:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
