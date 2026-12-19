"use strict";
/* ====================================================================
   Net Force, phone interface. The rules engine (state, oxygen, cards,
   perturbations) is the same as web version 1; only the drawing and
   the input differ. Content lives in netforce-data.js.
   ==================================================================== */
let S = null;          // the game: one plain JSON object, so a reload can put it back
let UI = null;         // a sheet opened by the player (rules, crew, file, force picker)
let toTop = false;     // scroll the board to the top at the next draw
const SET = {oxy:30, random:false};   // choices on the set-up screen
const briefUser = {};  // briefs the player opened or closed by hand, by mission and stage
const SAVE_KEY = "phys2500.netforce.v1";
const $ = s => document.querySelector(s);
const cur = () => S.m[S.cur];
const doneCount = () => MKEYS.filter(k => S.m[k].stage >= 8).length;
const selKey = (k, si) => k + ":" + si;

function shuffle(a){ for (let i = a.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
function newGame(oxy, random){
  const m = {};
  for (const k of MKEYS){
    const sets = MIS[k].sets, p = random ? sets[1 + Math.floor(Math.random()*(sets.length-1))] : sets[0];
    m[k] = {stage:0, ret:null, nd:false, p:{...p}, old:null, errs:[0,0,0,0,0,0,0,0], seen:[0,0,0,0,0,0,0,0], trail:[]};
  }
  S = {v:1, oxy, start:oxy, random, stars:[], queue:0, deck:shuffle(Object.keys(PERT)), drawn:[], m,
       pow:{nav:1,eng:2,math:1,ana:1}, used:[], free:null, cur:"M1", sel:{}, arm:false,
       log:[], checks:0, won:false, over:null, modal:null};
}
function save(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} }
function loadSaved(){ try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.v === 1 && !s.over ? s : null; } catch(e){ return null; } }
function clearSaved(){ try { localStorage.removeItem(SAVE_KEY); } catch(e){} }

/* oxygen: spending it may reach a starred mark, which queues a perturbation card */
function spend(n){
  for (let i = 0; i < n && S.oxy > 0; i++){
    S.oxy--;
    if (STARS.includes(S.oxy) && !S.stars.includes(S.oxy)){ S.stars.push(S.oxy); S.queue++; }
  }
}

/* ---------- reading the crew's answer for a stage ---------- */
function answerOf(k, si){
  const st = STAGES[si], sel = S.sel[selKey(k, si)];
  if (st.k === "fbd"){
    const a = sel || [];
    if (!a.length) return null;
    const fs = sum(a.map(q => FBY[q.f].c)), ss = sum(a.map(q => q.s));
    return {idn: fs + "-" + ss, fs};
  }
  if (st.k === "comps"){ return sel && sel.length ? {idn: String(sum(sel))} : null; }
  if (st.k === "solve"){
    const t = (sel || "").trim().replace(",", "."), v = Number(t);
    return t !== "" && isFinite(v) ? {idn: t, v} : null;
  }
  return sel != null ? {idn: String(sel)} : null;
}
function evaluate(k, si){
  const M = MIS[k], m = S.m[k], st = STAGES[si], a = answerOf(k, si);
  const id = `${k} ${st.id} ${a.idn}`;
  let card = null;
  if (st.k === "solve"){
    card = M.solve(m.p, a.v);
    if (!card && m.old && near(a.v, M.answer(m.old), k === "M2" ? 6 : 0.6)) card = ["E", OLDDATA];
  } else {
    card = M.cards[`${st.id} ${a.idn}`] || (st.k === "fbd" ? M.cards[`${st.id} ${a.fs}-any`] : null);
  }
  return card ? {id, type:card[0], text:card[1]} : {id, type:"N", text:NOCARD};
}

/* ---------- the turn ---------- */
function commit(){
  const k = S.cur, m = cur(), si = m.stage;
  if (S.over || si >= 8 || !answerOf(k, si)) return;
  const res = evaluate(k, si);
  const free = S.free === selKey(k, si);
  if (free) S.free = null; else spend(1);
  S.checks++; m.seen[si] = 1;
  S.log.push(`${res.id} ${res.type}`);
  S.arm = false;
  S.modal = {k:"result", m:k, si, id:res.id, type:res.type, text:res.text};
  render();
}
function resolveResult(choice){
  const r = S.modal, m = S.m[r.m];
  if (r.type === "C"){ advance(r); }
  else if (r.type === "D"){
    m.errs[r.si]++;
    if (choice === "nav" && S.pow.nav > 0){ S.pow.nav--; S.used.push("Navigator (detour)"); } else spend(1);
    advance(r);
  } else {
    m.errs[r.si]++;
    if (choice === "math" && S.pow.math > 0){ S.pow.math--; S.used.push("Mathematician"); } else spend(1);
    if (choice === "ana" && S.pow.ana > 0){ S.pow.ana--; S.used.push("Analyst"); S.free = selKey(r.m, r.si); }
  }
  S.modal = null; flow();
}
function advance(r){
  const m = S.m[r.m];
  m.trail[r.si] = {id:r.id, text:r.text};
  delete S.sel[selKey(r.m, r.si)];
  if (r.si === 6 && m.ret != null){ m.stage = m.ret; m.ret = null; } else m.stage = r.si + 1;
  toTop = true;
}
function applyPert(id){
  if (id === "leak") spend(2);
  else if (id === "micro") spend(1);
  else if (id === "pod") S.oxy += 2;
  else if (PERT[id].m){
    const k = PERT[id].m, m = S.m[k];
    m.old = {...m.p}; MIS[k].ndApply(m.p); m.nd = true;
    delete S.sel[selKey(k, 6)];
    if (m.stage > 6){ m.ret = m.stage; m.stage = 6; }
  }
}
function resolvePert(choice){
  const id = S.modal.id;
  if (choice === "nav" && S.pow.nav > 0){ S.pow.nav--; S.used.push("Navigator (discarded " + PERT[id].n + ")"); }
  else applyPert(id);
  S.modal = null; flow();
}
/* after every card: does the board play, is the game over, has the crew just won? */
function flow(){
  if (!S.modal){
    if (S.queue > 0 && S.deck.length){ S.queue--; const id = S.deck.shift(); S.drawn.push(id); S.modal = {k:"pert", id}; }
    else {
      S.queue = 0;
      const d = doneCount();
      if (d === 3){ S.over = "all"; S.modal = {k:"end"}; }
      else if (S.oxy <= 0){ S.over = (S.won || d >= 2) ? "win" : "lose"; S.modal = {k:"end"}; }
      else if (d >= 2 && !S.won){ S.won = true; S.modal = {k:"win"}; }
    }
  }
  if (S.over) clearSaved(); else save();
  render();
}

/* ====================================================================
   Drawing: a fixed status bar, the board in the middle, a dock for the
   thumb at the bottom, and sheets that rise over the board.
   ==================================================================== */
function render(){
  const inGame = !!S;
  $("#nf").classList.toggle("ingame", inGame);
  $("#nfBar").innerHTML = barHTML();
  $("#nfTrack").hidden = $("#nfSeg").hidden = !inGame;
  if (inGame){
    const n = Math.max(S.start, S.oxy); let t = "";
    for (let v = 1; v <= n; v++){
      const star = STARS.includes(v);
      t += `<i class="${v > S.oxy ? "spent" : v < 10 ? "low" : v < 20 ? "mid" : ""}${star ? " star" + (S.stars.includes(v) ? " hit" : "") : ""}"></i>`;
    }
    $("#nfTrack").innerHTML = t;
    $("#nfSeg").innerHTML = tabsHTML();
  }
  const main = $("#nfMain");
  main.innerHTML = inGame ? missionHTML() : setupHTML();
  if (toTop){ main.scrollTop = 0; toTop = false; }
  $("#nfDock").innerHTML = dockHTML();
  renderModal();
  homeStatus();
}
function barHTML(){
  const back = `<button class="ib" data-act="home" aria-label="All activities"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  if (!S) return back + `<span class="brand">Net Force</span><button class="ghost" data-act="rules">Rules</button>`;
  const d = doneCount();
  return back + `<span class="o2"><span class="o2n">${S.oxy}</span><span class="o2l">oxygen</span></span>
    <span class="done" aria-label="${d} of 3 missions complete"><b>${"●".repeat(d)}${"○".repeat(3-d)}</b></span>
    <button class="ghost" data-act="rules">Rules</button>`;
}
function stageDone(m, i){ return i < m.stage || (m.ret != null && i < m.ret && i !== 6); }
function tabsHTML(){
  return MKEYS.map(k => {
    const m = S.m[k];
    return `<button class="tab${S.cur === k ? " on" : ""}" data-act="tab" data-k="${k}" style="--mc:var(--m${MIS[k].n})" aria-pressed="${S.cur === k}">
      <span class="tk">${k}${m.stage >= 8 ? " ✓" : ""}</span><span class="tt">${MIS[k].title}</span>
      <span class="dots">${STAGES.map((_, i) => `<i class="${stageDone(m, i) ? "d" : ""}"></i>`).join("")}</span></button>`;
  }).join("");
}
function pill(act, val, on, label){ return `<button class="pill${on ? " on" : ""}" data-act="${act}" data-v="${val}" aria-pressed="${on}">${label}</button>`; }
function setupHTML(){
  return `<div class="col setup">
    <header class="nhero">
      <p class="eyebrow">PHYS 2500 · Transfer vehicle Windsor</p>
      <h1>Net <span class="vec">Force</span></h1>
      <p class="lede">A cooperative game of particle dynamics. Three problems have come up on board, and Mission Control only confirms a solution built one stage at a time. Every check costs oxygen.</p>
      <p class="law" aria-label="Newton's second law: the sum of the forces equals mass times acceleration">${tx(R`\sum \vv{F} = m\,\rdd`)}</p>
    </header>
    <section class="opts-set" aria-label="Set up the mission">
      <h2>Oxygen at launch</h2>
      <div class="pills">${pill("setoxy", 34, SET.oxy === 34, "First game · 34")}${pill("setoxy", 30, SET.oxy === 30, "Standard · 30")}${pill("setoxy", 26, SET.oxy === 26, "Veteran · 26")}</div>
      <h2>Numbers in the missions</h2>
      <div class="pills">${pill("setnum", 0, !SET.random, "As in the printed game")}${pill("setnum", 1, SET.random, "New numbers each game")}</div>
    </section>
    <section aria-label="The eight stages">
      <h2>Eight stages, always in this order</h2>
      <ol class="method">${STAGES.map((s, i) => `<li style="--sc:var(--s${i+1})"><b>${i+1}</b><div><strong>${s.n}</strong><span>${s.q}</span></div></li>`).join("")}</ol>
    </section></div>`;
}
function missionHTML(){
  const k = S.cur, M = MIS[k], m = cur();
  const bk = selKey(k, m.stage), open = bk in briefUser ? briefUser[bk] : (m.stage === 0 || m.stage === 6);   // open for the first read and for Solve, which needs the numbers
  let h = `<div class="col mission" style="--mc:var(--m${M.n})">
    <details class="brief" id="brief"${open ? " open" : ""}>
      <summary><span><span class="eyebrow">Mission ${M.n} · ${M.place}</span><span class="bt">${M.title}</span></span>${m.nd ? `<span class="tag">New data</span>` : ""}<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
      <div class="bbody">${M.art}<p class="story">${rich(M.story(m.p))}</p></div>
    </details>
    <ol class="rail" aria-label="Stages">${STAGES.map((st, i) =>
      `<li class="${stageDone(m, i) ? "done" : ""}${i === m.stage ? " now" : ""}" style="--sc:var(--s${i+1})" title="${st.n}">${stageDone(m, i) ? "✓" : i+1}</li>`).join("")}</ol>`;
  h += m.stage >= 8
    ? `<div class="complete"><h3>Mission complete</h3><p>All eight stages cleared. The full solution is in the mission file: tap File below.</p></div>`
    : stageHTML(k, M, m, m.stage);
  return h + `</div>`;
}
function optHTML(o, on, inner){
  return `<button class="opt${on ? " on" : ""}" data-act="pick" data-c="${o.c}" aria-pressed="${on}"><span class="code">${o.c}</span><span>${inner}</span></button>`;
}
function stageHTML(k, M, m, si){
  const st = STAGES[si], key = selKey(k, si), sel = S.sel[key];
  let w = "";
  if (st.k === "frame" || st.k === "analyse") w = `<div class="opts">` + M[st.k].map(o => optHTML(o, sel === o.c, esc(o.t))).join("") + `</div>`;
  else if (st.k === "coords" || st.k === "cons") w = `<div class="opts">` + (st.k === "coords" ? COORDS : CONS).map(o => optHTML(o, sel === o.c, `<strong>${o.n}</strong><small>${rich(o.d)}</small>`)).join("") + `</div>`;
  else if (st.k === "vector") w = `<div class="opts">` + M.vector.map(o => optHTML(o, sel === o.c, `<div class="eqx">${tx(o.x)}</div>${o.note ? `<small>${rich(o.note)}</small>` : ""}`)).join("") + `</div>`;
  else if (st.k === "comps") w = `<div class="opts">` + M.comps.map(o => optHTML(o, (sel || []).includes(o.c), `<div class="eqx">${tx(o.x)}</div>${o.note ? `<small>${o.note}</small>` : ""}`)).join("") + `</div>`;
  else if (st.k === "fbd"){
    const placed = sel || [];
    w = `<div class="matwrap">${matSVG(M, placed)}</div>
      <p class="hint">${M.matNote} Tap a direction, then choose the force that points that way.</p>` +
      (placed.length ? `<div class="chips" aria-label="Forces on the mat">` + placed.map(q => {
        const sl = M.slots.find(s => s.c === q.s);
        return `<button class="chip" data-act="unplace" data-k="${q.f}" aria-label="Take back ${FBY[q.f].n}"><span class="code">${FBY[q.f].c}</span><span>${FBY[q.f].n} <small>→ ${sl.l.join(" ")}</small></span><b aria-hidden="true">×</b></button>`;
      }).join("") + `</div>` : "");
  }
  else if (st.k === "solve") w = `<div class="ansrow"><input id="ans" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="Your answer in ${M.unit}" value="${esc(sel || "")}"><span>${M.unit}</span></div>`;
  return `<section class="stage" style="--sc:var(--s${si+1})" aria-label="Stage ${si+1}: ${st.n}">
    <div class="sth"><b>${si+1}</b><div><h3>${st.n}</h3><span>Lead: ${st.lead}</span></div></div>
    <p class="prompt">${rich(M.prompt[st.k])}${m.ret != null ? ` <span class="tag">Solve again</span>` : ""}</p>${w}</section>`;
}
/* the free-body diagram mat: a dot and four direction slots, each a large tap target */
function matSVG(M, placed){
  const cx = 180, cy = 125;
  let h = `<svg class="mat" viewBox="0 0 360 250" role="group" aria-label="Free-body diagram mat">
    <defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#6E83B5"/></marker>
    <marker id="ahOn" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#EAB43C"/></marker></defs>${M.matArt}`;
  for (const sl of M.slots){
    const t = sl.a*Math.PI/180, dx = Math.cos(t), dy = -Math.sin(t);
    const here = placed.filter(q => q.s === sl.c);
    const lines = [...sl.l, ...here.map(q => FBY[q.f].short)];
    const rl = sl.a === 90 || sl.a === 270 ? 88 : 112;
    const w = Math.max(...lines.map(s => s.length))*7 + 18, hh = lines.length*15 + 10;
    const lx = sl.lx || cx + dx*rl, ly = sl.ly || cy + dy*rl, x1 = cx + dx*18, y1 = cy + dy*18, x2 = cx + dx*56, y2 = cy + dy*56;
    const bx = Math.min(x1, lx - w/2) - 6, by = Math.min(y1, ly - hh/2) - 6;
    const bw = Math.max(x1, lx + w/2) + 6 - bx, bh = Math.max(y1, ly + hh/2) + 6 - by;
    h += `<g class="slot${here.length ? " used" : ""}" data-act="slot" data-c="${sl.c}" tabindex="0" role="button" aria-label="Direction ${sl.l.join(" ")}${here.length ? ", holds " + here.map(q => FBY[q.f].n).join(" and ") : ""}">
      <rect class="hit" x="${bx}" y="${by}" width="${bw}" height="${bh}"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#${here.length ? "ahOn" : "ah"})"/>
      <rect class="lab" x="${lx - w/2}" y="${ly - hh/2}" width="${w}" height="${hh}" rx="6"/>` +
      lines.map((s, i) => `<text x="${lx}" y="${ly - hh/2 + 17 + i*15}"${i >= sl.l.length ? ` class="pf"` : ""}>${esc(s)}</text>`).join("") + `</g>`;
  }
  return h + `<circle class="body" cx="${cx}" cy="${cy}" r="9"/><text class="bl" x="${cx + 12}" y="${cy + 25}">${M.body}</text></svg>`;
}
/* the dock: crew, mission file, and the one action that matters now */
function dockHTML(){
  const row = s => `<div class="drow">${s}</div>`;
  if (!S) return row((loadSaved() ? `<button class="btn alt" data-act="resume">Resume</button>` : "") + `<button class="btn grow" data-act="launch">Start the mission</button>`);
  const k = S.cur, m = cur(), si = m.stage, n = m.trail.filter(Boolean).length, left = sum(Object.values(S.pow));
  const side = `<button class="db" data-act="crew"><b>Crew</b><span>${left} power${left === 1 ? "" : "s"}</span></button>
    <button class="db" data-act="file"${n ? "" : " disabled"}><b>File</b><span>${n} of 8</span></button>`;
  if (S.over) return row(side + `<button class="btn grow" data-act="report">See the report</button>`);
  if (si >= 8){
    const next = MKEYS.find(q => S.m[q].stage < 8);
    return row(side + (next ? `<button class="btn grow" data-act="tab" data-k="${next}">Go to mission ${MIS[next].n}</button>` : ""));
  }
  const a = answerOf(k, si), free = S.free === selKey(k, si);
  if (S.arm && a) return `<p class="dline">Go or no-go? ${free ? "This check is free (Analyst)." : "This check uses 1 oxygen."}</p>` +
    row(`<button class="btn plain" data-act="nogo">No-go</button><button class="btn okb grow" data-act="go">Go</button>`);
  return `<p class="dline">Mission Control card <code id="idp">${esc(a ? `${k} ${STAGES[si].id} ${a.idn}` : `${k} ${STAGES[si].id} …`)}</code></p>` +
    row(side + `<button class="btn grow" id="commitBtn" data-act="arm"${a ? "" : " disabled"}>Commit</button>`);
}

/* ---------- sheets over the board ---------- */
function btn(act, label, cls, extra){ return `<button class="btn ${cls || ""}" data-act="${act}"${extra || ""}>${label}</button>`; }
function pips(k){ return `<span class="pips" aria-hidden="true">${"●".repeat(S.pow[k])}${"○".repeat(POW[k].max - S.pow[k])}</span>`; }
function renderModal(){
  const v = $("#veil"), mo = S && S.modal ? S.modal : UI;
  if (!mo){ v.hidden = true; v.innerHTML = ""; return; }
  let h = "", acts = "";
  if (mo.k === "result"){
    const title = {C:"Stage cleared", D:"Detour: cleared, 1 extra oxygen", E:"Error: 1 extra oxygen", N:"No such card: 1 extra oxygen"}[mo.type];
    if (mo.type === "C") acts = btn("res", "Continue", "", ` data-c="ok"`);
    else if (mo.type === "D") acts = btn("res", "Accept: lose 1 oxygen", "", ` data-c="accept"`) + (S.pow.nav ? btn("res", "Navigator: pay nothing", "alt", ` data-c="nav"`) : "");
    else acts = btn("res", "Accept: lose 1 oxygen", "", ` data-c="accept"`) +
      ((mo.si === 4 || mo.si === 6) && S.pow.math ? btn("res", "Mathematician: no extra loss", "alt", ` data-c="math"`) : "") +
      (S.pow.ana ? btn("res", "Analyst: lose 1 now, next check here is free", "alt", ` data-c="ana"`) : "");
    h = `<div class="card ${mo.type}" role="status"><header><span id="mt">${title}</span><code>${esc(mo.id)}</code></header><div class="ctext">${rich(mo.text)}</div></div>`;
  } else if (mo.k === "pert"){
    const P = PERT[mo.id], text = P.m ? MIS[P.m].ndText(S.m[P.m].p) + " If its Solve stage was cleared, the mission goes back to Solve." : P.t();
    h = `<div class="card P"><header><span id="mt">The board plays</span><code>perturbation</code></header><h3>${P.n}</h3><div class="ctext">${text}</div></div>`;
    acts = btn("pert", "OK", "", ` data-c="ok"`) + (S.pow.nav ? btn("pert", "Navigator: discard this card", "alt", ` data-c="nav"`) : "");
  } else if (mo.k === "crew"){
    h = `<div class="panel"><h3 id="mt">The crew</h3>` + Object.keys(POW).map(k =>
      `<div class="role${S.pow[k] ? "" : " spent"}"><div class="rh"><b>${POW[k].n}</b>${pips(k)}</div>
        <p class="dimt">Leads: ${POW[k].leads} · ${S.pow[k]} of ${POW[k].max} use${POW[k].max === 1 ? "" : "s"} left</p><p>${POW[k].t}</p>
        ${k === "eng" && S.pow.eng && !S.over ? btn("agentpick", "Open an agent file", "alt small") : ""}</div>`).join("") + `</div>`;
    acts = btn("close", "Close", "plain");
  } else if (mo.k === "agentpick"){
    h = `<div class="panel"><h3 id="mt">Whose file?</h3><p class="dimt">Choosing a force uses one of the Engineer's ${S.pow.eng} remaining looks.</p>
      <div class="flist">${FORCES.map(f => `<button class="fc" data-act="agent" data-k="${f.k}"><span class="code">${f.c}</span><span class="fn">${f.n}</span></button>`).join("")}</div></div>`;
    acts = btn("close", "Cancel", "plain");
  } else if (mo.k === "agent"){
    const f = FBY[mo.f];
    h = `<div class="card A${f.real ? "" : " not"}"><header><span id="mt">${f.real ? "Real force" : "Not a force"}</span><code>agent file</code></header><h3>${f.n}</h3><div class="ctext">${rich(f.f)}</div></div>`;
    acts = btn("close", "Close");
  } else if (mo.k === "slot"){
    const M = MIS[S.cur], sl = M.slots.find(s => s.c === mo.c), placed = S.sel[selKey(S.cur, cur().stage)] || [];
    h = `<div class="panel"><h3 id="mt">Which force points ${esc(sl.l.join(" "))}?</h3><p class="dimt">Tap a force card to put it on the mat in this direction. Tap it again to take it back.</p>
      <div class="flist one">${FORCES.map(f => {
        const pl = placed.find(q => q.f === f.k), here = pl && pl.s === mo.c, other = pl && !here && M.slots.find(s => s.c === pl.s);
        return `<button class="fc${here ? " placed" : ""}" data-act="place" data-k="${f.k}" aria-pressed="${!!here}"><span class="code">${f.c}</span><span class="fn">${f.n}<small>${rich(f.d)}</small>${other ? `<small class="where">On the mat: ${esc(other.l.join(" "))}. Tap to move it here.</small>` : ""}</span></button>`;
      }).join("")}</div></div>`;
    acts = btn("close", "Done", "plain");
  } else if (mo.k === "file"){
    const k = S.cur, m = cur(), n = m.trail.filter(Boolean).length;
    h = `<div class="panel"><h3 id="mt">Mission file</h3><p class="dimt">${MIS[k].title} · ${n} of 8 cleared</p><ol class="file">` +
      m.trail.map((t, i) => t ? `<li style="--sc:var(--s${i+1})"><strong>${STAGES[i].n}</strong><code>${esc(t.id)}</code><p>${rich(t.text)}</p></li>` : "").join("") + `</ol></div>`;
    acts = btn("close", "Close", "plain");
  } else if (mo.k === "rules"){
    h = `<div class="panel"><h3 id="mt">How to play</h3><div class="rulebody">${RULES}</div></div>`;
    acts = btn("close", "Close") + (S ? btn(mo.sure ? "quit" : "quitask", mo.sure ? "Tap again to abandon the game" : "Abandon this game", "plain") : "");
  } else if (mo.k === "win"){
    h = `<div class="panel"><h3 id="mt">Two missions complete. You win.</h3><p>Oxygen left: <b>${S.oxy}</b>. The third mission is the bonus: play on, or stop here.</p></div>`;
    acts = btn("playon", "Play on for the bonus") + btn("endnow", "End the game and see the report", "plain");
  } else if (mo.k === "end"){
    const d = doneCount();
    const title = S.over === "all" ? "All three missions complete" : S.over === "win" ? "Game over: the crew wins" : "Out of oxygen";
    const line = S.over === "lose" ? `The crew completed ${d} of the 2 missions it needed.` : `Score: ${d} of 3 missions.`;
    h = `<div class="panel"><h3 id="mt">${title}</h3><p>${line} Oxygen left: <b>${S.oxy}</b> of ${S.start}. Checks made: <b>${S.checks}</b>.</p>
      <div class="repwrap"><table class="rep"><thead><tr><th>Errors and detours</th>${STAGES.map((_, i) => `<th title="${STAGES[i].n}">${i+1}</th>`).join("")}</tr></thead><tbody>` +
      MKEYS.map(k => `<tr><td>${k}${S.m[k].stage >= 8 ? " ✓" : ""}</td>${S.m[k].errs.map((e, i) => `<td>${S.m[k].seen[i] ? e : "·"}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>
      <p class="dimt">The board played: ${S.drawn.length ? S.drawn.map(id => PERT[id].n).join(", ") : "nothing"}.<br>Powers used: ${S.used.length ? S.used.join(", ") : "none"}.</p>
      <p class="copied" id="copied" role="status"></p></div>`;
    acts = btn("copy", "Copy the report") + btn("again", "New game", "alt") + btn("close", "Back to the board", "plain");
  }
  v.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt"><i class="grab" aria-hidden="true"></i><div class="sbody">${h}</div><div class="acts">${acts}</div></div>`;
  v.hidden = false;
  const first = v.querySelector(".acts .btn"); if (first) first.focus({preventScroll:true});
}
function reportText(){
  const d = doneCount();
  return [
    "Net Force report",
    `Result: ${S.over === "lose" ? "lost" : S.over === "all" ? "all three missions" : "won"} · missions complete ${d} of 3`,
    `Oxygen: started ${S.start}, left ${S.oxy} · checks ${S.checks} · numbers ${S.random ? "new" : "as printed"}`,
    ...MKEYS.map(k => `${k} ${MIS[k].title}: ${S.m[k].stage >= 8 ? "complete" : "stage " + (S.m[k].stage + 1)} · errors by stage ${S.m[k].errs.map((e, i) => S.m[k].seen[i] ? e : "-").join(" ")}`),
    `Board played: ${S.drawn.map(id => PERT[id].n).join(", ") || "nothing"}`,
    `Powers used: ${S.used.join(", ") || "none"}`,
    `Checks: ${S.log.join("; ")}`].join("\n");
}
/* the line under Net Force on the home screen */
function homeStatus(){
  const g = S && !S.over ? S : loadSaved(), el = $("#nfStatus");
  if (!el) return;
  if (g){ const d = MKEYS.filter(k => g.m[k].stage >= 8).length; el.textContent = `Game in progress: ${g.oxy} oxygen, ${d} of 3 missions complete`; }
  else el.textContent = "3 missions · solo or pass the phone";
  $("#nfGo").textContent = g ? "Resume" : "Play";
}

/* ====================================================================
   Input
   ==================================================================== */
function act(name, d){
  const m = S && cur(), si = m && m.stage, key = S && selKey(S.cur, si);
  switch (name){
    case "setoxy": SET.oxy = Number(d.v); break;
    case "setnum": SET.random = d.v === "1"; break;
    case "launch": newGame(SET.oxy, SET.random); save(); toTop = true; break;
    case "resume": { const s = loadSaved(); if (s) S = s; toTop = true; break; }
    case "tab": S.cur = d.k; S.arm = false; toTop = true; break;
    case "pick": {
      const c = Number(d.c), kind = STAGES[si].k;
      if (kind === "comps"){ const a = S.sel[key] || []; S.sel[key] = a.includes(c) ? a.filter(x => x !== c) : [...a, c]; }
      else S.sel[key] = S.sel[key] === c ? null : c;
      S.arm = false; break; }
    case "slot": UI = {k:"slot", c:Number(d.c)}; S.arm = false; break;
    case "place": {
      const a = S.sel[key] || [], was = a.find(q => q.f === d.k), rest = a.filter(q => q.f !== d.k);
      S.sel[key] = was && was.s === UI.c ? rest : [...rest, {f:d.k, s:UI.c}];
      UI = null; break; }
    case "unplace": S.sel[key] = (S.sel[key] || []).filter(q => q.f !== d.k); S.arm = false; break;
    case "arm": S.arm = true; break;
    case "nogo": S.arm = false; break;
    case "go": commit(); return;
    case "res": resolveResult(d.c); return;
    case "pert": resolvePert(d.c); return;
    case "playon": S.modal = null; save(); break;
    case "endnow": S.over = "win"; S.modal = {k:"end"}; clearSaved(); break;
    case "report": S.modal = {k:"end"}; break;
    case "again": case "quit": S = null; UI = null; clearSaved(); toTop = true; break;
    case "quitask": UI = {k:"rules", sure:true}; break;
    case "rules": UI = {k:"rules"}; break;
    case "crew": UI = {k:"crew"}; break;
    case "file": UI = {k:"file"}; break;
    case "agentpick": UI = {k:"agentpick"}; break;
    case "agent": if (S.pow.eng > 0){ S.pow.eng--; S.used.push("Engineer (" + FBY[d.k].n + ")"); save(); } UI = {k:"agent", f:d.k}; break;
    case "close": if (S && S.modal && S.modal.k === "end") S.modal = null; UI = null; break;
    case "copy": {
      const txt = reportText(), note = $("#copied");
      const fail = () => { note.innerHTML = `Select and copy:<br><textarea class="out" id="reportOut" readonly aria-label="Report text">${esc(txt)}</textarea>`; };
      try { navigator.clipboard.writeText(txt).then(() => { note.textContent = "Report copied. Paste it wherever you like."; }, fail); } catch(e){ fail(); }
      return; }
    default: return;
  }
  render();
}
document.addEventListener("input", e => {
  if (e.target.id !== "ans" || !S) return;
  const k = S.cur, si = cur().stage;
  S.sel[selKey(k, si)] = e.target.value;
  const a = answerOf(k, si), b = $("#commitBtn"), idp = $("#idp");
  if (idp) idp.textContent = a ? `${k} SOLVE ${a.idn}` : `${k} SOLVE …`;
  if (b) b.disabled = !a; else if (!a){ S.arm = false; render(); }
});
document.addEventListener("toggle", e => { if (e.target.id === "brief" && S) briefUser[selKey(S.cur, cur().stage)] = e.target.open; }, true);
