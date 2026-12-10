/* El Supervisor · personaje y panel. Dibujo SVG propio con doce poses (CSS), globo de texto, resalte del mando a accionar,
   sonidos opcionales y el enlace con el cerebro (supervisor.js). Sirve al simulador (prueba en vivo) y a la demostración del portal (narrador). */
(function (root) {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const MOODS = ["idle", "point", "happy", "cheer", "worry", "shock", "annoyed", "angry", "rage", "sad", "facepalm", "impatient"];

  const CSS = `
.sup{--skin:#e8b38a;--skin-d:#cf9a72;--hat:#f2b705;--hat-d:#c79000;--shirt:#4d6a99;--vest:#f26b1d;--pants:#2c3a55;--ink:#2a1d17;--flush:0;--ar:0deg;--al:0deg;--bl:0deg;--br:0deg;--by:0px;--lid:0px;--ll:0deg;--lr:0deg;--ey:1;--hx:0px;--hy:0px;--hr:0deg;display:block;width:100%;height:100%}
.sup svg{width:100%;height:100%;overflow:visible;display:block}
.sup *{transform-box:fill-box}
.sup .all{transform-box:view-box;transform-origin:80px 192px}
.sup .head{transform-box:view-box;transform-origin:80px 90px}
.sup .arm-r{transform-box:view-box;transform-origin:108px 104px;transform:rotate(var(--ar));transition:transform .28s cubic-bezier(.3,1.4,.5,1)}
.sup .arm-l{transform-box:view-box;transform-origin:52px 104px;transform:rotate(var(--al));transition:transform .28s cubic-bezier(.3,1.4,.5,1)}
.sup .brow-l{transform-box:fill-box;transform-origin:center;transform:translateY(var(--by)) rotate(var(--bl))}
.sup .brow-r{transform-box:fill-box;transform-origin:center;transform:translateY(var(--by)) rotate(var(--br))}
.sup .lid-l{transform-box:view-box;transform-origin:67px 70px;transform:translateY(var(--lid)) rotate(var(--ll))}
.sup .lid-r{transform-box:view-box;transform-origin:93px 70px;transform:translateY(var(--lid)) rotate(var(--lr))}
.sup .eye{transform-box:fill-box;transform-origin:center;transform:scale(var(--ey))}
.sup .hat{transform-box:view-box;transform-origin:80px 56px;transform:translate(var(--hx),var(--hy)) rotate(var(--hr));transition:transform .25s cubic-bezier(.3,1.5,.5,1)}
.sup .flush{opacity:var(--flush);transition:opacity .25s}
.sup .m,.sup .fx,.sup .finger,.sup .happy-eyes{display:none}
.sup .foot-r{transform-box:view-box;transform-origin:92px 188px}
/* poses */
.sup[data-mood=point]{--ar:-108deg;--by:-1px}
.sup[data-mood=point] .m-flat,.sup[data-mood=point] .finger{display:block}
.sup[data-mood=idle] .m-flat,.sup[data-mood=idle]{--by:0px}
.sup[data-mood=idle] .m-smile{display:block}
.sup[data-mood=idle] .m-flat{display:none}
.sup[data-mood=happy]{--by:-3px;--ar:-35deg}
.sup[data-mood=happy] .m-grin,.sup[data-mood=happy] .happy-eyes,.sup[data-mood=happy] .fx-stars{display:block}
.sup[data-mood=happy] .eye,.sup[data-mood=cheer] .eye{display:none}
.sup[data-mood=cheer]{--ar:-138deg;--al:136deg;--by:-4px}
.sup[data-mood=cheer] .m-grin,.sup[data-mood=cheer] .happy-eyes,.sup[data-mood=cheer] .fx-confetti{display:block}
.sup[data-mood=worry]{--bl:-20deg;--br:20deg;--by:-4px;--lid:3px;--ll:-14deg;--lr:14deg;--al:-10deg;--ar:10deg}
.sup[data-mood=worry] .m-wavy,.sup[data-mood=worry] .fx-sweat{display:block}
.sup[data-mood=shock]{--by:-8px;--lid:-14px;--ey:1.3;--al:-35deg;--ar:35deg}
.sup[data-mood=shock] .m-o,.sup[data-mood=shock] .fx-sweat,.sup[data-mood=shock] .fx-sparks{display:block}
.sup[data-mood=annoyed]{--bl:10deg;--br:-3deg;--by:2px;--lid:5px;--ll:8deg;--lr:-4deg;--ar:20deg}
.sup[data-mood=annoyed] .m-flat,.sup[data-mood=annoyed] .fx-sigh{display:block}
.sup[data-mood=angry]{--bl:24deg;--br:-24deg;--by:3px;--lid:5px;--ll:22deg;--lr:-22deg;--flush:.45;--ar:-148deg;--al:-24deg}
.sup[data-mood=angry] .m-teeth,.sup[data-mood=angry] .fx-steam,.sup[data-mood=angry] .fx-vein{display:block}
.sup[data-mood=rage]{--bl:30deg;--br:-30deg;--by:4px;--lid:6px;--ll:26deg;--lr:-26deg;--flush:.88;--ar:-160deg;--al:150deg;--hx:20px;--hy:-30px;--hr:30deg;--ey:1.15}
.sup[data-mood=rage] .m-shout,.sup[data-mood=rage] .fx-steam,.sup[data-mood=rage] .fx-vein,.sup[data-mood=rage] .fx-sparks{display:block}
.sup[data-mood=sad]{--bl:-22deg;--br:22deg;--by:2px;--lid:5px;--ll:-16deg;--lr:16deg;--al:10deg;--ar:-8deg}
.sup[data-mood=sad] .m-frown,.sup[data-mood=sad] .fx-tear,.sup[data-mood=sad] .fx-sigh{display:block}
.sup[data-mood=facepalm]{--ar:-191deg;--lid:7px;--bl:-12deg;--br:12deg;--al:6deg}
.sup[data-mood=facepalm] .m-frown,.sup[data-mood=facepalm] .fx-sigh{display:block}
.sup[data-mood=impatient]{--bl:6deg;--br:-6deg;--lid:4px;--ll:6deg;--lr:-6deg;--ar:8deg}
.sup[data-mood=impatient] .m-flat,.sup[data-mood=impatient] .fx-dots{display:block}
.sup[data-mood=impatient] .foot-r{animation:sup-tap .4s ease-in-out infinite}
/* movimiento del cuerpo (todo con causa: cada gesto responde a un evento) */
@media (prefers-reduced-motion:no-preference){
.sup .all{animation:sup-breathe 3.4s ease-in-out infinite}
.sup[data-mood=point] .arm-r{animation:sup-point .7s ease-in-out infinite}
.sup[data-mood=happy] .all{animation:sup-bob .6s ease-in-out 2}
.sup[data-mood=cheer] .all{animation:sup-jump .5s ease-in-out infinite}
.sup[data-mood=worry] .all{animation:sup-tremble .09s linear infinite}
.sup[data-mood=shock] .all{animation:sup-startle .45s cubic-bezier(.2,1.6,.4,1) 1 both}
.sup[data-mood=annoyed] .head{animation:sup-shakehead 1.1s ease-in-out infinite}
.sup[data-mood=angry] .all{animation:sup-shake .1s linear infinite}
.sup[data-mood=rage] .all{animation:sup-rage .08s linear infinite}
.sup[data-mood=sad] .all{animation:sup-slump 2.4s ease-in-out infinite}
.sup[data-mood=facepalm] .all{animation:sup-slump 2.8s ease-in-out infinite}
.sup .fx-steam>*{animation:sup-steam .8s ease-out infinite;transform-box:fill-box;transform-origin:center}
.sup .fx-steam>:nth-child(2){animation-delay:.25s}.sup .fx-steam>:nth-child(3){animation-delay:.5s}.sup .fx-steam>:nth-child(4){animation-delay:.1s}
.sup .fx-vein{animation:sup-vein .5s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.sup .fx-sweat>*{animation:sup-sweat 1s ease-in infinite}.sup .fx-sweat>:nth-child(2){animation-delay:.4s}
.sup .fx-tear>*{animation:sup-tear 1.1s ease-in infinite}.sup .fx-tear>:nth-child(2){animation-delay:.3s}
.sup .fx-sigh>*{animation:sup-sigh 2.2s ease-out infinite}.sup .fx-sigh>:nth-child(2){animation-delay:.7s}
.sup .fx-confetti>*{animation:sup-confetti 1.4s linear infinite}
.sup .fx-confetti>:nth-child(2n){animation-delay:.4s}.sup .fx-confetti>:nth-child(3n){animation-delay:.8s}
.sup .fx-sparks path{animation:sup-spark .22s steps(2) infinite}
.sup .fx-dots>*{animation:sup-dots 1.2s ease-in-out infinite}.sup .fx-dots>:nth-child(2){animation-delay:.2s}.sup .fx-dots>:nth-child(3){animation-delay:.4s}
.sup .fx-stars>*{animation:sup-twinkle .8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
}
@keyframes sup-breathe{50%{transform:translateY(-1.5px) scale(1.006)}}
@keyframes sup-point{50%{transform:rotate(calc(var(--ar) + 9deg))}}
@keyframes sup-bob{50%{transform:translateY(-7px)}}
@keyframes sup-jump{0%,100%{transform:translateY(0)}45%{transform:translateY(-16px)}}
@keyframes sup-tremble{25%{transform:translate(1.2px,0)}75%{transform:translate(-1.2px,0)}}
@keyframes sup-startle{0%{transform:translateY(0) scale(1)}35%{transform:translateY(-16px) scale(1.07)}100%{transform:translateY(-3px) scale(1.02)}}
@keyframes sup-shakehead{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes sup-shake{25%{transform:translate(-3px,1px) rotate(-1.2deg)}75%{transform:translate(3px,-1px) rotate(1.2deg)}}
@keyframes sup-rage{25%{transform:translate(-5px,2px) rotate(-2.4deg) scale(1.04)}75%{transform:translate(5px,-2px) rotate(2.4deg) scale(1.04)}}
@keyframes sup-slump{50%{transform:translateY(4px) rotate(-1.5deg)}}
@keyframes sup-tap{50%{transform:rotate(-14deg)}}
@keyframes sup-steam{0%{transform:translateY(0) scale(.5);opacity:0}25%{opacity:.95}100%{transform:translateY(-30px) scale(1.6);opacity:0}}
@keyframes sup-vein{50%{transform:scale(1.25)}}
@keyframes sup-sweat{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(22px);opacity:0}}
@keyframes sup-tear{0%{transform:translateY(0) scaleY(.4);opacity:0}25%{opacity:1}100%{transform:translateY(28px) scaleY(1.2);opacity:0}}
@keyframes sup-sigh{0%{transform:translate(0,0) scale(.4);opacity:0}30%{opacity:.8}100%{transform:translate(-16px,-18px) scale(1.5);opacity:0}}
@keyframes sup-confetti{0%{transform:translateY(-30px) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(130px) rotate(540deg);opacity:0}}
@keyframes sup-spark{50%{opacity:.25}}
@keyframes sup-dots{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes sup-twinkle{50%{transform:scale(1.5);opacity:.6}}

.sup-panel{position:absolute;left:14px;bottom:46px;z-index:70;display:flex;align-items:flex-end;gap:2px;max-width:min(470px,calc(100% - 28px));pointer-events:none;font:var(--fs-sm,13px)/1.4 var(--font-ui,system-ui);transition:opacity .18s ease-out}
.sup-panel:hover{opacity:.22;pointer-events:none}
.sup-panel>*{pointer-events:auto}
.sup-panel:hover>*{pointer-events:none}
.sup-avatar{position:relative;flex:none;width:112px;height:140px;filter:drop-shadow(0 4px 6px rgb(20 32 54 /.25))}
.sup-bubble{position:relative;margin-bottom:46px;padding:9px 12px 10px;min-width:150px;max-width:330px;border:2px solid var(--accent-500,#2347d9);border-radius:14px 14px 14px 4px;background:var(--n-0,#fff);color:var(--n-900,#101b30);box-shadow:0 6px 18px rgb(20 32 54 /.22);transition:border-color .2s,background-color .2s}
.sup-bubble::before{content:"";position:absolute;left:-13px;bottom:10px;border:8px solid transparent;border-right:12px solid var(--accent-500,#2347d9);border-left:0}
.sup-bubble::after{content:"";position:absolute;left:-8px;bottom:12px;border:6px solid transparent;border-right:9px solid var(--n-0,#fff);border-left:0}
.sup-who{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px;color:var(--n-600,#4a5a78);font:700 var(--fs-2xs,10px)/1 var(--font-mono,monospace);letter-spacing:.1em}
.sup-text{margin:0;font-weight:600;font-size:var(--fs-md,14px);overflow-wrap:anywhere}
.sup-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:7px;font:600 var(--fs-2xs,11px)/1.2 var(--font-ui,system-ui);color:var(--n-600,#4a5a78)}
.sup-meta button{min-height:24px;padding:2px 8px;border:1px solid var(--n-400,#aab);border-radius:6px;background:var(--n-0,#fff);color:var(--n-800,#223);font:600 var(--fs-xs,12px)/1 var(--font-ui,system-ui);cursor:pointer}
.sup-meta button:hover{border-color:var(--accent-500,#2347d9);color:var(--accent-700,#1b38b0)}
.sup-chip{padding:2px 7px;border-radius:999px;background:var(--n-100,#eef2f8);border:1px solid var(--n-300,#d3dae6)}
.sup-chip.bad{background:var(--fault-bg,#fde8e6);border-color:var(--fault-line,#e04437);color:var(--fault-ink,#9b1c12)}
.sup-bubble.is-shout{border-color:var(--fault,#e04437);background:#fff4f2;animation:sup-bubble-shout .34s linear 3}
.sup-bubble.is-shout::before{border-right-color:var(--fault,#e04437)}
.sup-bubble.is-shout::after{border-right-color:#fff4f2}
.sup-bubble.is-shout .sup-text{font-weight:800;text-transform:none;color:var(--fault-ink,#8f180f)}
.sup-bubble.is-good{border-color:var(--ok,#19a463)}
.sup-bubble.is-good::before{border-right-color:var(--ok,#19a463)}
.sup-bubble.is-sad{border-color:var(--n-500,#6a7894)}
.sup-bubble.is-sad::before{border-right-color:var(--n-500,#6a7894)}
@keyframes sup-bubble-shout{25%{transform:translateX(-4px) rotate(-.6deg)}75%{transform:translateX(4px) rotate(.6deg)}}
.sup-panel.is-gone{display:none}
.sup-panel.is-min .sup-bubble{display:none}.sup-panel.is-min .sup-avatar{width:64px;height:80px}
.sup-panel.is-min.is-alert .sup-avatar{animation:sup-bubble-shout .3s linear infinite}
.supervisor-focus{outline:3px solid var(--accent-500,#2347d9);outline-offset:8px;border-radius:10px;animation:sup-focus 1s ease-in-out infinite}
@keyframes sup-focus{50%{outline-offset:13px;outline-color:color-mix(in srgb,var(--accent-500,#2347d9) 45%,transparent)}}
.supervisor-vignette{position:absolute;inset:0;z-index:60;pointer-events:none;box-shadow:inset 0 0 0 0 rgb(224 68 55 /0);animation:sup-vignette .9s ease-out forwards}
@keyframes sup-vignette{0%{box-shadow:inset 0 0 80px 14px rgb(224 68 55 /.55)}100%{box-shadow:inset 0 0 0 0 rgb(224 68 55 /0)}}
@media (prefers-reduced-motion:reduce){.sup-bubble.is-shout,.supervisor-focus,.supervisor-vignette{animation:none}.supervisor-focus{outline-offset:8px}}
@media (max-width:650px){.sup-panel{left:6px;bottom:6px}.sup-avatar{width:84px;height:106px}.sup-bubble{margin-bottom:34px;max-width:230px}}
`;

  // Dibujo del Supervisor: 160 × 200. Cada pose sólo enciende o mueve capas con CSS (ver arriba).
  const FIGURE = `
<svg viewBox="0 0 160 200" role="img" aria-label="El Supervisor">
 <ellipse cx="80" cy="194" rx="46" ry="5" fill="#142036" opacity=".28"/>
 <g class="all">
  <g class="legs">
   <rect x="58" y="146" width="18" height="40" rx="6" fill="var(--pants)"/>
   <rect x="84" y="146" width="18" height="40" rx="6" fill="var(--pants)"/>
   <rect x="54" y="180" width="26" height="12" rx="5" fill="#241a14"/>
   <g class="foot-r"><rect x="80" y="180" width="26" height="12" rx="5" fill="#241a14"/></g>
  </g>
  <g class="arm-l">
   <path d="M52 104 L36 140" stroke="var(--shirt)" stroke-width="15" stroke-linecap="round"/>
   <circle cx="36" cy="142" r="8" fill="var(--skin)"/>
   <g class="clip"><rect x="14" y="126" width="28" height="38" rx="3" fill="#8a5a2c"/><rect x="17" y="130" width="22" height="31" rx="1.5" fill="#fff"/><rect x="22" y="123" width="12" height="7" rx="2" fill="#aab4c5"/><path d="M20 138h16M20 144h16M20 150h11" stroke="#9aa6bb" stroke-width="1.4" stroke-linecap="round"/></g>
  </g>
  <rect x="48" y="96" width="64" height="62" rx="16" fill="var(--shirt)"/>
  <path d="M48 112 Q48 98 62 96 L74 96 L80 118 L86 96 L98 96 Q112 98 112 112 L112 158 L48 158Z" fill="var(--vest)"/>
  <path d="M48 134h64M48 146h64" stroke="#f4f1e6" stroke-width="5" opacity=".92"/>
  <g class="whistle"><path d="M72 98 Q80 112 88 98" fill="none" stroke="#d8dde6" stroke-width="1.5"/><rect x="76" y="108" width="9" height="6" rx="2" fill="#c9ced8"/></g>
  <g class="arm-r">
   <path d="M108 104 L124 140" stroke="var(--shirt)" stroke-width="15" stroke-linecap="round"/>
   <circle cx="125" cy="142" r="8.5" fill="var(--skin)"/>
   <path class="finger" d="M127 134 L131 124" stroke="var(--skin)" stroke-width="5" stroke-linecap="round"/>
  </g>
  <g class="head">
   <circle cx="50" cy="72" r="6.5" fill="var(--skin-d)"/><circle cx="110" cy="72" r="6.5" fill="var(--skin-d)"/>
   <circle cx="80" cy="68" r="31" fill="var(--skin)"/>
   <circle class="flush" cx="80" cy="68" r="31" fill="#d8342a"/>
   <ellipse cx="62" cy="80" rx="6" ry="3.6" fill="#e37a5f" opacity=".35"/><ellipse cx="98" cy="80" rx="6" ry="3.6" fill="#e37a5f" opacity=".35"/>
   <g class="eyes">
    <g class="eye"><circle cx="67" cy="68" r="7.4" fill="#fff"/><circle cx="68" cy="69" r="3.3" fill="var(--ink)"/></g>
    <g class="eye"><circle cx="93" cy="68" r="7.4" fill="#fff"/><circle cx="92" cy="69" r="3.3" fill="var(--ink)"/></g>
    <g class="happy-eyes"><path d="M60 69 Q67 60 74 69" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><path d="M86 69 Q93 60 100 69" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/></g>
    <rect class="lid-l" x="57" y="55" width="22" height="14" fill="var(--skin)"/>
    <rect class="lid-r" x="83" y="55" width="22" height="14" fill="var(--skin)"/>
   </g>
   <rect class="brow-l" x="57" y="55" width="20" height="5.5" rx="2.7" fill="var(--ink)"/>
   <rect class="brow-r" x="83" y="55" width="20" height="5.5" rx="2.7" fill="var(--ink)"/>
   <ellipse cx="80" cy="76" rx="4.5" ry="3.4" fill="var(--skin-d)"/>
   <g class="mouth">
    <path class="m m-smile" d="M70 87 Q80 94 90 87" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path class="m m-flat" d="M72 88 L88 88" fill="none" stroke="var(--ink)" stroke-width="2.8" stroke-linecap="round"/>
    <path class="m m-frown" d="M70 92 Q80 83 90 92" fill="none" stroke="var(--ink)" stroke-width="2.8" stroke-linecap="round"/>
    <path class="m m-wavy" d="M69 89 Q73 85 77 89 T85 89 T91 89" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path class="m m-grin" d="M68 84 Q80 100 92 84 Z" fill="#7a1f1a" stroke="var(--ink)" stroke-width="2"/>
    <ellipse class="m m-o" cx="80" cy="90" rx="5" ry="6.5" fill="#6d1713" stroke="var(--ink)" stroke-width="2"/>
    <g class="m m-teeth"><rect x="68" y="84" width="24" height="10" rx="3.5" fill="#fff" stroke="var(--ink)" stroke-width="2"/><path d="M72 84v10M76 84v10M80 84v10M84 84v10M88 84v10" stroke="#9aa" stroke-width="1"/></g>
    <g class="m m-shout"><path d="M64 82 Q80 112 96 82 Q80 79 64 82Z" fill="#6d1713" stroke="var(--ink)" stroke-width="2.4"/><path d="M69 83 Q80 88 91 83 L89 88 Q80 91 71 88Z" fill="#fff"/><ellipse cx="80" cy="99" rx="8" ry="4.5" fill="#d9534a"/></g>
   </g>
   <path d="M64 77 Q72 70 80 77 Q88 70 96 77 Q88 84 80 80 Q72 84 64 77Z" fill="#3a2a22"/>
   <g class="fx fx-vein"><path d="M97 44 q5 2 6 7M103 47 q-1 6 -6 8M97 51 q5 0 8 4" fill="none" stroke="#e0372c" stroke-width="2.4" stroke-linecap="round"/></g>
   <g class="fx fx-sweat"><path d="M104 58 q-3 6 0 8 q3 -2 0 -8z" fill="#5fb8f0"/><path d="M57 60 q-3 6 0 8 q3 -2 0 -8z" fill="#5fb8f0"/></g>
   <g class="fx fx-tear"><path d="M63 74 q-2 8 0 14 q3 -6 0 -14z" fill="#5fb8f0"/><path d="M97 74 q-2 8 0 14 q3 -6 0 -14z" fill="#5fb8f0"/></g>
   <g class="fx fx-sigh"><circle cx="62" cy="94" r="5" fill="#cfd6e2" opacity=".85"/><circle cx="54" cy="88" r="3.4" fill="#cfd6e2" opacity=".85"/></g>
  </g>
  <g class="hat">
   <path d="M49 54 Q49 28 80 26 Q111 28 111 54 Z" fill="var(--hat)" stroke="var(--hat-d)" stroke-width="1.6"/>
   <rect x="76" y="26" width="8" height="26" rx="3" fill="var(--hat-d)" opacity=".55"/>
   <rect x="42" y="50" width="76" height="9" rx="4.5" fill="var(--hat)" stroke="var(--hat-d)" stroke-width="1.4"/>
   <path d="M60 36 Q66 31 72 31" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>
  </g>
 </g>
 <g class="fx fx-steam"><circle cx="46" cy="64" r="6" fill="#eef2f8" opacity=".9"/><circle cx="38" cy="58" r="5" fill="#eef2f8" opacity=".9"/><circle cx="114" cy="64" r="6" fill="#eef2f8" opacity=".9"/><circle cx="122" cy="58" r="5" fill="#eef2f8" opacity=".9"/></g>
 <g class="fx fx-sparks"><path d="M30 40l-12-8M34 60l-14 0M130 40l12-8M126 60l14 0M80 12l0-12M52 22l-8-9M108 22l8-9" stroke="#f2b705" stroke-width="3" stroke-linecap="round" fill="none"/></g>
 <g class="fx fx-dots"><circle cx="120" cy="26" r="3" fill="#6a7894"/><circle cx="130" cy="20" r="3.4" fill="#6a7894"/><circle cx="141" cy="13" r="3.8" fill="#6a7894"/></g>
 <g class="fx fx-stars"><path d="M30 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#f2b705"/><path d="M128 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#f2b705"/></g>
 <g class="fx fx-confetti"><rect x="30" y="10" width="6" height="10" fill="#e0372c"/><rect x="50" y="0" width="6" height="10" fill="#2347d9"/><rect x="70" y="8" width="6" height="10" fill="#f2b705"/><rect x="92" y="2" width="6" height="10" fill="#19a463"/><rect x="112" y="10" width="6" height="10" fill="#d83fa8"/><rect x="132" y="4" width="6" height="10" fill="#2fa8e0"/></g>
</svg>`;
  const figure = () => FIGURE;

  let cssHosts = new WeakSet();
  function injectCss(target) {
    const scope = target.getRootNode?.() || document;
    const host = scope instanceof ShadowRoot ? scope : document.head;
    if (cssHosts.has(host)) return;
    cssHosts.add(host);
    const style = document.createElement("style");
    style.dataset.supervisor = "css";
    style.textContent = CSS;
    host.appendChild(style);
  }

  // Panel del personaje (sin cerebro): lo usan la prueba en vivo y la demostración del portal.
  function panel(parent, options = {}) {
    injectCss(parent);
    const el = document.createElement("div");
    el.className = "sup-panel";
    el.innerHTML = `<div class="sup-avatar sup" data-mood="idle">${figure()}</div><div class="sup-bubble" role="status" aria-live="polite"><div class="sup-who"><span>EL SUPERVISOR</span><span class="sup-step"></span></div><p class="sup-text"></p><div class="sup-meta"></div></div>`;
    parent.append(el);
    const q = (s) => el.querySelector(s), avatar = q(".sup-avatar"), bubble = q(".sup-bubble"), text = q(".sup-text");
    let timer = 0, lastSound = 0, drag = null, hideTimer = 0, lastMessage = null;
    const KEY = "codego-supervisor-pos";
    const place = (left, top) => {
      const box = parent.getBoundingClientRect();
      el.style.left = Math.max(0, Math.min(box.width - el.offsetWidth, left)) + "px";
      el.style.top = Math.max(0, Math.min(box.height - el.offsetHeight, top)) + "px";
      el.style.bottom = "auto";
    };
    if (options.draggable) {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "null");
        if (saved) requestAnimationFrame(() => place(saved.left, saved.top));
      } catch {}
      avatar.style.cursor = "grab";
      avatar.addEventListener("pointerdown", (e) => {
        drag = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop, moved: false };
        avatar.setPointerCapture(e.pointerId);
      });
      avatar.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        place(drag.left + dx, drag.top + dy);
      });
      const end = () => {
        if (drag && !drag.moved) api.minimize();
        else if (drag) { try { localStorage.setItem(KEY, JSON.stringify({ left: el.offsetLeft, top: el.offsetTop })); } catch {} }
        drag = null;
      };
      avatar.addEventListener("pointerup", end);
      avatar.addEventListener("pointercancel", () => (drag = null));
    }
    const api = {
      el,
      say(message, mood = "idle", { kind = "", sound = true, hold = 0, then = null, persist = false } = {}) {
        clearTimeout(timer);
        lastMessage = { message, mood, kind };
        // En el simulador el personaje sólo reacciona unos segundos y se retira: la instrucción vigente vive en la barra de práctica.
        if (options.autoHide) {
          clearTimeout(hideTimer);
          el.classList.remove("is-gone", "is-min");
          if (!persist) hideTimer = setTimeout(() => el.classList.add("is-gone"), kind === "shout" ? 6800 : 3800);
        }
        avatar.dataset.mood = MOODS.includes(mood) ? mood : "idle";
        text.textContent = message;
        bubble.classList.toggle("is-shout", kind === "shout");
        bubble.classList.toggle("is-good", kind === "good");
        bubble.classList.toggle("is-sad", kind === "sad");
        el.classList.toggle("is-alert", kind === "shout");
        if (kind === "shout" && !options.silent) { bubble.style.animation = "none"; void bubble.offsetWidth; bubble.style.animation = ""; }
        if (sound && !options.silent && performance.now() - lastSound > 900) {
          lastSound = performance.now();
          options.sound?.(mood, kind);
        }
        if (hold && then) timer = setTimeout(() => then(api), hold);
      },
      mood(mood) { avatar.dataset.mood = MOODS.includes(mood) ? mood : "idle"; },
      step(text2) { q(".sup-step").textContent = text2 || ""; },
      meta(html) { q(".sup-meta").innerHTML = html || ""; },
      minimize(on) { el.classList.toggle("is-min", on ?? !el.classList.contains("is-min")); },
      hide() { clearTimeout(timer); clearTimeout(hideTimer); el.classList.add("is-gone"); },
      show() { el.classList.remove("is-gone"); },
      replay() { if (lastMessage) api.say(lastMessage.message, lastMessage.mood, { kind: lastMessage.kind, sound: false }); },
      destroy() { clearTimeout(timer); clearTimeout(hideTimer); el.remove(); },
    };
    return api;
  }

  // ── Prueba en vivo en el simulador ────────────────────────────────────────────────────────────────────────────────
  /* El Supervisor del simulador. Tres modos que el alumno cambia cuando quiere, sin recargar nunca:
       off    → apagado: ni mira ni habla (se puede probar con total libertad).
       watch  → vigila peligros y desperdicios, pero no exige pasos: sirve para probar de a poco.
       review → «Revisar con el Supervisor»: guion estricto por fases, en orden, que no se salta.
     La instrucción vigente vive en la barra de práctica (nunca tapa la planta); el personaje sólo reacciona unos segundos. */
  function live(spec, hostApi) {
    const S = root.Supervisor, stage = hostApi.stage, wrap = hostApi.container, barHost = hostApi.bar;
    wrap.querySelectorAll(".sup-panel").forEach((n) => n.remove());
    const audio = root.PlantAudio;
    const sound = (mood, kind) => {
      if (!audio) return;
      if (kind === "shout") (mood === "rage" ? audio.soundHorn : mood === "shock" ? audio.soundWhistle : audio.soundHorn)?.call(audio);
      else if (mood === "worry" || mood === "shock") audio.soundWhistle?.();
      else if (mood === "sad" || mood === "annoyed" || mood === "facepalm") audio.soundSadTrombone?.();
      else if (mood === "cheer") audio.soundTada?.();
      else if (mood === "happy") audio.soundSuccess?.();
      else if (mood === "impatient") audio.soundBoing?.();
    };
    const ui = panel(wrap, { sound, draggable: true, autoHide: true });
    ui.hide();
    let mode = ["off", "watch", "review"].includes(hostApi.mode) ? hostApi.mode : "watch";
    if (mode === "review") mode = "watch";
    let brain = null, focus = null, running = false, report = null, notice = "", holdUntil = 0, deferred = null, lastSnap = "", lastDraw = 0, uiErrors = 0;
    // Al terminar o abandonar una revisión se vuelve a lo que el alumno tenía elegido (apagado o vigilando).
    const preferred = () => (hostApi.preferredMode?.() === "off" ? "off" : "watch");
    const makeBrain = () => S.create(spec, hostApi, { mode: mode === "review" ? "review" : "watch" });
    const clearFocus = () => { focus?.classList.remove("supervisor-focus"); focus = null; };
    const setFocus = (id) => {
      clearFocus();
      const node = id && stage.querySelector(`[data-object="${id}"]`);
      if (node) {
        node.classList.add("supervisor-focus");
        focus = node;
        try { node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); } catch {}
      }
    };
    const later = (fn) => { if (performance.now() < holdUntil) deferred = fn; else fn(); };
    const clearHold = () => { holdUntil = 0; deferred = null; };

    // ── Barra de práctica (instrucción vigente, modos y acciones) ─────────────────────────────────────────────────
    const esc2 = esc;
    const MODES = [["off", "Sin supervisor"], ["watch", "Vigilar"]];
    function mountBar() {
      if (!barHost) return null;
      barHost.hidden = false;
      barHost.innerHTML = `<div class="pb-face sup" data-mood="idle" aria-hidden="true">${figure()}</div>
        <div class="pb-main"><div class="pb-where"></div><p class="pb-say" role="status" aria-live="polite"></p><div class="pb-extra"></div></div>
        <div class="pb-controls"><div class="pb-modes" role="radiogroup" aria-label="Modo del Supervisor">${MODES.map(([m, t]) => `<button type="button" role="radio" data-mode="${m}">${t}</button>`).join("")}</div>
        <button type="button" class="pb-review primary" data-act="review">Revisar con el Supervisor</button></div>`;
      barHost.onclick = (ev) => {
        const t = ev.target.closest("[data-mode],[data-act]");
        if (!t) { if (ev.target.closest(".pb-face")) ui.replay(), ui.show(); return; }
        if (t.dataset.mode) return api.setMode(t.dataset.mode, { persist: true });
        const act = t.dataset.act;
        if (act === "review") hostApi.requestReview?.();
        else if (act === "exit") api.stopReview("Saliste de la revisión. Puedes seguir probando con libertad.");
        else if (act === "hint") api.hint();
        else if (act === "fix") { api.setMode(preferred()); hostApi.edit?.(); }
        else if (act === "again") hostApi.requestReview?.();
        else if (act === "free") api.setMode(preferred());
        else if (act === "cert") hostApi.certificate?.(report);
        else if (act === "restart") hostApi.restart?.();
      };
      return barHost;
    }
    function renderBar(force = false) {
      if (!barHost) return;
      // La barra se repinta a lo sumo ~8 veces por segundo: el ciclo de la planta corre a 50 Hz.
      const now = performance.now();
      if (!force && now - lastDraw < 120) return;
      lastDraw = now;
      const v = brain?.view() || null, bad = v ? v.incidents.danger + v.incidents.waste + v.incidents.warn : 0;
      const snap = JSON.stringify([mode, running, v && [v.phase, v.index, v.fault, v.line.text, bad, v.approved], report, notice]);
      if (snap === lastSnap) return;
      lastSnap = snap;
      const q = (sel) => barHost.querySelector(sel);
      if (!q(".pb-say")) mountBar();
      barHost.dataset.mode = mode;
      barHost.dataset.state = report ? (report.approved ? "approved" : "failed") : mode === "review" ? "review" : mode;
      barHost.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === (mode === "review" ? "watch" : mode))));
      let where = "", say = "", extra = "", mood = "idle";
      if (mode === "off") {
        say = notice || "Supervisor apagado: prueba con libertad. Actívalo cuando quieras con «Vigilar».";
      } else if (report) {
        where = report.approved ? "REVISIÓN APROBADA" : "REVISIÓN NO SUPERADA";
        say = report.text;
        mood = report.approved ? (report.incidents ? "happy" : "cheer") : "sad";
        extra = report.approved
          ? `<span class="sup-chip ${report.incidents ? "bad" : ""}">Sustos y desperdicios: ${report.incidents}</span>${hostApi.certificate ? '<button type="button" data-act="cert">Constancia</button>' : ""}<button type="button" data-act="again">Repetir la revisión</button><button type="button" data-act="free">Seguir probando</button>`
          : `<button type="button" data-act="fix" class="primary">Corregir mi programa</button><button type="button" data-act="again">Repetir la revisión</button><button type="button" data-act="free">Seguir probando</button>`;
      } else if (mode === "review" && v) {
        where = `FASE ${v.phaseIndex + 1}/${v.phaseTotal} · ${v.phaseName.toUpperCase()} — PASO ${Math.min(v.index + 1, v.total)}/${v.total}`;
        say = v.step?.say || v.line.text;
        mood = v.line.mood === "idle" ? "point" : v.line.mood;
        extra = `<span class="sup-chip ${bad ? "bad" : ""}">Sustos y desperdicios: ${bad}</span><button type="button" data-act="hint">Pista</button><button type="button" data-act="restart" title="Reinicia la planta y empieza la revisión desde el primer paso">Reiniciar revisión</button><button type="button" data-act="exit">Salir de la revisión</button>`;
      } else {
        where = running ? "VIGILANDO" : "LISTO";
        say = notice || (running
          ? (bad ? "¡Ya vi un problema! Revisa el aviso y corrige con calma." : "Vigilo tu máquina. Prueba lo que quieras; sólo hablo si algo se quema, se derrama o es peligroso.")
          : "Pulsa SIMULAR para probar a tu ritmo, o pide «Revisar con el Supervisor» cuando tu máquina esté lista.");
        mood = bad ? "worry" : "idle";
        extra = `<span class="sup-chip ${bad ? "bad" : ""}">Sustos y desperdicios: ${bad}</span>${running ? '<button type="button" data-act="restart">Reiniciar planta</button>' : ""}`;
      }
      q(".pb-where").textContent = where;
      q(".pb-say").textContent = say;
      q(".pb-extra").innerHTML = extra;
      q(".pb-face").dataset.mood = MOODS.includes(mood) ? mood : "idle";
    }
    mountBar();

    // ── Eventos del cerebro ─────────────────────────────────────────────────────────────────────────────────────────
    const showInstruction = () => {
      if (!brain) return ui.hide();
      const v = brain.view();
      if (mode !== "review" || report) return;
      ui.say(v.step?.say || v.line.text, "point", { sound: false });
    };
    const release = () => {
      holdUntil = 0;
      const fn = deferred;
      deferred = null;
      if (fn) fn();
      else { setFocus(brain?.view().target); if (mode === "review") showInstruction(); else ui.hide(); }
    };
    const finishReview = (ok, text) => {
      const v = brain.view();
      report = { approved: ok, text, incidents: v.incidents.danger + v.incidents.waste + v.incidents.warn, steps: v.total, passed: ok ? v.total : Math.min(v.index, v.total), seconds: Math.round(v.time), log: v.log };
      clearFocus();
      try { hostApi.onReview?.(report); } catch {}
    };
    const onEvent = (e) => {
      try { hostApi.onEvent?.(e); } catch {}
      try { window.dispatchEvent(new CustomEvent("supervisor-ui", { detail: e })); } catch {}
      if (e.type === "shout") {
        setFocus(e.target);
        const v = document.createElement("div");
        v.className = "supervisor-vignette";
        (stage.closest?.(".plant-pane") || stage.parentElement)?.appendChild(v);
        setTimeout(() => v.remove(), 1000);
        holdUntil = performance.now() + 5200;
        deferred = null;
        ui.say(e.text, e.mood, { kind: "shout", hold: 5200, then: release });
      } else if (e.type === "fault") {
        brain = null; mode = "off"; notice = e.text; clearHold(); clearFocus(); lastSnap = "";
        running && ui.say(e.text, "worry", { sound: false });
        hostApi.onMode?.("off", { silent: true });
        hostApi.notify?.(e.text);
        renderBar(true);
      } else if (e.type === "step" || e.type === "intro") later(() => { setFocus(e.target); ui.say(e.text, e.mood, { sound: e.type === "step" && e.index > 0 }); });
      else if (e.type === "nag") later(() => ui.say(e.text, "impatient", { hold: 6000, then: showInstruction }));
      else if (e.type === "ok") { /* Success is in the journal; never cover the next active instruction with an old message. */ }
      else if (e.type === "fail") { finishReview(false, e.text); later(() => { setFocus(e.target); ui.say(e.text, "sad", { kind: "sad", persist: true }); }); }
      else if (e.type === "approved") { if (!report) finishReview(e.ok, e.text); later(() => { clearFocus(); ui.say(e.text, e.mood, { kind: e.ok ? "good" : "sad", persist: false }); }); }
    };

    const api = {
      get mode() { return mode; },
      get brain() { return brain; },
      ui,
      view: () => brain?.view() || null,
      report: () => report,
      setMode(next, { persist = false } = {}) {
        if (!["off", "watch", "review"].includes(next)) return;
        mode = next; report = null; notice = ""; clearHold(); clearFocus(); lastSnap = "";
        brain = mode === "off" ? null : makeBrain();
        if (mode === "off") ui.hide();
        if (persist && mode !== "review") hostApi.onMode?.(mode);
        if (mode === "watch" && !running) ui.hide();
        renderBar(true);
      },
      // Empieza la revisión estricta desde cero (la planta ya fue reiniciada por quien llama).
      beginReview() {
        mode = "review"; report = null; notice = ""; clearHold(); clearFocus(); lastSnap = "";
        brain = makeBrain();
        ui.show();
        ui.say(spec.intro || "Vamos a revisar tu máquina paso a paso.", "idle", { sound: false });
        renderBar(true);
      },
      stopReview(message) {
        if (mode !== "review") return;
        api.setMode(preferred());
        notice = message || "";
        lastSnap = "";
        renderBar(true);
        if (message) hostApi.notify?.(message);
      },
      hint() {
        const v = brain?.view();
        if (!v?.step) return;
        const text = v.hint || v.step.note || "Haz exactamente lo que pide el paso y observa la máquina sin tocar nada más.";
        ui.say(`Pista: ${text}`, "point", { sound: false });
      },
      // Planta reiniciada: el Supervisor olvida lo ocurrido (sustos, pasos, avisos) y vuelve a empezar.
      reset() {
        report = null; notice = ""; clearHold(); clearFocus(); lastSnap = "";
        brain?.reset();
        if (mode !== "review") ui.hide();
        renderBar(true);
      },
      tick(dt) {
        if (!running || !brain) return;
        // Ningún fallo del Supervisor (cerebro, globo o barra) puede detener la simulación ni obligar a recargar.
        try {
          for (const e of brain.tick(dt)) onEvent(e);
          renderBar();
          uiErrors = 0;
        } catch (err) {
          if (++uiErrors >= 5) onEvent({ type: "fault", text: "El Supervisor tuvo un problema y se apartó. La simulación sigue; puedes volver a activarlo con «Vigilar»." });
        }
      },
      run(on) {
        if (on === running) return;
        running = on;
        if (!brain) return renderBar(true);
        // Al salir de la simulación a media revisión, ésta se interrumpe sin dejar nada trabado.
        if (!on && mode === "review" && !report) { api.stopReview("La revisión se detuvo porque saliste de la simulación."); return; }
        brain.reset();
        clearHold();
        clearFocus();
        if (mode === "review" && on) showInstruction();
        else if (mode === "watch") ui.hide();
        lastSnap = "";
        renderBar(true);
      },
      destroy() { clearFocus(); ui.destroy(); if (barHost) { barHost.hidden = true; barHost.innerHTML = ""; barHost.onclick = null; } },
    };
    api.setMode(mode);
    return api;
  }

  root.SupervisorUI = { panel, live, figure, CSS, MOODS, injectCss };
  if (typeof module !== "undefined" && module.exports) module.exports = root.SupervisorUI;
})(typeof globalThis !== "undefined" ? globalThis : this);
