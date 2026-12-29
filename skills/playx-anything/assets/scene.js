// Draw an original 16:9 environment independently of game logic and controls.
function sceneKit(id) {
  const card = sceneAssets.cards.find((item) => item.id === id);
  if (!card) throw Error("Missing scene: " + id);
  const image = new Image();
  image.src = sceneAssets.images[card.sheet];
  const portrait = new Image();
  portrait.src = sceneAssets.portraits[card.figure.portrait];
  const front = new Image();
  front.src = sceneAssets.fronts[card.figure.portrait];
  const ready = Promise.all([
    image.decode(),
    portrait.decode(),
    front.decode(),
  ]);
  function paint(ctx, x = 0, y = 0, width = 960, height = 540) {
    if (!image.naturalWidth) return;
    ctx.save();
    ctx.imageSmoothingEnabled = card.medium !== "pixel";
    ctx.drawImage(
      image,
      card.source[0],
      card.source[1],
      card.source[2],
      card.source[3],
      x,
      y,
      width,
      height,
    );
    ctx.restore();
  }
  return {
    palette: card.palette.slice(),
    paint,
    ready,
    portrait,
    front,
    figure: card.figure,
  };
}
