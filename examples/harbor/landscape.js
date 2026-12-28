// A cut-paper landscape. Continuous curves and layered atmospheric perspective.
function coast(canvas) {
  const c = canvas.getContext("2d");
  c.scale(canvas.width / 800, canvas.height / 500);
  const fill = (d, color) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  function disc(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function rect(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  const sky = c.createLinearGradient(0, 0, 0, 320);
  sky.addColorStop(0, "#80ced1");
  sky.addColorStop(1, "#fbe9b4");
  return (t, progress) => {
    rect(0, 0, 800, 500, sky);
    disc(552, 147, 89, "#fff6cc");
    fill(
      "M0 259 Q115 167 191 196 T365 185 Q497 109 652 200 L800 158 V350H0Z",
      "#87bec0",
    );
    fill(
      "M0 196 Q100 170 227 248 Q310 289 470 233 Q640 182 800 244V350H0Z",
      "#518fa1",
    );
    fill("M0 200 Q90 228 146 249 T340 302H0Z", "#19566a");
    rect(0, 290, 800, 210, "#3baba9");
    fill("M0 330 Q190 363 418 321 T800 322V500H0Z", "#198894");
    fill("M0 396 Q150 345 429 410 T800 390V500H0Z", "#095771");
    for (let i = 0; i < 20; i++) {
      const y = 298 + i * 8;
      rect(
        530 + Math.cos(i * 37) * 38 + Math.sin(i + t) * 10,
        y,
        50 + 22 * Math.sin(i),
        2,
        "#fff2b788",
      );
    }
    for (const [x, y, s] of [
      [345, 110, 1],
      [391, 89, 0.68],
      [410, 135, 0.5],
      [130, 150, 0.7],
    ]) {
      c.save();
      c.translate(x + Math.sin(t / 2) * 14, y);
      c.scale(s, s);
      fill("M-22 0 Q-7 -3 0 5 Q9 -6 26 -4 Q9 -2 0 10Z", "#155266");
      c.restore();
    }
    fill("M580 312 Q634 270 689 252 L800 228V317Z", "#13374c");
    fill("M653 268 L669 124H694L711 268Z", "#fff2cc");
    fill(
      "M660 203L664 172H700L704 203Z M654 255L658 226H706L710 255Z",
      "#e94731",
    );
    rect(661, 113, 42, 18, "#163449");
    rect(668, 86, 26, 27, "#fffade");
    rect(680, 76, 4, 38, "#163449");
    fill("M656 89L682 66L707 89Z", "#d43823");
    for (let i = 0; i < 6; i++)
      fill(
        "M" +
          (727 + i * 16) +
          " 267l12 -" +
          (70 + (i % 3) * 25) +
          " 12 " +
          (70 + (i % 3) * 25) +
          "Z",
        "#176355",
      );
    c.save();
    c.translate(138 + progress * 122, 385 + Math.sin(t * 1.5) * 4);
    fill("M-124 3Q-35 -8 90 1Q-38 23 -124 3", "#ffedbb");
    fill("M-73 -26H85L51 0H-53Z", "#df472d");
    rect(-67, -24, 139, 6, "#ffeabf");
    rect(-4, -148, 4, 122, "#11334c");
    fill("M-10 -141L-10 -34H-76 Q-26 -91 -10 -141", "#ffdf92");
    fill("M4 -155Q60 -104 72 -34H4Z", "#fff6de");
    fill("M-3 -150L-45 -139L-3 -130Z", "#e94222");
    c.restore();
  };
}
