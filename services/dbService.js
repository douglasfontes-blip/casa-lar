const fs = require('fs-extra');
const path = require('path');

function resolveWritableBaseDir() {
  // Em executável (pkg), usar a pasta do binário para poder escrever.
  if (process.pkg) return path.dirname(process.execPath);
  return path.join(__dirname, '..');
}

const BASE_DIR = resolveWritableBaseDir();
const DB_PATH = path.join(BASE_DIR, 'database.json');
const LOG_PATH = path.join(BASE_DIR, 'registros.log');

let cache = null;

async function load() {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    cache = JSON.parse(raw);
  } catch (err) {
    cache = { CRIANCAS: {}, EDUCADORES: {}, NORMAS: {} };
    await save();
  }
  return cache;
}

async function save() {
  await fs.writeFile(DB_PATH, JSON.stringify(cache, null, 2), 'utf8');
}

async function getAll() {
  await load();
  return cache;
}

async function getChildren() {
  await load();
  return cache.CRIANCAS || {};
}

async function updateChild(id, data) {
  await load();
  cache.CRIANCAS[id] = data;
  await save();
}

async function addChild(data) {
  await load();
  // find next numeric id
  const ids = Object.keys(cache.CRIANCAS||{}).map(n => parseInt(n)).filter(Boolean);
  const next = ids.length ? Math.max(...ids) + 1 : 1;
  cache.CRIANCAS[String(next)] = data;
  await save();
  return String(next);
}

async function deleteChild(id) {
  await load();
  if (cache.CRIANCAS && cache.CRIANCAS[id]) {
    delete cache.CRIANCAS[id];
    await save();
    return true;
  }
  return false;
}

async function addNorma(idOrData) {
  await load();
  if (!cache.NORMAS) cache.NORMAS = {};
  // if passed object with id, use it
  if (typeof idOrData === 'object') {
    const ids = Object.keys(cache.NORMAS||{}).map(n => parseInt(n)).filter(Boolean);
    const next = ids.length ? Math.max(...ids) + 1 : 1;
    cache.NORMAS[String(next)] = idOrData;
    await save();
    return String(next);
  }
}

async function updateNorma(id, data) {
  await load();
  cache.NORMAS[id] = data;
  await save();
}

async function deleteNorma(id) {
  await load();
  if (cache.NORMAS && cache.NORMAS[id]) {
    delete cache.NORMAS[id];
    await save();
    return true;
  }
  return false;
}

async function addEducador(data) {
  await load();
  if (!cache.EDUCADORES) cache.EDUCADORES = {};
  const ids = Object.keys(cache.EDUCADORES||{}).map(n => parseInt(n)).filter(Boolean);
  const next = ids.length ? Math.max(...ids) + 1 : 1;
  cache.EDUCADORES[String(next)] = data;
  await save();
  return String(next);
}

async function updateEducador(id, name) {
  await load();
  cache.EDUCADORES[id] = name;
  await save();
}

async function deleteEducador(id) {
  await load();
  if (cache.EDUCADORES && cache.EDUCADORES[id]) {
    delete cache.EDUCADORES[id];
    await save();
    return true;
  }
  return false;
}

async function addLog(entry) {
  const line = `${new Date().toISOString()} - ${JSON.stringify(entry)}\n`;
  await fs.appendFile(LOG_PATH, line, 'utf8');
}

module.exports = { load, save, getAll, getChildren, updateChild, addChild, deleteChild, addNorma, updateNorma, deleteNorma, addEducador, updateEducador, deleteEducador, addLog, DB_PATH, LOG_PATH };
