// Phone view: a page on the home network showing the Live card, Valorant shop, stats and last match, with music controls.
// Off by default. The desktop page pushes the rendered card; phones poll it. A random key in the link keeps
// other devices on the network out. The settings page shows the link as a QR code to scan.
// skipped: websockets (2s polling is enough for a score card).
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tiny_http::{Header, Response, Server};

const PORT: u16 = 3418;
static SRV: Mutex<Option<Arc<Server>>> = Mutex::new(None);
static HTML: Mutex<String> = Mutex::new(String::new());
static KEY: Mutex<String> = Mutex::new(String::new());
static SEEN: Mutex<Option<std::time::Instant>> = Mutex::new(None); // last phone poll, for "connected" in settings

const PAGE: &str = r##"<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000"><meta name="apple-mobile-web-app-capable" content="yes"><title>All Tracker Live</title><link rel="stylesheet" href="/style.css?k=KEY">
<style>body{display:block;min-width:0;padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));overflow:auto}body::before{display:none}
.board .big.hp{display:none}.board:not(.callouts){grid-template-columns:repeat(3,1fr)!important}.board{gap:8px}
.oled,.oled dialog{--card:#000;--card2:#0a0a0a}.off #v{opacity:.5}.rtl{flex-wrap:wrap;row-gap:6px}.oled .big,.oled .chip,.oled .panel,.oled .mp,.oled .ph-wake{box-shadow:none;outline:1px solid #222;outline-offset:-1px}.oled .mp-bg{opacity:.25}.ph-top{flex-wrap:wrap}.ph-top span{flex-wrap:wrap;justify-content:flex-end}.ph-wake{white-space:nowrap}
@media (orientation:portrait){.board:not(.callouts) .v{font-size:clamp(20px,7.4vw,30px)}.board:not(.callouts) .big{padding-left:12px;padding-right:12px}.big2 .board:not(.callouts){grid-template-columns:repeat(2,1fr)!important}.big2 .board:not(.callouts) .v{font-size:30px}}
@media (orientation:landscape) and (max-height:600px){body{display:grid;grid-template-columns:1fr 250px;gap:0 14px;align-items:start}.ph-top{grid-column:1/-1;margin-bottom:8px}
.ph-wait{min-height:60vh}.live-b .big{font-size:24px}.board .v{font-size:22px}.callouts .v{font-size:34px}}
.ph-wake{margin-left:8px;padding:4px 10px;border:0;border-radius:99px;background:var(--card);color:var(--txt);font:600 12px var(--sans)}.ph-wake.on{background:var(--green);color:#000}
.ph-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}.ph-top b{font-size:17px;letter-spacing:-.01em}.ph-top span{margin-left:auto;font-size:12px;color:var(--mut);display:flex;align-items:center;gap:6px}
.ph-top i{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green)}.off .ph-top i{background:var(--loss,#ff453a);box-shadow:none}
.ph-wait{display:grid;place-items:center;align-content:center;text-align:center;gap:8px;min-height:50vh;color:var(--mut)}.ph-wait b{color:var(--txt);font-size:18px}.ph-wait svg{opacity:.5;animation:ph 2s ease-in-out infinite}
@keyframes ph{50%{opacity:.15}}.vlob{grid-template-columns:1fr!important}.vlob .tbl{font-size:12.5px}.vlob .tbl th,.vlob .tbl td{padding-left:4px;padding-right:4px}.vlob .tbl th{font-size:10px}.vlob td.main{max-width:24vw;white-space:normal}.vlob td[data-c]{white-space:nowrap}.vlob .rk{display:block;margin-left:auto}
.rkn{display:block;font-size:10px;color:var(--mut);line-height:1.2}.rkn.why{color:var(--loss,#ff453a);white-space:normal}.ph-live .ph-wait{min-height:32vh}
.vlob .tbl-wrap{overflow-x:auto}.vlob td.main{overflow:hidden;text-overflow:ellipsis}.ph-me{margin-top:18px}.ph-me .big{min-height:0!important}.ph-me .v{font-size:16px!important}.ph-me .board{grid-template-columns:repeat(3,1fr)!important}.ph-me .v{display:flex;align-items:center;gap:4px}.ph-me .v .rk{width:22px;height:22px}.ph-me .big{padding:10px!important}
.h-score .ph-main:not(.on) .live-card,.h-score .ph-main.cs .live-card,.h-score .ph-live .live-h,.h-score .ph-live .live-b>:not(.row-flex),.h-tabs .ph-tabs,.h-pic #ea,.h-today .eh-d,.h-map .eo .tbl-wrap,.h-players .ph-live .live-b .row-flex,html:not(.edge) .ed,.h-timer .callouts,.h-cstats .ph-main>.board:not(.callouts),.h-players .vlob,.h-players .smurf-sum,.h-today .ph-today,.h-map .ph-map,.h-me .ph-live .ph-me,.h-music .mp,.h-music [data-t=music],.h-rkn .rkn,
.h-cPeak [data-c=Peak],.h-cKD [data-c="K/D"]{display:none!important}
dialog{width:min(92vw,420px);border:0;border-radius:18px;padding:18px;background:var(--card);color:var(--txt)}dialog::backdrop{background:#000a}dialog h3{margin:0 0 10px;font-size:17px}dialog h4{margin:14px 0 4px;font-size:12px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
dialog label{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #ffffff12;font-size:15px}dialog input{width:20px;height:20px;accent-color:var(--green)}dialog .done{width:100%;margin-top:16px;padding:12px;border:0;border-radius:12px;background:var(--txt);color:#000;font:600 15px var(--sans)}
.mp{position:relative;overflow:hidden;margin-top:16px;padding:14px;border-radius:18px;background:var(--card)}.mp-bg{position:absolute;inset:-30px;background:center/cover;filter:blur(30px) saturate(1.6);opacity:.45;transition:background-image .4s}
.mp>*:not(.mp-bg){position:relative}.mp-h{display:flex;gap:12px;align-items:center}.mp-h img{width:64px;height:64px;border-radius:10px;object-fit:cover;background:#0006;flex:none}
.mp-h div{min-width:0}.mp-h b,.mp-h span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mp-h b{font-size:16px}.mp-h span{font-size:13px;color:var(--mut)}.mp-h em{font-style:normal;font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
.mp-bar{height:4px;margin-top:14px;border-radius:2px;background:#fff3}.mp-bar i{display:block;height:100%;border-radius:2px;background:var(--txt);width:0}.mp-tm{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);margin-top:4px;font-variant-numeric:tabular-nums}
.mp-b{display:flex;justify-content:center;align-items:center;gap:22px;margin-top:6px}.mp-b button{display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:none;color:var(--txt)}.mp-b button:active{opacity:.5;transform:scale(.92)}
.mp-b #mpg{width:60px;height:60px;background:var(--txt);color:#000}.mp-b svg{width:24px;height:24px;fill:currentColor}.mp.none .mp-bar,.mp.none .mp-tm,.mp.none .mp-bg{visibility:hidden}.mp.none img{opacity:.3}
@media (orientation:landscape) and (max-height:600px){.mp{margin-top:0;position:sticky;top:8px}.mp{padding:12px}.mp-h img{width:52px;height:52px}.mp-b{gap:6px}.mp-b #mpg{width:52px;height:52px}}.ph-tabs{display:flex;gap:4px;padding:3px;margin-bottom:14px;border-radius:12px;background:var(--card)}.ph-tabs button{flex:1;padding:8px;border:0;border-radius:9px;background:none;color:var(--mut);font:600 13px var(--sans)}.ph-tabs button.on{background:var(--card2);color:var(--txt)}
body:not(.t-live) .ph-live,body:not(.t-last) .ph-last,body:not(.t-shop) .ph-shop,body:not(.t-stats) .ph-stats,body:not(.t-music) .mp,.t-music #v{display:none}
.ph-shop .shop{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}.ph-shop .skin b{white-space:normal}.ph-shop .sec:first-child,.ph-g:first-child>.ph-me .sec{margin-top:0}.t-music .mp{margin-top:0}
@media (orientation:landscape) and (max-height:600px){.ph-tabs{grid-column:1/-1;margin-bottom:10px}.ph-tabs [data-t=music]{display:none}body .mp{display:block!important}.t-music #v,.t-music .ph-live{display:block!important}.mp{margin-top:0}}
/* Corsair Xeneon Edge (&edge=1): its own dashboard. data-e = widget size (s, m, l, xl, v = upright), set by the script, which also scales it to fill the widget. */
#ea{display:none}
.edge{--card:#15151a;--card2:#26262e;--c:#0a84ff;--cr:10 132 255;--mut:#ffffffa8;--dim:#ffffff75;--rail:54px;--side:310px}.edge [data-g=valorant]{--c:#ff4655;--cr:255 70 85}.edge [data-g=cs2]{--c:#f2a33a;--cr:242 163 58}.edge [data-g=deadlock]{--c:#b48cff;--cr:180 140 255}
.edge body{position:fixed;inset:0;display:grid;gap:10px;padding:10px;overflow:hidden;align-items:stretch;background:radial-gradient(90% 150% at 0 0,rgb(var(--cr)/.2),#0000 60%),#08080b;grid-template:minmax(0,1fr) auto/var(--rail) minmax(0,1fr)}
.edge #v{display:contents}.edge .t-live .ph-live{display:contents}.edge .t-music #v,.edge .ph-live .ph-wait,.edge .ph-top b,.edge #wake,.edge #st{display:none!important}.edge #v>.ph-wait{grid-area:1/2/-1/-1}
.edge :is(.panel,.big,.mp,.eh,.ph-tabs,.skin){border:1px solid #ffffff12;border-radius:16px;box-shadow:none}.edge :is(.panel,.big,.mp,.ph-tabs){background:#15151ae6}.edge .oled{background:#000}
.edge .ph-tabs{grid-area:1/1/-1/2;flex-direction:column;margin:0 0 72px;padding:4px}.edge .ph-tabs button{display:grid!important;place-content:center;justify-items:center;gap:3px;padding:0;font-size:10.5px;border-radius:12px;color:var(--mut)}.edge .ph-tabs svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.edge .ph-tabs .on{background:rgb(var(--cr)/.34);color:#fff}
.edge .ph-top{grid-area:2/1;align-self:end;margin:0;justify-content:center}.edge .ph-top span{margin:0;flex-direction:column;gap:8px}.edge #cfg{margin:0;padding:0;width:40px;height:34px;font-size:17px}
.edge .off #st{display:block!important;position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:3;padding:6px 14px;border-radius:99px;background:#ff453a;color:#fff;font-weight:600}.edge .off :is(#ea,.eh>*,.ph-main,.ph-side){opacity:.45}
/* score card over the map picture */
.edge .t-live .eh{display:flex}.edge .t-live[data-g=cs2] #ea{object-position:76% 0}.edge .t-live #ea{display:block;position:absolute;z-index:-1;inset:0;width:100%;height:100%;object-fit:cover;border-radius:16px}.edge .eh,.edge #ea{grid-area:1/2/-1/3}
.eh{position:relative;z-index:1;flex-direction:column;overflow:hidden;padding:16px 20px 18px;background:linear-gradient(#08080bb3,#08080b40 30%,#08080be6 78%)}
.eh-t{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#ffffffc9;white-space:nowrap}.eh-t b{padding:3px 9px;border-radius:99px;background:var(--c);color:#0b0b0e;font-size:11px;letter-spacing:.07em}.eh-t span{overflow:hidden;text-overflow:ellipsis}.idle .eh-t b{background:#ffffff26;color:#fff}
.eh-m{margin-top:auto;font:700 26px/1.1 var(--round);text-transform:capitalize;text-shadow:0 2px 12px #000a}.eh-m img{display:block;width:92px;height:92px;margin-bottom:8px;filter:drop-shadow(0 4px 14px #000c)}
.eh-s{display:flex;align-items:center;gap:18px;font:800 112px/1 var(--round);letter-spacing:-.05em;font-variant-numeric:tabular-nums;text-shadow:0 4px 24px #000a}.eh-s b{font-weight:800}.eh-s i{width:16px;height:7px;border-radius:4px;background:#ffffff59}.eh-s .them{color:#ffffff8c}.eh-s.one{font-size:58px;letter-spacing:-.03em;padding:8px 0}.eh-s .w{color:var(--win)}.eh-s .l{color:var(--loss)}
.eh-p{display:grid;gap:5px;margin:8px 0 10px}.eh-p span{height:5px;border-radius:3px;background:#ffffff2b;overflow:hidden}.eh-p i{display:block;height:100%;border-radius:3px;background:var(--win)}.eh-p span+span i{background:var(--loss)}
.eh-n{font-size:14.5px;font-weight:600}.eh-x{margin-top:3px;font-size:12.5px;line-height:1.4;color:var(--mut);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.eh-d{display:flex;gap:14px;margin-top:10px;padding-top:10px;border-top:1px solid #ffffff1f;font-size:13px;color:var(--mut)}
/* middle: both teams (Valorant), round numbers (CS2), else your stats */
.edge :is(.ph-main,.ph-live>.ph-me){grid-area:1/3/-1/4;min-width:0;min-height:0;margin:0;display:flex;flex-direction:column;gap:10px}.edge .ph-main:not(.on),.edge .ph-main.on~.ph-me,.edge .ph-main.cs .live-card,.edge .ph-main>.sec,.edge .live-h,.edge .live-b>:not(.row-flex),.edge .smurf-sum,.edge .vx .hint:not(.vx-party),.edge .vlob .pk{display:none}
.edge .live-card{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;padding:0;background:none}.edge .vx{margin:0}.edge .vx-str{grid-template-columns:1fr 1fr;gap:10px}.edge .vx-str>div{padding:7px 12px;font-size:14px;background:color-mix(in srgb,currentColor 13%,transparent)}.edge .vx-str .dim{color:#fff;font-weight:600}
.edge .vlob{flex:1;min-height:0;margin:0;gap:10px;grid-template-columns:repeat(var(--g),minmax(0,1fr))!important}.edge .vlob .panel{overflow:hidden;min-height:0}.edge .vlob .tbl{height:100%;font-size:15px}.edge .vlob .tbl th{height:26px;padding:0 10px}.edge .vlob .tbl td{padding:0 10px;white-space:nowrap}
.edge .vlob .tbl td.main{position:relative;width:100%;max-width:0;padding-left:58px;white-space:nowrap;font-size:16px;line-height:1.3}.edge .esub{display:block;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;font-weight:500}.edge .esub .sp{display:none}.edge .esub .tag{margin:0;padding:1px 6px;font-size:11px}.edge .vx:has(.vx-str)~.vlob th:first-child{font-size:0}.edge .vlob .tbl .r.mono{font:600 15px var(--round)}.edge .vlob .pav{position:absolute;left:10px;top:50%;width:38px;height:38px;margin:-19px 0 0;border-radius:10px}.edge .vlob .rk{display:inline-block;width:26px;height:26px;margin:0;vertical-align:middle}.edge .rkn{display:inline-block;margin-left:6px;font-size:13px;color:var(--mut);vertical-align:middle}.edge .rkn.why{display:none}.edge .vlob .me td{background:rgb(var(--cr)/.16)}
.edge .ph-main .board{flex:1;margin:0!important;gap:10px}.edge .ph-main .callouts{flex:1.15}.edge .ph-main .big{min-height:0;justify-content:center;gap:4px;padding:8px 18px!important}.edge .ph-main .big .k{color:var(--c)}.edge .ph-main .big .v{font-size:42px!important;line-height:1.05}.edge .ph-main .callouts .v{font-size:40px!important}.edge .ph-main .callouts .v.mono{font:800 62px/1 var(--round)!important;font-variant-numeric:tabular-nums!important}.edge .ph-main .callouts .bomb{background:#c4291fcc}
.edge .ph-main>.panel{padding:10px 14px}.edge .rtl{flex-wrap:nowrap;gap:5px;padding:0}.edge .rd{flex:1 1 0;min-width:0;max-width:48px;height:50px;padding:5px 0 3px}.edge .rtl-gap{flex:0 0 8px}.edge .pl .live-b{display:block;height:100%;margin:0}.edge .pl .live-b .row-flex{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:dense;grid-auto-rows:1fr;align-items:stretch;gap:8px;margin:0;height:100%}.edge .ph-main.on:not(.pl) .live-b{display:none}.edge .pl .live-b .tag{grid-column:2;display:flex;align-items:center;min-height:0;margin:0;padding:4px 14px;font-size:15px;line-height:1.25;border-radius:12px;border-left:4px solid var(--loss);background:#15151ae6;color:#fff;overflow:hidden;white-space:normal}.edge .pl .live-b .al{grid-column:1;border-color:var(--win)}
.edge .ph-live>.ph-me .sec{margin:0}.edge .ph-live>.ph-me .board{flex:1;margin:0;grid-auto-rows:1fr;gap:10px}.edge .ph-me .big{justify-content:center;gap:2px;padding:8px 16px!important}.edge .ph-me .big .k{color:var(--c)}.edge .ph-live>.ph-me .v{font-size:27px!important}.edge .ph-me .v .rk{width:30px;height:30px}
/* right: today, this map, last matches, music */
.edge .ph-side{grid-area:1/4/2/5;flex-direction:column;gap:10px;min-height:0;overflow:hidden;display:none}.edge .ph-side>*{flex:1;min-height:0;margin:0!important}.edge .ph-side .panel{display:flex;flex-direction:column;justify-content:center;height:100%;padding:12px 16px}.edge .ph-side .panel>.row-flex{margin-bottom:8px!important}.edge .lstat{margin-bottom:6px}.edge .ph-side .form i{height:16px}.edge .ph-side .form i.L{height:10px}.edge .ph-side .tbl td{padding:4px 6px}.edge .ph-side tr:nth-child(5){display:none}.edge .ph-side .note{display:none}
.edge .mp{grid-area:1/2/-1/-1;position:relative;top:0;margin:0!important;padding:12px 16px;display:none!important;flex-direction:column;justify-content:center}.edge .t-music .mp{display:flex!important}.edge .t-music .mp-h img{width:150px;height:150px;border-radius:14px}.edge .t-music .mp-h b{font-size:28px}.edge .t-music .mp-h span{font-size:17px}.edge .t-music .mp-h{gap:22px}
/* other tabs fill the space */
.edge :is(.ph-shop,.ph-stats,.ph-last){grid-area:1/2/-1/-1;min-width:0;min-height:0;overflow:auto}.edge .ph-shop .shop{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.edge .sk-pic{height:170px}.edge .sk-pic>img:last-child:not(.sk-tier){max-height:120px}.edge .t-stats .ph-me .v{font-size:24px!important}.edge .ph-me .v small{font-size:16px}.edge :is(.ph-stats,.ph-last) .big .k{color:var(--c)}.edge .t-stats .ph-me .board{grid-auto-rows:1fr}.edge .t-stats .ph-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px;align-content:start}.edge .ph-stats .ph-me{margin:0}.edge .ph-stats .sec{margin-top:0}
.edge .t-last .ph-last{display:flex;flex-direction:column;gap:10px}.edge .ph-last .live-card{flex:none;padding:16px 20px;border-radius:16px;background:linear-gradient(90deg,rgb(var(--cr)/.34),#0000),#15151a}.edge .ph-last .live-h{display:flex;color:#fff}.edge .ph-last .live-b{display:flex;gap:26px}.edge .ph-last .live-b>.big{display:block!important;font-size:40px;border:0;background:none;padding:0;text-transform:capitalize}.edge .ph-last>*{margin:0!important}.edge .ph-last .board .big{min-height:120px;justify-content:center;padding:10px 18px}.edge .ph-last .board .v{font-size:36px}
.edge[data-e=xl] body{grid-template-columns:var(--rail) 390px minmax(0,1fr) var(--side)}.edge[data-e=xl] .t-live .ph-side{display:flex}.edge[data-e=xl] .mp{display:flex!important;grid-area:1/4/-1/5}.edge[data-e=xl] .t-live .mp{grid-area:2/4}.edge[data-e=xl] .t-live .mp-h img{width:46px;height:46px}.edge[data-e=xl] .t-live .mp-b{margin-top:-2px}.edge[data-e=xl] .t-live .mp-bar{margin-top:9px}.edge[data-e=xl] .t-live #mpg{width:42px;height:42px}.edge[data-e=xl] .t-live .mp-b button:not(#mpg){width:42px;height:42px}
.edge[data-e=xl] body:not(.t-live) .mp-h{flex-direction:column;align-items:flex-start}.edge[data-e=xl] body:not(.t-live) .mp-h img{width:180px;height:180px}.edge[data-e=xl] body:not(.t-live) .mp-h div{max-width:100%}.edge[data-e=xl] :is(.ph-shop,.ph-stats,.ph-last){grid-area:1/2/-1/4}.edge[data-e=xl] [data-t=music],.edge[data-e=xl] .eh-d,.edge .h-music .mp{display:none!important}
.edge[data-e=l] body{grid-template-columns:var(--rail) 330px minmax(0,1fr)}.edge:is([data-e=xl],[data-e=l]) .solo :is(.eh,#ea){grid-area:1/2/-1/4}.edge[data-e=l] .vlob [data-c=Peak] .rkn{display:none}.edge[data-e=l] .vlob .tbl :is(td:not(.main),th){padding:0 7px}
.edge[data-e=m] body{grid-template:176px minmax(0,1fr) auto/var(--rail) minmax(0,1fr)}.edge[data-e=m] .ph-top{grid-area:3/1}.edge[data-e=m] :is(.eh,#ea){grid-area:1/2/2/3}.edge[data-e=m] .solo :is(.eh,#ea){grid-area:1/2/-1/3}.edge[data-e=m] :is(.ph-main,.ph-live>.ph-me){grid-area:2/2/-1/3}.edge[data-e=m] .vlob [data-c=Peak],.edge[data-e=m] :is(.esub,.vlob .rkn,.vx-str,.ph-main>.panel){display:none}.edge[data-e=m] .vlob .tbl :is(td:not(.main),th){padding:0 6px}.edge[data-e=m] .vlob .tbl td.main{padding-left:46px;font-size:14px}.edge[data-e=m] .vlob .pav{left:6px;width:32px;height:32px;margin-top:-16px}.edge[data-e=m] .vlob tr[data-smurf] .main{color:var(--orange)}.edge[data-e=m] .vx:has(.vx-str)~.vlob th:first-child{font-size:11px}
.edge:is([data-e=m],[data-e=s]) .eh{display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:space-between;column-gap:16px;background:linear-gradient(90deg,#08080be0,#08080b66)}.edge:is([data-e=m],[data-e=s]) body:not(.t-live) .eh{display:none}.edge:is([data-e=m],[data-e=s]) .eh-t{grid-column:1/-1}.edge:is([data-e=m],[data-e=s]) .eh-m{margin:0;align-self:end}.edge:is([data-e=m],[data-e=s]) .eh-s{grid-row:2/span 2;grid-column:2;font-size:84px;align-self:center}.edge:is([data-e=m],[data-e=s]) .eh-s.one{font-size:44px}.edge:is([data-e=m],[data-e=s]) :is(.eh-p,.eh-x){display:none}.edge:is([data-e=m],[data-e=s]) .eh-d{grid-column:1/-1;margin-top:6px;padding-top:6px}.edge:is([data-e=m],[data-e=s]) .eh-m img{width:56px;height:56px;margin:0 0 2px}
.edge[data-e=m] .ph-main .big .v{font-size:27px!important}.edge[data-e=m] .ph-main .callouts .v{font-size:25px!important}.edge[data-e=m] .ph-main .callouts .v.mono{font-size:40px!important}.edge[data-e=m] .ph-main .big,.edge[data-e=m] .ph-me .big{padding:4px 12px!important}.edge[data-e=m] .pl .live-b .tag{font-size:13px;padding:2px 10px}.edge[data-e=m] .rd small{display:none}.edge[data-e=m] .rd{height:38px}.edge[data-e=m] .ph-live>.ph-me .v{font-size:20px!important}.edge:is([data-e=m],[data-e=s],[data-e=v]) .ph-shop .shop{grid-template-columns:1fr 1fr}.edge:is([data-e=m],[data-e=s],[data-e=v]) .sk-pic{height:120px}.edge:is([data-e=m],[data-e=s],[data-e=v]) .sk-pic>img:last-child:not(.sk-tier){max-height:84px}
.edge[data-e=s] body{grid-template-rows:minmax(0,1fr)}.edge[data-e=s] :is(.ph-top,.ph-main,.ph-live>.ph-me,.ph-tabs span){display:none!important}.edge[data-e=s] .ph-tabs{gap:0;margin:0}.edge[data-e=s] .t-music .mp-h img{width:76px;height:76px}.edge[data-e=s] .t-music .mp-h b{font-size:20px}
.edge[data-e=v] body{grid-template:auto 304px auto auto/minmax(0,1fr) auto;align-content:start;overflow:auto}.edge[data-e=v] .ph-tabs{grid-area:1/1;flex-direction:row;height:52px;margin:0}.edge[data-e=v] .ph-top{grid-area:1/2}.edge[data-e=v] :is(.eh,#ea){grid-area:2/1/3/3}.edge[data-e=v] :is(.ph-main,.ph-live>.ph-me){grid-area:3/1/4/3}.edge[data-e=v] .ph-side{grid-area:4/1/5/3}.edge[data-e=v] .t-live .ph-side{display:flex}.edge[data-e=v] :is(.ph-shop,.ph-stats,.ph-last,.mp){grid-area:2/1/5/3}
.edge[data-e=v] :is(.ph-main,.ph-side,.ph-live>.ph-me,.live-card,.vlob,.vlob .panel,.ph-side>*,.ph-main .board){flex:none;height:auto;min-height:max-content}.edge[data-e=v] :is(.vlob,.vx-str){grid-template-columns:minmax(0,1fr)!important}.edge[data-e=v] .vlob .tbl td{height:52px}.edge[data-e=v] .eh-s:not(.one){font-size:92px}.edge[data-e=v] .ph-main .big{padding:14px 16px!important}.edge[data-e=v] .ph-main .big .v{font-size:28px!important}.edge[data-e=v] .rd small{display:none}.edge[data-e=v] .pl .live-b .row-flex{height:auto;grid-auto-rows:minmax(44px,auto)}
/* Customize: parts switched off leave no gaps. solo = nothing beside the score, noside = nothing in the right column (set by fill()). */
.edge .h-tabs{--rail:0px;padding-left:0}.edge .h-tabs .ph-top{grid-area:1/2;place-self:start end;margin:8px;z-index:3;opacity:.45}.edge .h-tabs .ph-top i{display:none}.edge[data-e=s] .h-tabs .ph-top{display:flex!important}.edge[data-e=v] .h-tabs{padding:0 10px 10px}.edge[data-e=v] .h-tabs .ph-top{grid-area:2/1/3/3}.edge:is([data-e=xl],[data-e=l]) .h-tabs.solo .ph-top{grid-area:1/2/-1/4}.edge[data-e=m] .t-live.solo .eh{display:flex}.edge[data-e=m] .solo .eh-m{margin-top:auto;align-self:auto}.edge[data-e=m] .solo .eh-s{align-self:auto}
.edge:not([data-e=v]) .solo .ph-main{visibility:hidden}
.edge .h-pic .eh{background:linear-gradient(160deg,rgb(var(--cr)/.3),#0000 70%),#15151a!important}
.edge[data-e=xl] .h-music .ph-side,.edge[data-e=xl] .t-live.noside .mp{grid-area:1/4/-1/5}.edge[data-e=xl] .h-music:is(.noside,:not(.t-live)){--side:0px;padding-right:0}
.edge:not([data-e=s]) .h-score :is(.eh,#ea){display:none!important}.edge:is([data-e=xl],[data-e=l]) .h-score :is(.ph-main,.ph-live>.ph-me){grid-area:1/2/-1/4}.edge[data-e=m] .h-score :is(.ph-main,.ph-live>.ph-me){grid-area:1/2/-1/3}.edge[data-e=v] .h-score{grid-template-rows:auto}
.edge dialog{width:min(92vw,760px);max-height:92%}.edge dialog form{columns:2;column-gap:28px}.edge dialog label{break-inside:avoid;padding:4px 0;font-size:14px}.edge dialog p{display:none!important}.edge dialog .done{margin-top:10px;padding:9px}</style></head>
<body><div class="ph-top"><b>All Tracker</b><span><i></i><em id="st" style="font-style:normal">Connecting…</em><button class="ph-wake" id="cfg" aria-label="Customize">⚙</button><button class="ph-wake" id="wake">☀ Stay awake</button></span></div><div class="ph-tabs"><button data-t="live">Live</button><button data-t="shop">Shop</button><button data-t="stats">Stats</button><button data-t="music">Music</button><button data-t="last">Last</button></div><img id="ea" alt=""><div id="v"></div>
<dialog id="cd"><form method="dialog"><h3>Customize</h3>
<label>Only live data<input type="checkbox" data-o="lite"></label>
<h4>Look</h4><label>Pure black (OLED)<input type="checkbox" data-o="oled"></label><label>Bigger text<input type="checkbox" data-o="big"></label><label>Biggest text<input type="checkbox" data-o="big2x"></label>
<h4>Show</h4><label>Match score<input type="checkbox" data-h="score"></label><label>Round timer and enemy buy (CS2)<input type="checkbox" data-h="timer"></label><label>Your stats (CS2)<input type="checkbox" data-h="cstats"></label>
<label>Players and ranks<input type="checkbox" data-h="players"></label><label>Today<input type="checkbox" data-h="today"></label><label>Map record, last matches<input type="checkbox" data-h="map"></label><label>Your profile<input type="checkbox" data-h="me"></label><label>Music player<input type="checkbox" data-h="music"></label><label>Menu (Shop, Stats, Music, Last)<input type="checkbox" data-h="tabs"></label><label class="ed">Map picture<input type="checkbox" data-h="pic"></label>
<h4>Player table</h4><label>Peak rank<input type="checkbox" data-h="cPeak"></label><label>K/D<input type="checkbox" data-h="cKD"></label><label>Rank names and smurf reasons<input type="checkbox" data-h="rkn"></label>
<p style="color:var(--mut);font-size:12px;margin:14px 0 0">Screen still turns off? On iPhone: Settings, Display &amp; Brightness, Auto-Lock, Never while you play.</p><button class="done">Done</button></form></dialog>
<div class="mp none" id="mp"><div class="mp-bg"></div><div class="mp-h"><img id="mpa" alt=""><div><em id="mpx">Music</em><b id="mpt">Nothing playing</b><span id="mpr">Play something on the PC</span></div></div>
<div class="mp-bar"><i id="mpb"></i></div><div class="mp-tm"><span id="mpp">0:00</span><span id="mpd">0:00</span></div>
<div class="mp-b"><button data-a="prev" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button><button data-a="toggle" id="mpg" aria-label="Play or pause"><svg viewBox="0 0 24 24"><path id="mpi" d="M7 4v16l13-8z"/></svg></button><button data-a="next" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button></div></div><script>
// Keep the screen on. Wake Lock needs https, and this page is plain http on the home network, so a tiny looping video
// plays instead. It has a silent sound track and plays unmuted: iPhones let the screen sleep during muted video.
// It only starts from a tap, and it pauses music playing on the phone itself.
const wb = document.getElementById('wake'), vid = Object.assign(document.createElement('video'), { muted: false, loop: true, playsInline: true, src: 'data:video/mp4;base64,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IGNocm9tYV9tZT0xIHRyZWxsaXM9MiA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTYwIHJjPWNyZiBtYnRyZWU9MSBjcmY9NTEuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAAtliIIC3kxQABCnwAEYIAcBGCAHARggBwEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGaHAV9QAEYIAcBGCAHARggBwEYIAcBGCAHARggBwEYIAcBGCAH' });
vid.setAttribute('playsinline', ''); vid.onpause = () => wb.classList.contains('on') && document.visibilityState === 'visible' && vid.play().catch(() => {}); // iOS pauses it on its own sometimes
vid.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'; document.body.append(vid);
let lock = null;
const wakeOn = () => (navigator.wakeLock ? navigator.wakeLock.request('screen').then(l => (lock = l)) : Promise.reject()).catch(() => vid.play()).then(() => { wb.classList.add('on'); wb.textContent = '☀ Awake'; localStorage.wake = 1; }).catch(() => { wb.textContent = '☀ Tap again'; });
const wakeOff = () => { lock?.release(); lock = null; vid.pause(); wb.classList.remove('on'); wb.textContent = '☀ Stay awake'; localStorage.wake = ''; };
wb.onclick = () => wb.classList.contains('on') ? wakeOff() : wakeOn();
// Was on last time: turn back on with the first tap, and again when the page comes back to the front.
if (localStorage.wake) document.addEventListener('click', () => wb.classList.contains('on') || wakeOn(), { once: true });
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wb.classList.contains('on') && wakeOn());
// Customize (remembered on this phone): look, and which parts show. localStorage.hide = hidden part names.
const html = document.documentElement, SIZES = [1, 1.15, 1.3], cd = document.getElementById('cd'), hidden = () => (localStorage.hide || '').split(' ').filter(Boolean);
const LITE = ['tabs', 'pic', 'today', 'map', 'me', 'music']; // "Only live data" switches these off; same list as PL_LITE in app.js
// Xeneon Edge (&edge=1, link from the PC app): pick the layout by the widget's real pixels and shape, then scale it to fill the widget.
if (location.search.includes('edge=1')) {
  const fit = () => { const w = innerWidth, h = innerHeight, r = w / h, e = r < 1 ? 'v' : h * devicePixelRatio < 500 ? 's' : r > 3 ? 'xl' : r > 1.8 ? 'l' : 'm';
    html.dataset.e = e; html.style.zoom = { v: w / 464, s: Math.min(h / 230, w / 540), m: Math.min(h / 464, w / 540), l: Math.min(h / 464, w / 1080), xl: Math.min(h / 464, w / 1500) }[e]; };
  html.classList.add('edge'); addEventListener('resize', () => { fit(); fill(); }); fit();
  const IC = { live: 'M3 12h4l3-8 4 16 3-8h4', shop: 'M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0', stats: 'M5 20V11M12 20V4M19 20v-6', music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', last: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' };
  document.querySelectorAll('.ph-tabs button').forEach(b => { b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + IC[b.dataset.t] + '"/></svg><span style="pointer-events:none">' + b.textContent + '</span>'; });
}
const look = () => { html.classList.toggle('oled', !!localStorage.oled); document.body.style.zoom = SIZES[+localStorage.size || 0]; html.classList.toggle('big2', +localStorage.size > 0);
  document.body.className = document.body.className.replace(/\bh-\S+/g, '').trim(); hidden().forEach(h => document.body.classList.add('h-' + h));
  cd.querySelectorAll('[data-h]').forEach(i => (i.checked = !hidden().includes(i.dataset.h)));
  cd.querySelector('[data-o=oled]').checked = !!localStorage.oled; cd.querySelector('[data-o=big]').checked = +localStorage.size === 1; cd.querySelector('[data-o=big2x]').checked = +localStorage.size === 2; cd.querySelector('[data-o=lite]').checked = LITE.every(h => hidden().includes(h)); };
cd.onchange = e => { const i = e.target;
  if (i.dataset.h) localStorage.hide = (i.checked ? hidden().filter(h => h !== i.dataset.h) : [...hidden(), i.dataset.h]).join(' ');
  else if (i.dataset.o === 'lite') { localStorage.hide = [...hidden().filter(h => !LITE.includes(h)), ...(i.checked ? LITE : [])].join(' '); tab('live'); }
  else if (i.dataset.o === 'oled') localStorage.oled = i.checked ? 1 : '';
  else localStorage.size = i.checked ? (i.dataset.o === 'big' ? 1 : 2) : 0;
  look(); if (i.dataset.h === 'music' && i.checked === false && localStorage.tab === 'music') tab('live'); last = null; fill(); };
document.getElementById('cfg').onclick = () => cd.showModal();
// Look set in the PC app: applied when it changes there, so the phone needs no taps.
const pcLook = l => { if (!l || l === localStorage.pcLook) return; localStorage.pcLook = l; const L = JSON.parse(l);
  localStorage.oled = L.oled ? 1 : ''; localStorage.size = L.size || 0; localStorage.hide = (L.hide || []).join(' '); look(); tab(L.tab || 'live'); last = null; };
// Round/bomb countdowns carry the PC's end time; X-Now gives the PC clock so a phone clock that is off doesn't matter.
let skew = 0; setInterval(() => document.querySelectorAll('[data-end]').forEach(e => { const t = Math.max(0, Math.ceil((e.dataset.end - Date.now() - skew) / 1000)); e.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }), 250);
// Tabs: Live / Music / Last match, remembered on this phone.
const tabs = document.querySelector('.ph-tabs'), tab = t => { document.body.classList.remove('t-live', 't-shop', 't-stats', 't-music', 't-last'); document.body.classList.add('t-' + t); tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); localStorage.tab = t; };
tabs.onclick = e => { if (e.target.dataset.t) { tab(e.target.dataset.t); fill(); } }; tab(localStorage.tab || 'live'); look();
const k = new URLSearchParams(location.search).get('k'), v = document.getElementById('v'), st = document.getElementById('st');
const wait = '<div class="ph-wait"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg><b>Waiting for a match</b><div>Start CS2, Valorant or Deadlock. This page updates by itself.</div></div>';
let last = null, okAt = 0, ver = '';
// Xeneon Edge: the picture stays outside #v, so a new score doesn't make it flash.
const ea = document.getElementById('ea'); ea.onerror = () => { ea.src = NOART; };
const seen = q => [...document.querySelectorAll(q)].some(e => e.getClientRects().length);
const fill = () => { if (!html.classList.contains('edge')) return; const b = document.body, e = v.querySelector('.eh'), a = b.classList.contains('h-pic') ? '' : e?.dataset.art || '';
  v.querySelectorAll('.eh,.eo').forEach(x => (x.hidden = false)); b.dataset.g = e?.dataset.g || ''; if (ea.dataset.a !== a) { ea.dataset.a = a; ea.src = a || NOART; }
  b.classList.toggle('solo', !seen('.ph-main .vlob,.ph-main .board,.ph-main .tag,.ph-live>.ph-me')); b.classList.toggle('noside', !seen('.ph-side .panel')); };
const tick = () => fetch('/live?k=' + encodeURIComponent(k) + (location.search.includes('pv=1') ? '&pv=1' : '')).then(r => { if (!r.ok) throw 0; skew = +r.headers.get('X-Now') - Date.now() || 0;
  const x = r.headers.get('X-Ver'); if (ver && x !== ver) location.reload(); ver = x; return r.text(); }) // app updated: a page that stays open needs the new layout
  .then(h => { okAt = Date.now(); document.body.classList.remove('off'); st.textContent = 'Connected'; if (localStorage.tab === 'live' && hidden().includes('tabs')) h = h.split('<!--more-->')[0]; // no menu: don't build the other tabs and their pictures
    if (h !== last) { v.innerHTML = last = h; pcLook(v.querySelector('#pl')?.dataset[html.classList.contains('edge') ? 'e' : 'l']); fill(); const lv = v.querySelector('.ph-live'); if (lv && !lv.querySelector('.live-card')) lv.insertAdjacentHTML('afterbegin', wait); else if (!lv && !h) v.innerHTML = wait; } })
  .catch(() => { document.body.classList.add('off'); const s = (Date.now() - okAt) / 1000; st.textContent = 'PC not reachable' + (okAt ? ' · data from ' + (s < 60 ? Math.round(s) + 's' : Math.round(s / 60) + 'm') + ' ago' : ''); });
// Music player: polls the PC, runs the progress bar locally between polls.
const $m = id => document.getElementById(id), mp = $m('mp'), fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
let m = null, mAt = 0, art = '';
const draw = () => { if (!m) return; const p = Math.min(m.dur, m.pos + (m.playing ? (Date.now() - mAt) / 1000 : 0));
  $m('mpb').style.width = (m.dur ? p / m.dur * 100 : 0) + '%'; $m('mpp').textContent = m.dur ? fmt(p) : ''; $m('mpd').textContent = m.dur ? fmt(m.dur) : '';
  $m('mpi').setAttribute('d', m.playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); };
const music = () => document.body.classList.contains('h-music') ? 0 : fetch('/media?k=' + encodeURIComponent(k)).then(r => r.json()).then(d => {
  m = d && d.title ? d : null; mAt = Date.now(); mp.classList.toggle('none', !m);
  $m('mpt').textContent = m ? m.title : 'Nothing playing'; $m('mpr').textContent = m ? [m.artist, m.album].filter(Boolean).join(' · ') : 'Play something on the PC'; $m('mpx').textContent = m?.app || 'Music';
  const a = m ? '/art?k=' + encodeURIComponent(k) + '&t=' + encodeURIComponent(m.title + m.artist) : '';
  if (a !== art) { art = a; $m('mpa').src = a || NOART; mp.firstChild.style.backgroundImage = a ? 'url("' + a + '")' : ''; }
  if (!m) $m('mpi').setAttribute('d', 'M7 4v16l13-8z'); draw(); }).catch(() => {});
mp.onclick = e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'toggle' && m) { m.pos += m.playing ? (Date.now() - mAt) / 1000 : 0; mAt = Date.now(); m.playing = !m.playing; draw(); }
  fetch('/act?a=' + b.dataset.a + '&k=' + encodeURIComponent(k), { method: 'POST' }).then(r => r.text()).then(t => { if (t !== 'ok') $m('mpr').textContent = t; setTimeout(music, 500); }); };
const NOART = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; $m('mpa').onerror = function () { this.src = NOART; }; // no cover: empty tile, not a broken image
tick(); music(); setInterval(tick, 2000); setInterval(music, 2000); setInterval(draw, 500);
</script></body></html>"##;

// Wrong or missing key: say what to do instead of a bare "forbidden".
const OLD: &str = r#"<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>All Tracker</title><body style="font:16px system-ui;background:#000;color:#fff;padding:40px 24px;text-align:center"><h2>Old link</h2><p style="color:#999">This link is from an older All Tracker version. On the PC open All Tracker, Tools, Phone view and scan the QR code again. If you added this page to your home screen, remove it and add the new one. The new link keeps working after restarts.</p>"#;

/// The link as an SVG QR code (dark modules on white, with the quiet zone scanners need).
pub fn qr_svg(text: &str) -> String {
    let Ok(q) = qrcodegen::QrCode::encode_text(text, qrcodegen::QrCodeEcc::Medium) else { return String::new() };
    let n = q.size();
    let d: String = (0..n).flat_map(|y| (0..n).map(move |x| (x, y))).filter(|&(x, y)| q.get_module(x, y)).map(|(x, y)| format!("M{} {}h1v1h-1z", x + 4, y + 4)).collect();
    format!(r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {0} {0}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="{d}" fill="#000"/></svg>"##, n + 8)
}

/// This PC's address on the home network (route lookup only, nothing is sent).
fn lan_ip() -> Option<String> {
    let s = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("192.168.0.1:80").ok()?;
    Some(s.local_addr().ok()?.ip().to_string())
}

/// Random once, then kept in %LOCALAPPDATA%\AllTracker\phone-key so a saved link or home-screen icon keeps working.
fn key() -> String {
    let mut k = KEY.lock().unwrap();
    if k.is_empty() {
        let f = std::env::var_os("LOCALAPPDATA").map(|d| std::path::Path::new(&d).join(r"AllTracker\phone-key"));
        *k = f.as_ref().and_then(|f| std::fs::read_to_string(f).ok()).filter(|s| s.len() == 16 && s.bytes().all(|b| b.is_ascii_hexdigit())).unwrap_or_else(|| {
            use std::hash::{BuildHasher, RandomState};
            let n = format!("{:016x}", RandomState::new().hash_one(3));
            if let Some(f) = &f { let _ = std::fs::create_dir_all(f.parent().unwrap()); let _ = std::fs::write(f, &n); }
            n
        });
    }
    k.clone()
}

/// Body: {"on": bool, "html": "..."}. Starts or stops the phone server and returns the link to open.
pub fn set(body: &str) -> Result<Value, &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let mut srv = SRV.lock().unwrap();
    if v["on"] != true {
        if let Some(s) = srv.take() { s.unblock(); }
        HTML.lock().unwrap().clear();
        return Ok(json!({ "on": false }));
    }
    if let Some(h) = v["html"].as_str() { *HTML.lock().unwrap() = h.into(); }
    if srv.is_none() {
        let s = Arc::new(Server::http(("0.0.0.0", PORT)).map_err(|_| "Port 3418 is in use")?);
        let (s2, k) = (s.clone(), key());
        std::thread::spawn(move || serve(&s2, &k));
        *srv = Some(s);
    }
    let url = format!("http://{}:{PORT}/?k={}", lan_ip().unwrap_or("<this PC's IP>".into()), key());
    let seen = SEEN.lock().unwrap().map(|t| t.elapsed().as_secs());
    // QR only when the settings page shows it: the page posts every 2s.
    Ok(json!({ "on": true, "qr": if v["qr"] == true { qr_svg(&url) } else { String::new() }, "url": url, "seen": seen }))
}

fn serve(s: &Server, k: &str) {
    for req in s.incoming_requests() {
        let url = req.url().to_string();
        let (path, q) = url.split_once('?').unwrap_or((&url, ""));
        let ok = q.split('&').any(|p| p == format!("k={k}"));
        let (body, ty, code) = match (ok, path) {
            (true, "/") => (PAGE.replace("KEY", k), "text/html", 200),
            (true, "/live") => { if !q.contains("pv=1") { *SEEN.lock().unwrap() = Some(std::time::Instant::now()); } // pv=1: the PC app's preview or a Xeneon Edge, not a phone
                (HTML.lock().unwrap().clone(), "text/html", 200) }
            (true, "/media") => (crate::media::now().to_string(), "application/json", 200),
            (true, "/art") => {
                let r = match crate::media::art() {
                    Some((b, ty)) => Response::from_data(b).with_header(Header::from_bytes("Content-Type", ty).unwrap()),
                    None => Response::from_data(vec![]).with_status_code(404),
                };
                let _ = req.respond(r);
                continue;
            }
            // Phone remote: music controls only. POST so a link preview can't fire it.
            (true, "/act") if *req.method() == tiny_http::Method::Post => {
                let r = match q.split('&').find_map(|p| p.strip_prefix("a=")) {
                    Some(a @ ("prev" | "toggle" | "next")) => crate::media::act(a),
                    _ => Err("unknown action"),
                };
                (r.map_or_else(String::from, |_| "ok".into()), "text/plain", 200)
            }
            (true, "/style.css") => (crate::file("/style.css").unwrap_or("").into(), "text/css", 200),
            (false, "/") => (OLD.into(), "text/html", 403),
            _ => ("forbidden".into(), "text/plain", 403),
        };
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis());
        let _ = req.respond(Response::from_string(body).with_status_code(code).with_header(Header::from_bytes("Content-Type", format!("{ty}; charset=utf-8")).unwrap()).with_header(Header::from_bytes("X-Now", now.to_string()).unwrap()).with_header(Header::from_bytes("X-Ver", env!("CARGO_PKG_VERSION")).unwrap()));
    }
}

#[test]
fn page_has_key_slot() {
    assert!(PAGE.contains("style.css?k=KEY"));
    // Every tab needs its button and its show/hide rule.
    for t in ["live", "shop", "stats", "music", "last"] { assert!(PAGE.contains(&format!("data-t=\"{t}\"")) && PAGE.contains(&format!("body:not(.t-{t})"))); }
    let svg = qr_svg("http://192.168.1.2:3418/?k=0123456789abcdef");
    assert!(svg.starts_with("<svg") && svg.contains("h1v1h-1z"));
}
