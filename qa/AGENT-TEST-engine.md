# Agent test report: rules engine (`assets/scripts/Engine.js`)

- Branch `claude/core-rules`, commit `55171a2`, rules version `0.3.2`, real `Data.js` (177 world areas, 34 China areas). Node 22.
- Story type: **Logic**. Evidence: automated scripts in `qa/agent-tests/engine/`. Gate level: **BLOCKING**.
- Nothing under `assets/`, `server/` or `tools/` was changed. Nothing was committed.
- Priorities below are proposals for qa-lead to rule on.

## Verdict

The yearly rules are numerically solid: 153,000 lives and 11.3 million simulated years produced no crash, no NaN, no out-of-range stat and no broken text token.
The engine is not ready to gate on three counts:

1. **Life codes do not always replay.** If the player taps a focus back to its earlier value, the code replays to a different life, an unfinished life, or null. About 7–9% of randomly played manual lives are affected.
2. **`replay()` accepts tampered codes that carry free text or NaN state.** The `year` slot is not validated, and the server publishes whatever `replay()` accepts.
3. **Player-visible text often contradicts the life.** Daily lines mention children, grandchildren, a partner, school or a job the person does not have; Hong Kong, Macau and Taiwan lives get mainland-only wording.

## Results

| ID | What | Lives / cases run | Result | Evidence |
|---|---|---|---|---|
| T1a | Feature paths occur, world mode | 20,000 (10,000 auto + 10,000 manual) | PASS | Per 10,000 auto lives: school 9,590, university 1,916, job 9,521, partner 9,377, remarried 1,373, children 7,735, grandchildren 5,884, illness 7,886 (treated 5,449), war 415, refugee 285, resettled 185, conscripted 41, war death 13, emigrated 501, citizenship 482 |
| T1b | Feature paths occur, China mode | 20,000 + 8,000 detail run | PASS | Per 10,000 auto lives: rural hukou 3,273, urban 6,552, left-behind 1,022, followed parents 851, zhongkao sat 9,203 (failed 3,582), vocational 1,865, gaokao 5,738, retake 216, master 496, factory migrant 508, civil exam passed 78 / failed 860, house decision 8,396 (bought 4,220, paid off 4,036), parent in hospital 6,976, rural pension 394, wedding 9,556 |
| T1c | Hong Kong / Macau / Taiwan paths | 9,000 (3,000 each) | PASS for rules, FAIL for wording | Region exam, house and retirement texts appear (e.g. Hong Kong 2,383 / 2,522 / 2,639 of 3,000); no hukou-system event in any region life; but see E-10 |
| T1d | Province lines stay in their province and on the right side (town / village) | 8,000 lives, 26,343 province lines, 271 distinct lines | PASS | 0 lines shown to someone born elsewhere, 0 after leaving, 0 on the wrong side; all 34 areas showed their own lines |
| T1e | Cross-feature consistency | 153,000 | FAIL | 16 hits of a China-mode life at war after emigrating (E-14); 16 hits of a university student inside a refugee camp (E-13). No vocational student sat the gaokao; no China-only event in a world game |
| T2 | Yearly invariants | 153,000 lives, 11,316,146 years | PASS | 0 hits for: age +1 per year; four stats in 0..100 and finite; assets and income finite; income ≥ 0; no `undefined` / `NaN` / `null` / `[object` / `U:` in history or decisions; children born at parent age 19..42; dead stay dead; `years.length` = age; album ages increasing and unique; history in age order; one death line; no job or income under 15; no partner under 18 |
| T3a | Every decision has ≥ 2 choices and each choice works | 1,000 manual lives, 15,098 decisions, 37,637 branches, 39 decision kinds | PASS | Minimum 2 choices; every branch recorded the choice, wrote its history line and lived 3 more years without a throw |
| T3b | Out-of-range index | 150,980 calls (−1, 99, NaN, 1.5, null, undefined, 'x', {}, Infinity, −0.5) | PASS | State byte-identical after every call; 0 throws |
| T3c | Choosing twice quickly | 15,098 double calls | FAIL | The same decision was never applied twice, but 1,218 (8.1%) of second taps answered a *different* decision (E-06) |
| T4a | `gentle:true` | 6,000 manual + 7,500 in UKR, SOM, SDN, SYR, ISR | PASS | 0 war or refugee state, 0 war / refugee / conscription text. Same countries without gentle: 62–99% of lives see war |
| T4b | Themes 0..6 | 14,000 (2,000 each) | PASS | 13,359 lives passed the theme age and each has the line exactly once at that age; 641 died earlier and none has it; no line of another theme; invalid theme values give no theme |
| T4c | Draw `pop` vs `birth` | 40,000 | PASS | World: births draw fits birth weights (chi² 70 over 113 cells) and not population weights (3,262); pop draw the reverse (75 vs 3,432). China 7.1% → 17.0%, Nigeria 5.7% → 2.8%. China mode likewise (19 vs 655) |
| T4d | Fixed country and quintile honoured | 19 areas, 57,000 lives; 5 quintiles × 2 modes, 20,000 lives | PASS | 100% honoured. Invalid values are not rejected (E-03, E-20) |
| T5a | Replay, player never touches focus (random choices, auto toggles, speed changes, mixed stepping) | 4,500 | PASS | 4,500 / 4,500 identical age, cause, name, history and final stats |
| T5b | Replay with random focus changes as well | 6,000 | FAIL | 5,469 faithful; 75 null, 28 unfinished or different, 428 same text but different final stats (E-01) |
| T5c | Replay, plain manual play, focus changed only between decisions | 3,000 | FAIL | 2,778 faithful; 13 null, 16 unfinished or different, 193 stats differ (E-01) |
| T5d | Replay, focus tapped back after a focus-setting decision | 2,000 | FAIL | 340 faithful; 416 null, 657 unfinished or different, 587 stats differ (E-01) |
| T5e | Root-cause isolation: as T5b, but never tapping the focus last written to the trail | 4,500 | PASS | 4,500 / 4,500, which pins E-01 to that one action |
| T5f | Tampered codes never throw | 300 codes, 29,130 cases | PASS | 0 throws; slowest replay 557 ms (50,000-entry focus list) |
| T5g | Tampered codes return null | same 29,130 cases | FAIL | Truncation, insertion, junk, wrong version, unknown country: all null. Accepted with broken state: text in `year` 600 / 600, quintile 9 / −1 / 2.5 in 158 of 900, focus `__proto__` 18 of 300 (E-02, E-03) |
| T5h | Longest code | about 175,000 codes | INFO | **847 characters** (China auto life). Mean about 500. Server limit is 4,000; no code exceeded 1,500 |
| T6a | Mean age at death vs data, by mode | 40,000 | PASS | World 70.27 vs 70.28; China 78.05 (auto) / 78.31 (manual) vs 78.10; world pop draw 73.47 vs 73.39 |
| T6b | Mean age vs data, 14 fixed areas (3,000 each) | 42,000 | PASS (within ±5) | CHN −0.2, USA −0.2, IND +0.2, JPN −1.0, NOR −0.9, NGA **−2.5**, TCD +1.3, Shanghai −1.0, Guangdong −0.3, Henan +0.2, Tibet +0.6, Hong Kong −1.6, Macau −1.3, Taiwan −0.8 |
| T6c | Share dying by age 5 / reaching 100 | 40,000 | PASS | World 3.9% / 0.6%; China 0.6% / 1.2%. Nigeria 131.7 per 1,000 vs data 115.6; Japan 2.7 vs 2.4. Oldest death 109 |
| T6d | Plausibility | 153,000 | FAIL | E-07, E-08, E-14, E-15 |
| T7a | Save / load round trip mid-life and at result | 600 + 600 | PASS | Loaded state byte-identical; both copies lived the same life to the end; same life code |
| T7b | Corrupted JSON, wrong version | 400 truncations, 13 junk strings, 7 versions | PASS | All null, 0 throws |
| T7c | Missing or wrong-typed fields | 71 deletions, 426 type changes | FAIL | 14 deletions and 74 type changes were accepted by `load()` and then crashed or never ended (E-05) |
| T7d | Corrupted archive, failing storage | 10 archive forms, 6 storage failures | FAIL | Archive `[null]` makes the death year throw (E-04). Storage that throws, returns junk or is unbound: 0 throws |
| T8 | `summary`, `biography`, `memorial` at ages 1, 3, 15, 40, 100+ | 496 lives (311 / 24 / 7 / 35 / 119) | PASS, with E-18 and E-19 | 0 throws, 0 broken tokens, 3–5 biography lines, sensible objects (小鞋 for infants, 老花镜 at 100). No life can end at age 0 |
| T9 | Real-time path | 300 lives × 4 stepping methods; 67,518 odd inputs | PASS | Same life at 16.7 ms frames, random frames with changing speed, one huge step, and `nextDecision`. NaN / negative / zero ms and speed never move the clock; 3,644 pending decisions all blocked it |

## Defects

Each line gives a reproduction. `node qa/agent-tests/engine/repro-defects.cjs` prints most of them (D-numbers).

### P0 — crash, corrupt state, replay mismatch

**E-01 Life code does not replay after the player taps a focus back to its previous value.** (D1, D1b)
- The focus trail only records a change against the last *recorded* value. A decision option (illness, first school day, retirement) or auto-focus changes the focus; if the player taps the old focus before the next year, nothing is recorded and the replay keeps the other focus.
- Repro: `{seed:1, mode:'world'}`, manual, always choice 0, tap the previous focus after each `ill-*` decision. Original dies at 69 of 急性感染; replay returns an unfinished life at 69 with different history.
- Repro with auto on: `{seed:29, mode:'china', auto:true}`, at 21 auto-focus moves 努力工作 → 兴趣爱好, tap 努力工作. Replay returns null.
- Effect: the server answers 422 and the life is never shared, or a different record is stored under the player's name.

**E-02 `replay()` accepts any text in the `year` slot, and the server publishes it.** (D2)
- Repro: take the code of `{seed:2024, mode:'china', auto:true}`, set element 4 to a string. The 640-character code passes the server's format check and replays to `result`.
- Output: history line `这里可以写任何话。年，你出生在吉林吉林…`, biography title `郑思彤（这里可以写任何话。—这里可以写任何话。91）`, and `summary.year` (a public list field in `server/index.cjs`) is that string.
- This breaks the stated rule that shared lives contain no player-written text. Numbers such as 1e15 and −500 are also accepted.

**E-03 Out-of-range `quintile` gives NaN money and `undefined` text, in `newPerson` and through a code.** (D3)
- Repro: `newPerson({seed:1, quintile:9})` → `家里属于当地undefined`, assets NaN, income NaN, lives to 115. Its code replays successfully. Same for −1, 2.5 and `'x'`.
- A focus named `__proto__` in a code gives NaN stats (18 of 300 codes accepted).

**E-04 The death year throws if the stored archive contains a null entry.** (D5)
- Repro: archive key set to `[null]`, `{seed:7, auto:true}` → `nextDecision` throws `Cannot read properties of null (reading 'id')` at 74.
- State is `result` in memory but the live save still says `life`, so a reload dies and throws again. Likelihood is low: the archive must already be damaged.

**E-05 `load()` accepts saves with missing or wrong-typed fields, and the next year throws.** (D6)
- Repro: save `{seed:8675309, mode:'china'}` at 30, delete `flags` (or `kids`, `trail`, `peers`, `ills`, `decisions`, `queue`, `age`) → `load()` returns the state, playing on throws.
- Deleting `mode`, `knowledge`, `assets`, `income`, `grandchildren` or `wealth` loads a life that never ends or carries NaN. `load()` checks only version, country, history and health. Likelihood is low.

### P1 — player-visible wrong text or implausible outcome

**E-06 A second tap answers a decision the player never saw.** (D4)
- `choose()` shows the next decision immediately, so a repeated index applies to it. 1,218 of 15,098 double taps (8.1%). In 717 a decision was already queued; in the rest the first answer opened one.
- Repro: `{seed:136066, mode:'china'}`, manual, always choice 0: at 47 the open decision is 母亲住院了 and 查出了抑郁症 is queued; `choose(s,0)` twice records both, and the player has picked 花钱好好治 unseen.
- The same happens from 遇见一个人 → 走近一些 straight into the wedding decision, where choice 0 spends half the savings.
- A decision waits behind the open one in 4.4% (world) and 5.0% (China) of all decisions.

**E-07 Partners as young as 7.** (D7)
- Partner age is the player's age plus a normal draw with spread 3, unbounded. 8,625 partners under 16 in 153,000 lives (about 5.9% of world lives); a further 9% are 16–17.
- Repro: `{seed:4817881, mode:'world', auto:true}`: paired at 18, `partnerAge` 11, and `sceneModel` reports the partner as 11.

**E-08 Malaria everywhere, and deaths from infections caught decades earlier.** (D10)
- Malaria cases per 3,000 lives: Norway 146, Japan 182, USA 294, Hong Kong 70, Tibet 56. Recorded as cause of death: Norway 53, Japan 69, USA 95.
- Any past illness flagged deadly can be named as the cause, including one-off infections. 10,976 deaths from an acute infection caught 10+ years earlier.
- Repro: `{seed:1064275, country:'NOR', auto:true}`: malaria at 19, `你在93岁时因疟疾离开了这个世界`.

**E-09 Daily lines ignore the person's situation.** (D12) Hits per 10,000 auto lives, world / China:
- Children line with no living child: 1,839 / 4,015. `{seed:707920, mode:'china', auto:true}` at 83: `孩子们回来看你，屋子里热闹了几天。` with 0 children.
- Grandchildren line with no grandchild: 0 / 3,278. Same seed at 78: `你学会了用手机视频，天天和孙辈说几句话。`
- Partner line with no partner: 1,182 / 7.
- School line when not in school: 427 / 2,773. `{seed:739596, mode:'china', auto:true}` at 19, a manual labourer: `体育课上测八百米…`
- Work line when a student, jobless, retired or in a refugee camp: 633 / 1,491. In a camp: `{seed:834624, country:'NGA', auto:true}` at 40: `你换了一条回家的路，发现一家没去过的小店。`

**E-10 Hong Kong, Macau and Taiwan lives get mainland-only wording and mainland national facts.**
- About 4 lines per life (12,051 hits in 3,000 Hong Kong lives): 春运, 春节联欢晚会, 国庆长假, 双十一, 晚自习, 月考. `{seed:985085, mode:'china', auto:true}` (Taiwan) at 43: `国庆长假，你堵在了高速上。`
- Facts read `全国失业率约4.6%；世界银行 WDI` for a Taiwan-born person; the regions carry the mainland national values for income, unemployment and causes of death.

**E-11 Jobs that start without a "成为…" line never reach the summary.** (D8)
- Civil servants: 372 lives. `{seed:2062069, mode:'china', auto:true}` passed the exam at 21; `jobs` is `["专业人士"]` and 公务员 appears nowhere in headline, biography or memorial.
- Moving to the city or abroad changes the job silently: 543 lives end in a job missing from the list (Chad 94 of 3,000).

**E-12 "Did not find work" and "found work" in the same year.** 7,588 hits; 528 per 10,000 China auto lives.
- Repro: `{seed:1072194, mode:'china', auto:true}` at 17: `你离开了学校，但一时没找到工作。` then `你找到了工作，成为服务业员工。`

**E-13 A retake candidate who flees is admitted to university inside the camp.** (D9)
- Repro: `{seed:1396873, mode:'world', country:'ISR'}` with the tester's choices: at 17 flees, at 18 `你被录取了`; job 大学生, city 难民营, phase 寻找工作, scene `campus` with home `camp`.

**E-14 War frequency and reach.**
- Conflict level 1 gives a 7% yearly chance for life: Israel 1,488 of 1,500 lives see war, 1,258 enter a refugee camp, 1,044 are resettled abroad; Ukraine 1,474 / 1,174 / 948. Russia (176 lives in the random batches): 41% see war, 21% become refugees.
- China-mode lives meet war after emigrating (16 hits; 2 per 10,000 lives). `{seed:311855981, mode:'china', country:'CN-上海', auto:true}`: moves to Israel at 26, three wars from 42. The existing check asserts no war in China mode, but only on mock data.

**E-15 Young people die of heart attacks.** China mode, ages 6–29: 135 of 158 deaths are 突发的心脏病, 19 accidents. World: 96 of 249.

**E-16 "爸妈去外地打工了" or "爸妈带你去了…" after a parent has died.** 227 hits. `{seed:2458019, mode:'china', auto:true}` at 10.

**E-17 Headline "做了大半辈子…" for people who died young.** 1,368 lives under 30. `{seed:1697795, mode:'china', auto:true}` died at 29: `做了大半辈子体力劳动者的人生`.

### P2 — polish

- **E-18 Ages are one too high and nobody dies at 0.** The age is raised before the death roll, so a death in the first year reads `你在1岁时…` and the title `2026—2027`. Youngest death in 153,000 lives is 1.
- **E-19 Biography of a child under 6 says `没有上过学。`** 335 of 335 such lives. `{seed:523154, country:'NGA', auto:true}`.
- **E-20 Options are not validated.** (D13) `{mode:'china', country:'CHN'}` gives a world game with no hukou; `{mode:'world', country:'CN-四川'}` gives a China game. Unknown country silently becomes India. `facts('ZZZ')` returns India's numbers, not null. `seed:0` means a random seed. `themeOfDay` is negative before 1970 and NaN for an invalid date.
- **E-21 Guard inconsistency.** `advance(null)` is safe; `nextDecision(null)` and `choose(null)` throw. A string index (`'0'`) is accepted and stored as a string in the trail (harmless to the code).
- **E-22 Fixed costs are not scaled to the country.** A child costs 1,500, treatment 500, tuition 800 everywhere. Somalia: 43–52% die with negative assets; Sudan 22%. China mode reaches −467,933 through the mortgage.
- **E-23 Codes have no integrity check.** Of 7,500 single-character changes, 80.1% return null, 18.9% replay with identical text, 1.0% replay as another life. A code taken mid-life does not carry a focus change made in the current year (9 of 633 mid-life codes differed).
- **E-24 Mean age drifts where child mortality is high or life expectancy very high.** Nigeria −2.5 years, Hong Kong −1.6, Macau −1.3. Inside the existing ±5 tolerance.
- **E-25 `等着回家` returns home at once.** From reading the code only: the resettlement option labelled "wait" runs the go-home action immediately.

## Not tested

- The existing `tools/check-engine.cjs` and `tools/fuzz-engine.cjs` were read, not run.
- Eras: `Data.js` has no `eras`, so that option path cannot be reached.
- The browser encoding path of the life code (`btoa`), Traditional Chinese, `Scene.js`, `LifeApp.ts`, and anything on a device.
- The server: I read `server/index.cjs` to confirm E-02's reach but did not start it or submit a code.
- Options `duration`, `world`, `origin`, and `year` other than 2026 (except as tampered values).
- Replay across rule or data versions beyond changing the tag string.
- Whether each line of text is good writing; only contradictions with state were checked, and only for the lines listed in E-09.
- Peer notes, `focusLabels` / `focusHints`, and scene correctness beyond shape and ages.
- Performance, memory and save size on real storage.
- E-25 is from code reading, and the mid-life failures in E-23 were not traced to a cause.

## How to re-run

All scripts are in `qa/agent-tests/engine/`; raw numbers are in `out/*.json`.

| Script | Covers | Time |
|---|---|---|
| `batch-main.sh` then `node report.cjs` | T1, T2, T4a, T4c, T4d, T6 | roughly 15 min in total over 45 node calls; the 10,000-life calls were not timed one by one |
| `batch-replay.sh` | T3, T5 | about 5 min |
| `node t1b-china-detail.cjs 0 8000` | T1d, E-14 | 40 s |
| `node t4-options.cjs` | T4b, E-20 | 55 s |
| `node t7-saveload.cjs` | T7 | 25 s |
| `node t8-texts.cjs` | T8 | 30 s |
| `node t9-clock.cjs` | T9 | 6 s |
| `node repro-defects.cjs` | D1–D13 | 10 s |

Life seeds in `run-lives.cjs` are `700001 + i × 7919`; the tester's own choices come from `rng(seed ^ 0x9e3779b9)` in `lib.cjs`.
