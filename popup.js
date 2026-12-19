'use strict';

(() => {
  const DEFAULTS = { ...(window.PLUSPLUS_DEFAULTS || {}) };
  const LANGS = window.PLUSPLUS_LANGUAGES || [];
  const $ = (id) => document.getElementById(id);

  function normalize(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const glossary = Array.isArray(src.glossary)
      ? src.glossary.map((x) => String(x).trim()).filter(Boolean).slice(0, 300)
      : [];
    return {
      engine: src.engine === 'yandex' ? 'yandex' : 'google',
      target:
        typeof src.target === 'string' && /^[a-z]{2,3}$/i.test(src.target)
          ? src.target.toLowerCase()
          : DEFAULTS.target || 'ru',
      autoFallback: src.autoFallback !== false,
      filterEnabled: src.filterEnabled !== false,
      glossary,
      uiLang: src.uiLang === 'en' ? 'en' : 'ru',
      theme: src.theme === 'light' || src.theme === 'dark' ? src.theme : 'system',
      pageScope: src.pageScope === 'all' ? 'all' : 'current',
      autoAllTabs: src.autoAllTabs === true,
      cardW: Number(src.cardW) > 0 ? Number(src.cardW) : 0,
      cardH: Number(src.cardH) > 0 ? Number(src.cardH) : 0
    };
  }

  let settings = normalize(DEFAULTS);
  let activeTab = null;
  let pageState; // undefined — ещё проверяем, null — страница недоступна
  let pollTimer = null;
  let currentTheme = 'light';
  let faqOpen = false;

  function t(key, vars) {
    return typeof window.plusPlusT === 'function' ? window.plusPlusT(settings.uiLang, key, vars) : key;
  }

  /* ---------- Тема ---------- */

  function updateThemeTitle() {
    const btn = $('themeBtn');
    if (!btn) return;
    const text = t(currentTheme === 'dark' ? 'themeLight' : 'themeDark');
    btn.title = text;
    btn.setAttribute('aria-label', text);
  }

  function applyTheme() {
    currentTheme =
      typeof window.plusPlusApplyTheme === 'function'
        ? window.plusPlusApplyTheme(settings.theme)
        : settings.theme === 'dark'
          ? 'dark'
          : 'light';
    updateThemeTitle();
  }

  /* ---------- Локализация ---------- */

  function renderFaq() {
    const panel = $('faqPanel');
    const list = $('faqList');
    const toggle = $('faqToggle');
    if (!panel || !list) return;
    const items = (window.PLUSPLUS_FAQ && window.PLUSPLUS_FAQ[settings.uiLang]) || [];
    list.textContent = '';
    for (const text of items) {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    }
    panel.hidden = !faqOpen;
    if (toggle) {
      toggle.setAttribute('aria-expanded', faqOpen ? 'true' : 'false');
      toggle.classList.toggle('open', faqOpen);
    }
  }

  function applyI18n() {
    document.documentElement.lang = settings.uiLang === 'en' ? 'en' : 'ru';
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((node) => {
      const text = t(node.dataset.i18nTitle);
      node.title = text;
      node.setAttribute('aria-label', text);
    });
    document.title = t('brandName');
    updateThemeTitle();
    renderFaq();
  }

  function fillLanguages() {
    const sel = $('langSel');
    if (!sel) return;
    sel.textContent = '';
    for (const lang of LANGS) {
      const opt = document.createElement('option');
      opt.value = lang.code;
      opt.textContent = settings.uiLang === 'en' ? lang.en || lang.name : lang.name;
      sel.appendChild(opt);
    }
    if (!LANGS.some((l) => l.code === settings.target)) {
      const opt = document.createElement('option');
      opt.value = settings.target;
      opt.textContent = settings.target.toUpperCase();
      sel.appendChild(opt);
    }
    sel.value = settings.target;
  }

  function renderControls() {
    document.querySelectorAll('.seg-btn[data-engine]').forEach((btn) => {
      const on = btn.dataset.engine === settings.engine;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.scope-btn').forEach((btn) => {
      const on = btn.dataset.scope === settings.pageScope;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
  }

  /* ---------- Кнопка страницы ---------- */

  function setPageBtn(label, opts = {}) {
    const btn = $('pageBtn');
    const lbl = $('pageBtnLabel');
    if (!btn || !lbl) return;
    lbl.textContent = label;
    btn.disabled = !!opts.disabled;
    btn.classList.toggle('busy', !!opts.busy);
    btn.classList.toggle('restore', !!opts.restore);
  }

  function applyPageState() {
    const hint = $('pageHint');
    if (hint) {
      hint.hidden = true;
      hint.textContent = '';
    }
    const scope = settings.pageScope === 'all' ? 'all' : 'current';
    const state = pageState;

    if (scope === 'all') {
      const allOn = settings.autoAllTabs === true;
      if (allOn) {
        if (state && state.translating) {
          setPageBtn(
            t('btnStopProgress', { done: state.done || 0, total: state.total || 0 }),
            { busy: true }
          );
        } else {
          setPageBtn(t('btnRestoreAll'), { restore: true });
        }
      } else {
        setPageBtn(t('btnTranslateAll'));
      }
      return;
    }

    if (state === undefined) {
      setPageBtn(t('btnTranslatePage'), { disabled: true });
      return;
    }
    if (!state) {
      setPageBtn(t('pageUnavailable'), { disabled: true });
      if (hint) {
        hint.hidden = false;
        hint.textContent = t('pageUnavailableHint');
      }
      return;
    }
    if (state.translating) {
      setPageBtn(
        t('btnStopProgress', { done: state.done || 0, total: state.total || 0 }),
        { busy: true }
      );
    } else if (state.active) {
      setPageBtn(t('btnShowOriginal'), { restore: true });
    } else {
      setPageBtn(t('btnTranslatePage'));
    }
  }

  /* ---------- Связь с вкладкой (с внедрением content-скрипта) ---------- */

  async function sendToActiveTab(message) {
    if (!activeTab || activeTab.id === undefined) throw new Error('no active tab');
    try {
      return await chrome.tabs.sendMessage(activeTab.id, message);
    } catch {
      // Content-скрипта нет (вкладка открыта до установки/обновления) — внедряем и повторяем.
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ['langs.js', 'i18n.js', 'content.js']
      });
      return await chrome.tabs.sendMessage(activeTab.id, message);
    }
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(refreshState, 600);
  }

  async function refreshState() {
    let state = null;
    try {
      state = await sendToActiveTab({ type: 'GET_PAGE_STATE' });
    } catch {
      state = null;
    }
    pageState = state && state.ok ? state : null;
    applyPageState();
    if (pageState && pageState.translating) startPolling();
    else stopPolling();
  }

  async function onPageBtnClick() {
    const btn = $('pageBtn');
    if (!btn || btn.disabled) return;
    const scope = settings.pageScope === 'all' ? 'all' : 'current';

    if (scope === 'all') {
      const allOn = settings.autoAllTabs === true;
      const translating = !!(pageState && pageState.translating);
      try {
        if (allOn || translating) {
          const res = await chrome.runtime.sendMessage({
            type: 'STOP_ALL_TABS',
            uiLang: settings.uiLang
          });
          if (res && res.ok) settings.autoAllTabs = false;
        } else {
          const res = await chrome.runtime.sendMessage({
            type: 'TRANSLATE_ALL_TABS',
            uiLang: settings.uiLang
          });
          if (res && res.ok) settings.autoAllTabs = true;
        }
      } catch {
        /* ignore */
      }
      applyPageState();
      setTimeout(refreshState, 150);
      setTimeout(refreshState, 650);
      return;
    }

    try {
      await sendToActiveTab({ type: 'TOGGLE_PAGE_TRANSLATION' });
    } catch {
      await refreshState();
      return;
    }
    setTimeout(refreshState, 130);
    setTimeout(refreshState, 550);
  }

  /* ---------- Настройки ---------- */

  function applyAll() {
    applyTheme();
    applyI18n();
    fillLanguages();
    renderControls();
    applyPageState();
  }

  function save(patch) {
    settings = normalize({ ...settings, ...patch });
    applyAll();
    try {
      const p = chrome.storage.local.set(patch);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* ignore */ }
  }

  async function onScopeClick(scope) {
    const next = scope === 'all' ? 'all' : 'current';
    const prev = settings.pageScope === 'all' ? 'all' : 'current';
    if (next === prev) return;
    const patch = next === 'all' ? { pageScope: 'all' } : { pageScope: 'current', autoAllTabs: false };
    settings = normalize({ ...settings, ...patch });
    applyAll();
    try {
      const p = chrome.storage.local.set(patch);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* ignore */ }
    refreshState();
  }

  async function openSettingsWindow() {
    try {
      const created = await chrome.windows.create({
        url: chrome.runtime.getURL('options.html'),
        type: 'popup',
        width: 780,
        height: 880,
        focused: true
      });
      if (!created) throw new Error('window not created');
    } catch {
      try {
        chrome.runtime.openOptionsPage();
      } catch { /* ignore */ }
    }
  }

  async function init() {
    try {
      const stored = await chrome.storage.local.get(DEFAULTS);
      settings = normalize({ ...DEFAULTS, ...(stored || {}) });
    } catch {
      settings = normalize(DEFAULTS);
    }
    applyAll();

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      activeTab = tabs && tabs[0] ? tabs[0] : null;
    } catch {
      activeTab = null;
    }

    document.querySelectorAll('.seg-btn[data-engine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.engine === settings.engine) return;
        save({ engine: btn.dataset.engine });
      });
    });

    document.querySelectorAll('.scope-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        onScopeClick(btn.dataset.scope);
      });
    });

    $('langSel').addEventListener('change', (event) => {
      save({ target: event.target.value });
    });

    $('themeBtn').addEventListener('click', () => {
      const next = currentTheme === 'dark' ? 'light' : 'dark';
      save({ theme: next });
    });

    $('openOptions').addEventListener('click', () => {
      openSettingsWindow();
    });

    $('faqToggle').addEventListener('click', () => {
      faqOpen = !faqOpen;
      renderFaq();
    });

    $('pageBtn').addEventListener('click', onPageBtnClick);

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      const prevUiLang = settings.uiLang;
      const prevScope = settings.pageScope;
      const next = { ...settings };
      for (const key of Object.keys(changes)) {
        next[key] = changes[key].newValue;
      }
      settings = normalize(next);
      applyAll();
      if (settings.uiLang !== prevUiLang || settings.pageScope !== prevScope) {
        refreshState();
      }
    });

    refreshState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
