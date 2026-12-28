import { zipSync, unzipSync, strToU8 as bytes } from "fflate";
import { parse as html } from "parse5";
import { parse } from "acorn";
import { simple } from "acorn-walk";
import { profile as cfg } from "./profile.js";
const text = (b) => new TextDecoder("utf-8", { fatal: true }).decode(b);
function valid(p) {
  if (
    !p ||
    /[\\:\x00-\x1f]/.test(p) ||
    p
      .split("/")
      .some(
        (x) =>
          !x ||
          ["..", ".", "__proto__", "constructor", "prototype"].includes(x),
      )
  )
    throw Error("无效文件路径 " + p);
}
export function readInput(name, b) {
  if (b.length > cfg.maxInput) throw Error("输入超过本地读取上限 16 MB");
  if (/\.html?$/i.test(name)) return [[name, b]];
  if (!/\.zip$/i.test(name)) throw Error("请选择 HTML 或 ZIP");
  let total = 0,
    n = 0,
    seen = new Set();
  const data = unzipSync(b, {
    filter(e) {
      if (++n > cfg.maxFiles || (total += e.originalSize) > cfg.maxInput)
        throw Error("解压后超过本地读取上限");
      if (e.name.endsWith("/")) return false;
      valid(e.name);
      if (seen.has(e.name)) throw Error("重复文件 " + e.name);
      seen.add(e.name);
      return true;
    },
  });
  return Object.entries(data);
}
export function inspect(entries) {
  const files = new Map(),
    notes = [],
    issues = [],
    seen = new Set();
  const flag = (code, file, detail) => issues.push({ code, file, detail });
  if (entries.length > cfg.maxFiles) throw Error("文件过多，请导入构建产物");
  for (const [p, b] of entries) {
    valid(p);
    if (/(^|\/)(__MACOSX|\.DS_Store)(\/|$)/.test(p)) {
      notes.push("忽略系统文件 " + p);
      continue;
    }
    const key = p.normalize().toLowerCase();
    if (seen.has(key)) throw Error("文件名冲突 " + p);
    seen.add(key);
    files.set(p, b);
  }
  if (!files.size) throw Error("没有可用文件");
  while (
    [...files.keys()].every(
      (p) =>
        p.includes("/") &&
        p.split("/")[0] === files.keys().next().value.split("/")[0],
    )
  ) {
    const prefix = files.keys().next().value.split("/")[0] + "/";
    notes.push("移除外层目录 " + prefix);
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
    } else flag("entry", "ZIP", "请提供唯一根入口 index.html");
  }
  let canvas = false,
    size = 0;
  for (const [file, b] of files) {
    size += b.length;
    const bad = (code, msg) => flag(code, file, msg);
    if (
      /(^|\/)\.|(^|\/)(node_modules|package-lock.json|package.json)(\/|$)|\.(pem|key|map)$/i.test(
        file,
      )
    )
      bad("private", "请移除隐藏文件、密钥或工程依赖，仅包含运行资源");
    function ref(value) {
      const raw = value.trim();
      if (!raw || /^(#|data:)/i.test(raw)) return;
      if (/^(?:[\w+.-]+:|\/|\\)/i.test(raw))
        return bad("url", "使用包内相对地址 " + raw.slice(0, 100));
      try {
        const p = decodeURIComponent(
          new URL(raw, "https://local.invalid/" + file).pathname.slice(1),
        );
        if (!files.has(p)) bad("missing", "缺少文件 " + p);
      } catch {
        bad("url", "地址无法解析 " + raw);
      }
    }
    function css(s) {
      for (const m of s.matchAll(
        /(?:url\(\s*|@import\s+)["']?([^)'"]+)["']?/gi,
      ))
        ref(m[1]);
    }
    function js(src) {
      try {
        const ast = parse(src, {
          ecmaVersion: "latest",
          sourceType: "module",
          locations: true,
        });
        const check = (n) => {
          const cal = n.callee,
            name = cal?.name ?? cal?.property?.name ?? cal?.property?.value;
          if (cfg.network.includes(name))
            bad(
              "network",
              "第 " +
                n.loc.start.line +
                " 行使用 " +
                name +
                "，请将数据预置到本地",
            );
          if (
            name === "open" ||
            (["assign", "replace"].includes(name) &&
              cal.object?.name === "location")
          )
            bad("navigation", "请移除外部跳转 " + name);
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
              ["window", "globalThis", "self", "navigator"].includes(
                n.object?.name,
              ) &&
              cfg.network.includes(k) &&
              !issues.some(
                (e) => e.detail.includes("使用 " + k) && e.file === file,
              )
            )
              bad("network", "禁止引用网络 API " + k);
          },
          CallExpression: check,
          NewExpression: check,
          ImportDeclaration: (n) => ref(n.source.value),
          ImportExpression: (n) =>
            n.source.type === "Literal"
              ? ref(n.source.value)
              : bad("dynamic", "动态模块需人工适配"),
          AssignmentExpression: (n) => {
            if (
              [
                n.left.name,
                n.left.property?.name,
                n.left.object?.name,
                n.left.object?.property?.name,
              ].includes("location")
            )
              bad("navigation", "请移除 location 跳转");
          },
        });
      } catch (e) {
        bad("syntax", "脚本解析失败 " + e.message);
      }
    }
    function walk(n) {
      const tag = n.tagName,
        a = Object.fromEntries((n.attrs || []).map((x) => [x.name, x.value]));
      if (tag === "canvas") canvas = true;
      if (
        ["iframe", "a", "link", "base", "object", "embed", "form"].includes(
          tag,
        ) ||
        a["http-equiv"]?.toLowerCase() === "refresh"
      )
        bad("tag", "移除或改写 <" + tag + ">");
      if (a.srcset || a.ping || a.action || a.formaction)
        bad("url", "请移除候选外链 " + tag);
      for (const k of ["src", "poster", "href", "xlink:href"])
        if (a[k]) ref(a[k]);
      if (a.style) css(a.style);
      for (const key in a)
        if (key.startsWith("on"))
          bad("inline", "请将 " + key + " 改成 addEventListener");
      if (
        tag === "script" &&
        !a.src &&
        (!a.type || /module|javascript/i.test(a.type))
      )
        js(n.childNodes[0]?.value || "");
      if (tag === "style") css(n.childNodes[0]?.value || "");
      for (const child of n.childNodes || []) walk(child);
    }
    if (/\.html?$/i.test(file)) walk(html(text(b)));
    if (/\.m?js$/i.test(file)) js(text(b));
    if (/\.css$/i.test(file)) css(text(b));
  }
  if (!canvas) flag("canvas", cfg.entry, "未检测到 Canvas，请检查渲染方式");
  if (size > cfg.maxBytes) flag("size", "ZIP", "解压后超过 8 MB，请精简素材");
  const archive = issues.length
    ? null
    : zipSync(Object.fromEntries(files), {
        level: 6,
        mtime: new Date(2020, 0, 1),
      });
  if (archive?.length > cfg.maxBytes) flag("size", "ZIP", "压缩后超过 8 MB");
  return {
    files,
    archive: issues.length ? null : archive,
    report: {
      profile: cfg.id,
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
