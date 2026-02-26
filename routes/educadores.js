const express = require('express');
const router = express.Router();
const db = require('../services/dbService');

router.get('/', async (req, res) => {
  const all = await db.getAll();
  res.json(all.EDUCADORES || {});
});

router.post('/', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const id = await db.addEducador(name);
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  const { name } = req.body;
  await db.updateEducador(req.params.id, name);
  res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const ok = await db.deleteEducador(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Não encontrado' });
  res.json({ ok: true });
});

router.get('/:id/report', async (req, res) => {
  const all = await db.getAll();
  const educador = all.EDUCADORES[req.params.id];
  if (!educador) return res.status(404).json({ error: 'Educador não encontrado' });

  // report: total registros e pontos gerados
  let totalRegistros = 0;
  let totalPontos = 0;
  Object.values(all.CRIANCAS || {}).forEach(c => {
    (c.historico || []).forEach(h => {
      if (h.educador === educador) {
        totalRegistros += 1;
        totalPontos += (h.pontos || 0) * (h.qtd || 1);
      }
    });
  });

  res.json({ educador, totalRegistros, totalPontos });
});

module.exports = router;
