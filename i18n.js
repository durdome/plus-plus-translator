'use strict';

/* Словарь интерфейса RU/EN + FAQ + мелкие помощники темы. */
(function (g) {
  g.PLUSPLUS_I18N = {
    ru: {
      brandName: 'Plus + Plus',
      brandTag: 'переводчик',
      engineGoogle: 'Google',
      engineYandex: 'Яндекс',
      themeLight: 'Светлая тема',
      themeDark: 'Тёмная тема',

      popupEngine: 'Движок',
      popupTarget: 'Переводить на',
      popupPages: 'Страницы',
      popupScopeCurrent: 'Текущая',
      popupScopeAll: 'Все вкладки',
      btnTranslatePage: 'Перевести страницу',
      btnTranslateAll: 'Перевести все страницы',
      btnRestoreAll: 'Показать оригинал везде',
      btnStopProgress: 'Остановить перевод · {done}/{total}',
      btnStop: 'Остановить перевод',
      btnShowOriginal: 'Показать оригинал',
      pageUnavailable: 'Недоступно на этой странице',
      pageUnavailableHint: 'Системные страницы браузера (настройки, магазин расширений и т.п.) переводить нельзя.',
      settingsTitle: 'Настройки',
      howToUse: 'Как пользоваться',

      optDocTitle: 'Plus + Plus — настройки',
      optSubtitle: 'Настройки переводчика',
      optSectionTranslation: 'Перевод',
      optEngine: 'Движок перевода',
      optEngineNote: 'используется для выделенного текста и страниц',
      optEngineGoogleDesc: 'Основной движок. Понимает все языки из списка, сохраняет ссылки и оформление.',
      optEngineYandexDesc: 'Запасной движок. Если он недоступен или ограничил частые запросы, поможет автопереключение.',
      optTarget: 'Переводить на язык',
      optTargetDesc: 'Язык оригинала определяется автоматически.',
      optScope: 'Переводить страницы',
      optScopeDesc: '«Текущая страница» — только открытая вкладка. «Все вкладки» — все открытые страницы и новые вкладки, когда вы их открываете.',
      optScopeCurrent: 'Текущая страница',
      optScopeAll: 'Все вкладки',
      optFallback: 'Автопереключение движка',
      optFallbackDesc: 'Если выбранный сервис недоступен или упёрся в лимит — перевод продолжится через второй.',
      optFilter: 'Фильтр названий и сленга',
      optFilterDesc: 'Не переводить бренды, имена, аббревиатуры, ссылки, хэштеги и интернет-сленг.',
      optSectionInterface: 'Интерфейс',
      optUiLang: 'Язык интерфейса',
      optUiLangDesc: 'На каком языке показывать кнопки, подсказки и карточку перевода.',
      optUiLangRu: 'Русский',
      optUiLangEn: 'English',
      optTheme: 'Тема оформления',
      optThemeDesc: 'Светлая или тёмная тема для окна расширения и карточки перевода.',
      optGlossary: 'Глоссарий',
      optGlossaryDesc: 'Слова и фразы, которые всегда остаются в оригинале. Регистр не важен; пишите по одному на строке или через запятую.',
      optGlossaryCount: 'Слов в глоссарии: {n}',
      toastSaved: 'Сохранено',
      toastGlossarySaved: 'Глоссарий сохранён',

      iconTitle: 'Перевести выделенное',
      cardTitle: 'Перевод',
      close: 'Закрыть',
      loading: 'Переводим…',
      btnOriginal: 'Оригинал',
      btnHideOriginal: 'Скрыть оригинал',
      btnRetry: 'Повторить',
      btnCopy: 'Копировать',
      btnCopied: 'Скопировано',
      btnCopyFailed: 'Не вышло',
      noteAlready: 'Текст уже на этом языке',
      fallbackTag: 'резерв',
      errorPrefix: 'Не удалось перевести: {msg}',
      errorReload: 'расширение перезагрузилось — обнови страницу',
      errorUnknown: 'неизвестная ошибка',
      toastNothingToTranslate: 'На странице нечего переводить',
      toastTranslating: 'Переводим страницу… {done}/{total}',
      toastStopAction: 'Остановить',
      toastStopping: 'Останавливаем…',
      toastStopped: 'Перевод остановлен',
      toastStoppedPartial: 'Перевод остановлен · {n} фрагм.',
      toastShowOriginal: 'Показать оригинал',
      toastError: 'Ошибка перевода: {msg}',
      toastAlreadyOrNothing: 'Текст уже на нужном языке или переводить нечего',
      toastPageDone: 'Страница переведена: {n} фрагм. · {engine}',
      toastRestored: 'Оригинал восстановлен',
      toastDismiss: 'Скрыть уведомление',
      resizeTitle: 'Изменить размер',

      bgMenuSelection: 'Plus + Plus: перевести выделенное',
      bgMenuPage: 'Plus + Plus: перевести страницу / показать оригинал',
      bgTimeout: 'превышено время ожидания',
      bgNoConnection: 'нет соединения с сервисом',
      bgNonJson: 'сервис вернул не JSON (HTTP {status})',
      bgGoogleUnexpected: 'Google вернул неожиданный ответ',
      bgGoogleIncomplete: 'Google вернул неполный ответ',
      bgEmptyResponse: 'пустой ответ',
      bgCode: 'код {code}',
      bgEngineError: '{engine}: {error}',
      bgBothErrors: '{a}; {b}'
    },

    en: {
      brandName: 'Plus + Plus',
      brandTag: 'translator',
      engineGoogle: 'Google',
      engineYandex: 'Yandex',
      themeLight: 'Light theme',
      themeDark: 'Dark theme',

      popupEngine: 'Engine',
      popupTarget: 'Translate into',
      popupPages: 'Pages',
      popupScopeCurrent: 'This page',
      popupScopeAll: 'All tabs',
      btnTranslatePage: 'Translate page',
      btnTranslateAll: 'Translate all pages',
      btnRestoreAll: 'Restore all pages',
      btnStopProgress: 'Stop translating · {done}/{total}',
      btnStop: 'Stop translating',
      btnShowOriginal: 'Show original',
      pageUnavailable: 'Not available on this page',
      pageUnavailableHint: 'Browser system pages (settings, extension store, etc.) cannot be translated.',
      settingsTitle: 'Settings',
      howToUse: 'How it works',

      optDocTitle: 'Plus + Plus — settings',
      optSubtitle: 'Translator settings',
      optSectionTranslation: 'Translation',
      optEngine: 'Translation engine',
      optEngineNote: 'used for selected text and whole pages',
      optEngineGoogleDesc: 'Default engine. Handles every listed language and keeps links and formatting intact.',
      optEngineYandexDesc: 'Backup engine. If it is unavailable or rate-limits frequent requests, turn on automatic fallback.',
      optTarget: 'Translate into',
      optTargetDesc: 'The source language is detected automatically.',
      optScope: 'Page translation mode',
      optScopeDesc: '“This page” translates only the open tab. “All tabs” translates every open page and new tabs as you open them.',
      optScopeCurrent: 'This page only',
      optScopeAll: 'All tabs',
      optFallback: 'Automatic engine fallback',
      optFallbackDesc: 'If the selected service is down or rate-limited, the other one takes over.',
      optFilter: 'Name & slang filter',
      optFilterDesc: 'Keep brands, names, abbreviations, links, hashtags and internet slang as they are.',
      optSectionInterface: 'Interface',
      optUiLang: 'Interface language',
      optUiLangDesc: 'Language of the buttons, tips and translation card.',
      optUiLangRu: 'Russian',
      optUiLangEn: 'English',
      optTheme: 'Appearance',
      optThemeDesc: 'Light or dark look for the extension window and translation card.',
      optGlossary: 'Glossary',
      optGlossaryDesc: 'Words and phrases that always stay untranslated. Case doesn’t matter; put one per line or separate them with commas.',
      optGlossaryCount: 'Glossary entries: {n}',
      toastSaved: 'Saved',
      toastGlossarySaved: 'Glossary saved',

      iconTitle: 'Translate selection',
      cardTitle: 'Translation',
      close: 'Close',
      loading: 'Translating…',
      btnOriginal: 'Original',
      btnHideOriginal: 'Hide original',
      btnRetry: 'Retry',
      btnCopy: 'Copy',
      btnCopied: 'Copied',
      btnCopyFailed: 'Copy failed',
      noteAlready: 'This text is already in the target language',
      fallbackTag: 'backup',
      errorPrefix: 'Translation failed: {msg}',
      errorReload: 'the extension was reloaded — please refresh the page',
      errorUnknown: 'unknown error',
      toastNothingToTranslate: 'Nothing to translate on this page',
      toastTranslating: 'Translating page… {done}/{total}',
      toastStopAction: 'Stop',
      toastStopping: 'Stopping…',
      toastStopped: 'Translation stopped',
      toastStoppedPartial: 'Translation stopped · {n} fragments',
      toastShowOriginal: 'Show original',
      toastError: 'Translation error: {msg}',
      toastAlreadyOrNothing: 'The page is already in the target language or has nothing to translate',
      toastPageDone: 'Page translated: {n} fragments · {engine}',
      toastRestored: 'Original restored',
      toastDismiss: 'Dismiss notification',
      resizeTitle: 'Resize',

      bgMenuSelection: 'Plus + Plus: translate selection',
      bgMenuPage: 'Plus + Plus: translate page / show original',
      bgTimeout: 'request timed out',
      bgNoConnection: 'no connection to the service',
      bgNonJson: 'service returned non-JSON (HTTP {status})',
      bgGoogleUnexpected: 'Google returned an unexpected response',
      bgGoogleIncomplete: 'Google returned an incomplete response',
      bgEmptyResponse: 'empty response',
      bgCode: 'code {code}',
      bgEngineError: '{engine}: {error}',
      bgBothErrors: '{a}; {b}'
    }
  };

  g.PLUSPLUS_FAQ = {
    ru: [
      'Выделите слово или предложение на странице — рядом с концом выделения появится кнопка перевода.',
      'Нажмите на неё — перевод откроется в карточке на этой же странице.',
      'Карточку можно перетащить за заголовок и изменить её размер за правый нижний угол. Размер запоминается, а место каждый раз выбирается рядом с выделением.',
      'Кнопка «Перевести страницу» переводит весь текст на месте. Кнопка «Показать оригинал» возвращает исходный текст.',
      'Бренды, ссылки, почта, хэштеги и сленг не переводятся. Свои слова можно добавить в глоссарий в настройках.',
      'Текст отправляется напрямую в Google или Яндекс. Расширение не собирает данные и хранит только ваши настройки.'
    ],
    en: [
      'Select a word or sentence on a page — a translate button appears just below and to the right of the selection end.',
      'Click it — the translation opens in a card right on the same page.',
      'Drag the card by its title to move it, or resize it from the bottom-right corner. The size is remembered; the position resets to the selection each time.',
      '“Translate page” replaces the page text in place. “Show original” brings the original text back.',
      'Brands, links, emails, hashtags and slang stay as they are. Add your own words to the glossary in settings.',
      'Text is sent directly to Google or Yandex. The extension collects no data and stores only your settings.'
    ]
  };

  g.plusPlusT = function (lang, key, vars) {
    const dict = g.PLUSPLUS_I18N && (g.PLUSPLUS_I18N[lang] || g.PLUSPLUS_I18N.ru);
    let s = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key;
    if (vars) {
      for (const k of Object.keys(vars)) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      }
    }
    return s;
  };

  g.plusPlusResolveTheme = function (theme) {
    if (theme === 'light' || theme === 'dark') return theme;
    try {
      if (g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch { /* ignore */ }
    return 'light';
  };

  g.plusPlusApplyTheme = function (theme) {
    const effective = g.plusPlusResolveTheme(theme);
    try {
      if (g.document && g.document.documentElement) {
        g.document.documentElement.setAttribute('data-theme', effective);
      }
    } catch { /* ignore */ }
    return effective;
  };
})(typeof window !== 'undefined' ? window : globalThis);
