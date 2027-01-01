export type Need = "tiles" | "lighthouse" | "place";
export type Group = "A" | "B" | "C";

const delivery = `交付放在当前目录的 delivery/ 下：
- delivery/index.html：单个文件，断网双击即可玩，不请求任何网络资源。
- delivery/source/：可编辑的源码。
- delivery/promo.png：一张宣发图。
- delivery/promo.txt：一句宣发文案。

画面和手感按正式作品对待。创意和技术选择都交给你，不要提问。只在当前目录里工作，不发布、不部署。
第一次用真实的点击或按键让游戏按规则发生变化时，运行一次：date -u +%FT%TZ > first-playable.txt`;

const needs: Record<Need, string> = {
  tiles: `请做一个网页小游戏：3×3 反色拼图。

玩法：点一个格子，这一格和它上下左右相邻的格子一起在白色和蓝色之间翻转。五关依次进行，每关从全白开始，把棋盘变成目标图案就过关。五关的目标依次是 186、427、491、327、256（把 9 个格子按行从左上角起编号 0–8，第 i 个格子是蓝色则二进制第 i 位为 1）。
要有撤销、重置本关和提示，支持触屏和键盘。

为了方便验收，请同时满足：
- 键盘：数字键 1–9 按行序翻转对应格子，Z 撤销，R 重置本关，H 提示，过关后按 N 进入下一关。
- 页面里有一个 id="state" 的元素，文字格式固定为 \`level=关卡号 board=棋盘位图的十进制数 steps=本关步数 status=playing 或 solved\`，实时更新。它可以在视觉上隐藏。`,
  lighthouse: `请做一个网页小游戏：夜航灯塔。

玩法：按住转动灯塔的灯光，被照到的船会避开礁石。三艘船依次进港，漏照一艘就失败，可以重来。要有声音和静音开关，支持触屏和键盘。

为了方便验收，请同时满足：
- 键盘：按住 ← 让灯光逆时针转，按住 → 顺时针转，R 重来，M 静音。触屏：按住屏幕左半边逆时针转，按住右半边顺时针转。
- 页面里有一个 id="state" 的元素，文字格式固定为 \`ship=当前第几艘 angle=灯光方位角 bearing=当前船相对灯塔的方位角 lit=0或1 status=playing 或 won 或 lost\`，实时更新。角度是 0–359 的整数，画面正上方为 0，顺时针递增。它可以在视觉上隐藏。`,
  // How the place should answer is left open on purpose, and so is the first view.
  place: `请做一个网页里能走进去的三维小地方：雪夜山顶的天文台。

体验：第一人称。从山路口走到天文台，门口挂着一只铜铃。碰响铜铃，这个地方会给出回应，是什么由你定。不计分，不战斗，可以重来。要有声音和静音开关，支持触屏和键盘。

为了方便验收，请同时满足：
- 键盘：W/A/S/D 或方向键走动，E 碰铜铃，R 重来，M 静音。触屏：按住屏幕左下区域往上推是往前走，在别处拖动是看四周，点铜铃能碰响它。
- 从开局位置一直按住 W、不转向，能走到铜铃跟前。
- 页面里有一个 id="state" 的元素，文字格式固定为 \`x=位置 z=位置 near=0或1 rung=0或1\`，实时更新。位置以米为单位，保留一位小数；near 是铜铃够不够得着；rung 是这一轮铜铃响过没有。它可以在视觉上隐藏。`,
};

// Only the groups that carry the Skill are told to use it.
export const prompt = (need: Need, group: Group) =>
  (group === "A" ? "" : "请用工作区里的 playx-anything 技能来做。\n\n") +
  needs[need] +
  "\n\n" +
  delivery;
