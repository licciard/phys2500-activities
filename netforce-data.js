"use strict";
/* ====================================================================
   Net Force: missions, cards and rules. Same content as the printed
   game (NetForce_v1.tex) and the web version 1. Edit this file to
   change a mission; netforce.js only draws and keeps score.
   ==================================================================== */
const R = String.raw;
const KMACROS = {"\\vv":"\\vec{#1}", "\\hv":"\\hat{#1}", "\\gM":"g_{\\mathrm{M}}", "\\vg":"\\vec{g}_{\\mathrm{M}}",
  "\\rdd":"\\ddot{\\vec{r}}", "\\Fba":"\\vec{F}_{\\text{B on A}}", "\\Fab":"\\vec{F}_{\\text{A on B}}"};
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function tx(s){ try { return katex.renderToString(s, {macros:KMACROS, throwOnError:false}); } catch(e){ return "<code>"+esc(s)+"</code>"; } }
function rich(s){ return String(s).split("$").map((p,i) => i%2 ? tx(p) : p).join(""); }   // text with $math$
const f1 = x => x.toFixed(1), f2 = x => x.toFixed(2);
const sum = a => a.reduce((x,y) => x+y, 0);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ---------- the eight stages ---------- */
const STAGES = [
  {k:"frame",   n:"Frame",       id:"FRAME",       lead:"Navigator",     q:"Is it inertial?"},
  {k:"fbd",     n:"Diagram",     id:"FBD",         lead:"Engineer",      q:"Free-body diagram: which forces, which way."},
  {k:"vector",  n:"Vector law",  id:"VECTOR",      lead:"Engineer",      q:"Newton's second law, with arrows."},
  {k:"coords",  n:"Coordinates", id:"COORDINATES", lead:"Navigator",     q:"Cartesian, plane polar or spherical."},
  {k:"comps",   n:"Components",  id:"COMPONENTS",  lead:"Mathematician", q:"Project the vector law."},
  {k:"cons",    n:"Constraints", id:"CONSTRAINTS", lead:"Analyst",       q:"What restricts the motion?"},
  {k:"solve",   n:"Solve",       id:"SOLVE",       lead:"Mathematician", q:"Get the number."},
  {k:"analyse", n:"Analyse",     id:"ANALYSE",     lead:"Analyst",       q:"What if something changes?"}];

/* ---------- shared card decks ---------- */
const FORCES = [
  {k:"grav",  c:1,   n:"Gravity (weight)",  short:"Gravity",         real:1, d:"Attraction by a planet or a moon.", f:"Exerted by a planet or a moon, at a distance. It belongs on the diagram whenever such a body is near enough to matter."},
  {k:"norm",  c:2,   n:"Normal reaction",   short:"Normal",          real:1, d:"Push of a surface, perpendicular to it.", f:"Exerted by the surface the body touches, and only while it touches it."},
  {k:"tens",  c:4,   n:"Tension",           short:"Tension",         real:1, d:"Pull of a taut string or tether, along it.", f:"Exerted by the string or tether, and only while it is taut. A tether can pull; it cannot push."},
  {k:"drag",  c:8,   n:"Drag",              short:"Drag",            real:1, d:"Resistance of air or another fluid, opposite to the velocity.", f:"Exerted by the air or fluid the body moves through. No fluid, no drag."},
  {k:"thru",  c:16,  n:"Thrust",            short:"Thrust",          real:1, d:"Push of the exhaust on the rocket that expels it.", f:"Exerted on the rocket by the exhaust gas it expels, while the engine burns."},
  {k:"push",  c:32,  n:"Contact push",      short:"Contact push",    real:1, d:"Push from another body while the two touch.", f:"Exerted by the other body, and only while the two are in contact."},
  {k:"cent",  c:64,  n:"Centrifugal force", short:"Centrifugal",     real:0, d:"Pushes a circling body outward, away from the centre.", f:"No body exerts it. It is invented by people who describe the motion from a rotating frame. In an inertial frame it does not exist."},
  {k:"moti",  c:128, n:"Force of motion",   short:"Force of motion", real:0, d:"The push or throw, carried along by the body as it moves.", f:"No body exerts it. Motion needs no force to continue (first law). A throw or a push ends when contact ends."},
  {k:"iner",  c:256, n:"Inertial force",    short:"Inertial",        real:0, d:R`The body's resistance to being accelerated, $-m\vv{a}$.`, f:R`No body exerts it. $-m\vv{a}$ is the other side of the second law moved across the equals sign.`},
  {k:"fric",  c:512, n:"Friction",          short:"Friction",        real:1, d:"Force of a surface, along it, opposing sliding.", f:"Exerted by the surface the body touches, along the surface."}];
const FBY = Object.fromEntries(FORCES.map(f => [f.k, f]));
const COORDS = [
  {c:1, n:"Cartesian",   d:R`$(x,y,z)$ with fixed unit vectors $\hv{\imath},\hv{\jmath},\hv{k}$.`},
  {c:2, n:"Plane polar", d:R`$(r,\theta)$ in a plane, with unit vectors $\hv{r},\hv{\theta}$ that turn with the particle.`},
  {c:3, n:"Spherical",   d:R`$(r,\theta,\phi)$ about a centre, for motion in three dimensions.`}];
const CONS = [
  {c:1, n:"Free particle",  d:"Nothing restricts the motion. All coordinates are unknowns."},
  {c:2, n:"Fixed distance", d:R`A taut string or rod: $r = L$, so $\dot r = \ddot r = 0$.`},
  {c:3, n:"On a surface",   d:"The particle stays in contact: no motion perpendicular to the surface."}];
const NOCARD = "Mission Control has no card for that answer, so it counts as an error. Ask what is missing, or what should not be there.";
const OLDDATA = "That answer fits the old data. The numbers of this mission have changed: use the new ones.";

/* ---------- the three missions ---------- */
const MIS = {
M1: {n:1, title:"Weighing an Astronaut", place:"Deep space", unit:"kg", body:"A",
  sets:[{mA:120,vA:0.50,vB:0.80,vB2:0.60},{mA:100,vA:0.60,vB:0.75,vB2:0.50},{mA:90,vA:0.40,vB:0.60,vB2:0.45},
        {mA:110,vA:0.50,vB:0.55,vB2:0.44},{mA:96,vA:0.50,vB:0.60,vB2:0.80},{mA:130,vA:0.45,vB:0.65,vB2:0.90}],
  story: p => R`The <i>Windsor</i> drifts with its engines off, far from any planet. A scale reads zero here, yet the flight surgeon needs the mass of astronaut B with all her gear. Astronaut A, whose mass with suit is known, $m_A = ${p.mA}$ kg, floats at rest in the cabin next to B. They push off each other and move apart along a straight line. After they separate, the cabin camera measures <b>${f2(p.vA)} m/s for A</b> and <b>${f2(p.vB)} m/s for B</b>.`,
  ndText: p => `The camera was misread: B moved at <b>${f2(p.vB2)} m/s</b>, not ${f2(p.vB)}.`,
  ndApply: p => { p.vB = p.vB2; },
  art:`<svg viewBox="0 0 112 70" aria-hidden="true"><circle cx="44" cy="35" r="11" fill="#3BBDE4"/><text x="44" y="39.5" text-anchor="middle" font-size="12" font-weight="700" fill="#0A1122">A</text><circle cx="68" cy="35" r="9" fill="#EEF2FB"/><text x="68" y="39" text-anchor="middle" font-size="11" font-weight="700" fill="#0A1122">B</text><path d="M30 35H8m0 0l7-5m-7 5l7 5M80 35h26m0 0l-7-5m7 5l-7 5" stroke="#EAB43C" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
  matNote:"The dot is astronaut A during the push. B is on the right.",
  matArt:`<circle cx="346" cy="125" r="10" fill="#6E83B5"/><text x="346" y="129" class="ctx" style="fill:#0A1122;font-weight:700">B</text>`,
  slots:[{c:1,a:0,l:["towards B"]},{c:2,a:180,l:["away","from B"]},{c:4,a:90,l:["sideways"]},{c:8,a:270,l:["sideways"]}],
  prompt:{
    frame:"Which frame do you work in?",
    fbd:"Put on the mat every force that acts on <b>astronaut A during the push</b>, each in its direction.",
    vector:"Newton's second law for astronaut A, in vector form.",
    coords:"Which coordinates fit this problem?",
    comps:"The equations of motion of A and B during the push. Choose every card that belongs.",
    cons:"What describes A and B after they separate?",
    solve:R`Find $m_B$ in kg, to the nearest whole number.`,
    analyse:R`They repeat the push twice as hard, for the same time. The ratio $v_B/v_A$…`},
  frame:[{c:1,t:"The frame attached to astronaut A"},{c:2,t:"The frame of the cabin"}],
  vector:[{c:1,x:R`m_A\,\rdd_A = \Fba + \Fab`},{c:2,x:R`m_A\,\rdd_A = \Fba`},{c:3,x:R`m_A\,\rdd_A = F`,note:R`$F$ is the magnitude of the push`}],
  comps:[{c:1,x:R`m_A\,\ddot x_A = -F`},{c:2,x:R`m_B\,\ddot x_B = -F`},{c:4,x:R`m_B\,\ddot x_B = +F`},{c:8,x:R`\ddot x_A = -\,\ddot x_B`}],
  analyse:[{c:1,t:"doubles"},{c:2,t:"stays the same"},{c:3,t:"halves"}],
  cards:{
    "FRAME 2":["C","The cabin drifts with its engines off, far from all masses: a free body keeps a constant velocity in it. It is inertial, and both astronauts start at rest in it."],
    "FRAME 1":["E","During the push astronaut A accelerates, so a frame attached to her is not inertial. In it her acceleration is zero although a real force acts on her: the second law fails. Choose again."],
    "FBD 32-2":["C","One force acts on A: the contact push from B, pointing away from B. By the third law A pushes B equally hard the other way. Nothing else, since no planet is near. Sketch the diagram in your notes."],
    "FBD 32-1":["E","Right force, wrong direction. B pushes A <i>away</i> from B. Only a rope could pull A towards B."],
    "FBD 33-any":["E","No weight here. The ship is far from any planet, so there is no gravity to draw. (This is not the ISS, where gravity is strong and everything falls together.)"],
    "FBD 288-any":["E",R`$m\vv{a}$ is not a force. It is the other side of the second law: the response to the forces. Only interactions with other bodies go on the diagram.`],
    "VECTOR 2":["C",R`$m_A\rdd_A = \Fba$. For B: $m_B\rdd_B = \Fab = -\Fba$. One vector equation per body, containing only the forces on that body.`],
    "VECTOR 1":["E","The force of A on B acts on B, not on A. A third-law pair never appears in one free-body diagram; if it did, the sum would always vanish and nothing could accelerate."],
    "VECTOR 3":["E","A vector cannot equal a number. Keep the arrows until you have chosen coordinates."],
    "COORDINATES 1":["C",R`Cartesian, and one axis is enough: $x$ along the line of the push, pointing from A to B. A moves towards $-x$. Write $F(t)>0$ for the magnitude of the push.`],
    "COORDINATES 2":["D",R`Polar coordinates on a straight line work, but the turning unit vectors have no job here. Mission Control switches you to one Cartesian axis: $x$ from A to B, with $F(t)>0$ the magnitude of the push.`],
    "COORDINATES 3":["D",R`Three coordinates for motion along one line. Mission Control switches you to one Cartesian axis: $x$ from A to B, with $F(t)>0$ the magnitude of the push.`],
    "COMPONENTS 5":["C",R`Projected on $x$: $m_A\ddot x_A = -F$ and $m_B\ddot x_B = +F$. Adding them gives $m_A\ddot x_A + m_B\ddot x_B = 0$ at every instant of the push.`],
    "COMPONENTS 3":["E",R`Third law: if B pushes A with $-F$, then A pushes B with $+F$. Your two forces point the same way.`],
    "COMPONENTS 13":["E",R`The forces are equal and opposite, not the accelerations. $\ddot x_A = -\ddot x_B$ holds only for equal masses, and the masses are what you are after.`],
    "CONSTRAINTS 1":["C",R`No constraint: after the push each astronaut moves freely. Integrating from rest, $m_A v_A + m_B v_B = 0$ once they separate, whatever $F(t)$ was.`],
    "CONSTRAINTS 2":["E","Nothing ties A to B. Once the push ends, the distance between them is free to grow."],
    "ANALYSE 2":["C",R`It stays the same. Both speeds double, but $v_B/v_A = m_A/m_B$ whatever the push. That independence is what makes mass a property of the body. <b>Mission complete.</b>`],
    "ANALYSE 1":["E","Both speeds double, so their ratio does not change. Try again."]},
  answer: p => p.mA*p.vA/p.vB,
  solve(p, a){
    const mB = this.answer(p);
    if (near(a, mB, 0.6)) return ["C", R`$m_B = m_A\,|v_A|/|v_B| = ${p.mA}\times ${f2(p.vA)}/${f2(p.vB)} = ${Math.round(mB)}$ kg. A mass measured with no scale and no gravity: this is inertial mass.`];
    if (near(a, p.mA*p.vB/p.vA, 0.6)) return ["E", R`Ratio inverted. The faster astronaut is the lighter one: $m_B/m_A = |v_A|/|v_B|$.`];
    return null; }},

M2: {n:2, title:"Golf on the Moon", place:"The Moon", unit:"m", body:"ball",
  sets:[{u:40,a:45,a2:30},{u:30,a:30,a2:45},{u:50,a:60,a2:45},{u:36,a:45,a2:60},{u:45,a:30,a2:45}],
  story: p => R`In 1971 Alan Shepard hit golf balls on the Moon. Your crew repeats the shot on level ground: the ball leaves the surface at <b>$u = ${p.u}$ m/s</b>, at <b>$\alpha = ${p.a}^\circ$</b> above the horizontal. Lunar gravity is $\gM = 1.62$ m/s<sup>2</sup>. Where does the ball land?`,
  ndText: p => `The launch angle was <b>${p.a2}°</b>, not ${p.a}°.`,
  ndApply: p => { p.a = p.a2; },
  art:`<svg viewBox="0 0 112 70" aria-hidden="true"><path d="M0 62C36 50 76 50 112 62V70H0z" fill="#B8C3D6"/><path d="M14 56Q56 -34 98 56" stroke="#EAB43C" stroke-width="2.2" stroke-dasharray="5 4" fill="none"/><circle cx="72" cy="20" r="3" fill="#EEF2FB"/></svg>`,
  matNote:"The dot is the ball on the rising part of its flight, moving up and to the right.",
  matArt:`<line x1="14" y1="240" x2="346" y2="240" style="stroke:#6E83B5;stroke-width:1.5;stroke-dasharray:none"/><text x="340" y="234" class="ctx" style="text-anchor:end">lunar surface</text>`,
  slots:[{c:1,a:90,l:["up"]},{c:2,a:270,l:["down"]},{c:4,a:0,l:["horizontal,","forward"]},{c:8,a:40,lx:298,ly:62,l:["along the","velocity"]}],
  prompt:{
    frame:"Which frame do you work in?",
    fbd:"Put on the mat every force that acts on <b>the ball in flight</b>, each in its direction.",
    vector:"Newton's second law for the ball in flight, in vector form.",
    coords:"Which coordinates fit this problem?",
    comps:"The equations of motion of the ball in flight. Choose every card that belongs.",
    cons:"What describes the ball in flight?",
    solve:"Find the range in metres, rounded to the nearest 10 m.",
    analyse:"The same swing on Earth, ignoring air. Compared with the Moon, the range is about…"},
  frame:[{c:1,t:"The frame fixed to the lunar surface"},{c:2,t:"The frame moving with the ball"}],
  vector:[{c:1,x:R`m\,\rdd = m\,\vg + \vv{F}_{\text{club}}`},{c:2,x:R`m\,\rdd = -\,m\,\vg`},{c:3,x:R`m\,\rdd = m\,\vg`}],
  comps:[{c:1,x:R`m\,\ddot x = F_{\text{club}}`},{c:2,x:R`m\,\ddot x = 0`},{c:4,x:R`m\,\ddot z = -m\,\gM`},{c:8,x:R`m\,\ddot z = +m\,\gM`}],
  analyse:[{c:1,t:"1/36"},{c:2,t:"the same"},{c:3,t:"one sixth"}],
  cards:{
    "FRAME 1":["C",R`Inertial enough. The Moon turns once in 27.3 days, so a point on its equator accelerates at about $10^{-5}$ m/s<sup>2</sup>, against $\gM = 1.62$ m/s<sup>2</sup>. For a flight of under a minute, ignore it.`],
    "FRAME 2":["E","The ball accelerates all the way, so a frame riding on it is not inertial. In it the ball's acceleration is zero although gravity acts. Choose again."],
    "FBD 1-2":["C","Only the Moon's gravity, straight down, wherever the ball is and however it moves. No air, no contact, and the club stopped acting at impact. Sketch the diagram in your notes."],
    "FBD 9-any":["E","The Moon has no atmosphere, so there is no drag. (On Earth this card would belong.)"],
    "FBD 129-any":["E","The club acts only while it touches the ball. In flight nothing pushes the ball forward: it keeps its horizontal velocity by inertia."],
    "VECTOR 3":["C",R`$m\rdd = m\vg$, so $\rdd = \vg$: a constant vector. The mass cancels before any coordinates are chosen, so every ball follows the same path.`],
    "VECTOR 1":["E","The club acts only during the impact. It fixes the initial velocity, which is an initial condition, and does not appear in the equation of the flight."],
    "VECTOR 2":["E",R`The vector $\vg$ already points down. A minus sign appears only later, when you project onto an axis that points up.`],
    "COORDINATES 1":["C",R`Cartesian: the force is constant in direction, so fixed axes fit. Take $x$ horizontal along the shot and $z$ vertically up, origin at the tee. Launch speed $u$ at angle $\alpha$ above $x$.`],
    "COORDINATES 2":["D",R`In polar coordinates gravity has radial and transverse parts that change along the path, and the equations are coupled. Mission Control switches you to Cartesian: $x$ horizontal along the shot, $z$ up, origin at the tee.`],
    "COORDINATES 3":["D",R`The flight stays in one vertical plane, and a uniform force has no centre to put the origin at. Mission Control switches you to Cartesian: $x$ horizontal along the shot, $z$ up, origin at the tee.`],
    "COMPONENTS 6":["C",R`Projected on $x$ and $z$: $m\ddot x = 0$ and $m\ddot z = -m\gM$. Two uncoupled equations.`],
    "COMPONENTS 5":["E",R`No horizontal force acts in flight, so $m\ddot x = 0$. The club set the initial velocity; it is not a force during the flight.`],
    "COMPONENTS 10":["E",R`Sign. With $z$ pointing up, the $z$-component of $m\vg$ is $-m\gM$.`],
    "CONSTRAINTS 1":["C",R`A free particle until it lands. Integrate: $x = ut\cos\alpha$, $z = ut\sin\alpha - \tfrac12 \gM t^2$. Landing is the condition $z = 0$, not a constraint on the flight.`],
    "CONSTRAINTS 3":["E","The ball touches the surface only at launch and at landing. In flight nothing restricts it."],
    "ANALYSE 3":["C",R`One sixth. $R \propto 1/g$ and $\gM \approx g/6$: the time of flight drops six-fold while the horizontal speed is unchanged. <b>Mission complete.</b>`],
    "ANALYSE 1":["E",R`The range goes as $1/g$, not $1/g^2$: only the time of flight changes, the horizontal speed does not. Try again.`]},
  answer: p => p.u*p.u*Math.sin(2*p.a*Math.PI/180)/1.62,
  solve(p, a){
    const Rm = this.answer(p), t = 2*p.u*Math.sin(p.a*Math.PI/180)/1.62;
    const top = p.a === 45 ? `${p.u*p.u}` : R`${p.u*p.u}\,\sin ${2*p.a}^\circ`;
    if (near(a, Rm, 6)) return ["C", R`$R = u^2\sin 2\alpha/\gM = ${top}/1.62 \approx ${Math.round(Rm/10)*10}$ m, after about ${Math.round(t)} s in flight.`];
    if (near(a, Rm*1.62/9.81, 6)) return ["E", R`That is the range with Earth's $g$. On the Moon $\gM = 1.62$ m/s<sup>2</sup>.`];
    if (near(a, Rm/2, 6)) return ["E", R`Half the range. Did you stop at the top of the path, or lose the 2 in $\sin 2\alpha = 2\sin\alpha\cos\alpha$?`];
    return null; }},

M3: {n:3, title:"Tool on a Tether", place:"Deep space", unit:"N", body:"tool",
  sets:[{m:2.0,L:1.5,P:2.0,L2:1.0},{m:1.5,L:1.2,P:1.5,L2:0.8},{m:3.0,L:2.0,P:3.0,L2:1.5},{m:2.5,L:1.0,P:1.0,L2:0.6},{m:4.0,L:1.5,P:2.5,L2:1.0}],
  story: p => R`Deep space again, engines off. A tool of mass $m = ${f1(p.m)}$ kg is tied to a handrail of the (much heavier) ship by a tether of length <b>$L = ${f1(p.L)}$ m</b> and circles the handrail <b>once every ${f1(p.P)} s</b>. The tether is rated for 50 N: will it hold?`,
  ndText: p => `The tether was shortened to <b>${f1(p.L2)} m</b>; same period.`,
  ndApply: p => { p.L = p.L2; },
  art:`<svg viewBox="0 0 112 70" aria-hidden="true"><circle cx="56" cy="35" r="27" stroke="#EEF2FB" stroke-width="1.3" stroke-dasharray="4 4" fill="none"/><rect x="52" y="31" width="8" height="8" fill="#B8C3D6"/><path d="M56 35L79 21" stroke="#EAB43C" stroke-width="2.2"/><circle cx="79" cy="21" r="4.5" fill="#F68E2E"/><path d="M79 21L68 3m0 0l0 8m0-8l7 3" stroke="#F68E2E" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
  matNote:"The dot is the tool. The handrail is on the left and the tool is moving up the page.",
  matArt:`<rect x="4" y="117" width="14" height="16" fill="#6E83B5"/>`,
  slots:[{c:1,a:180,l:["towards","the handrail"]},{c:2,a:0,l:["away from","the handrail"]},{c:4,a:90,l:["along the velocity"]},{c:8,a:270,l:["against the velocity"]}],
  prompt:{
    frame:"Which frame do you work in?",
    fbd:"Put on the mat every force that acts on <b>the tool</b>, each in its direction.",
    vector:"Newton's second law for the tool, in vector form.",
    coords:"Which coordinates fit this problem?",
    comps:"The equations of motion of the tool. Choose every card that belongs.",
    cons:"What describes the tool?",
    solve:"Find the tension in newtons, to the nearest whole number.",
    analyse:"The tether is cut. Seen from the ship, the tool…"},
  frame:[{c:1,t:"The frame that rotates with the tether (the tool is at rest in it)"},{c:2,t:"The frame of the ship, which does not rotate"}],
  vector:[{c:1,x:R`m\,\rdd = \vv{0}`,note:"the speed is constant"},{c:2,x:R`m\,\rdd = \vv{T}`,note:R`$\vv{T}$ is the tension on the tool`},{c:3,x:R`m\,\rdd = \vv{T} + \vv{F}_{\text{centrifugal}}`}],
  comps:[{c:1,x:R`m(\ddot r - r\dot\theta^{2}) = -T`,note:"radial"},{c:2,x:R`m(\ddot r - r\dot\theta^{2}) = +T`,note:"radial"},{c:4,x:R`m(r\ddot\theta + 2\dot r\dot\theta) = 0`,note:"transverse"},{c:8,x:R`m\,\ddot r = -T`,note:"radial"}],
  analyse:[{c:1,t:"moves in a straight line along the tangent"},{c:2,t:"flies straight outward along the radius"},{c:3,t:"spirals outward"}],
  cards:{
    "FRAME 2":["C","The ship drifts without rotating, engines off: inertial. In it the tool moves on a circle, so it accelerates, so a force must act on it."],
    "FRAME 1":["E","In the rotating frame the tool is at rest although the tether pulls on it: the second law fails there. This is where “centrifugal force” comes from. Stay in an inertial frame."],
    "FBD 4-1":["C","Only the tension, pulling the tool towards the handrail. It is the whole net force, and it is what bends the path. Sketch the diagram in your notes."],
    "FBD 4-2":["E","Right force, wrong direction. A tether can only pull: the tension on the tool points along the tether, towards the handrail."],
    "FBD 68-any":["E","No body exerts a centrifugal force on the tool. In an inertial frame the tool is not in equilibrium: the unbalanced tension is what makes it circle."],
    "FBD 132-any":["E","Nothing pushes the tool along its path. It keeps moving by inertia; the tension only turns its velocity."],
    "VECTOR 2":["C",R`$m\rdd = \vv{T}$. The net force is not zero, so the tool accelerates although its speed is constant: its velocity keeps changing direction.`],
    "VECTOR 1":["E",R`Constant speed is not constant velocity. On a circle the velocity turns all the time, so $\rdd \neq \vv{0}$ and a net force is needed.`],
    "VECTOR 3":["E","No body exerts a centrifugal force, so it has no place in the second law written in an inertial frame."],
    "COORDINATES 2":["C",R`Plane polar, centred on the handrail: the force lies along $\hv{r}$ and the path is $r = $ constant. Write $\vv{T} = -T\,\hv{r}$ with $T>0$.`],
    "COORDINATES 1":["D",R`Cartesian works, but both components of $\vv{T}$ change in time and the tether becomes $x^2+y^2=L^2$. Mission Control switches you to plane polar, centred on the handrail, with $\vv{T} = -T\,\hv{r}$, $T>0$.`],
    "COORDINATES 3":["D",R`The motion stays in one plane, so the third coordinate does nothing. Mission Control switches you to plane polar, centred on the handrail, with $\vv{T} = -T\,\hv{r}$, $T>0$.`],
    "COMPONENTS 5":["C",R`Projected on $\hv{r}$: $m(\ddot r - r\dot\theta^2) = -T$. On $\hv{\theta}$: $m(r\ddot\theta + 2\dot r\dot\theta) = 0$.`],
    "COMPONENTS 6":["E",R`The tension pulls inward, along $-\hv{r}$, so the radial force is $-T$.`],
    "COMPONENTS 12":["E",R`In polar coordinates the radial acceleration is $\ddot r - r\dot\theta^2$, not $\ddot r$ alone.`],
    "CONSTRAINTS 2":["C",R`Taut tether: $r = L$, so $\dot r = \ddot r = 0$. Then $\ddot\theta = 0$ (steady rotation, $\dot\theta = \omega$) and $T = mL\omega^2$. The constraint fixes the path; the equation gives the force.`],
    "CONSTRAINTS 1":["E",R`Without a constraint $r(t)$ is unknown, and so is $T$: two equations, three unknowns. The tether is taut. Use that.`],
    "ANALYSE 1":["C",R`A straight line along the tangent, at the constant speed $L\omega$: no force, no acceleration (first law). <b>Mission complete.</b>`],
    "ANALYSE 2":["E","Nothing pushes it outward. With the tension gone no force acts, and the velocity, which is tangential, stays as it is."]},
  answer: p => p.m*p.L*Math.pow(2*Math.PI/p.P, 2),
  solve(p, a){
    const w = 2*Math.PI/p.P, T = this.answer(p);
    if (near(a, T, 0.6)) return ["C", R`$\omega = 2\pi/${f1(p.P)} = ${f2(w)}$ rad/s, and $T = mL\omega^2 = ${f1(p.m)}\times ${f1(p.L)}\times ${f2(w*w)} \approx ${Math.round(T)}$ N. ` + (T <= 50 ? "The tether holds." : "That is more than its 50 N rating: the tether snaps.")];
    if (near(a, p.m*p.L/(p.P*p.P), 0.6)) return ["E", R`$\omega$ must be in rad/s: $\omega = 2\pi/\text{period}$, not $1/\text{period}$.`];
    return null; }}
};
const MKEYS = ["M1","M2","M3"];

/* ---------- the board's deck and the crew ---------- */
const PERT = {
  leak:{n:"Oxygen leak",    t:() => "A seal fails. Lose 2 oxygen."},
  micro:{n:"Micrometeoroid", t:() => "A small puncture. Lose 1 oxygen."},
  pod:{n:"Resupply pod",    t:() => "A cargo pod docks. Gain 2 oxygen."},
  flare:{n:"Comms blackout", t:() => "Solar flare. At the next stage only the stage lead may speak, until the Mission Control card is shown. (Playing alone? Then it is already quiet.)"},
  nd1:{n:"New data: Mission 1", m:"M1"}, nd2:{n:"New data: Mission 2", m:"M2"}, nd3:{n:"New data: Mission 3", m:"M3"}};
const POW = {
  nav:{n:"Navigator",     max:1, leads:"Frame, Coordinates",   t:"<i>Course correction.</i> Once per game: discard a perturbation card as it is drawn, or pay nothing extra for a detour. The button appears on the card when either happens."},
  eng:{n:"Engineer",      max:2, leads:"Diagram, Vector law",  t:"<i>Who exerts it?</i> Twice per game, before a commit: open the agent file of one force card. It says which body exerts that force, or that none does. No oxygen used."},
  math:{n:"Mathematician", max:1, leads:"Components, Solve",   t:"<i>Check the arithmetic.</i> Once per game: an error at a Components or Solve stage costs no extra oxygen. The button appears on the error card."},
  ana:{n:"Analyst",       max:1, leads:"Constraints, Analyse", t:"<i>Second opinion.</i> Once per game, after any error: the next check of that same stage uses no oxygen. The button appears on the error card."}};
const STARS = [25,20,15,10,5];
const RULES = `
<p>You are the crew of the transfer vehicle <i>Windsor</i>. You win or lose together.</p>
<h4>A turn</h4>
<ul>
<li>Pick any mission and work on its current stage. Stages go in order; you may switch missions between checks.</li>
<li>Choose your answer, then commit. Go or no-go? <b>Every check uses 1 oxygen.</b></li>
<li><b>Stage cleared:</b> on to the next stage.</li>
<li><b>Detour:</b> your choice works but costs effort. The stage is cleared and you lose 1 extra oxygen.</li>
<li><b>Error</b>, or no card for your answer: you lose 1 extra oxygen and stay on the stage.</li>
</ul>
<h4>The board plays</h4>
<ul>
<li>The tall gold-edged marks on the oxygen bar are at 25, 20, 15, 10 and 5. The first time you reach each one, the board plays a perturbation card.</li>
<li>A <b>New data</b> card changes a mission's numbers. If its Solve stage was already cleared, the mission goes back to Solve.</li>
</ul>
<h4>Winning</h4>
<ul>
<li>Complete <b>two</b> missions to win. The third is the bonus.</li>
<li>At 0 oxygen the game ends. With fewer than two missions complete, the crew loses.</li>
</ul>
<h4>The crew</h4>
<ul>
<li><b>Navigator</b> leads Frame and Coordinates. Once: discard a perturbation card, or cancel the cost of a detour.</li>
<li><b>Engineer</b> leads Diagram and Vector law. Twice: open the agent file of a force card.</li>
<li><b>Mathematician</b> leads Components and Solve. Once: an error at those stages costs no extra oxygen.</li>
<li><b>Analyst</b> leads Constraints and Analyse. Once, after an error: the next check of that stage is free.</li>
<li>Playing as a crew of three or four? Share the roles as in the printed game and pass the phone: the Commander taps.</li>
</ul>
<h4>House rules of physics</h4>
<ul><li>All work is done in an inertial frame.</li><li>A force goes on the diagram only if you can name the body that exerts it. Some force cards do not describe forces at all.</li></ul>`;
