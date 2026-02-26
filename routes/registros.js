const express = require('express');
const router = express.Router();
const db = require('../services/dbService');

function isFinalized(entry = {}) {
  // Compatibilidade: registros antigos sem flag são tratados como finalizados.
  return entry.semanaFinalizada !== false;
}

// criar novo registro -> aplica pontos a uma ou mais crianças
router.post('/', async (req, res) => {
  const { childrenIds, normaId, qtd, dias, educador, startWeekDate, endWeekDate } = req.body;
  const all = await db.getAll();
  const norma = all.NORMAS[normaId];
  if (!norma) return res.status(400).json({ error: 'Norma inválida' });

  const pontosBase = Number(norma.pontos || 0);
  const qtdNum = Number(qtd || 1);

  const occurrencesByChild = {};
  (childrenIds || []).forEach((rawId) => {
    const id = String(rawId).trim();
    if (!id) return;
    occurrencesByChild[id] = (occurrencesByChild[id] || 0) + 1;
  });

  Object.entries(occurrencesByChild).forEach(([id, repeats]) => {
    const child = all.CRIANCAS[id];
    if (!child) return;
    const qtdTotal = qtdNum * repeats;
    const entry = {
      data: new Date().toISOString(),
      norma: norma.descricao,
      pontos: pontosBase,
      educador: educador,
      dias: dias,
      qtd: qtdTotal,
      repeticoesId: repeats,
      startWeekDate: startWeekDate || null,
      endWeekDate: endWeekDate || null,
      semanaFinalizada: false
    };
    child.historico = child.historico || [];
    child.historico.push(entry);
  });

  await db.save();
  await db.addLog({ action: 'registroPendenteSemana', normaId, childrenIds, qtd: qtdNum, educador, startWeekDate, endWeekDate, occurrencesByChild });
  res.json({ ok: true });
});

// finalizar lançamento de uma semana: só aqui a pontuação entra no total.
router.post('/finalizar-semana', async (req, res) => {
  const { startWeekDate, endWeekDate } = req.body || {};
  if (!startWeekDate || !endWeekDate) {
    return res.status(400).json({ error: 'Informe data inicial e final da semana' });
  }

  const all = await db.getAll();
  let registrosFinalizados = 0;
  let pontosAplicados = 0;

  Object.values(all.CRIANCAS || {}).forEach((child) => {
    child.historico = child.historico || [];
    child.historico.forEach((entry) => {
      const sameWeek = entry.startWeekDate === startWeekDate && entry.endWeekDate === endWeekDate;
      if (!sameWeek) return;
      if (isFinalized(entry)) return;

      entry.semanaFinalizada = true;
      const delta = (Number(entry.pontos) || 0) * (Number(entry.qtd) || 1);
      child.pontos = (Number(child.pontos) || 0) + delta;
      registrosFinalizados += 1;
      pontosAplicados += delta;
    });
  });

  await db.save();
  await db.addLog({ action: 'finalizarSemana', startWeekDate, endWeekDate, registrosFinalizados, pontosAplicados });
  res.json({ ok: true, registrosFinalizados, pontosAplicados });
});

// apagar um registro específico: recebemos childId e timestamp (data)
router.delete('/', async (req, res) => {
  const { childId, data } = req.body;
  const all = await db.getAll();
  const child = all.CRIANCAS[childId];
  if (!child) return res.status(404).json({ error: 'Criança não encontrada' });
  const idx = (child.historico || []).findIndex(h => h.data === data);
  if (idx === -1) return res.status(404).json({ error: 'Registro não encontrado' });
  // ajustar pontos
  const removed = child.historico.splice(idx, 1)[0];
  if (isFinalized(removed)) {
    child.pontos = (child.pontos || 0) - (removed.pontos || 0) * (removed.qtd || 1);
  }
  await db.save();
  await db.addLog({ action: 'deleteRegistro', childId, data });
  res.json({ ok: true });
});

// apagar todos os registros do sistema (confirmação no frontend requerida)
router.delete('/all', async (req, res) => {
  const all = await db.getAll();
  Object.values(all.CRIANCAS || {}).forEach(c => { c.historico = []; c.pontos = 0; });
  await db.save();
  await db.addLog({ action: 'deleteAll' });
  res.json({ ok: true });
});

module.exports = router;
