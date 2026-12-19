'use strict';

/*
 * Plus + Plus — background service worker.
 *
 * Переводы идут напрямую в два бесплатных (без ключа) эндпоинта:
 *   • Google — clients5.google.com/translate_a/t (тот же, что использует Chrome для перевода страниц)
 *   • Яндекс — browser.translate.yandex.net/api/v1/tr.json (эндпоинт Яндекс.Браузера)
 *
 * Платные API-ключи не требуются. Если один движок недоступен — можно
 * автоматически переключиться на второй (allowFallback).
 *
 * Также отвечает за режим «Все вкладки»: переводит все открытые страницы
 * и автоматически переводит новые/при переключении, пока режим включён.
 */

importScripts('langs.js', 'i18n.js');

const GOOGLE_URL = 'https://clients5.google.com/translate_a/t';
const YANDEX_URL = 'https://browser.translate.yandex.net/api/v1/tr.json/translate';
const MAX_CHUNK = 3200;
const FETCH_TIMEOUT = 16000;
const MAX_CACHE = 4000;

const FALLBACK_DEFAULTS = {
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
  cardH: 0
};

let defaultSettings = typeof self !== 'undefined' && self.PLUSPLUS_DEFAULTS ? self.PLUSPLUS_DEFAULTS : FALLBACK_DEFAULTS;
let cachedSettings = { ...defaultSettings };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function t(lang, key, vars) {
  if (typeof self !== 'undefined' && typeof self.plusPlusT === 'function') {
    return self.plusPlusT(lang === 'en' ? 'en' : 'ru', key, vars);
  }
  return key;
}

function normLang(value) {
  return value === 'en' ? 'en' : 'ru';
}

async function loadSettings() {
  try {
    const stored = await chrome.storage.local.get(defaultSettings);
    cachedSettings = { ...defaultSettings, ...(stored || {}) };
  } catch {
    /* ignore */
  }
  return cachedSettings;
}
loadSettings();

/* ------------------------------------------------------------------ */
/*  Кэш                                                                */
/* ------------------------------------------------------------------ */

const cache = new Map();

function cacheGet(key) {
  if (!cache.has(key)) return undefined;
  const value = cache.get(key);
  cache.delete(key);
  cache.set(key, value);
  return value;
}

function cacheSet(key, value) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  while (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

function normalizeEngine(engine) {
  return engine === 'yandex' ? 'yandex' : 'google';
}

function engineLabel(engine, lang) {
  return t(lang, engine === 'yandex' ? 'engineYandex' : 'engineGoogle');
}

function errorMessage(err, lang) {
  const raw = String((err && err.message) || err || t(lang, 'errorUnknown'));
  if (/abort/i.test(raw)) return t(lang, 'bgTimeout');
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) {
    return t(lang, 'bgNoConnection');
  }
  return raw.slice(0, 160);
}

async function fetchJson(url, options = {}, timeoutMs = FETCH_TIMEOUT, lang = 'ru') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store'
    });
    const raw = await res.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(t(lang, 'bgNonJson', { status: res.status }));
    }
    if (!res.ok) {
      const msg = data && (data.message || (data.error && data.error.message));
      throw new Error(msg ? String(msg) : 'HTTP ' + res.status);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/*  Google                                                             */
/* ------------------------------------------------------------------ */

function normalizeGoogleItem(item) {
  if (Array.isArray(item)) {
    let translation = '';
    if (typeof item[0] === 'string') {
      translation = item[0];
    } else if (Array.isArray(item[0])) {
      translation = item[0].filter((x) => typeof x === 'string').join('');
    }
    const detected = typeof item[1] === 'string' ? item[1] : 'auto';
    return { translation, detectedSource: detected || 'auto' };
  }
  return { translation: String(item == null ? '' : item), detectedSource: 'auto' };
}

async function googleTranslateBatch(texts, source, target, lang) {
  const query = new URLSearchParams();
  query.set('client', 'dict-chrome-ex');
  query.set('sl', source || 'auto');
  query.set('tl', target);
  const body = new URLSearchParams();
  for (const text of texts) body.append('q', text);

  const data = await fetchJson(
    GOOGLE_URL + '?' + query.toString(),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: body.toString()
    },
    FETCH_TIMEOUT,
    lang
  );

  if (!Array.isArray(data)) throw new Error(t(lang, 'bgGoogleUnexpected'));
  const result = data.map(normalizeGoogleItem);
  if (result.length !== texts.length) throw new Error(t(lang, 'bgGoogleIncomplete'));
  return result;
}

async function googleTranslateMany(units, source, target, lang) {
  const results = new Array(units.length);
  let i = 0;
  while (i < units.length) {
    const batchIdx = [];
    let chars = 0;
    while (
      i < units.length &&
      batchIdx.length < 24 &&
      (chars + units[i].length <= 7000 || batchIdx.length === 0)
    ) {
      batchIdx.push(i);
      chars += units[i].length;
      i += 1;
    }
    const batchTexts = batchIdx.map((idx) => units[idx]);
    try {
      const res = await googleTranslateBatch(batchTexts, source, target, lang);
      batchIdx.forEach((idx, k) => {
        results[idx] = res[k];
      });
    } catch (err) {
      if (batchIdx.length === 1) throw err;
      // Батч не прошёл — пробуем по одному, чтобы не потерять весь батч.
      for (const idx of batchIdx) {
        const [single] = await googleTranslateBatch([units[idx]], source, target, lang);
        results[idx] = single;
      }
    }
  }
  return results;
}

/* ------------------------------------------------------------------ */
/*  Яндекс                                                             */
/* ------------------------------------------------------------------ */

async function yandexTranslateOne(text, source, target, lang) {
  const langPair = !source || source === 'auto' ? target : source + '-' + target;
  const query = new URLSearchParams({
    srv: 'browser_video_translation',
    lang: langPair
  });
  const body = new URLSearchParams({
    text,
    maxRetryCount: '2',
    fetchAbortTimeout: '500'
  });

  const data = await fetchJson(
    YANDEX_URL + '?' + query.toString(),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: body.toString()
    },
    FETCH_TIMEOUT,
    lang
  );

  if (data && data.code !== undefined && Number(data.code) !== 200) {
    throw new Error(data.message ? String(data.message) : t(lang, 'bgCode', { code: data.code }));
  }

  const translation = Array.isArray(data && data.text)
    ? data.text.join('')
    : String((data && data.text) || '');

  if (!translation && String(text).trim()) throw new Error(t(lang, 'bgEmptyResponse'));

  let detectedSource = 'auto';
  if (data && typeof data.lang === 'string') {
    detectedSource = data.lang.split('-')[0] || 'auto';
  }
  return { translation, detectedSource };
}

async function yandexTranslateOneWithRetry(text, source, target, lang) {
  try {
    return await yandexTranslateOne(text, source, target, lang);
  } catch (firstErr) {
    // Яндекс иногда отдаёт HTML/лимит на всплеск запросов — одна пауза и повтор.
    await sleep(450);
    return yandexTranslateOne(text, source, target, lang);
  }
}

async function yandexTranslateMany(units, source, target, lang) {
  const results = new Array(units.length);
  let next = 0;
  const workerCount = Math.min(2, units.length);
  const workers = [];
  for (let w = 0; w < workerCount; w += 1) {
    workers.push(
      (async () => {
        while (true) {
          const i = next;
          next += 1;
          if (i >= units.length) return;
          results[i] = await yandexTranslateOneWithRetry(units[i], source, target, lang);
        }
      })()
    );
  }
  await Promise.all(workers);
  return results;
}

/* ------------------------------------------------------------------ */
/*  Нарезка длинных текстов                                            */
/* ------------------------------------------------------------------ */

function findCut(text, maxLen) {
  const slice = text.slice(0, maxLen + 1);

  let best = -1;
  const re = /[.!?…。！？\n]\s+/g;
  let m;
  while ((m = re.exec(slice)) !== null) {
    const end = m.index + m[0].length;
    if (end <= maxLen) best = end;
    else break;
  }
  if (best >= maxLen * 0.5) return best;

  const space = slice.lastIndexOf(' ');
  if (space >= maxLen * 0.5) return space + 1;

  // Жёсткий разрез, но не внутри плейсхолдера ⟦0⟧
  let cut = maxLen;
  const open = slice.lastIndexOf('⟦');
  const close = slice.lastIndexOf('⟧');
  if (open > close) cut = open;
  return Math.max(cut, 1);
}

function splitText(text, maxLen = MAX_CHUNK) {
  if (text.length <= maxLen) return [text];
  const chunks = [];
  let rest = text;
  while (rest.length > maxLen) {
    const cut = findCut(rest, maxLen);
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/* ------------------------------------------------------------------ */
/*  Основная логика перевода с кэшем                                   */
/* ------------------------------------------------------------------ */

async function translateTexts(texts, source, target, engine, lang) {
  const plans = texts.map((text) => {
    const chunks = splitText(text);
    return chunks.map((chunk, idx) => ({
      chunk,
      needsSpace: idx < chunks.length - 1 && /\s$/.test(chunk)
    }));
  });

  const allChunks = [];
  const seen = new Set();
  for (const plan of plans) {
    for (const part of plan) {
      if (!seen.has(part.chunk)) {
        seen.add(part.chunk);
        allChunks.push(part.chunk);
      }
    }
  }

  const resultMap = new Map();
  const pending = [];
  for (const chunk of allChunks) {
    const key = engine + '|' + source + '|' + target + '|' + chunk;
    const hit = cacheGet(key);
    if (hit) resultMap.set(chunk, hit);
    else pending.push(chunk);
  }

  if (pending.length) {
    const fresh =
      engine === 'yandex'
        ? await yandexTranslateMany(pending, source, target, lang)
        : await googleTranslateMany(pending, source, target, lang);
    fresh.forEach((val, idx) => {
      const chunk = pending[idx];
      cacheSet(engine + '|' + source + '|' + target + '|' + chunk, val);
      resultMap.set(chunk, val);
    });
  }

  return plans.map((plan) => {
    let translation = '';
    let detectedSource = 'auto';
    plan.forEach((part, idx) => {
      const val = resultMap.get(part.chunk) || { translation: '', detectedSource: 'auto' };
      translation += val.translation;
      if (detectedSource === 'auto' && val.detectedSource && val.detectedSource !== 'auto') {
        detectedSource = val.detectedSource;
      }
      if (idx < plan.length - 1 && part.needsSpace && !/\s$/.test(val.translation)) {
        translation += ' ';
      }
    });
    return { translation, detectedSource };
  });
}

async function translateWithFallback(texts, source, target, engine, allowFallback, lang) {
  const uiLang = normLang(lang);
  const primary = normalizeEngine(engine);
  try {
    const results = await translateTexts(texts, source, target, primary, uiLang);
    return { ok: true, results, engineUsed: primary, fallback: false };
  } catch (err) {
    const secondary = primary === 'google' ? 'yandex' : 'google';
    if (allowFallback !== false) {
      try {
        const results = await translateTexts(texts, source, target, secondary, uiLang);
        return {
          ok: true,
          results,
          engineUsed: secondary,
          fallback: true,
          warning: t(uiLang, 'bgEngineError', { engine: engineLabel(primary, uiLang), error: errorMessage(err, uiLang) })
        };
      } catch (err2) {
        return {
          ok: false,
          error: t(uiLang, 'bgBothErrors', {
            a: t(uiLang, 'bgEngineError', { engine: engineLabel(primary, uiLang), error: errorMessage(err, uiLang) }),
            b: t(uiLang, 'bgEngineError', { engine: engineLabel(secondary, uiLang), error: errorMessage(err2, uiLang) })
          })
        };
      }
    }
    return {
      ok: false,
      error: t(uiLang, 'bgEngineError', { engine: engineLabel(primary, uiLang), error: errorMessage(err, uiLang) })
    };
  }
}

/* ------------------------------------------------------------------ */
/*  Вкладки: внедрение content-скрипта и режим «Все вкладки»           */
/* ------------------------------------------------------------------ */

function isHttpTab(tab) {
  return !!(tab && tab.id !== undefined && /^https?:\/\//i.test(tab.url || ''));
}

async function injectContent(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['langs.js', 'i18n.js', 'content.js']
  });
}

// Отправить сообщение в content-скрипт; если его нет (вкладка открыта до
// установки/обновления расширения или скрипт ещё не готов) — внедрить и повторить.
async function sendToTab(tabId, message, opts = {}) {
  const injectTries = opts.inject === false ? 0 : opts.injectTries === undefined ? 1 : opts.injectTries;
  let lastErr;
  for (let attempt = 0; attempt <= injectTries; attempt += 1) {
    try {
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (err) {
      lastErr = err;
      if (attempt < injectTries) {
        try {
          await injectContent(tabId);
        } catch (injErr) {
          lastErr = injErr;
        }
        await sleep(120);
      }
    }
  }
  throw lastErr || new Error('tab unreachable');
}

async function httpTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    return (tabs || []).filter(isHttpTab);
  } catch {
    return [];
  }
}

async function broadcastToTabs(message, opts = {}) {
  const tabs = await httpTabs();
  let count = 0;
  await Promise.all(
    tabs.map(async (tab) => {
      try {
        const res = await sendToTab(tab.id, message, { injectTries: 1 });
        if (res && res.ok) count += 1;
      } catch {
        /* системная/недоступная вкладка */
      }
    })
  );
  return count;
}

async function maybeAutoTranslate(tabId) {
  const s = await loadSettings();
  if (!s.autoAllTabs || s.pageScope !== 'all') return;
  let tab;
  try {
    tab = await chrome.tabs.get(tabId);
  } catch {
    return;
  }
  if (!isHttpTab(tab)) return;
  try {
    await sendToTab(tabId, { type: 'AUTO_TRANSLATE_PAGE' }, { injectTries: 2 });
  } catch {
    /* страница недоступна */
  }
}

async function translateAllTabs() {
  await chrome.storage.local.set({ autoAllTabs: true, pageScope: 'all' });
  cachedSettings.autoAllTabs = true;
  cachedSettings.pageScope = 'all';
  const count = await broadcastToTabs({ type: 'AUTO_TRANSLATE_PAGE' });
  return { ok: true, count };
}

async function stopAllTabs() {
  await chrome.storage.local.set({ autoAllTabs: false });
  cachedSettings.autoAllTabs = false;
  const count = await broadcastToTabs({ type: 'RESTORE_PAGE' });
  return { ok: true, count };
}

async function restoreAllTabsSilently() {
  const tabs = await httpTabs();
  await Promise.all(
    tabs.map(async (tab) => {
      try {
        await sendToTab(tab.id, { type: 'RESTORE_PAGE', silent: true }, { inject: false });
      } catch {
        /* вкладка без content-скрипта — переводить и возвращать нечего */
      }
    })
  );
}

async function injectIntoOpenTabs() {
  const tabs = await httpTabs();
  await Promise.all(
    tabs.map(async (tab) => {
      try {
        await injectContent(tab.id);
      } catch {
        /* ignore */
      }
    })
  );
}

/* ------------------------------------------------------------------ */
/*  Сообщения от content script / popup                                */
/* ------------------------------------------------------------------ */

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return undefined;
  const lang = normLang(msg.uiLang || cachedSettings.uiLang);

  if (msg.type === 'TRANSLATE') {
    const text = String(msg.text == null ? '' : msg.text);
    translateWithFallback(
      [text],
      msg.source || 'auto',
      msg.target || 'ru',
      msg.engine,
      msg.allowFallback,
      lang
    )
      .then((res) => {
        if (!res.ok) {
          sendResponse(res);
          return;
        }
        const first = res.results[0] || { translation: '', detectedSource: 'auto' };
        sendResponse({
          ok: true,
          translation: first.translation,
          detectedSource: first.detectedSource,
          engineUsed: res.engineUsed,
          fallback: res.fallback,
          warning: res.warning
        });
      })
      .catch((err) => sendResponse({ ok: false, error: errorMessage(err, lang) }));
    return true;
  }

  if (msg.type === 'TRANSLATE_BATCH') {
    const texts = Array.isArray(msg.texts) ? msg.texts.map(String) : [];
    translateWithFallback(
      texts,
      msg.source || 'auto',
      msg.target || 'ru',
      msg.engine,
      msg.allowFallback,
      lang
    )
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: errorMessage(err, lang) }));
    return true;
  }

  if (msg.type === 'TRANSLATE_ALL_TABS') {
    translateAllTabs()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: errorMessage(err, lang) }));
    return true;
  }

  if (msg.type === 'STOP_ALL_TABS') {
    stopAllTabs()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: errorMessage(err, lang) }));
    return true;
  }

  return undefined;
});

/* ------------------------------------------------------------------ */
/*  Контекстное меню                                                   */
/* ------------------------------------------------------------------ */

function buildContextMenus(lang) {
  try {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'plus-translate-selection',
        title: t(lang, 'bgMenuSelection'),
        contexts: ['selection']
      });
      chrome.contextMenus.create({
        id: 'plus-toggle-page',
        title: t(lang, 'bgMenuPage'),
        contexts: ['page']
      });
    });
  } catch {
    /* ignore */
  }
}

if (chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener(() => {
    try {
      chrome.storage.local.set({ autoAllTabs: false });
    } catch {
      /* ignore */
    }
    loadSettings().then((s) => {
      buildContextMenus(normLang(s.uiLang));
      injectIntoOpenTabs();
    });
  });
}

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    try {
      chrome.storage.local.set({ autoAllTabs: false });
    } catch {
      /* ignore */
    }
  });
}

if (chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab || tab.id === undefined) return;
    let message = null;
    if (info.menuItemId === 'plus-translate-selection') {
      message = { type: 'TRANSLATE_SELECTION' };
    } else if (info.menuItemId === 'plus-toggle-page') {
      message = { type: 'TOGGLE_PAGE_TRANSLATION' };
    }
    if (!message) return;
    sendToTab(tab.id, message, { injectTries: 1 }).catch(() => {});
  });
}

if (chrome.tabs.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (!changeInfo || changeInfo.status !== 'complete') return;
    if (tab && !isHttpTab(tab)) return;
    maybeAutoTranslate(tabId);
  });
}

if (chrome.tabs.onActivated) {
  chrome.tabs.onActivated.addListener((activeInfo) => {
    if (!activeInfo || activeInfo.tabId === undefined) return;
    maybeAutoTranslate(activeInfo.tabId);
  });
}

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes) return;
    for (const key of Object.keys(changes)) {
      cachedSettings[key] = changes[key].newValue;
    }
    if (changes.uiLang) {
      buildContextMenus(normLang(changes.uiLang.newValue));
    }
    if (changes.pageScope && changes.pageScope.newValue !== 'all') {
      chrome.storage.local
        .get('autoAllTabs')
        .then((o) => {
          if (o && o.autoAllTabs) return chrome.storage.local.set({ autoAllTabs: false });
          return undefined;
        })
        .catch(() => {});
    }
    // Режим «Все вкладки» выключили (сменили охват, остановили и т.п.) —
    // возвращаем оригинал на всех вкладках, чтобы не оставались переведёнными.
    if (changes.autoAllTabs && changes.autoAllTabs.oldValue === true && changes.autoAllTabs.newValue !== true) {
      restoreAllTabsSilently().catch(() => {});
    }
  });
}
