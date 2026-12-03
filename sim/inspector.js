/* ================= ISPETTORE =================
   Gira per il reparto senza preavviso, guarda lo stato reale delle cose e fa domande.
   Le osservazioni sono classificate come nelle ispezioni GMP: critica, maggiore, altra. */
const ISP={st:'off',visits:[],stops:[],i:0,wait:0,find:[],asked:[],q:null,n:0,done:0};
const ISPQ=[
 {ph:['A','B'],q:_('Perché un lotto in quarantena non si può usare, anche se è lo stesso materiale?'),a:[_('Perché QA non ha ancora finito i controlli e non lo ha rilasciato'),_('Perché costa di più'),_('Perché è riservato a un altro reparto')]},
 {ph:['A','B','J'],q:_('Ha sbagliato a scrivere un valore nel batch record. Cosa fa?'),a:[_('Una riga sul valore sbagliato che resta leggibile, valore giusto accanto, data, firma e motivo'),_('Lo copro con il correttore e riscrivo'),_('Strappo la pagina e la riscrivo')]},
 {ph:['A','B','C','D','E'],q:_('Quando si compila una riga del batch record?'),a:[_('Subito, mentre si esegue l’operazione'),_('A fine turno, tutte insieme'),_('Prima di iniziare, così è pronto')]},
 {ph:['IDR'],q:_('Perché si inertizza il reattore prima di introdurre idrogeno?'),a:[_('Per togliere l’ossigeno: idrogeno e aria formano una miscela esplosiva'),_('Per raffreddare il reattore'),_('Per risparmiare idrogeno')]},
 {ph:['IDR'],q:_('Perché il catalizzatore Pd/C si tiene sempre bagnato?'),a:[_('Perché secco può prendere fuoco da solo a contatto con l’aria'),_('Perché bagnato pesa di più'),_('Perché così si scioglie meglio')]},
 {ph:['IDR','F'],q:_('Perché il filtro si preriscalda prima del trasferimento?'),a:[_('Perché in un filtro freddo il prodotto cristallizza e si perde resa'),_('Per sterilizzarlo'),_('Per far evaporare l’acqua')]},
 {ph:['C'],q:_('Durante il dosaggio dell’anidride la temperatura sale e il raffreddamento non basta. Cosa fa per prima cosa?'),a:[_('Fermo il dosaggio e lascio l’agitatore in funzione'),_('Aumento la portata per finire prima'),_('Fermo l’agitatore')]},
 {ph:['C','IDR'],q:_('Il risultato dell’IPC non è conforme. Cosa fa?'),a:[_('Proseguo la fase come prevede il batch record e ripeto il campione: il risultato resta registrato'),_('Scrivo un valore conforme'),_('Butto il campione e non lo registro')]},
 {ph:['D','H'],q:_('Perché la centrifuga lavora sotto azoto con l’ossigeno misurato?'),a:[_('Per evitare un’atmosfera esplosiva mentre il cesto gira'),_('Per asciugare prima il prodotto'),_('Per ridurre il rumore')]},
 {ph:['G'],q:_('A cosa serve il seme in cristallizzazione?'),a:[_('A far crescere cristalli grandi e filtrabili invece di tanti cristalli fini'),_('Ad aumentare il peso del lotto'),_('A colorare la soluzione')]},
 {ph:['I','J'],q:_('Perché si controlla il setaccio prima e dopo l’uso?'),a:[_('Per essere sicuri che nessun frammento della rete sia finito nel prodotto'),_('Per pulirlo meglio'),_('Per misurare la resa')]},
 {ph:['A','B','IDR','C','D','E','F','G','H','I','J'],q:_('Trova una deviazione. Qual è la prima cosa da fare?'),a:[_('Mettere in sicurezza, avvisare subito e documentare quello che è successo'),_('Aspettare la fine del lotto'),_('Sistemare senza dirlo a nessuno')]},
 {ph:['B','E','IDR'],q:_('Perché si collega la pinza di terra prima di caricare una polvere?'),a:[_('Per scaricare l’elettricità statica che potrebbe innescare polvere o vapori'),_('Per pesare meglio'),_('Per tenere fermo il contenitore')]}];
/* controlli sullo stato reale: restituiscono osservazioni {c:'cri|maj|oth', txt, ref} */
function ispChecks(place){const O=[],add=(c,txt,ref)=>O.push({c,txt,ref}),s=ST[SIM.stepI];
 if(FLD.pos&&inProd(FLD.pos)&&!ppeHas('base'))add('maj',_('Operatore in reparto senza i dispositivi di protezione previsti'),'VUV Art. 11 · SiFo des Standorts');
 for(const id of LCEQ){const used=tot(E[id].m)>1||(id==='F0'&&(E.F0.m.cat||0)>.1);if(used&&FLD.tag[id]==='P')add('maj',tf(_('{0} contiene prodotto ma il cartellino dice PULITO: stato dell’apparecchio non identificato'),id),'ICH Q7 5.26')}
 messOpen().filter(m=>!place||m.fl===place.fl).forEach(m=>add(m.type==='estint'?'maj':'oth',t(MESS[m.type].n)+': '+t(MESS[m.type].why),m.type==='estint'?_('sicurezza'):'EU GMP 3 / 5'));
 if(anomOn('lotMis'))add('maj',_('Materiale in quarantena fuori dall’area segregata, non segnalato'),'ICH Q7 7.20');
 for(const k in FLD.wc)if(!FLD.wc[k].lab&&CHD[k]==null)add('maj',_('Contenitore pesato senza etichetta di identificazione'),'ICH Q7 8.11');
 for(const k in CALPT)if(anomOn('cal:'+k))add('maj',tf(_('{0}: bollino di taratura scaduto e strumento non messo fuori servizio'),t(CALPT[k][0])),'ICH Q7 5.34');
 fakeTicks().forEach(f=>add('maj',tf(_('Riga {0}: controllo spuntato nel batch record senza evidenza che sia stato eseguito'),f.id),'ICH Q7 6.14'));
 if(s&&reqOK(s)&&s.req&&!s.op1&&F.start[s.id]!=null&&SIM.t-F.start[s.id]>90&&!s.hold&&!s.ipc)add('oth',tf(_('Riga {0}: operazione eseguita ma non ancora registrata nel batch record'),s.id),'ICH Q7 6.14');
 if(typeof pUnack==='function'&&AP.some(a=>a.st==='UNACK'&&SIM.t-a.tOn>15))add('oth',_('Allarmi di processo attivi non confermati da più di 15 minuti'),_('gestione allarmi'));
 if(DV.some(d=>d.st==='aperta'&&SIM.t-d.t>120))add('maj',_('Deviazione avvenuta da più di due ore e non ancora documentata'),'ICH Q7 2.16');
 FLD.smp.filter(x=>x.st==='cart'&&SIM.t-x.t>60).forEach(x=>add('oth',tf(_('Campione della riga {0} prelevato da oltre un’ora e non consegnato al laboratorio'),x.step),'ICH Q7 8.3'));
 if(Object.values(F.rec).some(r=>r.ent&&!r.ent.ok))add('maj',_('Valore scritto a mano nel batch record diverso da quello registrato dal DCS'),_('integrità dei dati'));
 for(const k of['CS1','CS2'])if(feeds.some(f=>f.to===(k==='CS1'?'HY1':'R2')&&f.c&&!f.c.water)&&!FLD.gnd[k])add('maj',tf(_('Carico di polvere in corso a {0} senza messa a terra'),k),_('sicurezza'));
 return O}
function ispPlan(n,start=0,end=ST.length){ISP.visits=typeof shiftPlan==='function'?shiftPlan(n,start,end):Array.from({length:n},(_,i)=>({at:start+Math.floor((end-start)*(i===0?.3:.7)),kind:'ch',wait:0}));ISP.n=0;ISP.find=[];ISP.asked=[];ISP.st='off';ISP.done=0;ISP.q=null;ISP.kind='ch';ISP.warned=false;ISP.moving=false}
function ispBegin(kind){const s=ST[SIM.stepI],cur=s&&PLACES[s.eq]?s.eq:'sala';ISP.kind=kind;ISP.stops=[cur,'sala'].filter((x,i,a)=>a.indexOf(x)===i);ISP.i=0;ISP.st='go';ISP.wait=0;ISP.at=null;ISP.q=null;ISP.asked=[];ISP.moving=false;ISP.warned=false;if(typeof onIsp==='function')onIsp('arrive')}
function ispTick(rdt){if(!FLD.on)return;
 /* macchina a stati totale: nessuno stato può tenere l'ispettore in reparto per sempre (il report aspetta ISP.st==='off') */
 if(ISP.st==='sneak'&&!(typeof SAF!=='undefined'&&SAF.sneak)){ISP.st='look';ISP.wait=1;ISP.moving=false;ISP.at=ISP.at||(ISP.stops&&ISP.stops[0])||'sala'}
 if(ISP.st==='ask'&&!ISP.q){ISP.i=(ISP.i||0)+1;ISP.st=ISP.stops&&ISP.i<ISP.stops.length?'go':'leave'}
 if(ISP.st==='go'&&!(ISP.stops&&PLACES[ISP.stops[ISP.i]])){ISP.moving=false;ISP.st='leave'}
 if(ISP.st==='look'&&!PLACES[ISP.at]){ISP.st='leave';ISP.moving=false}
 if(!['off','go','look','ask','leave','sneak'].includes(ISP.st)){ISP.st='leave';ISP.moving=false}
 if(ISP.st==='off'){const v=ISP.visits[ISP.n];if(v&&SIM.stepI>=v.at&&!SIM.ended){if(!ISP.warned){ISP.warned=true;ISP.countdown=v.wait;if(typeof shiftRadio==='function')shiftRadio('OP2','Ho appena visto delle persone accompagnate da QA. Non so ancora di che visita si tratta. Continua a seguire il batch record.','Ich habe gerade Personen mit QA gesehen. Ich weiss noch nicht, welcher Besuch das ist. Halte dich weiter an den Batch Record.','attention')}ISP.countdown-=rdt;if(ISP.countdown<=0){ISP.n++;ispBegin(v.kind)}}return}
 if(ISP.st==='go'){if(!ISP.moving){ISP.moving=true;const p=PLACES[ISP.stops[ISP.i]];ISP.eta=typeof npcGo==='function'&&NPC.isp?npcGo('isp',{x:p.x+1.1,z:p.z+.5,fl:p.fl},0,()=>{ISP.eta=0}):8}
  ISP.eta-=rdt;if(ISP.eta<=0){ISP.moving=false;ISP.st='look';ISP.wait=14;ISP.at=ISP.stops[ISP.i]}return}
 if(ISP.st==='look'){ISP.wait-=rdt;if(ISP.wait<=0){const p=PLACES[ISP.at];ispChecks(p).forEach(o=>{if(!ISP.find.some(f=>f.txt===o.txt)){o.t=SIM.t;o.at=ISP.at;o.kind=ISP.kind;ISP.find.push(o);if(typeof onIsp==='function')onIsp('find',o)}});
   const near=FLD.pos&&FLD.pos.fl===p.fl&&Math.hypot(FLD.pos.x-p.x,FLD.pos.z-p.z)<9;
   if(near&&!ISP.q&&ISP.asked.length<4){const ph=curPh(),pool=ISPQ.filter((q,i)=>q.ph.includes(ph)&&!ISP.asked.includes(i)),q=typeof shiftQuestion==='function'?shiftQuestion(ISP.kind,ISP.asked):pool.length?pick(pool):null;if(q){ISP.asked.push(q.id||ISPQ.indexOf(q));ISP.q=q;ISP.st='ask';if(typeof onIsp==='function')onIsp('ask',q);return}}
   ISP.i++;ISP.st=ISP.i<ISP.stops.length?'go':'leave'}return}
 if(ISP.st==='leave'){if(!ISP.moving){ISP.moving=true;ISP.eta=typeof npcGo==='function'&&NPC.isp?npcGo('isp',{x:16.5,z:6.8,fl:0},0,()=>{ISP.eta=0}):8}ISP.eta-=rdt;if(ISP.eta<=0){ISP.moving=false;ISP.st='off';ISP.done++;if(typeof onIsp==='function')onIsp('leave')}}}
function ispAnswer(i){const q=ISP.q;if(!q)return;const ok=i===0;if(!ok){const o={c:'oth',txt:tf(_('L’operatore non ha saputo rispondere alla domanda: “{0}”'),t(q.q)),ref:'ICH Q7 3.12',t:SIM.t,at:ISP.at};ISP.find.push(o)}ispFinishQuestion();return ok}
function ispFinishQuestion(){ISP.q=null;ISP.i++;ISP.st=ISP.i<ISP.stops.length?'go':'leave'}
const ispScore=()=>Math.max(0,100-ISP.find.reduce((n,f)=>n+(f.c==='cri'?50:f.c==='maj'?18:6),0));
