#!/usr/bin/env node
/* Loads a character GLB with the same three.js r128 + GLTFLoader the app ships (vendor/),
   without a browser, and prints what the app will see: clips, bones, materials, size.

     node tools/pipeline/check_character.js [assets/characters/operator.glb]

   Exits non-zero if the file breaks one of the limits the app relies on. No npm install. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const file = path.resolve(process.argv[2] || path.join(root, 'assets', 'characters', 'operator.glb'));

const THREE = require(path.join(root, 'vendor', 'three.min.js'));
globalThis.THREE = THREE;
globalThis.self = globalThis;
// Images are not decoded here; a stub with the real pixel size is enough for the loader.
const sizes = [];
globalThis.createImageBitmap = async blob => {
  const b = Buffer.from(await blob.arrayBuffer());
  let w = 0, h = 0;
  if (b[0] === 0x89) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); }            // PNG
  else for (let i = 2; i < b.length;) {                                             // JPEG SOFn
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
    i += 2 + len;
  }
  sizes.push({ type: blob.type, bytes: b.length, w, h });
  return { width: w, height: h, close() {} };
};
vm.runInThisContext(fs.readFileSync(path.join(root, 'vendor', 'GLTFLoader.js'), 'utf8'));

const buf = fs.readFileSync(file);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
new THREE.GLTFLoader().parse(ab, '', gltf => {
  let tris = 0, verts = 0; const mats = new Map(), bones = new Set(), meshes = [];
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  gltf.scene.traverse(o => {
    if (o.isBone) bones.add(o.name);
    if (o.isSkinnedMesh) {
      meshes.push(o.name);
      tris += o.geometry.index.count / 3; verts += o.geometry.attributes.position.count;
      mats.set(o.material.name, { map: !!o.material.map, normalMap: !!o.material.normalMap, color: '#' + o.material.color.getHexString(),
        alphaTest: o.material.alphaTest, side: o.material.side === THREE.DoubleSide ? 'double' : 'front' });
      o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox);
    }
  });
  const clips = Object.fromEntries(gltf.animations.map(c => [c.name, { seconds: +c.duration.toFixed(3), tracks: c.tracks.length }]));
  // play both clips for a moment: must run without errors and move bones
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const moved = {};
  for (const c of gltf.animations) {
    const a = mixer.clipAction(c); a.play(); mixer.setTime(c.duration * 0.37);
    const hand = gltf.scene.getObjectByName('hand_r'); hand.updateWorldMatrix(true, false);
    moved[c.name] = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld).toArray().map(v => +v.toFixed(3));
    a.stop();
  }
  const out = {
    file: path.relative(root, file), megabytes: +(buf.length / 1e6).toFixed(3), three: THREE.REVISION,
    skinnedMeshes: meshes.length, triangles: tris, vertices: verts, bones: bones.size,
    headBone: bones.has('head') ? 'head' : null, rightHandBone: bones.has('hand_r') ? 'hand_r' : null,
    bindPoseBox: { min: box.min.toArray().map(v => +v.toFixed(3)), max: box.max.toArray().map(v => +v.toFixed(3)) },
    materials: Object.fromEntries(mats), textures: sizes, clips, rightHandAt37pct: moved,
  };
  console.log(JSON.stringify(out, null, 1));
  const fail = [];
  if (!clips.Walk || !clips.Idle) fail.push('clips Walk and Idle are required');
  if (!out.headBone || !out.rightHandBone) fail.push('bones head / hand_r missing');
  if (!mats.has('Suit') || !mats.has('Skin')) fail.push('materials Suit / Skin missing');
  if (tris > 15500) fail.push('too many triangles');
  if (buf.length > 2.5e6) fail.push('file larger than 2.5 MB');
  if (sizes.some(s => Math.max(s.w, s.h) > 512)) fail.push('texture larger than 512 px');
  if (Math.abs(box.max.y - 1.75) > 0.03 || Math.abs(box.min.y) > 0.01) fail.push('not 1.75 m tall with feet on y=0');
  if (fail.length) { console.error('FAIL: ' + fail.join('; ')); process.exit(1); }
  console.log('OK');
}, err => { console.error('FAIL: ' + (err && err.message || err)); process.exit(1); });
