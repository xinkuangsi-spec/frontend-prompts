(function () {
  const catListEl = document.getElementById('cat-list');
  const gridEl = document.getElementById('grid');
  const loadingEl = document.getElementById('loading');
  const emptyEl = document.getElementById('empty');
  const stageTitle = document.getElementById('stage-title');
  const stageCount = document.getElementById('stage-count');
  const stageEl = document.querySelector('.stage');
  const searchEl = document.getElementById('search');
  const extCount = document.getElementById('ext-count');
  const overlay = document.getElementById('inspector-overlay');
  const inspector = overlay.querySelector('.inspector');
  const inspectorTitle = document.getElementById('inspector-title');
  const inspectorStack = document.getElementById('inspector-stack');
  const inspectorDesc = document.getElementById('inspector-desc');
  const inspectorPrompt = document.getElementById('inspector-prompt');
  const inspectorCopy = document.getElementById('inspector-copy');
  const inspectorClose = document.getElementById('inspector-close');
  const navBack = document.getElementById('nav-back');
  const navForward = document.getElementById('nav-forward');
  const navReload = document.getElementById('nav-reload');
  const themeToggle = document.getElementById('theme-toggle');
  const backToTop = document.getElementById('back-to-top');

  let categories = [];      // [{id,label,count,withPrompt}]
  let allItems = [];        // flattened {catId, catLabel, ...item}
  let activeCat = 'all';
  let lastFocusedEl = null;
  let restoringFromHash = false;
  let settingHashInternally = false;

  function setHash(value) {
    settingHashInternally = true;
    location.hash = value;
  }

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
      applyHash(location.hash);
      render();
    })
    .catch((err) => {
      loadingEl.textContent = '加载失败: ' + err.message;
    });

  function catOrder() { return ['all', ...categories.map((c) => c.id)]; }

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
    div.addEventListener('click', () => setActiveCat(id));
    return div;
  }

  function setActiveCat(id) {
    activeCat = id;
    document.querySelectorAll('.cat-item').forEach((el) => el.classList.toggle('active', el.dataset.cat === id));
    if (!restoringFromHash) setHash(id === 'all' ? '' : `c=${id}`);
    render();
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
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
    emptyEl.hidden = items.length !== 0;
    const frag = document.createDocumentFragment();
    items.forEach((it) => frag.appendChild(card(it)));
    gridEl.replaceChildren(frag);
  }

  function card(it) {
    const el = document.createElement('div');
    el.className = 'card';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `查看提示词详情：${it.title}`);
    el.dataset.cat = it.catId;
    el.dataset.slug = it.slug;
    const stackChips = it.stack.split(',').slice(0, 4)
      .map((s) => `<span class="chip">${escapeHtml(s.trim())}</span>`).join('');
    el.innerHTML = `
      <span class="card-cat">${it.catLabel}</span>
      <span class="card-title">${escapeHtml(it.title)}</span>
      <p class="card-desc">${escapeHtml(it.description)}</p>
      <div class="card-stack">${stackChips}</div>
    `;
    el.addEventListener('click', () => openInspector(it, el));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openInspector(it, el); }
    });
    return el;
  }

  function findItem(catId, slug) {
    return allItems.find((i) => i.catId === catId && i.slug === slug);
  }

  function openInspector(it, triggerEl) {
    lastFocusedEl = triggerEl || document.activeElement;
    inspectorTitle.textContent = it.title;
    inspectorDesc.textContent = it.description;
    inspectorStack.innerHTML = it.stack.split(',')
      .map((s) => `<span class="chip">${escapeHtml(s.trim())}</span>`).join('');
    inspectorPrompt.textContent = it.prompt || '（该条目源仓库缺少 prompt.md，只有描述可参考）';
    inspectorCopy.textContent = 'Copy';
    inspectorCopy.classList.remove('copied');
    inspectorCopy.onclick = () => copyText(it.prompt || it.description, inspectorCopy);
    overlay.hidden = false;
    inspectorClose.focus();
    if (!restoringFromHash) setHash(`p=${it.catId}:${it.slug}`);
  }

  function closeInspector() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    if (lastFocusedEl) lastFocusedEl.focus();
    if (!restoringFromHash && location.hash.startsWith('#p=')) {
      setHash(activeCat === 'all' ? '' : `c=${activeCat}`);
    }
  }

  function applyHash(hash) {
    const raw = hash.replace(/^#/, '');
    if (!raw) return;
    restoringFromHash = true;
    if (raw.startsWith('p=')) {
      const [catId, slug] = raw.slice(2).split(':');
      if (categories.some((c) => c.id === catId)) setActiveCat(catId);
      const it = findItem(catId, slug);
      if (it) {
        render();
        const cardEl = gridEl.querySelector(`.card[data-cat="${catId}"][data-slug="${CSS.escape(slug)}"]`);
        openInspector(it, cardEl);
      }
    } else if (raw.startsWith('c=')) {
      const catId = raw.slice(2);
      if (categories.some((c) => c.id === catId)) setActiveCat(catId);
    }
    restoringFromHash = false;
  }

  window.addEventListener('hashchange', () => {
    if (settingHashInternally) { settingHashInternally = false; return; }
    if (!allItems.length) return;
    if (!location.hash) { closeInspector(); setActiveCat('all'); return; }
    applyHash(location.hash);
  });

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

  inspectorClose.addEventListener('click', closeInspector);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeInspector(); });
  navBack.addEventListener('click', () => history.back());
  navForward.addEventListener('click', () => history.forward());
  navReload.addEventListener('click', () => location.reload());

  overlay.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focusables = inspector.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  const debouncedRender = debounce(() => { if (allItems.length) render(); }, 150);
  searchEl.addEventListener('input', debouncedRender);

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchEl) {
      e.preventDefault();
      searchEl.focus();
    } else if (e.key === 'Escape') {
      closeInspector();
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && document.activeElement !== searchEl && overlay.hidden) {
      e.preventDefault();
      const order = catOrder();
      const i = order.indexOf(activeCat);
      const next = e.key === 'ArrowDown' ? (i + 1) % order.length : (i - 1 + order.length) % order.length;
      setActiveCat(order[next]);
    }
  });

  document.querySelectorAll('.copy-btn[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      copyText(target.textContent, btn);
    });
  });

  // theme toggle: explicit choice overrides prefers-color-scheme in both directions
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.addEventListener('click', () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const current = document.documentElement.getAttribute('data-theme') || (prefersDark ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });

  stageEl.addEventListener('scroll', () => {
    backToTop.hidden = stageEl.scrollTop < 400;
  });
  backToTop.addEventListener('click', () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stageEl.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('in'); });
  });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
})();
