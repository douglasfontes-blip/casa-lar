// app.js - frontend logic para novo registro, listagem e histórico
async function api(path, opts = {}) {
  const res = await fetch(path, Object.assign({ credentials: 'same-origin' }, opts));
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function loadDashboardData() {
  try {
    const data = await api('/api/dashboard');
    document.getElementById('totalCriancas').textContent = data.totalCriancas;
    document.getElementById('totalEducadores').textContent = data.totalEducadores;
    document.getElementById('totalRegistros').textContent = data.totalRegistros;
    renderRanking(data.ranking);
    renderChart(data.ranking);
    loadChildrenList();
    loadNormasList();
    loadEducadoresList();
  } catch (e) { console.error(e); alert('Erro ao carregar dashboard'); }
}

async function loadNormasList() {
  try {
    const normas = await api('/api/normas');
    const el = document.getElementById('normasList');
    el.innerHTML = '';
    const addBtn = document.createElement('button');
    addBtn.className = 'mb-2 px-3 py-1 bg-green-500 text-white rounded';
    addBtn.textContent = 'Adicionar Norma';
    addBtn.addEventListener('click', async () => {
      const descricao = prompt('Descrição da norma:');
      if (!descricao) return;
      const pontos = prompt('Pontos (ex: 1 ou -1):', '1');
      await api('/api/normas', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ descricao, pontos }) });
      loadNormasList();
    });
    el.appendChild(addBtn);
    Object.entries(normas).forEach(([id, n]) => {
      const div = document.createElement('div');
      div.className = 'p-2 border-b flex justify-between items-center';
      const left = document.createElement('div');
      left.textContent = `${id} — ${n.descricao} (${n.pontos} pts)`;
      const controls = document.createElement('div');
      controls.innerHTML = `<button data-id="${id}" class="edit-norma mr-2 px-2 py-1 bg-yellow-400 rounded">Editar</button><button data-id="${id}" class="del-norma px-2 py-1 bg-red-500 text-white rounded">Apagar</button>`;
      div.appendChild(left);
      div.appendChild(controls);
      el.appendChild(div);
    });
    el.querySelectorAll('.edit-norma').forEach(b => b.addEventListener('click', async (ev) => {
      const id = ev.target.dataset.id;
      const n = normas[id];
      const descricao = prompt('Descrição', n.descricao);
      if (!descricao) return;
      const pontos = prompt('Pontos', String(n.pontos));
      await api(`/api/normas/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ descricao, pontos }) });
      loadNormasList();
    }));
    el.querySelectorAll('.del-norma').forEach(b => b.addEventListener('click', async (ev) => {
      if (!confirm('Confirma apagar norma?')) return;
      const id = ev.target.dataset.id;
      await api(`/api/normas/${id}`, { method: 'DELETE' });
      loadNormasList();
    }));
  } catch (e) { console.error(e); }
}

async function loadEducadoresList() {
  try {
    const educadores = await api('/api/educadores');
    const el = document.getElementById('educadoresList');
    el.innerHTML = '';
    const addBtn = document.createElement('button');
    addBtn.className = 'mb-2 px-3 py-1 bg-green-500 text-white rounded';
    addBtn.textContent = 'Adicionar Educador';
    addBtn.addEventListener('click', async () => {
      const name = prompt('Nome do educador:');
      if (!name) return;
      await api('/api/educadores', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ name }) });
      loadEducadoresList();
    });
    el.appendChild(addBtn);
    Object.entries(educadores).forEach(([id, name]) => {
      const div = document.createElement('div');
      div.className = 'p-2 border-b flex justify-between items-center';
      const left = document.createElement('div');
      left.textContent = `${id} — ${name}`;
      const controls = document.createElement('div');
      controls.innerHTML = `<button data-id="${id}" class="edit-edu mr-2 px-2 py-1 bg-yellow-400 rounded">Editar</button><button data-id="${id}" class="del-edu px-2 py-1 bg-red-500 text-white rounded">Apagar</button>`;
      div.appendChild(left);
      div.appendChild(controls);
      el.appendChild(div);
    });
    el.querySelectorAll('.edit-edu').forEach(b => b.addEventListener('click', async (ev) => {
      const id = ev.target.dataset.id;
      const name = educadores[id];
      const novo = prompt('Nome', name);
      if (!novo) return;
      await api(`/api/educadores/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ name: novo }) });
      loadEducadoresList();
    }));
    el.querySelectorAll('.del-edu').forEach(b => b.addEventListener('click', async (ev) => {
      if (!confirm('Confirma apagar educador?')) return;
      const id = ev.target.dataset.id;
      await api(`/api/educadores/${id}`, { method: 'DELETE' });
      loadEducadoresList();
    }));
  } catch (e) { console.error(e); }
}

function renderRanking(ranking) {
  const rankEl = document.getElementById('ranking');
  rankEl.innerHTML = '';
  ranking.slice(0,10).forEach(r => {
    const li = document.createElement('li');
    li.textContent = `${r.nome} — ${r.pontos} pts`;
    rankEl.appendChild(li);
  });
}

function renderChart(ranking) {
  const labels = ranking.map(r => r.nome).slice(0,10);
  const values = ranking.map(r => r.pontos).slice(0,10);
  const ctx = document.getElementById('chartPoints').getContext('2d');
  if (window._chart) window._chart.destroy();
  window._chart = new Chart(ctx, { type: 'bar', data: { labels, datasets: [{ label: 'Pontos', data: values, backgroundColor: 'rgba(99,102,241,0.8)' }] }, options: { responsive: true } });
}

async function loadChildrenList() {
  const container = document.getElementById('childrenList');
  container.innerHTML = 'Carregando...';
  const children = await api('/api/children');
  container.innerHTML = '';
  const addBtn = document.createElement('button');
  addBtn.className = 'mb-2 px-3 py-1 bg-green-500 text-white rounded';
  addBtn.textContent = 'Adicionar Criança';
  addBtn.addEventListener('click', async () => {
    const nome = prompt('Nome da criança:');
    if (!nome) return;
    await api('/api/children', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ nome }) });
    loadChildrenList();
  });
  container.appendChild(addBtn);
  const table = document.createElement('table');
  table.className = 'w-full text-left';
  const thead = document.createElement('thead');
  thead.innerHTML = '<tr class="bg-slate-100"><th class="p-2">#</th><th>Nome</th><th>Pontos</th><th>Ações</th></tr>';
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  Object.entries(children).forEach(([id, c]) => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50';
    tr.innerHTML = `<td class="p-2">${id}</td><td>${c.nome}</td><td>${c.pontos||0}</td><td class="p-2"><button data-id="${id}" class="viewHistory px-2 py-1 bg-indigo-500 text-white rounded mr-2">Histórico</button><button data-id="${id}" class="addToRegistro px-2 py-1 bg-green-500 text-white rounded mr-2">Adicionar</button><button data-id="${id}" class="editChild px-2 py-1 bg-yellow-400 text-black rounded mr-2">Editar</button><button data-id="${id}" class="resetChild px-2 py-1 bg-yellow-400 text-black rounded mr-2">Reset</button><button data-id="${id}" class="deleteChild px-2 py-1 bg-red-500 text-white rounded">Apagar</button></td>`;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);

  // attach handlers
  container.querySelectorAll('.viewHistory').forEach(btn => btn.addEventListener('click', e => openHistory(e.target.dataset.id)));
  container.querySelectorAll('.addToRegistro').forEach(btn => btn.addEventListener('click', e => openRegistroWithChild(e.target.dataset.id)));
  container.querySelectorAll('.editChild').forEach(btn => btn.addEventListener('click', async (e) => {
    const id = e.target.dataset.id;
    const nome = prompt('Novo nome:');
    if (!nome) return;
    await api(`/api/children/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ nome }) });
    loadChildrenList();
  }));
  container.querySelectorAll('.resetChild').forEach(btn => btn.addEventListener('click', e => resetChildConfirm(e.target.dataset.id)));
  container.querySelectorAll('.deleteChild').forEach(btn => btn.addEventListener('click', e => deleteChildConfirm(e.target.dataset.id)));
}

async function openHistory(id) {
  try {
    const child = await api(`/api/children/${id}`);
    const modal = document.getElementById('historyModal');
    document.getElementById('historyTitle').textContent = `RELATÓRIO - ${child.nome.toUpperCase()}`;
    const list = document.getElementById('historyList');
    list.innerHTML = '';
    // calcular totais por norma
    const normasGanhos = {};
    const normasPerdas = {};
    let totalGanho = 0, totalPerdido = 0;
    (child.historico||[]).forEach(h => {
      if (typeof h.pontos === 'number') {
        if (h.pontos > 0) {
          normasGanhos[h.norma] = (normasGanhos[h.norma] || 0) + h.pontos;
          totalGanho += h.pontos;
        } else if (h.pontos < 0) {
          normasPerdas[h.norma] = (normasPerdas[h.norma] || 0) + h.pontos;
          totalPerdido += h.pontos;
        }
      }
    });
    
    // header do relatório
    const header = document.createElement('div');
    header.className = 'p-3 mb-3 bg-slate-100 rounded';
    header.innerHTML = `<div class="font-medium mb-2">⭐ Pontuação Atual: ${child.pontos}</div><div class="text-sm">📌 <strong>Ganhos:</strong> +${totalGanho}</div><div class="text-sm">📌 <strong>Perdas:</strong> -${Math.abs(totalPerdido)}</div>`;
    list.appendChild(header);
    
    // ganhos por norma
    if (Object.keys(normasGanhos).length > 0) {
      const gainSection = document.createElement('div');
      gainSection.className = 'p-3 mb-3 border-l-4 border-green-500';
      gainSection.innerHTML = '<div class="font-medium mb-2">🟢 Ganhos por Norma:</div>';
      Object.entries(normasGanhos).forEach(([norma, pts]) => {
        const item = document.createElement('div');
        item.className = 'text-sm ml-2 mb-1';
        item.textContent = `• ${norma}: +${pts}`;
        gainSection.appendChild(item);
      });
      list.appendChild(gainSection);
    }
    
    // perdas por norma
    if (Object.keys(normasPerdas).length > 0) {
      const lossSection = document.createElement('div');
      lossSection.className = 'p-3 mb-3 border-l-4 border-red-500';
      lossSection.innerHTML = '<div class="font-medium mb-2">🔴 Perdas por Norma:</div>';
      Object.entries(normasPerdas).forEach(([norma, pts]) => {
        const item = document.createElement('div');
        item.className = 'text-sm ml-2 mb-1';
        item.textContent = `• ${norma}: ${pts}`;
        lossSection.appendChild(item);
      });
      list.appendChild(lossSection);
    }
    
    // footer com data
    const footer = document.createElement('div');
    footer.className = 'p-3 text-sm text-slate-600 border-t mt-3';
    footer.innerHTML = `🔄 Atualizado em: ${new Date().toLocaleString('pt-BR')}`;
    list.appendChild(footer);
    
    // histórico detalhado (lista reversamente para ver mais recentes primeiro)
    const detailSection = document.createElement('div');
    detailSection.className = 'mt-4 p-3 bg-slate-50 rounded';
    detailSection.innerHTML = '<div class="font-medium mb-2">📋 Histórico Detalhado:</div>';
    (child.historico||[]).slice().reverse().forEach(h => {
      const li = document.createElement('div');
      li.className = 'p-2 border-b text-sm flex justify-between items-center';
      const dateStr = new Date(h.data).toLocaleString('pt-BR');
      li.innerHTML = `<div><div class="font-medium">${h.norma}: <span class="${h.pontos > 0 ? 'text-green-600' : 'text-red-600'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</span></div><div class="text-xs text-slate-600">${dateStr} — ${h.educador} — qtd:${h.qtd}</div></div><div><button class="deleteRegistro px-2 py-1 bg-red-500 text-white text-xs rounded" data-child="${id}" data-data="${h.data}">Apagar</button></div>`;
      detailSection.appendChild(li);
    });
    list.appendChild(detailSection);
    
    // attach delete handlers
    detailSection.querySelectorAll('.deleteRegistro').forEach(b => b.addEventListener('click', async (ev) => {
      if (!confirm('Confirma apagar este registro?')) return;
      const childId = ev.target.dataset.child;
      const data = ev.target.dataset.data;
      await api('/api/registros', { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ childId, data }) });
      alert('Registro apagado');
      closeModal('historyModal');
      loadDashboardData();
    }));
    showModal('historyModal');
  } catch (e) { console.error(e); alert('Erro ao carregar histórico'); }
}

function openRegistroWithChild(id) {
  // open modal and append id to text input (or check checkbox if present)
  showModal('registroModal');
  const text = document.getElementById('registroChildrenText');
  if (text) {
    const vals = (text.value || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!vals.includes(String(id))) vals.push(String(id));
    text.value = vals.join(',');
  }
  const checkbox = document.querySelector(`#registroModal input[name="childrenIds"][value="${id}"]`);
  if (checkbox) checkbox.checked = true;
}

function showModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

async function resetChildConfirm(id) {
  if (!confirm('Resetar pontuação e histórico desta criança?')) return;
  await api(`/api/children/${id}/reset`, { method: 'POST' });
  alert('Reset realizado');
  loadDashboardData();
}

async function deleteChildConfirm(id) {
  if (!confirm('Apagar esta criança (irá remover registro do sistema)?')) return;
  await api(`/api/children/${id}`, { method: 'DELETE' });
  alert('Criança apagada');
  loadDashboardData();
}

async function setupRegistroForm() {
  // load children, normas, educadores
  const [children, normas, educadores] = await Promise.all([api('/api/children'), api('/api/normas'), api('/api/educadores')]);
  const container = document.getElementById('registroChildren');
  // keep a text input (already in HTML) and fill checkboxes for convenience
  container.innerHTML = '';
  Object.entries(children).forEach(([id, c]) => {
    const div = document.createElement('div');
    div.className = 'inline-block mr-2 mb-2';
    div.innerHTML = `<label class="inline-flex items-center"><input type="checkbox" name="childrenIds" value="${id}" class="mr-2">${c.nome} (${id})</label>`;
    container.appendChild(div);
  });
  const normaSelect = document.getElementById('registroNorma');
  normaSelect.innerHTML = '';
  Object.entries(normas).forEach(([id, n]) => {
    const opt = document.createElement('option'); opt.value = id; opt.textContent = `${n.descricao} (${n.pontos})`; normaSelect.appendChild(opt);
  });
  const eduSelect = document.getElementById('registroEducador'); eduSelect.innerHTML='';
  Object.entries(educadores).forEach(([id, name]) => { const opt=document.createElement('option'); opt.value=name; opt.textContent=name; eduSelect.appendChild(opt); });
}

document.addEventListener('DOMContentLoaded', () => {
  // dark mode init
  const darkBtn = document.getElementById('toggleDarkBtn');
  function applyDark(dark){
    if (dark) document.body.classList.add('dark'); else document.body.classList.remove('dark');
    localStorage.setItem('casa_dark', dark ? '1' : '0');
    if (darkBtn) darkBtn.textContent = dark ? 'Modo Claro' : 'Modo Escuro';
  }
  const pref = localStorage.getItem('casa_dark');
  applyDark(pref === '1');
  if (darkBtn) darkBtn.addEventListener('click', () => applyDark(!document.body.classList.contains('dark')));

  document.getElementById('openRegistroBtn').addEventListener('click', async () => { await setupRegistroForm(); showModal('registroModal'); });
  document.getElementById('registroClose').addEventListener('click', () => closeModal('registroModal'));
  document.getElementById('historyClose').addEventListener('click', () => closeModal('historyModal'));
  document.getElementById('logoutBtn').addEventListener('click', async (e) => { e.preventDefault(); await api('/api/auth/logout', { method: 'POST' }); location.href = '/'; });
  document.getElementById('registroForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    // prefer text input if provided, else use checkboxes
    const textInput = document.getElementById('registroChildrenText');
    let childrenIds = [];
    if (textInput && textInput.value.trim()) {
      childrenIds = textInput.value.split(/[;,\s]+/).map(s => s.replace(/[^0-9]/g,'').trim()).filter(Boolean);
    } else {
      childrenIds = form.getAll('childrenIds');
    }
    if (!childrenIds.length) { alert('Informe pelo menos uma criança (IDs)'); return; }
    const body = { childrenIds, normaId: form.get('norma'), qtd: form.get('qtd')||1, dias: form.getAll('dias').join(','), educador: form.get('educador') };
    await api('/api/registros', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
    alert('Registro salvo');
    closeModal('registroModal');
    loadDashboardData();
  });

  document.getElementById('deleteAllBtn').addEventListener('click', async () => {
    if (!confirm('Apagar todos os registros do sistema?')) return;
    await api('/api/registros/all', { method: 'DELETE' });
    alert('Todos os registros foram apagados');
    loadDashboardData();
  });

  loadDashboardData();
});
