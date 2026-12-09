# Engine re-verification, round 2

Story type: Logic. Evidence: automated scripts in `qa/agent-tests/engine2/` (raw numbers in `out/*.json`). Gate level: BLOCKING.
Build: branch `claude/core-rules`, commit a8d2da9, rules 0.3.4. Real `Engine.js` and `Data.js`, nothing mocked, no engine file changed.

**Result: 11 PASS, 2 FAIL (items 2 and 3). 0 exceptions in 47,700 lives.**

## What was run

| Batch | Lives | Notes |
|---|---|---|
| world, random country | 12,000 | half auto, half manual |
| china, random region | 12,000 | half auto, half manual |
| ISR, UKR, PSE, RUS, SDN, NOR, JPN, USA | 1,000 each | half auto, half manual |
| CN-香港, CN-澳门, CN-台湾 | 1,000 each | half auto, half manual |
| `gentle:true`: ISR, UKR, PSE, SDN 500 each + 3,000 world | 5,000 | half auto, half manual |
| Themes 0–6 in rotation: world 4,200, china 2,100, SDN 1,400 | 7,700 | 4,900 auto, 2,800 manual |
| Parents-migrate count (item 6) | 6,000 china | no replay |

Manual lives pick every choice pseudo-randomly, change `s.focus` from `E.focuses(s)` in 30% of years, and half of them also flip `s.auto` in 2% of years. They alternate between one-year `E.advance` steps and the `E.nextDecision` loop. State is read at the moment each history line is written. Every life except the item 6 batch was also replayed from its life code (24,900 auto, 22,800 manual).

## Results

| # | Claim | Result | Numbers |
|---|---|---|---|
| 1 | E-11 jobs reach the summary | PASS | 97 civil servants in 17,100 china-mode lives: all have 公务员 in `jobs`. Last job held is in `jobs` for all 11,460 world and 11,849 china lives that ever worked. No duplicates, no entry outside the job table. See N-1 |
| 2 | E-12 no "没找到工作" and "找到了工作" at one age | **FAIL** | Auto: 0 in 6,000 china + 6,000 world. Manual china: 5 in 6,000. World manual: 0. See F-1 |
| 3 | E-13 no admission as refugee or at war | **FAIL** | As refugee: 0. With `s.war` set at the moment of `你被录取了`: ISR 8 of 263 admissions, UKR 4 of 262, PSE 3 of 167, random world 1 of 1,826. Counting any admission in a year that had war: ISR 18, UKR 7, PSE 6. See F-2 |
| 4 | E-14 war frequency and reach | PASS | Table below. Minimum gap from 仗终于打完了 to the next 战火: 12 years (ISR, UKR, PSE), 13 (random world), 15 (RUS), 16 (SDN). After fleeing: minimum 12. China mode: 0 wars in 17,100 lives, 198 of them emigrants. `gentle:true`: 0 wars in 5,000 lives |
| 5 | E-15 young causes of death | PASS | 突发的心脏病 under 40: 0 in 47,700 lives. Distribution below |
| 6 | E-16 no parents-migrate line after a parent died | PASS | 1,150 such lines in 6,000 china lives, 0 written after a parent's death. 434 children lost a parent before 16; in 5 the line and the death fall in the same year, line first |
| 7 | E-18 / E-19 infants | PASS | 772 deaths at age 1 across all batches (326 in random world, 55 in random china): all say 还没满一岁 in the death line and biography. 1,099 deaths before 7: none says 没有上过学 / 没上过学 in biography, headline, card or memorial |
| 8 | Illness rules | PASS | More than one cancer: 0. 抑郁症 before 18: 0. Work injury without a job at that moment: 0. Malaria in NOR, JPN, USA: 0 in 1,000 lives each. See N-2 |
| 9 | Names have no Hangul, kana or Latin | PASS | 3,009 world births (177 countries × 17), 15,045 names with peers: 0 Hangul/kana/Latin, 0 other non-CJK. Every country has a name group. See N-3 for the cultural flags |
| 10 | Daily lines match the situation | PASS | 688,628 daily lines in 24,000 lives. Hits per 10,000 lives, world / china: child line without living child 0 / 0; grandchild 0 / 0; partner 0 / 0; school words 0 / 0; work words 0 / 0; any daily line in war or a camp 0 / 0. Wording outside the engine's word list still slips through: see N-4 |
| 11 | Hong Kong, Macau, Taiwan | PASS | 3,000 lives. 全国 / 世界银行 while living there: 0. The 69 hits all come after emigrating, where the World Bank source is correct. 春运, 国庆长假, 晚自习, 月考, 高考, 中考, 户口: 0. Rural or farming in HK/MO: 0 |
| 12 | Replay and tampered codes | PASS | 47,700 lives replayed: age, cause, name, every history line and the regenerated code identical in all. 9,135 tampered codes over 40 lives (wrong types and out-of-range values in each of the 14 slots, wrong length, truncation, junk, non-string arguments): all null, 0 throws |
| 13 | Invariants | PASS | 0 exceptions; 0 `NaN` / `undefined` / `null` / `[object` in history, summary, biography, memorial; four stats always in 0..100; assets and income finite. Mean age at death: world 70.34 against a data mean of 70.26; china 78.15 against 78.10 |

### Item 4: war by country (1,000 lives each)

| Country | See war | 1 war | 2 | 3 | 4 | Refugee | Old report |
|---|---|---|---|---|---|---|---|
| ISR | 90.4% | 571 | 275 | 55 | 3 | 48.2% | 99% / 84% |
| UKR | 88.5% | 602 | 248 | 33 | 2 | 41.5% | 98% / 78% |
| PSE | 78.0% | 545 | 196 | 38 | 1 | 34.0% | not measured |
| RUS | 25.3% | 245 | 8 | 0 | 0 | 10.9% | 41% / 21% |
| SDN | 33.5% | 313 | 22 | 0 | 0 | 13.3% | not measured |
| NOR | 0% | 0 | 0 | 0 | 0 | 0% | not measured |

Random world lives: 3.2% see war (354 one, 29 two, 4 three), 1.4% become refugees. Israel and Ukraine are lower than before but nine in ten lives there still meet a war; that is a design call, not a rule break.

### Item 5: causes of death, ages 6–29

| Cause | World (249 of 12,000) | China (162 of 12,000) |
|---|---|---|
| 一场意外 | 99 | 96 |
| 急性感染 | 110 | 10 |
| 突发的疾病 | 36 | 53 |
| 旧伤的并发症 | 2 | 2 |
| 肝炎 / 肺结核 | 2 / 0 | 0 / 1 |

Ages 30–39: 突发的疾病 87 world / 102 china, 一场意外 44 / 15, 急性感染 83 / 7. 突发的心脏病 first appears at 40.

## Failures

**F-1 (E-12, manual China lives only).** A rural leaver gets the 老乡叫你一起出去 decision. In a manual life the decision waits until the year ends, and `work()` meanwhile gives them a job. Choosing 留在本地 then calls `leaveSchool` again, which can take the job away.
`node qa/agent-tests/engine2/repro.cjs '{"seed":30635255,"mode":"china","v":"next"}'` at 17: `你找到了工作，成为办公室职员。` → `老乡叫你一起出去：留在本地。` → `你留在了本地，但一时没找到工作。` Also seeds 45472100 (`next`) and 57461466 (`step`). Rate: 8 per 10,000 manual china lives. The same path can also add a job the person held for no time to `summary.jobs`.

**F-2 (E-13, first application during a war).** The fix covers only the retake year (`retakeAt`). A first application made while `s.war` is set still succeeds, and the school then closes.
`{seed:3063369, mode:'world', country:'ISR', auto:true}`: war at 16, stays; at 17 `中学读完了：申请大学。` → `你被录取了。` → `学校关了门，你的学业停在了这里。` Also `{seed:22177763, mode:'world'}` (manual, `v:"next"`). Rate: 3% of admissions in ISR, 1.5% in UKR, 1.8% in PSE.

## New or remaining observations (not in the 13 claims)

- **N-1 `summary.lastJob` is the last job added, not the last job held.** `jobs` no longer repeats a job, so someone who returns to an earlier job shows the wrong last one. 1,564 of 12,000 world lives and 1,297 of 12,000 china lives. `{seed:20095066, mode:'china', auto:true}`: held 专业人士 at death, `jobs` is `["专业人士","技术人员"]`, `lastJob` is 技术人员.
- **N-2 Malaria appears in countries without malaria.** The rule is "communicable share of deaths above 20%", which Russia (28.8%), Poland, Romania, Kuwait, Argentina, Chile and Singapore pass. Russia: 125 cases in 1,000 lives (batch `RUS.1`); random world lives record cases in 96 countries, among them RUS, POL, ROU, CZE, SVK, BGR, KWT, ARG, CHL, URY, SGP, TUR. Emigrants catch it there too (one Taiwan-born and one Hong Kong-born emigrant in Poland).
- **N-3 Names: 8 full names per group (4 per sex), so 8 per country.** 16 groups, each with exactly 8 distinct names across up to 43 countries; all of Africa shares 奇迪·埃泽, 科菲·门萨, 塔里库·贝克莱, 朱马·姆万吉 and four women. China mode by contrast gave 1,590 distinct names in 1,020 births. Groupings that look culturally wrong:
  - `sl` (Slavic names) holds HUN, ROU, MDA, ALB, XKX, LTU, LVA, EST, GEO, ARM.
  - `we` mixes French, Italian, German and Scandinavian names and holds GRC, CYP, MLT, FIN, HTI, SUR.
  - `se` gives Thai, Vietnamese, Indonesian and Filipino names to all 11 countries (a Thai can be 阮文明, a Cambodian 何塞·雷耶斯).
  - `af` gives Igbo, Akan, Amharic and Kikuyu names to all 43 countries, MDG, MUS, CPV, ZAF and Arabic-speaking neighbours included.
  - `la` gives Portuguese surnames (席尔瓦, 科斯塔, 桑托斯) to Spanish-speaking countries and Spanish ones to BRA and PRT.
  - `tk` mixes Turkish, Kazakh and Azeri; `ir` gives a Tajik name to Iranians; `ar` holds SOM, COM, DJI; `sa` shares one set across IND, PAK, BGD, NPL, LKA, BTN, MDV (贝古姆 and 侯赛因 in Nepal or Bhutan, 夏尔马 in Pakistan); `pa` mixes Polynesian and Melanesian; `en` holds JAM, TTO, GUY, BLZ.
- **N-4 Daily lines the word list does not catch** (china, 12,000 lives): 85 lines with 同学 / 上学 for 14–19-year-olds who have left school (71 per 10,000 lives), for example `{seed:30168034, mode:'china', auto:true}` at 18, a service worker: `上学前，你在巷口的早餐店吃了一份蛋饼。`; Taiwan alone 46 in 1,000 lives. `你挤着地铁换了两次线，才到上班的地方。` reached 3 jobless people and 2 university students (`{seed:24743519, mode:'china'}` manual `next`, age 51, 待业). World mode: 0.
- **N-5 Sudan sees less war than Israel or Ukraine** (33.5% against 90%). This follows the conflict figure in the data; flagged for a data check only.
- Checked and clean: 你有了第一个孙辈 never twice and grandchild lines equal the count; parent deaths, inheritance, pension and retirement lines never twice; no illness twice; theme line present exactly once for all 7,205 lives that passed the theme age in peace (50 more were at war or in a camp that year and correctly have none); no one stuck in 备考 for 3 years; nobody over 40 outside a camp without any job; longest jobless spell in peace 8 years (1 life), 6 or more in 8 of 47,700.

## Not covered

- Save/load, the real-time clock, draw modes, eras and UI were not re-run.
- Item 10 checks wording by word lists; lines whose meaning is wrong without a listed word are found only if they contain the wider words in `lib2.cjs` (`RE`).
- Item 3 cannot tell a war that began after the admission in the same year from one before it; the "`s.war` set" figure is the strict one.

## How to re-run

`sh qa/agent-tests/engine2/batch.sh` (38 node calls, 3–35 s each), then `node qa/agent-tests/engine2/agg.cjs` for the merged tables. One life: `node qa/agent-tests/engine2/repro.cjs '<tag>' [regex]`, where the tag is the JSON shown above (`v` is `auto`, `step` or `next`).
