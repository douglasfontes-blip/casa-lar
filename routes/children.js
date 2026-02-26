const express = require('express');
const router = express.Router();
const db = require('../services/dbService');

router.get('/', async (req, res) => {
  const data = await db.getChildren();
  res.json(data);
});

router.get('/:id', async (req, res) => {
  const children = await db.getChildren();
  const child = children[req.params.id];
  if (!child) return res.status(404).json({ error: 'Crianca não encontrada' });
  res.json(child);
});

router.delete('/:id', async (req, res) => {
  const all = await db.getAll();
  if (all.CRIANCAS && all.CRIANCAS[req.params.id]) {
    delete all.CRIANCAS[req.params.id];
    await db.save();
    return res.json({ ok: true });
  }
  res.status(404).json({ error: 'Não encontrada' });
});

router.post('/:id/reset', async (req, res) => {
  const all = await db.getAll();
  const id = req.params.id;
  if (!all.CRIANCAS[id]) return res.status(404).json({ error: 'Não encontrada' });
  all.CRIANCAS[id].pontos = 0;
  all.CRIANCAS[id].historico = [];
  await db.save();
  res.json({ ok: true });
});

router.post('/', async (req, res) => {
  const { nome, id, pontos, historico, pontuacoes } = req.body;
  if (!nome) return res.status(400).json({ error: 'nome required' });
  
  const all = await db.getAll();
  
  // Se ID é fornecido, usar ele. Caso contrário, gerar novo
  if (id) {
    if (all.CRIANCAS[id]) return res.status(400).json({ error: 'ID já existe' });
    all.CRIANCAS[id] = { 
      nome, 
      pontos: pontos || 0, 
      historico: historico || [],
      pontuacoes: pontuacoes || {}
    };
    await db.save();
    return res.json({ id });
  } else {
    const childId = await db.addChild({ nome, pontos: 0, historico: [] });
    res.json({ id: childId });
  }
});

router.put('/:id', async (req, res) => {
  const { nome, pontos } = req.body;
  const all = await db.getAll();
  if (!all.CRIANCAS[req.params.id]) return res.status(404).json({ error: 'Não encontrada' });
  const existing = all.CRIANCAS[req.params.id];
  existing.nome = nome || existing.nome;
  if (typeof pontos !== 'undefined') existing.pontos = Number(pontos) || 0;
  await db.save();
  res.json({ ok: true });
});

router.put('/:id/scores', async (req, res) => {
  const { pontuacoes } = req.body;
  const all = await db.getAll();
  if (!all.CRIANCAS[req.params.id]) return res.status(404).json({ error: 'Não encontrada' });
  
  const child = all.CRIANCAS[req.params.id];
  if (!child.pontuacoes) child.pontuacoes = {};
  
  // Atualizar pontuações semanais
  Object.assign(child.pontuacoes, pontuacoes);
  
  // Calcular total do mês (últimas 4 semanas)
  let totalMes = 0;
  for (let week = 1; week <= 4; week++) {
    const weekKey = `semana${week}`;
    if (child.pontuacoes[weekKey]) {
      totalMes += child.pontuacoes[weekKey].pontos || 0;
    }
  }
  
  // Atualizar pontos totais
  child.pontos = totalMes;
  
  await db.save();
  res.json({ ok: true });
});

module.exports = router;
