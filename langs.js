'use strict';

/* Общие константы и список языков для popup, options, content и background. */
(function (g) {
  g.PLUSPLUS_DEFAULTS = {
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

  g.PLUSPLUS_LANGUAGES = [
    { code: 'ru', name: 'Русский', en: 'Russian' },
    { code: 'en', name: 'English', en: 'English' },
    { code: 'uk', name: 'Українська', en: 'Ukrainian' },
    { code: 'be', name: 'Беларуская', en: 'Belarusian' },
    { code: 'kk', name: 'Қазақша', en: 'Kazakh' },
    { code: 'de', name: 'Deutsch', en: 'German' },
    { code: 'fr', name: 'Français', en: 'French' },
    { code: 'es', name: 'Español', en: 'Spanish' },
    { code: 'it', name: 'Italiano', en: 'Italian' },
    { code: 'pt', name: 'Português', en: 'Portuguese' },
    { code: 'pl', name: 'Polski', en: 'Polish' },
    { code: 'cs', name: 'Čeština', en: 'Czech' },
    { code: 'sk', name: 'Slovenčina', en: 'Slovak' },
    { code: 'nl', name: 'Nederlands', en: 'Dutch' },
    { code: 'sv', name: 'Svenska', en: 'Swedish' },
    { code: 'no', name: 'Norsk', en: 'Norwegian' },
    { code: 'da', name: 'Dansk', en: 'Danish' },
    { code: 'fi', name: 'Suomi', en: 'Finnish' },
    { code: 'ro', name: 'Română', en: 'Romanian' },
    { code: 'bg', name: 'Български', en: 'Bulgarian' },
    { code: 'sr', name: 'Српски', en: 'Serbian' },
    { code: 'hr', name: 'Hrvatski', en: 'Croatian' },
    { code: 'el', name: 'Ελληνικά', en: 'Greek' },
    { code: 'hu', name: 'Magyar', en: 'Hungarian' },
    { code: 'tr', name: 'Türkçe', en: 'Turkish' },
    { code: 'he', name: 'עברית', en: 'Hebrew' },
    { code: 'ar', name: 'العربية', en: 'Arabic' },
    { code: 'hi', name: 'हिन्दी', en: 'Hindi' },
    { code: 'zh', name: '中文', en: 'Chinese' },
    { code: 'ja', name: '日本語', en: 'Japanese' },
    { code: 'ko', name: '한국어', en: 'Korean' },
    { code: 'id', name: 'Bahasa Indonesia', en: 'Indonesian' },
    { code: 'vi', name: 'Tiếng Việt', en: 'Vietnamese' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
