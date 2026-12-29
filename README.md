<p align="center">
  <img src="docs/hero.svg" width="100%" alt="在做：角落里的一根小条，记着你正在做的每一件事。画面里的点阵计时器从你打开这一页开始走。">
</p>

<p align="center">
  <a href="https://github.com/1shanLi/1time/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/1shanLi/1time/build.yml?branch=main&style=flat-square&label=build&labelColor=171a23&color=5bc8ae" alt="编译状态"></a>
  <img src="https://img.shields.io/badge/macOS_13.3+-171a23?style=flat-square&logo=apple&logoColor=d5d9e4" alt="macOS 13.3 以上">
  <img src="https://img.shields.io/badge/Windows_10_/_11-171a23?style=flat-square" alt="Windows 10 / 11">
  <img src="https://img.shields.io/badge/Tauri_2-171a23?style=flat-square&logo=tauri&logoColor=e2c069" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Rust-171a23?style=flat-square&logo=rust&logoColor=e39a62" alt="Rust">
  <a href="LICENSE"><img src="https://img.shields.io/badge/MIT-171a23?style=flat-square" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="#安装"><b>安装</b></a> ·
  <a href="#四种风格同一根小条">风格</a> ·
  <a href="#日历">日历</a> ·
  <a href="#统计">统计</a> ·
  <a href="#你的数据就是一个文件">数据</a> ·
  <a href="#怎么搭的">架构</a>
</p>

<br>

<img src="docs/demo.webp" width="100%" alt="演示：鼠标移到屏幕角落的小条上，面板展开；点“看论文”换成只做它；点“跑编译”那行的“同时做”，两件一起计时；点加号，打字新增“给 README 录动图”；鼠标移开，小条缩回去">

<table>
  <tr>
    <td align="center" width="25%"><h3>5.9 MB</h3><sub>装好以后，Mac 版</sub></td>
    <td align="center" width="25%"><h3>120 fps</h3><sub>高刷屏上的展开和收起</sub></td>
    <td align="center" width="25%"><h3>0</h3><sub>个前端框架、账号、联网请求</sub></td>
    <td align="center" width="25%"><h3>1</h3><sub>个 JSON 文件，装下全部记录</sub></td>
  </tr>
</table>

## 四种风格，同一根小条

<img src="docs/themes.webp" width="100%" alt="代码、像素、Apple、稿纸四种风格并排，同步演示展开、切换、同时做两件、收起">

<table>
  <tr>
    <td width="25%" valign="top"><b>代码</b><br><sub>终端配色，点阵大钟，正在做的前面有个 <code>*</code></sub></td>
    <td width="25%" valign="top"><b>像素</b><br><sub>每件事是一层楼，电梯开到哪层，哪层就亮灯</sub></td>
    <td width="25%" valign="top"><b>Apple</b><br><sub>圆角、留白，跟着系统深浅色走</sub></td>
    <td width="25%" valign="top"><b>稿纸</b><br><sub>横格纸上写字，红笔圈出正在做的</sub></td>
  </tr>
</table>

## 日历

拖出一段就是补记，拖边缘就是改时间，改错了点撤销。日、周、月都是一页看全。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/calendar-dark.webp">
  <img src="docs/calendar.webp" width="100%" alt="演示：在日历里拖长一段会议，在空白处拖出一段补记“健身”，点撤销，再依次切到周、月、统计">
</picture>

## 统计

时间花在哪，比上一段多了还是少了，哪件事一直没碰。点一件，整页就只看它。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/stats-dark.webp">
  <img src="docs/stats.webp" width="100%" alt="按年的统计：时间花在哪、每个月的时间、在几点做事，以及一年里每一天的格子图">
</picture>

## 安装

<p>
  <a href="https://github.com/1shanLi/1time/actions/workflows/build.yml?query=branch%3Amain+is%3Asuccess"><img src="https://img.shields.io/badge/下载_Mac_版-171a23?style=for-the-badge&logo=apple&logoColor=white" alt="下载 Mac 版"></a>
  <a href="https://github.com/1shanLi/1time/actions/workflows/build.yml?query=branch%3Amain+is%3Asuccess"><img src="https://img.shields.io/badge/下载_Windows_版-5bc8ae?style=for-the-badge" alt="下载 Windows 版"></a>
</p>

登录 GitHub，打开列表里最上面那次，拉到底下载：

| 系统 | 下载 | 然后 |
|:--|:--|:--|
| macOS 13.3+，Apple 芯片 | `mac` | 解压，拖进“应用程序” |
| Windows 10 / 11 | `win-setup` | 解压，运行安装程序 |

> [!NOTE]
> 没有买签名证书，第一次打开会被系统拦下。
> Mac 到“系统设置 → 隐私与安全性”点**仍要打开**，Windows 点**更多信息 → 仍要运行**。

<details>
<summary><b>或者自己编译</b></summary>

<br>

需要 [Rust](https://rustup.rs) 和 [Node](https://nodejs.org)。

```sh
git clone https://github.com/1shanLi/1time && cd 1time
npm install
npm start          # 直接跑起来
npm test           # 测记录逻辑
npm run dist       # 打包
```

</details>

## 上手

| 想做什么 | 怎么做 |
|:--|:--|
| 换一件事做 | 鼠标移到小条上，点名字 |
| 几件一起做 | 点那一行的“同时做”，不做了点“停下” |
| 加一件、删一件 | 点 `＋`；点那一行的 `×`，6 秒内能撤销 |
| 换个角落 | 按住小条拖走，靠近边缘会自己贴齐 |
| 忘了记 | 在日历空白处拖出一段 |
| 看细处 | 两指捏合，或 <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + 滚轮 |
| 往前、往后翻 | <kbd>←</kbd> <kbd>→</kbd> |
| 改错了 | <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>Z</kbd> |

合上电脑超过 10 分钟，回来时小条会问你刚才在做什么，点一下就补上。

<details>
<summary><b>时间是怎么算的</b></summary>

<br>

- 每件事各记各的全长。“一共”是实际过去的时间，同时做几件只算一次。
- 记录精确到秒，平时只显示到分钟。想看秒，把鼠标停在那一段上。
- 切换后 3 秒内又改，算点错了，不留记录。
- 空闲不画，也不统计。原本就在空闲时离开，回来不会问。
- 从列表里移除一件事，它的记录还在。

</details>

## 你的数据就是一个文件

没有账号，没有云，也没有埋点。页面的安全策略写死了只能跟本机的外壳说话。

```jsonc
// macOS    ~/Library/Application Support/在做/data.json
// Windows  %APPDATA%\在做\data.json
{
  "version": 2,
  "activities": [{ "id": "a1", "name": "写代码", "color": 3 }],
  // 每一段的起止，毫秒
  "sessions": [{ "id": "a1", "s": 1797613680000, "e": 1797619920000 }],
  // 正在做的，可以有好几件
  "live": [{ "id": "a1", "s": 1797636480000 }]
}
```

所以想怎么查就怎么查：

```sh
jq -r '(.activities | map({(.id): .name}) | add) as $name
  | .sessions | group_by(.id)
  | map({n: $name[.[0].id], h: (map(.e - .s) | add / 36e5)}) | sort_by(-.h)[]
  | "\(.h | round) h\t\(.n)"' ~/Library/Application\ Support/在做/data.json
```

## 怎么搭的

外壳是 Rust，界面是不带框架、不用打包的原生 JS，直接跑在系统自带的网页内核里，所以才这么小。

```mermaid
flowchart LR
  M(["鼠标"]) --> BR["<b>bar.rs</b><br>拖动、贴边"]
  BR --> B["<b>bar.js</b><br>角落小条"]
  B --> H["<b>host.js</b><br>唯一能改数据的地方"]
  C["<b>calendar.js</b><br>日历和统计"] <--> H
  H <--> S["<b>store.js</b><br>记录逻辑"]
  H --> R["<b>main.rs</b><br>存档"]
  R --> F[("data.json")]
```

几个有意思的地方：

- **不抢焦点。** 小条是一块不会激活的面板，点它的时候，你正在打字的窗口不会失去焦点。
- **不被锁在 60 帧。** Mac 的网页内核默认把动画限在 60 帧左右，这里把它解开了，跟着屏幕刷新率走。
- **不会存到一半。** 先写临时文件再整个替换，另外留一份备份。
- **真机点一遍。** 每次推送，GitHub 上的 Mac 和 Windows 都会真的打开软件，移鼠标、点击、打字、拖动，再截图检查。

<details>
<summary><b>每个文件管什么</b></summary>

<br>

| 文件 | 管什么 |
|:--|:--|
| `src/store.js` | 记录逻辑，不碰界面，测试都冲着它 |
| `src/host.js` | 读档、存档、执行操作，跟着小条一直开着 |
| `src/api.js` | 界面和外壳之间的桥 |
| `src/bar.*` | 角落小条 |
| `src/main.html` `main.css` `calendar.js` | 日历窗口 |
| `src/stats.*` | 统计 |
| `src/themes.js` `base.css` `skins.css` | 四种风格的尺寸、颜色和外观。加一种就改这三个和 `bar.css` |
| `src-tauri/src/bar.rs` | 小条的位置、鼠标、拖动 |
| `src-tauri/src/main.rs` | 存档、日历窗口、托盘 |
| `src-tauri/src/platform.rs` | Mac 和 Windows 不同的部分 |
| `test/e2e-*` | 在真机上点一遍、截图 |

</details>

## 许可证

代码用 [MIT](LICENSE)。字体是 [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono)、[Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font) 和[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)，都用 [OFL](src/fonts/OFL.txt)。

<p align="center"><sub>往上翻，看看你在这一页花了多久。</sub></p>
