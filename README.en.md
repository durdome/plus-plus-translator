<p align="center">
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-1971c2?style=for-the-badge" alt="English"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Русский-6c757d?style=for-the-badge" alt="Русский"></a>
</p>

<p align="center">
  <img src="icons/icon128.png" width="128" height="128" alt="Plus + Plus logo">
</p>

<h1 align="center">Plus + Plus</h1>

<p align="center">
  <b>A translator that lives right in your browser.</b><br>
  Select text — press the button — read the translation. No redirects to third-party sites, no extra tabs.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Manifest-V3-3b5bdb?style=flat-square" alt="Manifest V3">
  <img src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Opera-supported-2f9e44?style=flat-square" alt="Chrome, Edge, Opera">
  <img src="https://img.shields.io/badge/Google%20%2B%20Yandex-translation-f08c00?style=flat-square" alt="Google and Yandex">
  <img src="https://img.shields.io/badge/UI-RU%20%2F%20EN-1971c2?style=flat-square" alt="Russian and English">
</p>

---

## ✨ What it can do

- **Translate selected text** — select a word, phrase, or paragraph and a small blue button appears next to it. Click it and the translation opens in a neat card right on the same page. It works inside website modals too (dialogs, pop-ups): the button and card are drawn above them, while selection and clicks inside the modal itself keep working.
- **A card that fits you** — drag it by the header and resize it from the bottom-right corner. The size is remembered, and its position is picked next to your selection each time.
- **Translate the whole page** — the text is replaced right in place, and the "Show original" button brings everything back. Mixed text (Russian + English, etc.) works too: only the parts not in the target language are translated.
- **"All tabs" mode** — translates every open page and automatically picks up new ones while the mode is on.
- **Smart filter** — brands, names, abbreviations, links, emails, hashtags, @mentions, and internet slang stay untouched. You can add your own words to the glossary.
- **Two engines to choose from** — Google or Yandex. If one becomes unavailable, the translator switches to the other automatically.
- **Themes and languages** — light or dark theme (follows your system by default) and a Russian or English interface.
- **Right-click menu** — "Plus + Plus: translate selection" and "Plus + Plus: translate page / show original".

## 🚀 Installation

The extension is installed as an unpacked one — it takes a couple of minutes:

1. Open the extensions page: `opera://extensions`, `edge://extensions`, or `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the extension folder.
5. Done! The **Plus + Plus** icon will appear on the extensions bar — you can pin it.

> If you change the code, just click "Reload" on the extension card.

## 📖 How to use

### Translate selected text

1. Select a word, phrase, or paragraph on a page.
2. A blue translate button appears at the end of the selection (slightly to the right and below).
3. Click it — a card with the translation opens:
   - **Original** — show the source text;
   - **Copy** — copy the translation;
   - `EN → RU` chip — the detected language and the translation language;
   - at the bottom — which engine did the job (plus a "fallback" note if auto-switching kicked in).

### Translate the whole page

- Click the **Plus + Plus** icon on the toolbar → **Translate page**.
- A progress `X/Y` with a "Stop" button appears in the bottom-right corner.
- When it's done, you'll see a "Page translated: N fragments · engine" notification and a **Show original** button.
- In the popup, the same button switches to **Show original** / **Stop translation**.
- You can also right-click on the page → **"Plus + Plus: translate page / show original"**.

### "All tabs" mode

- In the popup, under **Pages**, choose **All tabs** and click **Translate all pages**.
- Every open http/https tab gets translated, and new or reloaded tabs are translated automatically while the mode is on.
- The **Show original everywhere** button (or clicking again) stops the mode and restores the original on every tab.
- The mode resets when the browser restarts or when the scope is switched back to "Current".

### Settings

The gear icon in the popup (opens in a small separate window without an address bar) or the extension's "Options":

- translation engine (Google / Yandex);
- target language (Russian by default);
- page scope ("Current page" / "All tabs");
- automatic engine fallback on errors or rate limits;
- names and slang filter (on/off);
- interface language (Russian / English);
- theme (light / dark);
- glossary: words and phrases that always stay in the original (one per line or comma-separated, case-insensitive). Saved automatically.

### The short version

1. Select text on a page — a translate button appears next to it.
2. Click it — the translation opens in a card right on the same page.
3. Drag the card by its header and resize it from the corner. The size is remembered.
4. "Translate page" translates all the text in place; "Show original" brings it back.
5. Company names, links, emails, hashtags, and slang stay as they are; add your own words to the glossary.
6. Text is sent directly to Google or Yandex; the extension collects no data and stores only your settings.

## 🔒 Privacy

The extension does not collect or send your data anywhere. Only settings are kept in `chrome.storage.local`: engine, target language, filter, glossary, interface language, theme, page scope, and the saved card size. No paid API keys or AI tokens are used.

## 🧠 Under the hood

- **Google**: `POST https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=<target>` (`application/x-www-form-urlencoded`, repeated `q=...`) — the same endpoint Chrome uses to translate pages. Batches of up to 24 texts / ~7000 characters.
- **Yandex**: `POST https://browser.translate.yandex.net/api/v1/tr.json/translate?srv=browser_video_translation&lang=<target|src-target>` (text in the form body). Parallelism of 2, one retry on rate limit / HTML response.
- Requests go through the background service worker (to bypass CORS), with an in-memory cache of up to 4000 entries, a 16 s timeout, and long texts split into ~3200-character chunks along sentences/spaces (without breaking placeholders).
- **Word protection**: before sending, brands/slang/links, etc. are replaced with `⟦0⟧`, `⟦1⟧`… placeholders. After translation, the placeholders are restored, and edge spaces are preserved.
- **Mixed text**: if a fragment contains both Cyrillic and Latin, the text is split by alphabet; only the part not in the target language is translated (the target part stays as is). That way pages mixing languages are translated completely.
- **Tab availability**: if the content script wasn't injected (a tab opened before the extension was installed/updated), it is injected on demand via `chrome.scripting.executeScript`, and then the request is retried.
- Purely Russian text is skipped immediately when the target is Russian, with no request. When translating a page, `script/style/code/pre`, input fields, `contenteditable`, `translate="no"` elements, hidden blocks, links/emails/hashtags, and filtered words are left untouched.

## 📁 Files

```
plus-plus-translator/
├── manifest.json      MV3 manifest (Plus + Plus)
├── background.js      service worker: Google/Yandex, cache, chunks, fallback, context menu, "All tabs" mode
├── content.js         button at the end of a selection, translation card (Shadow DOM), page and mixed-text translation, toast
├── langs.js           language list and default values
├── i18n.js            RU/EN UI dictionary, FAQ, theme helpers
├── popup.html/css/js  extension popup
├── options.html/css/js settings page
├── icons/             dark icons 16/32/48/128 PNG
├── scripts/make-icons.ps1  icon generator (PowerShell + System.Drawing)
├── README.md          Русский (primary)
└── README.en.md       English
```

## ⚠️ Limitations

- Built-in browser pages (`opera://`, `chrome://`, `edge://`, the extensions page, the PDF viewer) are not available to content scripts — the popup will show "Not available on this page".
- Google/Yandex endpoints are public, keyless, and come with no SLA guarantees: heavy requests may hit rate limits. The cache, Yandex throttling/retry, and automatic engine switching are there to help.
- Virtualized lists with infinite scrolling: already loaded text gets translated; trigger translation again for new portions after scrolling.
- No keyboard shortcuts and no PDF translation.

---

<p align="center"><sub>Made with love for clean reading without extra tabs 💙</sub></p>
