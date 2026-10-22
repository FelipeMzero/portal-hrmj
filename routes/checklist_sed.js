// MISSING LINE 1
// MISSING LINE 2
// MISSING LINE 3
// MISSING LINE 4
// MISSING LINE 5
// MISSING LINE 6
// MISSING LINE 7
// MISSING LINE 8
// MISSING LINE 9
// MISSING LINE 10
// MISSING LINE 11
// MISSING LINE 12
// MISSING LINE 13
// MISSING LINE 14
const AD_REQUIRED_GROUP = 'CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org';

const DATA_DIR = path.join(__dirname, '..', 'data');

const DEFAULT_ADMIN_USERS = [
  'admin', 'ti', 'suporte', 'felipe.picanco', 'gerencia.adm',
  'glenda.printes', 'pedro.santos', 'marcus.ferreira', 'marcus.vinicius',
  'douglas.silva', 'taylon.tavares', 'kesley.lima', 'mayara.melo',
  'katiuscya.braga', 'iandra.joice', 'aida.picanco'
];

const HOSPITAL_SETORES = [
  'Ambulatório',
  'Centro Cirúrgico (CC)',
  'Pronto Atendimento (PA)',
  'SADT / Exames',
  'Unidade de Internação (UI)',
  'UTI Adulto'
];

// Helper Functions
function readJSON(filePath, defaultValue = null) {
  try {
    if (!fs.existsSync(filePath)) return defaultValue;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error('Error reading ' + filePath + ':', err.message);
    return defaultValue;
  }
}

function writeJSON(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
'Almoxarifado / CAF'
];

// Helper Functions
function readJSON(filePath, defaultValue = null) {
try {
if (!fs.existsSync(filePath)) return defaultValue;
return JSON.parse(fs.readFileSync(filePath, 'utf8'));
} catch (err) {
console.error('Error reading ' + filePath + ':', err.message);
// MISSING LINE 61
// MISSING LINE 62
// MISSING LINE 63
// MISSING LINE 64
// MISSING LINE 65
// MISSING LINE 66
// MISSING LINE 67
// MISSING LINE 68
// MISSING LINE 69
// MISSING LINE 70
// MISSING LINE 71
// MISSING LINE 72
// MISSING LINE 73
// MISSING LINE 74
// MISSING LINE 75
// MISSING LINE 76
// MISSING LINE 77
// MISSING LINE 78
// MISSING LINE 79
const prodDuplasPath = path.join(DATA_DIR, 'checklist_duplas.json');
const prodDuplas = readJSON(prodDuplasPath, { duplas: [] });
writeJSON(CHECKLIST_DUPLAS_PATH, prodDuplas);
}
}

// Trava de concorrência em memória para evitar cliques duplos / submissões simultâneas
const activeSubmissions = new Set();

// Middleware para isolamento de sessão e variáveis para views
router.use((req, res, next) => {
res.locals.baseUrl = basePath;
res.locals.isHomologacao = isHomologacao;

if (!isHomologacao) {
if (!req.session.prod_checklist) req.session.prod_checklist = {};
const prodData = req.session.prod_checklist;
const keys = ['checklist_user', 'checklist_name', 'checklist_dupla', 'checklist_dupla_username', 'checklist_dupla_config', 'checklist_admin_acting', 'checklist_memberOf', 'checklist_dn'];
keys.forEach(k => {
if (req.session[k] !== undefined && prodData[k] === undefined) {
prodData[k] = req.session[k];
}
Object.defineProperty(req.session, k, {
configurable: true,
get: () => prodData[k],
set: (v) => { prodData[k] = v; }
});
});
} else {
if (!req.session.homolog_checklist) req.session.homolog_checklist = {};
const homologData = req.session.homolog_checklist;
const keys = ['checklist_user', 'checklist_name', 'checklist_dupla', 'checklist_dupla_username', 'checklist_dupla_config', 'checklist_admin_acting', 'checklist_memberOf', 'checklist_dn'];
keys.forEach(k => {
Object.defineProperty(req.session, k, {
configurable: true,
get: () => homologData[k],
set: (v) => { homologData[k] = v; }
});
});
}
next();
});

function getChecklistMetas() {
const spOffset = -3 * 60;
const utc = updatedDate.getTime() + (updatedDate.getTimezoneOffset() * 60000);
const spTime = new Date(utc + (spOffset * 60000));
const pad = n => String(n).padStart(2, '0');
const dataStr = `${spTime.getFullYear()}-${pad(spTime.getMonth()+1)}-${pad(spTime.getDate())}`;
const dataFormatada = `${pad(spTime.getDate())}/${pad(spTime.getMonth()+1)}/${spTime.getFullYear()}`;
const horaStr = `${pad(spTime.getHours())}:${pad(spTime.getMinutes())}`;

let horaIni = horaStr;
if (s.iniciadoEm) {
const iniDate = new Date(s.iniciadoEm);
const iniUtc = iniDate.getTime() + (iniDate.getTimezoneOffset() * 60000);
const iniSp = new Date(iniUtc + (spOffset * 60000));
horaIni = `${pad(iniSp.getHours())}:${pad(iniSp.getMinutes())}`;
}

drafts.push({
id: 'sess_' + pairKey,
pairKey,
isDraft: true,
status: 'em_andamento',
data: dataStr,
data_formatada: dataFormatada,
hora: horaStr,
    // Se não tem setor e não está em andamento, não é uma auditoria em curso
    if (!hasSector && !isEmAndamento) return;

    // Se este auditId já está finalizado em completed, não duplica
    if (s.auditId && totalResp === 0) {
      const existsInCompleted = completed.some(a => a.id === s.auditId);
      if (existsInCompleted) return;
    }

    const activeSlot = respA >= respB ? 'auditorA' : 'auditorB';
    const auditorObj = s[activeSlot] || s.auditorA;
    const draftRespostas = auditorObj?.respostas || {};
    const draftPaciente = auditorObj?.paciente || {};

    const answeredList = Object.values(draftRespostas).filter(r => r && r.valor && r.valor !== 'Não se Aplica');
    const totalC = answeredList.filter(r => r.valor === 'Conforme').length;
    const totalNC = answeredList.filter(r => r.valor === 'Não Conforme').length;
    const totalNA = 124 - (totalC + totalNC);
    const totalAval = totalC + totalNC;
    const taxaGeral = totalAval > 0 ? Number(((totalC / totalAval) * 100).toFixed(1)) : null;

    const updatedDate = s.updated_at ? new Date(s.updated_at) : (s.iniciadoEm ? new Date(s.iniciadoEm) : new Date());
    const spOffset = -3 * 60;
    const utc = updatedDate.getTime() + (updatedDate.getTimezoneOffset() * 60000);
    const spTime = new Date(utc + (spOffset * 60000));
    const pad = n => String(n).padStart(2, '0');
combined.sort((a, b) => {
if (a.isDraft && !b.isDraft) return -1;
if (!a.isDraft && b.isDraft) return 1;
const dtA = (a.data || '') + ' ' + (a.hora || '');
const dtB = (b.data || '') + ' ' + (b.hora || '');
return dtB.localeCompare(dtA);
});

return combined;
}

function getChecklistSessions() {
const data = readJSON(CHECKLIST_SESSIONS_PATH, { sessions: {} });
return data && data.sessions ? data.sessions : {};
}

function saveChecklistSessions(sessions) {
return writeJSON(CHECKLIST_SESSIONS_PATH, { sessions, updated_at: new Date().toISOString() });
}

const CHECKLIST_IP_SESSIONS_PATH = path.join(DATA_DIR, 'checklist_ip_sessions.json');

function getChecklistIpSessions() {
return readJSON(CHECKLIST_IP_SESSIONS_PATH, {});
}

function saveChecklistIpSession(ip, sessionData) {
if (!ip) return;
const map = getChecklistIpSessions();
map[ip] = {
...map[ip],
...sessionData,
updatedAt: new Date().toISOString()
};
writeJSON(CHECKLIST_IP_SESSIONS_PATH, map);
}

function getClientIp(req) {
const forwarded = req.headers['x-forwarded-for'];
if (forwarded) {
const list = String(forwarded).split(',').map(s => s.trim());
if (list.length > 0 && list[0]) return list[0];
}
return req.headers['x-real-ip'] || req.ip || req.connection?.remoteAddress || '';
return req.headers['x-real-ip'] || req.ip || req.connection?.remoteAddress || '';
}

function cleanU(u) {
if (!u) return '';
let str = String(u).trim().toLowerCase();
if (str.includes('\\')) str = str.split('\\').pop();
};
}
return { username: clean, name: raw };
}

function getPairSessionKey(u1, u2) {
const c1 = resolveCanonicalAuditor(u1);
const c2 = resolveCanonicalAuditor(u2);
const k1 = (c1.username || normalizeKey(c1.name) || '').replace(/\s+/g, '.');
...map[ip],
...sessionData,
updatedAt: new Date().toISOString()
};
writeJSON(CHECKLIST_IP_SESSIONS_PATH, map);
}

function getClientIp(req) {
const forwarded = req.headers['x-forwarded-for'];
if (forwarded) {
const list = String(forwarded).split(',').map(s => s.trim());
if (list.length > 0 && list[0]) return list[0];
}
if (!found) {
const norm = normalizeKey(raw);
found = cached.find(u => {
const uNorm = normalizeKey(u.name || u.displayName || u.fullName || '');
// MISSING LINE 251
// MISSING LINE 252
// MISSING LINE 253
// MISSING LINE 254
// MISSING LINE 255
// MISSING LINE 256
// MISSING LINE 257
// MISSING LINE 258
// MISSING LINE 259
// MISSING LINE 260
// MISSING LINE 261
// MISSING LINE 262
// MISSING LINE 263
// MISSING LINE 264
// MISSING LINE 265
// MISSING LINE 266
// MISSING LINE 267
// MISSING LINE 268
// MISSING LINE 269
function getPairSessionKey(u1, u2) {
const c1 = resolveCanonicalAuditor(u1);
const c2 = resolveCanonicalAuditor(u2);
const k1 = (c1.username || normalizeKey(c1.name) || '').replace(/\s+/g, '.');
...map[ip],
...sessionData,
updatedAt: new Date().toISOString()
};
writeJSON(CHECKLIST_IP_SESSIONS_PATH, map);
}

// MISSING LINE 281
// MISSING LINE 282
// MISSING LINE 283
// MISSING LINE 284
// MISSING LINE 285
// MISSING LINE 286
// MISSING LINE 287
// MISSING LINE 288
// MISSING LINE 289
// MISSING LINE 290
// MISSING LINE 291
// MISSING LINE 292
// MISSING LINE 293
// MISSING LINE 294
// MISSING LINE 295
// MISSING LINE 296
// MISSING LINE 297
// MISSING LINE 298
// MISSING LINE 299
// MISSING LINE 300
// MISSING LINE 301
// MISSING LINE 302
// MISSING LINE 303
// MISSING LINE 304
// MISSING LINE 305
// MISSING LINE 306
// MISSING LINE 307
// MISSING LINE 308
// MISSING LINE 309
// MISSING LINE 310
// MISSING LINE 311
// MISSING LINE 312
// MISSING LINE 313
// MISSING LINE 314
// MISSING LINE 315
// MISSING LINE 316
// MISSING LINE 317
// MISSING LINE 318
// MISSING LINE 319
    }
  }

  const cached = (adSearch.loadCachedUsers() || []).filter(u => u && u.username && cleanU(u.username));
  const uClean = cleanU(rawUsername);

  // 1. Busca exata por username no cache do AD
}
}

// 2. Busca por nome no cache do AD (fullName, name, displayName)
const normName = normalizeKey(rawName || rawUsername);
if (normName) {
// 2.1 Nome completo exato
let found = cached.find(u => u.fullName && normalizeKey(u.fullName) === normName);
if (!found) {
  } else {
    const rawStr = String(identifier).trim();
    const matchParen = rawStr.match(/^(.*?)\s*\(([^)]+)\)$/);
    if (matchParen) {
      rawName = matchParen[1].trim();
      rawUsername = matchParen[2].trim();
    } else if (rawStr.includes('.') && !rawStr.includes(' ')) {
      rawUsername = rawStr;
    } else {
      rawName = rawStr;
    }
  }
  if (!rawName && fallbackName) rawName = String(fallbackName).trim();

  // Se rawUsername tiver formato de texto com parênteses
  if (rawUsername) {
    const matchP = rawUsername.match(/^(.*?)\s*\(([^)]+)\)$/);
    if (matchP) {
      if (!rawName) rawName = matchP[1].trim();
      rawUsername = matchP[2].trim();
    }
  }

  const cached = (adSearch.loadCachedUsers() || []).filter(u => u && u.username && cleanU(u.username));
  const uClean = cleanU(rawUsername);

  // 1. Busca exata por username no cache do AD
  if (uClean && !uClean.includes(' ')) {
    const foundByU = cached.find(u => u.username && cleanU(u.username) === uClean);
    if (foundByU) {
      return {
        username: cleanU(foundByU.username),
        name: rawName || foundByU.fullName || foundByU.name || foundByU.displayName || foundByU.username
      };
    }
  }

  // 2. Busca por nome no cache do AD (fullName, name, displayName)
  const normName = normalizeKey(rawName || rawUsername);
  if (normName) {
    // 2.1 Nome completo exato
    let found = cached.find(u => u.fullName && normalizeKey(u.fullName) === normName);
    if (!found) {
      found = cached.find(u => u.name && normalizeKey(u.name) === normName);
    }
    if (!found) {
      found = cached.find(u => u.displayName && normalizeKey(u.displayName) === normName);
    }
    // 2.2 Coincidência inteligente por palavras (evita falsos positivos de substring simples)
    if (!found) {
      found = cached.find(u => {
        if (!u.username) return false;
        return nameMatches(u.fullName, normName) || nameMatches(u.name, normName);
      });
    }
    // 2.3 Busca aproximada via adSearch caso haja pequenas diferenças
    if (!found) {
      const searchResults = adSearch.searchUsers(rawName || rawUsername, 5).filter(u => u && u.username);
      if (searchResults.length > 0) {
        found = searchResults[0];
      }
    }

    if (found && found.username) {
      return {
        username: cleanU(found.username),
        name: rawName || found.fullName || found.name || found.displayName
      };
    }
  }
// MISSING LINE 406
// MISSING LINE 407
// MISSING LINE 408
// MISSING LINE 409
// MISSING LINE 410
// MISSING LINE 411
// MISSING LINE 412
// MISSING LINE 413
// MISSING LINE 414
// MISSING LINE 415
// MISSING LINE 416
// MISSING LINE 417
// MISSING LINE 418
// MISSING LINE 419
// MISSING LINE 420
// MISSING LINE 421
// MISSING LINE 422
// MISSING LINE 423
// MISSING LINE 424
// MISSING LINE 425
// MISSING LINE 426
// MISSING LINE 427
// MISSING LINE 428
// MISSING LINE 429
// MISSING LINE 430
// MISSING LINE 431
// MISSING LINE 432
// MISSING LINE 433
// MISSING LINE 434
// MISSING LINE 435
// MISSING LINE 436
// MISSING LINE 437
// MISSING LINE 438
// MISSING LINE 439
// MISSING LINE 440
// MISSING LINE 441
// MISSING LINE 442
// MISSING LINE 443
// MISSING LINE 444
// MISSING LINE 445
// MISSING LINE 446
// MISSING LINE 447
// MISSING LINE 448
// MISSING LINE 449
// MISSING LINE 450
// MISSING LINE 451
// MISSING LINE 452
// MISSING LINE 453
// MISSING LINE 454
// MISSING LINE 455
// MISSING LINE 456
// MISSING LINE 457
// MISSING LINE 458
// MISSING LINE 459
// MISSING LINE 460
// MISSING LINE 461
// MISSING LINE 462
// MISSING LINE 463
// MISSING LINE 464
// MISSING LINE 465
// MISSING LINE 466
// MISSING LINE 467
// MISSING LINE 468
// MISSING LINE 469
// MISSING LINE 470
// MISSING LINE 471
// MISSING LINE 472
// MISSING LINE 473
// MISSING LINE 474
// MISSING LINE 475
// MISSING LINE 476
// MISSING LINE 477
// MISSING LINE 478
// MISSING LINE 479
// MISSING LINE 480
// MISSING LINE 481
// MISSING LINE 482
// MISSING LINE 483
// MISSING LINE 484
// MISSING LINE 485
// MISSING LINE 486
// MISSING LINE 487
// MISSING LINE 488
// MISSING LINE 489
// MISSING LINE 490
// MISSING LINE 491
// MISSING LINE 492
// MISSING LINE 493
// MISSING LINE 494
// MISSING LINE 495
// MISSING LINE 496
// MISSING LINE 497
// MISSING LINE 498
// MISSING LINE 499
// MISSING LINE 500
// MISSING LINE 501
// MISSING LINE 502
// MISSING LINE 503
// MISSING LINE 504
// MISSING LINE 505
// MISSING LINE 506
// MISSING LINE 507
// MISSING LINE 508
// MISSING LINE 509
// MISSING LINE 510
// MISSING LINE 511
// MISSING LINE 512
// MISSING LINE 513
// MISSING LINE 514
// MISSING LINE 515
// MISSING LINE 516
// MISSING LINE 517
// MISSING LINE 518
// MISSING LINE 519
// MISSING LINE 520
// MISSING LINE 521
// MISSING LINE 522
// MISSING LINE 523
// MISSING LINE 524
// MISSING LINE 525
// MISSING LINE 526
// MISSING LINE 527
// MISSING LINE 528
// MISSING LINE 529
// MISSING LINE 530
// MISSING LINE 531
// MISSING LINE 532
// MISSING LINE 533
// MISSING LINE 534
// MISSING LINE 535
// MISSING LINE 536
// MISSING LINE 537
// MISSING LINE 538
// MISSING LINE 539
// MISSING LINE 540
// MISSING LINE 541
// MISSING LINE 542
// MISSING LINE 543
// MISSING LINE 544
// MISSING LINE 545
// MISSING LINE 546
// MISSING LINE 547
// MISSING LINE 548
// MISSING LINE 549
// MISSING LINE 550
// MISSING LINE 551
// MISSING LINE 552
// MISSING LINE 553
// MISSING LINE 554
// MISSING LINE 555
// MISSING LINE 556
// MISSING LINE 557
// MISSING LINE 558
// MISSING LINE 559
// MISSING LINE 560
// MISSING LINE 561
// MISSING LINE 562
// MISSING LINE 563
// MISSING LINE 564
// MISSING LINE 565
// MISSING LINE 566
// MISSING LINE 567
// MISSING LINE 568
// MISSING LINE 569
// MISSING LINE 570
// MISSING LINE 571
// MISSING LINE 572
// MISSING LINE 573
// MISSING LINE 574
// MISSING LINE 575
// MISSING LINE 576
// MISSING LINE 577
// MISSING LINE 578
// MISSING LINE 579
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Confirmando início...';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/session/ready`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setor: select.value })
    });
    const data = await res.json();
    if (data.success) {
      AudioEngine.playTone(587.33, 'sine', 0.15, 0.15);
      syncPairSession();
    }
  } catch (err) {
    alert('Erro ao confirmar início: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-play"></i> Iniciar Auditoria em Dupla';
    }
  }
}

// Switch Tab
function switchMetaTab(metaId, btn) {
  document.querySelectorAll('.chk-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const targetSec = document.getElementById('sec-' + metaId);
  if (targetSec) {
    const headerOffset = 130;
    const elementPosition = targetSec.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: offsetPosition,
      behavior: 'smooth'
    });
  }
}

// Select Question Option
function setQuestionChoice(qId, val, btn, playToneAudio = true, triggerAutoSave = true) {
  const card = document.getElementById('card-' + qId);
  if (!card) return;

  const btnGroup = card.querySelector('.chk-choice-group');
  btnGroup.querySelectorAll('.chk-choice-btn').forEach(b => {
    b.classList.remove('selected-conforme', 'selected-nao-conforme', 'selected-nao-aplica');
  });
// MISSING LINE 631
// MISSING LINE 632
// MISSING LINE 633
// MISSING LINE 634
// MISSING LINE 635
// MISSING LINE 636
// MISSING LINE 637
// MISSING LINE 638
// MISSING LINE 639
// MISSING LINE 640
// MISSING LINE 641
// MISSING LINE 642
// MISSING LINE 643
// MISSING LINE 644
// MISSING LINE 645
// MISSING LINE 646
// MISSING LINE 647
// MISSING LINE 648
// MISSING LINE 649
// MISSING LINE 650
// MISSING LINE 651
// MISSING LINE 652
// MISSING LINE 653
// MISSING LINE 654
// MISSING LINE 655
// MISSING LINE 656
// MISSING LINE 657
// MISSING LINE 658
// MISSING LINE 659
// MISSING LINE 660
// MISSING LINE 661
// MISSING LINE 662
// MISSING LINE 663
// MISSING LINE 664
// MISSING LINE 665
// MISSING LINE 666
// MISSING LINE 667
// MISSING LINE 668
// MISSING LINE 669
// MISSING LINE 670
// MISSING LINE 671
// MISSING LINE 672
// MISSING LINE 673
// MISSING LINE 674
// MISSING LINE 675
// MISSING LINE 676
// MISSING LINE 677
// MISSING LINE 678
// MISSING LINE 679
// MISSING LINE 680
// MISSING LINE 681
// MISSING LINE 682
// MISSING LINE 683
// MISSING LINE 684
// MISSING LINE 685
// MISSING LINE 686
// MISSING LINE 687
// MISSING LINE 688
// MISSING LINE 689
// MISSING LINE 690
// MISSING LINE 691
// MISSING LINE 692
// MISSING LINE 693
// MISSING LINE 694
// MISSING LINE 695
// MISSING LINE 696
// MISSING LINE 697
// MISSING LINE 698
// MISSING LINE 699
// MISSING LINE 700
// MISSING LINE 701
// MISSING LINE 702
// MISSING LINE 703
// MISSING LINE 704
// MISSING LINE 705
// MISSING LINE 706
// MISSING LINE 707
// MISSING LINE 708
// MISSING LINE 709
// MISSING LINE 710
// MISSING LINE 711
// MISSING LINE 712
// MISSING LINE 713
// MISSING LINE 714
// MISSING LINE 715
// MISSING LINE 716
// MISSING LINE 717
// MISSING LINE 718
// MISSING LINE 719
// MISSING LINE 720
// MISSING LINE 721
// MISSING LINE 722
// MISSING LINE 723
// MISSING LINE 724
// MISSING LINE 725
// MISSING LINE 726
// MISSING LINE 727
// MISSING LINE 728
// MISSING LINE 729
// MISSING LINE 730
// MISSING LINE 731
// MISSING LINE 732
// MISSING LINE 733
// MISSING LINE 734
// MISSING LINE 735
// MISSING LINE 736
// MISSING LINE 737
// MISSING LINE 738
// MISSING LINE 739
// MISSING LINE 740
// MISSING LINE 741
// MISSING LINE 742
// MISSING LINE 743
// MISSING LINE 744
function requireChecklistAdmin(req, res, next) {
  if (isChecklistAdmin(req)) return next();
  req.session.returnTo = req.originalUrl || `${basePath}/admin`;
  req.session.error = 'Acesso restrito à equipe do NQSP (Qualidade) e TI.';
  return res.redirect(`${basePath}/login?admin=1`);
}

function isAuditOfDupla(a, u1, u2, duplaConfig = null) {
  if (!a) return false;

  let cfg = duplaConfig;
  if (!cfg) {
    cfg = findDuplaConfigForPair(u1, u2) || (findDuplaConfigForUser(u1)?.dupla) || (findDuplaConfigForUser(u2)?.dupla);
  }

  if (cfg) {
    if (a.dupla_id && a.dupla_id === cfg.id) return true;
    if (a.dupla_nome && a.dupla_nome === cfg.nome) return true;

    const m1U = cleanU(cfg.membro1?.username);
    const m2U = cleanU(cfg.membro2?.username);
    const m1N = normalizeKey(cfg.membro1?.name);
    const m2N = normalizeKey(cfg.membro2?.name);

    const a1u = cleanU(a.auditor1_username);
    const a2u = cleanU(a.auditor2_username);
// MISSING LINE 771
// MISSING LINE 772
// MISSING LINE 773
// MISSING LINE 774
// MISSING LINE 775
// MISSING LINE 776
// MISSING LINE 777
// MISSING LINE 778
// MISSING LINE 779
// MISSING LINE 780
// MISSING LINE 781
// MISSING LINE 782
// MISSING LINE 783
// MISSING LINE 784
// MISSING LINE 785
// MISSING LINE 786
// MISSING LINE 787
// MISSING LINE 788
// MISSING LINE 789
// MISSING LINE 790
// MISSING LINE 791
// MISSING LINE 792
// MISSING LINE 793
// MISSING LINE 794
// MISSING LINE 795
// MISSING LINE 796
// MISSING LINE 797
// MISSING LINE 798
// MISSING LINE 799
// MISSING LINE 800
// MISSING LINE 801
// MISSING LINE 802
// MISSING LINE 803
// MISSING LINE 804
// MISSING LINE 805
// MISSING LINE 806
// MISSING LINE 807
// MISSING LINE 808
// MISSING LINE 809
// MISSING LINE 810
// MISSING LINE 811
// MISSING LINE 812
// MISSING LINE 813
// MISSING LINE 814
// MISSING LINE 815
// MISSING LINE 816
// MISSING LINE 817
// MISSING LINE 818
// MISSING LINE 819
  return false;
}

function getDuplaProgress(currentUser, currentDupla, auditorias, filterDate = null, duplaConfig = null) {
  if (!duplaConfig) {
// 1. Checklist Main Page (Form)
// ─────────────────────────────────────────────────────────────
router.get('/', (req, res) => {
const clientIp = getClientIp(req);

// Se a sessão estiver vazia, tenta auto-recuperar pelo IP do dispositivo auditor
if (!req.session.checklist_user && clientIp) {
const ipMap = getChecklistIpSessions();
const ipEntry = ipMap[clientIp];
if (ipEntry && ipEntry.username && ipEntry.dupla) {
req.session.checklist_user = cleanU(ipEntry.username);
    if (filterDate && filterDate !== 'todos' && filterDate !== 'ciclo') {
      return a.data === filterDate || (a.dataHora && a.dataHora.startsWith(filterDate));
    }
    return true;
  });

  const totalDupla = pairAudits.length; // max 8 por dupla

  // Helper para verificar se a auditoria foi realizada pelo usuário logado
  const isMyAudit = (a) => {
    const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username);
    const avalN = normalizeKey(a.auditor_avaliador_nome || a.auditor1_nome);
    if (uClean && avalU && (avalU === uClean || avalU.includes(uClean) || uClean.includes(avalU))) return true;
    if (nNorm && avalN && (avalN === nNorm || nameMatches(avalN, nNorm))) return true;
    if (duplaConfig) {
      const myCfgUser = cleanU(duplaConfig.membro1?.username) === uClean ? duplaConfig.membro1 : (cleanU(duplaConfig.membro2?.username) === uClean ? duplaConfig.membro2 : null);
      if (myCfgUser) {
        const myU = cleanU(myCfgUser.username);
        const myN = normalizeKey(myCfgUser.name);
        if (myU && avalU && myU === avalU) return true;
        if (myN && avalN && (myN === avalN || nameMatches(avalN, myN))) return true;
      }
    }
    return false;
  };

  const myAudits = pairAudits.filter(isMyAudit);
  const partnerAudits = pairAudits.filter(a => !isMyAudit(a));

  const myCount = myAudits.length; // max 4 por integrante
  const partnerCount = partnerAudits.length; // max 4 por integrante

  // Mapeamento dos setores auditados pelo usuário atual (max 2 por setor)
  const mySectorsMap = {};
  myAudits.forEach(a => {
    if (a.setor) {
      mySectorsMap[a.setor] = (mySectorsMap[a.setor] || 0) + 1;
    }
  });
  const mySectors = Object.entries(mySectorsMap).map(([setor, count]) => ({ setor, count }));

  // Setor atualmente aberto/em andamento pelo usuário (que tem 1 auditoria feita)
  const myCurrentOpenSector = mySectors.find(s => s.count === 1)?.setor || null;

  // Mapeamento dos setores auditados pelo parceiro da dupla (max 2 por setor)
  const partnerSectorsMap = {};
  partnerAudits.forEach(a => {
    if (a.setor) {
      partnerSectorsMap[a.setor] = (partnerSectorsMap[a.setor] || 0) + 1;
    }
  });
  const partnerSectors = Object.entries(partnerSectorsMap).map(([setor, count]) => ({ setor, count }));

  // Mapeamento consolidado dos setores da DUPLA (max 4 por setor)
  const pairSectorsMap = {};
  pairAudits.forEach(a => {
    if (a.setor) {
      pairSectorsMap[a.setor] = (pairSectorsMap[a.setor] || 0) + 1;
    }
  });
  const pairSectors = Object.entries(pairSectorsMap).map(([setor, count]) => ({ setor, count }));
  const pairDistinctSectors = Object.keys(pairSectorsMap); // max 2 setores distintos pela dupla

  const maxTotal = 2;
  const maxPerAuditor = 2;
  const maxPerSector = 2; // individual
  const maxPerPairSector = 4; // por setor pela dupla (2 de cada)
  const maxDistinctSectors = 4; // exatamente até 2 setores

  const myCompleted = myCount >= maxPerAuditor;
  const partnerCompleted = partnerCount >= maxPerAuditor;
  const isComplete = totalDupla >= maxTotal || (myCompleted && partnerCompleted);
  const canDoAudit = !myCompleted && totalDupla < maxTotal;

  // Análise de irregularidades / conformidade
  const irregularidades = [];
  if (totalDupla > maxTotal) {
    irregularidades.push(`Limite da dupla excedido: ${totalDupla}/${maxTotal} auditorias.`);
  }
  if (myCount > maxPerAuditor) {
    irregularidades.push(`Limite individual excedido para você: ${myCount}/${maxPerAuditor}.`);
  }
  if (partnerCount > maxPerAuditor) {
    irregularidades.push(`Limite individual excedido para parceiro(a): ${partnerCount}/${maxPerAuditor}.`);
  const durMin = window.checklistStartTime ? Math.max(1, Math.round((now - window.checklistStartTime) / 60000)) : 1;

  const horEl = document.getElementById('modal-stat-horario');
  if (horEl) {
    horEl.textContent = `${startStr} às ${nowStr} (${durMin} min)`;
  }

  isSubmittingChecklist = false;
  const btn = document.getElementById('btnConfirmSubmit');
  if (btn) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.pointerEvents = 'auto';
    btn.innerHTML = '<i class="fas fa-check-circle"></i> Sim, Finalizar e Registrar';
  }
  const cancelBtn = document.querySelector('.chk-modal-btn-cancel');
  if (cancelBtn) {
    cancelBtn.disabled = false;
    cancelBtn.style.pointerEvents = 'auto';
  }

  const modal = document.getElementById('submitModalBackdrop');
  if (modal) modal.classList.add('show');
}

function closeSubmitModal() {
  if (isSubmittingChecklist) return;
  const modal = document.getElementById('submitModalBackdrop');
  if (modal) modal.classList.remove('show');
}

// Controle de envio único e bloqueio de duplo clique
let isSubmittingChecklist = false;

// Final Submit (Sincronizado pela Dupla)
async function submitChecklist() {
  if (isSubmittingChecklist) {
    console.warn('Submissão já em andamento, ignorando clique duplo...');
    return;
  }
  isSubmittingChecklist = true;
// MISSING LINE 961
// MISSING LINE 962
// MISSING LINE 963
// MISSING LINE 964
// MISSING LINE 965
// MISSING LINE 966
// MISSING LINE 967
// MISSING LINE 968
// MISSING LINE 969
// ─────────────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const clientIp = getClientIp(req);

  // Se a sessão estiver vazia, tenta auto-recuperar pelo IP do dispositivo auditor
  if (!req.session.checklist_user && clientIp) {
    const ipMap = getChecklistIpSessions();
    const ipEntry = ipMap[clientIp];
    if (ipEntry && ipEntry.username && ipEntry.dupla) {
      req.session.checklist_user = cleanU(ipEntry.username);
      req.session.checklist_name = ipEntry.name || ipEntry.username;
      req.session.checklist_dupla = cleanU(ipEntry.dupla);
      req.session.isAuthenticated = true;
      console.log(`[Checklist Auto-Recovery] Re-conectado via IP ${clientIp}: ${req.session.checklist_user} & ${req.session.checklist_dupla}`);
    }
  }

  if (!req.session.checklist_user) {
    const error = req.session.error || null;
    req.session.error = null;
    return res.render('checklist/login', {
      error,
      adminMode: false,
      username: ''
    });
  }

  const currentUser = req.session.checklist_user;
  let currentDupla = req.session.checklist_dupla || 'Não informada';

  // Localiza configuração oficial da dupla vinculada pelo administrador
  let userDuplaConfig = findDuplaConfigForUser(currentUser);
  if (!userDuplaConfig && currentDupla && currentDupla !== 'Não informada') {
    const pairCfg = findDuplaConfigForPair(currentUser, currentDupla);
    if (pairCfg) {
      userDuplaConfig = {
        dupla: pairCfg,
        isMembro1: cleanU(pairCfg.membro1?.username) === cleanU(currentUser),
        myUser: cleanU(pairCfg.membro1?.username) === cleanU(currentUser) ? pairCfg.membro1 : pairCfg.membro2,
        partnerUser: cleanU(pairCfg.membro1?.username) === cleanU(currentUser) ? pairCfg.membro2 : pairCfg.membro1
      };
    }
  }

  // Validação: se o auditor não estiver cadastrado em uma dupla, avisa e barra o acesso à auditoria
  if (!userDuplaConfig && !req.session.checklist_admin_acting && !isChecklistAdmin(req)) {
    req.session.checklist_user = null;
    req.session.checklist_name = null;
    req.session.checklist_dupla = null;
    return res.render('checklist/login', {
      error: 'Você não está vinculado a uma dupla de auditoria e não poderá realizar a auditoria. Favor procurar o setor de Qualidade (NQSP) para inclusão na escala.',
      adminMode: false,
      username: currentUser,
      duplasConfig: isHomologacao ? getChecklistDuplasConfig() : undefined
    });
  }

  // Sincroniza imediatamente as variáveis de sessão com a dupla cadastrada
  if (userDuplaConfig) {
    if (userDuplaConfig.myUser?.name) {
      req.session.checklist_name = userDuplaConfig.myUser.name;
    }
    if (userDuplaConfig.partnerUser) {
      req.session.checklist_dupla = userDuplaConfig.partnerUser.name || userDuplaConfig.partnerUser.username;
      req.session.checklist_dupla_username = userDuplaConfig.partnerUser.username;
    }
    req.session.checklist_dupla_config = userDuplaConfig.dupla;
  }

  const currentName = req.session.checklist_name || userDuplaConfig?.myUser?.name || currentUser;
  currentDupla = req.session.checklist_dupla || userDuplaConfig?.partnerUser?.name || 'Não informada';
  const duplaConfig = userDuplaConfig ? (userDuplaConfig.dupla || userDuplaConfig) : findDuplaConfigForPair(currentUser, currentDupla);
  const duplaNome = duplaConfig ? duplaConfig.nome : null;

  const metas = getChecklistMetas();
  const auditorias = getChecklistAuditorias();
  const nowInfo = getLocalDateTime();
  const hoje = nowInfo.dateStr;
  const currentPairKey = getPairIdentifier(currentUser, currentDupla);

  // Registra presença do auditor na sessão da dupla
  registerAuditorLogin(currentUser, currentName, currentDupla, clientIp);

  const progress = getDuplaProgress(currentUser, currentDupla, auditorias, null, duplaConfig);

  // Setores disponíveis para a dupla: se houver vinculação pelo administrador, apenas os setores vinculados aparecem
  let availableSectors = HOSPITAL_SETORES;
  if (duplaConfig && Array.isArray(duplaConfig.setores) && duplaConfig.setores.length > 0) {
    availableSectors = duplaConfig.setores;
  }

  // Status for each sector today (8 auditorias da dupla: cada auditor faz até 2 por setor, máx 4 no setor pela dupla, 4 setores no total)
  const setoresStatus = availableSectors.map(setor => {
    let status = 'livre';
    let detalhe = null;
    let bloqueado = false;

    const myCountSector = (progress.mySectorsMap && progress.mySectorsMap[setor]) || 0;
    const partnerCountSector = (progress.partnerSectorsMap && progress.partnerSectorsMap[setor]) || 0;
    const pairCountSector = (progress.pairSectorsMap && progress.pairSectorsMap[setor]) || 0;
    const isNewSectorForPair = !progress.pairSectorsMap || !progress.pairSectorsMap[setor];

    if (progress.isComplete) {
      status = 'bloqueado_limite_dupla';
      detalhe = 'Todas as 8 auditorias da dupla foram concluídas com sucesso hoje!';
      bloqueado = true;
    } else if (progress.myCompleted) {
      status = 'concluido_todas_minhas';
      detalhe = 'Você já concluiu suas 4 auditorias de hoje (2 por setor). Aguardando sua dupla.';
      bloqueado = true;
    } else if (myCountSector >= 2) {
      status = 'concluido_individual_meu';
      detalhe = `Você já concluiu suas 4 auditorias neste setor (${myCountSector}/2). Escolha outro setor.`;
      bloqueado = true;
    } else if (pairCountSector >= 4) {
      status = 'setor_lotado_dupla';
      detalhe = `A dupla já completou o limite máximo de 4 auditorias neste setor (${pairCountSector}/4). Escolha outro setor.`;
      bloqueado = true;
    } else if (progress.myCurrentOpenSector && progress.myCurrentOpenSector !== setor) {
      status = 'troca_de_setor';
      detalhe = 'Você tinha um setor em andamento, mas pode iniciar neste se preferir.';
      bloqueado = false;
    } else if (isNewSectorForPair && progress.pairDistinctSectors && progress.pairDistinctSectors.length >= 4) {
      status = 'bloqueado_max_setores';
      detalhe = `A dupla já atingiu o limite de 4 setores percorridos (${progress.pairDistinctSectors.join(', ')}). A regra exige passar por no máximo 4 setores!`;
      bloqueado = true;
    } else if (myCountSector === 1) {
      status = 'meu_setor_em_andamento';
      detalhe = `Seu setor em andamento (${myCountSector}/2 auditorias realizadas por você). Conclua a 2ª auditoria aqui.`;
      bloqueado = false;
    } else if (partnerCountSector > 0) {
      status = 'setor_parceiro_com_vaga';
      const vagasRestantesMinhas = 2 - myCountSector;
      const vagasRestantesDupla = 4 - pairCountSector;
      const vagas = Math.min(vagasRestantesMinhas, vagasRestantesDupla);
      detalhe = `Sua dupla (${currentDupla}) realizou ${partnerCountSector} auditoria(s) aqui. Você ainda pode realizar ${vagas} auditoria(s) neste setor.`;
      bloqueado = false;
    } else {
      const auditsSetorHoje = auditorias.filter(a => a.status !== 'inativo' && a.setor === setor && (a.data === hoje || (a.dataHora && a.dataHora.startsWith(hoje))));
      if (auditsSetorHoje.length > 0) {
        status = 'auditado_outra';
        const lastAudit = auditsSetorHoje[0];
        detalhe = `Já auditado hoje por ${lastAudit.auditor1_nome} & ${lastAudit.auditor2_nome}. Disponível para sua dupla (até 2 por auditor / 4 pela dupla).`;
      }
    }

    return {
      nome: setor,
      status,
      bloqueado,
      detalhe,
      myCount: myCountSector,
      partnerCount: partnerCountSector,
      pairCount: pairCountSector
    };
  });

  const isAdmin = isChecklistAdmin(req);
  let successMsg = req.session.success || null;
  if (req.query.registrado === '1') {
    const sName = req.query.setor ? `do setor "${req.query.setor}" ` : '';
    successMsg = `Auditoria de Segurança do Paciente ${sName}foi finalizada e registrada com sucesso!`;
  }

  // Prepara histórico das auditorias da dupla de hoje com nomes canônicos e identificação de autoria
  const auditoriasDuplaHoje = (progress.audits || []).map(a => {
    const c1 = resolveCanonicalAuditor(a.auditor1_username || a.auditor1_nome);
    const c2 = resolveCanonicalAuditor(a.auditor2_username || a.auditor2_nome);
    const aval = a.auditor_avaliador_nome ? (resolveCanonicalAuditor(a.auditor_avaliador_nome).name || a.auditor_avaliador_nome) : (c1.name || a.auditor1_nome);
    const isMine = cleanU(a.auditor_avaliador_username || a.auditor1_username) === cleanU(currentUser) || 
                   normalizeKey(a.auditor_avaliador_nome || a.auditor1_nome) === normalizeKey(currentName);
    return {
      ...a,
      auditor1_nome: c1.name || a.auditor1_nome,
      auditor2_nome: c2.name || a.auditor2_nome,
      avaliador_nome: aval,
      isMe: isMine
    };
  });

  // Tenta recuperar rascunho ativo salvo no servidor
  const allSessions = getChecklistSessions();
  const pairSession = allSessions[currentPairKey];
  let serverDraft = null;
  if (pairSession) {
    const uClean = cleanU(currentUser);
    const isA = pairSession.auditorA && cleanU(pairSession.auditorA.username) === uClean;
    const isB = pairSession.auditorB && cleanU(pairSession.auditorB.username) === uClean;
    let mySlot = isA ? 'auditorA' : (isB ? 'auditorB' : null);
    if (!mySlot) {
      const respA = Object.keys((pairSession.auditorA && pairSession.auditorA.respostas) || {}).length;
      const respB = Object.keys((pairSession.auditorB && pairSession.auditorB.respostas) || {}).length;
      mySlot = respB > respA ? 'auditorB' : 'auditorA';
    }
    const slotObj = pairSession[mySlot] || pairSession.auditorA;
    const hasRespostas = slotObj && slotObj.respostas && Object.keys(slotObj.respostas).length > 0;
    const hasSetor = !!pairSession.setor;

    if (hasRespostas || hasSetor) {
      serverDraft = {
        setor: pairSession.setor || '',
        paciente: slotObj?.paciente || null,
        respostas: slotObj?.respostas || null,
        observacoes: slotObj?.observacoes || '',
        savedAt: pairSession.updated_at || null,
        totalRespostas: slotObj?.respostas ? Object.values(slotObj.respostas).filter(r => (r && r.valor && r.valor !== 'Não se Aplica')).length : 0
      };
    }
  }

  res.render('checklist/index', {
// MISSING LINE 1181
// MISSING LINE 1182
// MISSING LINE 1183
// MISSING LINE 1184
// MISSING LINE 1185
// MISSING LINE 1186
// MISSING LINE 1187
// MISSING LINE 1188
// MISSING LINE 1189
// MISSING LINE 1190
// MISSING LINE 1191
// MISSING LINE 1192
// MISSING LINE 1193
// MISSING LINE 1194
// MISSING LINE 1195
// MISSING LINE 1196
// MISSING LINE 1197
// MISSING LINE 1198
// MISSING LINE 1199
// MISSING LINE 1200
// MISSING LINE 1201
// MISSING LINE 1202
// MISSING LINE 1203
// MISSING LINE 1204
// MISSING LINE 1205
// MISSING LINE 1206
// MISSING LINE 1207
// MISSING LINE 1208
// MISSING LINE 1209
// MISSING LINE 1210
// MISSING LINE 1211
// MISSING LINE 1212
// MISSING LINE 1213
// MISSING LINE 1214
// MISSING LINE 1215
// MISSING LINE 1216
// MISSING LINE 1217
// MISSING LINE 1218
// MISSING LINE 1219
// MISSING LINE 1220
// MISSING LINE 1221
// MISSING LINE 1222
// MISSING LINE 1223
// MISSING LINE 1224
// MISSING LINE 1225
// MISSING LINE 1226
// MISSING LINE 1227
// MISSING LINE 1228
// MISSING LINE 1229
// MISSING LINE 1230
// MISSING LINE 1231
// MISSING LINE 1232
// MISSING LINE 1233
// MISSING LINE 1234
              <input type="text" id="edit_obs_${q.id}" value="${obs}" placeholder="Observação do item (opcional)" style="flex:1; min-width:180px; font-size:0.75rem; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px;">
            </div>
          </div>
        `;
      });

      qHtml += `</div>`;
    });

    if (questionsContainer) questionsContainer.innerHTML = qHtml;
  } catch (err) {
    alert('Erro ao abrir auditoria: ' + err.message);
    fecharModalEdicaoAuditoria();
  }
};

window.fecharModalEdicaoAuditoria = function() {
  const modal = document.getElementById('modalEditAuditBackdrop');
  if (modal) modal.style.display = 'none';
  currentEditAuditData = null;
};

window.salvarEdicaoAuditoria = async function(e) {
  if (e) e.preventDefault();
  const auditId = document.getElementById('editAuditId').value;
  if (!auditId) return;

  const setor = document.getElementById('editSetor').value;
  const paciente_prontuario = document.getElementById('editPacienteProntuario').value;
  const paciente_nome = document.getElementById('editPacienteNome').value;
  const paciente_nascimento = document.getElementById('editPacienteNascimento').value;
  const paciente_leito = document.getElementById('editPacienteLeito').value;
  const observacoes_gerais = document.getElementById('editObservacoesGerais').value;

  // Validação obrigatória se for setor assistencial
  if (isPacienteObrigatorio(setor)) {
    if (!paciente_prontuario.trim() || !paciente_nome.trim() || !paciente_leito.trim()) {
      alert(`No setor "${setor}", os dados do paciente (Prontuário, Nome completo e Leito) são OBRIGATÓRIOS.`);
      return;
    }
  }

  // Coleta respostas
  const respostas = {};
  if (currentEditAuditData && currentEditAuditData.respostas) {
    Object.keys(currentEditAuditData.respostas).forEach(qId => {
      const checkedRadio = document.querySelector(`input[name="edit_resp_${qId}"]:checked`);
      const obsInput = document.getElementById(`edit_obs_${qId}`);
      respostas[qId] = {
        valor: checkedRadio ? checkedRadio.value : 'Não se Aplica',
        observacao: obsInput ? obsInput.value : ''
      };
    });
  }

  const btn = document.getElementById('btnSalvarEdicaoAudit');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/${encodeURIComponent(auditId)}/editar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setor,
        paciente_prontuario,
        paciente_nome,
        paciente_nascimento,
        paciente_leito,
        observacoes_gerais,
        respostas
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao salvar alterações.');
    }

// MISSING LINE 1316
// MISSING LINE 1317
// MISSING LINE 1318
// MISSING LINE 1319
// MISSING LINE 1320
// MISSING LINE 1321
// MISSING LINE 1322
// MISSING LINE 1323
// MISSING LINE 1324
// MISSING LINE 1325
// MISSING LINE 1326
// MISSING LINE 1327
// MISSING LINE 1328
// MISSING LINE 1329
// MISSING LINE 1330
// MISSING LINE 1331
// MISSING LINE 1332
// MISSING LINE 1333
// MISSING LINE 1334
// MISSING LINE 1335
// MISSING LINE 1336
// MISSING LINE 1337
// MISSING LINE 1338
// MISSING LINE 1339
// MISSING LINE 1340
// MISSING LINE 1341
// MISSING LINE 1342
// MISSING LINE 1343
// MISSING LINE 1344
// MISSING LINE 1345
// MISSING LINE 1346
// MISSING LINE 1347
// MISSING LINE 1348
// MISSING LINE 1349
// MISSING LINE 1350
// MISSING LINE 1351
// MISSING LINE 1352
// MISSING LINE 1353
// MISSING LINE 1354
// MISSING LINE 1355
// MISSING LINE 1356
// MISSING LINE 1357
// MISSING LINE 1358
// MISSING LINE 1359
// MISSING LINE 1360
// MISSING LINE 1361
// MISSING LINE 1362
// MISSING LINE 1363
// MISSING LINE 1364
// MISSING LINE 1365
// MISSING LINE 1366
// MISSING LINE 1367
// MISSING LINE 1368
// MISSING LINE 1369
// MISSING LINE 1370
// MISSING LINE 1371
// MISSING LINE 1372
// MISSING LINE 1373
// MISSING LINE 1374
// MISSING LINE 1375
// MISSING LINE 1376
// MISSING LINE 1377
// MISSING LINE 1378
// MISSING LINE 1379
// MISSING LINE 1380
// MISSING LINE 1381
// MISSING LINE 1382
// MISSING LINE 1383
// MISSING LINE 1384
// MISSING LINE 1385
// MISSING LINE 1386
// MISSING LINE 1387
// MISSING LINE 1388
// MISSING LINE 1389
// MISSING LINE 1390
// MISSING LINE 1391
// MISSING LINE 1392
// MISSING LINE 1393
// MISSING LINE 1394
// MISSING LINE 1395
// MISSING LINE 1396
// MISSING LINE 1397
// MISSING LINE 1398
// MISSING LINE 1399
// MISSING LINE 1400
// MISSING LINE 1401
// MISSING LINE 1402
// MISSING LINE 1403
// MISSING LINE 1404
// MISSING LINE 1405
// MISSING LINE 1406
// MISSING LINE 1407
// MISSING LINE 1408
// MISSING LINE 1409
// MISSING LINE 1410
// MISSING LINE 1411
// MISSING LINE 1412
// MISSING LINE 1413
// MISSING LINE 1414
// MISSING LINE 1415
// MISSING LINE 1416
// MISSING LINE 1417
// MISSING LINE 1418
// MISSING LINE 1419
// MISSING LINE 1420
// MISSING LINE 1421
// MISSING LINE 1422
// MISSING LINE 1423
router.post('/api/session/setor', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.status(401).json({ success: false, error: 'Não autorizado.' });

  const { session, sessions } = data;
  const { setor } = req.body;
  if (setor && typeof setor === 'string') {
    session.setor = setor.trim();
    session.updated_at = new Date().toISOString();
    saveChecklistSessions(sessions);
  }
  res.json({ success: true, setor: session.setor });
});

// 1.2.3 Marcar Pronto para Iniciar (Ambos clicam para iniciar a auditoria)
router.post('/api/session/ready', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.status(401).json({ success: false, error: 'Não autorizado.' });

  const { session, sessions, mySlot, partnerSlot } = data;
  const { singleDevice, setor } = req.body || {};

// MISSING LINE 1446
// MISSING LINE 1447
// MISSING LINE 1448
// MISSING LINE 1449
// MISSING LINE 1450
// MISSING LINE 1451
// MISSING LINE 1452
// MISSING LINE 1453
router.post(['/api/session/submit', '/submit'], (req, res) => {
  const clientIp = getClientIp(req);
  const data = getPairSessionData(req);

  // Backup preventivo em disco para garantia absoluta de recuperação da produção
  try {
    const rawUser = data?.currentUser || req.body?.currentUser || req.body?.user || clientIp;
    const backupFile = path.join(DATA_DIR, `backup_submit_${Date.now()}_${rawUser}.json`);
    writeJSON(backupFile, {
      receivedAt: new Date().toISOString(),
      ip: clientIp,
      body: req.body
    });
  } catch (e) {
    console.warn('Erro ao salvar backup preventivo do submit:', e);
  }

  if (!data) return res.status(401).json({ success: false, error: 'Sessão expirada. Faça login novamente.' });

  const { session, sessions, mySlot, partnerSlot, currentUser, currentName, currentDupla, currentPairKey } = data;
  const {
    setor,
    tipo_auditoria, // 'individual' | 'conjunto'
    hora_inicio,
    hora_fim,
    duracao_minutos,
    presencial_conjunto,
// MISSING LINE 1481
// MISSING LINE 1482
// MISSING LINE 1483
// MISSING LINE 1484
// MISSING LINE 1485
// MISSING LINE 1486
// MISSING LINE 1487
// MISSING LINE 1488
// MISSING LINE 1489
// MISSING LINE 1490
// MISSING LINE 1491
// MISSING LINE 1492
// MISSING LINE 1493
// MISSING LINE 1494
// MISSING LINE 1495
// MISSING LINE 1496
// MISSING LINE 1497
// MISSING LINE 1498
// MISSING LINE 1499
// MISSING LINE 1500
// MISSING LINE 1501
// MISSING LINE 1502
// MISSING LINE 1503
// MISSING LINE 1504
// MISSING LINE 1505
// MISSING LINE 1506
// MISSING LINE 1507
// MISSING LINE 1508
// MISSING LINE 1509
// MISSING LINE 1510
// MISSING LINE 1511
// MISSING LINE 1512
// MISSING LINE 1513
// MISSING LINE 1514
// MISSING LINE 1515
// MISSING LINE 1516
// MISSING LINE 1517
// MISSING LINE 1518
// MISSING LINE 1519
// MISSING LINE 1520
// MISSING LINE 1521
// MISSING LINE 1522
// MISSING LINE 1523
// MISSING LINE 1524
// MISSING LINE 1525
// MISSING LINE 1526
// MISSING LINE 1527
// MISSING LINE 1528
// MISSING LINE 1529
    const metas = getChecklistMetas();
    const auditorias = getChecklistAuditorias();
    const nowInfo = getLocalDateTime();
    const hoje = nowInfo.dateStr;

    // Validação: Cada paciente deve ser auditado somente UMA vez para evitar duplicidade de dados
    const pNome = (paciente_nome || '').trim();
    const pProntuario = (paciente_prontuario || '').trim();
    const pLeito = (paciente_leito || '').trim();

    if (pProntuario) {
      const prontNorm = pProntuario.toLowerCase();
      const existingAudit = auditorias.find(a => {
        if (a.status === 'inativo') return false;
        const exPront = String(a.paciente?.prontuario || a.paciente_prontuario || '').trim().toLowerCase();
        return exPront && exPront === prontNorm;
      });

      if (existingAudit) {
        const exSetor = existingAudit.setor || 'Setor não informado';
        const exAuditor = existingAudit.auditor_avaliador_nome || existingAudit.auditor1_nome || 'Outro auditor';
        const exData = existingAudit.data_formatada || existingAudit.data || '';
        return res.status(400).json({
          success: false,
          error: `Já existe uma auditoria registrada para este paciente (Prontuário nº ${pProntuario}) no setor "${exSetor}" realizada por ${exAuditor}${exData ? ' em ' + exData : ''}. Cada paciente deve ser auditado somente uma vez!`
        });
      }
    } else if (pNome && pNome.length >= 3) {
      const nomeNorm = normalizeKey(pNome);
      const existingAudit = auditorias.find(a => {
        if (a.status === 'inativo') return false;
        const exSetor = normalizeKey(a.setor || '');
        const curSetor = normalizeKey(effectiveSetor);
        if (exSetor !== curSetor) return false;
        const exNome = normalizeKey(a.paciente?.nome || a.paciente_nome || '');
        return exNome && exNome === nomeNorm;
      });

      if (existingAudit) {
        return res.status(400).json({
          success: false,
          error: `Já existe uma auditoria registrada para o paciente "${pNome}" no setor "${effectiveSetor}". Cada paciente deve ser auditado somente uma vez!`
        });
      }
    }

    const progress = getDuplaProgress(currentUser, currentDupla, auditorias);

    // 1. Validação de Limite Global da Dupla (Máximo 8 auditorias na escala)
    if (progress.totalDupla >= 8) {
      return res.status(400).json({
        success: false,
        error: 'A dupla já atingiu o limite máximo de 8 auditorias da escala!'
      });
    }

    // 2. Validação de Limite Individual do Auditor (Máximo 4 auditorias por integrante)
    if (progress.myCount >= 4) {
      return res.status(400).json({
        success: false,
        error: `Você já completou todas as suas 4 auditorias de hoje (2 por setor). Aguardando ${currentDupla} concluir as auditorias dele(a) para finalizar a dupla.`
      });
    }

    // 3. Validação do Setor Selecionado (Máximo 2 auditorias por setor para cada integrante)
    const currentSetorCount = (progress.mySectorsMap && progress.mySectorsMap[effectiveSetor]) || 0;
    if (currentSetorCount >= 2) {
      return res.status(400).json({
        success: false,
        error: `Você já realizou o limite de 2 auditorias neste setor ("${effectiveSetor}"). Por favor, escolha seu próximo setor.`
      });
    }

    // 4. Validação do Limite da Dupla no Setor (Máximo 4 auditorias por setor para a dupla)
    const currentPairSetorCount = (progress.pairSectorsMap && progress.pairSectorsMap[effectiveSetor]) || 0;
    if (currentPairSetorCount >= 4) {
// MISSING LINE 1606
// MISSING LINE 1607
// MISSING LINE 1608
// MISSING LINE 1609
// MISSING LINE 1610
// MISSING LINE 1611
// MISSING LINE 1612
// MISSING LINE 1613
// MISSING LINE 1614
// MISSING LINE 1615
// MISSING LINE 1616
// MISSING LINE 1617
// MISSING LINE 1618
// MISSING LINE 1619
// MISSING LINE 1620
// MISSING LINE 1621
// MISSING LINE 1622
// MISSING LINE 1623
// MISSING LINE 1624
    });

    const mAvaliados = mConforme + mNaoConforme;
    const mTaxa = mAvaliados > 0 ? Number(((mConforme / mAvaliados) * 100).toFixed(1)) : 100.0;

    porMeta[meta.id] = {
      metaId: meta.id,
      codigo: meta.codigo,
      titulo: meta.titulo,
      total: meta.perguntas.length,
      conforme: mConforme,
      nao_conforme: mNaoConforme,
      nao_se_aplica: mNaoSeAplica,
      avaliados: mAvaliados,
      taxa_conformidade: mTaxa
    };
  });

  const totalAvaliados = totalConforme + totalNaoConforme;
  if (totalAvaliados === 0) {
    return res.status(400).json({
      success: false,
      error: 'Não é permitido registrar uma auditoria com todos os itens marcados como Não se Aplica. Avalie os itens pertinentes ao setor auditado.'
    });
  }
  const taxaGeral = Number(((totalConforme / totalAvaliados) * 100).toFixed(1));

  const startH = (hora_inicio || nowInfo.displayTime).trim();
  const endH = (hora_fim || nowInfo.displayTime).trim();
  const durMin = duracao_minutos ? parseInt(duracao_minutos, 10) : 1;
  const c2 = resolveCanonicalAuditor(currentDupla);
  const currentDuplaUsername = c2.username || cleanU(currentDupla);

  const newAudit = {
    id: 'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    status: 'ativo',
    dataHora: nowInfo.isoStr,
    data: nowInfo.dateStr,
    data_formatada: nowInfo.displayDate,
    hora: endH,
    hora_inicio: startH,
    hora_fim: endH,
    duracao_minutos: durMin,
    tipo_auditoria: 'individual',
    setor: effectiveSetor,
    auditor_avaliador_username: currentUser,
    auditor_avaliador_nome: currentName,
    auditor1_username: currentUser,
    auditor1_nome: currentName,
    auditor2_username: currentDuplaUsername,
    auditor2_nome: currentDupla,
    dupla_identificador: currentPairKey,
    dupla_nome: duplaConfig ? duplaConfig.nome : null,
    dupla_config_id: duplaConfig ? duplaConfig.id : null,
    modo_validacao: 'auditoria_individual_dupla',
    horarios_dupla: {
      inicio: startH,
      fim: endH,
      duracao: durMin
    },
    paciente: {
      prontuario: (paciente_prontuario || '').trim(),
      nome: (paciente_nome || '').trim(),
      nascimento: (paciente_nascimento || '').trim(),
      leito: (paciente_leito || '').trim()
    },
    estatisticas: {
      totalPerguntas,
      totalConforme,
      totalNaoConforme,
      totalNaoSeAplica,
      totalAvaliados,
      taxaGeral
    },
    porMeta,
    observacoes_gerais: (observacoes_gerais || '').trim(),
    respostas: respostasFormatadas
  };

  auditorias.unshift(newAudit);
  saveChecklistAuditorias(auditorias);

  // Registrar em log permanente para rastreabilidade e análise futura
  logChecklistEvent({
    evento: 'SUBMISSAO_AUDITORIA',
    tipo: 'SUBMISSAO',
    dupla: currentPairKey,
    dupla_identificador: currentPairKey,
    auditor_avaliador: `${currentName} (${currentUser})`,
    dupla_parceiro: `${currentDupla} (${currentDuplaUsername})`,
    setor: effectiveSetor,
    audit_id: newAudit.id,
    motivo: 'Auditoria de segurança do paciente concluída e submetida pela dupla.',
    paciente: newAudit.paciente,
    dados_auditoria: {
      totalPerguntas,
      totalConforme,
      totalNaoConforme,
      totalNaoSeAplica,
      totalAvaliados,
      taxaGeral
    },
    ip_origem: clientIp
  });

  // Atualiza métricas na sessão da dupla
  const updatedMyCount = progress.myCount + 1;
  const updatedTotal = progress.totalDupla + 1;
  const partnerDone = progress.partnerCount >= 4;
  const bothCompleted = (updatedMyCount >= 4 && partnerDone) || (updatedTotal >= 8);

  session[mySlot].completedAudits = updatedMyCount;
  session[mySlot].completed = (updatedMyCount >= 4);
  session[mySlot].lastSeen = Date.now();
  session.auditId = newAudit.id;

  if (bothCompleted) {
    session.status = 'finalizada';
    session.finalizadoEm = new Date().toISOString();
  } else if (updatedMyCount >= 4) {
    session.status = 'aguardando_dupla_concluir';
  } else {
    session.status = 'em_andamento';
  }

  session.updated_at = new Date().toISOString();
  saveChecklistSessions(sessions);

  let successMsg = `Auditoria (${updatedMyCount}/4) no setor "${effectiveSetor}" registrada com sucesso!`;
  if (bothCompleted) {
    successMsg = `Parabéns! Todas as 8 auditorias da dupla (${currentName} & ${currentDupla}) foram concluídas e finalizadas com sucesso!`;
  } else if (updatedMyCount >= 4) {
    successMsg = `Você concluiu todas as suas 4 auditorias com sucesso! Aguardando ${currentDupla} concluir as auditorias dele(a) (de manhã ou de tarde) para finalizar a dupla.`;
  }

    return res.json({
      success: true,
      finished: bothCompleted,
      waitingPartner: false,
      myCompleted: updatedMyCount >= 4,
      myCount: updatedMyCount,
      totalDupla: updatedTotal,
      auditId: newAudit.id,
      setor: effectiveSetor,
      tipo: 'individual',
      message: successMsg
    });
  } finally {
    activeSubmissions.delete(submissionLockKey);
  }
});
// MISSING LINE 1776
// MISSING LINE 1777
// MISSING LINE 1778
// MISSING LINE 1779
// MISSING LINE 1780
// MISSING LINE 1781
// MISSING LINE 1782
// MISSING LINE 1783
// MISSING LINE 1784
// MISSING LINE 1785
// MISSING LINE 1786
// MISSING LINE 1787
// MISSING LINE 1788
// MISSING LINE 1789
// MISSING LINE 1790
// MISSING LINE 1791
// MISSING LINE 1792
// MISSING LINE 1793
// MISSING LINE 1794
// MISSING LINE 1795
// MISSING LINE 1796
// MISSING LINE 1797
// MISSING LINE 1798
// MISSING LINE 1799
// MISSING LINE 1800
// MISSING LINE 1801
// MISSING LINE 1802
// MISSING LINE 1803
// MISSING LINE 1804
// MISSING LINE 1805
// MISSING LINE 1806
// MISSING LINE 1807
// MISSING LINE 1808
// MISSING LINE 1809
// MISSING LINE 1810
// MISSING LINE 1811
// MISSING LINE 1812
// MISSING LINE 1813
// MISSING LINE 1814
// MISSING LINE 1815
// MISSING LINE 1816
// MISSING LINE 1817
// MISSING LINE 1818
// MISSING LINE 1819
// MISSING LINE 1820
// MISSING LINE 1821
// MISSING LINE 1822
// MISSING LINE 1823
// MISSING LINE 1824
// MISSING LINE 1825
// MISSING LINE 1826
// MISSING LINE 1827
// MISSING LINE 1828
// MISSING LINE 1829
// MISSING LINE 1830
// MISSING LINE 1831
// MISSING LINE 1832
// MISSING LINE 1833
// MISSING LINE 1834
// MISSING LINE 1835
// MISSING LINE 1836
// MISSING LINE 1837
// MISSING LINE 1838
// MISSING LINE 1839
// MISSING LINE 1840
// MISSING LINE 1841
// MISSING LINE 1842
// MISSING LINE 1843
// MISSING LINE 1844
// MISSING LINE 1845
// MISSING LINE 1846
// MISSING LINE 1847
// MISSING LINE 1848
// MISSING LINE 1849
// MISSING LINE 1850
// MISSING LINE 1851
// MISSING LINE 1852
// MISSING LINE 1853
// MISSING LINE 1854
// MISSING LINE 1855
// MISSING LINE 1856
// MISSING LINE 1857
// MISSING LINE 1858
// MISSING LINE 1859
// MISSING LINE 1860
// MISSING LINE 1861
// MISSING LINE 1862
// MISSING LINE 1863
// MISSING LINE 1864
// MISSING LINE 1865
// MISSING LINE 1866
// MISSING LINE 1867
// MISSING LINE 1868
// MISSING LINE 1869
// MISSING LINE 1870
// MISSING LINE 1871
// MISSING LINE 1872
// MISSING LINE 1873
// MISSING LINE 1874
// MISSING LINE 1875
// MISSING LINE 1876
// MISSING LINE 1877
// MISSING LINE 1878
// MISSING LINE 1879
// MISSING LINE 1880
// MISSING LINE 1881
// MISSING LINE 1882
// MISSING LINE 1883
// MISSING LINE 1884
// MISSING LINE 1885
// MISSING LINE 1886
// MISSING LINE 1887
// MISSING LINE 1888
// MISSING LINE 1889
// MISSING LINE 1890
// MISSING LINE 1891
// MISSING LINE 1892
// MISSING LINE 1893
// MISSING LINE 1894
// MISSING LINE 1895
// MISSING LINE 1896
// MISSING LINE 1897
// MISSING LINE 1898
// MISSING LINE 1899
// MISSING LINE 1900
// MISSING LINE 1901
// MISSING LINE 1902
// MISSING LINE 1903
// MISSING LINE 1904
// MISSING LINE 1905
// MISSING LINE 1906
// MISSING LINE 1907
// MISSING LINE 1908
// MISSING LINE 1909
// MISSING LINE 1910
// MISSING LINE 1911
// MISSING LINE 1912
// MISSING LINE 1913
// MISSING LINE 1914
// MISSING LINE 1915
// MISSING LINE 1916
// MISSING LINE 1917

// 1.2.9 Visualizar / Obter Detalhes da Auditoria Concluída (Auditor, Dupla e Admin)
router.get('/api/auditoria/:id', (req, res) => {
  const auditorias = getChecklistAuditorias();
  const audit = auditorias.find(a => a.id === req.params.id);

  if (!audit) {
    return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  }

  const isAdmin = isChecklistAdmin(req);
  const currentUser = req.session.checklist_user || req.session.user?.username;
  const currentDupla = req.session.checklist_dupla;
  const isMine = currentUser && isAuditOfDupla(audit, currentUser, currentDupla);

  if (!isAdmin && !isMine && !req.session.checklist_user && !req.session.user) {
    return res.status(401).json({ success: false, error: 'Não autorizado.' });
  }

  const c1 = resolveCanonicalAuditor(audit.auditor1_username || audit.auditor1_nome);
  const c2 = resolveCanonicalAuditor(audit.auditor2_username || audit.auditor2_nome);
  const enrichedAudit = {
    ...audit,
    auditor1_nome: c1.name || audit.auditor1_nome,
    auditor2_nome: c2.name || audit.auditor2_nome,
    auditor_avaliador_nome: audit.auditor_avaliador_nome ? (resolveCanonicalAuditor(audit.auditor_avaliador_nome).name || audit.auditor_avaliador_nome) : audit.auditor_avaliador_nome
  };

  res.json({
    success: true,
    auditoria: enrichedAudit,
    metas: getChecklistMetas(),
    canEdit: isAdmin || isMine,
    ...enrichedAudit
  });
});

// ─────────────────────────────────────────────────────────────
// MISSING LINE 1956
// MISSING LINE 1957
// MISSING LINE 1958
// MISSING LINE 1959
// MISSING LINE 1960
// MISSING LINE 1961
// MISSING LINE 1962
// MISSING LINE 1963
// MISSING LINE 1964
// MISSING LINE 1965
// MISSING LINE 1966
// MISSING LINE 1967
// MISSING LINE 1968
// MISSING LINE 1969
          authUser = {
            username: uClean,
            displayName: uClean.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
            memberOf: ['CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org'],
            dn: '',
            department: 'TI'
          };
        } else {
          throw ldapErr;
        }
      }
    }

    let displayName = authUser.displayName || uClean.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    let memberOfList = Array.isArray(authUser.memberOf) ? authUser.memberOf : (authUser.memberOf ? [authUser.memberOf] : []);
    let userDn = authUser.dn || '';
    let department = authUser.department || '';

    const fullGroupStr = (memberOfList.map(g => String(g).toUpperCase()).join(';')) + ';' + userDn.toUpperCase() + ';' + department.toUpperCase();
    const isAdminUser = isManualAdmin || fullGroupStr.includes('OU=TI') || fullGroupStr.includes('OU=NQSP') || fullGroupStr.includes('OU=SAME') || fullGroupStr.includes('OU=QUALIDADE');

    // 1. Se tentou login no modo Admin
    if (adminMode) {
      if (!isAdminUser) {
        return res.render('checklist/login', {
          error: 'Acesso restrito. Este usuário não possui privilégios de administrador do NQSP ou TI.',
          adminMode: true,
          username: uClean
        });
      }

      req.session.checklist_user = uClean;
      req.session.checklist_name = displayName;
      req.session.checklist_dupla = 'Administrador NQSP/TI';
      req.session.checklist_memberOf = memberOfList;
      req.session.checklist_dn = userDn;
      req.session.is_admin = true;
      req.session.auth_nqsp = true;
      req.session.user = {
        username: uClean,
        displayName,
        dn: userDn,
        department,
        memberOf: memberOfList
      };
      req.session.isAuthenticated = true;

      const returnTo = req.session.returnTo || `${basePath}/admin`;
      delete req.session.returnTo;
      return res.redirect(returnTo);
    }

    // 2. Modo Auditor (Checklist)
    // O usuário não seleciona a dupla: ela é vinculada previamente pelo admin
    const duplaConfigMatch = findDuplaConfigForUser(uClean) || findDuplaConfigForUser(displayName);

    if (!duplaConfigMatch) {
      // Se for admin tentando acessar a tela de auditor sem dupla cadastrada, redireciona para o painel admin
      if (isAdminUser) {
        req.session.checklist_user = uClean;
        req.session.checklist_name = displayName;
        req.session.checklist_dupla = 'Administrador NQSP/TI';
        req.session.checklist_memberOf = memberOfList;
        req.session.checklist_dn = userDn;
        req.session.is_admin = true;
        req.session.auth_nqsp = true;
        req.session.user = {
          username: uClean,
          displayName,
          dn: userDn,
          department,
          memberOf: memberOfList
        };
        req.session.isAuthenticated = true;
        return res.redirect(`${basePath}/admin`);
      }

      return res.render('checklist/login', {
        error: 'Você não está vinculado a uma dupla de auditoria e não poderá realizar a auditoria. Favor procurar o setor de Qualidade (NQSP) para inclusão na escala.',
        adminMode: false,
        username: uClean,
        duplasConfig: isHomologacao ? getChecklistDuplasConfig() : undefined
      });
    }

    // Dupla encontrada no cadastro administrativo!
    const partner = duplaConfigMatch.partnerUser;
    const partnerName = partner?.name || partner?.username || 'Dupla';
    const partnerUsername = partner?.username || cleanU(partnerName);

    req.session.checklist_user = uClean;
      displayName,
      dn: userDn,
      department,
      memberOf: memberOfList
    };
    req.session.isAuthenticated = true;

    if (isAdminUser) {
      req.session.is_admin = true;
      req.session.auth_nqsp = true;
// MISSING LINE 2071
// MISSING LINE 2072
// MISSING LINE 2073
// MISSING LINE 2074
// MISSING LINE 2075
// MISSING LINE 2076
// MISSING LINE 2077
// MISSING LINE 2078
// MISSING LINE 2079
// MISSING LINE 2080
// MISSING LINE 2081
// MISSING LINE 2082
// MISSING LINE 2083
// MISSING LINE 2084
// MISSING LINE 2085
// MISSING LINE 2086
// MISSING LINE 2087
// MISSING LINE 2088
// MISSING LINE 2089
// MISSING LINE 2090
// MISSING LINE 2091
// MISSING LINE 2092
// MISSING LINE 2093
// MISSING LINE 2094
// MISSING LINE 2095
// MISSING LINE 2096
// MISSING LINE 2097
// MISSING LINE 2098
// MISSING LINE 2099
// MISSING LINE 2100
// MISSING LINE 2101
// MISSING LINE 2102
// MISSING LINE 2103
// MISSING LINE 2104
// MISSING LINE 2105
// MISSING LINE 2106
// MISSING LINE 2107
// MISSING LINE 2108
// MISSING LINE 2109
// MISSING LINE 2110
// MISSING LINE 2111
// MISSING LINE 2112
// MISSING LINE 2113
// MISSING LINE 2114
// MISSING LINE 2115
// MISSING LINE 2116
// MISSING LINE 2117
// MISSING LINE 2118
// MISSING LINE 2119
// MISSING LINE 2120
// MISSING LINE 2121
// MISSING LINE 2122
// MISSING LINE 2123
// MISSING LINE 2124
// MISSING LINE 2125
// MISSING LINE 2126
// MISSING LINE 2127
// MISSING LINE 2128
// MISSING LINE 2129
// MISSING LINE 2130
// MISSING LINE 2131
// MISSING LINE 2132
// MISSING LINE 2133
// MISSING LINE 2134
// MISSING LINE 2135
// MISSING LINE 2136
// MISSING LINE 2137
// MISSING LINE 2138
// MISSING LINE 2139
// MISSING LINE 2140
// MISSING LINE 2141
// MISSING LINE 2142
// MISSING LINE 2143
// MISSING LINE 2144
// MISSING LINE 2145
// MISSING LINE 2146
// MISSING LINE 2147
// MISSING LINE 2148
// MISSING LINE 2149
});

// ─────────────────────────────────────────────────────────────
// 4. Save Checklist Audit (Submission)
// ─────────────────────────────────────────────────────────────
router.post('/salvar', (req, res) => {
  if (!req.session.checklist_user) {
    return res.status(401).json({ success: false, error: 'Sessão expirada. Por favor, faça login novamente.' });
  }

  const {
    setor,
    paciente_prontuario,
    paciente_nome,
    paciente_nascimento,
    paciente_leito,
    observacoes_gerais,
    respostas
  } = req.body;

  if (!setor || !setor.trim()) {
// MISSING LINE 2171
// MISSING LINE 2172
// MISSING LINE 2173
// MISSING LINE 2174
// MISSING LINE 2175
// MISSING LINE 2176
// MISSING LINE 2177
// MISSING LINE 2178
// MISSING LINE 2179
// MISSING LINE 2180
// MISSING LINE 2181
// MISSING LINE 2182
// MISSING LINE 2183
// MISSING LINE 2184
// MISSING LINE 2185
// MISSING LINE 2186
// MISSING LINE 2187
// MISSING LINE 2188
// MISSING LINE 2189
// MISSING LINE 2190
// MISSING LINE 2191
// MISSING LINE 2192
// MISSING LINE 2193
// MISSING LINE 2194
// MISSING LINE 2195
// MISSING LINE 2196
// MISSING LINE 2197
// MISSING LINE 2198
// MISSING LINE 2199
// MISSING LINE 2200
// MISSING LINE 2201
// MISSING LINE 2202
// MISSING LINE 2203
// MISSING LINE 2204
// MISSING LINE 2205
// MISSING LINE 2206
// MISSING LINE 2207
// MISSING LINE 2208
// MISSING LINE 2209
// MISSING LINE 2210
// MISSING LINE 2211
// MISSING LINE 2212
// MISSING LINE 2213
// MISSING LINE 2214
// MISSING LINE 2215
// MISSING LINE 2216
// MISSING LINE 2217
// MISSING LINE 2218
// MISSING LINE 2219
// MISSING LINE 2220
// MISSING LINE 2221
// MISSING LINE 2222
// MISSING LINE 2223
// MISSING LINE 2224
// MISSING LINE 2225
// MISSING LINE 2226
// MISSING LINE 2227
// MISSING LINE 2228
// MISSING LINE 2229
// MISSING LINE 2230
// MISSING LINE 2231
// MISSING LINE 2232
// MISSING LINE 2233
// MISSING LINE 2234
// MISSING LINE 2235
// MISSING LINE 2236
// MISSING LINE 2237
// MISSING LINE 2238
// MISSING LINE 2239
// MISSING LINE 2240
// MISSING LINE 2241
// MISSING LINE 2242
// MISSING LINE 2243
// MISSING LINE 2244
// MISSING LINE 2245
// MISSING LINE 2246
// MISSING LINE 2247
// MISSING LINE 2248
// MISSING LINE 2249
// MISSING LINE 2250
// MISSING LINE 2251
// MISSING LINE 2252
// MISSING LINE 2253
// MISSING LINE 2254
// MISSING LINE 2255
// MISSING LINE 2256
// MISSING LINE 2257
// MISSING LINE 2258
// MISSING LINE 2259
// MISSING LINE 2260
// MISSING LINE 2261
// MISSING LINE 2262
// MISSING LINE 2263
// MISSING LINE 2264
// MISSING LINE 2265
// MISSING LINE 2266
// MISSING LINE 2267
// MISSING LINE 2268
// MISSING LINE 2269
// MISSING LINE 2270
// MISSING LINE 2271
// MISSING LINE 2272
// MISSING LINE 2273
// MISSING LINE 2274
// MISSING LINE 2275
// MISSING LINE 2276
// MISSING LINE 2277
// MISSING LINE 2278
// MISSING LINE 2279
// MISSING LINE 2280
// MISSING LINE 2281
// MISSING LINE 2282
// MISSING LINE 2283
// MISSING LINE 2284
// MISSING LINE 2285
// MISSING LINE 2286
// MISSING LINE 2287
// MISSING LINE 2288
// MISSING LINE 2289
// MISSING LINE 2290
// MISSING LINE 2291
// MISSING LINE 2292
// MISSING LINE 2293
// MISSING LINE 2294
// MISSING LINE 2295
// MISSING LINE 2296
// MISSING LINE 2297
// MISSING LINE 2298
// MISSING LINE 2299
// MISSING LINE 2300
// MISSING LINE 2301
// MISSING LINE 2302
// MISSING LINE 2303
// MISSING LINE 2304
// MISSING LINE 2305
// MISSING LINE 2306
// MISSING LINE 2307
// MISSING LINE 2308
// MISSING LINE 2309
// MISSING LINE 2310
// MISSING LINE 2311
// MISSING LINE 2312
// MISSING LINE 2313
// MISSING LINE 2314
// MISSING LINE 2315
// MISSING LINE 2316
// MISSING LINE 2317
// MISSING LINE 2318
// MISSING LINE 2319
  const totalAvaliados = totalConforme + totalNaoConforme;
  const taxaGeral = totalAvaliados > 0 ? Number(((totalConforme / totalAvaliados) * 100).toFixed(1)) : 100.0;

  const newAudit = {
    id: 'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    status: 'ativo',
    dataHora: nowInfo.isoStr,
    data: nowInfo.dateStr,
    data_formatada: nowInfo.displayDate,
    hora: nowInfo.displayTime,
    auditor1_username: currentUser,
    auditor1_nome: currentName,
    auditor2_nome: currentDupla,
    dupla_identificador: currentPairKey,
    setor: setor.trim(),
    paciente: {
      prontuario: (paciente_prontuario || '').trim(),
      nome: (paciente_nome || '').trim(),
      nascimento: (paciente_nascimento || '').trim(),
      leito: (paciente_leito || '').trim()
    },
    estatisticas: {
      totalPerguntas,
      totalConforme,
      totalNaoConforme,
      nome: (paciente_nome || '').trim(),
      nascimento: (paciente_nascimento || '').trim(),
      leito: (paciente_leito || '').trim()
    },
    estatisticas: {
      totalPerguntas,
      totalConforme,
      totalNaoConforme,
      totalNaoSeAplica,
      totalAvaliados,
      taxaGeral
    },
    porMeta,
    observacoes_gerais: (observacoes_gerais || '').trim(),
    respostas: respostasFormatadas
  };

  auditorias.unshift(newAudit);
  saveChecklistAuditorias(auditorias);

    return res.json({
  } finally {
    activeSubmissions.delete(submissionLockKey);
  }
});

// ─────────────────────────────────────────────────────────────
// 5. Checklist Success View
// ─────────────────────────────────────────────────────────────
router.get('/sucesso/:id', (req, res) => {
  const auditorias = getChecklistAuditorias();
  const audit = auditorias.find(a => a.id === req.params.id);

  if (!audit) {
    return res.redirect(basePath);
  }

  res.render('checklist/success', {
    audit,
    metas: getChecklistMetas(),
    isAdmin: isChecklistAdmin(req)
  });
});

// ─────────────────────────────────────────────────────────────
// 5.9 Visão Geral e Monitoramento em Tempo Real das Duplas de Auditoria
// ─────────────────────────────────────────────────────────────
function getDuplasStatusOverview(filterDate = null) {
  const allAudits = getChecklistAuditorias();
  const sessionsRaw = getChecklistSessions();
  const allSessions = sessionsRaw || {};
// MISSING LINE 2396
// MISSING LINE 2397
// MISSING LINE 2398
// MISSING LINE 2399
// MISSING LINE 2400
// MISSING LINE 2401
// MISSING LINE 2402
// MISSING LINE 2403
// MISSING LINE 2404
// MISSING LINE 2405
// MISSING LINE 2406
// MISSING LINE 2407
// MISSING LINE 2408
// MISSING LINE 2409
// MISSING LINE 2410
// MISSING LINE 2411
// MISSING LINE 2412
// MISSING LINE 2413
// MISSING LINE 2414
// MISSING LINE 2415
// MISSING LINE 2416
// MISSING LINE 2417
// MISSING LINE 2418
// MISSING LINE 2419
// MISSING LINE 2420
// MISSING LINE 2421
// MISSING LINE 2422
// MISSING LINE 2423
// MISSING LINE 2424
// MISSING LINE 2425
// MISSING LINE 2426
// MISSING LINE 2427
// MISSING LINE 2428
// MISSING LINE 2429
// MISSING LINE 2430
// MISSING LINE 2431
// MISSING LINE 2432
// MISSING LINE 2433
// MISSING LINE 2434
// MISSING LINE 2435
// MISSING LINE 2436
// MISSING LINE 2437
// MISSING LINE 2438
// MISSING LINE 2439
// MISSING LINE 2440
// MISSING LINE 2441
// MISSING LINE 2442
// MISSING LINE 2443
// MISSING LINE 2444
// MISSING LINE 2445
// MISSING LINE 2446
// MISSING LINE 2447
// MISSING LINE 2448
// MISSING LINE 2449
// MISSING LINE 2450
// MISSING LINE 2451
// MISSING LINE 2452
// MISSING LINE 2453
// MISSING LINE 2454
// MISSING LINE 2455
// MISSING LINE 2456
// MISSING LINE 2457
// MISSING LINE 2458
// MISSING LINE 2459
// MISSING LINE 2460
// MISSING LINE 2461
// MISSING LINE 2462
// MISSING LINE 2463
// MISSING LINE 2464
// MISSING LINE 2465
// MISSING LINE 2466
// MISSING LINE 2467
// MISSING LINE 2468
// MISSING LINE 2469
// MISSING LINE 2470
// MISSING LINE 2471
// MISSING LINE 2472
// MISSING LINE 2473
// MISSING LINE 2474
// MISSING LINE 2475
// MISSING LINE 2476
// MISSING LINE 2477
// MISSING LINE 2478
// MISSING LINE 2479
// MISSING LINE 2480
// MISSING LINE 2481
// MISSING LINE 2482
// MISSING LINE 2483
// MISSING LINE 2484
// MISSING LINE 2485
// MISSING LINE 2486
// MISSING LINE 2487
// MISSING LINE 2488
// MISSING LINE 2489
// MISSING LINE 2490
// MISSING LINE 2491
// MISSING LINE 2492
// MISSING LINE 2493
// MISSING LINE 2494
// MISSING LINE 2495
// MISSING LINE 2496
// MISSING LINE 2497
// MISSING LINE 2498
// MISSING LINE 2499
// MISSING LINE 2500
// MISSING LINE 2501
// MISSING LINE 2502
// MISSING LINE 2503
// MISSING LINE 2504
// MISSING LINE 2505
// MISSING LINE 2506
// MISSING LINE 2507
// MISSING LINE 2508
// MISSING LINE 2509
// MISSING LINE 2510
// MISSING LINE 2511
// MISSING LINE 2512
// MISSING LINE 2513
// MISSING LINE 2514
// MISSING LINE 2515
// MISSING LINE 2516
// MISSING LINE 2517
// MISSING LINE 2518
// MISSING LINE 2519
// MISSING LINE 2520
// MISSING LINE 2521
// MISSING LINE 2522
// MISSING LINE 2523
// MISSING LINE 2524
// MISSING LINE 2525
// MISSING LINE 2526
// MISSING LINE 2527
// MISSING LINE 2528
// MISSING LINE 2529
// MISSING LINE 2530
// MISSING LINE 2531
// MISSING LINE 2532
// MISSING LINE 2533
// MISSING LINE 2534
// MISSING LINE 2535
// MISSING LINE 2536
// MISSING LINE 2537
// MISSING LINE 2538
// MISSING LINE 2539
// MISSING LINE 2540
// MISSING LINE 2541
// MISSING LINE 2542
// MISSING LINE 2543
// MISSING LINE 2544
// MISSING LINE 2545
// MISSING LINE 2546
// MISSING LINE 2547
// MISSING LINE 2548
// MISSING LINE 2549
          onlineAgora: false,
          lastTs: 0
        };
        duplasMap.set(key, d);
      }
    }
    if (!d) return;

    d.auditoriasTotal++;

    // Verifica se a auditoria se aplica ao filtro ativo de data
    const isTargetDate = !activeDate || (aDate === activeDate);
    if (isTargetDate) {
      d.auditoriasCiclo++;
      const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username);
      const avalN = normalizeKey(a.auditor_avaliador_nome || a.auditor1_nome);
      const isA1 = (avalU === d.auditor1_username) || (d.auditor1_nome && avalN === normalizeKey(d.auditor1_nome));

      if (isA1) d.auditor1Count++;
      else d.auditor2Count++;

      const s = a.setor || 'Sem Setor';
      d.setoresAuditados.add(s);
      if (!d.setoresMap[s]) d.setoresMap[s] = { total: 0, a1: 0, a2: 0 };
      d.setoresMap[s].total++;
      if (isA1) d.setoresMap[s].a1++;
      else d.setoresMap[s].a2++;
    }

    if (aDate === todayStr) {
      d.auditoriasHoje++;
      const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username);
      const avalN = normalizeKey(a.auditor_avaliador_nome || a.auditor1_nome);
      const isA1 = (avalU === d.auditor1_username) || (d.auditor1_nome && avalN === normalizeKey(d.auditor1_nome));
      if (isA1) d.auditor1CountHoje++;
      else d.auditor2CountHoje++;
      const s = a.setor || 'Sem Setor';
      d.setoresAuditadosHoje.add(s);
      if (!d.setoresMapHoje[s]) d.setoresMapHoje[s] = { total: 0, a1: 0, a2: 0 };
      d.setoresMapHoje[s].total++;
      if (isA1) d.setoresMapHoje[s].a1++;
      else d.setoresMapHoje[s].a2++;
    }

    if (a.estatisticas && a.estatisticas.taxaGeral != null) {
      d.taxas.push(a.estatisticas.taxaGeral);
    }

    const ts = new Date(a.dataHora || a.data || 0).getTime();
    if (!d.lastTs || ts > d.lastTs) {
      d.lastTs = ts;
      d.ultimaAtividade = a.hora ? (a.data_formatada || a.data) + ' ' + a.hora : (a.dataHora || a.data);
    }
  });

  // 3. Processar sessões ativas para detectar quem está online ou em preenchimento
  Object.entries(allSessions).forEach(([sKey, s]) => {
    if (!s) return;
    const u1 = s.auditorA && s.auditorA.username;
    const u2 = s.auditorB && s.auditorB.username;
    if (!u1 || !u2) return;

    const d = findDuplaEntry(u1, u2);
    if (!d) return;

    if (!d.setorAtual && s.setor) d.setorAtual = s.setor;

    const respA = Object.keys((s.auditorA && s.auditorA.respostas) || {}).length;
    const respB = Object.keys((s.auditorB && s.auditorB.respostas) || {}).length;
    d.itensRascunho = Math.max(d.itensRascunho, respA, respB);

    const now = Date.now();
    const seenA = (s.auditorA && s.auditorA.lastSeen) || 0;
    const seenB = (s.auditorB && s.auditorB.lastSeen) || 0;
    if ((now - seenA < 180000 && seenA > 0) || (now - seenB < 180000 && seenB > 0)) {
      d.onlineAgora = true;
    }
    if (d.itensRascunho > 0 || (now - seenA < 900000 && seenA > 0) || (now - seenB < 900000 && seenB > 0)) {
      d.emPreenchimentoAgora = true;
    }
const numB = b.duplaNumero || 999;
return numA - numB;
});

return result;
}
// MISSING LINE 2636
// MISSING LINE 2637
// MISSING LINE 2638
// MISSING LINE 2639
// MISSING LINE 2640
// MISSING LINE 2641
// MISSING LINE 2642
// MISSING LINE 2643
// MISSING LINE 2644
// MISSING LINE 2645
// MISSING LINE 2646
// MISSING LINE 2647
// MISSING LINE 2648
// MISSING LINE 2649
// MISSING LINE 2650
// MISSING LINE 2651
// MISSING LINE 2652
// MISSING LINE 2653
// MISSING LINE 2654
// MISSING LINE 2655
// MISSING LINE 2656
// MISSING LINE 2657
// MISSING LINE 2658
// MISSING LINE 2659
// MISSING LINE 2660
// MISSING LINE 2661
// MISSING LINE 2662
// MISSING LINE 2663
// MISSING LINE 2664
// MISSING LINE 2665
// MISSING LINE 2666
// MISSING LINE 2667
// MISSING LINE 2668
// MISSING LINE 2669
// MISSING LINE 2670
// MISSING LINE 2671
// MISSING LINE 2672
// MISSING LINE 2673
// MISSING LINE 2674
// MISSING LINE 2675
// MISSING LINE 2676
// MISSING LINE 2677
// MISSING LINE 2678
// MISSING LINE 2679
const sessions = getChecklistSessions();
const session = sessions[pairKey];

if (!session) {
req.session.error = 'Sessão em andamento não encontrada.';
return res.redirect('/checklist/admin');
// MISSING LINE 2686
// MISSING LINE 2687
// MISSING LINE 2688
// MISSING LINE 2689
// MISSING LINE 2690
// MISSING LINE 2691
// MISSING LINE 2692
// MISSING LINE 2693
// MISSING LINE 2694
// MISSING LINE 2695
// MISSING LINE 2696
// MISSING LINE 2697
// MISSING LINE 2698
// MISSING LINE 2699
    // Definir Status
    if (temInconsistencia) {
      d.status = 'irregular';
      d.statusDesc = `Irregular (${totalAudits}/8)`;
      d.badgeClass = 'badge-irregular';
    } else if (totalAudits === 8 && setoresCount === 4) {
      d.status = 'concluido';
      d.statusDesc = 'Concluída (8/8 em 4 setores)';
      d.badgeClass = 'badge-concluido';
    } else if (d.emPreenchimentoAgora && d.itensRascunho > 0) {
      d.status = 'preenchendo';
      d.statusDesc = `Preenchendo Agora (${d.itensRascunho} itens)`;
      d.badgeClass = 'badge-preenchendo';
    } else if (totalAudits > 0) {
      d.status = 'parcial';
      d.statusDesc = `Em Andamento (${totalAudits}/8 · ${setoresCount}/4 setores)`;
      d.badgeClass = 'badge-parcial';
    } else if (d.onlineAgora) {
      d.status = 'preenchendo';
      d.statusDesc = 'Conectado Agora';
      d.badgeClass = 'badge-preenchendo';
    } else {
      d.status = 'aguardando';
      d.statusDesc = 'Aguardando Início';
      d.badgeClass = 'badge-aguardando';
    }



// MISSING LINE 2729
// MISSING LINE 2730
// MISSING LINE 2731
// MISSING LINE 2732
// MISSING LINE 2733
// MISSING LINE 2734
// MISSING LINE 2735
// MISSING LINE 2736
// MISSING LINE 2737
// MISSING LINE 2738
// MISSING LINE 2739
// MISSING LINE 2740
// MISSING LINE 2741
// MISSING LINE 2742
// MISSING LINE 2743
// MISSING LINE 2744
// MISSING LINE 2745
// MISSING LINE 2746
// MISSING LINE 2747
// MISSING LINE 2748
// MISSING LINE 2749
// MISSING LINE 2750
// MISSING LINE 2751
// MISSING LINE 2752
// MISSING LINE 2753
// MISSING LINE 2754
// MISSING LINE 2755
// MISSING LINE 2756
// MISSING LINE 2757
// MISSING LINE 2758
// MISSING LINE 2759
// MISSING LINE 2760
// MISSING LINE 2761
// MISSING LINE 2762
// MISSING LINE 2763
// MISSING LINE 2764
// MISSING LINE 2765
// MISSING LINE 2766
// MISSING LINE 2767
// MISSING LINE 2768
// MISSING LINE 2769
// MISSING LINE 2770
// MISSING LINE 2771
// MISSING LINE 2772
// MISSING LINE 2773
// MISSING LINE 2774
// MISSING LINE 2775
// MISSING LINE 2776
// MISSING LINE 2777
// MISSING LINE 2778
// MISSING LINE 2779
// MISSING LINE 2780
// MISSING LINE 2781
// MISSING LINE 2782
// MISSING LINE 2783
// MISSING LINE 2784
// MISSING LINE 2785
// MISSING LINE 2786
// MISSING LINE 2787
// MISSING LINE 2788
// MISSING LINE 2789
// MISSING LINE 2790
// MISSING LINE 2791
// MISSING LINE 2792
// MISSING LINE 2793
// MISSING LINE 2794
// MISSING LINE 2795
// MISSING LINE 2796
// MISSING LINE 2797
// MISSING LINE 2798
// MISSING LINE 2799
// MISSING LINE 2800
// MISSING LINE 2801
// MISSING LINE 2802
// MISSING LINE 2803
// MISSING LINE 2804
// MISSING LINE 2805
// MISSING LINE 2806
// MISSING LINE 2807
// MISSING LINE 2808
// MISSING LINE 2809
// MISSING LINE 2810
// MISSING LINE 2811
// MISSING LINE 2812
// MISSING LINE 2813
// MISSING LINE 2814
// MISSING LINE 2815
// MISSING LINE 2816
// MISSING LINE 2817
// MISSING LINE 2818
// MISSING LINE 2819
// MISSING LINE 2820
// MISSING LINE 2821
// MISSING LINE 2822
// MISSING LINE 2823
// MISSING LINE 2824
// MISSING LINE 2825
// MISSING LINE 2826
// MISSING LINE 2827
// MISSING LINE 2828
// MISSING LINE 2829
    hoje: nowInfo.displayDate,
    success: req.session.success || null,
    error: req.session.error || null
  });
});

// ─────────────────────────────────────────────────────────────
// 7. Admin API for Dynamic KPI Analytics & Filtering
// ─────────────────────────────────────────────────────────────
router.get('/admin/api/duplas-status', requireChecklistAdmin, (req, res) => {
  const date = (req.query.date && req.query.date !== 'todos' && req.query.date !== 'ciclo') ? req.query.date : null;
  const duplas = getDuplasStatusOverview(date);
  res.json({ success: true, duplas });
});

router.get('/admin/api/kpis', requireChecklistAdmin, (req, res) => {
  const { data_inicio, data_fim, setor, meta_id } = req.query;
  const metas = getChecklistMetas();
  const rawAuditorias = getChecklistAuditoriasCombined();

  let auditorias = rawAuditorias.map(a => {
    const c1 = resolveCanonicalAuditor(a.auditor1_username || a.auditor1_nome);
    const c2 = resolveCanonicalAuditor(a.auditor2_username || a.auditor2_nome);
    return {
      ...a,
      auditor1_nome: c1.name || a.auditor1_nome,
      auditor2_nome: c2.name || a.auditor2_nome,
      auditor_avaliador_nome: a.auditor_avaliador_nome ? (resolveCanonicalAuditor(a.auditor_avaliador_nome).name || a.auditor_avaliador_nome) : a.auditor_avaliador_nome
    };
  });

  if (data_inicio) {
    auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0,10) : '')) >= data_inicio);
  }
  if (data_fim) {
    auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0,10) : '')) <= data_fim);
  }
  if (setor && setor !== 'todos') {
    auditorias = auditorias.filter(a => a.setor === setor);
  }

// MISSING LINE 2871
// MISSING LINE 2872
// MISSING LINE 2873
// MISSING LINE 2874
// MISSING LINE 2875
// MISSING LINE 2876
// MISSING LINE 2877
// MISSING LINE 2878
// MISSING LINE 2879
// MISSING LINE 2880
// MISSING LINE 2881
// MISSING LINE 2882
// MISSING LINE 2883
// MISSING LINE 2884
      cor: m.cor,
      conforme: 0,
      nao_conforme: 0,
      nao_se_aplica: 0,
      avaliados: 0,
      taxa: 100.0
    };
  });

  const conformidadePorSetor = {};
  HOSPITAL_SETORES.forEach(s => {
    conformidadePorSetor[s] = { setor: s, totalAuditorias: 0, conforme: 0, nao_conforme: 0, nao_se_aplica: 0, somaTaxa: 0, taxaMedia: 0 };
  });

  const naoConformidadesPerguntas = {};

  auditoriasAtivas.forEach(a => {
    somaTaxa += (a.estatisticas?.taxaGeral || 0);
    totalConformes += (a.estatisticas?.totalConforme || 0);
    totalNaoConformes += (a.estatisticas?.totalNaoConforme || 0);
    totalNaoSeAplica += (a.estatisticas?.totalNaoSeAplica || 0);

    if (a.porMeta) {
      Object.keys(a.porMeta).forEach(mId => {
        if (conformidadePorMeta[mId]) {
          conformidadePorMeta[mId].conforme += a.porMeta[mId].conforme || 0;
          conformidadePorMeta[mId].nao_conforme += a.porMeta[mId].nao_conforme || 0;
          conformidadePorMeta[mId].nao_se_aplica += a.porMeta[mId].nao_se_aplica || 0;
        }
      });
    }

    const setKey = a.setor;
    if (!conformidadePorSetor[setKey]) {
      conformidadePorSetor[setKey] = { setor: setKey, totalAuditorias: 0, conforme: 0, nao_conforme: 0, nao_se_aplica: 0, somaTaxa: 0, taxaMedia: 0 };
    }
    conformidadePorSetor[setKey].totalAuditorias++;
    conformidadePorSetor[setKey].conforme += (a.estatisticas?.totalConforme || 0);
    conformidadePorSetor[setKey].nao_conforme += (a.estatisticas?.totalNaoConforme || 0);
    conformidadePorSetor[setKey].nao_se_aplica += (a.estatisticas?.totalNaoSeAplica || 0);
    conformidadePorSetor[setKey].somaTaxa += (a.estatisticas?.taxaGeral || 0);

    if (a.respostas) {
      Object.values(a.respostas).forEach(r => {
        if (r.valor === 'Não Conforme') {
          if (!naoConformidadesPerguntas[r.id]) {
            naoConformidadesPerguntas[r.id] = {
              id: r.id,
              metaCodigo: r.metaCodigo,
              numero: r.numero,
              texto: r.texto,
              count: 0
            };
          }
          naoConformidadesPerguntas[r.id].count++;
        }
// MISSING LINE 2941
// MISSING LINE 2942
// MISSING LINE 2943
// MISSING LINE 2944
  Object.values(conformidadePorMeta).forEach(m => {
    m.avaliados = m.conforme + m.nao_conforme;
    m.taxa = m.avaliados > 0 ? Number(((m.conforme / m.avaliados) * 100).toFixed(1)) : 100.0;
  });

    totalAuditorias,
    totalEmAndamento,
    taxaGeral,
    totalConformes,
    totalNaoConformes,
    totalNaoSeAplica,
    conformidadePorMeta: Object.values(conformidadePorMeta),
    rankingSetores,
    topNaoConformidades,
    auditorias: auditorias.map(a => {
      const isInactive = a.status === 'inativo';

  let somaTaxasDashboard = 0;
  let metasValidasDashboard = 0;
  Object.values(conformidadePorMeta).forEach(m => {
    if(m.avaliados > 0) {
// MISSING LINE 2966
// MISSING LINE 2967
// MISSING LINE 2968
// MISSING LINE 2969
// MISSING LINE 2970
// MISSING LINE 2971
// MISSING LINE 2972
// MISSING LINE 2973
// MISSING LINE 2974
// MISSING LINE 2975
// MISSING LINE 2976
// MISSING LINE 2977
// MISSING LINE 2978
// MISSING LINE 2979
// MISSING LINE 2980
// MISSING LINE 2981
// MISSING LINE 2982
// MISSING LINE 2983
// MISSING LINE 2984
// MISSING LINE 2985
// MISSING LINE 2986
// MISSING LINE 2987
// MISSING LINE 2988
// MISSING LINE 2989
// MISSING LINE 2990
// MISSING LINE 2991
// MISSING LINE 2992
// MISSING LINE 2993
// MISSING LINE 2994
// MISSING LINE 2995
// MISSING LINE 2996
// MISSING LINE 2997
// MISSING LINE 2998
// MISSING LINE 2999
// MISSING LINE 3000
// MISSING LINE 3001
// MISSING LINE 3002
// MISSING LINE 3003
// MISSING LINE 3004
        totalConforme++;
        mConforme++;
      } else if (val === 'Não Conforme') {
        totalNaoConforme++;
        mNaoConforme++;
      } else {
        totalNaoSeAplica++;
        mNaoSeAplica++;
      }

      respostasFormatadas[q.id] = {
        id: q.id,
        metaId: meta.id,
        metaCodigo: meta.codigo,
        numero: q.numero,
        numeroGlobal: q.numeroGlobal,
        texto: q.texto,
        valor: val,
        observacao: (obs || '').trim()
      };
    });

    const mAvaliados = mConforme + mNaoConforme;
    const mTaxa = mAvaliados > 0 ? Number(((mConforme / mAvaliados) * 100).toFixed(1)) : 100.0;

    porMeta[meta.id] = {
      metaId: meta.id,
      codigo: meta.codigo,
      titulo: meta.titulo,
      total: meta.perguntas.length,
      conforme: mConforme,
      nao_conforme: mNaoConforme,
      nao_se_aplica: mNaoSeAplica,
      avaliados: mAvaliados,
      taxa_conformidade: mTaxa
    };
  });

  const totalAvaliados = totalConforme + totalNaoConforme;
  const taxaGeral = totalAvaliados > 0 ? Number(((totalConforme / totalAvaliados) * 100).toFixed(1)) : 0;

  const oldAudit = JSON.parse(JSON.stringify(audit));
  if (targetSetor) audit.setor = targetSetor;
  audit.paciente = {
    prontuario: (paciente_prontuario !== undefined ? paciente_prontuario : (audit.paciente?.prontuario || '')).trim(),
    nome: (paciente_nome !== undefined ? paciente_nome : (audit.paciente?.nome || '')).trim(),
    nascimento: (paciente_nascimento !== undefined ? paciente_nascimento : (audit.paciente?.nascimento || '')).trim(),
    leito: (paciente_leito !== undefined ? paciente_leito : (audit.paciente?.leito || '')).trim()
  };
  audit.paciente_nome = audit.paciente.nome;
  audit.paciente_prontuario = audit.paciente.prontuario;
  audit.paciente_leito = audit.paciente.leito;
  audit.observacoes_gerais = (observacoes_gerais !== undefined ? observacoes_gerais : (audit.observacoes_gerais || '')).trim();
  audit.respostas = respostasFormatadas;
  audit.estatisticas = {
    totalPerguntas,
    totalConforme,
    totalNaoConforme,
    totalNaoSeAplica,
    totalAvaliados,
    taxaGeral
  };
  audit.porMeta = porMeta;
  audit.editado_em = new Date().toISOString();
  audit.editado_por = {
    username: currentUser || 'admin',
    nome: currentName || 'Administrador',
    isAdmin
  };

  auditorias[index] = audit;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'EDICAO_AUDITORIA',
    tipo: 'EDICAO',
    audit_id: id,
    editado_por: `${currentName} (${currentUser})`,
    isAdmin,
    setor: audit.setor,
    paciente_anterior: oldAudit.paciente,

  if (index === -1) {
    req.session.error = 'Registro de auditoria não encontrado.';
    return res.redirect(`${basePath}/admin`);
  }

  const deleted = auditorias.splice(index, 1)[0];
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'EXCLUSAO_AUDITORIA',
    tipo: 'ADMIN_EXCLUSAO',
    audit_id: deleted.id,
    setor: deleted.setor,
    auditor_avaliador: deleted.auditor_avaliador_nome || deleted.auditor1_nome,
    motivo: `Auditoria excluída pelo administrador (${req.session.checklist_name || req.session.user?.displayName || 'Admin'}).`,
    ip_origem: getClientIp(req)
  });

  req.session.success = `Auditoria do setor "${deleted.setor}" (${deleted.data_formatada || deleted.data}) excluída com sucesso.`;
  res.redirect(`${basePath}/admin`);
});

// ─────────────────────────────────────────────────────────────
// 9.1 Admin Toggle Status (Inativar / Reativar Auditoria)
// MISSING LINE 3111
// MISSING LINE 3112
// MISSING LINE 3113
// MISSING LINE 3114

  if (!audit) {
    req.session.error = 'Registro de auditoria não encontrado.';
    return res.redirect(`${basePath}/admin`);
  }

  audit.status = audit.status === 'inativo' ? 'ativo' : 'inativo';
  audit.inativado_em = audit.status === 'inativo' ? new Date().toISOString() : null;
  audit.inativado_por = audit.status === 'inativo' ? (req.session.checklist_name || req.session.user?.displayName || 'Admin NQSP/TI') : null;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'STATUS_ALTERADO',
    tipo: audit.status === 'inativo' ? 'INATIVACAO' : 'REATIVACAO',
    audit_id: audit.id,
    setor: audit.setor,
    auditor_avaliador: audit.auditor_avaliador_nome || audit.auditor1_nome,
    motivo: `Auditoria marcada como ${audit.status} por ${req.session.checklist_name || req.session.user?.displayName || 'Admin'}.`,
    ip_origem: getClientIp(req)
  });

// MISSING LINE 3136
// MISSING LINE 3137
// MISSING LINE 3138
// MISSING LINE 3139
// MISSING LINE 3140
// MISSING LINE 3141
// MISSING LINE 3142
// MISSING LINE 3143
// MISSING LINE 3144
  audit.status = audit.status === 'inativo' ? 'ativo' : 'inativo';
  audit.inativado_em = audit.status === 'inativo' ? new Date().toISOString() : null;
  audit.inativado_por = audit.status === 'inativo' ? (req.session.checklist_name || req.session.user?.displayName || 'Admin NQSP/TI') : null;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'STATUS_ALTERADO',
    tipo: audit.status === 'inativo' ? 'INATIVACAO' : 'REATIVACAO',
    audit_id: audit.id,
    setor: audit.setor,
    auditor_avaliador: audit.auditor_avaliador_nome || audit.auditor1_nome,
    motivo: `Auditoria marcada como ${audit.status} por ${req.session.checklist_name || req.session.user?.displayName || 'Admin'}.`,
    ip_origem: getClientIp(req)
  });

  const msg = audit.status === 'inativo'
    ? `Auditoria do setor "${audit.setor}" foi INATIVADA com sucesso. O setor está liberado para novo preenchimento.`
    : `Auditoria do setor "${audit.setor}" foi REATIVADA com sucesso.`;
  req.session.success = msg;
  res.redirect(`${basePath}/admin`);
});

// ─────────────────────────────────────────────────────────────
// 9.2 Admin Consultar Logs de Auditoria (Análise Futura)
// ─────────────────────────────────────────────────────────────
router.get('/admin/api/logs', requireChecklistAdmin, (req, res) => {
  const logs = getChecklistAuditLogs();
  res.json({ success: true, logs });
});

// ─────────────────────────────────────────────────────────────
// 10. Admin Export Excel (.xlsx)
// ─────────────────────────────────────────────────────────────
router.get('/admin/export/excel', requireChecklistAdmin, async (req, res) => {
  try {
    const auditorias = getChecklistAuditorias();
    const metas = getChecklistMetas();
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Hospital Regional Menino Jesus - Oriximiná - NQSP / TI';
    wb.created = new Date();

// MISSING LINE 3186
// MISSING LINE 3187
// MISSING LINE 3188
// MISSING LINE 3189
      { header: 'Hora', key: 'hora', width: 10 },
      { header: 'Setor Auditado', key: 'setor', width: 30 },
      { header: 'Auditor 1 (Login)', key: 'auditor1', width: 22 },
      { header: 'Auditor 2 (Dupla)', key: 'auditor2', width: 25 },
      { header: 'Prontuário', key: 'prontuario', width: 15 },
      { header: 'Paciente', key: 'paciente', width: 28 },
      { header: 'Leito', key: 'leito', width: 12 },
      { header: 'Conforme', key: 'conforme', width: 12 },
      { header: 'Não Conforme', key: 'nao_conforme', width: 14 },
      { header: 'Não se Aplica', key: 'nao_se_aplica', width: 14 },
      { header: 'Taxa Conformidade (%)', key: 'taxa', width: 22 },
      { header: 'Observações Gerais', key: 'obs', width: 40 }
    ];

    wsResumo.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsResumo.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E8449' } };
    wsResumo.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };

    auditorias.forEach(a => {
      wsResumo.addRow({
        id: a.id,
        data: a.data_formatada || a.data,
        hora: a.hora,
        setor: a.setor,
        auditor1: `${a.auditor1_nome} (${a.auditor1_username})`,
        auditor2: a.auditor2_nome,
        prontuario: a.paciente?.prontuario || '-',
        paciente: a.paciente?.nome || '-',
        leito: a.paciente?.leito || '-',
        conforme: a.estatisticas?.totalConforme || 0,
      { header: 'Não Conforme', key: 'nao_conforme', width: 14 },
      { header: 'Não se Aplica', key: 'nao_se_aplica', width: 14 },
      { header: 'Taxa Conformidade (%)', key: 'taxa', width: 22 },
      { header: 'Observações Gerais', key: 'obs', width: 40 }
    ];

    wsResumo.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsResumo.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E8449' } };
    wsResumo.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };
    wsResumo.autoFilter = { from: 'A1', to: 'L1' };

    auditorias.forEach(a => {
      wsResumo.addRow({
        id: a.id,
        data: a.data_formatada || a.data,
        hora: a.hora,
        setor: a.setor,
        auditor1: `${a.auditor1_nome} (${a.auditor1_username})`,
        auditor2: a.auditor2_nome,
        prontuario: a.paciente?.prontuario || '-',
        paciente: a.paciente?.nome || '-',
        leito: a.paciente?.leito || '-',
        conforme: a.estatisticas?.totalConforme || 0,
        nao_conforme: a.estatisticas?.totalNaoConforme || 0,
        nao_se_aplica: a.estatisticas?.totalNaoSeAplica || 0,
        taxa: `${a.estatisticas?.taxaGeral || 0}%`,
        obs: a.observacoes_gerais || '-'
      });
    });

    const wsMetas = wb.addWorksheet('Desempenho por Meta');
    wsMetas.columns = [
      { header: 'Código Meta', key: 'codigo', width: 14 },
      { header: 'Título da Meta', key: 'titulo', width: 45 },
      { header: 'Total Perguntas', key: 'total', width: 16 },
      { header: 'Conformes', key: 'conforme', width: 14 },
      { header: 'Não Conformes', key: 'nao_conforme', width: 16 },
      { header: 'Não se Aplica', key: 'nao_se_aplica', width: 16 },
      { header: 'Taxa Média Conformidade (%)', key: 'taxa', width: 28 }
    ];

    wsMetas.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsMetas.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5C33' } };
    wsMetas.autoFilter = { from: 'A1', to: 'G1' };

    let sumConf = 0;
    let sumNaoConf = 0;
    let sumNA = 0;
    let sumTaxa = 0;
    let countMetasValidas = 0;

    metas.forEach(m => {
      let mConf = 0;
      let mNaoConf = 0;
      let mNA = 0;
      auditorias.forEach(a => {
        if (a.porMeta && a.porMeta[m.id]) {
          mConf += a.porMeta[m.id].conforme || 0;
          mNaoConf += a.porMeta[m.id].nao_conforme || 0;
          mNA += a.porMeta[m.id].nao_se_aplica || 0;
        }
      });
      const avaliados = mConf + mNaoConf;
      const taxa = avaliados > 0 ? Number(((mConf / avaliados) * 100).toFixed(2)) : 100.0;

      sumConf += mConf;
      sumNaoConf += mNaoConf;
      sumNA += mNA;
      if (avaliados > 0) {
        sumTaxa += taxa;
        countMetasValidas++;
      }

      wsMetas.addRow({
        codigo: m.codigo,
        titulo: m.titulo,
        total: m.perguntas.length,
        conforme: mConf,
        nao_conforme: mNaoConf,
        nao_se_aplica: mNA,
        taxa: `${taxa}%`
// MISSING LINE 3301
// MISSING LINE 3302
// MISSING LINE 3303
// MISSING LINE 3304
// MISSING LINE 3305
// MISSING LINE 3306
// MISSING LINE 3307
// MISSING LINE 3308
// MISSING LINE 3309
// MISSING LINE 3310
// MISSING LINE 3311
// MISSING LINE 3312
// MISSING LINE 3313
// MISSING LINE 3314
// MISSING LINE 3315
// MISSING LINE 3316
// MISSING LINE 3317
// MISSING LINE 3318
// MISSING LINE 3319
const nextNum = duplas.length > 0 ? Math.max(...duplas.map(d => d.numero || 0)) + 1 : 1;
const newDupla = {
id: 'dupla_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
numero: nextNum,
nome: nome.trim(),
membro1: {
username: c1.username,
name: c1.name
},
membro2: {
username: c2.username,
name: c2.name
},
setores: Array.isArray(setores) ? setores : [],
ativo: true,
created_at: new Date().toISOString()
};

duplas.push(newDupla);
saveChecklistDuplasConfig(duplas);

// MISSING LINE 3341
// MISSING LINE 3342
// MISSING LINE 3343
// MISSING LINE 3344
// MISSING LINE 3345
// MISSING LINE 3346
// MISSING LINE 3347
// MISSING LINE 3348
// MISSING LINE 3349
// MISSING LINE 3350
// MISSING LINE 3351
// MISSING LINE 3352
// MISSING LINE 3353
// MISSING LINE 3354
// MISSING LINE 3355
// MISSING LINE 3356
// MISSING LINE 3357
// MISSING LINE 3358
// MISSING LINE 3359
conforme: mConforme,
nao_conforme: mNaoConforme,
nao_se_aplica: mNaoSeAplica,
avaliados: mAvaliados,
taxa_conformidade: mTaxa
};
// MISSING LINE 3366
// MISSING LINE 3367
// MISSING LINE 3368
// MISSING LINE 3369
// MISSING LINE 3370
// MISSING LINE 3371
// MISSING LINE 3372
// MISSING LINE 3373
// MISSING LINE 3374
// MISSING LINE 3375
// MISSING LINE 3376
router.post('/api/auditoria/:id/editar', (req, res) => {
  const id = req.params.id;
  const auditorias = getChecklistAuditorias();
  const index = auditorias.findIndex(a => a.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  }

  const audit = auditorias[index];
  const isAdmin = isChecklistAdmin(req);
  const currentUser = req.session.checklist_user;
  const currentName = req.session.checklist_name || currentUser;
  const currentDupla = req.session.checklist_dupla;
  const isMine = currentUser && isAuditOfDupla(audit, currentUser, currentDupla);

  if (!isAdmin && !isMine) {
    return res.status(403).json({ success: false, error: 'Você só pode editar auditorias realizadas pela sua própria dupla.' });
  }
username: currentUser || 'admin',
nome: currentName || 'Administrador',
isAdmin
};

auditorias[index] = audit;
// MISSING LINE 3401
// MISSING LINE 3402
// MISSING LINE 3403
// MISSING LINE 3404
// MISSING LINE 3405
// MISSING LINE 3406
// MISSING LINE 3407
// MISSING LINE 3408
// MISSING LINE 3409
try {
saveChecklistAuditorias([]);
saveChecklistSessions({});
writeJSON(CHECKLIST_AUDIT_LOG_PATH, []);
writeJSON(CHECKLIST_IP_SESSIONS_PATH, {});
        const prodDuplasPath = path.join(DATA_DIR, 'checklist_duplas.json');
    }
  }

  const metas = getChecklistMetas();
  const respMap = respostas || audit.respostas || {};
  let totalPerguntas = 0;
  let totalConforme = 0;
  let totalNaoConforme = 0;
  let totalNaoSeAplica = 0;
  const porMeta = {};
  const respostasFormatadas = {};

  metas.forEach(meta => {
    let mConforme = 0;
    let mNaoConforme = 0;
    let mNaoSeAplica = 0;

    meta.perguntas.forEach(q => {
      totalPerguntas++;
      const prevQ = audit.respostas && audit.respostas[q.id];
      const raw = respMap[q.id] || prevQ;
      const val = (typeof raw === 'object' ? raw?.valor : raw) || prevQ?.valor || 'Não se Aplica';
      const obs = (typeof raw === 'object' ? raw?.observacao : '') || prevQ?.observacao || '';

      if (val === 'Conforme') {
        totalConforme++;
        mConforme++;
      } else if (val === 'Não Conforme') {
        totalNaoConforme++;
        mNaoConforme++;
      } else {
        totalNaoSeAplica++;
        mNaoSeAplica++;
      }

      respostasFormatadas[q.id] = {
        id: q.id,
        metaId: meta.id,
        metaCodigo: meta.codigo,
        numero: q.numero,
        numeroGlobal: q.numeroGlobal,
        texto: q.texto,
        valor: val,
        observacao: (obs || '').trim()
      username: c1.username,
      name: c1.name
logChecklistEvent({
evento: 'CRIACAO_DUPLA_CONFIG',
tipo: 'CONFIG_DUPLA',
admin: req.session.checklist_user,
// MISSING LINE 3466
// MISSING LINE 3467
// MISSING LINE 3468
// MISSING LINE 3469
// MISSING LINE 3470
// MISSING LINE 3471
// MISSING LINE 3472
// MISSING LINE 3473
// MISSING LINE 3474
// MISSING LINE 3475
// MISSING LINE 3476
// MISSING LINE 3477
// MISSING LINE 3478
// MISSING LINE 3479
// MISSING LINE 3480
// MISSING LINE 3481
// MISSING LINE 3482
// MISSING LINE 3483
// MISSING LINE 3484
// MISSING LINE 3485
// MISSING LINE 3486
// MISSING LINE 3487
// MISSING LINE 3488
// MISSING LINE 3489
// MISSING LINE 3490
// MISSING LINE 3491
// MISSING LINE 3492
// MISSING LINE 3493
// MISSING LINE 3494
// MISSING LINE 3495
// MISSING LINE 3496
// MISSING LINE 3497
// MISSING LINE 3498
// MISSING LINE 3499
total: meta.perguntas.length,
conforme: mConforme,
nao_conforme: mNaoConforme,
nao_se_aplica: mNaoSeAplica,
avaliados: mAvaliados,
taxa_conformidade: mTaxa
    username: currentUser || 'admin',
    nome: currentName || 'Administrador',
    isAdmin
  };

  auditorias[index] = audit;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'EDICAO_AUDITORIA',
    tipo: 'EDICAO',
    audit_id: id,
    editado_por: `${currentName} (${currentUser})`,
    isAdmin,
    setor: audit.setor,
    paciente_anterior: oldAudit.paciente,
    paciente_novo: audit.paciente,
    taxa_anterior: oldAudit.estatisticas?.taxaGeral,
    taxa_nova: taxaGeral
  });
// MISSING LINE 3526
// MISSING LINE 3527
// MISSING LINE 3528
// MISSING LINE 3529
// MISSING LINE 3530
// MISSING LINE 3531
// MISSING LINE 3532
// MISSING LINE 3533
// MISSING LINE 3534
// MISSING LINE 3535
// MISSING LINE 3536
// MISSING LINE 3537
// MISSING LINE 3538
// MISSING LINE 3539
// MISSING LINE 3540
// MISSING LINE 3541
// MISSING LINE 3542
// MISSING LINE 3543
// MISSING LINE 3544
// MISSING LINE 3545
// MISSING LINE 3546
// MISSING LINE 3547
// MISSING LINE 3548
// MISSING LINE 3549
// MISSING LINE 3550
// MISSING LINE 3551
// MISSING LINE 3552
// MISSING LINE 3553
// MISSING LINE 3554
// MISSING LINE 3555
// MISSING LINE 3556
// MISSING LINE 3557
// MISSING LINE 3558
// MISSING LINE 3559
// MISSING LINE 3560
// MISSING LINE 3561
// MISSING LINE 3562
// MISSING LINE 3563
// MISSING LINE 3564
// MISSING LINE 3565
// MISSING LINE 3566
// MISSING LINE 3567
// MISSING LINE 3568
// MISSING LINE 3569
// MISSING LINE 3570
// MISSING LINE 3571
// MISSING LINE 3572
// MISSING LINE 3573
// MISSING LINE 3574
// MISSING LINE 3575
// MISSING LINE 3576
// MISSING LINE 3577
// MISSING LINE 3578
// MISSING LINE 3579
// MISSING LINE 3580
// MISSING LINE 3581
// MISSING LINE 3582
// MISSING LINE 3583
// MISSING LINE 3584
// MISSING LINE 3585
// MISSING LINE 3586
// MISSING LINE 3587
// MISSING LINE 3588
// MISSING LINE 3589
// MISSING LINE 3590
// MISSING LINE 3591
// MISSING LINE 3592
// MISSING LINE 3593
// MISSING LINE 3594
// MISSING LINE 3595
// MISSING LINE 3596
// MISSING LINE 3597
// MISSING LINE 3598
// MISSING LINE 3599
// MISSING LINE 3600
// MISSING LINE 3601
// MISSING LINE 3602
// MISSING LINE 3603
// MISSING LINE 3604
// MISSING LINE 3605
// MISSING LINE 3606
// MISSING LINE 3607
// MISSING LINE 3608
// MISSING LINE 3609
// MISSING LINE 3610
// MISSING LINE 3611
// MISSING LINE 3612
// MISSING LINE 3613
// MISSING LINE 3614
// MISSING LINE 3615
// MISSING LINE 3616
// MISSING LINE 3617
// MISSING LINE 3618
// MISSING LINE 3619
// MISSING LINE 3620
// MISSING LINE 3621
// MISSING LINE 3622
// MISSING LINE 3623
// MISSING LINE 3624
// MISSING LINE 3625
// MISSING LINE 3626
// MISSING LINE 3627
// MISSING LINE 3628
// MISSING LINE 3629
// MISSING LINE 3630
// MISSING LINE 3631
// MISSING LINE 3632
// MISSING LINE 3633
// MISSING LINE 3634
// MISSING LINE 3635
// MISSING LINE 3636
// MISSING LINE 3637
// MISSING LINE 3638
// MISSING LINE 3639
// MISSING LINE 3640
// MISSING LINE 3641
// MISSING LINE 3642
// MISSING LINE 3643
// MISSING LINE 3644
// MISSING LINE 3645
// MISSING LINE 3646
// MISSING LINE 3647
// MISSING LINE 3648
// MISSING LINE 3649
// MISSING LINE 3650
// MISSING LINE 3651
// MISSING LINE 3652
// MISSING LINE 3653
// MISSING LINE 3654
// MISSING LINE 3655
// MISSING LINE 3656
// MISSING LINE 3657
// MISSING LINE 3658
// MISSING LINE 3659
// MISSING LINE 3660
// MISSING LINE 3661
// MISSING LINE 3662
// MISSING LINE 3663
// MISSING LINE 3664
// MISSING LINE 3665
// MISSING LINE 3666
// MISSING LINE 3667
// MISSING LINE 3668
// MISSING LINE 3669
// MISSING LINE 3670
// MISSING LINE 3671
// MISSING LINE 3672
// MISSING LINE 3673
// MISSING LINE 3674
// MISSING LINE 3675
// MISSING LINE 3676
// MISSING LINE 3677
// MISSING LINE 3678
// MISSING LINE 3679
// MISSING LINE 3680
// MISSING LINE 3681
// MISSING LINE 3682
// MISSING LINE 3683
// MISSING LINE 3684
// MISSING LINE 3685
// MISSING LINE 3686
// MISSING LINE 3687
// MISSING LINE 3688
// MISSING LINE 3689
// MISSING LINE 3690
// MISSING LINE 3691
// MISSING LINE 3692
// MISSING LINE 3693
// MISSING LINE 3694
// MISSING LINE 3695
// MISSING LINE 3696
// MISSING LINE 3697
// MISSING LINE 3698
// MISSING LINE 3699
// MISSING LINE 3700
// MISSING LINE 3701
// MISSING LINE 3702
// MISSING LINE 3703
// MISSING LINE 3704
// MISSING LINE 3705
// MISSING LINE 3706
// MISSING LINE 3707
// MISSING LINE 3708
// MISSING LINE 3709
d.updated_at = new Date().toISOString();

duplas[index] = d;
saveChecklistDuplasConfig(duplas);

logChecklistEvent({
// MISSING LINE 3716
// MISSING LINE 3717
// MISSING LINE 3718
// MISSING LINE 3719
// MISSING LINE 3720
// MISSING LINE 3721
// MISSING LINE 3722
// MISSING LINE 3723
// MISSING LINE 3724
// MISSING LINE 3725
// MISSING LINE 3726
// MISSING LINE 3727
// MISSING LINE 3728
// MISSING LINE 3729
// MISSING LINE 3730
// MISSING LINE 3731
// MISSING LINE 3732
// MISSING LINE 3733
// MISSING LINE 3734
// MISSING LINE 3735
// MISSING LINE 3736
// MISSING LINE 3737
// MISSING LINE 3738
// MISSING LINE 3739
// MISSING LINE 3740
// MISSING LINE 3741
// MISSING LINE 3742
// MISSING LINE 3743
// MISSING LINE 3744
// MISSING LINE 3745
// MISSING LINE 3746
// MISSING LINE 3747
// MISSING LINE 3748
// MISSING LINE 3749
// MISSING LINE 3750
// MISSING LINE 3751
// MISSING LINE 3752
// MISSING LINE 3753
// MISSING LINE 3754
// MISSING LINE 3755
// MISSING LINE 3756
// MISSING LINE 3757
// MISSING LINE 3758
// MISSING LINE 3759
// MISSING LINE 3760
// MISSING LINE 3761
// MISSING LINE 3762
// MISSING LINE 3763
// MISSING LINE 3764
// MISSING LINE 3765
// MISSING LINE 3766
// MISSING LINE 3767
// MISSING LINE 3768
// MISSING LINE 3769
// MISSING LINE 3770
// MISSING LINE 3771
// MISSING LINE 3772
// MISSING LINE 3773
// MISSING LINE 3774
// MISSING LINE 3775
// MISSING LINE 3776
// MISSING LINE 3777
// MISSING LINE 3778
// MISSING LINE 3779
// MISSING LINE 3780
// MISSING LINE 3781
// MISSING LINE 3782
// MISSING LINE 3783
// MISSING LINE 3784
// MISSING LINE 3785
// MISSING LINE 3786
// MISSING LINE 3787
// MISSING LINE 3788
// MISSING LINE 3789
// MISSING LINE 3790
// MISSING LINE 3791
// MISSING LINE 3792
// MISSING LINE 3793
// MISSING LINE 3794
// MISSING LINE 3795
// MISSING LINE 3796
// MISSING LINE 3797
// MISSING LINE 3798
// MISSING LINE 3799
// MISSING LINE 3800
// MISSING LINE 3801
// MISSING LINE 3802
// MISSING LINE 3803
// MISSING LINE 3804
// MISSING LINE 3805
// MISSING LINE 3806
// MISSING LINE 3807
// MISSING LINE 3808
// MISSING LINE 3809
// MISSING LINE 3810
// MISSING LINE 3811
// MISSING LINE 3812
// MISSING LINE 3813
// MISSING LINE 3814
// MISSING LINE 3815
// MISSING LINE 3816
// MISSING LINE 3817
// MISSING LINE 3818
// MISSING LINE 3819
// MISSING LINE 3820
// MISSING LINE 3821
// MISSING LINE 3822
// MISSING LINE 3823
// MISSING LINE 3824
// MISSING LINE 3825
// MISSING LINE 3826
// MISSING LINE 3827
// MISSING LINE 3828
// MISSING LINE 3829
// MISSING LINE 3830
// MISSING LINE 3831
// MISSING LINE 3832
// MISSING LINE 3833
// MISSING LINE 3834
// MISSING LINE 3835
// MISSING LINE 3836
// MISSING LINE 3837
// MISSING LINE 3838
// MISSING LINE 3839
// MISSING LINE 3840
// MISSING LINE 3841
// MISSING LINE 3842
// MISSING LINE 3843
// MISSING LINE 3844
// MISSING LINE 3845
// MISSING LINE 3846
// MISSING LINE 3847
// MISSING LINE 3848
// MISSING LINE 3849
// MISSING LINE 3850
// MISSING LINE 3851
// MISSING LINE 3852
// MISSING LINE 3853
// MISSING LINE 3854
// MISSING LINE 3855
// MISSING LINE 3856
// MISSING LINE 3857
// MISSING LINE 3858
// MISSING LINE 3859
// MISSING LINE 3860
// MISSING LINE 3861
// MISSING LINE 3862
// MISSING LINE 3863
// MISSING LINE 3864
// MISSING LINE 3865
// MISSING LINE 3866
// MISSING LINE 3867
// MISSING LINE 3868
// MISSING LINE 3869
// MISSING LINE 3870
// MISSING LINE 3871
// MISSING LINE 3872
// MISSING LINE 3873
// MISSING LINE 3874
// 14. API: Gestão de Ciclos (Reset Mensal)
// ─────────────────────────────────────────────────────────────
router.post('/admin/api/fechar-ciclo', requireChecklistAdmin, (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    const archiveDir = path.join(__dirname, '../data/archive');
    if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });

    const now = new Date();
    const ts = now.toISOString().replace(/[:.]/g, '-');
    const cycleName = ts;

    // Backup Auditorias
    const fileAudits = path.join(__dirname, '../data/checklist_seguranca.json');
    if (fs.existsSync(fileAudits)) {
      const archAudits = path.join(archiveDir, `checklist_seguranca_${cycleName}.json`);
      fs.copyFileSync(fileAudits, archAudits);
      fs.writeFileSync(fileAudits, '[]', 'utf8');
    }

    // Backup Sessions (Rascunhos)
    const fileSessions = path.join(__dirname, '../data/checklist_sessions.json');
    if (fs.existsSync(fileSessions)) {
      const archSessions = path.join(archiveDir, `checklist_sessions_${cycleName}.json`);
      fs.copyFileSync(fileSessions, archSessions);
      fs.writeFileSync(fileSessions, '{}', 'utf8');
    }

    // Backup Duplas (opcional, manter o historico de quem era a dupla naquele mes)
    const fileDuplas = path.join(__dirname, '../data/checklist_duplas.json');
    if (fs.existsSync(fileDuplas)) {
      const archDuplas = path.join(archiveDir, `checklist_duplas_${cycleName}.json`);
      fs.copyFileSync(fileDuplas, archDuplas);
      // Se desejar resetar as duplas tbm (excluir as configuracoes)
      fs.writeFileSync(fileDuplas, '[]', 'utf8');
    }

    res.json({ success: true, message: 'Ciclo fechado com sucesso. Dados arquivados e zerados.' });
  } catch (err) {
