// Local handoff only. A future connector owns login, submission, review and URL verification.
export function prepare(result, title) {
  if (!result.archive || result.report.status !== "checked")
    throw Error("请先修复检查项");
  return {
    archive: result.archive,
    manifest: {
      title,
      entry: "index.html",
      state: "local_only",
      profile: result.report.profile,
      filename: "game.zip",
      publicationUrl: null,
    },
  };
}
