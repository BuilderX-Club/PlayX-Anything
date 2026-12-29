# Token 大胃王 · Token Feast

![Token 大胃王实机](../docs/images/feast.png)

[节日额度重置的讨论](https://linux.do/t/topic/3431581)里，有人为赶在重置前用掉额度打算熬夜。把时间压到八秒，给额度画一张会打嗝的嘴，就有了这个小游戏。计时和额度都是虚构的，离线运行，不会调用模型。

点屏幕或按空格投喂。小龙打嗝时收手，抢按会扣 0.65 秒并中断连击。等它重新张嘴，抓住 0.41 秒的双倍机会。清空后额度又会补满，越往后时间越短。P 暂停，R 重开，M 静音，L 切换语言。

## 从例子里可以复用什么

- [创意探索](../skills/playx-anything/references/explore.md)把梗里的反差变成可观察的选择。本例让玩家急着连按，又必须看准时机停手。[回归测试](../tests/feast.test.js)换成了海报改稿和布局取舍。
- [角色绘制](../skills/playx-anything/assets/mascot.js)提供局部坐标、裁切、渐变和眼神。角色轮廓、关节、表情和道具由[游戏](token-feast.js)单独设计。
- [操作反馈](../skills/playx-anything/assets/feedback.js)用独立时钟处理回弹和粒子。按键下压和吃到金币分两次触发，关掉声音或减少动效时仍可读懂停手与双倍的信号。

## Play locally

Inspired by a developer thread about using up a quota before a holiday reset. Feed the dragon with taps or Space. Stop during hiccups and time the next bite for a double. Empty the meter before the clock expires. All counters are fictional. No accounts, model calls or network access are required to play.

From the repository root with dependencies installed, build and open the resulting HTML in a browser. The sound bank includes five locally rendered Earshot effects. For another game, replace the characters, rule timing and sound bindings in the example. The shared drawing and feedback helpers have no game-specific rules.

```sh
node cli.js perform examples/token-feast-media.json examples/token-feast.js feast.html
node --test tests/feast.test.js
```

[Offline replay inputs](token-feast-offline.json) · [Editable game](token-feast.js) · [Sound bindings](token-feast-media.json)
