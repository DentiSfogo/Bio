/* ================= VESTIZIONE VISIBILE =================
   Armadietto con la figura dell'operatore da vestire, DPI che si vedono in prima persona
   (bordo degli occhiali, visiera, maschera, tesa del casco), SiFo a pittogrammi. Meno testo, più oggetti. */
const GLY={};function glyURL(k){if(GLY[k])return GLY[k];const c=document.createElement('canvas');c.width=c.height=120;sifoGlyph(c.getContext('2d'),k,60,60,56);return GLY[k]=c.toDataURL()}
/* figura dell'operatore: ogni DPI indossato è uno strato */
function figSVG(P){const suit=P.mono?'#f4f6f8':P.tuta?'#2f5d8a':'#c9b9a6',skin='#d9b59a',st='#16191c';
 const gl=P.gchim?'#1c6b2a':P.guanti2?'#7a3fb0':P.guanti?'#3c6fb0':skin,shoe=P.scarpe?'#1c2024':'#8a6a4a';
 return `<svg viewBox="0 0 220 440" class="fig" role="img" aria-label="${t('Operatore')}"><g stroke="${st}" stroke-width="2.5" stroke-linejoin="round">
 <path d="M84 120h52l26 22-8 96-16-4-2-70v84l8 150h-30l-6-128-6 128H76l8-150v-84l-2 70-16 4-8-96z" fill="${suit}"/>
 ${P.mono?`<path d="M110 120v150M84 204h52" fill="none" stroke="#9aa6b0" stroke-width="2"/>`:''}
 <path d="M66 238l16-4 2 22-14 6z" fill="${gl}"/><path d="M154 238l-16-4-2 22 14 6z" fill="${gl}"/>${P.gchim?`<path d="M62 214l22-6v14l-20 6zM158 214l-22-6v14l20 6z" fill="#1c6b2a"/>`:''}
 <path d="M74 398h34v22H62z" fill="${shoe}"/><path d="M112 398h34l12 22h-46z" fill="${shoe}"/>
 <rect x="100" y="100" width="20" height="24" fill="${skin}"/><ellipse cx="110" cy="76" rx="27" ry="32" fill="${skin}"/>
 ${P.papr?`<path d="M74 60q36-52 72 0v58q-36 22-72 0z" fill="#e8eef2" opacity=".92"/><rect x="86" y="62" width="48" height="34" rx="8" fill="#cfe6ff" opacity=".8"/><path d="M146 96q26 10 22 60" fill="none" stroke="#56636e" stroke-width="6"/><rect x="156" y="150" width="26" height="36" rx="4" fill="#56636e"/>`:''}
 ${P.occhiali&&!P.papr?`<rect x="86" y="66" width="48" height="16" rx="6" fill="#cfe6ff" opacity=".85"/>`:''}
 ${P.resp?`<path d="M92 86q18-10 36 0v14q-18 12-36 0z" fill="#f2f2f2"/><path d="M92 90H80M128 90h12" fill="none"/>`:''}
 ${P.visiera?`<path d="M78 56q32-10 64 0l-4 62q-28 12-56 0z" fill="#cfe6ff" opacity=".5"/>`:''}
 ${P.casco&&!P.papr?`<path d="M80 62q30-48 60 0z" fill="#fff"/><path d="M74 62h72v7H74z" fill="#fff"/>`:''}
 ${P.grembiule?`<path d="M90 132h40l8 30v130H82V162z" fill="#2f6b3a" opacity=".92"/><path d="M96 132q14-16 28 0" fill="none"/>`:''}
 ${P.gasdet?`<rect x="118" y="150" width="15" height="24" rx="3" fill="#f2c200"/><rect x="121" y="154" width="9" height="8" fill="#16191c"/>`:''}
 </g></svg>`}
/* armadietto: figura al centro, DPI appesi ai lati come oggetti da prendere */
function ppeGuideSets(){if(typeof guided!=='function'||!guided()||MODE==='exam')return [];const s=ST[SIM.stepI],g=s?guideState(s):null,prior=g?g.L.slice(0,g.cur<0?g.L.length:g.cur+1):[];return [...new Set([...(gmWayPpe||[]),...prior.map(q=>q.ppeSet).filter(Boolean)])].filter(k=>PPERQ[k])}
/* Product illustrations are supplemental; the original safety pictograms stay unchanged. */
function ppeProductArt(k){const a=typeof ASSET!=='undefined'&&ASSET['bio_ppe_'+k];return typeof a==='string'&&a.startsWith('data:image/webp;base64,')?a:glyURL(k)}
cardPPE=function(){const SETS=['base','mani','det','polveri','corrosivi'],required=ppeGuideSets(),missing=()=>ppeMissingKeys(required),ready=()=>required.every(ppeHas);
 const draw=()=>{const need=missing();return (required.length?`<section class="locker-task ${ready()?'ready':''}" role="status"><small>${acL('COMPITO ATTUALE','AKTUELLER AUFTRAG')}</small><strong>${ready()?acL('DPI completi · puoi proseguire','PSA vollständig · du kannst weiter'):acL('Indossa i DPI mancanti','Fehlende PSA anziehen')}</strong><p>${ready()?acL('Premi Continua: il prossimo obiettivo verrà mostrato.','Weiter drücken: der nächste Auftrag wird angezeigt.'):required.flatMap(ppeMiss).map(esc).join(' · ')}</p></section>`:'')+`<p class="ppe-art-note">${acL('Immagini illustrative dei DPI simulati; non attestano conformità.','Illustrative PSA-Abbildungen der Simulation; kein Konformitätsnachweis.')}</p><div class="lock"><div class="lkf">${figSVG(FLD.ppe)}<div class="lkset">${SETS.map(s=>`<span class="sfc ${ppeHas(s)?'on':''}" title="${esc(t(PPESET[s]))}">${esc(t(PPESET[s]))}</span>`).join('')}</div></div><div class="lkh">${PPE.map(p=>`<button type="button" class="hook ${FLD.ppe[p.k]?'on':''} ${need.includes(p.k)?'needed':''}" data-p="${p.k}" data-ppe-needed="${need.includes(p.k)}" aria-pressed="${!!FLD.ppe[p.k]}" title="${esc(t(p.n))} · ${p.s}"><img class="ppe-product" src="${ppeProductArt(p.k)}" alt=""><img class="ppe-symbol" src="${glyURL(p.k)}" alt=""><span>${esc(t(p.n))}</span><small>${FLD.ppe[p.k]?'✓ '+acL('Indossato','Angezogen'):need.includes(p.k)?acL('Necessario','Benötigt'):acL('Non indossato','Nicht angezogen')}</small></button>`).join('')}</div></div>`};
 const refresh=()=>{$('#card .cbd').innerHTML=draw();bind();avatarGear();gearView();if(typeof gmSave==='function')gmSave()};
 const bind=()=>{$$('#card [data-p]').forEach(b=>b.onclick=()=>{const k=b.dataset.p;FLD.ppe[k]=!FLD.ppe[k];if(k==='resp'&&FLD.ppe.resp)FLD.ppe.papr=false;if(k==='papr'&&FLD.ppe.papr)FLD.ppe.resp=false;if(typeof sfx==='function')sfx('click');refresh()});const done=$('#card [data-cb="1"]');if(done){done.disabled=required.length>0&&!ready();done.textContent=required.length?acL('Continua','Weiter'):t('Fatto');done.title=done.disabled?acL('Indossa tutti i DPI richiesti','Alle benötigten PSA anziehen'):''}};
 card({title:t('Armadietto DPI'),sub:t('Tocca un DPI per indossarlo o toglierlo'),wide:1,body:draw(),after:bind,btns:[{l:'Indossa i DPI di base',fn:()=>{PPERQ.base.forEach(k=>FLD.ppe[k]=true);refresh()},keep:1},{l:'Fatto',c:'big',fn:()=>{if(required.length&&!ready())return acL('Mancano DPI obbligatori','Benötigte PSA fehlen');if(typeof gmSave==='function')gmSave();if(required.length){gmWayPpe=null;gmCurQ=null;requestAnimationFrame(()=>{gmGuideWay();const s=ST[SIM.stepI],g=s?guideState(s):null,q=g&&g.cur>=0?g.L[g.cur]:null;if(q)toast(acL('Prossimo passo: ','Nächster Schritt: ')+L2(q.it,q.de))})}}}]});$('#card .cbox').classList.add('ppe-locker')};
/* SiFo: pittogrammi come sul cartello, con spunta o croce su ciò che indossi */
cardSifo=function(id,need,after){const S=SIFO[id]||SIFO.giro,sets=need||S.sets.concat(S.smp||[]),it=sifoItems(sets),missing=sets.filter(st=>!ppeHas(st));
 const worn=k=>{const alt=PPERQ.polveri.find(r=>Array.isArray(r)&&r.includes(k))||PPERQ.mani.find(r=>Array.isArray(r)&&r.includes(k));return alt?alt.some(q=>FLD.ppe[q]):!!FLD.ppe[k]};
 card({title:'SiFo · '+t(S.n),sub:t('Prescrizione di sicurezza della postazione'),wide:1,body:`<div class="sfrow">${it.map(k=>`<div class="sfp ${worn(k)?'on':'off'}"><img src="${glyURL(k)}" alt=""><b>${worn(k)?'✓':'✕'}</b><span>${esc(PPEN(k))}</span></div>`).join('')}</div>
  <div class="sfhz">${S.haz.map(l=>`<div><i>!</i>${esc(t(l))}</div>`).join('')}</div><details class="sfr"><summary>${t('Regole della postazione')}</summary><ul>${S.rules.map(l=>`<li>${esc(t(l))}</li>`).join('')}</ul></details>`,
  btns:missing.length?[{l:'Chiudi'},{l:'Portami allo spogliatoio',c:'big',fn:()=>{wayTo('ppe');gmWayPpe=missing.slice();if(MODE!=='exam')gmGoWay()}}]:[{l:after?'Inizia l’attività':'Chiudi',c:'big',fn:()=>{if(after)setTimeout(after,40)}}]})};
/* ciò che indossi si vede anche in prima persona */
function gearView(){let g=$('#gearv');if(!g){g=document.createElement('div');g.id='gearv';g.innerHTML='<i class="gh"></i><i class="gg"></i><i class="gv"></i><i class="gm"></i><i class="gd"></i>';$('#stage').insertBefore(g,$('#hsl'))}
 const P=FLD.ppe,on=VIEW==='fp'&&GM.started&&!GM.over&&!PL.sg;g.hidden=!on;g.className=[P.casco&&!P.papr?'h':'',P.occhiali&&!P.visiera&&!P.papr?'g':'',P.visiera||P.papr?'v':'',P.resp?'m':'',P.gasdet?'d':''].join(' ');
 const d=g.lastChild;if(P.gasdet){const o2=FLD.loc==='prod'&&PL.fl===2&&E.HY1.h2On&&Math.hypot(PL.x-E.HY1.x,PL.z)<2.2?20.9:20.9;d.textContent='O₂ '+o2.toFixed(1).replace('.',',')+' %  ·  H₂ 0 % LEL'}}
{const st0=safetyTick;safetyTick=function(dt){st0(dt);gearView()}}
