# UI re-test, round 2 — `assets/scripts/LifeApp.ts`

Branch `claude/core-rules`, commit a8d2da9, 2026-12-08. Headless: the UI runs against a fake `cc` (no engine, no device).
Story type: UI + Logic (state handling). Evidence: automated harness output in `qa/agent-tests/ui2/out/`. Gate level: BLOCKING for the two FAIL items if qa-lead agrees with the severity; the rest is ADVISORY.
Nothing under `assets/`, `server/`, `tools/`, `data/`, `delivery/` was changed by this test. Nothing was committed. No bug files were created under `production/qa/bugs/`.

**Tree under test.** `assets/scripts/Engine.js` in the working tree differs from commit a8d2da9 (uncommitted: RULES 0.3.4 → 0.3.5, name tables; +30 / −18 lines) and was changed by someone else at 17:27 while this test was running. The whole suite was therefore run twice: first on the tree as it was until 17:25 (outputs kept in `ui2/out/run1/`), then again on the tree of 17:27 (md5 of Engine.js be47449053f7…, LifeApp.ts da03badd5ae9…; outputs in `ui2/out/`). Every verdict is the same in both runs; the numbers below are from the second run. That Engine.js change was committed by someone else during the test as 03c10e7 ("Fix round-two findings in the rules (0.3.5)"); the second run is byte-identical to that commit for both files, so the numbers below describe 03c10e7, and the first run describes a8d2da9 plus whatever was uncommitted before 17:25.

## 1. Result in one table

26 items re-tested: **24 PASS, 2 FAIL** (D16 and D22, both partly fixed). 6 new or remaining findings, all small (section 4).

| Item | What was asked | Result | Evidence (mobile 390x844 and desktop 1440x900 unless said) |
|---|---|---|---|
| D1 | Old life from the archive must not replace the running life | **PASS** | Finish a life, start a second, play to 20, 保存并离开, 我走过的 › → open the old life. `app.s` is still the running life; `app.hide()` on that page stores the running life (same id, same age); 100 frames do not move it; 回到我走过的人生 reopens the list; 回到首页 shows 继续 / 继续这一生; continue resumes at the same age; restart still offers it; archive unchanged (1 life). The old-life page has no 再出生一次, no ▶, no 献一朵花. |
| D2 / D5 | Every dialog button reachable on 1366x650, 1920x1080, 844x390, 2560x1080 | **PASS** | 25 dialogs per desktop-layout size, 28 per mobile-layout size (archive empty and filled, others first/older, country list p1/p2, birthplace picker p1/p2, how, help, feedback, notes, privacy, about, music, birth chooser, decisions with 2/3/4 choices with and without take-back, life menu, identity, family, film 1/2, ad-missed). On every size the box is inside the screen, the title is visible, every button is fully inside the box and the screen, no two buttons overlap. Dialogs are scaled: ×0.74 (1366x650), ×0.89 (1920x1080), ×0.72 (844x390), ×0.66 (2560x1080). Also clean: 1536x730, 800x800, 320x568, 1440x900 (×0.99), 390x844. See N6 for what the shrink means on a phone held sideways. |
| D3 | Mobile 人生地图 inside its card and the page | **PASS** | Card `page@(30,2530 660x725)`, 100 cells, last row ends at 3233, page 3320. Checked at three ages; no below-page, text-leaves-card or overlap finding on the life page. |
| D4 | Desktop 人生记录 inside the page | **PASS** | Panel `page@(420,860 580x850)` ends at 1710, page 1760; 7 records shown, the 7th ends inside the panel. |
| D6 | Archive paging | **PASS** | 7 finished lives → 2 pages of 5 ("2 / 2　共 7 段"), all 7 listed, an entry on page 2 opens that life. Entries stay inside the dialog, no overlapping buttons. |
| D7 | Country list pages through all 177 | **PASS** | 15 pages of 12, 177 distinct ranks and 177 distinct names, title "177个国家与地区", every age printed with one decimal, 返回 on every page, paging back reaches "1 / 15". Text not shrunk. |
| D8 | Desktop has 自动抉择 and 12×; mobile 身份记录 shows sex, birth place and year, 出身 | **PASS** | Desktop: 1/2/4/8/12/16× each set and stored; 自动抉择：关 → 开, stored, then 0 frames with a dialog until the result page. Mobile: "卡维亚·纳伊尔 · 女性 / 出生：印度 · 2026年 / 现在住在：印度 · 乡村 / 出身：●●●●● / 职业：中学生 / 净资产：— / 年收入：—", text not shrunk. |
| D9 | No take-back on the decision a take-back just restored | **PASS** | After the take-back (1 ad, used = 1) the restored decision has no ▶ button; it is offered again after a new answer. |
| D11 | No 重看 / 加☆ / ⌄; no language button while the Hant table is not ready | **PASS** | 500 texts on home, about dialog, life (two ages), menu, result: none. 关于 › opens a plain text about the game. `Hant.ready()` is false and no button contains 中文; with `one-life.lang=hant` stored the app starts in Simplified without a language button. |
| D12 | Mobile life toolbar touch targets ≥ 60 design px | **PASS** | ❚❚ 64x73, 1× 2× 4× 8× 12× 16× 60x73 each, 下个抉择 134x73, ⋯ 62x73; gaps 6,4,4,4,4,4,6,8; no overlap, nothing beyond 720, no label shrunk (estimated widths). Home page: no target under 60. One target under 60 remains elsewhere: N5. |
| D13 | Relive keeps the life length | **PASS** | 约30分钟 → live → ▶ 同样的出生再活一次: same birth page, 30 min, 1 year ≈ 24 s (world) / 23 s (China). The length is not stored in the life; it comes from the current setting, which now survives (D14). No button path changes the setting between the two lives. |
| D14 | Duration, draw, gentle, currency, mode survive a restart | **PASS** | Stored `{"duration":90,"draw":"pop","mode":"china","gentle":true,"currency":"CNY"}`; after restart the options, the highlighted buttons, the preselected chooser entry and the next life all use them. Corrupt JSON and invalid values fall back to defaults without an exception. |
| D15 | Home page keeps its scroll offset after a settings tap | **PASS (stub only)** | Offset 3300 (mobile) / 1700 (desktop) is asked for again after 约30分钟, 不出现战乱, 金额显示, 此刻出生的婴儿, 中国, the music dialog and the privacy dialog; coming back from another page starts at the top. The stub only records the `scrollToOffset` call — see section 5. |
| D16 | Late answers | **FAIL (partly fixed)** | Fixed: card tapped → start living → answer arrives: player stays on the life page, no view spent. Entry tapped in 别人的人生 → 返回 → birth page → answer: stays. Late upload answer with the film open: the dialog survives. **Still failing**: the same late answer for a share link — steps in section 3. |
| D17 | Failed fetch spends no free view and shows a message | **PASS** | Three failed fetches: dialog "没能打开 … 没有扣次数" each time, 3 views left. Unreadable life code: same. A good fetch spends one (2 left). Offline: 随机遇见一段 is not offered. |
| D18 | Message when an ad is refused; message when a flower cannot be sent | **PASS** | "没有看完" after a refused ad on: 看看另一种出生 (birth unchanged), 回到上一个抉择 (state unchanged, used = 0), 从最后一个抉择重新走, 同样的出生再活一次, memorial card with 0 views left, list entry with 0 views left (cards and entries carry ▶, the list says "今天免费的三段看完了"). Flower offline: "没有送到", count unchanged. Note: inside a decision the message replaces the decision dialog; after 知道了 the decision is redrawn on the next frame (checked with one `update(0.016)`). |
| D19 | Birth page → 返回 → 出生 → same mode gives the same person (ads on) | **PASS** | Three rounds: same id, identical birth page. World and China are kept separately. After a paid reroll the kept person is the new one. Ads off: every 出生 is a new person (as the source comment says). Free ways that remain: N4. |
| D20 | After take-back from the result page the archive no longer lists the old ending | **PASS** | After ▶ 从最后一个抉择重新走 the life is not in storage's archive and 我走过的 › says "还没有走完的人生"; after the second ending it is listed once with the new age. The server still receives both endings (2 `Net.submit` calls) — unchanged from round 1, not part of this item. |
| D21 | Free views reset by local date | **PASS** | TZ=Asia/Shanghai, clock faked. 23:30 local on 8 Dec: 0 left stays 0. 00:30 local on 9 Dec (still 8 Dec in UTC): 3 left, a view stores day `2026-12-9`. 23:59 same day: no second reset. |
| D22 | Second flower tap sends no request | **FAIL (partly fixed)** | Tap, wait for the answer, tap again: 1 request, dialog "已经献过了". **Still failing** when the taps come before the first answer: steps in section 3. |
| D23 | Birthplace picker opens on the page of the chosen place | **PASS** | Place on the last page reopens on "23 / 23" with the place visible; a place on page 12 reopens on "12 / 23" after a restart; default (China) opens on page 1. |
| D24 | Blank tail under the result page < 150 design px | **PASS** | 60 px on every result page: 8 own lives per layout, an old life, a guest life; maximum over all 640 played lives and all crawled result states is 60. |
| Ads placement | ▶ buttons under the memorial section; none for a life that ended before 6; no ▶ take-back inside care / flee / ill- / resettle / reflect decisions; no ▶ when `Ads.ready()` is false | **PASS** | 312 result pages with ads on: every ▶ button lies below the last memorial text. 14 lives ended before 6 in the play runs plus 3 found by seed per layout: no ▶ button, the other buttons present. 3,659 decisions with a protected id (reflect 2,445, ill- 966, care 234, flee 8, resettle 6): 0 with a take-back button; 2,307 other decisions had one. Ads off: 320 lives and 8 crawls without any ▶ button; with 0 views left and ads off the cards and the list carry no ▶ and the view opens. |
| Crawl | Every reachable button, 16 configurations | **PASS** | 1,908 states, 8,524 taps, 0 exceptions (sync or async), 0 states without a button, 0 dialogs that cannot be left, 0 replay drift. 448 taps without effect: all "press what is already selected" (1× 248, focus 120, 约1小时 32, 此刻出生的婴儿 32, mode 16). 6 states per mobile configuration at the depth limit of 9 taps were recorded but not expanded (life page: paused, menu, identity, family, decision); the same buttons are expanded from shallower states. |
| Lives | 40 full lives per configuration through buttons only | **PASS** | 640 / 640 reached a complete result page, 0 exceptions, 0 failed checks. 8,140 decisions, 137 take-backs, 64 rerolls, 160 films, 207,298 frames, 112 lives on auto-decide (now also on desktop; 0 dialogs while on). Pauses at 5/15/30/50/70 never missed (535/534/519/498/359 shown). Ages at death 1–104. |
| Strings | No undefined / NaN / null / [object; no Hangul, kana or Latin-letter names; none of 纪录, 相簿, 机率, 快转, 珍藏, 追思馆, 众生 | **PASS** | 0 hits in every label of every crawled state and every audited screen of the 640 lives. No label with Latin letters apart from US$, GDP, PPP, AI, TapTap, V1.0.1, World Bank, WDI. 3,000 generated births per layout (name + peers): 0 names with Latin letters, Hangul or kana. Static scan: the words 追思馆, 相簿, 纪录 remain only in source comments (LifeApp.ts lines 100, 234, 287, 299; Engine.js lines 477, 748), never in a string. |

Layout of the changed areas (asked as "any new defect"): mobile toolbar, desktop second button row (下一个抉择 » / 保存并离开 / 自动抉择 / 如果你正难受: no overlap, inside the page), result page bottom row (如果你正难受 + 回到首页 on one line, below the ▶ buttons, inside the page), life menu (5 buttons, 80–85 high, inside the 740 box) — no overlap found. `layout.cjs` (about 160 named screens) and `content.cjs` (14 checks × 2, including the long-name memorial card of old D10) have one finding in total: N5.

## 2. How to run (each command under 90 s; 2 cores here, so at most 2 in parallel)

```
cd qa/agent-tests/ui2
node round2.cjs m | d        # D1..D24, ads, first start — 28 cases per layout, about 10 s
node round2.cjs x            # D2/D5: all dialogs on 9 window sizes
node crawl.cjs <m|d> <world|china> <on|off> <online|offline>     # 7–25 s each
node play.cjs  <m|d> <world|china> <on|off> <online|offline> 40 <seed>   # about 6 s each
node layout.cjs ; node content.cjs ; node summarize.cjs [filter] [n]
```

The whole 32-run matrix took 163 s and 184 s wall time in the two runs (`out/matrix.log`, job list in `out/jobs.txt`). Outputs: `out/round2_{m,d,x}.json|log`, `out/crawl_*.json`, `out/play_*.json`, `out/layout.json`, `out/content.json`.

Changes to the round-1 harness (all inside `ui2/`; `patch.cjs` and `patch2.cjs` are the record of what was changed and are not meant to be run again):
- new labels (我走过的 ›, 别人的 ›, 关于, 我走过的人生, 下个抉择 / 下一个抉择 », 身份记录, 意见反馈, 看看另一种出生, 从最后一个抉择重新走);
- the fake `Node` has `setScale`, and rectangles are computed with the scale (dialogs are now shrunk on short windows);
- a start with empty storage now opens the privacy dialog, so `boot()` stores the consent first; the crawler's "fresh" start and case NEW1 go through the dialog;
- decision buttons ignore taps in the first 450 ms, so the harness clock jumps 1 s on every tap (real time is kept for the time limits);
- `state.cjs` and `compare.cjs` were replaced by `round2.cjs`; no screenshots were made this round.

## 3. Failures

**D16 — a late answer for a share link still pulls the player to the guest page.** Both layouts. Case D16a4.
Steps: 1. open the game from a share link (`?life=…`) on a slow connection; 2. before the shared life arrives, tap 出生, choose a mode, 开始这一生 and play a few years; 3. the answer arrives.
Actual: the life page is replaced by the shared life's result page (own life intact in storage, 回到首页 → 继续 works).
Expected: same as for the memorial card, which is now ignored once the player has moved on.
Cause as read: `start()` calls `Net.get(invited).then(… this.show('result'))` without the `nav` check that `viewLife` has.

**D22 — several flower requests when the taps come before the first answer.** Both layouts. Case D22.
Steps: open someone's life, tap 献一朵花 four times quickly (before the server answers).
Actual: 4 `Net.flower` requests. The "already sent" mark is set only when the answer returns.
Also: 回到首页 and opening the same life again allows another flower (1 more request) — the mark lives on the opened copy, not per life id.
Expected: one request per life, at least per visit.

## 4. New or remaining findings (suggested P2; severity is for qa-lead)

| # | Finding | Steps | Case |
|---|---|---|---|
| N1 | A late answer replaces a dialog the player opened on the same page | Home → tap a memorial card (slow connection) → tap 出生 (chooser opens) → answer arrives: the chooser is gone, the guest page is shown. The `nav` counter only counts page changes | D16a3 |
| N2 | Share button missing after a late upload answer | Result page on a platform that can share → open 回放这一生 before the upload answers → close the film: 发给好友 is not there for the rest of the visit (`sharedId` is set, the page is not redrawn). Without a dialog open the page is redrawn and jumps from offset 900 to 0 | D16b, one-off check |
| N3 | The birth bought with ▶ 同样的出生再活一次 is lost by 返回 | Result → ▶ relive (video) → birth page → 返回 → 出生 → same mode: a different random person; the result page with the relive button is gone | D19b |
| N4 | Free new births remain with ads on | Birth page → 返回 → toggle 这一生不出现战乱 (or the draw method) → 出生: another person. Restarting the app also gives a new one (the kept birth is in memory only, one per mode × draw × no-war × era) | D19 note |
| N5 | Mobile country list: ‹ 上一页 / 下一页 › are 295x56 design px (160x30 screen px), under the 60 line | Home → 查看全部177个国家与地区的统计 | `summarize.cjs small-touch`, `layout.cjs` |
| N6 | Phone held sideways (844x390) gets the desktop layout with dialogs at ×0.72: lowest dialog button 25 screen px, smallest dialog text about 6 screen px. Everything is reachable; legibility is the question. At 1366x650: 41 px and about 10 px. Whether landscape phones are a supported shape is not known to me | any dialog at 844x390 | `out/round2_x.log` |

Unchanged from round 1 and not in this round's list: the server receives both endings after a result-page take-back (D20 second half); the milder text shrink of D25 (stat values 78 %, colour sentence 83–88 %, all above the 72 % line).

## 5. What the stub cannot verify

- **Text**: widths are estimated per character, not measured with the real font. "Not shrunk", "no overlap of texts" and the toolbar labels (12×, 16×, 下个抉择 in 52–110 px) need one look on a device.
- **Scrolling (D15)**: the stub records `scrollToOffset` and returns the same number. Whether the engine applies an offset set in the same frame the scroll view is created, and whether the player sees a jump, needs the engine.
- **Scaled dialogs (D2/D5)**: rectangles are computed with the scale; that the engine's touch hit-testing follows `setScale` on the box, and how the shrunk text looks, is not verified.
- **Clipping and drawing**: masks, colours, the scene art, safe areas / notches, the SHOW_ALL letterbox.
- **Real time**: the 450 ms tap guard on decisions was checked once (a tap inside the window is ignored, the dialog stays); its feel with real fingers is not. Frame timing is simulated with `update(0.25)`.
- **Ads**: `Ads.setTest` and a fake `show()`; the real TapTap / WeChat video path was not exercised this round (round 1 S11 did it with a fake `tap` object).
- **Network**: a fake `Net` (online / offline / delayed / null answers). No real server, no real latency.
- **Share link**: `location.search` is faked; the platform launch options of TapTap / WeChat are not.
- **Audio, backgrounding by the OS** (`hide()` is called directly), storage quota.
