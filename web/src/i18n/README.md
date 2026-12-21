# UI localization

[Deutsch](README.de.md)

English source text is the translation key. `t(key, vars)` is shared by React
components, module constants, toasts and non-React helpers; missing keys fall back
to English. Keep keys, `{name}` placeholders, HTML formatting tags, Go template
actions and literal command/API examples intact when adding translations.

The registered locales are English (`en`), Turkish (`tr`), French (`fr`), Brazilian
Portuguese (`pt-BR`), Russian (`ru`), Simplified Chinese (`zh-CN`), Traditional
Chinese (Taiwan, `zh-TW`) and Vietnamese (`vi`). Setup, sign-in and Preferences
share a language selector backed by `LOCALES`. The Russian edition defaults to
Russian on the first visit and during static export. An explicit choice in
`artex.locale` always wins. To opt into browser detection at build time, set
`NEXT_PUBLIC_ARTEX_LOCALE=auto`. In auto mode the UI matches the exact language
tag first, then the base language. Chinese tags with the Traditional script or
the Taiwan, Hong Kong or Macao locale use `zh-TW`; the other Chinese tags use
`zh-CN`. Static export and unsupported languages use English in that mode.
Switching language saves the preference and reloads the page.

Russian integer counters use `ru-plurals.ts`. Keep the source placeholders
in each form. Sizes, timestamps, durations and token counts use local units
and formatting. See [the standalone preview](../../preview-ru/README.md).

To add a locale, add `locales/<code>.json` and register it in `Locale`, `LOCALES`,
`DICTIONARIES` and `INTL_LOCALES` in `index.ts`. Date/number formatting uses
`intlLocale`, and the HTML `lang` attribute follows the selected locale.

Run `npm run test:i18n` and `npm run build:static` from `web/`. The dictionary
checker covers every locale, checks literal call sites, requires matching keys
including dynamic entries, and validates placeholders. Runtime tests exercise
language detection, persistence, English fallback and prototype-safe lookups.

The initial Simplified Chinese dictionary reuses Chinese wording from this
repository's parent of commit `e233c02` (the English translation migration), with
additional translations for current functionality and normalized UI terminology.
This only localizes interface text; backend data, user content, model responses,
protocol identifiers and tool output are not rewritten.

The Vietnamese dictionary was translated from the English source keys by a
native Vietnamese speaker, with terminology normalized to the terms Vietnamese
security practitioners use. It has the same interface-only scope.
