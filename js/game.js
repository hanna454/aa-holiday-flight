// Alignable Air holiday flight: player app.
(async function () {
  const C = window.AA_CONTENT, ART = window.AA_ART, ANS = window.AA_ANSWERS, SET = window.AA_SETTINGS;
  const STAGES = ['lobby', 's1', 's2', 's3', 's4', 'fin', 'landed'];
  const PLAY = ['s1', 's2', 's3', 's4', 'fin'];
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sIdx = s => STAGES.indexOf(s || 'lobby');
  const stopOf = id => C.stops.find(s => s.id === id);
  const mmss = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

  $('logo').innerHTML = ART.logo(26, '#fff');

  // ---------- hashing ----------
  const enc = new TextEncoder();
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function sha(str) { return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(str))); }
  async function check(key, val) { const h = hex(await sha(`aa27|${key}|${norm(val)}`)).slice(0, 16); return ANS[key].includes(h); }
  async function decodeTag(stage, val) {
    const k = await sha(`tag|${norm(val)}`), b = ANS.tags[stage].match(/../g).map(x => parseInt(x, 16));
    return new TextDecoder().decode(new Uint8Array(b.map((x, i) => x ^ k[i])));
  }

  // ---------- audio ----------
  const SND = window.AA_SND;
  function beep(f, d, type) { SND.beep(f, d, type || 'triangle'); }
  const chime = () => { beep(784, .35, 'sine'); setTimeout(() => beep(1046, .5, 'sine'), 160); };
  const woohoo = () => { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, i === 4 ? .7 : .22, 'sine'), i * 90)); setTimeout(() => beep(1568, .5, 'triangle'), 520); };
  const thunk = () => beep(140, .12, 'sine');

  let voice = null;
  function playVoice(key, delay) { const a = (window.AA_AUDIO || {})[key]; if (!a || !a.src) return; try { if (voice) voice.pause(); const v = new Audio(a.src); voice = v; v.volume = 1; v.muted = SND.muted; SND.voice = v; setTimeout(() => { if (voice === v) v.play().catch(() => { }); }, delay || 0); } catch (e) { } }
  const playLeg = st => playVoice(st, 1400);
  const legMs = st => { const a = (window.AA_AUDIO || {})[st]; return ((a && a.sec) ? Math.max(12000, a.sec * 1000 + 5000) : SET.flightMs); };

  // ---------- state ----------
  const sync = await window.AA_SYNC();
  let me = {}; try { me = JSON.parse(sessionStorage.getItem('aa-me')) || {}; } catch (e) { }
  const saveMe = () => { try { sessionStorage.setItem('aa-me', JSON.stringify(me)); } catch (e) { } };
  let lockUntil = 0;
  let row = null, game = {}, unRow = null, lastKey = '', lastStage = null, wasFlying = null, crateOrder = null, deskFlip = null;
  const rowPath = () => 'rows/' + me.row;


  function joinRow() {
    if (unRow) unRow();
    unRow = sync.on(rowPath(), r => { const prev = row; row = r || {}; onRowChange(prev); render(); });
    heartbeat();
  }
  async function heartbeat() {
    if (!me.row) return;
    await sync.update(rowPath() + '/players/' + sync.uid, { name: me.name, box: me.box, seen: sync.now(), online: true });
    if (row && !row.lobbyAt && (!row.stage || row.stage === 'lobby')) sync.transact(rowPath(), cur => { if (!cur || cur.lobbyAt || (cur.stage && cur.stage !== 'lobby')) return undefined; cur.lobbyAt = sync.now(); return cur; });
  }

  // ---------- helpers on row ----------
  const stage = () => (row && row.stage) || 'lobby';
  const flying = () => row && row.arriveAt && sync.now() < row.arriveAt && PLAY.includes(stage());
  const atGate = () => row && PLAY.includes(stage()) && stage() !== 's1' && !row.arriveAt && !row.forced;
  const myRoles = st => { const p = row && row.players && row.players[sync.uid]; return (p && p.roles && p.roles[st]) || {}; };
  const players = () => Object.entries((row && row.players) || {}).map(([id, p]) => ({ id, ...p, on: p.online !== false && sync.now() - (p.seen || 0) < 70000 }));
  const PARTS = { s1: ['Card A', 'Card B'], s2: ['Ticket A', 'Ticket B'], s3: ['Word 1', 'Word 2'] };
  const partDone = (st, p) => !!(row && row.parts && row.parts[st] && row.parts[st][p]);
  const givenHints = st => { const v = row && row.hints && row.hints[st]; return Array.isArray(v) ? v : Array.from({ length: v || 0 }, (_, i) => i); };
  const nextHint = (st, cur) => { const v = cur.hints && cur.hints[st], given = Array.isArray(v) ? v : Array.from({ length: v || 0 }, (_, i) => i); const pd = p => !!(cur.parts && cur.parts[st] && cur.parts[st][p]); return C.hints[st].findIndex((h, i) => !given.includes(i) && (h.p === '*' || !pd(h.p))); };
  const hintsLeft = () => SET.hintBudget - ((row && row.hintsUsed) || 0);
  const elapsed = () => { if (!row || !row.startedAt) return 0; const end = row.finishedAt || sync.now(); return end - row.startedAt + ((row.hintsUsed || 0) * SET.hintPenaltySec * 1000); };

  function onRowChange(prev) {
    const st = stage(), ps = prev && prev.stage;
    if (ps && ps !== st) {
      const i = PLAY.indexOf(ps);
      if (i >= 0 && i < 4 && row.tags && row.tags[ps] && !row.forced) woohoo();
      if (st === 'landed') { closeOv(); $('toast').classList.remove('on'); SND.landed(); woohoo(); confetti(); playVoice('landing', 2200); }
    }
    lastStage = st;
  }

  // ---------- game-wide host controls ----------
  function applyGame() {
    const b = $('banner');
    const parts = [];
    if (game.banner) parts.push(esc(game.banner));
    if (game.endsAt && game.phase !== 'ended') parts.push('Party clock: <span id="partyclock">' + mmss(game.endsAt - sync.now()) + '</span>');
    b.innerHTML = parts.join(' · '); b.classList.toggle('on', parts.length > 0);
    if (row && game.phase === 'finale' && game.tags && ['lobby', 's1', 's2', 's3', 's4'].includes(stage())) {
      $('toast').classList.remove('on');
      sync.transact(rowPath(), cur => {
        if (!cur || !['lobby', 's1', 's2', 's3', 's4'].includes(cur.stage || 'lobby')) return undefined;
        if (!cur.startedAt) cur.startedAt = sync.now();
        cur.stopsDone = Object.keys(cur.tags || {}).length; cur.forced = true;
        cur.tags = Object.assign({}, game.tags, cur.tags || {}); cur.stage = 'fin'; cur.arriveAt = sync.now() + legMs('fin'); return cur;
      });
    }
  }

  // ---------- top bar ----------
  function bar() {
    const st = stage(), started = row && row.startedAt;
    $('clock').hidden = !started; $('calls').hidden = !started; $('logbtn').hidden = !started; $('boxbtn').hidden = !(me.row && me.name); $('notesbtn').hidden = !(me.row && me.name);
    if (started) { $('clock').textContent = 'Flight time ' + mmss(elapsed()); $('calls').textContent = 'Cockpit calls left: ' + Math.max(0, hintsLeft()); }
    const f = $('fno');
    if (st === 'fin' && !flying() && !atGate()) { f.hidden = false; f.textContent = 'Flight ????-????'; f.classList.add('glitch'); }
    else if (st === 'landed') { f.hidden = false; f.textContent = 'Flight ALGN-2027'; f.classList.remove('glitch'); }
    else { f.hidden = true; f.classList.remove('glitch'); }
    const tags = (row && row.tags) || {};
    $('bartags').innerHTML = ['s1', 's2', 's3', 's4'].filter(s => tags[s]).map(s => `<span class="mini" title="Souvenir tag from ${stopOf(s).short}">${ART.tagFront(stopOf(s).short, stopOf(s).icon)}</span>`).join('');
  }
  setInterval(() => {
    if (row && row.startedAt && !row.finishedAt) $('clock').textContent = 'Flight time ' + mmss(elapsed());
    const pc = $('partyclock'); if (pc && game.endsAt) pc.textContent = mmss(game.endsAt - sync.now());
    const fl = flying(); if (wasFlying !== null && fl !== wasFlying) { if (!fl) arrived(); else { SND.depart(); playLeg(stage()); } render(true); } wasFlying = fl;
    if (row && stage() === 'lobby' && row.lobbyAt) { const left = row.lobbyAt + SET.lobbySec * 1000 - sync.now(), lc = $('lobbyclock'); if (lc) lc.textContent = left > 0 ? Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0') : 'now'; if (left <= 0) board(); }
    const cd = $('landin'); if (cd && row && row.arriveAt) cd.textContent = Math.max(0, Math.ceil((row.arriveAt - sync.now()) / 1000));
  }, 400);

  function arrived() {
    const st = stage(); if (atGate()) return; SND.arrive(st); const e = C.log.filter(x => x.when === st && (x.kind === 'arrive' || x.kind === 'glitch'));
    if (st === 'fin') { playVoice('glitch', 4200); $('toast').classList.remove('on'); beep(330, .3, 'triangle'); setTimeout(() => beep(262, .4, 'triangle'), 220); return; }
    if (e.length) { toast(e[e.length - 1].text); chime(); }
  }

  // ---------- render ----------
  function render(force) {
    bar();
    const app = $('app');
    if (game.phase === 'ended' && row && row.startedAt) { const k = 'ended'; if (k !== lastKey) { lastKey = k; app.innerHTML = viewEnded(); } return; }
    if (!me.row || !me.name) { const k = 'join'; if (k !== lastKey || force) { lastKey = k; app.innerHTML = viewJoin(); bindJoin(); } return; }
    if (!row) return;
    const st = stage(), fl = flying();
    const gate = atGate(), key = [st, fl, gate, !!(row && row.holdOk), JSON.stringify(myRoles(st)), me.box].join('|');
    if (key !== lastKey || force) {
      lastKey = key;
      if (st === 'lobby') { app.innerHTML = viewLobby(); bindLobby(); }
      else if (st === 'landed') app.innerHTML = viewLanded();
      else if (gate) { app.innerHTML = viewStamp(); bindStamp(); }
      else if (fl) app.innerHTML = viewFlight();
      else { app.innerHTML = viewStop(st); bindStop(st); SND.ambientFor(st); }
      window.scrollTo({ top: 0 });
    }
    live();
  }

  // Parts that change without a full re-render (who holds roles, hints, passengers)
  function live() {
    const st = stage();
    const tn = $('tname'); if (tn && document.activeElement !== tn && row && (row.name || '') !== tn.value) tn.value = row.name || '';
    const px = $('pax'); if (px) px.innerHTML = players().map(p => `<span class="chip ${p.id === sync.uid ? 'me' : ''}"><span class="${p.on ? '' : 'off'}">${esc(p.name)}</span>${p.box === 'special' ? ' · allergy friendly' : ''}</span>`).join('');
    document.querySelectorAll('[data-role]').forEach(b => {
      const r = b.dataset.role; const who = players().filter(p => p.roles && p.roles[st] && p.roles[st][r]).map(p => esc(p.name));
      const mine = !!myRoles(st)[r], taken = !mine && roleHolder(st, r);
      b.classList.toggle('on', mine); b.classList.toggle('taken', !!taken); const w = b.querySelector('.who'); if (w) w.innerHTML = mine ? 'You' : taken ? esc(taken.name) : 'Open';
    });
    const np = $('notepad'); if (np && row && document.activeElement !== np && (row.notes || '') !== np.value) np.value = row.notes || '';
    const nb = $('notesby'); if (nb && row) nb.textContent = row.notesBy ? 'Last edit: ' + row.notesBy : '';
    const hl = $('hintlist'); if (hl) { hl.innerHTML = givenHints(st).map(i => C.hints[st][i]).filter(Boolean).map(h => `<li>${esc(h.t || h)}</li>`).join(''); }
    if (PARTS[st] || st === 's4') ['a', 'b'].forEach(p => { const el = $(p === 'a' ? 'ans' : 'ans2'); if (el && partDone(st, p) && !el.disabled) { el.value = row.parts[st][p]; el.disabled = true; el.classList.add('good'); } });
    const hb = $('hintbtn'); if (hb) { const more = nextHint(st, row) >= 0; const left = hintsLeft(); hb.disabled = false; hb.textContent = !more ? 'No more hints here' : left <= 0 ? 'Hang in there, passengers' : `Call the cockpit (+2 min, ${left} left)`; }
    const ll = $('loglist'); if (ll) ll.innerHTML = logEntries().map(e => `<div class="entry"><div class="k">${e.kind === 'tower' ? 'Morristown tower' : 'Captain Allie'}</div>${esc(e.text)}${e.special ? `<div class="sp">${esc(e.special)}</div>` : ''}</div>`).reverse().join('');
  }
  function roleHolder(st, r) { return players().find(p => p.id !== sync.uid && p.on && p.roles && p.roles[st] && p.roles[st][r]); }
  function openRoles(st) { const held = {}; players().forEach(p => { if ((p.on || p.id === sync.uid) && p.roles && p.roles[st]) Object.keys(p.roles[st]).forEach(k => held[k] = 1); });
    if (st === 's1') { const need = []; if (!held.a) need.push('Bartender A'); if (!held.b) need.push('Bartender B'); if (!held.p1) need.push('Pantry 1'); if (!held.p2 && !held.p23) need.push('Pantry 2'); if (!held.p3 && !held.p23) need.push('Pantry 3'); return need; }
    if (st === 's2') return C.roles.s2.filter(r => !held[r.id]).map(r => r.name);
    return []; }
  function logEntries() { const i = sIdx(stage()); return C.log.filter(e => sIdx(e.when) <= i && !(e.when === stage() && flying() && e.kind !== 'snack' && e.kind !== 'preflight')); }

  // ---------- views ----------
  function allie(text, special, glitch) { return `<div class="allie ${glitch ? 'glitchy' : ''}"><div class="av">${ART.logo(28, '#fff')}</div><div class="bub"><div class="who">Captain Allie</div>${esc(text)}${special ? `<div class="sp">${esc(special)}</div>` : ''}</div></div>`; }

  function viewJoin() {
    const rows = `<option value="" ${me.row ? '' : 'selected'} disabled>Choose your team</option>` + Array.from({ length: SET.maxRows }, (_, i) => `<option value="${i + 1}" ${me.row == i + 1 ? 'selected' : ''}>Team ${i + 1}</option>`).join('');
    return `<div class="eyebrow">${ART.icon('bridge', 18)} Alignable holiday party</div>
<h1 class="title">Your holiday flight is now boarding.</h1>
<p class="lead">Check in with the team number you were given. Everyone on your team flies together.</p>
<div class="pass"><div class="main"><div class="k">Boarding pass</div><div class="route-big">Brooklyn → Chicago → La Grange → Los Angeles → Morristown</div>
<form class="form" id="joinf"><label>Passenger name<input id="jn" maxlength="24" value="${esc(me.name || '')}" placeholder="First name" autocomplete="given-name"></label>
<label>Your team<select id="jr">${rows}</select></label>
<div><div style="margin-bottom:4px;font-weight:600">In-flight meal (snack box)</div><div class="seg"><button type="button" data-box="standard" class="${me.box !== 'special' ? 'on' : ''}">Standard</button><button type="button" data-box="special" class="${me.box === 'special' ? 'on' : ''}">Allergy friendly</button></div></div>
<button class="primary" type="submit">Check in</button><div class="msg bad" id="jmsg"></div></form></div>
<div class="stub"><div class="k">Gate</div><div class="v" style="font-size:44px">B12</div><div class="k" style="margin-top:10px">Carry-on</div><div>Your snack box, unopened</div><div class="k" style="margin-top:10px">Captain</div><div>Allie</div><div class="stubmark">${ART.logo(56, 'rgba(255,255,255,.9)')}</div></div></div>`;
  }
  function bindJoin() {
    let box = me.box || 'standard';
    document.querySelectorAll('[data-box]').forEach(b => b.onclick = () => { box = b.dataset.box; document.querySelectorAll('[data-box]').forEach(x => x.classList.toggle('on', x === b)); });
    $('joinf').onsubmit = e => { e.preventDefault(); const n = $('jn').value.trim(); if (!n) { $('jmsg').textContent = 'Add your name first'; return; } if (!$('jr').value) { $('jmsg').textContent = 'Pick your team number'; return; } me = { name: n, row: $('jr').value, box }; saveMe(); lastKey = ''; joinRow(); };
    $('jn').oninput = () => $('jmsg').textContent = '';
  }

  function viewLobby() {
    return `<div class="eyebrow">${ART.icon('bridge', 18)} Gate B12 · Team ${esc(me.row)}</div>
<h1 class="title">Welcome aboard, ${esc(me.name)}.</h1>
<p class="lead">Wait for everyone on your team to check in, pick a team name, then board together. Doors close in <b id="lobbyclock">2:00</b>.</p>
<div class="grid2"><div class="stack"><div class="panel"><h3>Name your crew</h3><div class="answer" style="margin-top:10px"><input id="tname" maxlength="28" placeholder="Team name" value="${esc(row.name || '')}" autocomplete="off"><button id="tsave">Save</button></div><div class="msg" id="tmsg"></div></div>
<div class="panel"><h3>Passengers on Team ${esc(me.row)}</h3><div class="pax" id="pax"></div>
<ul class="rules"><li>Cameras on, talk it out.</li><li>Each puzzle has roles. One person per role, and you only see your own piece.</li><li>No screen sharing. Describe what you see out loud.</li><li>Stuck? Call the cockpit for a hint. Each call adds 2 minutes.</li></ul>
<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><button class="primary" id="boardbtn">Everyone's here: board the plane</button><button id="switch">Change team or meal</button></div></div></div>
${allie(C.log[0].text)}</div>`;
  }
  let boarding = false;
  function board() { if (boarding) return; boarding = true; sync.transact(rowPath(), cur => { if (!cur || (cur.stage && cur.stage !== 'lobby')) return undefined; cur.stage = 's1'; cur.startedAt = sync.now(); cur.arriveAt = sync.now() + legMs('s1'); return cur; }).finally(() => setTimeout(() => boarding = false, 2000)); }
  function bindLobby() {
    $('boardbtn').onclick = board;
    const ts = () => { const v = $('tname').value.trim().slice(0, 28); sync.update(rowPath(), { name: v || null }); $('tmsg').className = 'msg ok'; $('tmsg').textContent = v ? 'Saved. Your whole team sees it.' : ''; };
    $('tsave').onclick = ts; $('tname').addEventListener('keydown', e => { if (e.key === 'Enter') ts(); });
    $('switch').onclick = () => { me.row = null; saveMe(); if (unRow) unRow(); row = null; lastKey = ''; render(true); };
  }

  function viewFlight() {
    const st = stage(), i = PLAY.indexOf(st), dest = stopOf(st);
    const snack = C.log.filter(e => e.when === st && (e.kind === 'snack' || e.kind === 'preflight'));
    const e = snack[snack.length - 1] || { text: '' };
    const txt = st === 's1' ? "Welcome aboard, everyone. We're all checked in and cleared for departure. Cabin crew, prepare for takeoff. Next stop: Brooklyn." : e.text;
    return `<div class="flight"><div class="eyebrow" style="justify-content:center">${st === 'fin' ? 'Final approach' : st === 's1' ? 'Now departing Gate B12' : 'Wheels up'} · landing in <span id="landin"></span> sec</div>
<h1 class="title" style="text-align:center">Next stop: ${esc(dest.city)}</h1>
${ART.routeStrip(C.stops, i)}
${ART.windowScene()}
<div class="flightbar"><span>${i === 0 ? 'Gate B12' : esc(stopOf(PLAY[i - 1]).short)}</span><span class="trk"><span class="pl" style="--dur:${Math.max(1, (row.arriveAt - sync.now()) / 1000).toFixed(1)}s"><svg width="26" height="26" viewBox="0 0 24 24"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)"/></svg></span></span><span>${esc(dest.short)}</span></div>
<div style="display:flex;justify-content:center">${allie(txt, st !== 's1' ? e.special : null)}</div></div>`;
  }

  function viewStamp() {
    const st = stage(), prev = PLAY[PLAY.indexOf(st) - 1], s = stopOf(prev), t = (row.tags && row.tags[prev]) || '? · ?', [l, d] = t.split(' · '), next = stopOf(st);
    return `<div class="stamped"><div class="stampbig">${ART.stamp(s.short, s.icon, true)}</div><div class="eyebrow" style="justify-content:center">Stop ${PLAY.indexOf(prev) + 1} complete</div><h1 class="title" style="text-align:center">Stamped in ${esc(s.short)}!</h1><p class="lead" style="text-align:center;margin:0 auto 10px">Souvenir luggage tag added to your bag. Hang on to it.</p><div class="tagbig">${ART.tagFront(s.short, s.icon)}</div><button class="primary big" id="flygo">${st === 'fin' ? 'Begin final approach to Morristown' : 'Fly to ' + esc(next.short)}</button><p class="muted" style="text-align:center;font-size:14px">One tap takes the whole team.</p></div>`;
  }
  function bindStamp() { confetti(); $('flygo').onclick = () => sync.transact(rowPath(), cur => { if (!cur || cur.arriveAt || cur.stage !== stage()) return undefined; cur.arriveAt = sync.now() + legMs(cur.stage); return cur; }); }

  function cockpit(st) { return `<div class="cockpit"><button id="hintbtn"></button><span class="muted" style="font-size:14px">Your team shares ${SET.hintBudget} calls for the whole flight.</span><ol id="hintlist"></ol></div>`; }
  function answerBox(st) { const [la, lb] = PARTS[st]; return `<div class="panel" style="margin-top:16px"><div style="font-weight:700;margin-bottom:6px">Team answer</div><div class="answer two"><input id="ans" placeholder="${la}" aria-label="${la}" autocomplete="off"><input id="ans2" placeholder="${lb}" aria-label="${lb}" autocomplete="off"><button class="primary" id="submit">Submit</button></div><div class="muted" style="font-size:13px;margin-top:4px">One answer per team. Anyone can type it in, and it counts for everyone. Each box locks in as soon as it's right, so you can submit one at a time.</div><div class="msg" id="amsg"></div>${cockpit(st)}</div>`; }
  function rolePicker(st, note) {
    return `<div class="roles">${C.roles[st].map(r => `<button class="role" data-role="${r.id}"><span>${r.name}</span><small>${r.blurb}</small><span class="who"></span></button>`).join('')}</div><p class="muted" style="margin:-6px 0 4px;font-size:14px">${note}</p><div class="msg bad" id="rolemsg" style="margin:0 0 12px;min-height:1.2em"></div>`;
  }
  function head(st) { const s = stopOf(st); return `<div class="eyebrow">${ART.icon(s.icon, 18)} Stop ${PLAY.indexOf(st) + 1} of 5 · ${esc(s.city)} · ${esc(s.maker)}</div><h1 class="title">${esc(s.title)}</h1>`; }

  function viewStop(st) {
    if (st === 's1') return viewS1(); if (st === 's2') return viewS2(); if (st === 's3') return viewS3(); if (st === 's4') return viewS4(); return viewFin();
  }

  function viewS1() {
    const R = myRoles('s1'), any = Object.keys(R).length;
    const rowsShown = [R.p1, R.p2 || R.p23, R.p3 || R.p23];
    const fills = ['#d97a3a', '#e9c56a', '#a33b3b', '#efe0b0', '#c43a6b', '#7b4a26', '#d9b36a', '#7a8a3a', '#2c2c2a', '#5a3a2a', '#e8d84a', '#8a4a2a', '#e8b24a', '#6a8a5a', '#c0392b', '#8a5a3a', '#f08a5a', '#5a3a1a'];
    const shelves = C.jars.map((r, i) => rowsShown[i] ? `<div class="rowlab">Row ${i + 1}</div><div class="shelf">${r.map((j, k) => `<div class="jar"><div class="lid"></div><div class="neck"></div><div class="glass"><div class="fill" style="background:${fills[i * 6 + k]}"></div><div class="lab">${j}</div></div></div>`).join('')}</div>` : '').join('');
    const card = (t, lines) => `<div class="card"><h3>${t}</h3><div class="line">${lines}</div><div class="hand" style="margin-top:4px">A dash to start, a twist to finish.</div></div>`;
    const cards = (R.a ? card('Hella house bitters · card A', C.cardA.map(w => w.join('<br>')).join('<br><span style="display:block;height:16px"></span>')) : '') + (R.b ? card('Hella house bitters · card B', C.cardB.map(l => l.startsWith('Crack') ? `<em>${l}</em>` : l).join('<br>')) : '');
    return `${head('s1')}<p class="lead">Grab your drink. Each passenger takes a role and sees only their piece, so talk it out.</p>
${rolePicker('s1', 'One person per role. Fewer than 6 of you? Someone takes two roles, or use Pantry 2 and 3. Tap your role again to give it up.')}
${any ? `<div class="grid2">${shelves ? `<div class="panel">${shelves}</div>` : ''}<div class="stack">${cards}</div></div>` : `<div class="pickrole">Pick your role above to see your piece of the puzzle.</div>`}
${answerBox('s1')}`;
  }

  function viewS2() {
    const R = myRoles('s2'), any = Object.keys(R).length;
    const tk = (t, lines) => `<div class="card"><h3>${t}</h3><div class="line">${lines[0]}<br>${lines.slice(1).map((l, i) => `${i + 1}. ${l}`).join('<br>')}</div></div>`;
    const tickets = (R.ca ? tk('Conductor A ticket', C.ticketA) : '') + (R.cb ? tk('Conductor B ticket', C.ticketB) : '');
    const map = (R.n || R.s) ? `<div class="panel" style="padding:10px">${ART.transitMap(C.stations)}</div>` : '';
    return `${head('s2')}<p class="lead">PwP Treats provides job training for veterans and Chicagoans experiencing homelessness. Ride their line and note where each leg ends.</p>
${rolePicker('s2', 'One person per role. Fewer than 4 of you? Someone takes two. Map North and Map South each see half the map; both see the Green Line.')}
${any ? `<div class="grid2">${map || '<div></div>'}<div class="stack">${tickets}</div></div>` : `<div class="pickrole">Pick your role above to see your piece of the puzzle.</div>`}
${answerBox('s2')}`;
  }

  function viewS3() {
    const items = ART.ITEMS.map((it, i) => `<button class="obj" data-i="${i}" aria-label="Pick up ${esc(it.name)}" style="left:${it.x}%;top:${it.y}%;width:${it.w}%;transform:rotate(${it.r}deg)">${it.thumb}</button>`).join('');
    return `${head('s3')}<p class="lead">Kay's praline recipe came from her Cherokee grandmother. Everyone sees the same table. Click anything to pick it up.</p>
<div class="desk" id="desk"><div class="grain"></div>${items}</div>
${answerBox('s3')}`;
  }

  function viewS4() {
    return `${head('s4')}<p class="lead">Step inside La Monarca's original bakery. Three riddles, three things to find. Ended up on the street? Reopen the tour.</p>
<p><a class="primary" style="display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:12px;text-decoration:none;color:#fff;background:var(--purple)" href="${C.tourUrl}" target="_blank" rel="noopener">Open the 360° bakery tour</a></p>
<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:20px">${C.riddles.map((r, i) => `<div class="riddle"><span class="num">${['I', 'II', 'III'][i]}</span><div class="hand" style="margin-top:8px">${esc(r)}</div></div>`).join('')}</div>
<div class="panel" style="margin-top:16px"><div class="eq">[I] <span class="blank">_ _ _ _</span> × [III] <span class="blank">_</span> = <input id="ans" inputmode="numeric" aria-label="Equation answer" autocomplete="off"></div>
<div class="eq">[II] = <input id="ans2" aria-label="Riddle II answer" autocomplete="off" style="width:240px"></div><div class="muted" style="font-size:13px">One answer per team. Anyone can type it in, and it counts for everyone. Each answer locks in as soon as it's right.</div>
<div class="answer"><button class="primary" id="submit">Submit both</button></div><div class="msg" id="amsg"></div>${cockpit('s4')}</div>`;
  }

  function viewFin() {
    const box = me.box === 'special' ? 'special' : 'standard';
    const glitch = C.log.find(e => e.kind === 'glitch'), tower = C.log.find(e => e.kind === 'tower');
    return `<div class="eyebrow">${ART.icon('pretzel', 18)} Final approach · Morristown, NJ · Savor by Suzie</div><h1 class="title">Cargo check</h1>
<div class="stack" style="margin-bottom:18px">${allie(glitch.text, null, true)}<div class="allie"><div class="av" style="background:var(--night)">${ART.icon('train', 26)}</div><div class="bub"><div class="who">Morristown tower</div>${esc(tower.text.replace(/^Morristown tower: /, ''))}</div></div></div>
<div class="panel"><h3 style="margin-bottom:6px">Your ${box === 'special' ? 'allergy-friendly ' : ''}cargo</h3><p class="muted" style="margin:0 0 12px">Drag each crate into the hold, or tap a crate then tap a slot.</p>
<div class="hold" id="hold">${[1, 2, 3, 4].map(n => `<div class="slot" data-slot="${n - 1}"><span class="sl">Loads ${['first', 'second', 'third', 'fourth'][n - 1]}</span></div>`).join('')}</div>
<div class="dock" id="dock" style="margin-top:12px"></div>
<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px"><button class="primary" id="doors">Close the cargo doors</button><div class="msg" id="holdmsg" style="margin:0"></div></div>
</div>
<div class="panel" style="margin-top:16px"><div class="confirm"><label for="ans">Confirm flight</label><input id="ans" placeholder="____-____" maxlength="10" autocomplete="off"><button class="primary" id="submit">Request landing</button></div><div class="muted" style="font-size:13px;margin-top:4px">One answer per team. Anyone can type it in, and it counts for everyone.</div><div class="msg" id="amsg"></div>${cockpit('fin')}</div>`;
  }

  function viewLanded() {
    const t = mmss(elapsed()), land = C.log.find(e => e.kind === 'landing');
    return `<div class="landed"><div class="eyebrow">Landed · Morristown, NJ</div><div class="bignum">ALGN-2027</div>
<h1 class="title">Cleared to land. Happy 2027!</h1>${allie(land.text)}
<div class="panel" style="display:flex;gap:28px;justify-content:center;flex-wrap:wrap"><div><div class="muted">Flight time</div><div class="bignum" style="font-size:36px">${t}</div></div><div><div class="muted">Cockpit calls</div><div class="bignum" style="font-size:36px">${(row.hintsUsed || 0)}</div></div><div><div class="muted">Team</div><div class="bignum" style="font-size:36px">${esc(row.name || me.row)}</div></div></div>
<div class="backroom">Open your pretzels and head back to the main room. The leaderboard is up!</div></div>`;
  }
  function viewEnded() {
    return `<div class="landed"><div class="eyebrow">Thanks for flying Alignable Air</div><h1 class="title">That's a wrap on today's flight.</h1><p class="lead">Head back to the main room for the leaderboard and the pretzel toast.</p>${ART.logo(80, 'var(--purple)')}</div>`;
  }

  // ---------- binding ----------
  function bindStop(st) {
    document.querySelectorAll('[data-role]').forEach(b => b.onclick = () => {
      const R = Object.assign({}, myRoles(st)); if (R[b.dataset.role]) delete R[b.dataset.role]; else {
        const shake = msg => { b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 220); const rm = $('rolemsg'); if (rm && msg) { rm.textContent = msg; setTimeout(() => { if (rm.textContent === msg) rm.textContent = ''; }, 4000); } };
        const h = roleHolder(st, b.dataset.role); if (h) { shake(h.name + ' has that one.'); return; }
        const w = id => (st === 's1' && id === 'p23') ? 2 : 1, total = st === 's1' ? 5 : C.roles[st].length;
        const crew = Math.max(1, players().filter(p => p.on || p.id === sync.uid).length), cap = Math.ceil(total / crew);
        const mine = Object.keys(R).reduce((n, k) => n + w(k), 0);
        if (mine + w(b.dataset.role) > cap) { shake('Leave some for your crew. Give up a role first, or wait for a teammate to drop.'); return; }
        R[b.dataset.role] = true; }
      sync.update(rowPath() + '/players/' + sync.uid, { ['roles/' + st]: Object.keys(R).length ? R : null });
    });
    const hb = $('hintbtn'); if (hb) hb.onclick = () => {
      sync.transact(rowPath(), cur => { if (!cur) return undefined; const used = cur.hintsUsed || 0, i = nextHint(st, cur); if (used >= SET.hintBudget || i < 0) return undefined; cur.hints = cur.hints || {}; const v = cur.hints[st], given = Array.isArray(v) ? v.slice() : Array.from({ length: v || 0 }, (_, k) => k); given.push(i); cur.hints[st] = given; cur.hintsUsed = used + 1; return cur; });
      beep(660, .15);
    };
    const sub = $('submit'), a = $('ans'), m = $('amsg');
    if (a) a.addEventListener('input', () => { m.textContent = ''; m.className = 'msg'; });
    const a2 = $('ans2'); if (a2) a2.addEventListener('input', () => { m.textContent = ''; m.className = 'msg'; });
    if (sub) sub.onclick = () => submit(st);
    if (a) a.addEventListener('keydown', e => { if (e.key === 'Enter') submit(st); });
    if (st === 's2') applyMapHide();
    if (st === 's3') bindDesk();
    if (st === 'fin') bindCargo();
  }
  function applyMapHide() { const R = myRoles('s2'); const n = $('hideN'), s = $('hideS'); if (!n) return; n.style.display = R.s && !R.n ? '' : 'none'; s.style.display = R.n && !R.s ? '' : 'none'; }

  async function submit(st) {
    const a = $('ans'), m = $('amsg'); m.className = 'msg';
    const two = !!(PARTS[st] || st === 's4'), b = $('ans2');
    if (two ? (!a.value.trim() && !(b && b.value.trim())) : !a.value.trim()) { m.className = 'msg bad'; m.textContent = 'Enter an answer first'; return; }
    const need = openRoles(st);
    if (need.length && !a.dataset.warned) { a.dataset.warned = 1; m.className = 'msg bad'; m.textContent = 'Heads up: nobody has claimed ' + need.join(', ') + ' yet. Press Submit again to send anyway.'; return; }
    if (st === 'fin' && !(row && row.holdOk)) { m.className = 'msg bad'; m.textContent = 'Tower: "Load your hold and close the cargo doors first."'; return; }
    let ok;
    if (two) {
      const got = {}, res = {};
      for (const [p, el] of [['a', a], ['b', b]]) { if (partDone(st, p)) { got[p] = row.parts[st][p]; continue; } const v = el.value.trim(); if (v && await check(st + p, v)) { got[p] = v; res[p] = true; } else if (v) res[p] = false; }
      const newly = Object.keys(res).filter(p => res[p]);
      if (newly.length) { const patch = {}; newly.forEach(p => patch[p] = got[p]); await sync.update(rowPath() + '/parts/' + st, patch); chime(); }
      ok = !!(got.a && got.b);
      if (!ok) {
        const lab = p => PARTS[st] ? PARTS[st][p === 'a' ? 0 : 1] : (p === 'a' ? 'The equation' : 'Riddle II');
        const wrong = Object.keys(res).filter(p => !res[p]);
        m.className = newly.length && !wrong.length ? 'msg ok' : 'msg bad';
        m.textContent = [newly.map(p => lab(p) + ' is right!').join(' '), wrong.map(p => lab(p) + " isn't quite it.").join(' ')].filter(Boolean).join(' ') + (got.a || got.b ? ' Keep going on the other one.' : '');
        if (wrong.length) { beep(196, .18, 'sine'); setTimeout(() => beep(165, .25, 'sine'), 140); }
        return;
      }
      a.value = got.a; if (b) b.value = got.b;
    } else ok = await check(st, a.value);
    if (!ok) { m.className = 'msg bad'; m.textContent = st === 's4' ? "Something's off. Check both answers." : st === 'fin' ? 'Tower: "Negative. That flight is not on our board."' : 'Not quite. Keep at it.'; beep(196, .18, 'sine'); setTimeout(() => beep(165, .25, 'sine'), 140); return; }
    m.className = 'msg ok'; m.textContent = 'Correct!';
    if (st === 'fin') { await sync.transact(rowPath(), cur => { if (!cur || cur.stage !== 'fin') return undefined; cur.stage = 'landed'; cur.finishedAt = sync.now(); return cur; }); return; }
    const tagTxt = await decodeTag(st, st === 's4' ? a.value : (PARTS[st] ? a.value + ' ' + b.value : a.value)), next = PLAY[PLAY.indexOf(st) + 1];
    await sync.transact(rowPath(), cur => { if (!cur || cur.stage !== st) return undefined; cur.tags = cur.tags || {}; cur.tags[st] = tagTxt; cur.solved = cur.solved || {}; cur.solved[st] = sync.now(); cur.stage = next; cur.arriveAt = null; return cur; });
  }

  // ---------- Stop 3: pick up and flip ----------
  function bindDesk() {
    $('desk').onclick = e => { const b = e.target.closest('.obj'); if (!b) return; const it = ART.ITEMS[+b.dataset.i]; deskFlip = { it, back: false }; showItem(); beep(520, .06); };
  }
  function showItem() {
    const { it, back } = deskFlip;
    openOv(`<div style="text-align:left">${back ? it.back : it.front}</div><div style="display:flex;gap:10px;justify-content:center;margin-top:16px">${it.back ? `<button id="flip">${back ? 'Flip it back' : 'Flip it over'}</button>` : ''}<button class="primary" id="putdown">Put it down</button></div>`);
    const f = $('flip'); if (f) f.onclick = () => { deskFlip.back = !deskFlip.back; showItem(); beep(300, .05); };
    $('putdown').onclick = closeOv; $('putdown').focus();
  }

  // ---------- Finale: load the hold ----------
  function bindCargo() {
    const box = me.box === 'special' ? 'special' : 'standard', list = C.manifest[box], tags = (row && row.tags) || {};
    if (!crateOrder || crateOrder.box !== box) crateOrder = { box, slots: [null, null, null, null] };
    const crate = i => { const c = list[i], t = tags[c.tagStop], s = stopOf(c.tagStop); const [l, d] = t ? t.split(' · ') : ['?', '?']; const open = row && row.holdOk; return `<div class="crate${open ? ' sealed' : ''}" data-c="${i}" tabindex="0" role="button" aria-label="Crate: ${esc(c.name)}"><div class="nm">${esc(c.name)}</div><div class="mk">${esc(c.maker)}</div><div class="tg flip"><div class="f">${ART.tagFront(s.short, s.icon)}</div><div class="b">${ART.tag(l, d)}</div></div></div>`; };
    const carry = box === 'special' ? ['Cheese-less crackers · Every Body Eat', 'Garlic and herb pretzels · Savor by Suzie'] : ['Garlic and herb pretzels · Savor by Suzie'];
    let sel = null;
    const RIGHT = ['s1', 's4', 's2', 's3'];
    if (row && row.holdOk) crateOrder.slots = RIGHT.map(t => list.findIndex(x => x.tagStop === t));
    function draw() {
      document.querySelectorAll('#hold .slot').forEach((s, n) => { const c = crateOrder.slots[n]; s.innerHTML = `<span class="sl">Loads ${['first', 'second', 'third', 'fourth'][n]}</span>${c !== null ? crate(c) : ''}`; });
      $('dock').innerHTML = list.map((_, i) => crateOrder.slots.includes(i) ? '' : crate(i)).join('') + carry.map(c => `<div class="crate carry"><div class="nm">Carry-on</div><div class="mk">${esc(c)}</div><div class="mk" style="margin-top:6px">Save for landing</div></div>`).join('');
      const dc = $('doors'), filled = crateOrder.slots.every(x => x !== null);
      if (dc) { dc.hidden = !!(row && row.holdOk); dc.disabled = !filled || Date.now() < lockUntil; }
      if (row && row.holdOk) { setTimeout(() => document.querySelectorAll('.tg.flip').forEach((t, k) => setTimeout(() => t.classList.add('over'), k * 250)), 300); $('holdmsg').className = 'msg ok'; $('holdmsg').textContent = 'Cargo doors closed. Tower: "Read me the backs of your tags, in loading order."'; return; }
      document.querySelectorAll('.crate[data-c]').forEach(el => { el.onpointerdown = e => startDrag(e, +el.dataset.c, el); el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { sel = +el.dataset.c; el.style.outline = '3px solid var(--yellow)'; } }; });
    }
    function place(ci, slot) { const old = crateOrder.slots.indexOf(ci); if (old >= 0) crateOrder.slots[old] = null; if (slot !== null) { const prev = crateOrder.slots[slot]; crateOrder.slots[slot] = ci; if (prev !== null && old >= 0) crateOrder.slots[old] = prev; } thunk(); draw(); }
    function startDrag(e, ci, el) {
      e.preventDefault(); const r = el.getBoundingClientRect(), gh = el.cloneNode(true), ox = e.clientX - r.left, oy = e.clientY - r.top; let moved = false;
      gh.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;z-index:70;pointer-events:none;transform:rotate(-3deg)`; document.body.appendChild(gh); el.classList.add('drag');
      const mv = ev => { moved = true; gh.style.left = ev.clientX - ox + 'px'; gh.style.top = ev.clientY - oy + 'px'; document.querySelectorAll('.slot').forEach(s => s.classList.remove('over')); const t = document.elementFromPoint(ev.clientX, ev.clientY); const s = t && t.closest('.slot'); if (s) s.classList.add('over'); };
      const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); gh.remove(); el.classList.remove('drag'); document.querySelectorAll('.slot').forEach(s => s.classList.remove('over'));
        const t = document.elementFromPoint(ev.clientX, ev.clientY), s = t && t.closest('.slot'), d = t && t.closest('#dock');
        if (!moved) { sel = ci; el.style.outline = '3px solid var(--yellow)'; return; }
        if (s) place(ci, +s.dataset.slot); else if (d) place(ci, null); };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    }
    $('doors').onclick = () => {
      const ok = crateOrder.slots.every((ci, n) => ci !== null && list[ci].tagStop === RIGHT[n]);
      if (ok) { woohoo(); sync.update(rowPath(), { holdOk: true }); return; }
      lockUntil = Date.now() + 30000; beep(196, .18, 'sine'); setTimeout(() => beep(165, .25, 'sine'), 140);
      $('holdmsg').className = 'msg bad'; $('holdmsg').textContent = 'Tower: "Negative, that load is unbalanced. Heaviest first. Recheck and try again in 30 seconds."';
      draw(); setTimeout(draw, 30100);
    };
    $('hold').onclick = e => { const s = e.target.closest('.slot'); if (s && sel !== null && !e.target.closest('.crate')) { place(sel, +s.dataset.slot); sel = null; } };
    draw();
  }

  // ---------- overlays ----------
  function openOv(html) { $('ovbody').innerHTML = html; $('ov').classList.add('on'); }
  function closeOv() { $('ov').classList.remove('on'); }
  $('ov').onclick = e => { if (e.target.id === 'ov') closeOv(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOv(); $('drawer').classList.remove('on'); $('notes').classList.remove('on'); } });
  function showStamp(st, t) {
    const s = stopOf(st), [l, d] = t.split(' · '), next = stopOf(PLAY[PLAY.indexOf(st) + 1]);
    thunk(); setTimeout(chime, 300);
    openOv(`<div class="stampbig">${ART.stamp(s.short, s.icon, true)}</div><h2>Stamped in ${esc(s.short)}</h2><p class="muted">Souvenir luggage tag added to your bag.</p><div class="tagbig">${ART.tag(l, d)}</div><button class="primary" id="ovgo" style="margin-top:14px">Fly to ${esc(next.short)}</button>`);
    $('ovgo').onclick = closeOv; setTimeout(closeOv, 6500);
  }
  let tt = null;
  function toast(text, glitch) { const t = $('toast'); t.innerHTML = allie(text, null, glitch); t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 9000); t.onclick = () => t.classList.remove('on'); }
  const sb = $('sndbtn'); const sndLabel = () => sb.textContent = SND.muted ? 'Sound off' : 'Sound on'; sndLabel(); sb.onclick = () => { SND.toggle(); sndLabel(); };
  $('boxbtn').onclick = () => {
    const sp = me.box === 'special', list = C.manifest[sp ? 'special' : 'standard'];
    const notes = { 'Grapefruit sparkling aperitif': 'Crack it open: bright, tart grapefruit with a bitter finish.' };
    const carry = sp ? [['Cheese-less crackers', 'Every Body Eat'], ['Garlic and herb pretzels', 'Savor by Suzie']] : [['Garlic and herb pretzels', 'Savor by Suzie']];
    const card = (n, m, note) => `<div class="boxitem"><div class="nm">${esc(n)}</div><div class="mk">${esc(m)}</div>${note ? `<div class="nt">${esc(note)}</div>` : ''}</div>`;
    openOv(`<h2 style="margin-bottom:4px">Your ${sp ? 'allergy-friendly ' : ''}snack box</h2><p class="muted" style="margin:0 0 14px">No box in your lap? Here's what's inside.</p><div class="boxgrid">${[list.find(x => x.tagStop === 's1')].concat(list.filter(x => x.tagStop !== 's1')).map(x => card(x.name, x.maker, notes[x.name])).join('')}${carry.map(c => card(c[0], c[1], 'Save for landing')).join('')}</div><button class="primary" id="boxclose" style="margin-top:16px">Close</button>`);
    $('boxclose').onclick = closeOv;
  };
  let noteT = null;
  $('notesbtn').onclick = () => { $('drawer').classList.remove('on'); $('notes').classList.add('on'); const np = $('notepad'); if (row && document.activeElement !== np) np.value = row.notes || ''; np.focus(); };
  $('notesclose').onclick = () => $('notes').classList.remove('on');
  $('notepad').addEventListener('input', () => { clearTimeout(noteT); noteT = setTimeout(() => sync.update(rowPath(), { notes: $('notepad').value.slice(0, 4000), notesBy: me.name }), 400); });
  $('logbtn').onclick = () => { live(); $('drawer').classList.add('on'); };
  $('logclose').onclick = () => $('drawer').classList.remove('on');
  function confetti() { const c = document.createElement('div'); c.className = 'confetti'; const cols = ['#6c33d8', '#fcd639', '#391590', '#cbb2f2', '#fff']; c.innerHTML = Array.from({ length: 90 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % 5]};animation-duration:${2.5 + Math.random() * 2.5}s;animation-delay:${Math.random() * .8}s"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 6500); }
  // ---------- start ----------
  sync.on('game', g => { game = g || {}; applyGame(); render(); });
  setInterval(heartbeat, 20000);
  if (me.row && me.name) joinRow(); else render();
})();
