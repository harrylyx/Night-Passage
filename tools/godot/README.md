# 夜航牌局 · Godot 4.6.3

## 选择版本

| 版本 | Mac 应用 | 网页目录 | 存档 |
| --- | --- | --- | --- |
| 正式版 | `build/godot/夜航牌局.app` | `build/godot/web/` | 沿用原来的 `voyage.json` |
| 开发者版 | `build/godot/夜航牌局开发者版.app` | `build/godot/web-developer/` | 独立的 `developer-voyage.json` |

正式版继续正常航程。进港直接打开 **货架**，可买船具、镀层、航令和远洋箱。点商品图案查看效果，只有点购买操作才结算。切到 **船坞** 升级牌型、改牌、升级船体或购买许可。**船具管理** 管理当前装备，底部 **离港选航线** 离港。满槽换装事先显示余额和镀层损失。船坞确认前不会扣钱。远洋箱默认密封。查看和揭晓免费，三件都揭晓后才可花 6 金币带走一件，每港一次。手机在商品、购买按钮或船坞按钮上起手上划均可滚动，滑动或浏览器取消手势不会购买。

开发者版顶部有 **开发**，可进入 **全船具试装** 或 **计分演示**。试装可按名称、效果、品质和流派搜索 120 件船具，在开发者航程中免费装卸，不计作出售。仍受槽位与既有规则限制。计分演示提供普通 10 分、五船具连锁与 166 步长连锁，固定环境、不写存档、不计成就，退出后返回开发者航程。在五船具演示中，先弃两张 10 和一张 7，再选三张 5 与两张 K。搭配乘风可得 28,889,304 分。

Mac 版内置规则程序，无需安装 Godot 或 Node.js。应用使用临时签名，未做 Apple 公证。两版的 Mac 包标识与存档文件独立。旧网页 3.4 的进度不会自动迁移。网页应分别部署到各自目录，全部资源一起提供。服务器应把 `.wasm` 作为 `application/wasm` 返回。首次交互后浏览器才允许声音。

## 操作和计分

- 键盘 1～0 选牌，空格出牌或跳过，D 弃牌，B 乘风，Esc 返回。右上「设置」控制音效、环境声、快速计分和减少动态。
- 金色勾为计分，蓝色横线只出牌。出牌后按选择顺序排到桌心，留牌收在下方。蓝色数字表示点数，橙色表示倍率。牌与船具按实际计分步骤触发，最后合算本手得分，计入上方进度条。
- 普通得分、累计达标、单手达到目标的 4 倍和 40 倍各有不同的落点和重音。快速计分与减少动态均可直接结算，静音时仍保留视觉提示。
- 长链合并同一对象的连续重复演出。规则执行和上手复盘保留全部步骤。

## 工程和导出

- Godot 4.6.3 使用 `godot/project.godot` 和 `main.tscn`，编辑器默认为正式版。Mac 用 JavaScriptCore，Godot Web 用 JavaScriptBridge。项目内置图形位于 `godot/assets/` 和 `godot/trinkets.gd`，素材许可见 `godot/CREDITS.txt`。
- 规则源为 `rules/fleet.js`、`rules/journal.js` 和 `tools/godot/session.js`。开发者构建通过 `rules/developer.cjs` 加入试装功能。修改后运行 `node tools/godot/assets.cjs`，检查并提交生成的 `godot/rules.txt` 与 `godot/rules-dev.txt`。正式版不包含开发者规则。
- Mac 构建需要 Xcode 命令行工具、Node.js、Godot 及匹配的导出模板。默认使用 `/Applications/Godot.app/Contents/MacOS/Godot`，可用环境变量 `GD` 指向其他安装位置，`OUT` 指定产物目录。使用专用输出目录，脚本会同步替换同名构建产物。
- 执行 `bash tools/godot/build.sh` 只打包正式版 Mac 应用。加 `--all` 同时构建两版 Mac 和 Web。Mac 产物通过签名与无存档冒烟测试后才会写到输出目录。
- 中文字体已打包。文字有变化时用装有 fonttools 的 Python 执行 `python3 tools/godot/fonts.py ~/Library/Fonts` 更新子集，需要思源宋体 SC 的 SemiBold 和 Heavy 原始 OTF。
- Web 导出需要 HTTP 服务。可在根目录运行 `python3 -m http.server 8774 --bind 127.0.0.1 --directory build/godot`，访问 [正式版](http://127.0.0.1:8774/web/) 或 [开发者版](http://127.0.0.1:8774/web-developer/)。

## 验收

```sh
node --test tests/engine.cjs tests/godot.cjs tests/editions.cjs
bash tools/godot/build.sh --all
node tests/godot-web.cjs
CRATE_ONLY=1 node tests/godot-web.cjs
```

后两项需要 Playwright 和 Chrome。浏览器测试使用临时会话验证触摸、取消、购物、升级、离港及同源存档隔离。远洋箱用例验证免费揭晓、扣款和重复领取限制。
