<p align="center">
  <img src="docs/hero.svg" width="100%" alt="一个正在走的点阵计时器，从你打开这一页开始">
</p>

<h1 align="center">1time</h1>

<p align="center">角落里的一根小条，记着你正在做的每一件事。</p>

<p align="center"><b>简体中文</b> · <a href="README.en.md">English</a></p>

<p align="center">
  <a href="https://github.com/1shanLi/1time/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/1shanLi/1time/build.yml?branch=main&style=flat-square&label=build&labelColor=171a23&color=5bc8ae" alt="编译状态"></a>
  <img src="https://img.shields.io/badge/macOS_13.3+-171a23?style=flat-square&logo=apple&logoColor=d5d9e4" alt="macOS 13.3 以上">
  <img src="https://img.shields.io/badge/Windows_10_/_11-171a23?style=flat-square" alt="Windows 10 / 11">
  <img src="https://img.shields.io/badge/Tauri_2-171a23?style=flat-square&logo=tauri&logoColor=e2c069" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Rust-171a23?style=flat-square&logo=rust&logoColor=e39a62" alt="Rust">
  <a href="LICENSE"><img src="https://img.shields.io/badge/MIT-171a23?style=flat-square" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="#为什么做这个">为什么</a> ·
  <a href="#它怎么用">怎么用</a> ·
  <a href="#四种风格">风格</a> ·
  <a href="#日历">日历</a> ·
  <a href="#统计">统计</a> ·
  <a href="#安装"><b>安装</b></a> ·
  <a href="#你的数据就是一个文件">数据</a> ·
  <a href="#怎么搭的">架构</a>
</p>

<br>

<h2 align="center">没有人不珍爱自己的生命，<br>却很少有人珍惜自己的时间。</h2>

<br>

## 为什么做这个

生命就是由时间组成的。可说到生命，人人都知道要珍惜；说到时间，一个下午没了，往往连它去了哪都说不上来。

很少有人是存心浪费时间的，更多时候只是没看见。钱花出去有账单，时间花出去什么也不留下。忙了一整天，晚上回头想，只记得很忙，想不起忙了什么。看不见的东西，很难谈得上珍惜。

1time 就是这么来的：**给时间也留一份账单，让你看见它去了哪。**

记录时间，难在天天记。要是每换一件事都得切窗口、填表、点开始再点结束，没几天就不想记了。所以我们给它定了几条规矩：

- **一直看得见。** 它就待在屏幕角落，抬眼就知道自己在做什么、做了多久。
- **记一笔只要点一下。** 换事情的时候点一下名字，上一件自动结束，下一件自动开始。
- **忘了也没关系。** 离开过、漏记了、点错了，都能很快补回来。
- **只记录，不评判。** 没有目标，没有打卡，也不给你打分。时间怎么花，你自己看了自己定。
- **只属于你。** 记录存在你自己的电脑里，不上传，不用注册。

页面最上面那个钟，从你打开这一页就开始走了。每一秒本来就在这样过去，1time 只是让它看得见。

## 它怎么用

平时，它是一根很小的条，写着你正在做的事和已经做了多久。鼠标移上去，它展开成一张清单；移开，又缩回去。整个过程不会打断你手上的事，正在打字的窗口也不会失去焦点。

### 换一件事

开始做另一件事时，点它的名字就行。原来那件会停下，新的一件从零开始计时。今天每件事花了多久，都写在名字后面；最上面那条彩色的带子，是你今天到现在的样子。

<img src="docs/switch.webp" width="100%" alt="鼠标移到角落的小条上，展开清单，先点“看论文”，再点“写文档”，移开后小条缩回">

### 几件事一起做

一边等编译一边看论文，一边开会一边写文档，都很平常。点那一行的“同时做”，它就加进来一起计时；做完了点“停下”，其他的不受影响。

每件事都记自己的全长，但一天的总时间只按实际过去的算，不会因为同时做了三件事，就把一小时算成三小时。

<img src="docs/together.webp" width="100%" alt="写代码的同时加上跑编译和看论文，再停下跑编译，剩下两件继续计时">

### 随手加一件

清单不用事先规划。突然开始做一件新的事，点 `＋`，写下名字，按回车，再点它就开始了。不再做的可以从清单里移走，以前的记录还会留着。

<img src="docs/add.webp" width="100%" alt="点加号，输入“练吉他”，回车后点它开始计时">

### 离开了，回来补一句

去开会、去吃饭，电脑合上了，时间还在走。合上或关掉超过 10 分钟，回来时小条会问一句“刚才在做什么？”，点一下，那段空白就补上了。它不会替你猜，也不会悄悄把这段时间算进上一件事里。那段时间要是早就安排好了，就按安排记，不再问。

<img src="docs/back.webp" width="100%" alt="回来后小条询问刚才在做什么，点“开会”补上离开的那段">

## 四种风格

一个整天待在屏幕上的东西，应该是你愿意看见的样子。所以同一根小条做了四种风格，点“风格”随时换，记录不受影响。

<img src="docs/themes.webp" width="100%" alt="四种风格从左到右：代码、像素、Apple、稿纸，同步演示展开、切换、同时做两件、收起">

从左到右：

- **代码**：终端的配色，点阵的大钟，正在做的那件前面有个 `*`。适合本来就整天对着编辑器的人。
- **像素**：一栋小楼，每件事是一层。电梯开到哪层，哪层就亮灯，里面有个小人在忙。最顶上是天台，留给空闲的时候。
- **Apple**：圆角，留白，安安静静，跟着系统的深浅色走。
- **稿纸**：横格纸上的一张手写清单，正在做的那件用红笔圈出来。

## 日历

小条管的是现在，日历管的是过去，也能安排接下来。打开它，一整天都在一页里，不用上下滚动；换成周、换成月，也都是一眼看全。没有记录的凌晨会收成一条，地方留给白天，点一下就能展开。

记录难免有错，所以改起来要快：拖一段的边缘就能改时间；点一下空白，那段空当就整个选上了，挑一件事就补好，想自己定长短就拖一下；点开一段可以换成别的事，也可以按 − 和 + 一次挪 5 分钟。改错了，点一下撤销。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/calendar-dark.webp">
  <img src="docs/calendar.webp" width="100%" alt="演示：在日历里拖长一段会议，在空白处拖出一段补记“健身”，点撤销，再依次切到周、月、统计">
</picture>

### 先排好，到点自动换

在今天还没到的时间，或者以后的某一天里拖一段，选一件事，就排好了。安排画成虚线框，没到点之前不算用时。

到点以后，1time 会自动换成这件事，角落里的小条会慢慢展开成一张卡片，带一点柔光，告诉你换成了什么。不想换，点“先不换”，就当没发生过；到了结束时间会自动停下，还没做完就点“再做一会儿”。它不抢焦点，你打的字不会断。

## 统计

账单要能看出点什么才有用。统计可以按周、按月、按年看，回答几个简单的问题：时间花在了哪，比上一段多了还是少了，一天里哪几个小时最常做事，哪件想做的事其实一直没碰。

点其中一件，整页就只看它。按年看，最下面还有一整年的小格子，一格是一天。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/stats-dark.webp">
  <img src="docs/stats.webp" width="100%" alt="按年的统计：时间花在哪、每个月的时间、在几点做事，以及一年里每一天的格子图">
</picture>

## 安装

<p>
  <a href="https://github.com/1shanLi/1time/releases/latest/download/1time-Mac.zip"><img src="https://img.shields.io/badge/下载_Mac_版-171a23?style=for-the-badge&logo=apple&logoColor=white" alt="下载 Mac 版"></a>
  <a href="https://github.com/1shanLi/1time/releases/latest/download/1time-Windows-Setup.exe"><img src="https://img.shields.io/badge/下载_Windows_版-5bc8ae?style=for-the-badge" alt="下载 Windows 版"></a>
</p>

点一下就开始下载，不用登录。各个版本都在[发布页](https://github.com/1shanLi/1time/releases)。

| 系统 | 装法 |
|:--|:--|
| macOS 13.3+，Apple 芯片 | 解压 `1time-Mac.zip`，把 1time 拖进“应用程序”，打开 |
| Windows 10 / 11 | 运行 `1time-Windows-Setup.exe` |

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

## 快捷操作

| 想做什么 | 怎么做 |
|:--|:--|
| 换个角落 | 按住小条拖走，靠近边缘会自己贴齐 |
| 从清单里移走一件 | 点那一行的 `×`，6 秒内能撤销 |
| 把日历放大看细处 | 两指捏合，或 <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + 滚轮 |
| 往前、往后翻 | <kbd>←</kbd> <kbd>→</kbd> |
| 撤销 | <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>Z</kbd> |
| 换语言（中文 / English） | 菜单栏或托盘图标 → 语言 |

<details>
<summary><b>时间是怎么算的</b></summary>

<br>

- 每件事各记各的全长。“一共”是实际过去的时间，同时做几件只算一次。
- 记录精确到秒，平时只显示到分钟。想看秒，把鼠标停在那一段上。
- 切换后 3 秒内又改，算点错了，不留记录。
- 空闲不画，也不统计。原本就在空闲时离开，回来不会问。
- 安排到点时，手动开始的那些会停下；两个安排重叠，就是同时做。到点时电脑合着，回来会按安排补上，也能撤销。
- 从列表里移除一件事，它的记录还在；安排先收起来，放回来就接着有效。

</details>

## 你的数据就是一个文件

一个人每天在做什么，是很私人的事。所以 1time 没有账号，没有云，也没有埋点，软件本身从不联网。全部记录就是你电脑里的一个 JSON 文件，看得懂，拷得走，随时可以删。

```jsonc
// macOS    ~/Library/Application Support/1time/data.json
// Windows  %APPDATA%\1time\data.json
{
  "version": 2,
  "activities": [{ "id": "a1", "name": "写代码", "color": 3 }],
  // 每一段的起止，毫秒
  "sessions": [{ "id": "a1", "s": 1797613680000, "e": 1797619920000 }],
  // 正在做的，可以有好几件
  "live": [{ "id": "a1", "s": 1797636480000 }]
}
```

想怎么查就怎么查。比如算一算每件事一共花了多少小时：

```sh
jq -r '(.activities | map({(.id): .name}) | add) as $name
  | .sessions | group_by(.id)
  | map({n: $name[.[0].id], h: (map(.e - .s) | add / 36e5)}) | sort_by(-.h)[]
  | "\(.h | round) h\t\(.n)"' ~/Library/Application\ Support/1time/data.json
```

## 怎么搭的

一个整天开着的软件，自己不该成为负担。它的外壳用 Rust 写，界面是不带框架、不用打包的原生 JS，直接跑在系统自带的网页内核里。Mac 版装好以后只有 6 MB 左右。

<img src="docs/architecture.svg" width="100%" alt="架构：bar.rs 把鼠标交给 bar.js；bar.js 和 calendar.js 把操作交给 host.js，只有它能改数据；host.js 用 store.js 算记录，再由 main.rs 存进 data.json">

小条和日历是两个窗口，但能改数据的只有一个地方，所以两边永远对得上。几个花了心思的细节：

- **不抢焦点。** 小条是一块不会激活的面板，点它的时候，你正在打字的窗口还是活动的。
- **跟得上高刷屏。** Mac 的网页内核默认把动画限在 60 帧左右，这里把它解开了，120 Hz 的屏幕上实测能跑到 120 帧。
- **不会存到一半。** 先写临时文件，确认进了硬盘再整个替换，另外每天留一份备份。
- **真机点一遍。** 每次推送，GitHub 上的 Mac 和 Windows 都会真的打开软件，移鼠标、点击、打字、拖动，再截图检查。

<details>
<summary><b>每个文件管什么</b></summary>

<br>

| 文件 | 管什么 |
|:--|:--|
| `src/store.js` | 记录逻辑，不碰界面，测试都冲着它 |
| `src/host.js` | 读档、存档、执行操作，跟着小条一直开着 |
| `src/api.js` | 界面和外壳之间的桥 |
| `src/i18n.js` | 中英两种文字 |
| `src/bar.*` | 角落小条 |
| `src/main.html` `main.css` `calendar.js` | 日历窗口 |
| `src/stats.*` | 统计 |
| `src/themes.js` `base.css` `skins.css` | 四种风格的尺寸、颜色和外观。加一种就改这三个和 `bar.css` |
| `src-tauri/src/bar.rs` | 小条的位置、鼠标、拖动 |
| `src-tauri/src/main.rs` | 存档、日历窗口、托盘 |
| `src-tauri/src/platform.rs` | Mac 和 Windows 不同的部分 |
| `test/e2e-*` | 在真机上点一遍、截图 |
| `test/setup-win.ps1` | 在 Windows 上试安装、升级、卸载 |

</details>

## 许可证

代码用 [MIT](LICENSE)。字体是 [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono)、[Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font) 和[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)，都用 [OFL](src/fonts/OFL.txt)。

<p align="center"><sub>往上翻，看看你在这一页花了多久。</sub></p>
