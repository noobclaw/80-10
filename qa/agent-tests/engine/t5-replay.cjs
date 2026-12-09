// T5: life code round trip under random choices + focus changes + auto toggles + speed changes + mixed stepping.
// usage: node t5-replay.cjs <variant random|focusback|midlife|ui> <start> <count>
const fs = require('fs'), path = require('path');
const { E, rng, Tally } = require('./lib.cjs');
const [variant, startS, countS] = process.argv.slice(2); const P = new Tally();
const hist = s => JSON.stringify(s.history.map(h => h.age + '|' + h.text));
const st = { variant, lives: 0, identical: 0, replayNull: 0, differs: 0, maxCode: 0, maxCodeSeed: null, sumCode: 0, focusChanges: 0, autoToggles: 0, speedChanges: 0, over1500: 0, over2000: 0, maxTrailP: 0, focusBackTriggers: 0, mid: 0, midOk: 0 };
const same = (a, b) => a && a.age === b.age && a.cause === b.cause && a.name === b.name && hist(a) === hist(b);
const statsSame = (a, b, mid) => ['health', 'happiness', 'knowledge', 'relations', 'assets', 'income', 'job', 'schoolYears', 'grandchildren'].every(k => a[k] === b[k]) && (mid || a.focus === b.focus) && a.kids.length === b.kids.length;
for (let i = +startS; i < +startS + +countS; i++) {
  const seed = 424243 + i * 15485863 >>> 0, r = rng(seed ^ 0x51ed), mode = i % 2 ? 'china' : 'world';
  const opts = { seed, mode, auto: variant === 'random' ? r() < .3 : false, gentle: i % 7 === 0, theme: i % 5 === 0 ? i % 7 : undefined, draw: i % 3 === 0 ? 'pop' : 'birth' }, who = JSON.stringify(opts);
  const s = E.newPerson(opts); s.mode = 'life'; st.lives++;
  let triggered = false;
  for (let g = 0; g < 200000 && s.mode === 'life'; g++) {
    if (variant === 'random' || variant === 'midlife') {
      if (r() < .25) { s.speed = [1, 2, 4, 8, 16][Math.floor(r() * 5)]; st.speedChanges++; }
      if (r() < .06) { s.auto = !s.auto; st.autoToggles++; }
      const fs0 = E.focuses(s); if (fs0.length && r() < .35) { s.focus = fs0[Math.floor(r() * fs0.length)]; st.focusChanges++; }
      if (variant === 'midlife' && r() < .02 && s.age > 3) {   // a code taken mid-life must come back at the same age with the same record
        st.mid++; const m = E.replay(E.lifeCode(s)); if (m && m.age === s.age && hist(m) === hist(s) && statsSame(m, s, true) && m.mode === 'life') st.midOk++; else P.hit('MID-LIFE code did not reproduce', who + ' age ' + s.age + ' pending=' + (s.pending && s.pending.id) + ' part=' + s.part.toFixed(2) + (m ? ' (got age ' + m.age + ', history ' + (hist(m) === hist(s)) + ', stats ' + statsSame(m, s, true) + ')' : ' (null)'));
      }
      if (s.pending) { E.choose(s, Math.floor(r() * s.pending.choices.length)); continue; }
      if (r() < .4) E.nextDecision(s); else E.advance(s, r() * 30000);
    } else if (variant === 'focusback') {
      // what a player can do in the UI: answer a decision whose option sets the focus, then tap the old focus again
      if (s.pending) { const before = s.focus; E.choose(s, 0); if (s.mode === 'life' && s.focus !== before && E.focuses(s).includes(before)) { s.focus = before; triggered = true; } continue; }
      E.nextDecision(s);
    } else if (variant === 'nofocus') {
      // random choices, auto toggles, speed changes, mixed stepping - the player never touches the focus
      if (r() < .25) s.speed = [1, 2, 4, 8, 16][Math.floor(r() * 5)];
      if (r() < .06) { s.auto = !s.auto; st.autoToggles++; }
      if (s.pending) { E.choose(s, Math.floor(r() * s.pending.choices.length)); continue; }
      if (r() < .4) E.nextDecision(s); else E.advance(s, r() * 30000);
    } else if (variant === 'uisafe') {
      // like 'random', but the player never taps the focus that was last written to the trail (isolates the root cause)
      if (r() < .25) s.speed = [1, 2, 4, 8, 16][Math.floor(r() * 5)];
      if (r() < .06) { s.auto = !s.auto; st.autoToggles++; }
      const last = s.trail.f.length ? s.trail.f[s.trail.f.length - 1][1] : null, fs0 = E.focuses(s).filter(f => f !== last || s.focus === last);
      if (fs0.length && r() < .35) { s.focus = fs0[Math.floor(r() * fs0.length)]; st.focusChanges++; }
      if (s.pending) { E.choose(s, Math.floor(r() * s.pending.choices.length)); continue; }
      if (r() < .4) E.nextDecision(s); else E.advance(s, r() * 30000);
    } else if (variant === 'ui') {
      // plain manual play, focus changed only while no decision is open, never reverted
      if (s.pending) { E.choose(s, Math.floor(r() * s.pending.choices.length)); continue; }
      const fs0 = E.focuses(s); if (fs0.length && r() < .2) s.focus = fs0[Math.floor(r() * fs0.length)];
      E.advance(s, 20000 * (1 + Math.floor(r() * 3)));
    }
  }
  if (s.mode !== 'result') { P.hit('life did not end', who); continue; }
  if (triggered) st.focusBackTriggers++;
  const code = E.lifeCode(s); st.sumCode += code.length; st.maxTrailP = Math.max(st.maxTrailP, s.trail.p.length);
  if (code.length > st.maxCode) { st.maxCode = code.length; st.maxCodeSeed = who; } if (code.length > 1500) st.over1500++; if (code.length > 2000) st.over2000++;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) P.hit('code has non url-safe characters', who);
  let back; try { back = E.replay(code); } catch (e) { P.hit('THROW in replay', who + ' ' + e.message); continue; }
  if (same(back, s)) { st.identical++; if (!statsSame(back, s)) P.hit('replay text same but final stats differ', who); }
  else if (!back) { st.replayNull++; P.hit('REPLAY returned null for an untouched code' + (triggered ? ' (after focus revert)' : ''), who + ' died ' + s.age + ' ' + s.cause + ' trail.p=' + s.trail.p.length + ' code=' + code.length); }
  else { st.differs++; P.hit('REPLAY gave a different life', who + ' ' + s.age + ' vs ' + back.age); }
}
fs.writeFileSync(path.join(__dirname, 'out', 't5-' + variant + '-' + startS + '.json'), JSON.stringify({ st, problems: P }));
console.log(JSON.stringify(st), JSON.stringify(P.n)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k].slice(0, 2).join('\n      '));
