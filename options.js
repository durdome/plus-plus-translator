'use strict';

(() => {
  const SHARED_DEFAULTS = window.PLUSPLUS_DEFAULTS || {};
  const DEFAULTS = {
    engine: 'google',
    target: 'ru',
    autoFallback: true,
    filterEnabled: true,
    glossary: [],
    uiLang: 'ru',
    theme: 'system',
    pageScope: 'current',
    autoAllTabs: false,
    cardW: 0,
    cardH: 0,
    ...SHARED_DEFAULTS
  };
  const LANGS = window.PLUSPLUS_LANGUAGES || [];
  const $ = (id) => document.getElementById(id);

  let settings = normalize(DEFAULTS);
  let savedTimer = null;
  let glossaryTimer = null;

  function clampNum(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(Math.max(Math.round(n), min), max);
  }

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
          : 'ru',
      autoFallback: src.autoFallback !== false,
      filterEnabled: src.filterEnabled !== false,
      glossary,
      uiLang: src.uiLang === 'en' ? 'en' : 'ru',
      theme: src.theme === 'light' || src.theme === 'dark' ? src.theme : 'system',
      pageScope: src.pageScope === 'all' ? 'all' : 'current',
      autoAllTabs: src.autoAllTabs === true,
      cardW: clampNum(src.cardW, 240, 2000),
      cardH: clampNum(src.cardH, 140, 2000)
    };
  }

  function t(key, vars) {
    return typeof window.plusPlusT === 'function' ? window.plusPlusT(settings.uiLang, key, vars) : key;
  }

  /* ---------- Тема ---------- */

  function effectiveTheme() {
    if (typeof window.plusPlusResolveTheme === 'function') return window.plusPlusResolveTheme(settings.theme);
    if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function applyTheme() {
    if (typeof window.plusPlusApplyTheme === 'function') window.plusPlusApplyTheme(settings.theme);
    else document.documentElement.setAttribute('data-theme', effectiveTheme());
  }

  /* ---------- Локализация ---------- */

  function renderFaq() {
    const list = $('faqList');
    if (!list) return;
    const items = (window.PLUSPLUS_FAQ && window.PLUSPLUS_FAQ[settings.uiLang]) || [];
    list.textContent = '';
    for (const text of items) {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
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
    document.title = t('optDocTitle');
    const scopeSeg = $('scopeSeg');
    if (scopeSeg) scopeSeg.setAttribute('aria-label', t('optScope'));
    const uiLangSeg = $('uiLangSeg');
    if (uiLangSeg) uiLangSeg.setAttribute('aria-label', t('optUiLang'));
    const engines = document.querySelector('.engines');
    if (engines) engines.setAttribute('aria-label', t('optEngine'));
    renderFaq();
    renderCount();
  }

  function fillLanguages() {
    const sel = $('target');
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

  /* ---------- Рендер контролов ---------- */

  function setSwitch(button, on) {
    if (button) button.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  function setSeg(selector, attr, value) {
    document.querySelectorAll(selector).forEach((btn) => {
      const on = btn.dataset[attr] === value;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function render() {
    applyTheme();
    setSeg('.engine', 'engine', settings.engine);
    const target = $('target');
    if (target) target.value = settings.target;
    setSeg('#scopeSeg .seg-btn', 'scope', settings.pageScope);
    setSwitch($('autoFallback'), settings.autoFallback);
    setSwitch($('filterEnabled'), settings.filterEnabled);
    setSeg('#uiLangSeg .seg-btn', 'uilang', settings.uiLang);
    setSeg('.theme-opt', 'themeOpt', effectiveTheme());
    renderCount();
  }

  /* ---------- Глоссарий ---------- */

  function parseGlossary(text) {
    const parts = String(text || '').split(/[\n,;]+/);
    const seen = new Set();
    const out = [];
    for (const raw of parts) {
      const item = raw.trim().replace(/\s+/g, ' ');
      if (!item) continue;
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= 300) break;
    }
    return out;
  }

  function renderCount() {
    const grow = $('glossaryCount');
    const area = $('glossary');
    if (!grow) return;
    const list = area ? parseGlossary(area.value) : settings.glossary;
    grow.textContent = list.length ? t('optGlossaryCount', { n: list.length }) : '';
  }

  /* ---------- Сохранение ---------- */

  function flashSaved(text) {
    const el = $('saved');
    if (!el) return;
    el.textContent = text || t('toastSaved');
    el.classList.add('on');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => el.classList.remove('on'), 1400);
  }

  async function persist(patch, message) {
    settings = normalize({ ...settings, ...patch });
    render();
    try {
      await chrome.storage.local.set(patch);
    } catch {
      /* ignore */
    }
    flashSaved(message);
  }

  /* ---------- Инициализация ---------- */

  async function init() {
    fillLanguages();
    try {
      const stored = await chrome.storage.local.get(DEFAULTS);
      settings = normalize({ ...DEFAULTS, ...(stored || {}) });
    } catch {
      settings = normalize(DEFAULTS);
    }

    const area = $('glossary');
    if (area) area.value = settings.glossary.join('\n');
    fillLanguages();
    applyI18n();
    render();

    document.querySelectorAll('.engine').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.engine === settings.engine) return;
        persist({ engine: btn.dataset.engine });
      });
    });

    $('target').addEventListener('change', (event) => {
      persist({ target: event.target.value });
    });

    document.querySelectorAll('#scopeSeg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.scope === 'all' ? 'all' : 'current';
        if (next === settings.pageScope) return;
        const patch = next === 'all' ? { pageScope: 'all' } : { pageScope: 'current', autoAllTabs: false };
        persist(patch);
      });
    });

    $('autoFallback').addEventListener('click', () => {
      persist({ autoFallback: !settings.autoFallback });
    });

    $('filterEnabled').addEventListener('click', () => {
      persist({ filterEnabled: !settings.filterEnabled });
    });

    document.querySelectorAll('#uiLangSeg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.uilang === 'en' ? 'en' : 'ru';
        if (next === settings.uiLang) return;
        persist({ uiLang: next });
      });
    });

    document.querySelectorAll('.theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.themeOpt === 'dark' ? 'dark' : 'light';
        if (next === settings.theme) return;
        persist({ theme: next });
      });
    });

    $('glossary').addEventListener('input', () => {
      renderCount();
      clearTimeout(glossaryTimer);
      glossaryTimer = setTimeout(() => {
        persist({ glossary: parseGlossary($('glossary').value) }, t('toastGlossarySaved'));
      }, 350);
    });

    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq && mq.addEventListener) {
        mq.addEventListener('change', () => {
          if (settings.theme === 'system') render();
        });
      }
    } catch {
      /* ignore */
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      let changed = false;
      let langChanged = false;
      for (const key of Object.keys(changes)) {
        if (key === 'glossary') continue; // не перезаписываем поле, пока пользователь печатает
        if (key === 'uiLang') langChanged = true;
        settings[key] = changes[key].newValue;
        changed = true;
      }
      if (changed) {
        settings = normalize(settings);
        if (langChanged) {
          fillLanguages();
          applyI18n();
        }
        render();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
