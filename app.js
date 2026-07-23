(function () {
  const catListEl = document.getElementById('cat-list');
  const gridEl = document.getElementById('grid');
  const loadingEl = document.getElementById('loading');
  const emptyEl = document.getElementById('empty');
  const stageTitle = document.getElementById('stage-title');
  const stageCount = document.getElementById('stage-count');
  const searchEl = document.getElementById('search');
  const extCount = document.getElementById('ext-count');
  const overlay = document.getElementById('inspector-overlay');
  const inspectorTitle = document.getElementById('inspector-title');
  const inspectorStack = document.getElementById('inspector-stack');
  const inspectorDesc = document.getElementById('inspector-desc');
  const inspectorPrompt = document.getElementById('inspector-prompt');
  const inspectorCopy = document.getElementById('inspector-copy');
  const inspectorClose = document.getElementById('inspector-close');

  let categories = [];      // [{id,label,count,withPrompt}]
  let allItems = [];        // flattened {catId, catLabel, ...item}
  let activeCat = 'all';

  fetch('data/index.json')
    .then((r) => r.json())
    .then((idx) => {
      categories = idx;
      const total = idx.reduce((s, c) => s + c.count, 0);
      extCount.textContent = total;
      renderCatList(total);
      return Promise.all(idx.map((c) => fetch(`data/${c.id}.json`).then((r) => r.json())
        .then((items) => items.map((it) => ({ ...it, catId: c.id, catLabel: c.label })))));
    })
    .then((groups) => {
      allItems = groups.flat();
      loadingEl.hidden = true;
      render();
    })
    .catch((err) => {
      loadingEl.textContent = '加载失败: ' + err.message;
    });

  function renderCatList(total) {
    const allRow = catRow('all', '全部', total);
    catListEl.appendChild(allRow);
    categories.forEach((c) => catListEl.appendChild(catRow(c.id, c.label, c.count)));
  }

  function catRow(id, label, count) {
    const div = document.createElement('div');
    div.className = 'cat-item' + (id === activeCat ? ' active' : '');
    div.dataset.cat = id;
    div.innerHTML = `<span>${label}</span><span class="cat-count">${count}</span>`;
    div.addEventListener('click', () => {
      activeCat = id;
      document.querySelectorAll('.cat-item').forEach((el) => el.classList.toggle('active', el.dataset.cat === id));
      render();
    });
    return div;
  }

  function render() {
    const q = searchEl.value.trim().toLowerCase();
    let items = activeCat === 'all' ? allItems : allItems.filter((i) => i.catId === activeCat);
    if (q) {
      items = items.filter((i) =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.stack.toLowerCase().includes(q));
    }
    const catLabel = activeCat === 'all' ? '全部提示词' : (categories.find((c) => c.id === activeCat) || {}).label;
    stageTitle.textContent = catLabel;
    stageCount.textContent = `${items.length} 条`;
    gridEl.innerHTML = '';
    emptyEl.hidden = items.length !== 0;
    const frag = document.createDocumentFragment();
    items.forEach((it) => frag.appendChild(card(it)));
    gridEl.appendChild(frag);
  }

  function card(it) {
    const el = document.createElement('div');
    el.className = 'card';
    const stackChips = it.stack.split(',').slice(0, 4)
      .map((s) => `<span class="chip">${escapeHtml(s.trim())}</span>`).join('');
    el.innerHTML = `
      <span class="card-cat">${it.catLabel}</span>
      <span class="card-title">${escapeHtml(it.title)}</span>
      <p class="card-desc">${escapeHtml(it.description)}</p>
      <div class="card-stack">${stackChips}</div>
    `;
    el.addEventListener('click', () => openInspector(it));
    return el;
  }

  function openInspector(it) {
    inspectorTitle.textContent = it.title;
    inspectorDesc.textContent = it.description;
    inspectorStack.innerHTML = it.stack.split(',')
      .map((s) => `<span class="chip">${escapeHtml(s.trim())}</span>`).join('');
    inspectorPrompt.textContent = it.prompt || '（该条目源仓库缺少 prompt.md，只有描述可参考）';
    inspectorCopy.textContent = 'Copy';
    inspectorCopy.classList.remove('copied');
    inspectorCopy.onclick = () => copyText(it.prompt || it.description, inspectorCopy);
    overlay.hidden = false;
  }

  function copyText(text, btn) {
    const done = () => {
      btn.textContent = 'Copied ✓';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1400);
    };
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch { btn.textContent = '手动复制 (Ctrl+C)'; }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  inspectorClose.addEventListener('click', () => { overlay.hidden = true; });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.hidden = true; });

  searchEl.addEventListener('input', () => { if (allItems.length) render(); });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchEl) {
      e.preventDefault();
      searchEl.focus();
    } else if (e.key === 'Escape') {
      overlay.hidden = true;
    }
  });

  document.querySelectorAll('.copy-btn[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      copyText(target.textContent, btn);
    });
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('in'); });
  });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
})();
