# 夜航牌局 · Godot 4.6.3

## 选择版本

| 版本 | Mac 应用 | 网页目录 | 存档 |
| --- | --- | --- | --- |
| 正式版 | `build/godot/夜航牌局.app` | `build/godot/web/` | 沿用原来的 `voyage.json` |
| 开发者版 | `build/godot/夜航牌局开发者版.app` | `build/godot/web-developer/` | 独立的 `developer-voyage.json` |

正式版继续正常航程。进港直接打开 **货架**，可买船具、镀层、航令和远洋箱。点商品图案查看效果，只有点购买操作才结算。切到 **船坞** 升级牌型、改牌、升级船体或购买许可；**船具管理** 管理当前装备，底部 **选择航线** 离港。满槽换装事先显示余额和镀层损失。船坞确认前不会扣钱。

开发者版顶部有 **开发**，可进入 **全船具试装** 或 **计分演示**。试装可按名称、效果、品质和流派搜索 120 件船具，在开发者航程中免费装卸，不计作出售；仍受槽位与既有规则限制。计分演示提供普通 10 分、五船具连锁与 166 步长连锁，固定环境、不写存档、不计成就，退出后返回开发者航程。在五船具演示中，先弃两张 10 和一张 7，再选三张 5 与两张 K；搭配乘风可得 28,889,304 分。

Mac 版内置规则程序，无需安装 Godot 或 Node.js；应用使用临时签名，未做 Apple 公证。两版的 Mac 包标识与存档文件独立。旧网页 3.4 的进度不会自动迁移。网页应分别部署到各自目录，全部资源一起提供；服务器应把 `.wasm` 作为 `application/wasm` 返回。不能直接双击 Godot 的 `index.html`（浏览器会拦截 `file://` 的资源请求）。本机可在项目根目录运行 `python3 -m http.server 8774 --bind 127.0.0.1 --directory build/godot`，再访问 `http://127.0.0.1:8774/web/` 或 `/web-developer/`。首次交互后浏览器才允许声音。

## 操作和计分

- 键盘 1～0 选牌，空格出牌或跳过，D 弃牌，B 乘风，Esc 返回。右上「设置」控制音效、环境声、快速计分和减少动态。
- 金色勾为计分，蓝色横线只出牌。不改变得分规则；数字随每步累加，海浪随得分抬升。高倍率才会触发一次局部闪电，普通出牌不闪屏。
- 长链合并同一对象的连续重复演出。规则执行和上手复盘保留全部步骤。

## 工程、导出、验收

用 Godot 4.6.3 打开 `godot/project.godot`，主场景为 `main.tscn`，编辑器预览默认为正式版。Mac 使用 JavaScriptCore，Web 使用 JavaScriptBridge。Godot 负责输入、绘制、音频和动画。规则文件由 `tools/godot/assets.cjs` 生成，不要手改；正式版从 `dist/fleet.js` 生成，开发者版从带试装能力的 `dist-dev/fleet.js` 生成。正式导出不含开发者规则文件。

现有 `tools/godot/build.sh` 仍依赖旧 HTML 版的 `dist/fleet.js` 等源文件。若 `dist/` 与 `dist-dev/` 已指向 Godot 导出，请在新的构建工作区引用保留的旧 HTML 源，不要覆盖当前发布目录。构建输出为两套 Mac 应用与未压缩的 Web 目录，不生成 ZIP。Mac 需要 Xcode 命令行工具、Node.js、Godot 与对应版本的 Mac/Web 导出模板。中文字体已打包，文字变化后可用装有 fonttools 的 Python 运行 `python3 tools/godot/fonts.py ~/Library/Fonts` 更新子集。素材来源与许可见 `godot/CREDITS.txt`。

`node --test tests/engine.cjs tests/godot.cjs` 检查规则一致性、开发者隔离、商店分类和完整航程。构建脚本会执行两版导出应用的无存档冒烟。运行 `node tests/godot-web.cjs` 在 Chrome 测试触屏、购物、升级、正式和开发者同源存档隔离。开发者应用支持 `--write-movie take.avi --fixed-fps 60 --quit-after 738 -- --demo` 录制独立演出，不写开发者或正式存档。
