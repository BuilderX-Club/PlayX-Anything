import json,pathlib
read=lambda n:json.loads(pathlib.Path('reports/'+n+'.json').read_text())
table=read('summary')
s="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PlayX · 同一款游戏，两种实现</title>
<style>
*{box-sizing:border-box}body{background:#0d1a21;color:#fff4dc;font:16px/1.65 system-ui;margin:4vw auto;padding:0 5%;max-width:1200px}small{letter-spacing:3px;color:#f4ba75}h1{font-size:clamp(28px,5vw,54px);line-height:1.16;margin:.35em 0}h2{margin:1.8em 0 0}p{color:#bbced1;margin:.5em 0 1.2em}section{display:grid;grid-template-columns:1fr 1fr;gap:20px}article{background:#19303a;padding:14px;border-radius:16px}img{width:100%;display:block;border-radius:9px;margin-bottom:12px}a{color:#8de2cb;text-decoration:none}a:hover{text-decoration:underline}b{display:inline-block;background:#ffd385;color:#162e37;padding:6px 16px;border-radius:8px;margin-right:14px}table{width:100%;text-align:right;white-space:nowrap;border-collapse:collapse}td,th{border-bottom:1px solid #314452;padding:8px}td:first-child,th:first-child{text-align:left}div{overflow:auto}@media(max-width:700px){section{grid-template-columns:1fr}body{font-size:14px}}</style>
<small>PLAYX　/　ENGINE TRIALS　02</small>
<h1>同一款游戏，两种实现</h1><p>两组作品共用各自的美术、规则和输入。分别打开试玩，比较动作响应、画面和镜头。</p>"""
labels={'cafe-eva':'Eva.js','cafe-phaser':'Phaser','explore-melon':'melonJS','explore-phaser':'Phaser'}
for title,desc,ids,shot in [('雨巷面馆 · 双客夜班','一口锅，六碗面。看好两位客人的耐心，整晚只能续茶一次。试试赚到 46 枚。',['cafe-eva','cafe-phaser'],'serve'),('星井遗迹','用方向键、屏幕按钮或轻扫穿过遗迹。收齐三枚星石再到出口，最短 39 步。',['explore-melon','explore-phaser'],'route26')]:
 s+=f'<h2>{title}</h2><p>{desc}</p><section>'
 for n in ids:
  d='delivery/'+n
  s+=f'<article><a href="{d}/index.html"><img alt="{title} {labels[n]}" src="{d}/{shot}.png"><b>试玩 {labels[n]} →</b></a> <a href="{d}/game.zip">离线 ZIP</a>　<a href="{d}/promo/share.png">分享图</a></article>'
 s+='</section>'
s+='<h2>本机采样</h2><p>Chrome 离线运行，每项五轮。单位为毫秒。加号代表额外 500 个动画对象。</p><div><table><tr><th>场景</th><th>后端</th><th>就绪中位</th><th>帧间隔 P95</th><th>回调 P95</th><th>超过 25 ms</th></tr>'
for n,r in table.items():
 s+='<tr><td>'+('面馆' if n.startswith('cafe') else '遗迹')+' · '+labels[n.rstrip('+')]+(' +' if n.endswith('+') else '')+'</td>'+''.join(f'<td>{r[k]}</td>' for k in ['api','ready','frame95','js95'])+f'<td>{r["slow"]} / 510</td></tr>'
s+='</table></div><p>不同后端和场景，仅比较这四份实现。回调耗时不包含完整 GPU 成本。<a href="../../../docs/references/engine-round2.md">阅读实验记录</a></p></html>'
pathlib.Path('index.html').write_text(s)
