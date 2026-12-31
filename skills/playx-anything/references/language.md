# Localize a game and its release

The CLI interface, authored story and player locale are separate choices. Preserve identifiers and approved text. Do not translate file paths, replay keys, numeric rules, capture names or internal status tokens. Choose the story language with the creator. Only offer a language that has complete player copy.

For Phaser with the full PlayX tools, import `createLanguage` from `playx/language`. Keep a flat dictionary. The same keys and interpolation names must exist in zh and en. Put all dynamic feedback and accessibility labels in the dictionary too.

```ts
const ui = createLanguage("my-game", {
  zh: {title: "星光", remaining: "还剩 {n} 颗星"},
  en: {title: "Starlight", remaining: "{n} stars left"},
})
const unbind = ui.bind(document.getElementById("lang")!, () => {
  document.title = ui.t("title")
  document.getElementById("count")!.textContent = ui.t("remaining", {n: 5})
})
```

Redraw the current game state when language changes. Do not recreate the game, drop progress, change sound preferences or re-seed randomness. Dispose a scene's binding on shutdown. The explicit URL query `?lang=en` or fragment `#en` beats any stored or browser preference on load. A game with a different ID has a different saved preference.

For a bilingual release, supply the main promo.lang, title, hook and controls, plus the other complete copy in promo.translations.en or promo.translations.zh. Keep a single capture plan with language-neutral assertions. Run release twice in fresh directories. Prefix the English pass with `PLAYX_PLAYER_LANG=en` and the Chinese pass with `PLAYX_PLAYER_LANG=zh`. Follow the host's own browser-launch rules. CLI --lang only changes tool messages. Check the rendered mobile and desktop layouts, title, instructions and actual captures in each language. Make sure the game ZIP digests match. Sharing a language-specific link or publishing still requires explicit authorization.
