const API = '/api';
const STORAGE_KEY = 'video_script_cards';

// ---------- State ----------
let savedCards = loadSavedCards();
let currentModalCardId = null;
let modalEditMode = false;
let lastParseResults = [];

// ---------- Tab ----------
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    const id = tab.dataset.tab;
    document.getElementById(`panel-${id}`).classList.add('active');
    if (id === 'trending') loadTrendingFilters().then(() => loadTrending());
  });
});

// ---------- Parse ----------
const urlInput = document.getElementById('url-input');
const parseBtn = document.getElementById('parse-btn');
const parseStatus = document.getElementById('parse-status');
const parseResults = document.getElementById('parse-results');

parseBtn.addEventListener('click', async () => {
  const raw = urlInput.value.trim();
  const urls = raw ? raw.split(/\n/).map((u) => u.trim()).filter(Boolean) : [];
  if (!urls.length) {
    parseStatus.textContent = '请至少输入一个 URL';
    parseStatus.className = 'status error';
    return;
  }
  parseStatus.textContent = '解析中…';
  parseStatus.className = 'status';
  parseBtn.disabled = true;
  try {
    const res = await fetch(`${API}/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls }),
    });
    const data = await res.json();
    if (!res.ok) {
      parseStatus.textContent = data.error || '解析失败';
      parseStatus.className = 'status error';
      if (data.needManual) renderManualForm(data.url, data.platform);
      return;
    }
    parseStatus.textContent = `成功解析 ${data.results.length} 条`;
    parseStatus.className = 'status success';
    lastParseResults = data.results;
    renderParseResults(data.results);
  } catch (e) {
    parseStatus.textContent = '网络错误：' + e.message;
    parseStatus.className = 'status error';
  } finally {
    parseBtn.disabled = false;
  }
});

function renderParseResults(results) {
  parseResults.innerHTML = results
    .map(
      (r, i) => `
    <div class="script-card glass" data-url="${escapeAttr(r.url)}" data-platform="${escapeAttr(r.platform)}" data-result-index="${i}">
      <div class="card-thumb">${r.thumbnail ? `<img src="${escapeAttr(r.thumbnail)}" alt="" />` : '<span class="no-thumb">无封面</span>'}</div>
      <div class="card-meta">
        <span class="badge platform-${r.platform}">${platformName(r.platform)}</span>
        ${r.needManual ? '<span class="badge manual">需补全</span>' : ''}
      </div>
      <h3 class="card-title">${escapeHtml(r.title || '无标题')}</h3>
      <div class="card-stats">
        <span>时长 ${r.durationFormatted || '0:00'}</span>
        ${r.likes != null ? `<span>点赞 ${formatNum(r.likes)}</span>` : ''}
        ${r.completionRate != null ? `<span>完播 ${(r.completionRate * 100).toFixed(0)}%</span>` : ''}
        ${r.favorites != null ? `<span>收藏 ${formatNum(r.favorites)}</span>` : ''}
        ${r.comments != null ? `<span>评论 ${formatNum(r.comments)}</span>` : ''}
      </div>
      <div class="card-actions">
        <button type="button" class="btn-ghost btn-sm save-script-btn">保存为卡片</button>
      </div>
      ${r.needManual ? '<div class="manual-form-wrap"></div>' : ''}
    </div>
  `
    )
    .join('');

  parseResults.querySelectorAll('.save-script-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.script-card');
      const url = card.dataset.url;
      const platform = card.dataset.platform;
      const manualWrap = card.querySelector('.manual-form-wrap');
      const idx = card.dataset.resultIndex != null ? parseInt(card.dataset.resultIndex, 10) : -1;
      const baseResult = idx >= 0 && lastParseResults[idx] ? lastParseResults[idx] : {};
      let payload = {
        url,
        platform,
        title: baseResult.title || card.querySelector('.card-title')?.textContent || '',
        description: baseResult.description || '',
        transcript: baseResult.transcript || '',
        durationFormatted: baseResult.durationFormatted || '0:00',
        thumbnail: baseResult.thumbnail || '',
        likes: baseResult.likes ?? null,
        completionRate: baseResult.completionRate ?? null,
        favorites: baseResult.favorites ?? null,
        comments: baseResult.comments ?? null,
        coreElements: baseResult.coreElements || [],
        language: baseResult.language || 'auto',
      };
      const form = manualWrap?.querySelector('.manual-form');
      if (form) {
        payload.title = form.querySelector('[name="title"]')?.value || payload.title;
        payload.description = form.querySelector('[name="description"]')?.value || payload.description;
        payload.transcript = form.querySelector('[name="transcript"]')?.value || payload.transcript;
        const d = form.querySelector('[name="duration"]')?.value;
        if (d) payload.durationFormatted = d;
        const likes = form.querySelector('[name="likes"]')?.value;
        if (likes !== '') payload.likes = parseInt(likes, 10);
        const completion = form.querySelector('[name="completionRate"]')?.value;
        if (completion !== '') payload.completionRate = parseFloat(completion);
        const fav = form.querySelector('[name="favorites"]')?.value;
        if (fav !== '') payload.favorites = parseInt(fav, 10);
        const comments = form.querySelector('[name="comments"]')?.value;
        if (comments !== '') payload.comments = parseInt(comments, 10);
      }
      saveNewCard(payload);
      renderSavedCards();
    });
  });

  results.forEach((r, i) => {
    if (r.needManual) {
      const card = parseResults.querySelectorAll('.script-card')[i];
      const wrap = card?.querySelector('.manual-form-wrap');
      if (wrap) wrap.appendChild(renderManualFormEl(r));
    }
  });
}

function renderManualForm(url, platform) {
  parseResults.innerHTML = `
    <div class="script-card glass manual-prompt">
      <p>该平台暂不支持自动解析，请将标题、正文与口播原文粘贴到下方后保存。</p>
      <div class="manual-form-wrap" data-url="${escapeAttr(url)}" data-platform="${escapeAttr(platform)}"></div>
    </div>
  `;
  const wrap = parseResults.querySelector('.manual-form-wrap');
  if (wrap) wrap.appendChild(renderManualFormEl({ url, platform, needManual: true, manualHint: '' }));
}

function renderManualFormEl(r) {
  const div = document.createElement('div');
  div.className = 'manual-form';
  div.innerHTML = `
    ${r.manualHint ? `<p class="hint">${escapeHtml(r.manualHint)}</p>` : ''}
    <label>标题 <input type="text" name="title" value="${escapeAttr(r.title || '')}" placeholder="视频/播客标题" /></label>
    <label>正文/介绍 <textarea name="description" rows="2" placeholder="视频介绍或正文">${escapeAttr(r.description || '')}</textarea></label>
    <label>口播原文 <textarea name="transcript" rows="6" placeholder="完整口播文字或字幕内容">${escapeAttr(r.transcript || '')}</textarea></label>
    <div class="row-fields">
      <label>时长 <input type="text" name="duration" value="${escapeAttr(r.durationFormatted || '')}" placeholder="如 5:30" /></label>
      <label>点赞 <input type="number" name="likes" value="${r.likes ?? ''}" placeholder="-" min="0" /></label>
      <label>完播率(0-1) <input type="number" name="completionRate" step="0.01" value="${r.completionRate ?? ''}" placeholder="-" min="0" max="1" /></label>
      <label>收藏 <input type="number" name="favorites" value="${r.favorites ?? ''}" placeholder="-" min="0" /></label>
      <label>评论数 <input type="number" name="comments" value="${r.comments ?? ''}" placeholder="-" min="0" /></label>
    </div>
  `;
  return div;
}

// ---------- Saved cards ----------
function loadSavedCards() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSavedCards() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCards));
}

function saveNewCard(payload) {
  const card = {
    id: 'card-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9),
    createdAt: new Date().toISOString(),
    url: payload.url || '',
    platform: payload.platform || 'unknown',
    title: payload.title || '',
    description: payload.description || '',
    transcript: payload.transcript || '',
    durationFormatted: payload.durationFormatted || '0:00',
    likes: payload.likes ?? null,
    completionRate: payload.completionRate ?? null,
    favorites: payload.favorites ?? null,
    comments: payload.comments ?? null,
    coreElements: Array.isArray(payload.coreElements) ? payload.coreElements : [],
    language: payload.language || 'auto',
    thumbnail: payload.thumbnail || '',
  };
  savedCards.unshift(card);
  saveSavedCards();
}

function renderSavedCards() {
  const el = document.getElementById('saved-cards');
  if (savedCards.length === 0) {
    el.innerHTML = '<p class="empty">暂无保存的脚本卡片，解析后可点击「保存为卡片」。</p>';
    return;
  }
  el.innerHTML = savedCards
    .map(
      (c) => `
    <div class="saved-card glass" data-id="${escapeAttr(c.id)}">
      <div class="saved-card-thumb">${c.thumbnail ? `<img src="${escapeAttr(c.thumbnail)}" alt="" />` : '<span class="no-thumb">无封面</span>'}</div>
      <span class="badge platform-${c.platform}">${platformName(c.platform)}</span>
      <h3>${escapeHtml(c.title || '无标题')}</h3>
      <p class="saved-meta">${escapeHtml(c.durationFormatted)} · ${formatCardDate(c.createdAt)}</p>
      <div class="saved-actions">
        <button type="button" class="btn-ghost btn-sm open-card">查看</button>
        <button type="button" class="btn-ghost btn-sm delete-card">删除</button>
      </div>
    </div>
  `
    )
    .join('');

  el.querySelectorAll('.open-card').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.closest('.saved-card').dataset.id));
  });
  el.querySelectorAll('.delete-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.closest('.saved-card').dataset.id;
      savedCards = savedCards.filter((x) => x.id !== id);
      saveSavedCards();
      renderSavedCards();
    });
  });
}

function formatCardDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('zh-CN');
}

// ---------- Modal ----------
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.querySelector('.modal-close');
const modalBackdrop = modal.querySelector('.modal-backdrop');
const modalDownload = document.getElementById('modal-download');
const modalEdit = document.getElementById('modal-edit');
const modalSave = document.getElementById('modal-save');

function openModal(cardId) {
  currentModalCardId = cardId;
  modalEditMode = false;
  const card = savedCards.find((c) => c.id === cardId);
  if (!card) return;
  modalTitle.textContent = '脚本详情';
  modalBody.innerHTML = cardDetailHtml(card);
  modal.classList.remove('hidden');
  modalSave.textContent = '保存';
  modalEdit.textContent = '编辑';
}

function cardDetailHtml(card, editable = false) {
  const field = (label, value, name, tag = 'input', extra = '') => {
    const v = escapeAttr(String(value ?? ''));
    if (editable) {
      if (tag === 'textarea') return `<label>${label}<textarea name="${name}" rows="4">${v}</textarea></label>`;
      return `<label>${label}<input type="text" name="${name}" value="${v}" ${extra} /></label>`;
    }
    return `<div class="detail-row"><span class="label">${label}</span><span class="value">${escapeHtml(String(value ?? '-'))}</span></div>`;
  };
  return `
    <div class="detail-view">
      ${editable ? '' : `<div class="detail-row"><span class="label">平台</span><span class="value"><span class="badge platform-${card.platform}">${platformName(card.platform)}</span></span></div>`}
      ${field('标题', card.title, 'title', 'input', editable)}
      ${field('正文/介绍', card.description, 'description', 'textarea', editable)}
      ${field('口播原文', card.transcript, 'transcript', 'textarea', editable)}
      ${field('时长', card.durationFormatted, 'durationFormatted', 'input', editable)}
      ${field('点赞', card.likes, 'likes', 'input', editable ? 'type="number" min="0"' : '')}
      ${field('完播率', card.completionRate != null ? (card.completionRate * 100).toFixed(1) + '%' : null, 'completionRate', 'input', editable ? 'type="number" step="0.01" min="0" max="1"' : '')}
      ${field('收藏', card.favorites, 'favorites', 'input', editable ? 'type="number" min="0"' : '')}
      ${field('评论数', card.comments, 'comments', 'input', editable ? 'type="number" min="0"' : '')}
      ${field('语言', card.language, 'language', 'input', editable)}
      ${(card.coreElements && card.coreElements.length) ? `<div class="detail-row"><span class="label">核心元素</span><span class="value">${card.coreElements.join('、')}</span></div>` : ''}
    </div>
  `;
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);

function closeModal() {
  modal.classList.add('hidden');
  currentModalCardId = null;
}

modalEdit.addEventListener('click', () => {
  if (!currentModalCardId) return;
  const card = savedCards.find((c) => c.id === currentModalCardId);
  if (!card) return;
  modalEditMode = true;
  modalTitle.textContent = '编辑脚本';
  modalBody.innerHTML = cardDetailHtml(card, true);
  if (card.completionRate != null) {
    const el = modalBody.querySelector('[name="completionRate"]');
    if (el) el.value = card.completionRate;
  }
});

modalSave.addEventListener('click', () => {
  if (!currentModalCardId) return;
  if (modalEditMode) {
    const card = savedCards.find((c) => c.id === currentModalCardId);
    if (!card) return;
    const form = modalBody.querySelector('.detail-view');
    if (form) {
      card.title = form.querySelector('[name="title"]')?.value ?? card.title;
      card.description = form.querySelector('[name="description"]')?.value ?? card.description;
      card.transcript = form.querySelector('[name="transcript"]')?.value ?? card.transcript;
      card.durationFormatted = form.querySelector('[name="durationFormatted"]')?.value ?? card.durationFormatted;
      const likes = form.querySelector('[name="likes"]')?.value;
      card.likes = likes === '' ? null : parseInt(likes, 10);
      const cr = form.querySelector('[name="completionRate"]')?.value;
      card.completionRate = cr === '' ? null : parseFloat(cr);
      const fav = form.querySelector('[name="favorites"]')?.value;
      card.favorites = fav === '' ? null : parseInt(fav, 10);
      const comments = form.querySelector('[name="comments"]')?.value;
      card.comments = comments === '' ? null : parseInt(comments, 10);
      card.language = form.querySelector('[name="language"]')?.value ?? card.language;
    }
    saveSavedCards();
    renderSavedCards();
    openModal(currentModalCardId);
  }
  closeModal();
});

modalDownload.addEventListener('click', () => {
  if (!currentModalCardId) return;
  const card = savedCards.find((c) => c.id === currentModalCardId);
  if (!card) return;
  const md = `# ${card.title || '无标题'}\n\n平台: ${platformName(card.platform)}\n时长: ${card.durationFormatted}\n点赞: ${card.likes ?? '-'}\n完播率: ${card.completionRate != null ? (card.completionRate * 100).toFixed(1) + '%' : '-'}\n收藏: ${card.favorites ?? '-'}\n评论: ${card.comments ?? '-'}\n语言: ${card.language ?? '-'}\n\n## 正文/介绍\n\n${card.description || '-'}\n\n## 口播原文\n\n${card.transcript || '-'}\n`;
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (card.title || 'script').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '_') + '.md';
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Trending ----------
let trendingFilters = { themes: [], industries: [] };

async function loadTrendingFilters() {
  try {
    const res = await fetch(`${API}/trending/filters`);
    const data = await res.json();
    if (data.ok) {
      trendingFilters = { themes: data.themes || [], industries: data.industries || [] };
      const themeEl = document.getElementById('filter-theme');
      const industryEl = document.getElementById('filter-industry');
      themeEl.innerHTML = '<option value="">全部主题</option>' + (data.themes || []).map((t) => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
      industryEl.innerHTML = '<option value="">全部行业</option>' + (data.industries || []).map((i) => `<option value="${escapeAttr(i)}">${escapeHtml(i)}</option>`).join('');
    }
  } catch (_) {}
}

async function loadTrending() {
  const platform = document.getElementById('filter-platform').value;
  const theme = document.getElementById('filter-theme').value;
  const industry = document.getElementById('filter-industry').value;
  const q = document.getElementById('search-trending').value.trim();
  const params = new URLSearchParams();
  if (platform) params.set('platform', platform);
  if (theme) params.set('theme', theme);
  if (industry) params.set('industry', industry);
  if (q) params.set('q', q);
  try {
    const res = await fetch(`${API}/trending?${params}`);
    const data = await res.json();
    const list = data.list || [];
    const el = document.getElementById('trending-list');
    if (list.length === 0) {
      el.innerHTML = '<p class="empty">暂无符合条件的爆款内容</p>';
      return;
    }
    el.innerHTML = list
      .map(
        (t) => `
      <div class="trend-card glass">
        <span class="badge platform-${t.platform}">${escapeHtml(t.platformName)}</span>
        <span class="badge theme">${escapeHtml(t.theme)}</span>
        <span class="badge industry">${escapeHtml(t.industry)}</span>
        <h3>${escapeHtml(t.title)}</h3>
        <p class="trend-desc">${escapeHtml(t.description)}</p>
        <div class="trend-stats">
          <span>👍 ${formatNum(t.stats.likes)}</span>
          <span>💬 ${formatNum(t.stats.comments)}</span>
          <span>完播 ${(parseFloat(t.stats.completionRate) * 100).toFixed(0)}%</span>
        </div>
        <p class="trend-duration">${escapeHtml(t.duration)}</p>
      </div>
    `
      )
      .join('');
  } catch (e) {
    document.getElementById('trending-list').innerHTML = '<p class="empty">加载失败：' + escapeHtml(e.message) + '</p>';
  }
}

document.getElementById('apply-trending').addEventListener('click', () => loadTrending());
document.getElementById('search-trending').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadTrending();
});

// ---------- Utils ----------
function platformName(id) {
  const map = { youtube: 'YouTube', xiaohongshu: '小红书', douyin: '抖音', xiaoyuzhou: '小宇宙', unknown: '未知' };
  return map[id] || id;
}

function formatNum(n) {
  if (n == null) return '-';
  if (n >= 1e8) return (n / 1e8).toFixed(1) + '亿';
  if (n >= 1e4) return (n / 1e4).toFixed(1) + '万';
  return String(n);
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ---------- Init ----------
renderSavedCards();
