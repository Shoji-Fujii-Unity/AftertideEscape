# AFTERTIDE — 廃墟リゾートからの脱出

> EN: **AFTERTIDE — Escape the Ruined Resort**
> ZH: **退潮之后 — 逃离废墟度假村**

A small point-and-click escape game set in an abandoned seaside resort. Explore eight locations, collect and combine items, solve the mechanisms left behind, and find your way out. Playable on PC and smartphone, with Japanese / English / Simplified Chinese UI, sound and music toggles, progressive hints, a tracked timer with a saved best time, and local save data.

> Looking for the solution? See [ANSWERS.md](ANSWERS.md).

---

## 日本語

### ゲームについて

「AFTERTIDE — 廃墟リゾートからの脱出」は、潮が引いたあとに取り残された廃墟のシーサイドリゾートを舞台にした脱出ゲームです。8つのロケーションを探索し、アイテムを拾って組み合わせ、残された仕掛けを解いて、外へ脱出することを目指します。

### 遊び方

- **PC:** マウスで画面内のオブジェクトをクリックします。
- **スマートフォン:** 画面に触れて操作します。
- **横向きで遊んでください。** 縦向きになった場合は、画面を回転させる案内が表示されます。

### 操作

- **インベントリ:** アイテムをタップ（クリック）で選択し、さらに対象のオブジェクトをタップすると使用・組み合わせできます。
- **テンキー:** 数字を入力して錠前やキーパッドを開きます。
- **ヒントボタン:** 行き詰まったらヒントを表示します。ヒントは段階的に（少しずつ具体的に）表示されます。

### サウンドとミュージック

- **Sound ON/OFF** で効果音を切り替えられます。
- **Music ON/OFF** でBGMを切り替えられます。

### 言語切り替え

画面の言語ボタンで **日本語 / English / 简体中文** をいつでも切り替えられます。

### セーブデータ

進行状況はブラウザの localStorage（キー: `aftertide.save.v1`）に自動保存されます。プレイ時間と最速記録（ベストタイム）も保存されます。

### 8つのロケーション

1. ビーチ（Beach）
2. ロビー（Lobby）
3. 客室（Guest Room）
4. レストラン（Restaurant）
5. プール（Pool）
6. 機械室（Machine Room）
7. ボートハウス（Boathouse）
8. 波止場のゲート（Harbor Gate）

### 起動方法

`index.html` をブラウザで開くだけです。Three.jsライブラリは `lib/` に同梱されているため、インターネット接続やCDNからの取得は不要です。

### 特徴

- 8つのロケーションと約20の仕掛け
- アイテムの収集・組み合わせ
- 段階的なヒントシステム
- 効果音・BGMの個別切り替え
- 3言語対応UI
- ローカルセーブとベストタイム記録
- PC・スマートフォン両対応（横向き推奨）

---

## English

### About the Game

**AFTERTIDE — Escape the Ruined Resort** is a point-and-click escape game set in an abandoned seaside resort after the tide has gone out. Explore eight locations, collect and combine items, solve the mechanisms left behind, and find your way out.

### How to Play

- **PC:** Click objects on the screen with your mouse.
- **Smartphone:** Tap the screen to interact.
- **Play in landscape orientation.** If you hold your device in portrait, you will see a hint asking you to rotate it.

### Controls

- **Inventory:** Tap (click) an item to select it, then tap an object to use or combine it.
- **Keypad:** Enter numbers to open locks and keypads.
- **Hint button:** Stuck? Open the hints. Hints are progressive — they become more specific the more you reveal.

### Sound & Music

- **Sound ON/OFF** toggles sound effects.
- **Music ON/OFF** toggles background music.

### Language Switching

Use the language button on the screen to switch between **日本語 / English / 简体中文** at any time.

### Local Save Data

Progress is saved automatically in your browser's localStorage (key: `aftertide.save.v1`). Your play time and best time are saved too.

### The 8 Locations

1. Beach
2. Lobby
3. Guest Room
4. Restaurant
5. Pool
6. Machine Room
7. Boathouse
8. Harbor Gate

### How to Run

Just open `index.html` in a browser. The bundled Three.js library is in `lib/`, so no internet connection or CDN download is required.

### Features

- 8 locations and roughly 20 mechanisms
- Collect and combine items
- Progressive hint system
- Separate sound and music toggles
- Three-language UI
- Local saves and a best-time record
- Works on PC and smartphone (landscape recommended)

---

## 简体中文

### 游戏简介

**退潮之后 — 逃离废墟度假村** 是一款点击式解谜逃脱游戏，场景是退潮后被遗弃的海滨废墟度假村。探索八个地点，收集并组合物品，解开留下的机关，最终逃离这里。

### 玩法

- **电脑：** 用鼠标点击画面中的物体。
- **智能手机：** 触摸屏幕进行操作。
- **请横向游玩。** 如果竖屏持有设备，会出现提示请您旋转屏幕。

### 操作方式

- **物品栏：** 点击（轻触）一个物品将其选中，再点击目标物体即可使用或组合。
- **数字键盘：** 输入数字以打开锁和密码键盘。
- **提示按钮：** 卡关时可查看提示。提示是渐进式的——查看越多，提示越具体。

### 音效与音乐

- **Sound ON/OFF** 用于开关音效。
- **Music ON/OFF** 用于开关背景音乐。

### 语言切换

随时点击画面上的语言按钮，在 **日本語 / English / 简体中文** 之间切换。

### 本地存档

游戏进度会自动保存在浏览器的 localStorage 中（键名：`aftertide.save.v1`）。游戏用时和最佳记录（最快时间）也会一并保存。

### 八个地点

1. 海滩（Beach）
2. 大堂（Lobby）
3. 客房（Guest Room）
4. 餐厅（Restaurant）
5. 泳池（Pool）
6. 机房（Machine Room）
7. 船屋（Boathouse）
8. 码头大门（Harbor Gate）

### 运行方法

直接在浏览器中打开 `index.html` 即可。Three.js 库已包含在 `lib/` 文件夹中，不需要互联网连接或从 CDN 下载。

### 特色

- 8 个地点与约 20 处机关
- 收集并组合物品
- 渐进式提示系统
- 音效与音乐分别开关
- 三语言界面
- 本地存档与最佳时间记录
- 支持电脑与智能手机（建议横向游玩）
