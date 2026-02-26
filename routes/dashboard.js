const express = require('express');
const router = express.Router();
const db = require('../services/dbService');

function getWeekPoints(child = {}) {
  if (child.pontuacoes) {
    for (let week = 4; week >= 1; week--) {
      const weekKey = `semana${week}`;
      if (child.pontuacoes[weekKey] && typeof child.pontuacoes[weekKey].pontos !== 'undefined') {
        return Number(child.pontuacoes[weekKey].pontos) || 0;
      }
    }
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  let total = 0;
  (child.historico || []).forEach((record) => {
    if (new Date(record.data) >= weekAgo) total += Number(record.pontos) || 0;
  });
  return total;
}

function getMonthPoints(child = {}) {
  if (child.pontuacoes) {
    let total = 0;
    for (let week = 1; week <= 4; week++) {
      const weekKey = `semana${week}`;
      if (child.pontuacoes[weekKey]) {
        total += Number(child.pontuacoes[weekKey].pontos) || 0;
      }
    }
    if (total !== 0) return total;
  }

  const monthAgo = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);
  let total = 0;
  (child.historico || []).forEach((record) => {
    if (new Date(record.data) >= monthAgo) total += Number(record.pontos) || 0;
  });
  return total;
}

router.get('/', async (req, res) => {
  const all = await db.getAll();
  const totalCriancas = Object.keys(all.CRIANCAS || {}).length;
  const totalEducadores = Object.keys(all.EDUCADORES || {}).length;
  // contar registros
  let totalRegistros = 0;
  const ranking = [];
  Object.entries(all.CRIANCAS || {}).forEach(([id, c]) => {
    totalRegistros += (c.historico || []).length;
    const semana = getWeekPoints(c);
    const mes = getMonthPoints(c);
    ranking.push({ id, nome: c.nome, pontos: c.pontos || 0, semana, mes });
  });
  ranking.sort((a, b) => {
    if (b.mes !== a.mes) return b.mes - a.mes;
    if (b.semana !== a.semana) return b.semana - a.semana;
    return (b.pontos || 0) - (a.pontos || 0);
  });

  res.json({ totalCriancas, totalEducadores, totalRegistros, ranking });
});

module.exports = router;
