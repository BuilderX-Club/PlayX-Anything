// These prefixes are never needed by a portable player. Avoid printing private text.
export function privateReference(text, player = true) {
  return (
    /(?:\/(?:Users|Volumes|home)\/[^/\s]+\/|[A-Za-z]:[\\/]+Users[\\/]+|file:\/\/[^\s"'<>]+\/[^\s"'<>]+|__canopyLockDebug\s*=)/i.test(
      text,
    ) ||
    (player &&
      /(?:^|[>/"'\s])\.playx\/(?:session\.json|cloudflare\/)/i.test(text))
  );
}
