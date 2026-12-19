"use strict";
/* The app shell: which screen shows, and one listener for every tap. */
function route(){
  const nf = location.hash === "#net-force";
  $("#home").hidden = nf; $("#nf").hidden = !nf;
  if (nf) render(); else homeStatus();
}
function go(name){
  if (location.hash !== "#" + name){ try { location.hash = name; } catch(e){} }
  route();
}
document.addEventListener("click", e => {
  if (e.target.id === "veil" && UI && !(S && S.modal)){ UI = null; render(); return; }   // tap outside a sheet the player opened
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const a = el.dataset.act;
  if (a === "home"){ UI = null; go("home"); }
  else if (a === "open-nf") go("net-force");
  else act(a, el.dataset);
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("g[data-act]")){ e.preventDefault(); act(e.target.dataset.act, e.target.dataset); }
  if (e.key === "Enter" && e.target.id === "ans") e.target.blur();
  if (e.key === "Escape" && UI && !(S && S.modal)){ UI = null; render(); }
});
addEventListener("hashchange", route);

/* start-up: put back a game that a reload interrupted */
function boot(data){
  if (data && data.S && data.S.v === 1){ S = data.S; try { location.hash = "net-force"; } catch(e){} }
  route();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({S}));
if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});

/* installed app: keep a copy of every file on the phone so it opens without a connection */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")){
  addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
