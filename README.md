# 余灯 · 第一章河镇

东方奇幻横版探索与解谜游戏。调查镇灯衰弱的原因，照亮地形，帮助居民撤离，重新接通旧河道。

**在线游玩：[打开《余灯》](https://hutaohh1.github.io/yudeng-game/)**

不需要安装，打开网页、等待素材载入后点击“启程巡灯”即可。支持键盘和触屏，手机建议横屏游玩。

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | A / D 或左右方向键 |
| 跳跃 | 空格 |
| 交谈、操作、挂灯 | E |
| 取回近处的灯 | Q |
| 攀爬、升降 | W / S 或上下方向键 |
| 挥杆 | J |
| 回安全点 | R |
| 巡灯册、地图、线索 | H |
| 暂停、关闭面板 | Esc |

靠近人物或物件时，会出现紧凑的按键与操作提示。握住绞盘后，使用 A/D 横移或 W/S 升降，松开方向键制动，E/Esc 松手。

存档保存在当前浏览器中。不同设备、浏览器和网站地址的存档各自独立。

## 更多入口

- [视觉资产册](https://hutaohh1.github.io/yudeng-game/visual-assets/)：浏览角色、物件、场景、动作关键帧、界面与声音。
- [机关练习](https://hutaohh1.github.io/yudeng-game/%E6%9C%BA%E5%85%B3%E7%BB%83%E4%B9%A0.html)：练习绞盘、证据案、分水石阵与闸机，不影响正式存档。
- [美术预览](https://hutaohh1.github.io/yudeng-game/%E7%BE%8E%E6%9C%AF%E9%A2%84%E8%A7%88.html)：查看十四处地点和角色动作。

## 本地运行与验证

在项目目录运行 `python -m http.server 8774`，访问 `http://127.0.0.1:8774/`。

```sh
node tests/npc-motion.cjs
node tests/progress.cjs
node tests/playthrough.cjs
```

网站由 GitHub Pages 从 `main` 分支根目录发布，推送更新后自动重新部署。
