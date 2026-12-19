'use strict';

(() => {
  if (window.__plusPlusTranslatorLoaded) return;
  window.__plusPlusTranslatorLoaded = true;

  /* ================================================================ */
  /*  Настройки                                                       */
  /* ================================================================ */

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
  const SHARED_DEFAULTS = window.PLUSPLUS_DEFAULTS || FALLBACK_DEFAULTS;

  function clampNum(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(Math.max(Math.round(n), min), max);
  }

  function normalizeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const glossary = Array.isArray(src.glossary)
      ? src.glossary.map((x) => String(x).trim()).filter(Boolean).slice(0, 300)
      : [];
    const theme = src.theme === 'light' || src.theme === 'dark' || src.theme === 'system' ? src.theme : 'system';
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
      theme,
      pageScope: src.pageScope === 'all' ? 'all' : 'current',
      autoAllTabs: src.autoAllTabs === true,
      cardW: clampNum(src.cardW, 240, 2000),
      cardH: clampNum(src.cardH, 140, 2000)
    };
  }

  let settings = normalizeSettings(null);

  function t(key, vars) {
    return typeof window.plusPlusT === 'function' ? window.plusPlusT(settings.uiLang, key, vars) : key;
  }

  function resolveTheme() {
    if (typeof window.plusPlusResolveTheme === 'function') return window.plusPlusResolveTheme(settings.theme);
    if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function engineLabel(engine) {
    return t(engine === 'yandex' ? 'engineYandex' : 'engineGoogle');
  }

  function refreshSettings() {
    try {
      chrome.storage.local.get(SHARED_DEFAULTS).then((stored) => {
        settings = normalizeSettings(stored);
        applyTheme();
        applyUiTexts();
      });
    } catch {
      /* контекст расширения недоступен */
    }
  }
  refreshSettings();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const prevUiLang = settings.uiLang;
    const next = { ...settings };
    for (const key of Object.keys(changes)) {
      next[key] = changes[key].newValue;
    }
    settings = normalizeSettings(next);

    if (settings.uiLang !== prevUiLang) {
      closePopup();
      hideIcon();
      hideToast();
      applyUiTexts();
    }
    applyTheme();
  });

  function applyTheme() {
    if (!host || !el.ui) return;
    el.ui.classList.toggle('lg-dark', resolveTheme() === 'dark');
  }

  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', () => {
        if (settings.theme === 'system') applyTheme();
      });
    }
  } catch {
    /* ignore */
  }

  /* ================================================================ */
  /*  Фильтр названий / брендов / сленга                              */
  /* ================================================================ */

  const WB_L = '(?<![\\p{L}\\p{N}_])';
  const WB_R = '(?![\\p{L}\\p{N}_])';

  // Бренды и названия (с учётом регистра — «Apple» защищаем, «apple» переводим)
  const PROTECTED_BRANDS = [
    'Google', 'YouTube', 'GitHub', 'GitLab', 'Telegram', 'WhatsApp', 'Instagram',
    'TikTok', 'Discord', 'Steam', 'PlayStation', 'Xbox', 'Nintendo', 'Microsoft',
    'Windows', 'Android', 'Linux', 'Opera', 'Chrome', 'Firefox', 'OpenAI',
    'ChatGPT', 'DeepSeek', 'Gemini', 'Claude', 'iPhone', 'iPad', 'MacBook',
    'macOS', 'iOS', 'Wi-Fi', 'Bluetooth', 'Python', 'JavaScript', 'TypeScript',
    'React', 'Angular', 'Vue', 'Node.js', 'Docker', 'Kubernetes', 'Spotify',
    'Netflix', 'Twitch', 'Reddit', 'Twitter', 'Facebook', 'LinkedIn', 'Pinterest',
    'Snapchat', 'Uber', 'Airbnb', 'Amazon', 'Apple', 'Samsung', 'Xiaomi',
    'Huawei', 'Nvidia', 'Intel', 'AMD', 'Sony', 'Toyota', 'BMW', 'Mercedes',
    'Tesla', 'SpaceX', 'NASA', 'FIFA', 'UEFA', 'NBA', 'NFL', 'Marvel', 'Disney',
    'Pixar', 'Minecraft', 'Roblox', 'Fortnite', 'GTA', 'Valorant', 'Dota', 'CS2',
    'Epic Games', 'Rockstar', 'Riot Games', 'Blizzard', 'Ubisoft',
    'Electronic Arts', 'OpenCode', 'Linux Mint'
  ];

  // Интернет-сленг и игровые словечки (без учёта регистра)
  const PROTECTED_SLANG = [
    'lol', 'lmao', 'lmfao', 'rofl', 'omg', 'wtf', 'brb', 'afk', 'gg', 'wp', 'ez',
    'pov', 'imo', 'imho', 'btw', 'fyi', 'idk', 'smh', 'tbh', 'rn', 'no cap',
    'sus', 'rizz', 'cringe', 'flex', 'vibe', 'vibes', 'sigma', 'skibidi',
    'meme', 'goat', 'banger', 'hype', 'lowkey', 'highkey', 'slay', 'simp',
    'ratio', 'based', 'cope', 'skill issue', 'touch grass', 'vibe check',
    'irl', 'asap', 'fomo', 'yolo', 'glhf', 'gg wp', 'noob', 'pwned',
    'crash out', 'delulu', 'rent free', 'sigma male', 'main character',
    'understood the assignment', 'soft launch', 'hard launch', 'situationship'
  ];

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  let protectCache = { key: '', regexes: [] };

  function getProtectRegexes() {
    const key = JSON.stringify({
      f: settings.filterEnabled,
      g: settings.glossary
    });
    if (protectCache.key === key) return protectCache.regexes;

    const regexes = [];

    // Ссылки, e-mail, хэштеги, упоминания
    regexes.push(/https?:\/\/[^\s<>"'`]+/gu);
    regexes.push(/\bwww\.[^\s<>"'`]+/gu);
    regexes.push(/[\w.+-]+@[\w-]+\.[\w.-]+/gu);
    regexes.push(/#[\p{L}\p{N}_]+/gu);
    regexes.push(/@[\p{L}\p{N}_.]+/gu);

    // Слова с цифрами: GPT-4, B2B, Web3, CS2, 2024
    regexes.push(/(?<![\p{L}\p{N}])[\p{L}\p{N}-]*\d[\p{L}\p{N}-]*(?![\p{L}\p{N}])/gu);

    // camelCase и внутренние заглавные: YouTube, GitHub, OpenAI, iPhone, macOS
    regexes.push(/(?<![\p{L}\p{N}])\p{Lu}\p{Ll}+\p{Lu}[\p{L}\p{N}]*(?![\p{L}\p{N}])/gu);
    regexes.push(/(?<![\p{L}\p{N}])\p{Ll}+\p{Lu}[\p{L}\p{N}]*(?![\p{L}\p{N}])/gu);

    // Короткие латинские аббревиатуры: API, FAQ, LOL, USA, FIFA
    regexes.push(/(?<![\p{L}\p{N}])[A-Z]{2,4}(?![\p{L}\p{N}])/gu);

    if (settings.filterEnabled) {
      const brands = PROTECTED_BRANDS.slice()
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join('|');
      if (brands) {
        try {
          regexes.push(new RegExp(WB_L + '(?:' + brands + ')' + WB_R, 'gu'));
        } catch { /* ignore */ }
      }

      const slangAlt = PROTECTED_SLANG.slice()
        .sort((a, b) => b.length - a.length)
        .map((s) => escapeRegExp(s).replace(/\s+/g, '\\s+'))
        .join('|');
      if (slangAlt) {
        try {
          regexes.push(new RegExp(WB_L + '(?:' + slangAlt + ')' + WB_R, 'giu'));
        } catch { /* ignore */ }
      }
    }

    if (settings.glossary.length) {
      const glossaryAlt = settings.glossary
        .slice()
        .sort((a, b) => b.length - a.length)
        .map((s) => escapeRegExp(s).replace(/\s+/g, '\\s+'))
        .join('|');
      try {
        regexes.push(new RegExp(WB_L + '(?:' + glossaryAlt + ')' + WB_R, 'giu'));
      } catch { /* ignore */ }
    }

    protectCache = { key, regexes };
    return regexes;
  }

  function findProtectedRanges(text) {
    const ranges = [];
    for (const re of getProtectRegexes()) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m[0]) ranges.push([m.index, m.index + m[0].length]);
        if (m.index === re.lastIndex) re.lastIndex += 1;
      }
    }
    if (!ranges.length) return ranges;

    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [];
    for (const r of ranges) {
      const last = merged[merged.length - 1];
      if (!last || r[0] > last[1]) merged.push([r[0], r[1]]);
      else if (r[1] > last[1]) last[1] = r[1];
    }
    return merged;
  }

  function maskText(text) {
    const ranges = findProtectedRanges(text);
    if (!ranges.length) return { masked: text, tokens: [] };
    const tokens = [];
    let out = '';
    let pos = 0;
    for (const [start, end] of ranges) {
      out += text.slice(pos, start) + '⟦' + tokens.length + '⟧';
      tokens.push(text.slice(start, end));
      pos = end;
    }
    out += text.slice(pos);
    return { masked: out, tokens };
  }

  function unmaskText(text, tokens) {
    if (!tokens || !tokens.length) return text;
    return String(text || '').replace(/⟦\s*(\d+)\s*⟧/g, (match, idx) => {
      const i = Number(idx);
      return Number.isInteger(i) && i >= 0 && i < tokens.length ? tokens[i] : match;
    });
  }

  function applyWhitespace(original, translated) {
    const m = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = m ? m[1] : '';
    const trail = m ? m[3] : '';
    const core = String(translated || '').trim();
    if (!core) return original;
    return lead + core + trail;
  }

  const CYRILLIC_RE = /[\u0400-\u04FF]/;
  const LATIN_RE = /[A-Za-z]/;
  const NON_RU_CYRILLIC_RE = /[іїєґўјљњћђәғқңөұүһ]/i;

  function looksLikeTarget(text, target) {
    // Быстрый пропуск заведомо русских текстов при переводе на русский.
    if (target !== 'ru') return false;
    if (!CYRILLIC_RE.test(text)) return false;
    if (LATIN_RE.test(text)) return false;
    if (NON_RU_CYRILLIC_RE.test(text)) return false;
    return true;
  }

  /* ================================================================ */
  /*  UI в Shadow DOM                                                 */
  /* ================================================================ */

  const ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>';
  const CLOSE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const SHADOW_CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }

    .lg-ui {
      --card-bg: #FFFFFF;
      --card-border: #E5E7EB;
      --card-shadow: 0 18px 44px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06);
      --text: #111827;
      --muted: #6B7280;
      --faint: #9CA3AF;
      --chip-bg: #F3F4F6;
      --chip-text: #4B5563;
      --x: #9CA3AF;
      --x-hover-bg: #F3F4F6;
      --x-hover: #374151;
      --error-bg: #FEF2F2;
      --error-border: #FECACA;
      --error-text: #B91C1C;
      --orig-border: #E5E7EB;
      --orig-text: #6B7280;
      --ghost: #4B5563;
      --ghost-hover-bg: #F3F4F6;
      --ghost-hover: #111827;
      --spinner-border: #DBE3FF;
      --spinner-top: #3B6EF6;
      --resize: #C7CBD3;
      --resize-hover: #6B7280;
      --accent: #3B6EF6;
      --accent-hover: #2F5EE0;
      --logo: linear-gradient(135deg, #223A7A, #0A0F1E);
      --toast-bg: #111827;
      --toast-text: #F9FAFB;
      --toast-btn-bg: rgba(255,255,255,.12);
      --toast-btn-hover: rgba(255,255,255,.2);
      --toast-x: #9CA3AF;
      --toast-spin-border: rgba(255,255,255,.25);
      --toast-spin-top: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      color: var(--text);
    }
    .lg-ui.lg-dark {
      --card-bg: #17181D;
      --card-border: #2B2E38;
      --card-shadow: 0 18px 44px rgba(0,0,0,.5), 0 2px 6px rgba(0,0,0,.3);
      --text: #F3F4F6;
      --muted: #9CA3AF;
      --faint: #7C8291;
      --chip-bg: #23252D;
      --chip-text: #C7CAD1;
      --x: #7C8291;
      --x-hover-bg: #23252D;
      --x-hover: #E5E7EB;
      --error-bg: #2A1618;
      --error-border: #5B2528;
      --error-text: #FCA5A5;
      --orig-border: #2B2E38;
      --orig-text: #9CA3AF;
      --ghost: #C7CAD1;
      --ghost-hover-bg: #23252D;
      --ghost-hover: #FFFFFF;
      --spinner-border: #2B3550;
      --spinner-top: #6C93FF;
      --resize: #3E4350;
      --resize-hover: #9CA3AF;
      --accent: #3B6EF6;
      --accent-hover: #4F7CFF;
      --toast-bg: #F3F4F6;
      --toast-text: #111827;
      --toast-btn-bg: rgba(17,24,39,.08);
      --toast-btn-hover: rgba(17,24,39,.15);
      --toast-x: #6B7280;
      --toast-spin-border: rgba(17,24,39,.2);
      --toast-spin-top: #111827;
    }

    .lg-icon, .lg-card, .lg-toast { color: var(--text); }

    .lg-icon {
      position: fixed; top: 0; left: 0;
      width: 30px; height: 30px;
      border: 0; padding: 0; margin: 0;
      border-radius: 9px;
      background: var(--accent);
      color: #FFFFFF;
      display: none; align-items: center; justify-content: center;
      box-shadow: 0 6px 18px rgba(59,110,246,.42), 0 1px 2px rgba(15,23,42,.2);
      cursor: pointer;
      pointer-events: auto;
      transition: background .12s ease, transform .12s ease;
      z-index: 2147483647;
      -webkit-user-select: none; user-select: none;
    }
    .lg-icon:hover { background: var(--accent-hover); transform: translateY(-1px) scale(1.05); }
    .lg-icon:active { transform: scale(.96); }
    .lg-icon.lg-on { display: flex; animation: lgPop .14s ease-out; }
    .lg-icon svg { width: 16px; height: 16px; display: block; }

    .lg-card {
      position: fixed; top: 0; left: 0;
      width: 320px;
      max-width: calc(100vw - 16px);
      max-height: min(460px, calc(100vh - 16px));
      min-width: 240px;
      min-height: 140px;
      display: none; flex-direction: column;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 14px;
      box-shadow: var(--card-shadow);
      pointer-events: auto;
      overflow: hidden;
      z-index: 2147483647;
      animation: lgPop .13s ease-out;
    }
    .lg-card.lg-on { display: flex; }
    .lg-card.lg-dragging, .lg-card.lg-resizing { user-select: none; -webkit-user-select: none; }

    .lg-head {
      flex: none;
      display: flex; align-items: center; justify-content: space-between;
      gap: 8px; padding: 10px 8px 6px 14px;
      cursor: grab;
      user-select: none; -webkit-user-select: none;
    }
    .lg-card.lg-dragging .lg-head { cursor: grabbing; }
    .lg-head-left { display: flex; align-items: center; gap: 7px; min-width: 0; pointer-events: none; }
    .lg-mark {
      width: 18px; height: 18px; border-radius: 6px; background: var(--logo);
      color: #fff; display: flex; align-items: center; justify-content: center; flex: none;
    }
    .lg-mark svg { width: 11px; height: 11px; display: block; }
    .lg-title {
      font-size: 11.5px; font-weight: 650; letter-spacing: .04em;
      text-transform: uppercase; color: var(--muted); white-space: nowrap;
    }
    .lg-chip {
      font-size: 11px; font-weight: 600; color: var(--chip-text);
      background: var(--chip-bg); border-radius: 6px; padding: 2px 6px;
      white-space: nowrap; letter-spacing: .02em;
    }
    .lg-chip:empty { display: none; }
    .lg-x {
      width: 26px; height: 26px; border: 0; border-radius: 7px;
      background: transparent; color: var(--x);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; padding: 0; flex: none;
    }
    .lg-x:hover { background: var(--x-hover-bg); color: var(--x-hover); }
    .lg-x svg { width: 14px; height: 14px; display: block; }

    .lg-body {
      flex: 1 1 auto; min-height: 0;
      padding: 2px 14px 12px;
      overflow-y: auto;
      overflow-wrap: anywhere;
    }
    .lg-result {
      font-size: 15px; line-height: 1.55; color: var(--text);
      white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word;
    }
    .lg-result:empty { display: none; }
    .lg-note { margin-top: 8px; font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
    .lg-loading {
      display: flex; align-items: center; gap: 8px;
      color: var(--muted); font-size: 13.5px; padding: 6px 0;
    }
    .lg-spinner {
      width: 14px; height: 14px; border-radius: 50%;
      border: 2px solid var(--spinner-border); border-top-color: var(--spinner-top);
      animation: lgSpin .7s linear infinite; flex: none; display: inline-block;
    }
    .lg-error {
      background: var(--error-bg); border: 1px solid var(--error-border); color: var(--error-text);
      border-radius: 10px; padding: 8px 10px; font-size: 13px; line-height: 1.45;
      overflow-wrap: anywhere;
    }
    .lg-original {
      display: none; margin-top: 10px; padding-top: 10px;
      border-top: 1px dashed var(--orig-border);
      font-size: 13px; line-height: 1.5; color: var(--orig-text);
      white-space: pre-wrap; overflow-wrap: anywhere;
    }
    .lg-original.lg-on { display: block; }

    .lg-foot {
      flex: none;
      display: flex; align-items: center; justify-content: space-between;
      gap: 8px; padding: 8px 18px 10px 14px;
    }
    .lg-engine {
      flex: 1 1 auto; min-width: 0;
      font-size: 11.5px; color: var(--faint);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .lg-actions { display: flex; align-items: center; gap: 6px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
    .lg-btn {
      border: 0; border-radius: 8px; font-family: inherit;
      font-size: 12.5px; font-weight: 600; padding: 6px 10px;
      cursor: pointer; line-height: 1.2; white-space: nowrap;
      transition: background .12s ease, color .12s ease, opacity .12s ease;
    }
    .lg-btn-ghost { background: transparent; color: var(--ghost); }
    .lg-btn-ghost:hover { background: var(--ghost-hover-bg); color: var(--ghost-hover); }
    .lg-btn-primary { background: var(--accent); color: #FFFFFF; }
    .lg-btn-primary:hover { background: var(--accent-hover); }
    .lg-btn-primary:disabled { opacity: .5; cursor: default; }

    .lg-resize {
      position: absolute; right: 0; bottom: 0;
      width: 20px; height: 20px;
      cursor: nwse-resize;
      touch-action: none;
      background-image: linear-gradient(135deg, transparent 0 44%, var(--resize) 44% 51%, transparent 51% 62%, var(--resize) 62% 69%, transparent 69%);
      background-repeat: no-repeat;
      background-position: right 2px bottom 2px;
      background-size: 13px 13px;
      opacity: .95;
      z-index: 2;
    }
    .lg-resize:hover { background-image: linear-gradient(135deg, transparent 0 44%, var(--resize-hover) 44% 51%, transparent 51% 62%, var(--resize-hover) 62% 69%, transparent 69%); }

    .lg-toast {
      position: fixed; right: 16px; bottom: 16px;
      display: none; align-items: center; gap: 9px;
      max-width: min(400px, calc(100vw - 24px));
      background: var(--toast-bg); color: var(--toast-text);
      border-radius: 12px; padding: 9px 9px 9px 12px;
      box-shadow: 0 14px 34px rgba(0,0,0,.3);
      font-size: 13px; line-height: 1.35;
      pointer-events: auto;
      z-index: 2147483647;
      animation: lgRise .16s ease-out;
    }
    .lg-toast.lg-on { display: flex; }
    .lg-toast-text { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
    .lg-toast .lg-spinner {
      border-color: var(--toast-spin-border); border-top-color: var(--toast-spin-top);
      width: 13px; height: 13px;
    }
    .lg-toast-btn {
      border: 0; background: var(--toast-btn-bg); color: var(--toast-text);
      font-family: inherit; font-size: 12px; font-weight: 600;
      border-radius: 7px; padding: 5px 9px; cursor: pointer;
      white-space: nowrap; flex: none;
    }
    .lg-toast-btn:hover { background: var(--toast-btn-hover); }
    .lg-toast-x {
      border: 0; background: transparent; color: var(--toast-x);
      width: 22px; height: 22px; border-radius: 6px; cursor: pointer;
      font-size: 16px; line-height: 1; padding: 0;
      display: flex; align-items: center; justify-content: center; flex: none;
    }
    .lg-toast-x:hover { color: var(--toast-text); background: var(--toast-btn-bg); }

    @keyframes lgSpin { to { transform: rotate(360deg); } }
    @keyframes lgPop { from { opacity: 0; transform: translateY(3px) scale(.97); } to { opacity: 1; transform: none; } }
    @keyframes lgRise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  `;

  const SHADOW_HTML =
    '<style>' + SHADOW_CSS + '</style>' +
    '<div class="lg-ui">' +
      '<button class="lg-icon" type="button">' + ICON_SVG + '</button>' +
      '<div class="lg-card" role="dialog">' +
        '<div class="lg-head">' +
          '<div class="lg-head-left">' +
            '<span class="lg-mark">' + ICON_SVG + '</span>' +
            '<span class="lg-title"></span>' +
            '<span class="lg-chip"></span>' +
          '</div>' +
          '<button class="lg-x" type="button">' + CLOSE_SVG + '</button>' +
        '</div>' +
        '<div class="lg-body">' +
          '<div class="lg-loading"><span class="lg-spinner"></span><span class="lg-loading-text"></span></div>' +
          '<div class="lg-result"></div>' +
          '<div class="lg-original"></div>' +
          '<div class="lg-note" hidden></div>' +
          '<div class="lg-error" hidden></div>' +
        '</div>' +
        '<div class="lg-foot">' +
          '<span class="lg-engine"></span>' +
          '<div class="lg-actions">' +
            '<button class="lg-btn lg-btn-ghost lg-orig-btn" type="button"></button>' +
            '<button class="lg-btn lg-btn-ghost lg-retry-btn" type="button" hidden></button>' +
            '<button class="lg-btn lg-btn-primary lg-copy-btn" type="button"></button>' +
          '</div>' +
        '</div>' +
        '<div class="lg-resize" role="separator" aria-orientation="vertical"></div>' +
      '</div>' +
      '<div class="lg-toast" role="status" aria-live="polite">' +
        '<span class="lg-spinner"></span>' +
        '<span class="lg-toast-text"></span>' +
        '<button class="lg-toast-btn" type="button"></button>' +
        '<button class="lg-toast-x" type="button">×</button>' +
      '</div>' +
    '</div>';

  let host = null;
  let topDialog = null;
  let topDialogSheet = null;
  let shadow = null;
  const el = {};

  /* ================================================================ */
  /*  Состояние UI                                                    */
  /* ================================================================ */

  let iconVisible = false;
  let popupOpen = false;
  let popupMoved = false;
  let popupRequestId = 0;
  let popupText = '';
  let popupRect = null;
  let popupTranslation = '';
  let origVisible = false;
  let copyResetTimer = null;
  let copyFeedbackActive = false;
  let toastTimer = null;
  let dragState = null;
  let resizeState = null;
  let lastSelection = { text: '', rect: null, anchor: null, anchorEl: null };
  let lastPageFocus = null;
  let placementRecheckTimer = null;

  function applyUiTexts() {
    if (!el.ui) return;
    el.icon.title = t('iconTitle');
    el.icon.setAttribute('aria-label', t('iconTitle'));
    el.titleEl.textContent = t('cardTitle');
    el.card.setAttribute('aria-label', t('cardTitle'));
    el.x.title = t('close');
    el.x.setAttribute('aria-label', t('close'));
    if (!el.loading.hidden) el.loadingText.textContent = t('loading');
    el.retryBtn.textContent = t('btnRetry');
    if (!copyFeedbackActive) el.copyBtn.textContent = t('btnCopy');
    el.origBtn.textContent = origVisible ? t('btnHideOriginal') : t('btnOriginal');
    el.toastX.title = t('toastDismiss');
    el.toastX.setAttribute('aria-label', t('toastDismiss'));
    el.resize.title = t('resizeTitle');
    el.resize.setAttribute('aria-label', t('resizeTitle'));
  }

  /* ================================================================ */
  /*  Верхний слой (top layer) и модальные окна сайтов                */
  /*                                                                  */
  /*  Модальные <dialog> (showModal) рисуются в top layer — поверх    */
  /*  всего, поэтому обычный блок с z-index под ними не виден.        */
  /*                                                                  */
  /*  1) Если у страницы открыта модалка, наш UI монтируется прямо    */
  /*     внутрь неё: он виден поверх её содержимого, остаётся          */
  /*     кликабельным, не забирает фокус (выделение не сереет) и не    */
  /*     мешает кликам по самой модалке.                              */
  /*  2) Если модалки нет (или она не подходит как контейнер —        */
  /*     transform/overflow), используем свой <dialog> в top layer:    */
  /*     show() на обычных страницах (страница остаётся живой) или     */
  /*     showModal() как запасной вариант поверх «неудобной» модалки. */
  /* ================================================================ */

  function findOpenModalDialogs() {
    let dialogs = [];
    try {
      dialogs = Array.from(document.querySelectorAll('dialog[open]'));
    } catch {
      return [];
    }
    const out = [];
    for (const d of dialogs) {
      if (d === topDialog) continue;
      try {
        if (d.matches(':modal')) out.push(d);
      } catch { /* :modal не поддерживается — считаем, что модалок нет */ }
    }
    return out;
  }

  function pageHasOpenModal() {
    return findOpenModalDialogs().length > 0;
  }

  function topDialogIsModal() {
    try {
      return !!(topDialog && topDialog.matches(':modal'));
    } catch {
      return false;
    }
  }

  /* Наши ли это узлы (topDialog, host или что-то внутри shadow root). */
  function isOurNode(node) {
    if (!node) return false;
    if (node === host || node === topDialog) return true;
    if (host && host.contains(node)) return true;
    if (topDialog && topDialog.contains(node)) return true;
    return false;
  }

  function pageFocusTarget() {
    try {
      const ae = document.activeElement;
      if (ae && !isOurNode(ae)) return ae;
    } catch { /* ignore */ }
    return null;
  }

  function rememberPageFocus() {
    const ae = pageFocusTarget();
    if (ae) lastPageFocus = ae;
  }

  /* Вернуть фокус на страницу (или снять с наших элементов). Нужно, чтобы
     выделение текста оставалось синим, а поля ввода — активными. */
  function restoreFocusTo(target) {
    try {
      if (
        target &&
        target.isConnected &&
        target !== document.body &&
        target !== document.documentElement &&
        !isOurNode(target) &&
        typeof target.focus === 'function'
      ) {
        target.focus({ preventScroll: true });
        return;
      }
    } catch { /* ignore */ }
    try {
      const shadowActive = host && host.shadowRoot ? host.shadowRoot.activeElement : null;
      if (shadowActive && typeof shadowActive.blur === 'function') shadowActive.blur();
      const ae = document.activeElement;
      if (isOurNode(ae) && typeof ae.blur === 'function') ae.blur();
    } catch { /* ignore */ }
  }

  function restorePageFocus() {
    let ae = null;
    try {
      ae = document.activeElement;
    } catch { /* ignore */ }
    // Фокус уже на обычном элементе страницы — не трогаем (например, клик мимо).
    if (ae && !isOurNode(ae) && ae !== document.body && ae !== document.documentElement) return;
    restoreFocusTo(lastPageFocus);
  }

  function uiHasVisibleContent() {
    return !!(
      iconVisible ||
      popupOpen ||
      (el.toast && el.toast.classList.contains('lg-on'))
    );
  }

  function currentSelectionElement() {
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) {
        const node = sel.getRangeAt(0).commonAncestorContainer;
        const elNode = node.nodeType === 1 ? node : node.parentElement;
        if (elNode && elNode.isConnected) return elNode;
      }
    } catch { /* ignore */ }
    if (lastSelection && lastSelection.anchorEl && lastSelection.anchorEl.isConnected) {
      return lastSelection.anchorEl;
    }
    return null;
  }

  function pickModalForUi() {
    const modals = findOpenModalDialogs();
    if (!modals.length) return null;
    const selEl = currentSelectionElement();
    if (selEl) {
      for (let i = modals.length - 1; i >= 0; i--) {
        if (modals[i].contains(selEl)) return modals[i];
      }
    }
    return modals[modals.length - 1];
  }

  /* Подходит ли модалка как контейнер для нашего UI: внутри неё не должно
     быть transform/filter/contain и т.п., иначе position: fixed начнёт
     считаться от модалки, а не от окна (overflow сам по себе не обрезает
     fixed-потомков). */
  function modalCanHostUi(modal) {
    try {
      const cs = getComputedStyle(modal);
      if (cs.transform && cs.transform !== 'none') return false;
      if (cs.translate && cs.translate !== 'none') return false;
      if (cs.rotate && cs.rotate !== 'none') return false;
      if (cs.scale && cs.scale !== 'none') return false;
      if (cs.perspective && cs.perspective !== 'none') return false;
      if (cs.filter && cs.filter !== 'none') return false;
      if (cs.backdropFilter && cs.backdropFilter !== 'none') return false;
      if (cs.contain && /paint|layout|strict|content/.test(cs.contain)) return false;
      if (cs.contentVisibility && cs.contentVisibility !== 'visible') return false;
      if (cs.willChange && /transform|perspective|filter/.test(cs.willChange)) return false;
      return true;
    } catch {
      return true;
    }
  }

  function showTopDialog(forceReopen) {
    if (!topDialog || !topDialog.isConnected) return;
    const wantModal = pageHasOpenModal();
    const isModal = topDialogIsModal();
    if (topDialog.open && isModal === wantModal && !forceReopen) return;
    const prevFocus = pageFocusTarget() || lastPageFocus;
    if (prevFocus) lastPageFocus = prevFocus;
    try {
      if (topDialog.open) topDialog.close();
    } catch { /* ignore */ }
    try {
      if (wantModal) topDialog.showModal();
      else topDialog.show();
    } catch { /* ignore */ }
    // show() переводит фокус на наш диалог (первую кнопку в shadow root).
    // Возвращаем фокус странице: иначе выделение сереет, а ввод теряется.
    if (!wantModal) restoreFocusTo(lastPageFocus);
  }

  /* Один раз проверить, не закончилась ли анимация модалки (transform во
     время открытия), чтобы переехать внутрь неё из запасного режима. */
  function schedulePlacementRecheck() {
    clearTimeout(placementRecheckTimer);
    placementRecheckTimer = setTimeout(() => {
      placementRecheckTimer = null;
      if (!host || !host.isConnected) return;
      const modal = pickModalForUi();
      if (!modal || !modalCanHostUi(modal)) return;
      if (host.parentNode !== modal) syncHostPlacement();
    }, 320);
  }

  function releaseTopDialogIfIdle() {
    if (!topDialog || !topDialog.open) return;
    if (uiHasVisibleContent()) return;
    try {
      topDialog.close();
    } catch { /* ignore */ }
    restorePageFocus();
  }

  /* Раскладываем host: внутрь модалки страницы или в свой <dialog>. */
  function syncHostPlacement() {
    if (!host || !topDialog || !topDialog.isConnected) return;
    const modal = pickModalForUi();
    const useModal = !!(modal && modalCanHostUi(modal));

    if (useModal) {
      if (host.parentNode !== modal) modal.appendChild(host);
      if (topDialog.open) {
        const wasModal = topDialogIsModal();
        try { topDialog.close(); } catch { /* ignore */ }
        if (wasModal) restoreFocusTo(lastPageFocus);
      }
      return;
    }

    if (modal) schedulePlacementRecheck();
    if (host.parentNode !== topDialog) topDialog.appendChild(host);
    if (uiHasVisibleContent()) showTopDialog(false);
    else releaseTopDialogIfIdle();
  }

  /* Показать/поднять UI (вызывается после того, как контент стал видимым). */
  function bringHostForward() {
    if (!host || !topDialog) return;
    syncHostPlacement();
    if (host.parentNode === topDialog) showTopDialog(false);
  }

  /* Следим за открытием/закрытием модалок сайта. */
  function onPageDialogChange(event) {
    if (!topDialog) return;
    recoverDetachedHost();
    const target = event.target;
    if (!target || target === topDialog || target.tagName !== 'DIALOG') return;
    const closing = event.type === 'close' || !target.open;
    // Модалка, внутри которой жил наш UI, закрывается — прячем и наш UI,
    // иначе он останется в закрытом (скрытом) диалоге или повиснет на странице.
    if (closing && host && host.parentNode === target) {
      if (iconVisible) hideIcon();
      if (popupOpen) closePopup();
      if (el.toast && el.toast.classList.contains('lg-on')) hideToast();
    }
    syncHostPlacement();
    if (event.type === 'toggle' && target.open) schedulePlacementRecheck();
  }

  function clearElRefs() {
    for (const key of Object.keys(el)) delete el[key];
  }

  /* Сбросить состояние UI, если наш host выкинули из DOM вместе с модалкой
     сайта (React размонтировал <dialog>, не вызвав close()). Без этого,
     например, popupOpen остался бы true и иконка перестала бы появляться. */
  function resetUiState() {
    iconVisible = false;
    popupOpen = false;
    popupRequestId += 1;
    popupText = '';
    popupRect = null;
    popupTranslation = '';
    origVisible = false;
    copyFeedbackActive = false;
    clearTimeout(copyResetTimer);
    clearTimeout(toastTimer);
    clearTimeout(placementRecheckTimer);
    placementRecheckTimer = null;
    stopDrag();
    stopResize();
    lastSelection = { text: '', rect: null, anchor: null, anchorEl: null };
  }

  function recoverDetachedHost() {
    if (!host || host.isConnected) return;
    resetUiState();
    try {
      if (topDialog && topDialog.isConnected) topDialog.remove();
    } catch { /* ignore */ }
    host = null;
    topDialog = null;
    shadow = null;
    clearElRefs();
  }

  function ensureHost() {
    recoverDetachedHost();
    if (host && host.isConnected && topDialog && topDialog.isConnected) {
      syncHostPlacement();
      return;
    }
    if (host || topDialog) {
      // host остался в модалке, а наш <dialog> убрали, или наоборот.
      resetUiState();
      try { if (host && host.parentNode) host.remove(); } catch { /* ignore */ }
      try { if (topDialog && topDialog.isConnected) topDialog.remove(); } catch { /* ignore */ }
      host = null;
      topDialog = null;
      shadow = null;
      clearElRefs();
    }
    topDialog = document.createElement('dialog');
    topDialog.id = 'plus-plus-translator-top';
    topDialog.setAttribute('translate', 'no');
    topDialog.style.cssText =
      'all: initial !important; position: fixed !important; inset: 0 !important; ' +
      'width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; ' +
      'margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important; ' +
      'overflow: visible !important; pointer-events: none !important; z-index: 2147483647 !important;';

    // Прозрачный ::backdrop, чтобы наша модальная обёртка не затемняла страницу.
    try {
      if (!topDialogSheet && typeof CSSStyleSheet === 'function') {
        topDialogSheet = new CSSStyleSheet();
        topDialogSheet.replaceSync(
          'dialog#plus-plus-translator-top:not([open]) { display: none !important; }' +
          'dialog#plus-plus-translator-top::backdrop { background: transparent !important; pointer-events: none !important; }'
        );
      }
      if (topDialogSheet && document.adoptedStyleSheets && !document.adoptedStyleSheets.includes(topDialogSheet)) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat(topDialogSheet);
      }
    } catch { /* ignore */ }

    host = document.createElement('div');
    host.id = 'plus-plus-translator-root';
    host.setAttribute('translate', 'no');
    host.style.cssText =
      'all: initial !important; position: fixed !important; inset: 0 !important; ' +
      'width: 100vw !important; height: 100vh !important; z-index: 2147483647 !important; pointer-events: none !important;';
    topDialog.appendChild(host);
    (document.documentElement || document.body).appendChild(topDialog);

    topDialog.addEventListener('cancel', (event) => {
      // Esc: сначала закрываем наш UI; пустой диалог отпускаем, чтобы Esc дошёл до страницы.
      if (iconVisible || popupOpen) {
        event.preventDefault();
        hideIcon();
        if (popupOpen) closePopup();
      }
      releaseTopDialogIfIdle();
    });

    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = SHADOW_HTML;

    el.ui = shadow.querySelector('.lg-ui');
    el.icon = shadow.querySelector('.lg-icon');
    el.card = shadow.querySelector('.lg-card');
    el.head = shadow.querySelector('.lg-head');
    el.titleEl = shadow.querySelector('.lg-title');
    el.chip = shadow.querySelector('.lg-chip');
    el.x = shadow.querySelector('.lg-x');
    el.loading = shadow.querySelector('.lg-loading');
    el.loadingText = shadow.querySelector('.lg-loading-text');
    el.result = shadow.querySelector('.lg-result');
    el.original = shadow.querySelector('.lg-original');
    el.note = shadow.querySelector('.lg-note');
    el.error = shadow.querySelector('.lg-error');
    el.engine = shadow.querySelector('.lg-engine');
    el.origBtn = shadow.querySelector('.lg-orig-btn');
    el.retryBtn = shadow.querySelector('.lg-retry-btn');
    el.copyBtn = shadow.querySelector('.lg-copy-btn');
    el.resize = shadow.querySelector('.lg-resize');
    el.toast = shadow.querySelector('.lg-toast');
    el.toastSpinner = shadow.querySelector('.lg-toast .lg-spinner');
    el.toastText = shadow.querySelector('.lg-toast-text');
    el.toastBtn = shadow.querySelector('.lg-toast-btn');
    el.toastX = shadow.querySelector('.lg-toast-x');

    el.icon.addEventListener('mousedown', (e) => e.preventDefault());
    el.icon.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!lastSelection.text || !lastSelection.rect) return;
      openSelectionPopup(lastSelection.text, lastSelection.rect);
    });
    el.x.addEventListener('click', closePopup);
    el.origBtn.addEventListener('click', toggleOriginal);
    el.copyBtn.addEventListener('click', handleCopy);
    el.retryBtn.addEventListener('click', () => {
      if (popupText) openSelectionPopup(popupText, popupRect);
    });
    el.toastX.addEventListener('click', hideToast);
    el.head.addEventListener('mousedown', onHeadMouseDown);
    el.resize.addEventListener('mousedown', onResizeMouseDown);

    applyTheme();
    applyUiTexts();
    syncHostPlacement();
  }

  function isInOurUi(event) {
    if (!host) return false;
    if (event.target === host) return true;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    return path.includes(host);
  }

  /* ================================================================ */
  /*  Иконка у конца выделения                                        */
  /* ================================================================ */

  function snapshotRect(rect) {
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height
    };
  }

  function showIcon(anchor) {
    ensureHost();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const size = 30;
    const pad = 6;

    // Чуть правее и ниже конца выделения.
    let left = anchor.right + 4;
    let top = anchor.bottom + 6;
    if (left + size > vw - pad) {
      left = Math.min(vw - size - pad, Math.max(pad, anchor.right - size));
    }
    if (top + size > vh - pad) {
      top = anchor.top - size - 6;
    }
    left = Math.min(Math.max(pad, left), Math.max(pad, vw - size - pad));
    top = Math.min(Math.max(pad, top), Math.max(pad, vh - size - pad));

    el.icon.style.left = Math.round(left) + 'px';
    el.icon.style.top = Math.round(top) + 'px';
    el.icon.classList.add('lg-on');
    iconVisible = true;
    rememberPageFocus();
    bringHostForward();
  }

  function hideIcon() {
    if (el.icon) el.icon.classList.remove('lg-on');
    iconVisible = false;
    if (!popupOpen) restorePageFocus();
    releaseTopDialogIfIdle();
  }

  /* ================================================================ */
  /*  Карточка перевода                                               */
  /* ================================================================ */

  function closePopup() {
    popupOpen = false;
    popupRequestId += 1;
    copyFeedbackActive = false;
    clearTimeout(copyResetTimer);
    if (el.card) el.card.classList.remove('lg-on', 'lg-dragging', 'lg-resizing');
    stopDrag();
    stopResize();
    restorePageFocus();
    releaseTopDialogIfIdle();
  }

  function applySavedSize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (settings.cardW) {
      el.card.style.width = Math.min(settings.cardW, Math.max(240, vw - 16)) + 'px';
    } else {
      el.card.style.width = '';
    }
    if (settings.cardH) {
      el.card.style.height = Math.min(settings.cardH, Math.max(140, vh - 16)) + 'px';
      el.card.style.maxHeight = 'calc(100vh - 16px)';
    } else {
      el.card.style.height = '';
      el.card.style.maxHeight = '';
    }
  }

  function clampCardPosition() {
    if (!el.card || !el.card.classList.contains('lg-on')) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const w = el.card.offsetWidth;
    const h = el.card.offsetHeight;
    const curLeft = parseFloat(el.card.style.left) || 0;
    const curTop = parseFloat(el.card.style.top) || 0;
    const maxLeft = Math.max(margin, vw - w - margin);
    const maxTop = Math.max(margin, vh - h - margin);
    el.card.style.left = Math.round(Math.min(Math.max(margin, curLeft), maxLeft)) + 'px';
    el.card.style.top = Math.round(Math.min(Math.max(margin, curTop), maxTop)) + 'px';
  }

  function positionCard(anchor) {
    if (!el.card || !el.card.classList.contains('lg-on')) return;
    if (popupMoved) {
      clampCardPosition();
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const gap = 10;
    const w = el.card.offsetWidth;
    const h = el.card.offsetHeight;

    let left;
    let top;
    if (anchor) {
      left = Math.min(Math.max(margin, anchor.left), Math.max(margin, vw - w - margin));
      const below = anchor.bottom + gap;
      const above = anchor.top - gap - h;
      if (below + h <= vh - margin) top = below;
      else if (above >= margin) top = above;
      else top = Math.max(margin, vh - h - margin);
    } else {
      left = Math.max(margin, (vw - w) / 2);
      top = Math.max(margin, (vh - h) / 3);
    }
    el.card.style.left = Math.round(left) + 'px';
    el.card.style.top = Math.round(top) + 'px';
  }

  /* ---------- Перетаскивание за заголовок (место не запоминается) ---------- */

  function onDragMove(e) {
    if (!dragState) return;
    e.preventDefault();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const w = el.card.offsetWidth;
    const h = el.card.offsetHeight;
    let left = e.clientX - dragState.dx;
    let top = e.clientY - dragState.dy;
    const maxLeft = Math.max(margin, vw - w - margin);
    const maxTop = Math.max(margin, vh - h - margin);
    left = Math.min(Math.max(margin, left), maxLeft);
    top = Math.min(Math.max(margin, top), maxTop);
    if (Math.abs(e.clientX - dragState.startX) > 2 || Math.abs(e.clientY - dragState.startY) > 2) {
      popupMoved = true;
    }
    el.card.style.left = Math.round(left) + 'px';
    el.card.style.top = Math.round(top) + 'px';
  }

  function stopDrag() {
    dragState = null;
    if (el.card) el.card.classList.remove('lg-dragging');
    document.removeEventListener('mousemove', onDragMove, true);
    document.removeEventListener('mouseup', onDragEnd, true);
  }

  function onDragEnd() {
    if (!dragState) return;
    stopDrag();
    clampCardPosition();
  }

  function onHeadMouseDown(e) {
    if (e.button !== 0) return;
    const targetEl = e.target && e.target.closest ? e.target.closest('button') : null;
    if (targetEl) return;
    e.preventDefault();
    const rect = el.card.getBoundingClientRect();
    dragState = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      startX: e.clientX,
      startY: e.clientY
    };
    el.card.classList.add('lg-dragging');
    document.addEventListener('mousemove', onDragMove, true);
    document.addEventListener('mouseup', onDragEnd, true);
  }

  /* ---------- Изменение размера (размер запоминается) ---------- */

  const MIN_CARD_W = 240;
  const MIN_CARD_H = 140;

  function onResizeMove(e) {
    if (!resizeState) return;
    e.preventDefault();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const maxW = Math.max(MIN_CARD_W, vw - resizeState.left - margin);
    const maxH = Math.max(MIN_CARD_H, vh - resizeState.top - margin);
    const w = Math.min(Math.max(MIN_CARD_W, resizeState.w + (e.clientX - resizeState.startX)), maxW);
    const h = Math.min(Math.max(MIN_CARD_H, resizeState.h + (e.clientY - resizeState.startY)), maxH);
    resizeState.lastW = Math.round(w);
    resizeState.lastH = Math.round(h);
    el.card.style.width = resizeState.lastW + 'px';
    el.card.style.height = resizeState.lastH + 'px';
    el.card.style.maxHeight = 'calc(100vh - 16px)';
  }

  function stopResize() {
    resizeState = null;
    if (el.card) el.card.classList.remove('lg-resizing');
    document.removeEventListener('mousemove', onResizeMove, true);
    document.removeEventListener('mouseup', onResizeEnd, true);
  }

  function onResizeEnd() {
    if (!resizeState) return;
    const st = resizeState;
    stopResize();
    if (st.lastW && (st.lastW !== st.w0 || st.lastH !== st.h0)) {
      settings.cardW = st.lastW;
      settings.cardH = st.lastH;
      try {
        const p = chrome.storage.local.set({ cardW: st.lastW, cardH: st.lastH });
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch { /* ignore */ }
    }
    clampCardPosition();
  }

  function onResizeMouseDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = el.card.getBoundingClientRect();
    resizeState = {
      startX: e.clientX,
      startY: e.clientY,
      w: rect.width,
      h: rect.height,
      w0: Math.round(rect.width),
      h0: Math.round(rect.height),
      lastW: 0,
      lastH: 0,
      left: rect.left,
      top: rect.top
    };
    el.card.classList.add('lg-resizing');
    document.addEventListener('mousemove', onResizeMove, true);
    document.addEventListener('mouseup', onResizeEnd, true);
  }

  /* ---------- Состояния карточки ---------- */

  function setCardLoading() {
    el.card.classList.add('lg-on');
    el.loading.hidden = false;
    el.loadingText.textContent = t('loading');
    el.result.textContent = '';
    el.original.textContent = '';
    el.original.classList.remove('lg-on');
    el.note.hidden = true;
    el.note.textContent = '';
    el.error.hidden = true;
    el.error.textContent = '';
    el.chip.textContent = '… → ' + settings.target.toUpperCase();
    el.engine.textContent = engineLabel(settings.engine);
    el.origBtn.style.display = 'none';
    el.origBtn.textContent = t('btnOriginal');
    el.retryBtn.hidden = true;
    el.retryBtn.textContent = t('btnRetry');
    el.copyBtn.hidden = false;
    el.copyBtn.disabled = true;
    el.copyBtn.textContent = t('btnCopy');
    origVisible = false;
    popupTranslation = '';
    copyFeedbackActive = false;
    clearTimeout(copyResetTimer);
  }

  function renderResult(res, originalText, requestedTarget) {
    const target = String(requestedTarget || settings.target).toLowerCase();
    const detected = String(res.detectedSource || 'auto').toLowerCase();
    const same = detected === target;

    el.loading.hidden = true;
    el.error.hidden = true;
    el.result.textContent = res.translation || '';
    el.retryBtn.hidden = true;
    el.copyBtn.hidden = false;
    el.copyBtn.disabled = !res.translation;
    el.copyBtn.textContent = t('btnCopy');
    copyFeedbackActive = false;
    el.origBtn.style.display = '';
    el.origBtn.textContent = t('btnOriginal');
    origVisible = false;
    el.original.classList.remove('lg-on');
    el.original.textContent = originalText;
    popupTranslation = res.translation || '';

    if (same) {
      el.chip.textContent = detected.toUpperCase();
      el.note.textContent = t('noteAlready');
      el.note.hidden = false;
    } else {
      el.chip.textContent =
        (detected !== 'auto' ? detected.toUpperCase() : 'AUTO') + ' → ' + target.toUpperCase();
      el.note.hidden = true;
      el.note.textContent = '';
    }

    const usedEngine = res.engineUsed || settings.engine;
    el.engine.textContent =
      engineLabel(usedEngine) + (res.fallback ? ' · ' + t('fallbackTag') : '');
  }

  function renderError(message) {
    el.loading.hidden = true;
    el.result.textContent = '';
    el.note.hidden = true;
    el.note.textContent = '';
    el.original.classList.remove('lg-on');
    el.error.hidden = false;
    el.error.textContent = t('errorPrefix', { msg: message || t('errorUnknown') });
    el.chip.textContent = '';
    el.engine.textContent = '';
    el.origBtn.style.display = 'none';
    el.retryBtn.hidden = false;
    el.retryBtn.textContent = t('btnRetry');
    el.copyBtn.hidden = false;
    el.copyBtn.disabled = true;
    el.copyBtn.textContent = t('btnCopy');
    popupTranslation = '';
    copyFeedbackActive = false;
  }

  async function openSelectionPopup(text, rect) {
    ensureHost();
    hideIcon();

    const clean = String(text || '').trim().slice(0, 15000);
    if (!clean) return;

    popupText = clean;
    popupRect = rect || null;
    popupOpen = true;
    popupMoved = false;
    rememberPageFocus();
    bringHostForward();
    const reqId = ++popupRequestId;
    const target = settings.target;
    const engine = settings.engine;
    const allowFallback = settings.autoFallback;
    const uiLang = settings.uiLang;

    applySavedSize();
    el.card.classList.add('lg-on');
    setCardLoading();
    positionCard(popupRect);

    let res;
    try {
      res = await chrome.runtime.sendMessage({
        type: 'TRANSLATE',
        text: popupText,
        source: 'auto',
        target,
        engine,
        allowFallback,
        uiLang
      });
    } catch {
      if (reqId !== popupRequestId) return;
      renderError(t('errorReload'));
      positionCard(popupRect);
      return;
    }

    if (reqId !== popupRequestId) return;

    if (!res || !res.ok) {
      renderError(res && res.error);
    } else {
      renderResult(res, popupText, target);
    }
    positionCard(popupRect);
  }

  function toggleOriginal() {
    if (!el.original.textContent) return;
    origVisible = !origVisible;
    el.original.classList.toggle('lg-on', origVisible);
    el.origBtn.textContent = origVisible ? t('btnHideOriginal') : t('btnOriginal');
    positionCard(popupRect);
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* пробуем запасной способ */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position: fixed; left: -9999px; top: 0; opacity: 0;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  async function handleCopy() {
    if (!popupTranslation) return;
    const ok = await copyToClipboard(popupTranslation);
    copyFeedbackActive = true;
    el.copyBtn.textContent = ok ? t('btnCopied') : t('btnCopyFailed');
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      copyFeedbackActive = false;
      if (el.copyBtn) el.copyBtn.textContent = t('btnCopy');
    }, 1400);
  }

  function translateCurrentSelection() {
    const sel = window.getSelection();
    let text = sel ? sel.toString().trim() : '';
    let rect = lastSelection.rect;
    if (text && sel && sel.rangeCount) {
      const range = sel.getRangeAt(0);
      const r = range.getBoundingClientRect();
      if (r && (r.width || r.height)) {
        rect = snapshotRect(r);
      }
      const anchorNode = range.commonAncestorContainer;
      const anchorEl = anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement;
      lastSelection = {
        text: text.slice(0, 15000),
        rect,
        anchor: lastSelection.anchor || null,
        anchorEl: anchorEl && anchorEl.isConnected ? anchorEl : null
      };
    } else if (text) {
      lastSelection = { text: text.slice(0, 15000), rect, anchor: lastSelection.anchor || null, anchorEl: lastSelection.anchorEl || null };
    } else {
      text = lastSelection.text;
    }
    if (!text) return;
    openSelectionPopup(text, rect);
  }

  /* ================================================================ */
  /*  Уведомление (toast)                                             */
  /* ================================================================ */

  function showToast(opts) {
    ensureHost();
    const options = opts || {};
    clearTimeout(toastTimer);
    el.toast.classList.add('lg-on');
    bringHostForward();
    el.toastSpinner.hidden = !options.spinner;
    el.toastText.textContent = options.text || '';
    el.toastBtn.textContent = options.action || '';
    el.toastBtn.hidden = !options.action;
    el.toastBtn.onclick =
      options.action && typeof options.onAction === 'function'
        ? () => {
            try {
              options.onAction();
            } catch { /* ignore */ }
          }
        : null;
    if (options.autoHide > 0) {
      toastTimer = setTimeout(hideToast, options.autoHide);
    }
  }

  function updateToast(text) {
    if (!el.toast) return;
    el.toastText.textContent = text;
  }

  function hideToast() {
    clearTimeout(toastTimer);
    if (el.toast) el.toast.classList.remove('lg-on');
    restorePageFocus();
    releaseTopDialogIfIdle();
  }

  /* ================================================================ */
  /*  Перевод всей страницы (in-place)                                */
  /* ================================================================ */

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION',
    'CODE', 'PRE', 'KBD', 'SAMP', 'SVG', 'MATH', 'CANVAS', 'IFRAME', 'OBJECT',
    'EMBED', 'AUDIO', 'VIDEO', 'MAP', 'AREA', 'METER', 'PROGRESS', 'TEMPLATE',
    'HEAD', 'TITLE', 'DATALIST', 'OUTPUT'
  ]);

  const page = {
    active: false,
    translating: false,
    cancel: false,
    runId: 0,
    total: 0,
    done: 0,
    records: []
  };

  function collectPageTextNodes() {
    const nodes = [];
    if (!document.body) return nodes;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const value = node.nodeValue;
        if (!value || !value.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (parent.closest('[translate="no"], [contenteditable]:not([contenteditable="false"])')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (host && (node === host || host.contains(node))) return NodeFilter.FILTER_REJECT;
        if (!/\p{L}/u.test(value)) return NodeFilter.FILTER_REJECT;

        let cs = null;
        try {
          cs = getComputedStyle(parent);
        } catch { /* ignore */ }
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (looksLikeTarget(value, settings.target)) return NodeFilter.FILTER_REJECT;

        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    return nodes;
  }

  const CYR_LETTER_RE = /\p{Script=Cyrillic}/u;
  const LAT_LETTER_RE = /\p{Script=Latin}/u;
  const CYR_TARGETS = new Set(['ru', 'uk', 'be', 'bg', 'sr', 'kk']);
  const LAT_TARGETS = new Set([
    'en', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'cs', 'sk', 'nl', 'sv', 'no', 'da',
    'fi', 'ro', 'hr', 'hu', 'tr', 'id', 'vi'
  ]);

  function targetScript(target) {
    if (CYR_TARGETS.has(target)) return 'cyr';
    if (LAT_TARGETS.has(target)) return 'lat';
    return '';
  }

  // Смешанный текст (например, русский + английский) Google/Яндекс при
  // автоопределении часто считают уже переведённым и не трогают. Поэтому
  // делим такой текст по алфавиту и переводим только куски не на целевом языке.
  function splitMixedParts(masked, target) {
    const tgt = targetScript(target);
    if (!tgt) return [{ text: masked, translate: true }];
    let hasCyr = false;
    let hasLat = false;
    for (const ch of masked) {
      if (!hasCyr && CYR_LETTER_RE.test(ch)) hasCyr = true;
      if (!hasLat && LAT_LETTER_RE.test(ch)) hasLat = true;
      if (hasCyr && hasLat) break;
    }
    if (!hasCyr || !hasLat) return [{ text: masked, translate: true }];

    const want = tgt === 'cyr' ? 'lat' : 'cyr';
    const parts = [];
    let cur = '';
    let curScript = '';
    for (const ch of masked) {
      let s = '';
      if (CYR_LETTER_RE.test(ch)) s = 'cyr';
      else if (LAT_LETTER_RE.test(ch)) s = 'lat';
      if (s && curScript && s !== curScript) {
        parts.push({ text: cur, translate: curScript === want });
        cur = '';
        curScript = '';
      }
      if (s && !curScript) curScript = s;
      cur += ch;
    }
    if (cur) parts.push({ text: cur, translate: curScript === want });
    return parts.filter((p) => p.text);
  }

  function hasLetters(text) {
    return /\p{L}/u.test(String(text || '').replace(/⟦\d+⟧/g, ''));
  }

  function prepareItems(nodes) {
    const items = [];
    for (const node of nodes) {
      const original = node.nodeValue;
      if (!original || !original.trim()) continue;
      if (looksLikeTarget(original, settings.target)) continue;
      const { masked, tokens } = maskText(original);
      if (!hasLetters(masked)) continue; // всё защищено фильтром
      if (looksLikeTarget(masked, settings.target)) continue; // остались только русские слова
      const parts = splitMixedParts(masked, settings.target);
      if (!parts.some((p) => p.translate && hasLetters(p.text))) continue;
      items.push({ node, original, masked, tokens, parts });
    }
    return items;
  }

  async function startPageTranslation() {
    if (page.translating) return;

    page.translating = true;
    page.cancel = false;
    page.records = [];
    page.active = false;
    page.total = 0;
    page.done = 0;
    const runId = ++page.runId;

    const nodes = collectPageTextNodes();
    const items = prepareItems(nodes);
    page.total = items.length;

    if (!items.length) {
      page.translating = false;
      showToast({ text: t('toastNothingToTranslate'), autoHide: 3500 });
      return;
    }

    const target = settings.target;
    const engine = settings.engine;
    const allowFallback = settings.autoFallback;
    const uiLang = settings.uiLang;

    showToast({
      text: t('toastTranslating', { done: 0, total: page.total }),
      spinner: true,
      action: t('toastStopAction'),
      onAction: cancelPageTranslation
    });

    const BATCH_SIZE = 18;
    const batches = [];
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      batches.push(items.slice(i, i + BATCH_SIZE));
    }

    let nextBatch = 0;
    let fatal = '';
    let usedEngine = engine;
    let usedFallback = false;
    let activeEngine = engine;

    async function worker() {
      while (true) {
        if (page.cancel || page.runId !== runId || fatal) return;
        const index = nextBatch;
        nextBatch += 1;
        if (index >= batches.length) return;
        const batch = batches[index];

        // Разворачиваем части смешанных фрагментов в единый список на перевод.
        const unitTexts = [];
        const unitRefs = [];
        batch.forEach((it, ii) => {
          it.parts.forEach((p, pi) => {
            if (p.translate && hasLetters(p.text)) {
              unitTexts.push(p.text);
              unitRefs.push([ii, pi]);
            }
          });
        });

        let res;
        try {
          res = await chrome.runtime.sendMessage({
            type: 'TRANSLATE_BATCH',
            texts: unitTexts,
            source: 'auto',
            target,
            engine: activeEngine,
            allowFallback,
            uiLang
          });
        } catch {
          fatal = t('errorReload');
          return;
        }

        if (page.cancel || page.runId !== runId) return;
        if (!res || !res.ok) {
          fatal = (res && res.error) || t('errorUnknown');
          return;
        }
        if (res.engineUsed) usedEngine = res.engineUsed;
        if (res.fallback) {
          usedFallback = true;
          // Если основной движок не отвечает (лимит/сеть) — остаток страницы
          // переводим уже рабочим, чтобы не ждать таймаут на каждом батче.
          if (res.engineUsed) activeEngine = res.engineUsed;
        }

        const results = Array.isArray(res.results) ? res.results : [];
        const translatedParts = batch.map((it) => it.parts.map((p) => p.text));
        unitRefs.forEach(([ii, pi], k) => {
          const r = results[k];
          if (r && typeof r.translation === 'string') {
            const srcText = batch[ii].parts[pi].text;
            // Кусочки смешанного текста склеиваются без пробела, поэтому
            // возвращаем пробелы по краям, которые мог съесть переводчик.
            translatedParts[ii][pi] =
              batch[ii].parts.length > 1 ? applyWhitespace(srcText, r.translation) : r.translation;
          }
        });

        for (let i = 0; i < batch.length; i += 1) {
          const item = batch[i];
          const translatedMasked = translatedParts[i].join('');
          if (!translatedMasked || translatedMasked === item.masked) continue;

          const translatedCore = unmaskText(translatedMasked, item.tokens);
          const translated = applyWhitespace(item.original, translatedCore);
          if (!translated || translated === item.original) continue;
          if (!item.node.isConnected) continue;
          if (item.node.nodeValue !== item.original) continue;

          item.node.nodeValue = translated;
          page.records.push({
            node: item.node,
            original: item.original,
            translated
          });
        }

        page.done = Math.min(page.total, page.done + batch.length);
        if (page.runId === runId && !page.cancel && !fatal) {
          updateToast(t('toastTranslating', { done: page.done, total: page.total }));
        }
      }
    }

    await Promise.all([worker(), worker()]);

    if (page.runId !== runId) return;

    page.translating = false;
    page.active = page.records.length > 0;

    if (page.cancel) {
      page.cancel = false;
      if (page.active) {
        showToast({
          text: t('toastStoppedPartial', { n: page.records.length }),
          action: t('toastShowOriginal'),
          onAction: restorePage,
          autoHide: 9000
        });
      } else {
        showToast({ text: t('toastStopped'), autoHide: 2500 });
      }
      return;
    }

    if (fatal) {
      showToast({
        text: t('toastError', { msg: fatal }),
        action: page.active ? t('toastShowOriginal') : '',
        onAction: page.active ? restorePage : null,
        autoHide: 9000
      });
      return;
    }

    if (!page.active) {
      showToast({ text: t('toastAlreadyOrNothing'), autoHide: 4000 });
      return;
    }

    const usedLabel = engineLabel(usedEngine) + (usedFallback ? ' · ' + t('fallbackTag') : '');
    showToast({
      text: t('toastPageDone', { n: page.records.length, engine: usedLabel }),
      action: t('toastShowOriginal'),
      onAction: restorePage,
      autoHide: 10000
    });
  }

  function cancelPageTranslation() {
    if (!page.translating) return;
    page.cancel = true;
    showToast({ text: t('toastStopping'), spinner: true });
  }

  function restorePage(opts) {
    const silent = !!(opts && opts.silent);
    const had = page.records.length > 0 || page.translating || page.active;
    page.runId += 1;
    page.cancel = true;
    page.translating = false;
    for (const rec of page.records) {
      try {
        if (rec.node && rec.node.isConnected) rec.node.nodeValue = rec.original;
      } catch { /* ignore */ }
    }
    page.records = [];
    page.active = false;
    page.done = 0;
    page.total = 0;
    if (had && !silent) {
      showToast({ text: t('toastRestored'), autoHide: 2200 });
    }
  }

  function togglePageTranslation() {
    if (page.translating) {
      cancelPageTranslation();
      return;
    }
    if (page.active) {
      restorePage();
      return;
    }
    startPageTranslation();
  }

  /* ================================================================ */
  /*  События страницы                                                */
  /* ================================================================ */

  document.addEventListener('mousedown', (event) => {
    recoverDetachedHost();
    if (isInOurUi(event)) return;
    hideIcon();
    if (popupOpen) closePopup();
  }, true);

  document.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    recoverDetachedHost();
    if (isInOurUi(event)) return;

    setTimeout(() => {
      recoverDetachedHost();
      if (popupOpen) return;
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) {
        hideIcon();
        return;
      }
      const raw = sel.toString().trim();
      if (!raw || !/\p{L}/u.test(raw)) {
        hideIcon();
        return;
      }
      const range = sel.getRangeAt(0);
      const box = range.getBoundingClientRect();
      if (!box || (box.width === 0 && box.height === 0)) {
        hideIcon();
        return;
      }
      let rects = [];
      try {
        rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 || r.height > 0);
      } catch { /* ignore */ }
      const last = rects.length ? rects[rects.length - 1] : box;
      const anchor = { right: last.right, bottom: last.bottom, top: last.top, left: last.left };
      const anchorNode = range.commonAncestorContainer;
      const anchorEl = anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement;
      lastSelection = {
        text: raw.slice(0, 15000),
        rect: snapshotRect(box),
        anchor,
        anchorEl: anchorEl && anchorEl.isConnected ? anchorEl : null
      };
      showIcon(anchor);
    }, 0);
  }, true);

  // window + capture: наш Esc должен сработать раньше обработчиков модалки сайта.
  window.addEventListener('keydown', (event) => {
    recoverDetachedHost();
    if (event.key === 'Escape') {
      const hadUi = iconVisible || popupOpen;
      hideIcon();
      if (popupOpen) closePopup();
      if (hadUi) {
        // Esc обработан нашим UI — не даём ему заодно закрыть модалку сайта.
        event.preventDefault();
        event.stopPropagation();
      }
    }
  }, true);

  // Реакция на открытие/закрытие модальных окон сайта (см. top layer выше).
  document.addEventListener('toggle', onPageDialogChange, true);
  document.addEventListener('close', onPageDialogChange, true);

  window.addEventListener('scroll', () => {
    if (iconVisible) hideIcon();
  }, true);

  window.addEventListener('resize', () => {
    if (iconVisible) hideIcon();
    if (popupOpen) {
      if (popupMoved) clampCardPosition();
      else positionCard(popupRect);
    }
  });

  /* ================================================================ */
  /*  Сообщения от popup / background / контекстного меню             */
  /* ================================================================ */

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return undefined;

    if (msg.type === 'GET_PAGE_STATE') {
      sendResponse({
        ok: true,
        active: page.active,
        translating: page.translating,
        done: page.done,
        total: page.total
      });
      return undefined;
    }

    if (msg.type === 'TOGGLE_PAGE_TRANSLATION') {
      togglePageTranslation();
      sendResponse({ ok: true });
      return undefined;
    }

    if (msg.type === 'AUTO_TRANSLATE_PAGE') {
      if (!page.active && !page.translating) startPageTranslation();
      sendResponse({ ok: true });
      return undefined;
    }

    if (msg.type === 'RESTORE_PAGE') {
      restorePage({ silent: !!msg.silent });
      sendResponse({ ok: true });
      return undefined;
    }

    if (msg.type === 'TRANSLATE_SELECTION') {
      translateCurrentSelection();
      sendResponse({ ok: true });
      return undefined;
    }

    return undefined;
  });
})();
