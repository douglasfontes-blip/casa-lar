// app.js - frontend logic para novo painel (design melhorado)
async function api(path, opts = {}) {
  const res = await fetch(path, Object.assign({ credentials: 'same-origin' }, opts));
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function isRecordFinalized(record = {}) {
  return record.semanaFinalizada !== false;
}

// ============ Color System Functions ============
function calcularStatusSemanal(pontos) {
  let status = 'PRETO';
  let cor = '#000000';
  let nivel = 1;
  
  if (pontos < 0) {
    status = 'PRETO';
    cor = '#000000';
    nivel = 1;
  } else if (pontos >= 0 && pontos <= 23) {
    status = 'VERMELHO';
    cor = '#dc2626';
    nivel = 2;
  } else if (pontos >= 24 && pontos <= 37) {
    status = 'AMARELO';
    cor = '#eab308';
    nivel = 3;
  } else if (pontos >= 38) {
    status = 'VERDE';
    cor = '#16a34a';
    nivel = 4;
  }
  
  return { status, cor, nivel };
}

function calcularStatusMensal(pontos) {
  let status = 'PRETO';
  let cor = '#000000';
  let nivel = 1;
  
  if (pontos < 0) {
    status = 'PRETO';
    cor = '#000000';
    nivel = 1;
  } else if (pontos >= 0 && pontos <= 91) {
    status = 'VERMELHO';
    cor = '#dc2626';
    nivel = 2;
  } else if (pontos >= 92 && pontos <= 151) {
    status = 'AMARELO';
    cor = '#eab308';
    nivel = 3;
  } else if (pontos >= 152) {
    status = 'VERDE';
    cor = '#16a34a';
    nivel = 4;
  }
  
  return { status, cor, nivel };
}

function getWeekPoints(child) {
  // Se existem pontuações semanais (edição manual), usar a última semana preenchida
  if (child.pontuacoes) {
    for (let week = 4; week >= 1; week--) {
      const weekKey = `semana${week}`;
      if (child.pontuacoes[weekKey] && typeof child.pontuacoes[weekKey].pontos !== 'undefined') {
        return child.pontuacoes[weekKey].pontos;
      }
    }
  }
  
  // Caso contrário, calcular do histórico (últimos 7 dias)
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  let total = 0;
  
  (child.historico || []).forEach(record => {
    if (!isRecordFinalized(record)) return;
    const recordDate = new Date(record.data);
    if (recordDate >= weekAgo) {
      total += record.pontos || 0;
    }
  });
  
  return total;
}

function getMonthPoints(child) {
  // Se existem pontuações semanais (edição manual), usar essas
  if (child.pontuacoes) {
    let total = 0;
    for (let week = 1; week <= 4; week++) {
      const weekKey = `semana${week}`;
      if (child.pontuacoes[weekKey]) {
        total += child.pontuacoes[weekKey].pontos || 0;
      }
    }
    if (total !== 0) return total;
  }
  
  // Caso contrário, calcular do histórico (últimos 28 dias)
  const now = new Date();
  const monthAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000); // 4 semanas
  let total = 0;
  
  (child.historico || []).forEach(record => {
    if (!isRecordFinalized(record)) return;
    const recordDate = new Date(record.data);
    if (recordDate >= monthAgo) {
      total += record.pontos || 0;
    }
  });
  
  return total;
}

function getNormaStats(child) {
  const week = 7 * 24 * 60 * 60 * 1000;
  const weekAgo = new Date(Date.now() - week);
  const month = 28 * 24 * 60 * 60 * 1000;
  const monthAgo = new Date(Date.now() - month);
  
  const weekGains = {};
  const weekLosses = {};
  const monthGains = {};
  const monthLosses = {};
  
  (child.historico || []).forEach(record => {
    if (!isRecordFinalized(record)) return;
    const recordDate = new Date(record.data);
    const pts = record.pontos || 0;
    
    // Week stats
    if (recordDate >= weekAgo) {
      if (pts > 0) {
        weekGains[record.norma] = (weekGains[record.norma] || 0) + pts;
      } else {
        weekLosses[record.norma] = (weekLosses[record.norma] || 0) + pts;
      }
    }
    
    // Month stats
    if (recordDate >= monthAgo) {
      if (pts > 0) {
        monthGains[record.norma] = (monthGains[record.norma] || 0) + pts;
      } else {
        monthLosses[record.norma] = (monthLosses[record.norma] || 0) + pts;
      }
    }
  });
  
  return { weekGains, weekLosses, monthGains, monthLosses };
}

function gerarRanking(children) {
  const ranking = Object.entries(children).map(([id, child]) => ({
    id,
    nome: child.nome,
    pontos: child.pontos,
    semana: getWeekPoints(child),
    mes: getMonthPoints(child)
  }));
  
  ranking.sort((a, b) => {
    if (b.mes !== a.mes) return b.mes - a.mes;
    if (b.semana !== a.semana) return b.semana - a.semana;
    return b.pontos - a.pontos;
  });
  return ranking;
}

// ============ Dashboard Data ============
async function loadDashboardData() {
  try {
    const data = await api('/api/dashboard');
    document.getElementById('totalChildren').textContent = data.totalCriancas;
    document.getElementById('totalEducators').textContent = data.totalEducadores;
    document.getElementById('totalRules').textContent = 41; // fixed
    
    // Today's records
    const today = new Date().toLocaleDateString();
    let todayCount = 0;
    const children = await api('/api/children');
    Object.values(children).forEach(child => {
      (child.historico || []).forEach(record => {
        if (new Date(record.data).toLocaleDateString() === today) todayCount++;
      });
    });
    document.getElementById('todayRecords').textContent = todayCount;
    
    const ranking = gerarRanking(children);
    loadChildrenStatus(children, ranking);
    loadRecentActivity();
  } catch (e) { console.error(e); alert('Erro ao carregar dashboard'); }
}

async function loadChildrenStatus(children = {}, ranking = []) {
  try {
    const container = document.getElementById('childrenStatus');
    container.innerHTML = '';
    
    ranking.forEach((child, index) => {
      const fullChild = children[child.id];
      const weekPoints = child.semana;
      const monthPoints = child.mes;
      const weekStatus = calcularStatusSemanal(weekPoints);
      const monthStatus = calcularStatusMensal(monthPoints);
      
      const stats = getNormaStats(fullChild);
      const position = index + 1;
      let positionText = `${position}º LUGAR`;
      if (position === 1) positionText = '🥇 1º LUGAR';
      else if (position === 2) positionText = '🥈 2º LUGAR';
      else if (position === 3) positionText = '🥉 3º LUGAR';
      
      const card = document.createElement('div');
      card.className = 'rounded-lg shadow-lg overflow-hidden transition-all hover:shadow-xl';
      
      // Determina cor do texto legível de acordo com a cor de identificação
      function readableTextColor(hex) {
        if (!hex) return '#fff';
        const c = hex.replace('#','');
        if (c.length !== 6) return '#fff';
        const r = parseInt(c.substr(0,2),16);
        const g = parseInt(c.substr(2,2),16);
        const b = parseInt(c.substr(4,2),16);
        const brightness = (r*299 + g*587 + b*114) / 1000;
        return brightness > 128 ? '#000' : '#fff';
      }

      const headerTextColor = readableTextColor(fullChild.cor || '#1e3a8a');

      // Badge de posição com cor específica
      const badgeColorMap = {
        1: '#1e3a8a', // azul escuro
        2: '#f97316', // laranja
        3: '#60a5fa', // azul claro
        4: '#111827', // preto
        5: '#16a34a'  // verde
      };
      const badgeBg = badgeColorMap[position] || '#94a3b8';

      card.innerHTML = `
        <!-- Header com cor da criança (barra sólida) -->
        <div style="background-color: ${fullChild.cor || '#1e3a8a'}; color: ${headerTextColor};" class="px-4 py-3 font-bold text-sm flex items-center justify-between">
          <span style="display:flex;align-items:center;gap:8px">☑️ <span style="letter-spacing:0.6px">${fullChild.nome.toUpperCase()}</span></span>
          <span style="background:${badgeBg}; color:${readableTextColor(badgeBg)}; padding:6px 8px; border-radius:999px; font-weight:700; font-size:12px">${positionText}</span>
        </div>

        <!-- Tabs de semana/mês -->
        <div class="flex bg-gray-100" style="border-bottom: 1px solid #ddd">
          <button onclick="switchTab(this, 'week')" class="tab-btn flex-1 py-2 text-gray-700 font-medium text-xs" data-tab="week" style="background: white; display:flex; align-items:center; justify-content:center; gap:8px;">
            <span style="display:inline-block;width:12px;height:12px;border-radius:999px;background:${weekStatus.cor};border:1px solid rgba(0,0,0,0.08)"></span>
            <span>SEMANA</span>
          </button>
          <button onclick="switchTab(this, 'month')" class="tab-btn flex-1 py-2 text-gray-500 font-medium text-xs" data-tab="month" style="background: white; display:flex; align-items:center; justify-content:center; gap:8px;">
            <span style="display:inline-block;width:12px;height:12px;border-radius:999px;background:${monthStatus.cor};border:1px solid rgba(0,0,0,0.08)"></span>
            <span>MÊS</span>
          </button>
        </div>

        <div class="p-4 bg-white">
          <!-- Week Tab Content -->
          <div class="tab-content" data-tab="week" style="display:block">
            <div class="mb-3">
              <div class="flex items-center justify-between mb-1">
                <span class="text-xs text-gray-600">⭐ Pontuação Atual:</span>
                <span class="text-xl font-bold" style="color: ${weekStatus.cor}">${weekPoints}</span>
              </div>
            </div>
            
            <div class="grid grid-cols-2 gap-2 mb-3 text-xs">
              <div class="p-2 rounded" style="background-color: rgba(34, 197, 94, 0.1); border-left: 3px solid #22c55e">
                <p class="text-gray-600">🔨 Ganhos</p>
                <p class="text-green-600 font-bold">+${Object.values(stats.weekGains).reduce((a,b) => a+b, 0)}</p>
              </div>
              <div class="p-2 rounded" style="background-color: rgba(239, 68, 68, 0.1); border-left: 3px solid #ef4444">
                <p class="text-gray-600">🔨 Perdas</p>
                <p class="text-red-600 font-bold">${Object.values(stats.weekLosses).reduce((a,b) => a+b, 0)}</p>
              </div>
            </div>
            
            <!-- Week Gains -->
            ${Object.keys(stats.weekGains).length > 0 ? `
            <div class="mb-3 p-2 bg-green-50 rounded text-xs">
              <p class="font-medium text-green-800 mb-2">📌 Ganhos por Norma:</p>
              ${Object.entries(stats.weekGains).map(([norma, pts]) => `<p class="text-green-700">• ${norma}: +${pts}</p>`).join('')}
            </div>
            ` : ''}
            
            <!-- Week Losses -->
            ${Object.keys(stats.weekLosses).length > 0 ? `
            <div class="p-2 bg-red-50 rounded text-xs">
              <p class="font-medium text-red-800 mb-2">📌 Perdas por Norma:</p>
              ${Object.entries(stats.weekLosses).map(([norma, pts]) => `<p class="text-red-700">• ${norma}: ${pts}</p>`).join('')}
            </div>
            ` : ''}
          </div>
          
          <!-- Month Tab Content -->
          <div class="tab-content" data-tab="month" style="display:none">
            <div class="mb-4 p-3 rounded bg-gray-50">
              <div class="flex justify-between items-center mb-2">
                <span class="text-gray-600">⭐ Pontuação Atual:</span>
                <span class="text-2xl font-bold" style="color: ${monthStatus.cor}">${monthPoints}</span>
              </div>
              <!-- status textual removido; apenas cores visuais no header -->
              <div class="text-xs text-gray-600">Status visual representado pela cor do cabeçalho</div>
            </div>
            
            <div class="grid grid-cols-2 gap-2 mb-4 text-sm">
              <div class="bg-green-50 p-2 rounded">
                <p class="text-gray-600 text-xs">🔨 Ganhos</p>
                <p class="text-green-600 font-bold">+${Object.values(stats.monthGains).reduce((a,b) => a+b, 0)}</p>
              </div>
              <div class="bg-red-50 p-2 rounded">
                <p class="text-gray-600 text-xs">🔨 Perdas</p>
                <p class="text-red-600 font-bold">${Object.values(stats.monthLosses).reduce((a,b) => a+b, 0)}</p>
              </div>
            </div>
            
            <!-- Month Gains -->
            ${Object.keys(stats.monthGains).length > 0 ? `
            <div class="mb-3 p-2 bg-green-50 rounded text-xs">
              <p class="font-medium text-green-800 mb-2">📌 Ganhos por Norma:</p>
              ${Object.entries(stats.monthGains).map(([norma, pts]) => `<p class="text-green-700">• ${norma}: +${pts}</p>`).join('')}
            </div>
            ` : ''}
            
            <!-- Month Losses -->
            ${Object.keys(stats.monthLosses).length > 0 ? `
            <div class="p-2 bg-red-50 rounded text-xs">
              <p class="font-medium text-red-800 mb-2">📌 Perdas por Norma:</p>
              ${Object.entries(stats.monthLosses).map(([norma, pts]) => `<p class="text-red-700">• ${norma}: ${pts}</p>`).join('')}
            </div>
            ` : ''}
          </div>
          
          <button onclick="openHistory('${child.id}')" class="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded text-sm font-medium transition">
            Ver histórico completo
          </button>
        </div>
      `;
      
      container.appendChild(card);
    });
  } catch (e) { console.error(e); }
}

function switchTab(el, tabType) {
  // el: the clicked button element
  if (!el) return;
  const parent = el.closest('.rounded-lg') || el.closest('[data-card]') || el.parentElement;
  if (!parent) return;

  const contentsAll = parent.querySelectorAll('.tab-content');
  const btnsAll = parent.querySelectorAll('.tab-btn');

  contentsAll.forEach(c => c.style.display = 'none');
  btnsAll.forEach(b => {
    b.classList.remove('border-blue-600', 'text-blue-600');
    b.classList.add('border-gray-200', 'text-gray-500');
  });

  const content = parent.querySelector(`.tab-content[data-tab="${tabType}"]`);
  const btn = parent.querySelector(`.tab-btn[data-tab="${tabType}"]`);

  if (content) content.style.display = 'block';
  if (btn) {
    btn.classList.remove('border-gray-200', 'text-gray-500');
    btn.classList.add('border-blue-600', 'text-blue-600');
  }
}

async function loadRecentActivity() {
  try {
    const children = await api('/api/children');
    const tbody = document.getElementById('recentActivity');
    tbody.innerHTML = '';
    
    let allRecords = [];
    Object.values(children).forEach(child => {
      (child.historico || []).forEach(record => {
        allRecords.push({
          child: child.nome,
          date: new Date(record.data),
          ...record
        });
      });
    });
    
    allRecords.sort((a, b) => b.date - a.date);
    const recent = allRecords.slice(0, 5);
    
    if (recent.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="px-6 py-4 text-center text-sm text-gray-500">Nenhum registro encontrado</td></tr>';
      return;
    }
    
    recent.forEach(record => {
      const tr = document.createElement('tr');
      const pointsColor = record.pontos > 0 ? 'text-green-600' : record.pontos < 0 ? 'text-red-600' : 'text-gray-800';
      
      tr.innerHTML = `
        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${record.date.toLocaleString('pt-BR')}</td>
        <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${record.child}</td>
        <td class="px-6 py-4 text-sm text-gray-900">${record.norma}</td>
        <td class="px-6 py-4 whitespace-nowrap text-sm ${pointsColor} font-bold">${record.pontos > 0 ? '+' : ''}${record.pontos}</td>
        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${record.educador}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) { console.error(e); }
}

// ============ History Modal ============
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
    header.className = 'p-3 mb-3 bg-blue-100 rounded border-l-4 border-blue-500';
    header.innerHTML = `
      <div class="font-medium mb-2">⭐ Pontuação Atual: <span class="${child.pontos > 0 ? 'text-green-600' : child.pontos < 0 ? 'text-red-600' : ''}">${child.pontos}</span></div>
      <div class="text-sm">📌 <strong>Ganhos:</strong> +${totalGanho}</div>
      <div class="text-sm">📌 <strong>Perdas:</strong> -${Math.abs(totalPerdido)}</div>
    `;
    list.appendChild(header);
    
    // ganhos por norma
    if (Object.keys(normasGanhos).length > 0) {
      const gainSection = document.createElement('div');
      gainSection.className = 'p-3 mb-3 border-l-4 border-green-500 bg-green-50 rounded';
      gainSection.innerHTML = '<div class="font-medium mb-2 text-green-800">🟢 Ganhos por Norma:</div>';
      Object.entries(normasGanhos).forEach(([norma, pts]) => {
        const item = document.createElement('div');
        item.className = 'text-sm ml-2 mb-1 text-green-700';
        item.textContent = `• ${norma}: +${pts}`;
        gainSection.appendChild(item);
      });
      list.appendChild(gainSection);
    }
    
    // perdas por norma
    if (Object.keys(normasPerdas).length > 0) {
      const lossSection = document.createElement('div');
      lossSection.className = 'p-3 mb-3 border-l-4 border-red-500 bg-red-50 rounded';
      lossSection.innerHTML = '<div class="font-medium mb-2 text-red-800">🔴 Perdas por Norma:</div>';
      Object.entries(normasPerdas).forEach(([norma, pts]) => {
        const item = document.createElement('div');
        item.className = 'text-sm ml-2 mb-1 text-red-700';
        item.textContent = `• ${norma}: ${pts}`;
        lossSection.appendChild(item);
      });
      list.appendChild(lossSection);
    }
    
    // footer com data
    const footer = document.createElement('div');
    footer.className = 'p-3 text-sm text-gray-600 border-t mt-3';
    footer.innerHTML = `🔄 Atualizado em: ${new Date().toLocaleString('pt-BR')}`;
    list.appendChild(footer);
    
    // histórico detalhado (lista reversamente para ver mais recentes primeiro)
    const detailSection = document.createElement('div');
    detailSection.className = 'mt-4 p-3 bg-gray-50 rounded';
    detailSection.innerHTML = '<div class="font-medium mb-2">📋 Histórico Detalhado:</div>';
    (child.historico||[]).slice().reverse().forEach(h => {
      const li = document.createElement('div');
      li.className = 'p-2 border-b text-sm flex justify-between items-center';
      const dateStr = new Date(h.data).toLocaleString('pt-BR');
      li.innerHTML = `
        <div>
          <div class="font-medium">${h.norma}: <span class="${h.pontos > 0 ? 'text-green-600' : 'text-red-600'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</span></div>
          <div class="text-xs text-gray-600">${dateStr} — ${h.educador} — qtd:${h.qtd}</div>
        </div>
        <button class="deleteRegistro px-2 py-1 bg-red-500 hover:bg-red-600 text-white text-xs rounded" data-child="${id}" data-data="${h.data}">Apagar</button>
      `;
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

// ============ Registro Form ============
async function setupRegistroForm() {
  try {
    const [normas, educadores] = await Promise.all([api('/api/normas'), api('/api/educadores')]);
    
    const normaSelect = document.getElementById('normaSelect');
    normaSelect.innerHTML = '<option value="">Selecione uma norma</option>';
    Object.entries(normas).forEach(([id, n]) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `${n.descricao} (${n.pontos > 0 ? '+' : ''}${n.pontos} pts)`;
      normaSelect.appendChild(opt);
    });
    
    const eduSelect = document.getElementById('educadorSelect');
    eduSelect.innerHTML = '<option value="">Selecione um educador</option>';
    Object.entries(educadores).forEach(([id, name]) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      eduSelect.appendChild(opt);
    });
  } catch (e) { console.error(e); }
}

// ============ Modal Functions ============
function showModal(id) { 
  document.getElementById(id).classList.remove('hidden'); 
}

function closeModal(id) { 
  document.getElementById(id).classList.add('hidden'); 
}

// ============ Ranking Modal ============
async function openRankingModal() {
  try {
    const data = await api('/api/dashboard');
    const rankingContent = document.getElementById('rankingContent');
    rankingContent.innerHTML = '';
    
    if (data.ranking.length === 0) {
      rankingContent.innerHTML = '<p class="text-center text-gray-500">Nenhum dado disponível</p>';
      return;
    }
    
    data.ranking.forEach((child, index) => {
      const rankPoints = typeof child.mes === 'number' ? child.mes : (child.pontos || 0);
      const div = document.createElement('div');
      const colorClass = rankPoints > 0 ? 'bg-green-50 border-green-200' : rankPoints < 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200';
      const pointsColor = rankPoints > 0 ? 'text-green-600' : rankPoints < 0 ? 'text-red-600' : 'text-gray-800';
      
      let medal = '';
      if (index === 0) medal = '🥇';
      else if (index === 1) medal = '🥈';
      else if (index === 2) medal = '🥉';
      else medal = `#${index + 1}`;
      
      div.className = `p-4 rounded border-l-4 ${colorClass}`;
      div.innerHTML = `
        <div class="flex justify-between items-center">
          <div class="flex items-center">
            <span class="text-2xl mr-3">${medal}</span>
            <div>
              <h4 class="font-medium text-gray-900">${child.nome}</h4>
              <p class="text-sm text-gray-500">ID: ${child.id} • Mês</p>
            </div>
          </div>
          <span class="text-2xl font-bold ${pointsColor}">${rankPoints > 0 ? '+' : ''}${rankPoints}</span>
        </div>
      `;
      rankingContent.appendChild(div);
    });
    
    showModal('rankingModal');
  } catch (e) {
    console.error(e);
    alert('Erro ao carregar ranking: ' + e.message);
  }
}

// ============ Settings ============
async function loadSettingsModal() {
  try {
    const [children, educadores, normas] = await Promise.all([
      api('/api/children'),
      api('/api/educadores'),
      api('/api/normas')
    ]);
    
    const settingsContent = document.getElementById('settingsContent');
    settingsContent.innerHTML = `
      <div class="border-b border-gray-200 mb-6">
        <nav class="flex space-x-8 overflow-x-auto">
          <button onclick="showSettingsTab('children')" id="childrenTab" class="settings-tab py-2 px-1 border-b-2 font-medium text-sm border-blue-500 text-blue-600 whitespace-nowrap">
            Crianças
          </button>
          <button onclick="showSettingsTab('educators')" id="educatorsTab" class="settings-tab py-2 px-1 border-b-2 font-medium text-sm border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 whitespace-nowrap">
            Educadores
          </button>
          <button onclick="showSettingsTab('rules')" id="rulesTab" class="settings-tab py-2 px-1 border-b-2 font-medium text-sm border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 whitespace-nowrap">
            Normas
          </button>
          <button onclick="showSettingsTab('scores')" id="scoresTab" class="settings-tab py-2 px-1 border-b-2 font-medium text-sm border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 whitespace-nowrap">
            Pontuações
          </button>
        </nav>
      </div>
      
      <!-- Children Tab -->
      <div id="childrenSettings" class="settings-content">
        <div class="flex justify-between items-center mb-4">
          <h4 class="font-medium text-gray-700">Gerenciar Crianças</h4>
          <button onclick="openAddChildModal()" class="bg-blue-600 hover:bg-blue-700 text-white py-1 px-3 rounded-md text-sm transition whitespace-nowrap">
            <i class="fas fa-plus mr-1"></i> Adicionar
          </button>
        </div>
        <div class="overflow-x-auto border rounded">
          <table class="min-w-full divide-y divide-gray-200 text-sm">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-2 text-left font-medium text-gray-700">ID</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Nome</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Pontos</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Ações</th>
              </tr>
            </thead>
            <tbody id="childrenList" class="bg-white divide-y divide-gray-200">
            </tbody>
          </table>
        </div>
      </div>
      
      <!-- Educators Tab -->
      <div id="educatorsSettings" class="settings-content hidden">
        <div class="flex justify-between items-center mb-4">
          <h4 class="font-medium text-gray-700">Gerenciar Educadores</h4>
          <button onclick="openAddEducadorModal()" class="bg-green-600 hover:bg-green-700 text-white py-1 px-3 rounded-md text-sm transition whitespace-nowrap">
            <i class="fas fa-plus mr-1"></i> Adicionar
          </button>
        </div>
        <div class="overflow-x-auto border rounded">
          <table class="min-w-full divide-y divide-gray-200 text-sm">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-2 text-left font-medium text-gray-700">ID</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Nome</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Ações</th>
              </tr>
            </thead>
            <tbody id="educatoresList" class="bg-white divide-y divide-gray-200">
            </tbody>
          </table>
        </div>
      </div>
      
      <!-- Rules Tab -->
      <div id="rulesSettings" class="settings-content hidden">
        <div class="flex justify-between items-center mb-4">
          <h4 class="font-medium text-gray-700">Gerenciar Normas</h4>
          <button onclick="openAddNormaModal()" class="bg-yellow-600 hover:bg-yellow-700 text-white py-1 px-3 rounded-md text-sm transition whitespace-nowrap">
            <i class="fas fa-plus mr-1"></i> Adicionar
          </button>
        </div>
        <div class="overflow-x-auto border rounded">
          <table class="min-w-full divide-y divide-gray-200 text-sm">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-2 text-left font-medium text-gray-700">ID</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Descrição</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Pontos</th>
                <th class="px-4 py-2 text-left font-medium text-gray-700">Ações</th>
              </tr>
            </thead>
            <tbody id="normasList" class="bg-white divide-y divide-gray-200">
            </tbody>
          </table>
        </div>
      </div>
      
      <!-- Scores Tab -->
      <div id="scoresSettings" class="settings-content hidden">
        <div class="flex justify-between items-center mb-4">
          <h4 class="font-medium text-gray-700">Editar Pontuações</h4>
        </div>
        <div id="scoresList" class="space-y-4">
          <!-- Scores will be loaded here -->
        </div>
      </div>
    `;
    
    // Populate children list
    const childrenListBody = document.getElementById('childrenList');
    Object.entries(children).forEach(([id, child]) => {
      const tr = document.createElement('tr');
      const pointsColor = child.pontos > 0 ? 'text-green-600' : child.pontos < 0 ? 'text-red-600' : '';
      tr.innerHTML = `
        <td class="px-4 py-3 text-gray-500">${id}</td>
        <td class="px-4 py-3 font-medium text-gray-900">${child.nome}</td>
        <td class="px-4 py-3 ${pointsColor} font-bold">${child.pontos}</td>
        <td class="px-4 py-3 text-right space-x-1">
          <button onclick="editChildModal('${id}')" class="text-blue-600 hover:text-blue-900 text-xs py-1 px-2 rounded hover:bg-blue-50">Editar</button>
          <button onclick="deleteChildFromSettings('${id}')" class="text-red-600 hover:text-red-900 text-xs py-1 px-2 rounded hover:bg-red-50">Excluir</button>
        </td>
      `;
      childrenListBody.appendChild(tr);
    });
    
    // Populate educators list
    const educatoresListBody = document.getElementById('educatoresList');
    Object.entries(educadores).forEach(([id, name]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="px-4 py-3 text-gray-500">${id}</td>
        <td class="px-4 py-3 font-medium text-gray-900">${name}</td>
        <td class="px-4 py-3 text-right space-x-1">
          <button onclick="editEducadorModal('${id}')" class="text-blue-600 hover:text-blue-900 text-xs py-1 px-2 rounded hover:bg-blue-50">Editar</button>
          <button onclick="deleteEducadorFromSettings('${id}')" class="text-red-600 hover:text-red-900 text-xs py-1 px-2 rounded hover:bg-red-50">Excluir</button>
        </td>
      `;
      educatoresListBody.appendChild(tr);
    });
    
    // Populate normas list
    const normasListBody = document.getElementById('normasList');
    Object.entries(normas).forEach(([id, norma]) => {
      const tr = document.createElement('tr');
      const pointsColor = norma.pontos > 0 ? 'text-green-600' : norma.pontos < 0 ? 'text-red-600' : '';
      tr.innerHTML = `
        <td class="px-4 py-3 text-gray-500">${id}</td>
        <td class="px-4 py-3 text-gray-900">${norma.descricao}</td>
        <td class="px-4 py-3 ${pointsColor} font-bold">${norma.pontos > 0 ? '+' : ''}${norma.pontos}</td>
        <td class="px-4 py-3 text-right space-x-1">
          <button onclick="editNormaModal('${id}')" class="text-blue-600 hover:text-blue-900 text-xs py-1 px-2 rounded hover:bg-blue-50">Editar</button>
          <button onclick="deleteNormaFromSettings('${id}')" class="text-red-600 hover:text-red-900 text-xs py-1 px-2 rounded hover:bg-red-50">Excluir</button>
        </td>
      `;
      normasListBody.appendChild(tr);
    });
    
    // Load scores tab
    await loadScoresTab(children);
  } catch (e) {
    console.error(e);
    alert('Erro ao carregar configurações: ' + e.message);
  }
}

async function loadScoresTab(children) {
  try {
    const scoresList = document.getElementById('scoresList');
    scoresList.innerHTML = '';
    
    Object.entries(children).forEach(([id, child]) => {
      const pontuacoes = child.pontuacoes || {
        semana1: { pontos: 0 },
        semana2: { pontos: 0 },
        semana3: { pontos: 0 },
        semana4: { pontos: 0 }
      };
      
      const card = document.createElement('div');
      card.className = 'p-4 bg-gray-50 rounded border';
      
      let html = `
        <h5 class="font-medium mb-3 flex items-center">
          <i class="fas fa-star text-yellow-500 mr-2"></i> ${child.nome} (ID: ${id})
        </h5>
        <div class="space-y-2 mb-4">
      `;
      
      for (let week = 1; week <= 4; week++) {
        const weekKey = `semana${week}`;
        const weekData = pontuacoes[weekKey] || { pontos: 0 };
        html += `
          <div class="flex items-center gap-2">
            <label class="w-20 text-sm font-medium">Semana ${week}:</label>
            <input type="number" value="${weekData.pontos}" class="flex-1 p-2 border rounded text-sm score-input" data-child-id="${id}" data-week="${week}">
          </div>
        `;
      }
      
      html += `
        </div>
        <button onclick="saveChildScores('${id}')" class="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded text-sm font-medium transition">
          Salvar Pontuações
        </button>
      `;
      
      card.innerHTML = html;
      scoresList.appendChild(card);
    });
  } catch (e) {
    console.error(e);
  }
}

async function saveChildScores(childId) {
  try {
    const inputs = document.querySelectorAll(`input[data-child-id="${childId}"]`);
    const pontuacoes = {};
    
    inputs.forEach(input => {
      const week = input.dataset.week;
      const pontos = parseInt(input.value) || 0;
      pontuacoes[`semana${week}`] = { pontos };
    });
    
    await api(`/api/children/${childId}/scores`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pontuacoes })
    });
    
    alert('Pontuações salvas com sucesso!');
    loadSettingsModal();
  } catch (e) {
    alert('Erro ao salvar pontuações: ' + e.message);
  }
}

function showSettingsTab(tab) {
  document.querySelectorAll('.settings-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.settings-tab').forEach(el => {
    el.classList.remove('border-blue-500', 'text-blue-600');
    el.classList.add('border-transparent', 'text-gray-500');
  });
  
  document.getElementById(tab + 'Settings').classList.remove('hidden');
  document.getElementById(tab + 'Tab').classList.remove('border-transparent', 'text-gray-500');
  document.getElementById(tab + 'Tab').classList.add('border-blue-500', 'text-blue-600');
}

// Add Child Modal
function openAddChildModal() {
  const nome = prompt('Nome da criança:');
  if (!nome) return;
  
  api('/api/children', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ nome })
  }).then(() => {
    alert('Criança adicionada com sucesso!');
    loadSettingsModal();
  }).catch(e => alert('Erro: ' + e.message));
}

async function editChildModal(id) {
  try {
    // Criar modal customizado para editar criança com ID
    const children = await api('/api/children');
    const child = children[id];
    
    const html = `
      <div class="space-y-4">
        <div>
          <label class="block font-medium mb-2">ID:</label>
          <input type="text" id="editChildId" value="${id}" class="w-full p-2 border rounded" placeholder="ID da criança">
        </div>
        <div>
          <label class="block font-medium mb-2">Nome:</label>
          <input type="text" id="editChildName" value="${child.nome}" class="w-full p-2 border rounded" placeholder="Nome da criança">
        </div>
        <div class="flex gap-2 justify-end pt-4">
          <button onclick="closeEditChildDialog()" class="bg-gray-300 hover:bg-gray-400 text-gray-800 py-2 px-4 rounded">Cancelar</button>
          <button onclick="confirmEditChild('${id}')" class="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded">Salvar</button>
        </div>
      </div>
    `;
    
    // Mostrar em um div temporário (pode ser melhorado com um modal real)
    const modal = document.createElement('div');
    modal.id = 'editChildDialog';
    modal.className = 'fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50';
    modal.innerHTML = `
      <div class="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6" style="background-color: var(--panel);">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-xl font-bold">Editar Criança</h3>
          <button onclick="closeEditChildDialog()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        ${html}
      </div>
    `;
    
    document.body.appendChild(modal);
    
  } catch (e) {
    alert('Erro: ' + e.message);
  }
}

function closeEditChildDialog() {
  const modal = document.getElementById('editChildDialog');
  if (modal) modal.remove();
}

async function confirmEditChild(oldId) {
  try {
    const newId = document.getElementById('editChildId').value.trim();
    const nome = document.getElementById('editChildName').value.trim();
    
    if (!newId || !nome) {
      alert('ID e Nome são obrigatórios');
      return;
    }
    
    const children = await api('/api/children');
    
    // Se o ID foi alterado
    if (newId !== oldId) {
      // Verificar se novo ID já existe
      if (children[newId]) {
        alert('Já existe uma criança com este ID!');
        return;
      }
      
      // Deletar antiga
      await api(`/api/children/${oldId}`, { method: 'DELETE' });
      
      // Criar nova com dados da antiga
      const oldChild = children[oldId];
      await api('/api/children', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newId,
          nome: nome,
          pontos: oldChild.pontos,
          historico: oldChild.historico,
          pontuacoes: oldChild.pontuacoes
        })
      });
    } else {
      // Apenas atualizar nome
      await api(`/api/children/${oldId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome })
      });
    }
    
    alert('Criança atualizada com sucesso!');
    closeEditChildDialog();
    loadSettingsModal();
  } catch (e) {
    alert('Erro: ' + e.message);
  }
}

async function deleteChildFromSettings(id) {
  if (!confirm('Tem certeza?')) return;
  try {
    await api(`/api/children/${id}`, { method: 'DELETE' });
    alert('Criança removida!');
    loadSettingsModal();
  } catch (e) {
    alert('Erro: ' + e.message);
  }
}

// Add Educador Modal
function openAddEducadorModal() {
  const name = prompt('Nome do educador:');
  if (!name) return;
  
  api('/api/educadores', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ name })
  }).then(() => {
    alert('Educador adicionado com sucesso!');
    loadSettingsModal();
  }).catch(e => alert('Erro: ' + e.message));
}

function editEducadorModal(id) {
  const name = prompt('Novo nome:');
  if (!name) return;
  
  api(`/api/educadores/${id}`, {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ name })
  }).then(() => {
    alert('Educador atualizado!');
    loadSettingsModal();
  }).catch(e => alert('Erro: ' + e.message));
}

async function deleteEducadorFromSettings(id) {
  if (!confirm('Tem certeza?')) return;
  try {
    await api(`/api/educadores/${id}`, { method: 'DELETE' });
    alert('Educador removido!');
    loadSettingsModal();
  } catch (e) {
    alert('Erro: ' + e.message);
  }
}

// Add Norma Modal
function openAddNormaModal() {
  const descricao = prompt('Descrição da norma:');
  if (!descricao) return;
  const pontos = prompt('Pontos (ex: 1 ou -10):', '1');
  if (!pontos) return;
  
  api('/api/normas', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ descricao, pontos: parseInt(pontos) })
  }).then(() => {
    alert('Norma adicionada com sucesso!');
    loadSettingsModal();
  }).catch(e => alert('Erro: ' + e.message));
}

function editNormaModal(id) {
  const descricao = prompt('Nova descrição:');
  if (!descricao) return;
  const pontos = prompt('Pontos:', '1');
  if (!pontos) return;
  
  api(`/api/normas/${id}`, {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ descricao, pontos: parseInt(pontos) })
  }).then(() => {
    alert('Norma atualizada!');
    loadSettingsModal();
  }).catch(e => alert('Erro: ' + e.message));
}

async function deleteNormaFromSettings(id) {
  if (!confirm('Tem certeza?')) return;
  try {
    await api(`/api/normas/${id}`, { method: 'DELETE' });
    alert('Norma removida!');
    loadSettingsModal();
  } catch (e) {
    alert('Erro: ' + e.message);
  }
}

// ============ Reports ============
async function loadReportsModal() {
  try {
    const [children, educadores] = await Promise.all([
      api('/api/children'),
      api('/api/educadores')
    ]);
    
    const reportsContent = document.getElementById('reportsContent');
    reportsContent.innerHTML = `
      <div class="space-y-6">
        <!-- Download Weekly Report -->
        <div class="p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded border border-blue-300">
          <div class="flex items-center justify-between">
            <div>
              <h5 class="font-medium text-blue-900">📈 Relatório Semanal Completo</h5>
              <p class="text-sm text-blue-800">Abrir relatorio visual completo para impressao, igual ao quadro semanal</p>
            </div>
            <button onclick="previewWeeklyReport()" class="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-md transition font-medium">
              <i class="fas fa-eye mr-2"></i> Pre-visualizar
            </button>
          </div>
        </div>
        
        <!-- Report Type Selection -->
        <div>
          <h4 class="font-medium text-gray-700 mb-4">Tipo de Relatório:</h4>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button onclick="showReportType('child')" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-2 px-3 rounded-md transition flex items-center justify-center text-sm font-medium">
              <i class="fas fa-child mr-2"></i> Por Criança
            </button>
            <button onclick="showReportType('educator')" class="bg-green-100 hover:bg-green-200 text-green-800 py-2 px-3 rounded-md transition flex items-center justify-center text-sm font-medium">
              <i class="fas fa-chalkboard-teacher mr-2"></i> Por Educador
            </button>
            <button onclick="showReportType('period')" class="bg-purple-100 hover:bg-purple-200 text-purple-800 py-2 px-3 rounded-md transition flex items-center justify-center text-sm font-medium">
              <i class="fas fa-calendar-alt mr-2"></i> Por Período
            </button>
          </div>
        </div>
        
        <!-- Child Report -->
        <div id="childReportSection" class="report-section hidden">
          <h4 class="font-medium text-gray-700 mb-3 text-sm">Relatório por Criança:</h4>
          <div class="space-y-2 mb-4">
            <div>
              <label class="block text-gray-700 mb-1 text-xs">Selecione a criança:</label>
              <select id="childReportSelect" class="w-full p-2 border rounded text-sm">
                <option value="">Selecione...</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end">
            <button onclick="generateChildReport()" class="bg-blue-600 hover:bg-blue-700 text-white py-1 px-3 rounded-md transition text-sm">
              Gerar <i class="fas fa-file-alt ml-1"></i>
            </button>
          </div>
        </div>
        
        <!-- Educator Report -->
        <div id="educatorReportSection" class="report-section hidden">
          <h4 class="font-medium text-gray-700 mb-3 text-sm">Relatório por Educador:</h4>
          <div class="space-y-2 mb-4">
            <div>
              <label class="block text-gray-700 mb-1 text-xs">Selecione o educador:</label>
              <select id="educatorReportSelect" class="w-full p-2 border rounded text-sm">
                <option value="">Selecione...</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end">
            <button onclick="generateEducatorReport()" class="bg-green-600 hover:bg-green-700 text-white py-1 px-3 rounded-md transition text-sm">
              Gerar <i class="fas fa-file-alt ml-1"></i>
            </button>
          </div>
        </div>
        
        <!-- Period Report -->
        <div id="periodReportSection" class="report-section hidden">
          <h4 class="font-medium text-gray-700 mb-3 text-sm">Relatório por Período:</h4>
          <div class="space-y-2 mb-4">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-gray-700 mb-1 text-xs">Data inicial:</label>
                <input type="date" id="startDate" class="w-full p-2 border rounded text-sm">
              </div>
              <div>
                <label class="block text-gray-700 mb-1 text-xs">Data final:</label>
                <input type="date" id="endDate" class="w-full p-2 border rounded text-sm">
              </div>
            </div>
          </div>
          <div class="flex justify-end">
            <button onclick="generatePeriodReport()" class="bg-purple-600 hover:bg-purple-700 text-white py-1 px-3 rounded-md transition text-sm">
              Gerar <i class="fas fa-file-alt ml-1"></i>
            </button>
          </div>
        </div>
        
        <!-- Report Results -->
        <div id="reportResults" class="hidden mt-4 p-4 bg-gray-50 rounded border max-h-80 overflow-y-auto">
          <!-- Report results will be displayed here -->
        </div>
      </div>
    `;
    
    // Populate children select
    const childReportSelect = document.getElementById('childReportSelect');
    Object.entries(children).forEach(([id, child]) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `${child.nome} (ID: ${id})`;
      childReportSelect.appendChild(opt);
    });
    
    // Populate educators select
    const educatorReportSelect = document.getElementById('educatorReportSelect');
    Object.entries(educadores).forEach(([id, name]) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      educatorReportSelect.appendChild(opt);
    });
  } catch (e) {
    console.error(e);
    alert('Erro ao carregar relatórios: ' + e.message);
  }
}

function showReportType(type) {
  document.querySelectorAll('.report-section').forEach(el => el.classList.add('hidden'));
  document.getElementById(type + 'ReportSection').classList.remove('hidden');
}

async function previewWeeklyReport() {
  try {
    const children = await api('/api/children');
    const ranking = gerarRanking(children);
    const totalSlots = 9;
    const worstPlace = Math.max(ranking.length, 1);

    function sumValues(obj = {}, absolute = false) {
      const total = Object.values(obj).reduce((a, b) => a + (Number(b) || 0), 0);
      return absolute ? Math.abs(total) : total;
    }

    function readableTextColor(hex) {
      if (!hex || typeof hex !== 'string') return '#ffffff';
      const c = hex.replace('#', '');
      if (c.length !== 6) return '#ffffff';
      const r = parseInt(c.substring(0, 2), 16);
      const g = parseInt(c.substring(2, 4), 16);
      const b = parseInt(c.substring(4, 6), 16);
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      return brightness > 140 ? '#000000' : '#ffffff';
    }

    function escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function buildFilledCard(rankIndex) {
      const ranked = ranking[rankIndex];
      const child = children[ranked.id] || {};
      const weekPoints = ranked.semana;
      const monthPoints = ranked.mes;
      const currentPoints = Number(weekPoints ?? 0);
      const weekStatus = calcularStatusSemanal(weekPoints);
      const monthStatus = calcularStatusMensal(monthPoints);
      const stats = getNormaStats(child);
      const totalGanhos = sumValues(stats.weekGains, false);
      const totalPerdas = sumValues(stats.weekLosses, true);

      const gainsRows = Object.entries(stats.weekGains)
        .map(([norma, pts]) => `<div>* ${escapeHtml(norma)}: +${pts}</div>`)
        .join('');

      const lossesRows = Object.entries(stats.weekLosses)
        .map(([norma, pts]) => `<div>* ${escapeHtml(norma)}: ${pts}</div>`)
        .join('');

      const headerColor = child.cor || '#2563eb';
      const headerTextColor = readableTextColor(headerColor);
      const name = escapeHtml(child.nome || ranked.nome || 'CRIANCA');
      const place = `${rankIndex + 1}o LUGAR`;

      return `
        <section class="report-card">
          <div class="card-header" style="background:${headerColor};color:${headerTextColor};">
            <div class="child-name">${name}</div>
            <div class="child-place">${place}</div>
          </div>
          <div class="card-status">
            <div class="status-cell" style="background:${weekStatus.cor};">SEMANA</div>
            <div class="status-cell" style="background:${monthStatus.cor};">MES</div>
          </div>
          <div class="card-body">
            <div class="line">⭐ Pontuação Atual: ${currentPoints}</div>
            <div class="line spacer"></div>
            <div class="line">📌 Ganhos: +${totalGanhos}</div>
            <div class="line">📌 Perdas: -${totalPerdas}</div>
            <div class="line spacer"></div>
            <div class="line">🟢 Ganhos por Norma:</div>
            ${gainsRows || '<div class="line">* Sem ganhos na semana</div>'}
            <div class="line spacer"></div>
            <div class="line">🔴 Perdas por Norma:</div>
            ${lossesRows || '<div class="line">* Sem perdas na semana</div>'}
          </div>
        </section>
      `;
    }

    function buildEmptyCard() {
      const place = `${worstPlace}o LUGAR`;
      return `
        <section class="report-card">
          <div class="card-header" style="background:#111827;color:#ffffff;">
            <div class="child-name">XXXXX</div>
            <div class="child-place">${place}</div>
          </div>
          <div class="card-status">
            <div class="status-cell" style="background:#dc2626;">SEMANA</div>
            <div class="status-cell" style="background:#dc2626;">MES</div>
          </div>
          <div class="card-body"></div>
        </section>
      `;
    }

    const cards = [];
    for (let i = 0; i < totalSlots; i++) {
      if (i < ranking.length) cards.push(buildFilledCard(i));
      else cards.push(buildEmptyCard());
    }

    const html = `
      <!doctype html>
      <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Relatorio Semanal Casa Lar</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #a9a9a9; color: #000; }
          .page { max-width: 1280px; margin: 0 auto; padding: 8px; }
          .title { text-align: center; color: #fff; background: #0f172a; padding: 8px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 10px; }
          .subtitle { text-align: center; margin-bottom: 8px; font-size: 11px; }
          .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
          .report-card { background: #e5e7eb; border: 1px solid #707070; min-height: 380px; display: flex; flex-direction: column; }
          .card-header { height: 28px; border-bottom: 2px solid #000; display: flex; align-items: center; justify-content: space-between; padding: 0 6px; font-weight: 900; font-size: 22px; }
          .child-name, .child-place { font-size: 22px; line-height: 1; }
          .card-status { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 2px solid #000; }
          .status-cell { text-align: center; font-weight: 900; font-size: 18px; padding: 1px 0; border-right: 1px solid #000; }
          .status-cell:last-child { border-right: 0; }
          .card-body { flex: 1; padding: 4px 6px; font-size: 17px; line-height: 1.08; background-image: repeating-linear-gradient(to bottom, transparent, transparent 24px, #d1d5db 24px, #d1d5db 25px), linear-gradient(to right, transparent 50%, #d1d5db 50%, #d1d5db 51%, transparent 51%); }
          .line { margin: 1px 0; }
          .spacer { height: 8px; }
          .legend-wrap { margin-top: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
          .legend { border: 1px solid #000; background: #111; color: #fff; font-weight: 900; text-align: center; }
          .legend-row { border-top: 1px solid #000; padding: 2px 4px; font-size: 17px; line-height: 1.1; }
          .bg-black { background: #000; color: #fff; }
          .bg-red { background: #ff0000; color: #000; }
          .bg-yellow { background: #ffff00; color: #000; }
          .bg-green { background: #92d050; color: #000; }
          .actions { margin: 8px 0 0; display: flex; justify-content: center; gap: 8px; }
          .btn { border: 1px solid #0f172a; background: #0f172a; color: #fff; padding: 8px 12px; cursor: pointer; font-weight: 700; }
          @page { size: A4 landscape; margin: 6mm; }
          @media print {
            .actions { display: none; }
            .page { max-width: none; padding: 0; }
            .report-card { min-height: 340px; }
            .card-body { font-size: 15px; }
            .legend-row { font-size: 14px; }
          }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="title">RELATORIO SEMANAL - CASA LAR</div>
          <div class="subtitle">Gerado em ${new Date().toLocaleString('pt-BR')}</div>
          <div class="grid">${cards.join('')}</div>

          <div class="legend-wrap">
            <div class="legend">
              <div class="legend-row bg-black">SEMANA</div>
              <div class="legend-row bg-black">ABAIXO DE 0</div>
              <div class="legend-row bg-red">DE 0 A 23</div>
              <div class="legend-row bg-yellow">DE 24 A 37</div>
              <div class="legend-row bg-green">A PARTIR DE 38</div>
            </div>
            <div class="legend">
              <div class="legend-row bg-black">MES</div>
              <div class="legend-row bg-black">ABAIXO DE 0</div>
              <div class="legend-row bg-red">DE 0 A 91</div>
              <div class="legend-row bg-yellow">DE 92 A 151</div>
              <div class="legend-row bg-green">A PARTIR DE 152</div>
            </div>
          </div>

          <div class="actions">
            <button class="btn" onclick="window.print()">Baixar PDF</button>
          </div>
        </div>
      </body>
      </html>
    `;

    const win = window.open('', '_blank');
    if (!win) {
      alert('Nao foi possivel abrir a janela de relatorio. Verifique o bloqueio de pop-up.');
      return;
    }

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
  } catch (e) {
    console.error(e);
    alert('Erro ao gerar relatorio: ' + e.message);
  }
}

async function downloadWeeklyReport() {
  return previewWeeklyReport();
}
async function generateChildReport() {
  const childId = document.getElementById('childReportSelect').value;
  if (!childId) {
    alert('Selecione uma criança');
    return;
  }
  
  try {
    const children = await api('/api/children');
    const child = children[childId];
    if (!child) {
      alert('Criança não encontrada');
      return;
    }
    
    const reportResults = document.getElementById('reportResults');
    reportResults.innerHTML = '';
    
    // Calculate statistics
    let totalGanhos = 0, totalPerdas = 0;
    const normasStats = {};
    
    (child.historico || []).forEach(record => {
      if (record.pontos > 0) {
        totalGanhos += record.pontos;
      } else {
        totalPerdas += Math.abs(record.pontos);
      }
      
      if (!normasStats[record.norma]) {
        normasStats[record.norma] = { count: 0, total: 0 };
      }
      normasStats[record.norma].count++;
      normasStats[record.norma].total += record.pontos;
    });
    
    let html = `
      <div class="space-y-4">
        <div class="bg-white p-4 rounded border-l-4 border-blue-500">
          <h3 class="font-bold text-lg">📊 Relatório - ${child.nome}</h3>
          <div class="grid grid-cols-3 gap-4 mt-3">
            <div>
              <p class="text-sm text-gray-600">Pontuação Atual</p>
              <p class="text-2xl font-bold ${child.pontos > 0 ? 'text-green-600' : child.pontos < 0 ? 'text-red-600' : ''}">${child.pontos}</p>
            </div>
            <div>
              <p class="text-sm text-gray-600">Total Ganhos</p>
              <p class="text-2xl font-bold text-green-600">+${totalGanhos}</p>
            </div>
            <div>
              <p class="text-sm text-gray-600">Total Perdas</p>
              <p class="text-2xl font-bold text-red-600">-${totalPerdas}</p>
            </div>
          </div>
        </div>
        
        <div class="bg-white p-4 rounded">
          <h4 class="font-medium mb-3">📋 Registros por Norma</h4>
          <div class="space-y-2 max-h-48 overflow-y-auto">
    `;
    
    Object.entries(normasStats).forEach(([norma, stats]) => {
      const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
      html += `
        <div class="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
          <div>
            <p class="font-medium">${norma}</p>
            <p class="text-gray-500">${stats.count} registro(s)</p>
          </div>
          <p class="font-bold ${color}">${stats.total > 0 ? '+' : ''}${stats.total}</p>
        </div>
      `;
    });
    
    html += `
          </div>
        </div>
        
        <div class="bg-white p-4 rounded">
          <h4 class="font-medium mb-3">🕐 Histórico Completo (${(child.historico || []).length} registros)</h4>
          <div class="space-y-1 max-h-48 overflow-y-auto text-xs">
    `;
    
    (child.historico || []).slice().reverse().forEach(record => {
      const dateStr = new Date(record.data).toLocaleString('pt-BR');
      const color = record.pontos > 0 ? 'text-green-600' : 'text-red-600';
      html += `
        <div class="flex justify-between p-2 border-b">
          <div>
            <p class="font-medium">${record.norma}</p>
            <p class="text-gray-500">${dateStr} - ${record.educador}</p>
          </div>
          <p class="font-bold ${color}">${record.pontos > 0 ? '+' : ''}${record.pontos}</p>
        </div>
      `;
    });
    
    html += `
          </div>
        </div>
      </div>
    `;
    
    reportResults.innerHTML = html;
    reportResults.classList.remove('hidden');
  } catch (e) {
    console.error(e);
    alert('Erro ao gerar relatório: ' + e.message);
  }
}

async function generateEducatorReport() {
  const educadorName = document.getElementById('educatorReportSelect').value;
  if (!educadorName) {
    alert('Selecione um educador');
    return;
  }
  
  try {
    const children = await api('/api/children');
    
    let totalRegistros = 0;
    let totalPontos = 0;
    const normasStats = {};
    const childrenStats = {};
    
    Object.values(children).forEach(child => {
      (child.historico || []).forEach(record => {
        if (record.educador === educadorName) {
          totalRegistros++;
          totalPontos += record.pontos || 0;
          
          if (!normasStats[record.norma]) {
            normasStats[record.norma] = { count: 0, total: 0 };
          }
          normasStats[record.norma].count++;
          normasStats[record.norma].total += record.pontos || 0;
          
          if (!childrenStats[child.nome]) {
            childrenStats[child.nome] = { count: 0, total: 0 };
          }
          childrenStats[child.nome].count++;
          childrenStats[child.nome].total += record.pontos || 0;
        }
      });
    });
    
    const reportResults = document.getElementById('reportResults');
    reportResults.innerHTML = '';
    
    let html = `
      <div class="space-y-4">
        <div class="bg-white p-4 rounded border-l-4 border-green-500">
          <h3 class="font-bold text-lg">👨‍🏫 Relatório - ${educadorName}</h3>
          <div class="grid grid-cols-2 gap-4 mt-3">
            <div>
              <p class="text-sm text-gray-600">Total de Registros</p>
              <p class="text-2xl font-bold">${totalRegistros}</p>
            </div>
            <div>
              <p class="text-sm text-gray-600">Total de Pontos</p>
              <p class="text-2xl font-bold ${totalPontos > 0 ? 'text-green-600' : 'text-red-600'}">${totalPontos > 0 ? '+' : ''}${totalPontos}</p>
            </div>
          </div>
        </div>
    `;
    
    if (totalRegistros > 0) {
      html += `
        <div class="bg-white p-4 rounded">
          <h4 class="font-medium mb-3">📋 Normas Aplicadas</h4>
          <div class="space-y-2 max-h-48 overflow-y-auto">
      `;
      
      Object.entries(normasStats).sort((a, b) => b[1].count - a[1].count).forEach(([norma, stats]) => {
        const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
        html += `
          <div class="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
            <div>
              <p class="font-medium">${norma}</p>
              <p class="text-gray-500">${stats.count} vez(es)</p>
            </div>
            <p class="font-bold ${color}">${stats.total > 0 ? '+' : ''}${stats.total}</p>
          </div>
        `;
      });
      
      html += `
          </div>
        </div>
        
        <div class="bg-white p-4 rounded">
          <h4 class="font-medium mb-3">👶 Crianças Registradas</h4>
          <div class="space-y-2 max-h-48 overflow-y-auto">
      `;
      
      Object.entries(childrenStats).sort((a, b) => b[1].count - a[1].count).forEach(([name, stats]) => {
        const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
        html += `
          <div class="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
            <div>
              <p class="font-medium">${name}</p>
              <p class="text-gray-500">${stats.count} registro(s)</p>
            </div>
            <p class="font-bold ${color}">${stats.total > 0 ? '+' : ''}${stats.total}</p>
          </div>
        `;
      });
      
      html += `
          </div>
        </div>
      `;
    } else {
      html += `<p class="text-center text-gray-500 p-4">Nenhum registro encontrado para este educador.</p>`;
    }
    
    html += `</div>`;
    
    reportResults.innerHTML = html;
    reportResults.classList.remove('hidden');
  } catch (e) {
    console.error(e);
    alert('Erro ao gerar relatório: ' + e.message);
  }
}

async function generatePeriodReport() {
  const startDateStr = document.getElementById('startDate').value;
  const endDateStr = document.getElementById('endDate').value;
  
  if (!startDateStr || !endDateStr) {
    alert('Selecione as datas');
    return;
  }
  
  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);
  
  if (startDate > endDate) {
    alert('Data inicial deve ser anterior à data final');
    return;
  }
  
  try {
    const children = await api('/api/children');
    
    let totalRegistros = 0;
    let totalPontos = 0;
    const childrenStats = {};
    const educadoresStats = {};
    const normasStats = {};
    
    Object.values(children).forEach(child => {
      (child.historico || []).forEach(record => {
        const recordDate = new Date(record.data);
        
        if (recordDate >= startDate && recordDate <= endDate) {
          totalRegistros++;
          totalPontos += record.pontos || 0;
          
          if (!childrenStats[child.nome]) {
            childrenStats[child.nome] = { count: 0, total: 0 };
          }
          childrenStats[child.nome].count++;
          childrenStats[child.nome].total += record.pontos || 0;
          
          if (!educadoresStats[record.educador]) {
            educadoresStats[record.educador] = { count: 0, total: 0 };
          }
          educadoresStats[record.educador].count++;
          educadoresStats[record.educador].total += record.pontos || 0;
          
          if (!normasStats[record.norma]) {
            normasStats[record.norma] = { count: 0, total: 0 };
          }
          normasStats[record.norma].count++;
          normasStats[record.norma].total += record.pontos || 0;
        }
      });
    });
    
    const reportResults = document.getElementById('reportResults');
    reportResults.innerHTML = '';
    
    let html = `
      <div class="space-y-4">
        <div class="bg-white p-4 rounded border-l-4 border-purple-500">
          <h3 class="font-bold text-lg">📅 Relatório - ${startDate.toLocaleDateString('pt-BR')} a ${endDate.toLocaleDateString('pt-BR')}</h3>
          <div class="grid grid-cols-2 gap-4 mt-3">
            <div>
              <p class="text-sm text-gray-600">Total de Registros</p>
              <p class="text-2xl font-bold">${totalRegistros}</p>
            </div>
            <div>
              <p class="text-sm text-gray-600">Total de Pontos</p>
              <p class="text-2xl font-bold ${totalPontos > 0 ? 'text-green-600' : 'text-red-600'}">${totalPontos > 0 ? '+' : ''}${totalPontos}</p>
            </div>
          </div>
        </div>
    `;
    
    if (totalRegistros > 0) {
      html += `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="bg-white p-4 rounded">
            <h4 class="font-medium mb-3 text-sm">Top Crianças</h4>
            <div class="space-y-1 max-h-40 overflow-y-auto text-xs">
      `;
      
      Object.entries(childrenStats).sort((a, b) => b[1].total - a[1].total).slice(0, 5).forEach(([name, stats]) => {
        const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
        html += `
          <div class="flex justify-between p-1">
            <span>${name}</span>
            <span class="font-bold ${color}">${stats.total > 0 ? '+' : ''}${stats.total}</span>
          </div>
        `;
      });
      
      html += `
            </div>
          </div>
          
          <div class="bg-white p-4 rounded">
            <h4 class="font-medium mb-3 text-sm">Top Educadores</h4>
            <div class="space-y-1 max-h-40 overflow-y-auto text-xs">
      `;
      
      Object.entries(educadoresStats).sort((a, b) => b[1].count - a[1].count).slice(0, 5).forEach(([name, stats]) => {
        const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
        html += `
          <div class="flex justify-between p-1">
            <span>${name}</span>
            <span class="font-bold">${stats.count}</span>
          </div>
        `;
      });
      
      html += `
            </div>
          </div>
          
          <div class="bg-white p-4 rounded">
            <h4 class="font-medium mb-3 text-sm">Top Normas</h4>
            <div class="space-y-1 max-h-40 overflow-y-auto text-xs">
      `;
      
      Object.entries(normasStats).sort((a, b) => b[1].count - a[1].count).slice(0, 5).forEach(([name, stats]) => {
        const color = stats.total > 0 ? 'text-green-600' : 'text-red-600';
        html += `
          <div class="flex justify-between p-1">
            <span>${name}</span>
            <span class="font-bold">${stats.count}</span>
          </div>
        `;
      });
      
      html += `
            </div>
          </div>
        </div>
      `;
    } else {
      html += `<p class="text-center text-gray-500 p-4">Nenhum registro encontrado neste período.</p>`;
    }
    
    html += `</div>`;
    
    reportResults.innerHTML = html;
    reportResults.classList.remove('hidden');
  } catch (e) {
    console.error(e);
    alert('Erro ao gerar relatório: ' + e.message);
  }
}

// ============ Dark Mode ============
function applyDark(dark) {
  if (dark) {
    document.body.classList.add('dark');
  } else {
    document.body.classList.remove('dark');
  }
  localStorage.setItem('casa_dark', dark ? '1' : '0');
  const btn = document.getElementById('toggleDarkBtn');
  if (btn) btn.innerHTML = dark ? '<i class="fas fa-sun text-xl"></i>' : '<i class="fas fa-moon text-xl"></i>';
}

// ============ Event Listeners ============
document.addEventListener('DOMContentLoaded', async () => {
  // Dark mode init
  const pref = localStorage.getItem('casa_dark');
  applyDark(pref === '1');
  const darkBtn = document.getElementById('toggleDarkBtn');
  if (darkBtn) darkBtn.addEventListener('click', () => applyDark(!document.body.classList.contains('dark')));

  // User menu
  const userMenuBtn = document.getElementById('userMenuBtn');
  const userMenu = document.getElementById('userMenu');
  if (userMenuBtn) {
    userMenuBtn.addEventListener('click', () => {
      userMenu.classList.toggle('hidden');
    });
  }

  // Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await api('/api/auth/logout', { method: 'POST' });
      location.href = '/';
    });
  }

  // Open Registro Modal
  const openRegistroBtn = document.getElementById('openRegistroBtn');
  if (openRegistroBtn) {
    openRegistroBtn.addEventListener('click', async () => {
      // Reset form
      document.getElementById('childrenInput').value = '';
      document.getElementById('normaSelect').value = '';
      document.getElementById('educadorSelect').value = '';
      document.getElementById('quantidadeInput').value = '1';
      
      await setupRegistroForm();
      showModal('registroModal');
    });
  }

  // Registro Form Submit
  const registroForm = document.getElementById('registroForm');
  if (registroForm) {
    registroForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const childrenText = document.getElementById('childrenInput').value;
      const childrenIds = childrenText.split(/[;,\s]+/).map(s => s.trim()).filter(Boolean);
      
      if (!childrenIds.length) {
        alert('Informe pelo menos uma criança (IDs separados por vírgula)');
        return;
      }
      
      const normaId = document.getElementById('normaSelect').value;
      const educador = document.getElementById('educadorSelect').value;
      const qtd = parseInt(document.getElementById('quantidadeInput').value) || 1;
      const startWeekDate = document.getElementById('startWeekDate').value;
      const endWeekDate = document.getElementById('endWeekDate').value;
      
      if (!normaId || !educador) {
        alert('Selecione a norma e o educador');
        return;
      }
      if (!startWeekDate || !endWeekDate) {
        alert('Selecione a data inicial e final da semana');
        return;
      }
      if (new Date(startWeekDate) > new Date(endWeekDate)) {
        alert('A data inicial da semana deve ser menor ou igual à data final');
        return;
      }
      
      const body = { childrenIds, normaId, qtd, educador, dias: '', startWeekDate, endWeekDate };
      
      try {
        await api('/api/registros', { 
          method: 'POST', 
          headers: {'Content-Type':'application/json'}, 
          body: JSON.stringify(body) 
        });
        alert('Registro salvo com sucesso!');
        closeModal('registroModal');
        loadDashboardData();
      } catch (e) {
        alert('Erro ao salvar registro: ' + e.message);
      }
    });
  }

  // Finalizar semana: consolida os registros pendentes da semana selecionada
  const finalizeWeekBtn = document.getElementById('finalizeWeekBtn');
  if (finalizeWeekBtn) {
    finalizeWeekBtn.addEventListener('click', async () => {
      const startWeekDate = document.getElementById('startWeekDate').value;
      const endWeekDate = document.getElementById('endWeekDate').value;
      if (!startWeekDate || !endWeekDate) {
        alert('Selecione a data inicial e final da semana para finalizar');
        return;
      }
      if (new Date(startWeekDate) > new Date(endWeekDate)) {
        alert('A data inicial da semana deve ser menor ou igual à data final');
        return;
      }
      if (!confirm(`Finalizar lançamento da semana de ${startWeekDate} a ${endWeekDate}?`)) return;

      try {
        const result = await api('/api/registros/finalizar-semana', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ startWeekDate, endWeekDate })
        });
        alert(`Semana finalizada! Registros: ${result.registrosFinalizados}. Pontos aplicados: ${result.pontosAplicados}.`);
        loadDashboardData();
      } catch (e) {
        alert('Erro ao finalizar semana: ' + e.message);
      }
    });
  }

  // Delete All Records
  const deleteAllBtn = document.getElementById('deleteAllBtn');
  if (deleteAllBtn) {
    deleteAllBtn.addEventListener('click', async () => {
      if (!confirm('Tem certeza que deseja apagar TODOS os registros? Esta ação não pode ser desfeita!')) return;
      try {
        await api('/api/registros/all', { method: 'DELETE' });
        alert('Todos os registros foram apagados');
        loadDashboardData();
      } catch (e) {
        alert('Erro ao apagar registros: ' + e.message);
      }
    });
  }

  // Reports Button
  const openReportsBtn = document.getElementById('openReportsBtn');
  if (openReportsBtn) {
    openReportsBtn.addEventListener('click', async () => {
      await loadReportsModal();
      showModal('reportsModal');
    });
  }

  // Settings Button
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  if (openSettingsBtn) {
    openSettingsBtn.addEventListener('click', async () => {
      await loadSettingsModal();
      showModal('settingsModal');
    });
  }

  // Ranking Button
  const openRankingBtn = document.getElementById('openRankingBtn');
  if (openRankingBtn) {
    openRankingBtn.addEventListener('click', () => {
      openRankingModal();
    });
  }

  // Load dashboard on page load
  loadDashboardData();
});
