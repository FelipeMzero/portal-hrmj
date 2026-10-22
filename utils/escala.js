const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const ESCALAS_DIR = path.join(DATA_DIR, 'escalas');
const ESCALA_JSON_PATH = path.join(DATA_DIR, 'escala_ti.json');
const ESCALA_XLSX_PATH = path.join(DATA_DIR, 'ESCALA_ti.xlsx');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images');

const DIAS_SEMANA_SIGLAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const DIAS_SEMANA_NOMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

const FERIADOS_NACIONAIS = {
  '01-01': 'Confraternização Universal',
  '04-21': 'Tiradentes',
  '05-01': 'Dia do Trabalho',
  '09-07': 'Independência do Brasil',
  '10-12': 'Nossa Senhora Aparecida',
  '11-02': 'Finados',
  '11-15': 'Proclamação da República',
  '11-20': 'Dia da Consciência Negra',
  '12-25': 'Natal'
};

function readJSON(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    return null;
  }
}

function writeJSON(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function generateDays(year, month) {
  const pad = n => String(n).padStart(2, '0');
  const dStart = new Date(year, month - 1, 21);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const dEnd = new Date(nextYear, nextMonth - 1, 20);

  const days = [];
  let cur = new Date(dStart);

  while (cur <= dEnd) {
    const y = cur.getFullYear();
    const m = cur.getMonth() + 1;
    const d = cur.getDate();
    const dateStr = `${y}-${pad(m)}-${pad(d)}`;
    const monthDayStr = `${pad(m)}-${pad(d)}`;
    const dowIdx = cur.getDay();

    days.push({
      dateStr,
      day: d,
      month: m,
      year: y,
      displayDate: `${pad(d)}/${pad(m)}`,
      dow: DIAS_SEMANA_SIGLAS[dowIdx],
      dowNome: DIAS_SEMANA_NOMES[dowIdx],
      isSunday: dowIdx === 0,
      isSaturday: dowIdx === 6,
      isWeekend: dowIdx === 0 || dowIdx === 6,
      feriado: FERIADOS_NACIONAIS[monthDayStr] || null
    });
    cur.setDate(cur.getDate() + 1);
  }

  return days;
}

function generateDefaultColaboradores(year, month, initialShiftFelipe = 'F') {
  const days = generateDays(year, month);
  const felipeDias = {};
  const christianDias = {};
  const marcosDias = {};

  const felipeStartsD = initialShiftFelipe === 'D';

  days.forEach((d, idx) => {
    // 1. Felipe Monteiro Picanço - TI (12x36 Diurno 07:00 - 19:00)
    const felipeIsD = felipeStartsD ? (idx % 2 === 0) : (idx % 2 !== 0);
    felipeDias[d.dateStr] = felipeIsD ? 'D' : 'F';

    // 2. Christian Silva Narciso - TI (12x36 Diurno 07:00 - 19:00, complementar)
    christianDias[d.dateStr] = felipeIsD ? 'F' : 'D';

    // 3. Marcos Vinicius de Castro Printes - TI (6x1 Noturno 19:00 - 01:00)
    if (d.feriado) {
      marcosDias[d.dateStr] = 'FRD';
    } else if (d.isSunday) {
      marcosDias[d.dateStr] = 'F';
    } else {
      marcosDias[d.dateStr] = 'N';
    }
  });

  return [
    {
      id: 'colab_felipe',
      nome: 'FELIPE MONTEIRO PICANÇO - TI',
      categoria: 'TÉCNICO DE TI',
      escalaTipo: '12x36_D',
      escalaNome: '12x36 Diurno',
      horario: '07:00 - 19:00',
      descanso: '12:00 - 13:00',
      dias: felipeDias
    },
    {
      id: 'colab_marcos',
      nome: 'MARCOS VINICIUS DE CASTRO PRINTES - TI',
      categoria: 'TÉCNICO DE TI',
      escalaTipo: '6x1_N',
      escalaNome: '6x1 Noturno',
      horario: '19:00 - 1:00',
      descanso: '22:00 - 22:15',
      dias: marcosDias
    },
    {
      id: 'colab_christian',
      nome: 'CHRISTIAN SILVA NARCISO - TI',
      categoria: 'TÉCNICO DE TI',
      escalaTipo: '12x36_D',
      escalaNome: '12x36 Diurno',
      horario: '07:00 - 19:00',
      descanso: '12:00 - 13:00',
      dias: christianDias
    }
  ];
}

function getPeriodoKey(year, month) {
  const pad = n => String(n).padStart(2, '0');
  return `${year}-${pad(month)}`;
}

function getEscalaData() {
  let store = readJSON(ESCALA_JSON_PATH);
  if (!store || !store.escalas) {
    store = { escalas: {} };

    const default2026_08 = {
      periodoKey: '2026-08',
      periodo: '21/08/2026 A 20/09/2026',
      ano: 2026,
      mesInicio: 8,
      setor: 'TECNOLOGIA DA INFORMAÇÃO',
      codigo: 'FO.HRMJ.DP.008',
      versao: '005',
      colaboradores: generateDefaultColaboradores(2026, 8, 'F'),
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: 'Sistema'
    };

    const default2026_09 = {
      periodoKey: '2026-09',
      periodo: '21/09/2026 A 20/10/2026',
      ano: 2026,
      mesInicio: 9,
      setor: 'TECNOLOGIA DA INFORMAÇÃO',
      codigo: 'FO.HRMJ.DP.008',
      versao: '005',
      colaboradores: generateDefaultColaboradores(2026, 9, 'D'),
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: 'Sistema'
    };

    store.escalas['2026-08'] = default2026_08;
    store.escalas['2026-09'] = default2026_09;
    writeJSON(ESCALA_JSON_PATH, store);
  }
  return store;
}

function saveEscalaData(data) {
  writeJSON(ESCALA_JSON_PATH, data);
}

function getEscalaForPeriod(year, month) {
  const store = getEscalaData();
  const key = getPeriodoKey(year, month);
  const pad = n => String(n).padStart(2, '0');
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;

  if (store.escalas[key]) {
    return store.escalas[key];
  }

  const newEscala = {
    periodoKey: key,
    periodo: `21/${pad(month)}/${year} A 20/${pad(nextMonth)}/${nextYear}`,
    ano: Number(year),
    mesInicio: Number(month),
    setor: 'TECNOLOGIA DA INFORMAÇÃO',
    codigo: 'FO.HRMJ.DP.008',
    versao: '005',
    colaboradores: generateDefaultColaboradores(Number(year), Number(month), 'F'),
    atualizadoEm: new Date().toISOString(),
    atualizadoPor: 'Sistema'
  };

  store.escalas[key] = newEscala;
  saveEscalaData(store);
  return newEscala;
}

async function createEscalaWorkbook(escalaData) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Portal Interno HRMJ';
  wb.created = new Date();

  const ws = wb.addWorksheet('FO.001', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: {
        left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15
      }
    }
  });

  ws.views = [{ showGridLines: true }];

  const days = generateDays(escalaData.ano, escalaData.mesInicio);
  const totalDays = days.length;
  const pad = n => String(n).padStart(2, '0');
  const nextMonth = escalaData.mesInicio === 12 ? 1 : escalaData.mesInicio + 1;
  const nextYear = escalaData.mesInicio === 12 ? escalaData.ano + 1 : escalaData.ano;
  const periodoStr = `PERIODO: 21/${pad(escalaData.mesInicio)}/${escalaData.ano} A 20/${pad(nextMonth)}/${nextYear}`;

  // Exact column sizing to match original FO.001
  ws.getColumn(1).width = 1.5;  // Col A margin
  ws.getColumn(2).width = 32;   // Col B: Nome Completo / Logo 1
  ws.getColumn(3).width = 16;   // Col C: Categoria Profissional
  ws.getColumn(4).width = 13.5; // Col D: Horário
  ws.getColumn(5).width = 13.5; // Col E: Descanso

  for (let i = 0; i < totalDays; i++) {
    ws.getColumn(6 + i).width = 3.6; // Days cols F..
  }
  const lastColNum = 6 + totalDays; // Assinatura / Logo 2
  ws.getColumn(lastColNum).width = 14;

  const getLetter = c => ws.getColumn(c).letter;
  const lastColLetter = getLetter(lastColNum);
  const penultColLetter = getLetter(lastColNum - 1);

  const borderThin = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' }
  };

  // Row heights
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 18;
  ws.getRow(4).height = 28;
  ws.getRow(5).height = 18;
  ws.getRow(6).height = 10;
  ws.getRow(7).height = 18;
  ws.getRow(8).height = 10;
  ws.getRow(9).height = 16;
  ws.getRow(10).height = 16;

  // 1. LEFT LOGO (Merged B2:B4)
  ws.mergeCells('B2:B4');
  const hrmjLogoPath = path.join(IMAGES_DIR, 'logo_escala_hrmj.png');
  if (fs.existsSync(hrmjLogoPath)) {
    const imgId1 = wb.addImage({
      filename: hrmjLogoPath,
      extension: 'png'
    });
    ws.addImage(imgId1, {
      tl: { col: 1.15, row: 1.2 },
      br: { col: 1.85, row: 3.8 },
      editAs: 'oneCell'
    });
  }

  // 2. RIGHT LOGO (Merged lastCol2:lastCol4)
  ws.mergeCells(`${lastColLetter}2:${lastColLetter}4`);
  const rightLogoPath = path.join(IMAGES_DIR, 'logo_escala_estado.png');
  if (fs.existsSync(rightLogoPath)) {
    const imgId2 = wb.addImage({
      filename: rightLogoPath,
      extension: 'png'
    });
    ws.addImage(imgId2, {
      tl: { col: lastColNum - 0.85, row: 1.2 },
      br: { col: lastColNum - 0.15, row: 3.8 },
      editAs: 'oneCell'
    });
  }

  // 3. CENTER HEADER
  // Row 2: FORMULÁRIO - DEPARTAMENTO DE PESSOAL
  ws.mergeCells(`C2:${penultColLetter}2`);
  const r2 = ws.getCell('C2');
  r2.value = 'FORMULÁRIO - DEPARTAMENTO DE PESSOAL';
  r2.font = { name: 'Arial', size: 10.5, bold: true };
  r2.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 3: ESCALA DE TRABALHO
  ws.mergeCells(`C3:${penultColLetter}3`);
  const r3 = ws.getCell('C3');
  r3.value = 'ESCALA DE TRABALHO';
  r3.font = { name: 'Arial', size: 11, bold: true };
  r3.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 4: Código, Versão, Página
  ws.mergeCells('C4:F4');
  const r4a = ws.getCell('C4');
  r4a.value = `Código:\r\n${escalaData.codigo || 'FO.HRMJ.DP.008'}`;
  r4a.font = { name: 'Arial', size: 8, bold: true };
  r4a.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

  const midCol1 = Math.floor((lastColNum - 6) / 2) + 6;
  ws.mergeCells(`G4:${getLetter(midCol1)}4`);
  const r4b = ws.getCell('G4');
  r4b.value = `Versão: ${escalaData.versao || '005'}`;
  r4b.font = { name: 'Arial', size: 8, bold: true };
  r4b.alignment = { vertical: 'middle', horizontal: 'center' };

  ws.mergeCells(`${getLetter(midCol1 + 1)}4:${penultColLetter}4`);
  const r4c = ws.getCell(`${getLetter(midCol1 + 1)}4`);
  r4c.value = 'Página: 1 de 1';
  r4c.font = { name: 'Arial', size: 8, bold: true };
  r4c.alignment = { vertical: 'middle', horizontal: 'right' };

  // Apply borders to Header box B2..lastColLetter4
  for (let r = 2; r <= 4; r++) {
    for (let c = 2; c <= lastColNum; c++) {
      ws.getCell(r, c).border = borderThin;
    }
  }

  // Row 5: PERIODO (Merged B5..lastColLetter5)
  ws.mergeCells(`B5:${lastColLetter}5`);
  const r5 = ws.getCell('B5');
  r5.value = periodoStr;
  r5.font = { name: 'Arial', size: 9, bold: true };
  r5.alignment = { vertical: 'middle', horizontal: 'center' };
  r5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
  r5.border = borderThin;

  // Row 7: SETOR
  ws.mergeCells('B7:F7');
  const r7 = ws.getCell('B7');
  r7.value = `SETOR: ${escalaData.setor || 'TECNOLOGIA DA INFORMAÇÃO'}`;
  r7.font = { name: 'Arial', size: 9, bold: true };
  r7.alignment = { vertical: 'middle', horizontal: 'left' };

  // Table Headers: Rows 9 & 10
  ws.mergeCells('B9:B10');
  const hNome = ws.getCell('B9');
  hNome.value = 'NOME COMPLETO';
  hNome.font = { name: 'Arial', size: 8, bold: true };
  hNome.alignment = { vertical: 'middle', horizontal: 'center' };

  ws.mergeCells('C9:C10');
  const hCat = ws.getCell('C9');
  hCat.value = 'Categoria Profissional';
  hCat.font = { name: 'Arial', size: 8, bold: true };
  hCat.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

  ws.mergeCells('D9:D10');
  const hHor = ws.getCell('D9');
  hHor.value = 'HORÁRIO';
  hHor.font = { name: 'Arial', size: 8, bold: true };
  hHor.alignment = { vertical: 'middle', horizontal: 'center' };

  ws.mergeCells('E9:E10');
  const hDesc = ws.getCell('E9');
  hDesc.value = 'DESCANSO';
  hDesc.font = { name: 'Arial', size: 8, bold: true };
  hDesc.alignment = { vertical: 'middle', horizontal: 'center' };

  // Days headers
  for (let i = 0; i < totalDays; i++) {
    const colIdx = 6 + i;
    const dayInfo = days[i];

    const cDay = ws.getCell(9, colIdx);
    cDay.value = dayInfo.day;
    cDay.font = { name: 'Arial', size: 8, bold: true };
    cDay.alignment = { vertical: 'middle', horizontal: 'center' };

    const cDow = ws.getCell(10, colIdx);
    cDow.value = dayInfo.dow;
    cDow.font = { name: 'Arial', size: 7, bold: true, color: dayInfo.isSunday ? { argb: 'FFC00000' } : undefined };
    cDow.alignment = { vertical: 'middle', horizontal: 'center' };

    if (dayInfo.isSunday) {
      cDay.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE9D9' } };
      cDow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE9D9' } };
    }
  }

  // Assinatura col
  ws.mergeCells(`${lastColLetter}9:${lastColLetter}10`);
  const hAss = ws.getCell(`${lastColLetter}9`);
  hAss.value = 'ASSINATURA';
  hAss.font = { name: 'Arial', size: 8, bold: true };
  hAss.alignment = { vertical: 'middle', horizontal: 'center' };

  for (let r = 9; r <= 10; r++) {
    for (let c = 2; c <= lastColNum; c++) {
      ws.getCell(r, c).border = borderThin;
    }
  }

  // Data rows for Collaborators
  let currentRow = 11;
  const colabs = escalaData.colaboradores || [];

  colabs.forEach((colab) => {
    const row = ws.getRow(currentRow);
    row.height = 20;

    const cNome = ws.getCell(currentRow, 2);
    cNome.value = colab.nome;
    cNome.font = { name: 'Arial', size: 8, bold: true };
    cNome.alignment = { vertical: 'middle', horizontal: 'left' };
    cNome.border = borderThin;

    const cCat = ws.getCell(currentRow, 3);
    cCat.value = colab.categoria || '';
    cCat.font = { name: 'Arial', size: 7.5 };
    cCat.alignment = { vertical: 'middle', horizontal: 'center' };
    cCat.border = borderThin;

    const cHor = ws.getCell(currentRow, 4);
    cHor.value = colab.horario || '';
    cHor.font = { name: 'Arial', size: 7.5 };
    cHor.alignment = { vertical: 'middle', horizontal: 'center' };
    cHor.border = borderThin;

    const cDesc = ws.getCell(currentRow, 5);
    cDesc.value = colab.descanso || '';
    cDesc.font = { name: 'Arial', size: 7.5 };
    cDesc.alignment = { vertical: 'middle', horizontal: 'center' };
    cDesc.border = borderThin;

    for (let i = 0; i < totalDays; i++) {
      const colIdx = 6 + i;
      const dayInfo = days[i];
      const val = (colab.dias && colab.dias[dayInfo.dateStr]) ? colab.dias[dayInfo.dateStr] : '';

      const cell = ws.getCell(currentRow, colIdx);
      cell.value = val;
      cell.font = { name: 'Arial', size: 8, bold: val === 'D' || val === 'N' || val === 'FRD' };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = borderThin;

      if (val === 'D') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
      } else if (val === 'N') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
      } else if (val === 'FRD') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
      } else if (val === 'FE' || val === 'AM') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE4D6' } };
      }
    }

    const cAss = ws.getCell(currentRow, lastColNum);
    cAss.value = '';
    cAss.border = borderThin;

    currentRow++;
  });

  // Legenda row
  const legendaRow = currentRow;
  ws.mergeCells(`B${legendaRow}:${lastColLetter}${legendaRow}`);
  const rLeg = ws.getCell(`B${legendaRow}`);
  rLeg.value = {
    richText: [
      { font: { name: 'Arial', size: 7.5, bold: true }, text: 'LEGENDA: ' },
      { font: { name: 'Arial', size: 7.5 }, text: 'D - Diurno / N - Noturno / F - Folga / ADM - Admissão / AFT - Afastamento INSS / AM - Atestado Médico / LM - Licença Maternidade. / DEM - Demissão / FE - Férias / FRD - Feriado' }
    ]
  };
  rLeg.alignment = { vertical: 'middle', horizontal: 'left' };
  rLeg.border = borderThin;
  ws.getRow(legendaRow).height = 18;

  // Signatures rows (Rows 19 & 20)
  const sigRow = 20;
  ws.getRow(sigRow).height = 24;

  // 1. Departamento Pessoal (Cols D..G)
  ws.mergeCells(`D${sigRow}:G${sigRow}`);
  const s1 = ws.getCell(`D${sigRow}`);
  s1.value = 'Departamento Pessoal';
  s1.font = { name: 'Arial', size: 8, bold: true };
  s1.alignment = { vertical: 'top', horizontal: 'center' };
  s1.border = { top: { style: 'thin' } };

  // 2. Coordenador / Supervisor (Cols J..P)
  ws.mergeCells(`J${sigRow}:P${sigRow}`);
  const s2 = ws.getCell(`J${sigRow}`);
  s2.value = 'Coordenador (a) / Supervisor (a)';
  s2.font = { name: 'Arial', size: 8, bold: true };
  s2.alignment = { vertical: 'top', horizontal: 'center' };
  s2.border = { top: { style: 'thin' } };

  // 3. Diretor de Área (Cols X..AJ)
  ws.mergeCells(`X${sigRow}:${penultColLetter}${sigRow}`);
  const s3 = ws.getCell(`X${sigRow}`);
  s3.value = 'Diretor(a) de Área / Responsável da Área';
  s3.font = { name: 'Arial', size: 8, bold: true };
  s3.alignment = { vertical: 'top', horizontal: 'center' };
  s3.border = { top: { style: 'thin' } };

  return wb;
}

async function saveEscalaExcelCopy(escalaData) {
  if (!fs.existsSync(ESCALAS_DIR)) fs.mkdirSync(ESCALAS_DIR, { recursive: true });

  const wb = await createEscalaWorkbook(escalaData);
  const pad = n => String(n).padStart(2, '0');
  const filename = `ESCALA_TI_${escalaData.ano}_${pad(escalaData.mesInicio)}.xlsx`;
  const archivePath = path.join(ESCALAS_DIR, filename);

  await wb.xlsx.writeFile(archivePath);
  await wb.xlsx.writeFile(ESCALA_XLSX_PATH);

  return { archivePath, mainPath: ESCALA_XLSX_PATH, filename };
}

module.exports = {
  getEscalaData,
  saveEscalaData,
  getEscalaForPeriod,
  generateDays,
  generateDefaultColaboradores,
  createEscalaWorkbook,
  saveEscalaExcelCopy,
  getPeriodoKey
};
