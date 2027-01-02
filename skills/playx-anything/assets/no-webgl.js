// Without graphics acceleration a browser cannot draw in 3D. Say so, a dark page says nothing.
for (const kind of ["error", "unhandledrejection"])
  addEventListener(kind, (event) => {
    if (!/WebGL/.test(event.message ?? event.reason?.message)) return;
    const note = document.createElement("p");
    note.setAttribute("role", "alert");
    note.style =
      "position:fixed;inset:0;z-index:99;margin:0;padding:24px;display:grid;place-content:center;text-align:center;font:18px/1.7 system-ui,sans-serif;color:#fff;background:#16202b";
    note.textContent = /^zh/.test(navigator.language)
      ? "这个游戏要用显卡绘图，浏览器现在没有开启。请在浏览器设置里搜索“加速”，打开图形加速，重启浏览器再试。还不行就换一个浏览器打开。"
      : "This game draws with the graphics card, and the browser has that switched off. Search the browser settings for “acceleration”, turn it on and restart the browser. If that does not help, open the game in another browser.";
    document.body.append(note);
  });
