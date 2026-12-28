# 在做

常驻桌面角落的小条，显示你正在做哪件事。鼠标移上去展开全部，点一件就切换。时间自动记录，在日历里回看。Mac 和 Windows 通用，数据只存在本机。

## 怎么用

- 小条：鼠标移上去展开，点一件事就切换。按住可以拖到屏幕任何位置，靠近边缘会对齐。
- 展开后点“＋”直接加一件事，可以连着加；鼠标移到某一行，点右边的 × 移除，6 秒内可以撤销。
- 风格有四种：代码、像素、Apple、稿纸。在展开的面板、大窗口左下角、菜单栏（托盘）图标里都能换，记录不受影响。
- 电脑合上或关掉超过 10 分钟，回来时小条会问刚才在做什么，点一件就补上。原本就在空闲时不会问。
- 日历（日、周、月）：点一段可以改成别的事，或直接输入起止时间，精确到秒；拖上下边缘改时间，相接的那段会跟着动；在空白处拖出一段可以补记；Ctrl/⌘+Z 撤销；按住 Ctrl/⌘ 滚动放大时间刻度。
- 统计（日、周、月、年）：点排行里的一件事，整页只看这件事；点柱子进到那一天或那个月。
- 左侧列表：点击切换，上下拖调整顺序，右键改名、换颜色或移除（移除后记录保留）。
- 所有时间按秒记录。切换后 3 秒内又改，视为点错，不留记录。

## 安装

到仓库的 Actions 页，打开最新一次成功的“编译和检查”，在最下面下载 `mac` 或 `win-setup`（需要登录 GitHub）。

- Mac（Apple 芯片，13.3 以上）：解压后拖进“应用程序”。没有付费签名，第一次打开会被拦，到“系统设置 → 隐私与安全性”点“仍要打开”。
- Windows 10 / 11：运行安装程序，提示时点“更多信息 → 仍要运行”。

记录存在本机：Mac 是 `~/Library/Application Support/在做/data.json`，Windows 是 `%APPDATA%\在做\data.json`。

## 开发

需要 [Rust](https://rustup.rs) 和 Node。界面用系统自带的网页内核（Mac 是 WebKit，Windows 是 WebView2），外壳是 Tauri，所以整个软件只有 6 MB 左右。

    npm install
    npm start        # 运行
    npm test         # 测试记录逻辑
    npm run dist     # 打包

- `src/store.js`：记录逻辑，不依赖界面。
- `src/host.js`：数据的唯一主人，读档、存档、执行操作；跟着小条窗口一直开着。`src/api.js`：界面和外壳之间的桥。
- `src/bar.*`：角落小条。`src/main.html`、`main.css`、`calendar.js`：日历窗口。`stats.*`：统计页。
- `src/themes.js`：四种风格的尺寸；颜色和字体在 `base.css`，大窗口的外观在 `skins.css`。加一种风格就改这三处和 `bar.css`。
- `src-tauri/src/bar.rs`：小条的位置、鼠标、拖动。`platform.rs`：Mac 和 Windows 不同的部分。`main.rs`：存档、日历窗口、托盘。
- `src/fonts`：JetBrains Mono、Fusion Pixel、霞鹜文楷，都是 OFL 许可证。
- `test/e2e-*`：每次推送后在真的 Mac 和 Windows 上点一遍、截图，结果在 Actions 页。

MIT 许可证
