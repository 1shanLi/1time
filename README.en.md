<p align="center">
  <img src="docs/hero.svg" width="100%" alt="A running dot-matrix clock that started when you opened this page">
</p>

<h1 align="center">1time</h1>

<p align="center">A tiny bar in the corner of your screen that remembers everything you do.</p>

<p align="center"><a href="README.md">简体中文</a> · <b>English</b></p>

<p align="center">
  <a href="https://github.com/1shanLi/1time/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/1shanLi/1time/build.yml?branch=main&style=flat-square&label=build&labelColor=171a23&color=5bc8ae" alt="Build status"></a>
  <img src="https://img.shields.io/badge/macOS_13.3+-171a23?style=flat-square&logo=apple&logoColor=d5d9e4" alt="macOS 13.3 or later">
  <img src="https://img.shields.io/badge/Windows_10_/_11-171a23?style=flat-square" alt="Windows 10 / 11">
  <img src="https://img.shields.io/badge/Tauri_2-171a23?style=flat-square&logo=tauri&logoColor=e2c069" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Rust-171a23?style=flat-square&logo=rust&logoColor=e39a62" alt="Rust">
  <a href="LICENSE"><img src="https://img.shields.io/badge/MIT-171a23?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#why">Why</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#four-styles">Styles</a> ·
  <a href="#calendar">Calendar</a> ·
  <a href="#stats">Stats</a> ·
  <a href="#install"><b>Install</b></a> ·
  <a href="#your-data-is-one-file">Data</a> ·
  <a href="#under-the-hood">Under the hood</a>
</p>

<br>

<h2 align="center">Everyone treasures their life.<br>Few people treasure their time.</h2>

<br>

## Why

Life is made of time. Ask anyone about their life and they'll tell you it's precious. Ask where this afternoon went, and most of us can't say.

Hardly anyone wastes time on purpose. We just don't see it go. Spend money and you get a statement; spend time and nothing is left behind. After a full day you remember being busy, but not with what. It's hard to treasure something you can't see.

That's why 1time exists: **a statement for your time, so you can see where it went.**

The hard part of tracking time is doing it every day. If every switch means changing windows, filling in a form, and pressing start and stop, you'll give up within a week. So we set a few rules:

- **Always in sight.** It sits in the corner of the screen. One glance tells you what you're doing and for how long.
- **One click to log.** Moving on to something else? Click its name. The last thing stops, the next one starts.
- **Forgetting is fine.** Stepped away, missed something, clicked the wrong one: all quick to fix.
- **It records, it doesn't judge.** No goals, no streaks, no scores. You look, you decide.
- **It's yours alone.** Everything stays on your computer. Nothing is uploaded, and there's no sign-up.

The clock at the top of this page started when you opened it. Every second was going by like that anyway. 1time just makes it visible.

## How it works

Most of the time it's a very small bar showing what you're doing and how long you've been at it. Move the mouse over it and it opens into a list; move away and it folds back. It never interrupts you, and the window you're typing in never loses focus.

### Switch

When you start something else, click its name. The old one stops and the new one counts from zero. Today's total for each thing sits next to its name, and the coloured strip at the top is your day so far.

<img src="docs/switch-en.webp" width="100%" alt="The mouse moves to the bar in the corner, the list opens, Reading papers is clicked, then Writing docs, and the bar folds back">

### Do several things at once

Reading a paper while a build runs, writing notes during a meeting: that's normal. Click “Also do” on a row and it joins in. Click “Stop” when it's done, and the others keep going.

Each thing gets its full length, but the day's total only counts time that really passed. Three things at once for an hour is still one hour.

<img src="docs/together-en.webp" width="100%" alt="Running builds and Reading papers are added alongside Coding, then Running builds is stopped while the other two keep counting">

### Add something on the spot

There's no list to plan in advance. When something new comes up, click `＋`, type a name, press Enter, then click it to start. Things you no longer do can be taken off the list, and their history stays.

<img src="docs/add-en.webp" width="100%" alt="The plus button is clicked, Practice guitar is typed in, and clicking it starts the clock">

### Step away, fill it in later

You go to a meeting or to lunch and close the laptop, and time keeps moving. If the computer was asleep or off for more than 10 minutes, the bar asks “What were you doing?” when you're back. One click fills the gap. It won't guess for you, and it won't quietly add that time to whatever you did before. If you had something planned for that time, it's logged as planned instead.

<img src="docs/back-en.webp" width="100%" alt="Back at the computer, the bar asks what you were doing, and clicking Meetings fills in the time away">

## Four styles

Something that stays on your screen all day should be something you like looking at. So the same bar comes in four styles. Click “Style” to switch at any time; your records don't change.

<img src="docs/themes-en.webp" width="100%" alt="The four styles from left to right, Code, Pixel, Apple and Paper, opening, switching, running two things at once and folding back in sync">

From left to right:

- **Code**: terminal colours, a big dot-matrix clock, and a `*` in front of what you're doing. For people who live in an editor.
- **Pixel**: a small building where each thing is a floor. The lift stops, the lights come on, and someone gets to work. The rooftop is for doing nothing.
- **Apple**: round corners, plenty of space, quiet. Follows the system's light and dark mode.
- **Paper**: a handwritten list on ruled paper, with what you're doing circled in red.

## Calendar

The bar is for now; the calendar is for what's behind you, and for planning what's next. Open it and the whole day is on one page with no scrolling. Weeks and months fit on one page too. Early hours with nothing logged fold into a thin strip to give the day more room; click it to unfold.

Records are never perfect, so fixing them has to be fast: drag an edge to change the time. Click an empty spot and the whole gap is selected, so you just pick what it was; drag instead to set the length yourself. Click an entry to change what it was, or nudge its times 5 minutes with − and +. Made a mistake? One click to undo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/calendar-dark-en.webp">
  <img src="docs/calendar-en.webp" width="100%" alt="A meeting is dragged longer, a workout is added by dragging across an empty spot and then undone, followed by the week, month and stats pages">
</picture>

### Plan it, and it switches by itself

Drag across a time that hasn't come yet, today or any later day, and pick something. That's a plan. Plans are drawn as dashed boxes and don't count until they happen.

When the time comes, 1time switches for you. The bar in the corner slowly opens into a softly glowing card and tells you what's on now. Click “Not yet” and it's as if nothing happened. It stops at the end time by itself; if you're not done, click “A bit longer”. It never takes focus from what you're typing.

## Stats

A statement is only useful if it tells you something. Look at a week, a month or a year, and get answers to a few simple questions: where the time went, whether it's more or less than last time, which hours you're usually at work, and what you meant to do but never touched.

Click one thing and the whole page is about it. The year view ends with a grid of small squares, one for each day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/stats-dark-en.webp">
  <img src="docs/stats-en.webp" width="100%" alt="A year of stats: where the time went, time per month, time of day, and a grid with a square for every day">
</picture>

## Install

<p>
  <a href="https://github.com/1shanLi/1time/releases/latest/download/1time-Mac.zip"><img src="https://img.shields.io/badge/Download_for_Mac-171a23?style=for-the-badge&logo=apple&logoColor=white" alt="Download for Mac"></a>
  <a href="https://github.com/1shanLi/1time/releases/latest/download/1time-Windows-Setup.exe"><img src="https://img.shields.io/badge/Download_for_Windows-5bc8ae?style=for-the-badge" alt="Download for Windows"></a>
</p>

The download starts right away, no account needed. Every version is on the [releases page](https://github.com/1shanLi/1time/releases).

| System | How |
|:--|:--|
| macOS 13.3+, Apple silicon | Unzip `1time-Mac.zip`, drag 1time into Applications, open it |
| Windows 10 / 11 | Run `1time-Windows-Setup.exe` |

> [!NOTE]
> 1time isn't signed with a paid certificate, so the system will stop it the first time.
> On a Mac, go to System Settings → Privacy & Security and click **Open Anyway**. On Windows, click **More info → Run anyway**.

<details>
<summary><b>Or build it yourself</b></summary>

<br>

You'll need [Rust](https://rustup.rs) and [Node](https://nodejs.org).

```sh
git clone https://github.com/1shanLi/1time && cd 1time
npm install
npm start          # run it
npm test           # test the record keeping
npm run dist       # package it
```

</details>

## Handy moves

| To | Do this |
|:--|:--|
| Move to another corner | Drag the bar; it snaps to the edge |
| Take something off the list | Click the `×` on its row; you have 6 seconds to undo |
| Zoom into the calendar | Pinch, or <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + scroll |
| Go back and forward | <kbd>←</kbd> <kbd>→</kbd> |
| Undo | <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>Z</kbd> |
| Change the language (English / 中文) | Menu bar or tray icon → Language |

<details>
<summary><b>How time is counted</b></summary>

<br>

- Each thing gets its full length. “Total” is time that really passed, so overlapping things count once.
- Records are exact to the second but shown in minutes. Hover over an entry to see the seconds.
- Switch again within 3 seconds and it's treated as a misclick. Nothing is logged.
- Idle time isn't drawn or counted. If you were idle when you left, it won't ask when you're back.
- When a plan starts, anything you started by hand stops. Plans that overlap run at once. If the computer was closed at the time, the plan is filled in when you're back, and you can undo it.
- Taking something off the list keeps its history. Its plans are put away too, and come back when you put it back.

</details>

## Your data is one file

What you do all day is private. So 1time has no account, no cloud and no tracking, and the app itself never goes online. Everything it knows is in one JSON file on your computer. You can read it, copy it, or delete it whenever you like.

```jsonc
// macOS    ~/Library/Application Support/1time/data.json
// Windows  %APPDATA%\1time\data.json
{
  "version": 2,
  "activities": [{ "id": "a1", "name": "Coding", "color": 3 }],
  // start and end of each entry, in milliseconds
  "sessions": [{ "id": "a1", "s": 1797613680000, "e": 1797619920000 }],
  // what's running now, possibly several
  "live": [{ "id": "a1", "s": 1797636480000 }]
}
```

Query it any way you want. For example, total hours for each thing:

```sh
jq -r '(.activities | map({(.id): .name}) | add) as $name
  | .sessions | group_by(.id)
  | map({n: $name[.[0].id], h: (map(.e - .s) | add / 36e5)}) | sort_by(-.h)[]
  | "\(.h | round) h\t\(.n)"' ~/Library/Application\ Support/1time/data.json
```

## Under the hood

Something that's open all day shouldn't be a burden. The shell is written in Rust. The interface is plain JavaScript with no framework and no bundler, running in the web engine your system already has. Installed on a Mac, it takes about 6 MB.

<img src="docs/architecture-en.svg" width="100%" alt="Architecture: bar.rs passes the mouse to bar.js; bar.js and calendar.js send actions to host.js, the only place that can change data; host.js works out the records with store.js, and main.rs saves them to data.json">

The bar and the calendar are two windows, but only one place can change the data, so they always agree. A few details we cared about:

- **It never steals focus.** The bar is a panel that doesn't activate, so the window you're typing in stays active while you click.
- **It keeps up with fast screens.** The Mac web engine normally holds animation to about 60 fps. We lifted that limit, and it measured 120 fps on a 120 Hz display.
- **It never saves half a file.** It writes a temporary file, makes sure it has reached the disk, swaps it in whole, and keeps a daily backup.
- **It's clicked through on real systems.** On every push, a Mac and a Windows machine on GitHub open the app, move the mouse, click, type and drag, then check the screenshots.

<details>
<summary><b>What each file does</b></summary>

<br>

| File | What it does |
|:--|:--|
| `src/store.js` | Record keeping, no interface; the tests target this |
| `src/host.js` | Loads, saves and carries out actions; stays open with the bar |
| `src/api.js` | The bridge between the interface and the shell |
| `src/i18n.js` | English and Chinese text |
| `src/bar.*` | The corner bar |
| `src/main.html` `main.css` `calendar.js` | The calendar window |
| `src/stats.*` | Stats |
| `src/themes.js` `base.css` `skins.css` | Sizes, colours and looks of the four styles. To add one, change these three and `bar.css` |
| `src-tauri/src/bar.rs` | Position, mouse and dragging of the bar |
| `src-tauri/src/main.rs` | Saving, the calendar window, the tray |
| `src-tauri/src/platform.rs` | Where Mac and Windows differ |
| `test/e2e-*` | Clicks through the app on real systems and takes screenshots |
| `test/setup-win.ps1` | Tries installing, upgrading and uninstalling on Windows |

</details>

## License

The code is [MIT](LICENSE). The fonts are [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), [Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font) and [LXGW WenKai](https://github.com/lxgw/LxgwWenKai), all under the [OFL](src/fonts/OFL.txt).

<p align="center"><sub>Scroll back up and see how long you've been on this page.</sub></p>
