# 夜航牌局 · Godot 4.6.3

## 选择版本

| 版本 | Mac 应用 | 网页目录 | 存档 |
| --- | --- | --- | --- |
| 正式版 | `build/godot/夜航牌局.app` | `build/godot/web/` | 沿用原来的 `voyage.json` |
| 开发者版 | `build/godot/夜航牌局开发者版.app` | `build/godot/web-developer/` | 独立的 `developer-voyage.json` |

正式版继续正常航程。进港直接打开 **货架**，可以买船具、航令和远洋箱。点商品图案看效果，点购买才结算。手机上可以从商品、锁键、购买键和船坞按钮起手滑动。滚动和取消手势都不会购买或切换锁定。

- **锁定** 免费。在货架或详情里锁住船具，刷新、离港和读档后都按原价保留，占用原货位。再点一次解锁。锁满六件时暂停刷新，买下或解锁后可以继续刷新。
- **船具管理 → 构筑推荐** 按已装数量、当前能买到的件数排列搭配。点「全部 32 套」浏览，点船具图看效果。在售船具可直接锁定或购买。满槽时先比较换装余额和船具镀层损失。
- **船坞 → 改牌 → 选一张牌 → 单牌加成** 展示每种效果的触发条件和费用。每张牌保留一种单牌加成，可与强化、印记共存。港口随机提供一种不占改造次数的加成，只能给还没有单牌加成的牌使用，随货架刷新。其他加成或替换消耗一次改造。预览和返回免费。
- **船坞** 还可以升级牌型、升级船体或购买许可。点底部的 **离港选航线** 继续航程。远洋箱默认密封，查看和揭晓免费，三件都揭晓后可花 6 金币带走一件，每港一次。

开发者版顶部有 **开发**，可进入 **全船具试装** 或 **计分演示**。试装可按名称、效果、品质和流派搜索 120 件船具，在开发者航程中免费装卸，不计作出售。仍受槽位与既有规则限制。计分演示提供普通 10 分、五船具连锁与 166 步长连锁，固定环境、不写存档、不计成就，退出后返回开发者航程。在五船具演示中，先弃两张 10 和一张 7，再选三张 5 与两张 K。搭配乘风可得 28,889,304 分。

Mac 版内置规则程序，无需安装 Godot 或 Node.js。应用使用临时签名，未做 Apple 公证。两版的 Mac 包标识与存档文件独立。网页应分别部署到各自目录，全部资源一起提供。服务器应把 `.wasm` 作为 `application/wasm` 返回。首次交互后浏览器才允许声音。

## 操作和计分

- 键盘 1～0 选牌，空格出牌或跳过，D 弃牌，B 乘风，Esc 返回。右上「设置」控制音效、环境声、快速计分和减少动态。
- 金色勾为计分，蓝色横线只出牌。出牌后按选择顺序排到桌心，留牌收在下方。蓝色数字表示点数，橙色表示倍率。牌与船具按实际计分步骤触发，最后合算本手得分，计入上方进度条。
- 普通得分、累计达标、单手达到目标的 4 倍和 40 倍各有不同的落点和重音。快速计分与减少动态均可直接结算，静音时仍保留视觉提示。
- 长链合并同一对象的连续重复演出。规则执行和上手复盘保留全部步骤。

## 工程和导出

- Godot 4.6.3 使用 `godot/project.godot` 和 `main.tscn`，编辑器默认为正式版。Mac 用 JavaScriptCore，Godot Web 用 JavaScriptBridge。通用图形位于 `godot/assets/`。船具主体由 `godot/gear_art.gd` 绘制，品质底纹与菱标由 `godot/trinkets.gd` 生成，素材许可见 `godot/CREDITS.txt`。
- 规则源为 `rules/fleet.js`、`rules/journal.js` 和 `tools/godot/session.js`。开发者构建通过 `rules/developer.cjs` 加入试装功能。修改后运行 `node tools/godot/assets.cjs`，检查并提交生成的 `godot/rules.txt` 与 `godot/rules-dev.txt`。正式版不包含开发者规则。
- Mac 构建需要 Xcode 命令行工具、Node.js、Godot 及匹配的导出模板。默认使用 `/Applications/Godot.app/Contents/MacOS/Godot`，可用环境变量 `GD` 指向其他安装位置，`OUT` 指定产物目录。使用专用输出目录，脚本会同步替换同名构建产物。
- 执行 `bash tools/godot/build.sh` 只打包正式版 Mac 应用。加 `--all` 同时构建两版 Mac 和 Web。Mac 产物通过签名与无存档冒烟测试后才会写到输出目录。
- 数字与牌面点数使用 Fraunces，科学计数法的 `e` 由随包的思源宋体补齐。更改文字或符号后，用 `.venv/bin/python tools/godot/fonts.py --check`（需装有 `fonttools`）检查两套字重。需要补字时，执行 `.venv/bin/python tools/godot/fonts.py ~/Library/Fonts`，该目录需包含思源宋体 SC 的 SemiBold 和 Heavy 原始 OTF。
- Web 导出需要 HTTP 服务。可在根目录运行 `python3 -m http.server 8774 --bind 127.0.0.1 --directory build/godot`，访问 [正式版](http://127.0.0.1:8774/web/) 或 [开发者版](http://127.0.0.1:8774/web-developer/)。

## 验收

```sh
node --test tests/engine.cjs tests/godot.cjs tests/editions.cjs
bash tools/godot/build.sh --all
node tests/godot-web.cjs
CRATE_ONLY=1 node tests/godot-web.cjs
YARD_ONLY=1 node tests/godot-web.cjs
```

三项 Web 测试需要 Playwright 和 Chrome。浏览器测试使用临时会话验证触摸、取消、购物、升级、离港及同源存档隔离。远洋箱用例验证免费揭晓、扣款和重复领取限制。

船坞的「改牌」按花色和点数展示实体牌面。点牌只进入操作，向上滑可浏览牌库。移除和改变点数等会先展示结果，确认后才执行；返回时保留翻到的位置。船坞回归使用隔离存档，覆盖选牌滚动与取消、扣费和刷新恢复。
