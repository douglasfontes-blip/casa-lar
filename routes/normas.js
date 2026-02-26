const express = require('express');
const router = express.Router();
const db = require('../services/dbService');

router.get('/', async (req, res) => {
  const all = await db.getAll();
  res.json(all.NORMAS || {});
});

router.post('/', async (req, res) => {
  const { descricao, pontos } = req.body;
  if (!descricao) return res.status(400).json({ error: 'descricao required' });
  const id = await db.addNorma({ descricao, pontos: Number(pontos)||0 });
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  const { descricao, pontos } = req.body;
  await db.updateNorma(req.params.id, { descricao, pontos: Number(pontos)||0 });
  res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const ok = await db.deleteNorma(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Não encontrada' });
  res.json({ ok: true });
});

module.exports = router;
