// Alignable Air: host dashboard.
(async function () {
  const C = window.AA_CONTENT, ART = window.AA_ART, ANS = window.AA_ANSWERS, SET = window.AA_SETTINGS;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mmss = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const PLAY = ['s1', 's2', 's3', 's4', 'fin'];
  $('logo').innerHTML = ART.logo(26, '#fff');
  const sync = await window.AA_SYNC();
  $('mode').textContent = sync.mode === 'firebase' ? 'Live' : 'Local test mode';

  const enc = new TextEncoder();
  const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  let pass = null, tags = null; try { pass = sessionStorage.getItem('aa-host'); } catch (e) { }
  async function unlock(p) {
    if (hex(await sha('hostcheck|' + p)).slice(0, 16) !== ANS.host.check) return false;
    const k = await sha('host|' + p), b = ANS.host.tags.match(/../g).map(x => parseInt(x, 16));
    tags = JSON.parse(new TextDecoder().decode(new Uint8Array(b.map((x, i) => x ^ k[i % 32]))));
    pass = p; try { sessionStorage.setItem('aa-host', p); } catch (e) { }
    if (sync.mode === 'firebase') await sync.update('secrets/hostClaims', { [sync.uid]: p });
    return true;
  }

  let rows = {}, game = {}, big = false;
  const opener = new Audio('audio/opener.mp3'); opener.preload = 'auto';
  ['play', 'pause', 'ended'].forEach(ev => opener.addEventListener(ev, () => { lastHtml = ''; draw(); }));
  sync.on('rows', r => { rows = r || {}; draw(); });
  sync.on('game', g => { game = g || {}; draw(); });
  setInterval(draw, 1000);
  $('bigbtn').onclick = () => { big = !big; $('bigbtn').textContent = big ? 'Back to dashboard' : 'Leaderboard mode'; lastHtml = ''; draw(); };

  const elapsed = r => { if (!r.startedAt) return 0; return (r.finishedAt || sync.now()) - r.startedAt + (r.hintsUsed || 0) * SET.hintPenaltySec * 1000; };
  const stops = r => r.stage === 'landed' ? 5 : r.forced ? (r.stopsDone || 0) : Math.max(0, PLAY.indexOf(r.stage));
  function ranked() {
    return Object.entries(rows).filter(([, r]) => r && r.startedAt).map(([id, r]) => ({ id, r, done: r.stage === 'landed', stops: stops(r), t: elapsed(r) }))
      .sort((a, b) => (b.done - a.done) || (b.stops - a.stops) || (a.t - b.t));
  }

  let lastHtml = '';
  function draw() {
    const b = $('banner'); b.textContent = game.banner || ''; b.classList.toggle('on', !!game.banner);
    if (!pass || !tags) { if (lastHtml !== 'lock') { lastHtml = 'lock'; $('app').innerHTML = `<div class="panel" style="max-width:460px"><h2>Host check-in</h2><p class="muted">Enter the host password to run the flight.</p><form id="lf" class="form"><input id="lp" type="password" autocomplete="current-password" placeholder="Host password"><button class="primary">Unlock</button><div class="msg bad" id="lm"></div></form></div>`; $('lf').onsubmit = async e => { e.preventDefault(); if (!(await unlock($('lp').value))) { $('lm').textContent = 'That password did not work'; return; } lastHtml = ''; draw(); }; } return; }
    if (pass && !tags) return;
    const list = ranked();
    if (big) {
      const html = `<div class="big"><div class="eyebrow">Alignable Air · Flight ${game.phase === 'ended' ? 'ALGN-2027' : '????-????'}</div><h1 class="title">Arrivals board</h1><ol class="board">${list.map(x => `<li><span>${x.r.name ? esc(x.r.name) : 'Team ' + esc(x.id)}</span><span class="muted" style="font-size:.7em">${x.done ? 'Landed' : x.stops + ' of 5 stops'}</span><span class="t">${mmss(x.t)}</span></li>`).join('')}</ol></div>`;
      if (html !== lastHtml) { lastHtml = html; $('app').innerHTML = html; } return;
    }
    const allRows = Object.entries(rows).sort((a, b) => +a[0] - +b[0]);
    const rowsHtml = allRows.map(([id, r]) => {
      const pax = Object.values(r.players || {}), on = pax.filter(p => p.online !== false && sync.now() - (p.seen || 0) < 70000).length;
      const i = r.stage === 'landed' ? 5 : PLAY.indexOf(r.stage);
      return `<tr><td><b style="font-size:17px">${r.name ? esc(r.name) : 'Team ' + esc(id)}</b><div class="muted" style="font-size:12px">${r.name ? 'Team ' + esc(id) : 'No name yet'}</div></td><td>${on}/${pax.length}<div class="muted" style="font-size:12px">${pax.map(p => esc(p.name)).join(', ')}</div></td><td><div class="prog">${PLAY.map((s, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}" title="${s}"></i>`).join('')}</div><div class="muted" style="font-size:12px">${({ lobby: 'At the gate', s1: 'Brooklyn', s2: 'Chicago', s3: 'La Grange', s4: 'Los Angeles', fin: 'Cargo check', landed: 'Landed' })[r.stage || 'lobby']}${r.forced ? ' (sent to finale)' : ''}</div></td><td class="num">${r.hintsUsed || 0}</td><td class="num">${r.startedAt ? mmss(elapsed(r)) : '–'}</td><td><button data-reset="${esc(id)}">Reset</button></td></tr>`;
    }).join('');
    const html = `<div class="hgrid"><div class="panel"><h2 style="margin-bottom:8px">Teams</h2>${allRows.length ? `<table><thead><tr><th>Team</th><th>Online</th><th>Progress</th><th>Calls</th><th>Time</th><th></th></tr></thead><tbody>${rowsHtml}</tbody></table>` : '<p class="muted">No teams have checked in yet.</p>'}</div>
<div class="stack"><div class="panel ctl"><h3>Captain's opener</h3><div class="r"><button id="opbtn" class="primary">${opener.paused ? 'Play opener' : 'Pause opener'}</button><button id="oprst">Restart</button></div><div class="muted" style="font-size:13px;margin-bottom:8px">Play this in the main room before breakouts. In Meet, share a tab with audio, or play it near your mic.</div><h3>Announcements</h3><div class="r"><input id="bt" placeholder="Banner message to every passenger" value="${esc(game.banner || '')}"><button id="bset" class="primary">Show</button><button id="bclr">Clear</button></div>
<h3 style="margin-top:8px">Party clock</h3><div class="r"><input id="cm" type="number" min="1" max="90" value="45" style="max-width:110px"><button id="cset" class="primary">Start countdown</button><button id="cclr">Stop</button></div><div class="muted" style="font-size:13px">Start it when you open breakout rooms. At about 8 minutes left, send every team to the finale.</div>${game.endsAt ? `<div class="muted">Time left: <b>${mmss(game.endsAt - sync.now())}</b></div>` : ''}
<h3 style="margin-top:8px">Flow</h3><div class="r"><button id="tofin">Send every team to the finale</button><button id="endg">End the game</button></div>
${game.phase === 'finale' ? '<div class="warn">All teams have been sent to the finale. Teams that hadn\'t finished keep their stop count for the leaderboard.</div>' : ''}${game.phase === 'ended' ? '<div class="warn">Game ended. Passengers see the thank-you screen.</div>' : ''}
<div class="r"><button id="reopen">Reopen the game</button><button id="resetall">Reset all teams</button></div></div>
<div class="panel"><h3>Leaderboard</h3><ol class="board" style="padding:0;margin:10px 0 0">${list.slice(0, 12).map(x => `<li style="font-size:16px;padding:10px 14px"><span>${x.r.name ? esc(x.r.name) : 'Team ' + esc(x.id)}</span><span class="muted" style="font-size:13px">${x.done ? 'Landed' : x.stops + ' of 5'}</span><span class="t">${mmss(x.t)}</span></li>`).join('')}</ol></div></div></div>`;
    const active = document.activeElement && document.activeElement.id;
    if (html !== lastHtml && !['bt', 'cm'].includes(active)) { lastHtml = html; $('app').innerHTML = html; bind(); }
  }
  const setGame = patch => sync.update('game', patch);
  function confirmBox(text, yes) {
    $('ovbody').innerHTML = `<h3>${esc(text)}</h3><div style="display:flex;gap:10px;justify-content:center;margin-top:16px"><button id="no">Cancel</button><button class="primary" id="yes">Yes, do it</button></div>`;
    $('ov').classList.add('on'); $('no').onclick = () => $('ov').classList.remove('on'); $('yes').onclick = () => { $('ov').classList.remove('on'); yes(); };
  }
  function bind() {
    $('bset').onclick = () => setGame({ banner: $('bt').value.trim() || null });
    $('bclr').onclick = () => setGame({ banner: null });
    $('cset').onclick = () => { const m = Math.max(1, Math.min(90, +$('cm').value || 40)); setGame({ endsAt: sync.now() + m * 60000 }); };
    $('cclr').onclick = () => setGame({ endsAt: null });
    $('tofin').onclick = () => confirmBox('Send every team that hasn\'t reached it to the finale now?', () => setGame({ phase: 'finale', tags }));
    $('endg').onclick = () => confirmBox('End the game for everyone?', () => setGame({ phase: 'ended' }));
    $('opbtn').onclick = () => { if (opener.paused) opener.play(); else opener.pause(); };
    $('oprst').onclick = () => { opener.currentTime = 0; opener.play(); };
    $('resetall').onclick = () => confirmBox('Reset every team? All progress, names and passengers are cleared.', () => { sync.update('rows', Object.fromEntries(Object.keys(rows).map(k => [k, null]))); setGame({ phase: null, tags: null, endsAt: null, banner: null }); });
    $('reopen').onclick = () => setGame({ phase: null, tags: null });
    document.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => confirmBox(`Reset Team ${b.dataset.reset}? Their progress goes back to the gate.`, () => sync.update('rows', { [b.dataset.reset]: null })));
  }
})();
