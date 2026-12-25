# 夜航牌局 · 抖音小站正式版适配说明

本目录独立承载抖音小站（移动端）的正式版适配层，**不删减、不破坏**主工程 `godot/` 的 Mac / 标准 Web / 开发者版功能。未来接入其他平台时，只需参照本目录新增 `platforms/<platform>/` 并实现对应的 `platform.gd` 覆盖层即可。

## 目录结构

- `openplay.json`：抖音容器声明（外竖里竖，启用自绘主入口按钮）。
- `bridge/douyin-bridge-template.js`：静态 JS 桥模板，导出时与正式版规则源码（`rules/fleet.js`、`rules/journal.js`、`tools/godot/session.js`）合并为 `night-douyin-bridge.js`，零 `eval` / `new Function`。
- `overlay/`：导出时叠加到临时 Godot 4.5 工程中的平台覆盖文件：
  - `addons/dy/dy.gd`：注册为 autoload `Dy`，封装安全区、生命周期、进详情、短震动、触摸取消和云存档。
  - `platform.gd`：抖音平台实现（禁用 `quit()`、`AcceptDialog`、自由文本输入框和 DOM `document` 访问）。
  - `rules.gd`：正式版规则桥与云存档（硬锁 `dev() == false`，3 秒节流合并保存，读档失败仅留内存不覆盖云档）。
  - `game_state.gd`：注册为 autoload `GameState`，Feed 与详情页共享同一正式版航程实例。
  - `main.tscn` / `main.gd`：仅负责生命周期路由与动态切页，不预加载详情场景。
  - `scenes/feed.tscn` / `scenes/feed.gd`：Feed 沉浸流（全屏海浪、安全区对称居中、独立单击选牌与出牌试水、唯一黄铜主按钮「启航完整牌局」）。
  - `scenes/detail.tscn` / `scenes/detail.gd`：详情页完整玩法（全屏深海背景，安全区内等比居中挂载正式版 `table.gd`）。
- `selftest-actions.json`：CLI 内置无头自检操作脚本。

## 构建命令

```sh
node tools/douyin/build.mjs
```

固定产物输出到 `build/douyin/`：
- `build/douyin/export/`：标准抖音小站导出目录（含 `game.js`、`game.json`、`project.config.json`、`night-douyin-bridge.js`）
- `build/douyin/night-passage-douyin.zip`：通过 `check` 与 `pack` 的互动内容包

## 正式版隔离保证

构建脚本只打包正式版规则，严格排除 `rules/developer.cjs`、`godot/rules-dev.txt`、`night_developer` 特性、`dist-dev/` 和 `godot/check.gd`，并在导出前后自动断言产物中不含开发者标识。
