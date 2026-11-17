const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const dbAdapter = require('../utils/dbAdapter');

const DATA_DIR = path.join(__dirname, '..', 'data');
const QUIZ_SCORES_PATH = path.join(DATA_DIR, 'quiz_scores.json');

function readJSON(filePath, defaultVal = []) {
  return dbAdapter.readJSON(filePath, defaultVal);
}

function writeJSON(filePath, data) {
  return dbAdapter.writeJSON(filePath, data);
}

// SSE Clients for real-time scoreboard
const sseClients = new Set();

function getRankingSnapshot(limit = 50) {
  const safeLimit = Math.min(Math.max(1, Number.isFinite(limit) ? limit : 50), 200);
  const scores = readJSON(QUIZ_SCORES_PATH, []);

  // ranking: sorted by score desc, time_seconds asc, id asc
  const sorted = [...scores].sort((a, b) => {
    const scoreA = Number(a.score) || 0;
    const scoreB = Number(b.score) || 0;
    if (scoreB !== scoreA) return scoreB - scoreA;
    const timeA = Number(a.time_seconds) || 0;
    const timeB = Number(b.time_seconds) || 0;
    if (timeA !== timeB) return timeA - timeB;
    return new Date(a.created_at || 0) - new Date(b.created_at || 0);
  });

  const ranking = sorted.slice(0, safeLimit);

  // sectorStats: grouped by sector
  const sectorMap = new Map();
  for (const s of scores) {
    const sec = s.sector || 'Geral';
    if (!sectorMap.has(sec)) {
      sectorMap.set(sec, { sector: sec, participants: 0, total_score: 0, top_score: 0 });
    }
    const stat = sectorMap.get(sec);
    stat.participants++;
    const sc = Number(s.score) || 0;
    stat.total_score += sc;
    if (sc > stat.top_score) stat.top_score = sc;
  }
  const sectorStats = Array.from(sectorMap.values()).map(s => ({
    sector: s.sector,
    participants: s.participants,
    avg_score: s.participants > 0 ? Math.round(s.total_score / s.participants) : 0,
    top_score: s.top_score
  })).sort((a, b) => b.avg_score - a.avg_score || b.top_score - a.top_score);

  // summary
  const totalGames = scores.length;
  const topScore = scores.reduce((max, s) => Math.max(max, Number(s.score) || 0), 0);
  const avgScore = totalGames > 0 ? Math.round(scores.reduce((sum, s) => sum + (Number(s.score) || 0), 0) / totalGames) : 0;
  const lastPlayedAt = scores.length > 0 ? scores[scores.length - 1].created_at : null;

  const summary = {
    totalGames,
    avgScore,
    topScore,
    lastPlayedAt
  };

  // recentGames
  const recentGames = [...scores].reverse().slice(0, 6);

  return {
    ranking,
    sectorStats,
    summary,
    recentGames,
    updatedAt: new Date().toISOString()
  };
}

function broadcastRankingUpdate() {
  if (sseClients.size === 0) return;
  const payload = JSON.stringify(getRankingSnapshot(50));
  const message = `event: ranking\ndata: ${payload}\n\n`;
  for (const clientRes of sseClients) {
    try {
      clientRes.write(message);
    } catch {
      sseClients.delete(clientRes);
    }
  }
}

// Keepalive heartbeat for SSE (every 20s)
const sseHeartbeat = setInterval(() => {
  for (const clientRes of sseClients) {
    try {
      clientRes.write(': keepalive\n\n');
    } catch {
      sseClients.delete(clientRes);
    }
  }
}, 20000);
sseHeartbeat.unref();

// Static Assets Directory
const publicDir = path.join(__dirname, '..', 'public', 'quiz-seguranca');

// Static assets (css, js, etc.)
router.use(express.static(publicDir));

// Main Game Page
router.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Scoreboard Page
router.get(['/pontuacao', '/pontuação'], (req, res) => {
  res.sendFile(path.join(publicDir, 'pontuacao.html'));
});

// API: Get Leaderboard Snapshot
router.get('/api/ranking', (req, res) => {
  const rawLimit = parseInt(req.query.limit || '20', 10);
  const snapshot = getRankingSnapshot(rawLimit);
  res.json(snapshot);
});

// API: SSE Live Ranking Stream
router.get('/api/ranking/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write(`retry: 3000\n`);
  res.write(`event: ranking\ndata: ${JSON.stringify(getRankingSnapshot(50))}\n\n`);

  sseClients.add(res);
  const cleanup = () => sseClients.delete(res);
  req.on('close', cleanup);
  res.on('error', cleanup);
});

// API: Save Game Score
router.post('/api/score', (req, res) => {
  try {
    const data = req.body || {};
    const name = (data.name || 'Anônimo').trim().substring(0, 50) || 'Anônimo';
    const sector = (data.sector || 'Geral').trim().substring(0, 50) || 'Geral';
    const participantType = (data.participantType || 'colaborador').trim().substring(0, 30);
    const stage = (data.stage || 'internacao').trim().substring(0, 30);
    const bed = (data.bed || '').trim().substring(0, 50);
    const score = Math.max(0, parseInt(data.score, 10) || 0);
    const correctCount = Math.max(0, parseInt(data.correctCount, 10) || 0);
    const totalCount = Math.max(0, parseInt(data.totalCount, 10) || 0);
    const timeSeconds = Math.max(1, parseInt(data.timeSeconds, 10) || 1);

    const scores = readJSON(QUIZ_SCORES_PATH, []);
    const newRecord = {
      id: scores.length > 0 ? (scores[scores.length - 1].id || 0) + 1 : 1,
      name,
      sector,
      participant_type: participantType,
      stage,
      bed,
      score,
      correct_count: correctCount,
      total_count: totalCount,
      time_seconds: timeSeconds,
      created_at: new Date().toISOString()
    };
    scores.push(newRecord);
    writeJSON(QUIZ_SCORES_PATH, scores);

    const rankHigher = scores.filter(s => {
      const sScore = Number(s.score) || 0;
      const sTime = Number(s.time_seconds) || 0;
      return sScore > score || (sScore === score && sTime < timeSeconds);
    }).length;
    const currentRank = rankHigher + 1;

    res.status(201).json({
      success: true,
      id: newRecord.id,
      rank: currentRank,
      totalScore: score
    });

    broadcastRankingUpdate();
  } catch (err) {
    res.status(400).json({ error: 'Payload inválido' });
  }
});

// API: Reset Leaderboard
router.delete('/api/reset', (req, res) => {
  writeJSON(QUIZ_SCORES_PATH, []);
  broadcastRankingUpdate();
  res.json({ message: 'Ranking reiniciado com sucesso' });
});

module.exports = router;
