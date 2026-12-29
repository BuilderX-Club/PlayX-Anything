// Locale affects PlayX messages only. Never infer a project's language from the CLI.
export function parseLocale(argv, env = process.env) {
  const args = [];
  let requested;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      args.push(...argv.slice(i + 1));
      break;
    }
    if (arg !== "--lang" && !arg.startsWith("--lang=")) {
      args.push(arg);
      continue;
    }
    if (requested !== undefined)
      throw Error("Use --lang only once. 请只指定一次 --lang。");
    requested = arg === "--lang" ? argv[++i] : arg.slice(7);
    if (!requested)
      throw Error("Use --lang en or --lang zh. 请选择 en 或 zh。");
  }
  const locale = requested ?? (env.PLAYX_LANG || "en");
  const match = /^(en|zh)(?:[-_][a-z0-9]{2,8})*$/i.exec(locale);
  if (!match)
    throw Error("Supported languages: en, zh. 支持英文 en 和中文 zh。");
  return { lang: match[1].toLowerCase(), args };
}

export function translator(lang) {
  return (en, zh) => (lang === "zh" ? zh : en);
}
