import hall from "./assets/hall.webp";
import deep from "./assets/room0.webp";
import dawn from "./assets/room1.webp";
import items from "./assets/items/frames";
import thief from "./assets/pivots/frames";
// Reusable ink layers: SVGs rasterize once as local Phaser textures.
function svg(body: string, w = 120, h = 108) {
  const s =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w * 2 +
    '" height="' +
    h * 2 +
    '" viewBox="0 0 ' +
    w +
    " " +
    h +
    '">' +
    '<defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff9bc"/><stop offset=".48" stop-color="#f2ae48"/><stop offset="1" stop-color="#894825"/></linearGradient><radialGradient id="light"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>' +
    body +
    "</svg>";
  return "data:image/svg+xml;base64," + btoa(s);
}
const paint = ["#56ffe8", "#ff95dc", "#d2ff6f"];
const props: Record<string, string> = {
  hall,
  deep,
  dawn,
  halo: svg('<ellipse cx="60" cy="54" rx="60" ry="54" fill="url(#light)"/>'),
  star: svg(
    '<path d="M60 0Q62 49 110 54Q62 59 60 108Q58 59 10 54Q58 49 60 0" fill="#fff"/>',
  ),
  cursor: svg(
    '<path d="M40 6L60 17L80 6" fill="none" stroke="#ffdf80" stroke-width="7" stroke-linecap="round"/>',
  ),
  target: svg(
    '<rect x="3" y="3" width="114" height="98" rx="10" fill="none" stroke="#ffed9b" stroke-width="5"/>',
  ),
  clock: svg(
    '<circle cx="60" cy="54" r="46" fill="#0c2d3e" stroke="#80fff8" stroke-width="7"/><path d="M60 23V54L82 67" fill="none" stroke="white" stroke-width="7"/>',
  ),
};
paint.forEach((c, i) => {
  const mark =
    '<path d="' +
    [
      "M60 28L81 49L60 70L39 49Z",
      "M60 27L82 66H38Z",
      "M41 49a19 19 0 1 0 38 0a19 19 0 1 0 -38 0",
    ][i] +
    '" stroke="' +
    c +
    '" stroke-width="6" fill="none"/>';
  const ring =
    '<ellipse cx="60" cy="54" rx="52" ry="41" fill="#081824" stroke="url(#gold)" stroke-width="5"/><ellipse cx="60" cy="50" rx="46" ry="35" fill="#11323f" stroke="' +
    c +
    '" stroke-width="4"/>';
  props["pad" + i] = svg(ring + mark);
  props["door" + i] = svg(
    '<circle cx="60" cy="49" r="29" fill="#081625" stroke="' +
      c +
      '" stroke-width="2"/>' +
      mark,
  );
  props["open" + i] = svg(
    '<path d="M10 96V10H110V96" stroke="' +
      c +
      '" stroke-width="6" fill="none"/><path d="M35 54L52 71L86 34" stroke="' +
      c +
      '" stroke-width="8" fill="none"/>',
  );
});
for (const unsafe of [0, 1]) {
  const c = unsafe ? "#ff435e" : "#7effa9";
  props["beam" + unsafe] = svg(
    '<rect x="5" y="13" width="12" height="82" rx="4" fill="' +
      c +
      '"/><rect x="103" y="13" width="12" height="82" rx="4" fill="' +
      c +
      '"/><path d="M16 37H104M16 54H104M16 71H104" stroke="' +
      c +
      '" stroke-dasharray="' +
      (unsafe ? "100" : "6 6") +
      '" stroke-width="4"/><circle cx="60" cy="53" r="22" stroke="' +
      c +
      '" stroke-width="3" fill="#151123"/><path d="' +
      (unsafe ? "M60 38V56M60 62V68" : "M46 51L56 61L74 44") +
      '" stroke="' +
      c +
      '" stroke-width="6" fill="none"/>',
  );
}
export const assets = { ...props, thief, items };
