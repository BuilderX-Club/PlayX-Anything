import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
const hash = (b) => createHash("sha256").update(b).digest("hex");
function active(cf, name) {
  const list = cf([
    "workers",
    "deployments",
    "list",
    "--worker",
    name,
    "--per-page",
    "1",
  ]);
  const versions = (list.deployments ?? list)[0]?.versions;
  const id = versions?.[0]?.version_id;
  if (
    versions?.length !== 1 ||
    versions[0].percentage !== 100 ||
    !/^[a-f0-9-]{36}$/i.test(id)
  )
    throw Error("Expected one active version / 请先核对流量分配");
  const v = cf(["workers", "versions", "get", id, "--worker", name]);
  if (v.id !== id) throw Error("Version mismatch / 版本不符");
  return { id, tag: v.annotations?.["workers/tag"] };
}

export async function activate({
  cf,
  deploy,
  target,
  folder,
  index,
  read = fetch,
  retries = 4,
}) {
  const { name, profile, tag, mode } = target;
  const who = cf(["auth", "whoami", "--json"]);
  if (
    !who.authenticated ||
    who.tokenValid === false ||
    who.profile?.name !== profile ||
    who.profile.overridden ||
    who.accounts?.length !== 1 ||
    !who.accounts[0].id
  )
    throw Error("Select one authenticated cf account / 请选择单账号登录配置");
  const worker = cf(["workers", "get", name]);
  const sample =
    worker ??
    ((list) => (list.workers ?? list)[0])(
      cf(["workers", "list", "--per-page", "1"]),
    );
  const discovered = sample?.subdomain?.url
    ?.replace(/\/$/, "")
    .replace("https://" + sample.name + ".", "https://" + name + ".");
  const url = target.url ?? discovered;
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url) ||
    !url.startsWith("https://" + name + ".") ||
    (worker && (worker.name !== name || !discovered)) ||
    (discovered && discovered !== url)
  )
    throw Error("Check --url and Worker origin / 请核对账号和目标地址");
  const identity = hash(JSON.stringify([who.accounts[0].id, name, url]));
  const file = path.join(folder, name + ".json");
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  const current = worker ? active(cf, name) : null;
  if (
    (old.identity && old.identity !== identity) ||
    (worker && !old.identity) ||
    (!worker && old.version)
  )
    throw Error(
      "Target not owned by this workspace / 目标与本地发布记录不符，请使用独立 Worker",
    );
  if (
    current &&
    current.id !== old.version &&
    (!old.pending || current.tag !== old.pending)
  )
    throw Error("Remote version changed / 线上版本已变化");
  if (old.pending && old.pending !== tag)
    throw Error("Resolve pending release first / 请先核对上次中断的发布");
  if (current && current.id === old.version && current.tag !== old.activeTag)
    throw Error("Unexpected active tag / 线上标签不符");
  const same = !!current && current.tag === tag;
  if (mode === "--remote-check")
    return {
      ...target,
      url,
      active: current,
      alreadyActive: same,
      pending: old.pending ?? null,
    };
  function save(data) {
    const temp = file + "." + randomUUID();
    fs.writeFileSync(
      temp,
      JSON.stringify({ ...target, identity, ...data }, null, 2),
      { mode: 0o600, flag: "wx" },
    );
    fs.renameSync(temp, file);
  }
  if (!same) {
    save({ version: current?.id, activeTag: current?.tag, pending: tag });
    deploy();
  }
  for (let i = 0; i < retries; i++) {
    try {
      const live = active(cf, name);
      if (live.tag !== tag) throw Error();
      const response = await read(url + "/", {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (
        !response.ok ||
        hash(Buffer.from(await response.arrayBuffer())) !== hash(index)
      )
        throw Error();
      const receipt = {
        version: live.id,
        previous: same
          ? old.pending
            ? old.version
            : old.previous
          : current?.id,
        verifiedAt: new Date().toISOString(),
      };
      save({ ...receipt, activeTag: tag });
      return { ...target, ...receipt, alreadyActive: same };
    } catch {
      if (i + 1 === retries)
        throw Error(
          "Activation unverified, run --remote-check / 尚未确认生效，请先核对云端状态",
        );
      await delay(1500);
    }
  }
}
