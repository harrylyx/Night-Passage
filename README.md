# 夜航牌局 · Night Passage

一款单人扑克构筑航海游戏。用手中的牌凑出牌型，靠船具和潮能放大得分，穿过八个海域的 24 段航线。通关后可以继续挑战无尽海。游戏不涉及真实货币交易。

## 开始游戏

在 Mac 上打开 `build/godot/夜航牌局.app`。首航使用种子 `LUNA10`，选三张 5 和两张 K，点「出牌」打出 300 分。进港时有 10 金币，可以点船具查看效果、购买渔钩，再到船坞升级葫芦。点「离港选航线」继续航程。

- 商品图案打开详情，点购买才扣款。从商品或价格上起手滑动可以滚动列表。远洋箱揭晓免费，三件都揭晓后可花 6 金币带走一件。
- 键盘数字 1～0 选牌，空格出牌或跳过计分，D 弃牌，B 乘风，Esc 返回。航行设置里可以关闭音效、加快计分或减少动态。
- 正式版和开发者版存档独立。开发者版另有全船具试装和计分演示。

## 从源码运行

用 Godot 4.6.3 打开 `godot/project.godot`，安装 Node.js 后运行主场景。Mac 应用内置规则程序，玩家无需安装开发工具。

在 macOS 安装 Xcode 命令行工具、Node.js、Godot 4.6.3 和匹配的导出模板后，从项目根目录执行以下命令。

```sh
bash tools/godot/build.sh
```

默认只生成正式版 Mac 应用。`bash tools/godot/build.sh --all` 另生成开发者版和两套 Godot Web 导出。构建产物保留在本机。

## 项目结构

- `godot/`：Godot 4.6.3 客户端（`table.gd`、`pages.gd`、`paint.gd`、`impact.gd`、`tide.gdshader`、`sound.gd`、120 件船具矢量绘制、字体、音效与冒烟检查 `check.gd`）。
- `rules/`：游戏规则源（`fleet.js`、`journal.js`、`developer.cjs`）。改动后运行 `node tools/godot/assets.cjs` 同步生成 `godot/rules.txt` 与 `godot/rules-dev.txt`。
- `tools/godot/`：构建脚本、规则打包、macOS JavaScriptCore 宿主与字体子集工具（可用 `.venv/bin/python tools/godot/fonts.py --check` 检查缺字）。
- `tests/`：核心规则与 Godot 协议/Web 回归测试。
- `docs/`：构筑手册（`builds.md`）。

[构建与测试说明](tools/godot/README.md) · [开发规范](AGENTS.md) · [构筑手册](docs/builds.md) · [素材授权](godot/CREDITS.txt)
