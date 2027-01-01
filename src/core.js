import { privateReference } from "./privacy.js";
import { zipSync, unzipSync, strToU8 as bytes } from "fflate";
import { parse as html } from "parse5";
import { parse } from "acorn";
import { simple } from "acorn-walk";
import { Script } from "node:vm";
import { profile as cfg } from "./profile.js";
import { translator } from "./locale.js";
const decoder = new TextDecoder("utf-8", { fatal: true });
const text = (b) => decoder.decode(b);
const mb = (n) => n / 1e6 + " MB";
const BAD_SEGMENTS = new Set([
  "..",
  ".",
  "__proto__",
  "constructor",
  "prototype",
]);
const BLOCKED_TAGS = new Set([
  "iframe",
  "a",
  "link",
  "base",
  "object",
  "embed",
  "form",
]);
const WINDOW_OBJECTS = new Set(["window", "globalThis", "self", "navigator"]);
const LOCATION_OWNERS = new Set([
  "window",
  "globalThis",
  "self",
  "top",
  "parent",
  "frames",
  "document",
]);
// Any script without these words cannot trigger an AST rule or a canvas flag.
const CHECKED_WORDS =
  /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|WebTransport|RTCPeerConnection|Worker|SharedWorker|open|location|createElement|import|export)\b/;
function valid(p, t) {
  if (
    !p ||
    /[\\:\x00-\x1f]/.test(p) ||
    p.split("/").some((x) => !x || BAD_SEGMENTS.has(x))
  )
    throw Error(t("Invalid file path ", "无效文件路径 ") + p);
}
export function readInput(name, b, lang = "en") {
  const t = translator(lang);
  if (b.length > cfg.maxInput)
    throw Error(
      t(
        `Input exceeds the local ${mb(cfg.maxInput)} limit`,
        `输入超过本地读取上限 ${mb(cfg.maxInput)}`,
      ),
    );
  if (/\.html?$/i.test(name)) return [[name, b]];
  if (!/\.zip$/i.test(name))
    throw Error(t("Choose an HTML or ZIP file", "请选择 HTML 或 ZIP"));
  let total = 0,
    n = 0,
    seen = new Set();
  const data = unzipSync(b, {
    filter(e) {
      if (++n > cfg.maxFiles || (total += e.originalSize) > cfg.maxInput)
        throw Error(
          t("Unpacked input exceeds local limits", "解压后超过本地读取上限"),
        );
      if (e.name.endsWith("/")) return false;
      valid(e.name, t);
      if (seen.has(e.name))
        throw Error(t("Duplicate file ", "重复文件 ") + e.name);
      seen.add(e.name);
      return true;
    },
  });
  return Object.entries(data);
}
export function inspect(entries, lang = "en") {
  const t = translator(lang);
  const files = new Map(),
    notes = [],
    issues = [],
    seen = new Set();
  const flag = (code, file, detail) => issues.push({ code, file, detail });
  if (entries.length > cfg.maxFiles)
    throw Error(
      t("Too many files. Choose the build output", "文件过多，请导入构建产物"),
    );
  for (const [p, b] of entries) {
    valid(p, t);
    if (/(^|\/)(__MACOSX|\.DS_Store)(\/|$)/.test(p)) {
      notes.push(t("Ignored system file ", "忽略系统文件 ") + p);
      continue;
    }
    const key = p.normalize().toLowerCase();
    if (seen.has(key)) throw Error(t("File name conflict ", "文件名冲突 ") + p);
    seen.add(key);
    files.set(p, b);
  }
  if (!files.size) throw Error(t("No usable files", "没有可用文件"));
  while (
    [...files.keys()].every(
      (p) =>
        p.includes("/") &&
        p.split("/")[0] === files.keys().next().value.split("/")[0],
    )
  ) {
    const prefix = files.keys().next().value.split("/")[0] + "/";
    notes.push(t("Removed outer directory ", "移除外层目录 ") + prefix);
    for (const [p, b] of [...files]) {
      files.delete(p);
      files.set(p.slice(prefix.length), b);
    }
  }
  if (!files.has(cfg.entry)) {
    const candidates = [...files.keys()].filter((p) =>
      /^[^/]+\.html?$/i.test(p),
    );
    if (candidates.length === 1) {
      const p = candidates[0];
      files.set(cfg.entry, files.get(p));
      files.delete(p);
      notes.push(p + " → index.html");
    } else
      flag(
        "entry",
        "ZIP",
        t(
          "Provide a single index.html at the root",
          "请提供唯一根入口 index.html",
        ),
      );
  }
  for (const p of files.keys())
    for (let i = p.indexOf("/"); i !== -1; i = p.indexOf("/", i + 1))
      if (files.has(p.slice(0, i)))
        flag(
          "path",
          p,
          t("Path conflicts with a file name ", "路径与文件名冲突 ") + p,
        );
  let canvas = false,
    limits = cfg;
  for (const [file, b] of files) {
    const bad = (code, msg) => flag(code, file, msg);
    // Deduplicate by API symbol, independently of the language of the diagnostics.
    const calls = new Set();
    if (
      /(^|\/)\.|(^|\/)(node_modules|package-lock.json|package.json)(\/|$)|\.(pem|key|map)$/i.test(
        file,
      )
    )
      bad(
        "private",
        t(
          "Remove hidden files, keys and project dependencies. Include only runtime assets",
          "请移除隐藏文件、密钥或工程依赖，仅包含运行资源",
        ),
      );
    if (
      /\.(?:html?|m?js|css|json|svg)$/i.test(file) &&
      privateReference(text(b))
    )
      bad(
        "private",
        t(
          "Remove private machine or project references",
          "请移除本机路径和私有项目引用",
        ),
      );
    function ref(value) {
      const raw = value.trim();
      if (!raw || /^(#|data:)/i.test(raw)) return;
      if (/^(?:[\w+.-]+:|\/|\\)/i.test(raw))
        return bad(
          "url",
          t(
            "Use a relative path within the package for ",
            "使用包内相对地址 ",
          ) + raw.slice(0, 100),
        );
      try {
        const p = decodeURIComponent(
          new URL(raw, "https://local.invalid/" + file).pathname.slice(1),
        );
        if (!files.has(p)) bad("missing", t("Missing file ", "缺少文件 ") + p);
      } catch {
        bad("url", t("Cannot resolve URL ", "地址无法解析 ") + raw);
      }
    }
    function css(s) {
      // Browsers auto-close an unterminated url( or quote at the end of the
      // style, so these patterns must not require a closing ")" or quote.
      for (const m of s.matchAll(/url\(\s*["']?([^)'"]+)/gi)) ref(m[1]);
      for (const m of s.matchAll(/@import\s+["']([^'"]+)/gi)) ref(m[1]);
    }
    function js(src) {
      try {
        // Clean scripts only need a syntax check; V8 parses far faster than acorn.
        // A backslash can hide an escaped name such as "\x66etch", so those use acorn.
        if (
          !CHECKED_WORDS.test(src) &&
          !src.includes("\\") &&
          !src.startsWith("#!")
        ) {
          try {
            new Script(src);
            return;
          } catch {}
        }
        let ast;
        try {
          ast = parse(src, {
            ecmaVersion: "latest",
            sourceType: "module",
          });
        } catch (moduleError) {
          // Classic scripts are valid input too; only flag syntax that fails both modes.
          try {
            ast = parse(src, {
              ecmaVersion: "latest",
              sourceType: "script",
            });
          } catch {
            throw moduleError;
          }
        }
        let lineStarts;
        const lineAt = (offset) => {
          if (!lineStarts) {
            lineStarts = [0];
            for (let i = 0; i < src.length; i++) {
              const c = src.charCodeAt(i);
              if (c === 10 || c === 8232 || c === 8233) lineStarts.push(i + 1);
              else if (c === 13) {
                if (src.charCodeAt(i + 1) === 10) i++;
                lineStarts.push(i + 1);
              }
            }
          }
          let lo = 0,
            hi = lineStarts.length - 1;
          while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (lineStarts[mid] <= offset) lo = mid;
            else hi = mid - 1;
          }
          return lo + 1;
        };
        const isLocation = (node) => {
          if (!node) return false;
          if (node.type === "Identifier") return node.name === "location";
          if (node.type !== "MemberExpression") return false;
          const prop = node.property?.name ?? node.property?.value;
          if (prop !== "location") return isLocation(node.object);
          return (
            (node.object?.type === "Identifier" &&
              LOCATION_OWNERS.has(node.object.name)) ||
            node.object?.type === "ThisExpression" ||
            isLocation(node.object)
          );
        };
        const check = (n) => {
          const cal = n.callee,
            name = cal?.name ?? cal?.property?.name ?? cal?.property?.value;
          if (cfg.network.includes(name)) {
            calls.add(name);
            bad(
              "network",
              t(
                `Line ${lineAt(n.start)} uses ${name}. Bundle the data locally`,
                `第 ${lineAt(n.start)} 行使用 ${name}，请将数据预置到本地`,
              ),
            );
          }
          if (
            name === "open" ||
            ((name === "assign" || name === "replace") &&
              isLocation(cal.object))
          )
            bad(
              "navigation",
              // Names the call as written. A game's own open() also stops here.
              t(
                `Remove external navigation via ${src.slice(cal.start, cal.end).slice(0, 60)}. Rename it if it is the game's own method`,
                `请移除外部跳转 ${src.slice(cal.start, cal.end).slice(0, 60)}。若是作品自己的方法，请改名`,
              ),
            );
          if (name === "createElement" && n.arguments[0]?.value === "canvas")
            canvas = true;
        };
        simple(ast, {
          ExportNamedDeclaration: (n) => {
            if (n.source) ref(n.source.value);
          },
          ExportAllDeclaration: (n) => ref(n.source.value),
          MemberExpression: (n) => {
            const k = n.property?.name ?? n.property?.value;
            if (
              WINDOW_OBJECTS.has(n.object?.name) &&
              cfg.network.includes(k) &&
              !calls.has(k)
            )
              bad(
                "network",
                t("Remove the network API reference ", "禁止引用网络 API ") + k,
              );
          },
          CallExpression: check,
          NewExpression: check,
          ImportDeclaration: (n) => ref(n.source.value),
          ImportExpression: (n) =>
            n.source.type === "Literal"
              ? ref(n.source.value)
              : bad(
                  "dynamic",
                  t(
                    "Dynamic imports need manual adaptation",
                    "动态模块需人工适配",
                  ),
                ),
          AssignmentExpression: (n) => {
            if (isLocation(n.left))
              bad(
                "navigation",
                t("Remove location redirects", "请移除 location 跳转"),
              );
          },
        });
      } catch (e) {
        bad(
          "syntax",
          t("Script parsing failed: ", "脚本解析失败 ") + e.message,
        );
      }
    }
    function walk(n) {
      const tag = n.tagName;
      if (!tag) {
        for (const child of n.childNodes || []) walk(child);
        return;
      }
      const a = {};
      for (const x of n.attrs || []) a[x.name] = x.value;
      if (tag === "canvas") canvas = true;
      if (
        file === cfg.entry &&
        tag === "meta" &&
        a.name === "playx:kind" &&
        a.content === "scene"
      )
        limits = cfg.scene;
      if (
        BLOCKED_TAGS.has(tag) ||
        a["http-equiv"]?.toLowerCase() === "refresh"
      )
        bad("tag", t("Remove or replace <", "移除或改写 <") + tag + ">");
      if (a.srcset || a.ping || a.action || a.formaction)
        bad(
          "url",
          t("Remove potential external links from ", "请移除候选外链 ") + tag,
        );
      for (const k of ["src", "poster", "href", "xlink:href"])
        if (a[k]) ref(a[k]);
      if (a.style) css(a.style);
      for (const key in a)
        if (key.startsWith("on"))
          bad(
            "inline",
            t(
              `Replace ${key} with addEventListener`,
              `请将 ${key} 改成 addEventListener`,
            ),
          );
      if (
        tag === "script" &&
        !a.src &&
        (!a.type ||
          /module|javascript|ecmascript|jscript|livescript/i.test(a.type))
      )
        js(n.childNodes[0]?.value || "");
      if (tag === "style") css(n.childNodes[0]?.value || "");
      for (const child of n.childNodes || []) walk(child);
    }
    if (/\.html?$/i.test(file)) walk(html(text(b)));
    if (/\.m?js$/i.test(file)) js(text(b));
    if (/\.css$/i.test(file)) css(text(b));
  }
  return finalize(files, notes, issues, canvas, limits, lang, t);
}
export function finalize(files, notes, issues, canvas, limits, lang, t) {
  const flag = (code, file, detail) => issues.push({ code, file, detail });
  let size = 0;
  for (const b of files.values()) size += b.length;
  if (!canvas)
    flag(
      "canvas",
      cfg.entry,
      t(
        "No canvas detected. Check how the game renders",
        "未检测到 Canvas，请检查渲染方式",
      ),
    );
  const limit = mb(limits.maxBytes);
  if (size > limits.maxBytes)
    flag(
      "size",
      "ZIP",
      t(
        `Unpacked size exceeds ${limit}. Reduce asset size`,
        `解压后超过 ${limit}，请精简素材`,
      ) +
        (limits === cfg
          ? t(
              `. A walkable 3D scene can declare ${cfg.scene.mark} for ${mb(cfg.scene.maxBytes)}`,
              `。可走动的三维场景可声明 ${cfg.scene.mark}，上限为 ${mb(cfg.scene.maxBytes)}`,
            )
          : ""),
    );
  else if (size > cfg.maxBytes)
    notes.push(
      t(
        `Scene over ${mb(cfg.maxBytes)}. Time its first load on a real phone`,
        `场景超过 ${mb(cfg.maxBytes)}，请在真机上测首次加载时间`,
      ),
    );
  const archive = issues.length
    ? null
    : zipSync(Object.fromEntries(files), {
        level: 6,
        mtime: new Date(2020, 0, 1),
      });
  if (archive?.length > limits.maxBytes)
    flag("size", "ZIP", t(`ZIP exceeds ${limit}`, `压缩后超过 ${limit}`));
  return {
    files,
    archive: issues.length ? null : archive,
    report: {
      profile: limits.id,
      status: issues.length ? "blocked" : "checked",
      size,
      packed: archive?.length,
      count: files.size,
      notes,
      issues,
      assets: [...files]
        .map(([path, b]) => ({ path, bytes: b.length }))
        .sort((a, b) => b.bytes - a.bytes),
    },
  };
}
export { bytes, text };
