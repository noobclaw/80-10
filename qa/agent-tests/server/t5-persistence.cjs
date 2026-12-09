'use strict';
// T5: persistence — kill -9 during writes, truncated last line, duplicate ids, odd lines, 50,000 synthetic
// records (load time, memory, query latency), file of another tag, write errors (disk full).
const L = require('./lib.cjs'), { req, E, TAG, fs, path } = L, T = L.table('t5-persistence');
let ipn = 0; const fresh = () => ({ 'x-real-ip': '10.5.' + (++ipn >> 8) + '.' + (ipn & 255) });
const valid = l => { try { JSON.parse(l); return true; } catch { return false; } };
(async () => {
    // real records to clone from
    const seedSrv = await L.start(); const codes = []; for (let i = 0; i < 260; i++) codes.push(L.code(200000 + i * 11, i % 2 ? 'china' : 'world'));
    for (const c of codes.slice(0, 60)) await req(seedSrv, 'POST', '/lives', { code: c }, fresh()); await seedSrv.stop();
    const real = fs.readFileSync(seedSrv.file, 'utf8').split('\n').filter(Boolean); const recs = real.map(l => JSON.parse(l));

    // ---- kill -9 while submits are in flight (5 trials) ----
    const trials = []; let lostAcked = 0, badLines = 0;
    for (let t = 0; t < 6; t++) {
        const sig = t < 4 ? 'SIGKILL' : 'SIGTERM'; const h = await L.start(); const acked = [];
        const all = Promise.all(codes.slice(60, 260).map(c => req(h, 'POST', '/lives', { code: c }, fresh()).then(r => { if (r.status === 201) acked.push(r.json.id); })));
        await L.sleep(60 + (t % 4) * 70); h.p.kill(sig); await all.catch(() => { }); await L.sleep(100);
        const txt = fs.existsSync(h.file) ? fs.readFileSync(h.file, 'utf8') : ''; const ls = txt.split('\n').filter(Boolean); const bad = ls.filter(l => !valid(l)).length; const onDisk = new Set(ls.filter(valid).map(l => JSON.parse(l).id));
        const lost = acked.filter(id => !onDisk.has(id)).length; lostAcked += lost; badLines += bad;
        const h2 = await L.start({ dir: h.dir }); const hl = (await req(h2, 'GET', '/health')).json.lives; const again = await req(h2, 'POST', '/lives', { code: codes[259] }, fresh()); await h2.stop();
        const h3 = await L.start({ dir: h.dir }); const hl3 = (await req(h3, 'GET', '/health')).json.lives; await h3.stop();
        trials.push(`#${t + 1} ${sig}: acked ${acked.length}, on disk ${onDisk.size}, acked-but-lost ${lost}, partial lines ${bad}, ends with \\n ${txt.endsWith('\n') || !txt}, restart loads ${hl}, +1 submit → next restart ${hl3}`);
    }
    T.add('K01', 'kill -9 (×4) and plain SIGTERM (×2) during 200 parallel submits, then restart: every acknowledged (201) life is on disk', lostAcked === 0 && badLines === 0, trials.join(' | '));

    // ---- truncated last line ----
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); fs.writeFileSync(f, real.slice(0, 10).join('\n') + '\n' + real[10].slice(0, 300));
        const h = await L.start({ dir }); const n1 = (await req(h, 'GET', '/health')).json.lives; const r = await req(h, 'POST', '/lives', { code: codes[100] }, fresh()); const n2 = (await req(h, 'GET', '/health')).json.lives; await h.stop();
        const h2 = await L.start({ dir }); const n3 = (await req(h2, 'GET', '/health')).json.lives; const g = await req(h2, 'GET', '/lives/' + r.json.id, null, fresh()); await h2.stop();
        T.add('K02', 'file whose last line is truncated (no trailing newline): partial line skipped on load', n1 === 10, `loaded ${n1} of 10 complete + 1 partial`);
        T.add('K03', '…but the NEXT accepted life is appended onto that partial line and silently disappears at the following restart', n3 === n2 ? true : false, `after submit (201 ${r.json.id}) lives=${n2}; after restart lives=${n3}; GET that id → ${g.status}`);
    }
    // ---- duplicate ids, odd lines ----
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); const dupe = { ...recs[0], sum: { ...recs[0].sum, name: 'SECOND COPY' } };
        fs.writeFileSync(f, [real[0], JSON.stringify(dupe), real[1], '', '   ', 'not json', '{"f":"' + recs[0].id + '"}', '{"f":"' + recs[0].id + '"}', '{"f":"nosuchid00"}', real[2] + '\r', '123', '"str"', '[]', 'null', 'true', real[3]].join('\n') + '\n');
        const h = await L.start({ dir }); const hl = (await req(h, 'GET', '/health')).json.lives; const g = (await req(h, 'GET', '/lives/' + recs[0].id, null, fresh())).json; const ls = await req(h, 'GET', '/lives?limit=30', null, fresh()); await h.stop();
        T.add('K04', 'duplicate id: first record wins; junk lines (blank, non-JSON, numbers, null, CRLF endings) are skipped; flowers for unknown ids are harmless', hl === 4 && g.name === recs[0].sum.name && g.flowers === 2 && ls.status === 200 && ls.json.list.length === 4, `lives=${hl}; name=${g.name}; flowers=${g.flowers}; list→${ls.status}/${ls.json && ls.json.list.length}`);
    }
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); fs.writeFileSync(f, real.slice(0, 3).join('\n') + '\n{"id":"abcdef12"}\n');
        const h = await L.start({ dir }); const a = await req(h, 'GET', '/lives?game=world', null, fresh()), b = await req(h, 'GET', '/stats', null, fresh()), c = await req(h, 'GET', '/lives/random', null, fresh()), d = await req(h, 'GET', '/health'); await h.stop();
        T.add('K05', 'one well-formed JSON line with an id but no "sum" (hand edit / partial restore) is loaded without validation: /stats then answers 400 for everyone until the file is fixed', b.status === 200 ? true : false, `health lives=${d.json.lives}; GET /lives?game=world→${a.status} ${a.text.slice(0, 60)}; GET /stats→${b.status} ${b.text.slice(0, 60)}; (random → ${c.status})`);
    }
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); fs.writeFileSync(f, '﻿' + real.slice(0, 3).join('\n') + '\n');
        const h = await L.start({ dir }); const d = await req(h, 'GET', '/health'); await h.stop();
        T.add('K06', 'UTF-8 BOM at the start of the file (edited on Windows): first record silently dropped', d.json.lives === 3 ? true : 'INFO', `loaded ${d.json.lives} of 3`);
    }
    // ---- other tag ----
    {
        const dir = L.tmpDir(), other = path.join(dir, 'lives-0.0.1.zzzzzz.jsonl'); fs.writeFileSync(other, real.join('\n') + '\n'); fs.writeFileSync(path.join(dir, 'lives.jsonl'), real.join('\n') + '\n'); const before = fs.readFileSync(other);
        const h = await L.start({ dir }); const d = await req(h, 'GET', '/health'); await req(h, 'POST', '/lives', { code: codes[0] }, fresh()); await h.stop();
        T.add('K07', 'files of another tag are ignored and left byte-identical; a new file is created for the current tag', d.json.lives === 0 && before.equals(fs.readFileSync(other)) && fs.existsSync(path.join(dir, `lives-${TAG}.jsonl`)), `lives=${d.json.lives}; dir: ${fs.readdirSync(dir).join(', ')}`);
    }
    // ---- 50,000 synthetic records ----
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); const N = 50000, t0 = Date.now() - N * 1000; const w = fs.openSync(f, 'w'); let buf = [];
        for (let i = 0; i < N; i++) { const r = recs[i % recs.length]; buf.push(JSON.stringify({ ...r, id: 's' + i.toString(36).padStart(9, '0'), t: t0 + i * 1000 })); if (buf.length === 5000) { fs.writeSync(w, buf.join('\n') + '\n'); buf = []; } }
        for (let i = 0; i < 20000; i++) buf.push('{"f":"s' + (i % 500).toString(36).padStart(9, '0') + '"}'); fs.writeSync(w, buf.join('\n') + '\n'); fs.closeSync(w); const size = fs.statSync(f).size;
        const h = await L.start({ dir }); const boot = h.bootMs, rss = h.rss(); const d = await req(h, 'GET', '/health');
        const time = async (p, n = 30) => { const a = []; for (let i = 0; i < n; i++) a.push((await req(h, 'GET', p, null, fresh())).ms); return L.stat(a); };
        const l1 = await time('/lives?limit=30'), l2 = await time('/lives?born=NOPE'), l3 = await time('/stats'), l4 = await time('/lives/s000000000'), l5 = await time('/lives/random');
        // paging walk over a slice
        let before = '', seen = 0, pages = 0, dupIds = new Set(), dups = 0; for (; pages < 40; pages++) { const r = await req(h, 'GET', '/lives?limit=30' + before, null, fresh()); for (const e of r.json.list) { if (dupIds.has(e.id)) dups++; dupIds.add(e.id); } seen += r.json.list.length; if (!r.json.next) break; before = '&before=' + r.json.next; }
        const deep = await time('/lives?limit=30&before=' + (t0 + 1000 * 100), 20);
        T.add('K08', '50,000 synthetic lives + 20,000 flower lines: load time and memory', d.json.lives === N && boot < 10000, `file ${(size / 1048576).toFixed(1)} MB; boot ${boot} ms (synchronous readFileSync + split, whole file as one string); rss ${rss.toFixed(0)} MB; lives=${d.json.lives}`);
        T.add('K09', 'query latency at 50,000 lives', l2.max < 200 && l3.max < 200, `GET /lives?limit=30 median ${l1.median}ms; /lives?born=<no match> (full scan) median ${l2.median}ms max ${l2.max}ms; /stats (full scan + sort) median ${l3.median}ms max ${l3.max}ms; /lives/:id ${l4.median}ms; /random ${l5.median}ms; deep page (before = oldest) median ${deep.median}ms — every page request scans from the newest record`);
        T.add('K10', 'paging over 40 pages × 30 at 50,000 lives: no duplicates, no gaps', seen === 1200 && dups === 0, `${seen} items, ${dups} duplicates`);
        await h.stop();
    }
    // ---- write errors ----
    {
        const dir = L.tmpDir();
        const h = await L.start({ dir, shellPrefix: 'ulimit -f 1' }); let r; for (let i = 0; i < 4 && !h.exited; i++) { r = await req(h, 'POST', '/lives', { code: codes[1 + i] }, fresh()); await L.sleep(150); } const d = await req(h, 'GET', '/health'); const exited = h.exited;
        T.add('K11', 'write error on the data file (simulated with ulimit -f 1 → EFBIG, same path as ENOSPC): the client is told 201, then the process dies on the unhandled write-stream error', exited ? false : (d.status === 200 ? 'INFO' : false), `POST→${r.status} ${r.text}; process ${exited ? 'EXITED code ' + exited.code : 'alive'}; health→${d.status || d.error}; last POST→${r.status || r.error}; stderr: ${h.stderr.split('\n').find(l => /ENOSPC|EFBIG|Error/.test(l)) || '(none)'} ${h.exited ? 'signal ' + h.exited.sig : ''}`);
        if (!exited) await h.stop();
    }
    {
        const dir = L.tmpDir(); const asFile = path.join(dir, 'iamafile'); fs.writeFileSync(asFile, 'x'); let msg = 'started'; try { const h = await L.start({ dir: asFile }); await h.stop(); } catch (e) { msg = e.message.replace(/\s+/g, ' ').slice(0, 160); }
        T.add('K12', 'DATA_DIR pointing at a regular file: fails fast at startup (no half-running server)', /exited/.test(msg), msg);
    }
    // ---- big-file cliff ----
    {
        const dir = L.tmpDir(), f = path.join(dir, `lives-${TAG}.jsonl`); const w = fs.openSync(f, 'w'); const chunk = Buffer.alloc(1048576, 0x78); chunk[1048575] = 0x0a; for (let i = 0; i < 540; i++) fs.writeSync(w, chunk); fs.closeSync(w);
        let msg = 'started'; let h; try { h = await L.start({ dir }); msg = `started in ${h.bootMs} ms, rss ${h.rss().toFixed(0)} MB`; await h.stop(); } catch (e) { msg = e.message.replace(/\s+/g, ' ').slice(0, 200); } fs.rmSync(dir, { recursive: true, force: true });
        T.add('K13', 'data file larger than V8’s max string (~512 MB ≈ 480,000 lives at 1.1 KB): server cannot start any more', /started/.test(msg) ? true : false, `540 MB file → ${msg}`);
    }
    T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
