# UI flow test without the engine — `assets/scripts/LifeApp.ts`

Date 2026-12-08 · branch `claude/core-rules` (HEAD 55171a2) · tester: QA agent
Story type: UI + Integration · evidence here: `qa/agent-tests/ui/` (drivers, `out/*.json` raw results, `shots/*.png`) · gate level: BLOCKING for the P0 items, the rest advisory until checked in Cocos Creator.

**Result in one paragraph.** At the two requested sizes (mobile 390x844, desktop 1440x900) nothing throws and nothing gets stuck: 5,876 crawler taps and 640 full lives played through buttons, 0 exceptions, 0 dead-end screens. One defect loses the player's running life (opening an old life from 珍藏 while a life is in progress). On window shapes other than the two requested ones, several dialogs are taller than the screen and one of them (country list) loses its only button. The remaining findings are layout overflow on the life page, features that exist on one layout only, and a list of smaller state and wording problems.

## 1. What this harness is, and what it cannot tell you

The real `LifeApp.ts` is compiled with `tsc` and run against a fake `cc` module (`qa/agent-tests/ui/cc-stub.cjs`, a copy of `tools/ui-preview/cc-stub.cjs` with two changes: `scheduleOnce` records its callbacks so a test can fire them, and `destroy()` also invalidates child nodes, as the engine does once the frame ends). Buttons are pressed by calling the `touch-end` handlers the app registered. Network calls (`Net.js`) are replaced by fakes; ads by `Ads.setTest(true/false)`.

Not verifiable here, therefore **untested**:

| Area | Why | What remains to be checked in Creator / on a device |
|---|---|---|
| Fonts | Glyph widths are estimated (CJK = 1 em, Latin 0.52 em, digits 0.62 em) | Every "shrunk" and "overlap" number below is an estimate. Whether ✿ ◐ ♪ ❚❚ ▶ ⋯ ⌄ ● ○ and the three Hangul peer names in `Engine.js` (이민준, 박지우, 김서연) exist in the shipped font |
| Masks | `Mask` is an empty class in the stub | Clipping of the line-art scenes; clipping of the page by the viewport |
| Scrolling | `ScrollView` only stores an offset | Whether anything scrolls at all, inertia, whether the fixed dock/toolbar covers content, scroll position after a page rebuild (see S19, suspected defect) |
| Real touch | Handlers are called directly | Hit testing, the dialog backdrop swallowing touches, tap-versus-scroll, double taps, touches reaching buttons under a dialog |
| Timers / frame loop | `update(dt)` is called by the test; `scheduleOnce` callbacks are fired by hand | Real pacing (1 year ≈ N s), the 3.2 s film auto-advance, the 180 s ad timeout, cost of rebuilding the whole life page once per game year |
| Lifecycle | `game.on(EVENT_HIDE)` is a no-op; `app.hide()` was called directly | That the engine really fires it when the app is backgrounded |
| Audio, real network, real ad and share SDKs, safe areas / notches, `SHOW_ALL` letterboxing, storage quota | Not simulated | All of it |
| Eras (年代 buttons in the birth chooser) | `Data.js` has no `eras`, so that code never runs | The whole branch |
| Traditional Chinese | `Hant.js` table is empty (`complete:false`) | Only exercised with an 8-character fake table (S7b) |

Crawler limits: states are grouped by a signature (screen + dialog kind + a few flags); each distinct signature is expanded once, up to 9 taps deep from 5 prepared start states. Individual decisions are not crawled one by one; they are covered by the playthroughs (9,052 decisions answered).

A note on the existing tool: `tools/ui-preview/cc-stub.cjs` does not invalidate children on `destroy()`, so late network callbacks of an already replaced page still draw. In `render.cjs` output the home page therefore gets its memorial cards and people table drawn twice on top of each other. That is a flaw of the preview tool, not of the game; I did not edit it.

## 2. How to run (each command stays under 100 s)

```
cd qa/agent-tests/ui
node crawl.cjs <m|d> <world|china> <on|off> <online|offline>    # T1, one configuration (16 in total; run at most 8 in parallel)
node play.cjs  <m|d> <world|china> <on|off> <online|offline> 40 <seed>   # T2, 40 lives
node layout.cjs [shots]      # T3 fixed screens + other window sizes
node state.cjs <m|d> [shots] # T4/T5 state cases
node content.cjs [shots]     # T7 content of home sections and dialogs
node compare.cjs             # T6 mobile vs desktop (needs the crawl output)
node summarize.cjs [filter] [n]   # merged layout findings from out/crawl_* and out/play_*
```

Coordinates below are design pixels: mobile page is 720 wide (screen 720x1558 for a 390x844 phone, 1 design px = 0.54 screen px), desktop page is 1440x900. `page@(x,y WxH)` is scrolling content measured from the top of the page; `fixed@` and `modal@` are screen positions.

## 3. Results

| Test id | What | Cases | Result | Evidence |
|---|---|---|---|---|
| T1 | Crawler: every reachable button of every state tapped once, state rebuilt from scratch for each tap. Mobile + desktop × world + China × ads on/off × online/offline | 16 configurations, 1,328 states, 5,876 taps | **PASS** — 0 exceptions (sync or async), 0 states with no button, 0 dialogs that cannot be left within 4 taps, 0 replay drift | `out/crawl_*.json` |
| T1b | Taps with no visible or stored effect | 296 of the 5,876 | PASS — all are "press the option that is already selected" (current speed, current focus, current length / draw method / mode). Side effect: each such tap on the home page still rebuilds the page and sends 3 requests (`now`, `list`, `stats`) | `noEffect` in `out/crawl_*.json` |
| T1c | Same dialogs on 11 other window sizes | 13 sizes × 9 dialogs | **FAIL** — see D2, D5 | `node layout.cjs`, `shots/x-*.png` |
| T2 | Full lives through buttons only (出生/再出生一次 → mode → 开始这一生 → every decision by a dialog button → result). Time moved by the 下一个 button, by `update(0.25)` frames at 16×, or mixed; with pauses, focus changes, menu, save-and-leave + restart, take-backs, rerolls, auto-decide (mobile) | 640 lives: 40 per configuration, 16 configurations (world 320, China 320; mobile 320, desktop 320). 9,052 decisions, 227 take-backs, 64 rerolls, 160 films watched to the end (1,273 frames), 212,961 update frames, 1,298 pause/resume pairs, 56 lives with auto-decide. Ages at death 1–101 | **PASS** — 640/640 reached a complete result page (name, yearly happiness, keepsakes, last moments, all four buttons, life in archive); 0 exceptions | `out/play_*.json` |
| T2b | Pauses at 5 / 15 / 30 / 50 / 70 | every life that outlived the age, auto-decide lives excluded; plus 6 lives run purely by the frame loop (S15) | **PASS** — never missed, always at the exact age, 3 choices, time stands still under the dialog. Shown 590 / 603 / 597 / 560 / 429 times (take-backs show a pause again). With auto-decide on, no dialog appears at all (0 frames) | `reflectSeen`, `reflectMissed` in `out/play_*.json`; S15 |
| T3 | Layout rules computed from the node tree on 161 named screens + every state seen by T1/T2 | shrink < 72 %, beyond page width, overlap > 30 %, below page height, dialog off screen, under fixed bar, touch target < 60 | **FAIL** — see D3, D4, D10, D12. Clean: no label below 72 % of its requested size anywhere, nothing beyond the page width, no dialog off screen at the two requested sizes, nothing hidden under the mobile dock or toolbar | `node layout.cjs`, `node summarize.cjs`, `out/layout.json`, `shots/m-life-full.png`, `shots/d-life-full.png` |
| T4 | State handling, 29 cases per layout | S1–S19 | mobile 19 PASS / 10 FAIL, desktop 18 PASS / 11 FAIL as printed by the script (S19 is counted there as FAIL; I treat it as a suspect only) — see the table in section 5 | `out/state_m.json`, `out/state_d.json` |
| T5 | Share button and ad button visibility | S10 (4 platforms × online/offline × own/guest), S11 (ads on/off + the real path with a fake `tap.createRewardedVideoAd`) | **PASS** — 发给好友 appears exactly when the life has a server id and the platform can share; all four ▶ buttons appear only when `Ads.ready()`; a video closed early gives no reward | S10, S11 |
| T6 | Visible strings containing `undefined`, `NaN`, `null`, `[object`, 原站, 原作, 1in8b, 韩 | every label of every screen in T1 and T2 | **PASS** — 0 hits for the first seven. 韩: 411 distinct strings, all the country name 韩国 or the surname 韩 (韩承恩, 韩子轩, 韩文博…). Static scan of `assets/scripts` and `assets/resources`: no 原站 / 原作 / 1in8b. Not visible but present: the display-name field of every country is called `ko`, and three peer names are written in Hangul | `out/play_*.json` `badText` |
| T7 | Content of home sections and dialogs, both layouts | 14 checks × 2 | 11 PASS, 3 FAIL (C5 → D7, C6 → D11, C14 → D10) | `out/content.json` |
| T8 | Mobile vs desktop: controls and fixed texts | all page-level buttons from T1; texts from one seeded China life | **FAIL** — see D8 | `node compare.cjs` |

## 4. Defects

Severity follows the rubric of this task (P0 exception / stuck screen / lost player data; P1 visible overlap, clipped or shrunk text, dead button, feature missing on one layout; P2 polish). The P0 calls should be confirmed by qa-lead. No bug files were created under `production/qa/bugs/`; say so if you want them in the `/bug-report` template.

### P0

**D1 — A running life is lost after looking at an old life in 珍藏.** Both layouts. S2a, S2b; `shots/m-P0-1-home-before.png`, `shots/m-P0-2-home-after-archive.png` (and `d-`).
Steps (390x844 or 1440x900): 1. finish one life (so 珍藏 is not empty); 2. 再出生一次, choose a mode, 开始这一生, play to any age; 3. 保存并离开 (mobile: ⋯ → 保存并离开) — the home button reads 继续 / 继续这一生; 4. tap 珍藏 ›, tap any life in the list; 5. tap 回到首页.
Actual: the home button now reads 出生. From here the running life is destroyed by either of two ordinary actions: (a) tap 出生 and pick a mode — the stored current life is replaced by the new birth; the old one is not in the archive; (b) the app goes to the background — `hide()` saves `this.s`, which is now the archived life, over the running one (after restart the home page offers 出生). Only restarting the app before doing (a) or (b) brings the life back.
Expected: looking at an archived life never replaces the life in progress.
Cause as read: `archive()` does `this.s = s` for the old life; `beginBirth()`, the home button label and `hide()` all trust `this.s`.

**D2 — Country-list dialog has no reachable button on short, wide windows.** Not at 1440x900; found on 1366x650 and 1536x730 (laptop browser windows), 844x390 (phone held sideways), 2560x1080. `shots/x-1366x650-countries-no-close-button.png`.
Steps: window 1366x650 → home → 查看全部177个国家与地区的统计.
Actual: the dialog is 850 design px tall on a 685 px screen; it is centred, so 82 px are cut at the top and 83 px at the bottom, and 返回 (the only button, at 770–830 inside the box) is entirely below the screen. The backdrop swallows every touch. The only way out is to restart. On 2560x1080 the same happens to 别人的人生 and to the birthplace picker (close button 0 % visible); on 1366x650 those two keep 30 % and 45 % of their close button.
Expected: a dialog never exceeds the screen height, or scrolls. Whether the build locks orientation or window shape is not known to me (nothing in `settings/`); if portrait and 16:10 are the only supported shapes this drops to P1 with D5.

### P1

**D3 — Mobile life page: 人生地图 runs out of its card and off the page.** 390x844, every life page. `shots/m-life-full.png`.
The card is `page@(30,2530 660x430)`, the 10x10 grid inside it needs 705 px (cells 60x60 at pitch 62, from y 2615 to 3233). The grid leaves the card at y 2960 and the page ends at 3000: row 6 (ages 50–59) straddles the card's bottom edge, rows 7–10 (ages 60–99) are drawn outside the card and 40 cells lie wholly or partly below the page height, where no scrolling can reach them (lowest row `page@(50..608,3173 60x60)`, 233 px below the page end).

**D4 — Desktop life page: 人生纪录 panel is longer than the page.** 1440x900. `shots/d-life-full.png`.
Panel `page@(420,860 580x850)` ends at 1710, the page is 1580 tall. The seventh record (age label `page@(440,1585 65x35)`, text `page@(515,1585 465x90)`) is always below the page end and can never be seen; the panel has no bottom edge.

**D5 — Dialogs are cut at top and bottom on 16:9 desktop windows.** 1920x1080 and 1366x768 both give a 1440x810 design screen. `shots/x-1920x1080-origin-title-cut.png`.
别人的人生 (840) loses 30 px, country list (850) 40 px, birthplace picker (860) 50 px with its title cut, replay film (880) 70 px with its title cut. All buttons stay visible at these two sizes. Only 16:10 and taller windows fit every dialog (checked: 1440x900, 1024x768, 768x1024, 390x844, 360x640, 320x568). A square 800x800 window uses the mobile layout at 720x720 and cuts five dialogs.

**D6 — 珍藏 / 追思馆 shows only the four newest lives.** Both layouts. S2c, `shots/m-archive-6-lives.png`.
Steps: finish six lives → 追思馆. Storage keeps 6 (up to 50); the dialog lists 4 and has no paging. Life five and older can never be opened again.

**D7 — "查看全部177个国家与地区的统计" shows twelve.** Both layouts. C5.
The dialog is titled 177个国家与地区 and lists 12 lines with the note 按出生人数展示前12位；完整基础统计已接入. There is no paging or scrolling to the other 165.

**D8 — Controls present on one layout only.** `node compare.cjs`, S14.

| Feature | Mobile | Desktop |
|---|---|---|
| 自动抉择 (auto-decide) switch | ⋯ menu | **absent** — a life cannot be put on auto |
| 12× speed | yes (1/2/4/8/12/16) | **absent** (1/2/4/8/16); a life saved at 12× would show no speed selected (from code, not run) |
| "1年≈N秒" pace readout | toolbar | absent |
| Person panel: sex, birth place + year, 出身 dots | **absent** — 身份纪录 in the ⋯ menu shows name, place, job, money only | 这个人 panel |
| Net worth / income | two taps away (⋯ → 身份纪录) | always visible in 状态 |
| Records visible | 3 | 7 (the 7th cut, D4) |
| 世界 / 中国 choice on the home page | yes, plus in the birth chooser | chooser only; the people table follows the last chosen mode (from code) |
| "现在活着的…人" label | 现在活着的80亿人 / 14亿人 | 现在活着的人 |
| 看看别人走完的一生 button | yes | no (众生 and 查看全部 do the same) |

**D9 — Take-back is offered again on the decision it just restored, and pressing it wastes an ad and one of the three uses.** Both layouts, ads on. S3b.
Steps: answer decision A; at decision B tap ▶ 看一段视频，回到上一个抉择 → back at A. The button is still there. Tap it: an ad plays, the counter goes from 1 to 2, the state is byte-for-byte the same.
Expected: no take-back button until a new answer has been given.

**D10 — Memorial card: a long name runs under the flower count.** Both layouts, estimated glyph widths. C14, `shots/m-card-long-text.png`, `shots/d-card-long-text.png`.
The name label takes the full card width (`page@(46,1724 288x44)` mobile) and "✿ N" is placed on the same line at `page@(240,1728 94x30)`. The flower text is right-aligned in that box, so a name wider than roughly 200–250 design px on mobile (depending on the flower digits; about 14–17 Latin letters at 28 px) reaches it: with "Oluwaseun Chukwuemeka-Adeyemi" and ✿ 12345 the two share 89 % of the flower label on mobile, 66 % on desktop. The six sample lives have short names, which is why the plain home page passes.

**D11 — Buttons and hints that promise something that does not exist.**
- Home, both layouts: "80亿分之一  重看 ›" (rewatch) only opens a text box about "同一秒里的十段人生 … 这十段是本机随机生成的人生". No ten-lives sequence exists in this build and nothing is replayed. This reads like a leftover from an earlier design. C6.
- Mobile life page, `page@(310,748 345x35)`: "最新的在前 · 点选一行即可加☆". Record rows have no touch handler; nothing can be starred (the `star` field is never set).
- Mobile life page, scene caption ends in " ⌄" as if it could be expanded; it has no handler.
- Home, both layouts: the language button (mobile `page@(400,15 290x86)`, the most prominent control above the fold) can only answer "目前只有简体中文。繁体中文正在准备。" The comment in the source says the switch should not appear until the table is ready. S7a, `shots/m-language-not-ready.png`.

**D12 — Mobile touch targets under 60 design px (32 screen px).**
- Life toolbar speed buttons 1× 2× 4× 8× 12× 16×: `fixed@(102..382,112 50x73)` = 27x40 screen px, 6 design px (3 screen px) apart.
- Home 查看全部 ›: `page@(490,1496 200x56)` = 108x30 screen px.
- Just at the line: ⋯ `60x73`, pause `66x73`.

**D13 — "同样的出生再活一次" ignores the chosen life length.** Both layouts, ads on. S5.
Steps: home → 约30分钟 → live a life (1 year ≈ 24 s) → result → ▶ 看一段视频，同样的出生再活一次. The birth page is identical (name, place, family, seed) but the new life runs at 60 minutes (1 year ≈ 49 s). `opt` saved in the life has no `duration`. The no-war setting and the mode are carried over correctly.

### P2

| # | Finding | Where / steps | Evidence |
|---|---|---|---|
| D14 | Settings are forgotten on restart: life length, draw method, no-war, currency go back to defaults; only birthplace, language and music are stored | set them on home, restart | S13 |
| D15 | Suspected, needs the engine: every settings tap on the home page rebuilds the page with a new scroll view and no `scrollToOffset`; the life page restores its offset, the home page does not. Settings sit at y ≈ 3280–4400 of a 5040 px mobile page, so the player is probably thrown to the top after each tap | home, scroll down, tap 约30分钟 | S19 (stub only) |
| D16 | A late network answer takes over the screen. (a) Tap a memorial card, start living before the answer arrives: the answer pulls the player from the life page to the guest page (own life intact). (b) With a share platform present, the upload answer re-renders the result page and destroys whatever dialog is open (film, archive, others) | S12, S10b | `out/state_*.json` |
| D17 | A view is spent before the life is fetched: three failed fetches use up the day's three free views with nothing shown and no message. 随机遇见一段 is still offered when the list could not be loaded | S6c, C11 | |
| D18 | No feedback when nothing happens: ad refused or closed early (take-back, reroll, relive, 4th view), 献一朵花 offline, unknown share link at launch | S3d, S6c, S16, S18 | |
| D19 | The paid reroll is free in three taps: birth page → 返回 → 出生 → mode gives a new birth without an ad | S4 | |
| D20 | Take-back from the result page: the archive keeps showing the life as finished while it is running again, and the life is uploaded a second time when it ends again (two endings of one life on the server). Take-back history is lost on restart and the three-per-life count starts again | S3c, S17 | |
| D21 | Free views reset by UTC date (`toISOString`), i.e. at 08:00 in China. Read from code, not run | `viewPass` | S6a note |
| D22 | Flowers: five taps send five requests; nothing on the client limits repeats | guest page | S16 |
| D23 | Birthplace picker: 23 pages of 8, always reopens on page 1 even when the chosen place is on page 23; no search or jump. Last page works (1 place, 上一页 only, "23 / 23") | S8 | `shots/m-origin-last.png` |
| D24 | Result page ends with 476–584 px of empty scroll below 回到首页 on every own result (both layouts); guest pages are not flagged (tail under 300 px) | e.g. page 5100, content ends 4609 | `node summarize.cjs blank-tail` |
| D25 | Text always drawn smaller than asked on the mobile life page: stat names 20 px → 16.6 (83 %) in `145x25` boxes, stat values 26 → 20.3 (78 %) in `145x32`, two-digit age 60 → 49.8 (83 %) in `fixed@(30,10 65x80)`. Result page: colour sentence 21 → 17.4–18.6 (83–88 %) in a one-line box `580x40` / `620x40`; subtitle with migration + cause 26 → 20.3 (78 %). All above the 72 % line | | `shrunk-mild` in `out/*.json` |
| D26 | Button shapes differ: 珍藏 is a pill, 众生 next to it is a 4 px rectangle; the language button stops being a pill when it reads 繁體中文 (shape is decided by the Simplified text) | home | `shots/m-home-full.png` |
| D27 | Stored `one-life.lang=hant` with the empty table: the button reads 繁體中文, all text stays Simplified, and it cannot be switched back | S7a | |
| D28 | Country list numbers are unrounded and uneven: 72.23岁, 67.8岁, 78.02岁 | 查看全部177… | `shots/x-1366x650-countries-no-close-button.png` |
| D29 | Wording: birth page says "中途关闭也会保存在这个浏览器里" (browser) in an app build; update notes say V1.0.1 while `package.json` says 1.0.0; focus hint for babies recommends 8× specifically | birth page, 更新说明 | C7 |
| D30 | A decision dialog has no way to leave: while it is open the player cannot save and leave, open the menu or read the panels (covered by backgrounding, which saves). By design perhaps; worth a decision | life + decision | T1 |
| D31 | `film(s, i)` with an index past the end throws (`frames[i-1].age`), and one past the end draws "10 / 9". No button can produce either; listed because the brief asked for "next past the end". Through buttons and timers the film behaves: 下一幕 disappears on the last frame, auto-advance stops there, a closed film is never redrawn by a stale timer, a stale timer does not replace another dialog | S9 | |

## 5. State cases (T4) in full

| Id | Case | Mobile | Desktop | Note |
|---|---|---|---|---|
| S1a | Life in progress → guest via memorial card → home → continue | PASS | PASS | own life and storage untouched, 200 frames passed on the guest page |
| S1b | Guest via list and via 随机遇见一段 from a finished life | PASS | PASS | |
| S2a | Life in progress → 珍藏 → old life → home → 出生 | FAIL | FAIL | D1 |
| S2b | Same, then app to background | FAIL | FAIL | D1 |
| S2c | Six finished lives, all reachable? | FAIL | FAIL | D6 |
| S3a | Take-back three times, fourth not offered; not offered on the first decision | PASS | PASS | each returns to the exact previous decision and age, storage rolled back |
| S3b | Take-back right after a take-back | FAIL | FAIL | D9 |
| S3c | Take-back from the result page | PASS | PASS | D20 notes |
| S3d | Take-back with the ad refused | PASS | PASS | nothing changes; no message (D18) |
| S4 | Reroll birth with ad; absent with ads off | PASS | PASS | D19 note |
| S5 | Relive the same birth, world and China | FAIL | FAIL | identical birth page; length not carried (D13) |
| S6a | Views: 3 free, ad on the 4th grants 5, ad again on the 9th; new day resets | PASS | PASS | ads:left = 0:2 0:1 0:0 1:4 1:3 1:2 1:1 1:0 2:4 2:3 |
| S6b | Views with ads off: unlimited | PASS | PASS | 12 of 12 opened, 0 ads |
| S6c | Views when the fetch fails / ad refused | FAIL | FAIL | D17 |
| S7a | Language button with the incomplete table | PASS | PASS | explanation dialog, nothing stored (D11, D27) |
| S7b | Language toggle with a forced table | PASS | PASS | texts converted, stored, kept after restart, switches back |
| S8 | Birthplace picker to the last page, pick, restart, result comparison line | PASS | PASS | D23 note |
| S9 | Film: end, close, stale timers | PASS | PASS | D31 note |
| S10 | Share button matrix | PASS | PASS | |
| S10b | Late upload answer with a dialog open | FAIL | FAIL | D16 |
| S11 | Ad buttons on/off and real path | PASS | PASS | |
| S12 | Late guest answer while living | FAIL | FAIL | D16 |
| S13 | Settings applied and kept | FAIL | FAIL | applied correctly; not kept (D14) |
| S14 | Pause, speeds, focus, auto-decide, storage | PASS | FAIL | desktop has no auto-decide (D8) |
| S15 | Pauses at 5/15/30/50/70 by the frame loop | PASS | PASS | |
| S16 | Flower online and offline | PASS | PASS | D22, D18 notes |
| S17 | Restart on the birth page, with a decision open, after the end | PASS | PASS | decision dialog reopens; unstarted birth is dropped |
| S18 | Launch from a share link with an own life in progress | PASS | PASS | |
| S19 | Scroll kept after a home settings tap | suspect | suspect | D15, cannot be confirmed without scrolling |

## 6. Screenshots (`qa/agent-tests/ui/shots/`, 31 files)

Drawn from the stub tree at half scale with substitute fonts; use them for position, not for looks.
`m-/d-home-full`, `-birth-full`, `-life-full` (D3, D4), `-decision`, `-result-full`, `-guest-full`, `-film-last`, `-others`, `-origin-last`, `-archive-6-lives` (D6), `-card-long-text` (D10), `-P0-1-home-before` / `-P0-2-home-after-archive` (D1); `m-chooser`, `m-language-not-ready`; `x-1366x650-countries-no-close-button` (D2), `x-1366x650-others-cut`, `x-1920x1080-origin-title-cut` (D5).

## 7. Ten-line summary of defects

1. P0 D1: opening an old life from 珍藏 while a life is in progress replaces the current life; the next 出生 or app backgrounding overwrites the running life for good (both layouts).
2. P0 D2 (other window shapes only): on short wide windows (1366x650, 844x390, 21:9) the country-list dialog's only button is off screen; the app is stuck until restart.
3. P1 D3/D4: mobile 人生地图 grid overflows its card and 233 px past the page end; desktop 人生纪录 panel runs 130 px past the page end, 7th record never visible.
4. P1 D5: on 16:9 desktops (1920x1080, 1366x768) four dialogs are 30–70 px taller than the screen; picker and film titles are cut.
5. P1 D6/D7: 珍藏 lists 4 of up to 50 stored lives; "查看全部177个国家" lists 12; neither has paging.
6. P1 D8: desktop has no auto-decide switch and no 12× speed; mobile hides sex / birth year / 出身 and puts money two taps away.
7. P1 D9/D13: take-back is offered again on the decision it just restored and burns an ad and a use for nothing; "relive same birth" drops the chosen life length.
8. P1 D10/D11/D12: long names run under the flower count on memorial cards; 重看, "点选一行即可加☆", ⌄ and the language button promise things that do not exist; speed buttons are 27x40 screen px.
9. P2: settings not kept across restarts, late network answers hijack the screen or close dialogs, free views burnt by failed fetches, silent failures, free reroll via 返回, ~500 px of empty scroll under every result page.
10. Clean at 390x844 and 1440x900: 5,876 crawler taps and 640 button-only lives with 0 exceptions and 0 dead ends; pauses at 5/15/30/50/70, share and ad visibility, film, views limit, birthplace picker all behave; no stray `undefined` / `NaN` / foreign-product text.
