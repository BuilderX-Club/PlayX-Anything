import { createLanguage } from "playx/language";

export const cloudCopy = {
  zh: {
    title: "云层邮差",
    dispatch: "CLOUD POST　 /　 山 城 邮 路",
    controls: "SPACE / 触控 · R 重开",
    ready1: "按住蓄力，松开飞向对岸邮亭",
    ready2: "低空有电缆，这次轻一点",
    charge: "金色区间松开 · 上滑取消",
    miss: "未送达  ·  点按重试",
    next: "第一封已送达  ·  点按继续",
    done: "两封信都已送达  ·  点按再来",
    moving: "送信途中",
    level1: "01　山城 · 日落",
    level2: "02　北岸 · 月升",
    sound: "音效开",
    muted: "已静音",
    retry: "重开",
    release: "松开起飞",
    replay: "再来一轮",
    tryAgain: "重新投递",
    continue: "下一站",
    hold: "按住蓄力",
  },
  en: {
    title: "Cloud Post",
    dispatch: "CLOUD POST　 /　 AIR MAIL",
    controls: "Space or touch · R to reset",
    ready1: "Hold to charge, release to fly.",
    ready2: "Low wire ahead. Use less power.",
    charge: "Release in gold. Swipe up to cancel.",
    miss: "Missed! Tap to retry.",
    next: "Delivered! Tap to continue.",
    done: "Both delivered! Tap to replay.",
    moving: "In flight",
    level1: "01 · Sunset",
    level2: "02 · Moonrise",
    sound: "Sound on",
    muted: "Sound off",
    retry: "Reset",
    release: "Release to fly",
    replay: "Play again",
    tryAgain: "Retry",
    continue: "Next stop",
    hold: "Hold to charge",
  },
} as const;

export function cloudLanguage() {
  return createLanguage("cloud-post", cloudCopy);
}
