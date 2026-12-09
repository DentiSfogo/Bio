import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransfer } from './transfer.mjs';
const ready = () => { const m = createTransfer(); m.command('inspect'); m.command('open-valve'); m.command('start'); return m; };
test('idle and rejected start do not fake progress', () => {
  const m = createTransfer(); assert.equal(m.command('start').accepted, false); m.step(100);
  assert.equal(m.snapshot().progress, 0); assert.equal(m.snapshot().sensors.flowLps, 0);
});
test('actual transfer, balance and shared telemetry', () => {
  const m = ready(); m.step(50); const s = m.snapshot();
  assert.ok(Math.abs(s.destinationL - 10) < 1e-8); assert.equal(s.sourceL + s.destinationL, 100);
  assert.equal(s.sensors.levelL, s.destinationL); assert.equal(s.sensors.flowLps, 2);
  assert.equal(s.progress, s.destinationL / s.targetL); assert.equal(s.simulationSeconds, 5);
});
test('pause freezes simulation and reported flow; resume continues', () => {
  const m = ready(); m.step(20); m.command('pause'); const s = m.snapshot(); m.step(500);
  assert.equal(m.snapshot().simulationSeconds, s.simulationSeconds); assert.equal(m.snapshot().destinationL, s.destinationL);
  assert.equal(m.snapshot().sensors.flowLps, 0); m.command('resume'); m.step(20); assert.ok(m.snapshot().destinationL > s.destinationL);
});
test('stop does not advance transfer', () => {
  const m = ready(); m.step(12); m.command('stop'); const x = m.snapshot().destinationL; m.step(300); assert.equal(m.snapshot().destinationL, x);
});
test('interlock loss stops and reopening cannot auto restart', () => {
  const m = ready(); m.step(10); m.command('close-valve'); const x = m.snapshot().destinationL;
  m.command('open-valve'); m.step(50); assert.equal(m.snapshot().destinationL, x);
  assert.equal(m.command('start').accepted, false); m.command('inspect'); assert.equal(m.command('start').accepted, true);
});
test('sensor fault invalidates telemetry, clear requires review and start', () => {
  const m = ready(); m.step(10); m.command('sensor-fault'); const x = m.snapshot().destinationL;
  assert.equal(m.snapshot().sensors.levelL, null); assert.equal(m.snapshot().sensors.flowLps, null); assert.equal(m.snapshot().phase, 'fault');
  m.step(50); m.command('clear-fault'); m.step(50); assert.equal(m.snapshot().destinationL, x);
  assert.equal(m.command('start').accepted, false); m.command('inspect'); assert.equal(m.command('start').accepted, true);
});
test('completion exactly at target without overshoot or restart', () => {
  const m = ready(); m.step(1000); const s = m.snapshot(); assert.equal(s.destinationL, 60); assert.equal(s.sourceL, 40);
  assert.equal(s.progress, 1); assert.equal(s.phase, 'complete'); assert.equal(s.running, false);
  assert.equal(s.events.filter(e => e.type === 'complete').length, 1); assert.equal(m.command('start').accepted, false);
});
test('command replay deterministic', () => {
  const scenario = () => { const m = ready(); m.step(23); m.command('pause'); m.step(4); m.command('resume'); m.step(3); m.command('sensor-fault'); return m.snapshot(); };
  assert.deepEqual(scenario(), scenario());
});
test('snapshots cannot mutate internal events or state', () => {
  const m = ready(); const s = m.snapshot(); s.events[0].accepted = false; s.sensors.levelL = 999; s.destinationL = 999;
  assert.equal(m.snapshot().destinationL, 0); assert.equal(m.snapshot().events[0].accepted, true);
});
test('configuration, commands and step limits validated', () => {
  assert.throws(() => createTransfer({ targetL: 90 }), RangeError); assert.throws(() => createTransfer({ stepSeconds: NaN }), RangeError);
  const m = ready(); assert.throws(() => m.step(-1), RangeError); assert.throws(() => m.step(10001), RangeError); assert.throws(() => m.command('fake'), TypeError);
});
test('event history bounded and sequence monotonically increasing', () => {
  const m = createTransfer(); for (let i = 0; i < 300; i++) m.command('stop');
  const e = m.snapshot().events; assert.equal(e.length, 256); assert.equal(e.at(-1).seq, 300); assert.equal(e[0].seq, 45);
});
