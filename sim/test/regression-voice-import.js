/* Imported cast recordings: exact runtime hashes, speaker routing and file integrity. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),rd=p=>fs.readFileSync(path.join(root,p),'utf8');
const {vxCode}=require('../audio.js');
const M=JSON.parse(rd('assets/voice/el/manifest.json')).lines;
const cast=JSON.parse(rd('tools/elevenlabs/cast.json')).characters;
const expected=[
 {
  "code": "vc8d1296a",
  "character": "SL1",
  "sub": "Du hast beendet, bevor ich etwas beurteilen konnte. Wir fangen nochmals mit dem ersten Schritt an.",
  "by_speaker": false,
  "sha256": "a241465f5287b1b2799a4097bc2e43ea4bb64810bde3fe041cb3f2e727e3d552"
 },
 {
  "code": "va34e8762",
  "character": "SL1",
  "sub": "Schicht vor dem Ende beendet: die offene Arbeit geht mit einer Übergabe an die nächste Schicht.",
  "by_speaker": false,
  "sha256": "b825b35aaa3b7104b2b40e5fd9170925f9d60a716e9f60a78ab983473a2b1d0d"
 },
 {
  "code": "v97c3039b",
  "character": "SL1",
  "sub": "So geht es nicht: den kritischen Punkt besprechen wir in Ruhe vor der nächsten Schicht.",
  "by_speaker": false,
  "sha256": "18ddfaa3151d15066f26392f55cb829188280a125b83cdbca153a46bc5a71405"
 },
 {
  "code": "va5c7215c",
  "character": "SL1",
  "sub": "Arbeit erledigt, aber ein paar Punkte müssen besser werden.",
  "by_speaker": false,
  "sha256": "27006e661f5b235b4f8097155e45137a2f902a03ed661e8d50145ca977d393d2"
 },
 {
  "code": "va7775cba",
  "character": "SL1",
  "sub": "Arbeit erledigt, ich habe keinen Fehler gesehen. Für eine volle Bewertung brauche ich mehr Nachweise.",
  "by_speaker": false,
  "sha256": "6df9acf7d733f062ea2df06031a45ef28c8521664a21e6d45b64d778989f61bc"
 },
 {
  "code": "v374ffaac",
  "character": "SL1",
  "sub": "Saubere Schicht. So wird gearbeitet.",
  "by_speaker": false,
  "sha256": "9d60ffab26c696180d69f859b1baa5d0a72d4e20d141aa445835ac5027b3c4e3"
 },
 {
  "code": "vdc3b6ca0",
  "character": "OP2",
  "sub": "Ich bin wieder zurück.",
  "by_speaker": true,
  "sha256": "59a218d5d0fd2f552b382c0b087e80ad3da71827458f6230b4341cb253095f61"
 },
 {
  "code": "vb20b19d2",
  "character": "OP3",
  "sub": "Ich mache eine Viertelstunde Pause.",
  "by_speaker": true,
  "sha256": "fe1f8b1b6e96b912bcd2f206c0fcc981f449c5108c1d096a3d4ed0a2f8c94c6e"
 },
 {
  "code": "vf8556421",
  "character": "OP3",
  "sub": "Ich bin wieder zurück.",
  "by_speaker": true,
  "sha256": "1a6ffa3f20f9664678c98639ec4783d874b0675b99f96535410a6cf6f6fbd528"
 },
 {
  "code": "v662c6932",
  "character": "OP2",
  "sub": "Die R1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "3c540931c5cfb902e826f2763936a0efc27995d7d7c168a2747d22d41aa0249b"
 },
 {
  "code": "vbc2d0d0b",
  "character": "OP2",
  "sub": "Die R2 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "3466d4dc24fc414b77be85733243d80bcd7e8c24e3ad4f2c29eeaea05cc112c1"
 },
 {
  "code": "vf06ea816",
  "character": "OP2",
  "sub": "Die F1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "10163dc2f0fac93ad04c25eb6e16b706f66e36209c51ba10ef79ba2b9cb8a6ea"
 },
 {
  "code": "v37ab83ff",
  "character": "OP3",
  "sub": "Die R1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "997a881659f396d7e8ab2cf0a0454ae8f89011c5cd4ea1726be6227f70f99708"
 },
 {
  "code": "v4d4b8316",
  "character": "OP3",
  "sub": "Die R2 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "e40240f30adc30ba15fddaa456ea4fd983ea5f2c0ef4473387a4c223a877ecb2"
 },
 {
  "code": "v2a81200e",
  "character": "OP3",
  "sub": "Die HY1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "ee74eebe8c597c88c8fa4f894f02477b7ac795d47d163b0900bc1ad10e0fb3c4"
 },
 {
  "code": "v6d709ec3",
  "character": "OP4",
  "sub": "Die F0 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "c0d285c8f65a82f8ff54c1061aff0c38fdd6b9fbb7885ea12cdeecfc4461f609"
 },
 {
  "code": "v895e2f68",
  "character": "OP4",
  "sub": "Die N1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "7969949ba06948dab6d3cde25f0faa9b304748a988d8db9c188aa25df23d2294"
 },
 {
  "code": "v20741e1d",
  "character": "SL1",
  "sub": "Die R1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "1af67a4226b389608350acbe0f0f4f18a677fdb99af18e6cad1d793e77402ea4"
 },
 {
  "code": "v3c3e9e81",
  "character": "SL1",
  "sub": "Die F1 ist vorbereitet. Kannst du die Parameter kontrollieren und das zweite Visum setzen?",
  "by_speaker": true,
  "sha256": "248f5fc4eded4480bb3f423622ad7e6438d20ebee203bd063bd976bb575acd0d"
 },
 {
  "code": "vf94a7d72",
  "character": "OP2",
  "sub": "Ich übernehme die Zweitkontrolle bei R1.",
  "by_speaker": true,
  "sha256": "f1a34fb89f15045dfea8c9d48792cff91c9c30a8ff51cb610a5743a7b07a2022"
 },
 {
  "code": "v6e680620",
  "character": "OP3",
  "sub": "Ich übernehme die Zweitkontrolle bei R2.",
  "by_speaker": true,
  "sha256": "a5a71bdf42adec05ea1cc2f469ab9c64f95ab089ad7e7ec5cc26f28262edafa7"
 },
 {
  "code": "v2842956c",
  "character": "OP4",
  "sub": "Ich übernehme die Zweitkontrolle bei F1.",
  "by_speaker": true,
  "sha256": "b63fd909e4b7c1a03cbc028e92dc9e7a34d57200451dcfd1e63ca346971c1b96"
 },
 {
  "code": "v8da8985d",
  "character": "SL1",
  "sub": "Ich übernehme die Zweitkontrolle bei F1.",
  "by_speaker": true,
  "sha256": "dd79581308ddb536b11a926db32e307cfba442602903672d6fdba2a2f389f477"
 },
 {
  "code": "v9e817e69",
  "character": "OP3",
  "sub": "R3 ist aus Sicherheitsgründen gesperrt: ich unterbreche und warte.",
  "by_speaker": true,
  "sha256": "8bc5ab67df3c9e1de61587f76ac64c61f102db2ac9f15fd002733fe77215d07e"
 }
];
const seen=new Set();
for(const e of expected){
 assert.equal(vxCode((e.by_speaker?e.character+'|':'')+e.sub),e.code,'runtime hash '+e.code);
 assert.ok(!seen.has(e.code));seen.add(e.code);
 const m=M[e.code];assert.ok(m,e.code);assert.equal(m.sub,e.sub);assert.equal(m.character,e.character);assert.equal(m.voice_id,cast[e.character].voice_id);
 const b=fs.readFileSync(path.join(root,'assets/voice/el',e.code+'.mp3'));
 assert.equal(b.length,m.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);assert.equal(m.sha256,e.sha256);
 assert.ok(b.subarray(0,3).toString()==='ID3'||(b[0]===255&&(b[1]&224)===224),'MP3 header '+e.code);
 assert.ok(m.seconds>0&&m.seconds<40);
}
const played=[];
const ctx={vxCode,vxHave:k=>!!M[k],vxPlay:o=>(played.push(o),true),CREW_LOOK:{}};
vm.createContext(ctx);
const src=rd('sim/vo.js'),start=src.indexOf('function voSay('),end=src.indexOf('/* ---- lifecycle ---- */',start);
assert.ok(start>=0&&end>start);vm.runInContext(src.slice(start,end),ctx);
for(const e of expected.filter(e=>e.by_speaker)){
 assert.equal(ctx.voSay(e.character,e.sub,'radio'),true);
 const o=played.pop();assert.equal(o.code,e.code);assert.equal(o.speaker,e.character);assert.equal(o.text,e.sub);
}
for(const e of expected.filter(e=>!e.by_speaker))assert.ok(rd('sim/corp.js').includes(e.sub),'feedback still matches current game');
assert.ok(rd('sim/corp.js').includes("cpSpeak(open,.95,{chan:'radio',speaker:'SL1'})"),'supervisor feedback retains cast identity');
console.log('PASS '+expected.length+' imported ElevenLabs lines, checksums, cast and exact runtime routing');
