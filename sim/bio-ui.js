/* ================= BIO UI COMPONENTS (UI/UX specialist) =================
   Interaction patterns ported from shadcn/ui (MIT, Copyright (c) 2023 shadcn; see assets/LICENSE.md): Dialog / AlertDialog (aria-modal, focus trap, focus restore,
   Esc closes), Tabs (roving tabindex, arrow keys), Toast stack (Sonner style, newest on top, max 3, manual close). Plain JS/CSS under the --bio-* tokens; no React/Tailwind.
   Icons: Lucide via sim/bio-icons.js. Nothing here owns game state; no timers. Styling: sim/tablet-os.css ("one interface system" block). */
const BIOUI={opener:null,toasts:[]};
const BIOUI_FOCUS='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const bioFocusable=root=>[...root.querySelectorAll(BIOUI_FOCUS)].filter(e=>!e.hidden&&e.offsetParent!==null);
/* ---- Dialog: semantics, focus trap, focus restore on every legacy card() / closeCard() ---- */
function bioDialogSetup(){
 const c=$('#card');if(!c||c.hidden)return;const box=c.querySelector('.cbox');if(!box)return;
 box.setAttribute('role',box.querySelector('.cft button.ko')?'alertdialog':'dialog');box.setAttribute('aria-modal','true');
 const h=box.querySelector('h3');if(h){if(!h.id)h.id='bio-dlg-t';box.setAttribute('aria-labelledby',h.id)}
 if(!c.bioTrap){c.bioTrap=true;c.addEventListener('keydown',e=>{if(e.key!=='Tab'||c.hidden)return;const f=bioFocusable(c);if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);
  if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i===f.length-1||i<0)){e.preventDefault();f[0].focus()}},true)}
 if(!c.contains(document.activeElement)){if(!BIOUI.opener&&document.activeElement&&document.activeElement!==document.body)BIOUI.opener=document.activeElement;
  const f=bioFocusable(c),pri=c.querySelector('.cft .pri,.cft .big,.cft button:last-child');(pri&&pri.offsetParent!==null?pri:f[0])?.focus({preventScroll:true})}}
{const c0=card;card=function(o){const r=c0.apply(this,arguments);try{bioDialogSetup()}catch(e){console.error('bio dialog',e)}return r}}
{const x0=closeCard;closeCard=function(){const r=x0.apply(this,arguments);try{const o=BIOUI.opener;BIOUI.opener=null;if(o&&o.isConnected&&$('#card').hidden)o.focus({preventScroll:true})}catch(e){}return r}}
/* ---- Dialog with an explicit confirmation state (AlertDialog result): icon, message, one button; used after a decision is recorded ---- */
function bioConfirm(o){card({title:o.title||'Erfasst',sub:o.sub||'',body:`<div class="bio-conf" role="status">${bioIcon('circle-check','bio-conf-i')}<div><b>${esc(o.message||'')}</b>${o.detail?`<p>${esc(o.detail)}</p>`:''}</div></div>`,btns:[{l:o.button||'Weiter',c:'pri',fn:o.fn}]})}
/* ---- Toast stack: newest first, max 3, kinds ok/info/warn/alarm (shape + colour), manual close ---- */
function bioToast(msg,o){o=o||{};
 let h=$('#bio-toasts');if(!h){h=document.createElement('div');h.id='bio-toasts';h.setAttribute('aria-live','polite');document.body.appendChild(h)}
 const kind=o.kind||'info',ic={ok:'circle-check',info:'info',warn:'triangle-alert',alarm:'diamond'}[kind]||'info',el=document.createElement('div');
 el.className='bio-toast '+kind;el.setAttribute('role',kind==='alarm'?'alert':'status');
 el.innerHTML=`<i class="pr"></i>${bioIcon(ic,'bio-toast-i')}<div>${o.title?`<b>${esc(o.title)}</b>`:''}<span>${esc(msg)}</span></div><button type="button" aria-label="Schliessen">${bioIcon('x')}</button>`;
 el.querySelector('button').onclick=()=>{el.remove();BIOUI.toasts=BIOUI.toasts.filter(x=>x!==el)};
 h.prepend(el);BIOUI.toasts.unshift(el);while(BIOUI.toasts.length>3){const x=BIOUI.toasts.pop();x.remove()}return el}
/* ---- Tabs: roving tabindex + arrow/Home/End keys on the tablet dock ---- */
function bioTabs(list){if(!list||list.bioTabs)return;list.bioTabs=true;list.setAttribute('role','tablist');
 list.addEventListener('keydown',e=>{const k=e.key;if(!['ArrowLeft','ArrowRight','Home','End'].includes(k))return;const t=[...list.querySelectorAll('button[data-tt]')].filter(b=>b.offsetParent!==null);if(!t.length)return;
  let i=t.indexOf(document.activeElement);if(i<0)i=t.findIndex(b=>b.classList.contains('on'));i=k==='Home'?0:k==='End'?t.length-1:(i+(k==='ArrowRight'?1:-1)+t.length)%t.length;e.preventDefault();t[i].focus();t[i].click()})}
try{bioTabs($('#ttabs'))}catch(e){}
