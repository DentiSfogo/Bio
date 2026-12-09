// Synthetic transfer controller contract, not actual filtration or PLC logic.
// Only the controller owns state. No wall-clock timers or UI mutation.
export function createTransfer(config = {}) {
  const c = { sourceL: 100, targetL: 60, capacityL: 80, flowLps: 2, stepSeconds: 0.1, ...config };
  if (Object.values(c).some(v => typeof v !== 'number' || !Number.isFinite(v) || v <= 0) ||
      c.targetL > Math.min(c.sourceL, c.capacityL) || c.stepSeconds > 1) throw new RangeError('Invalid synthetic configuration');
  let transferred = 0, ticks = 0, sequence = 0;
  let inspected = false, valveOpen = false, running = false, paused = false, fault = null;
  const events = [];
  const complete = () => transferred >= c.targetL;
  const time = () => ticks * c.stepSeconds;
  const record = (type, accepted, reason = null) => {
    const e = { seq: ++sequence, simulationSeconds: time(), type, accepted, reason };
    events.push(e);
    if (events.length > 256) events.shift();
    return { ...e };
  };
  const stop = () => { running = false; };
  function command(type) {
    switch (type) {
      case 'inspect':
        if (fault || running || paused || complete()) return record(type, false, 'not-ready');
        inspected = true; break;
      case 'open-valve':
        if (fault || paused || complete()) return record(type, false, 'not-ready');
        valveOpen = true; break;
      case 'close-valve':
        valveOpen = false;
        if (running) { stop(); inspected = false; record('interlock-stop', true, 'valve-closed'); }
        break;
      case 'start':
        if (!inspected || !valveOpen || fault || paused || running || complete()) return record(type, false, 'interlock');
        running = true; break;
      case 'stop': stop(); break;
      case 'pause': paused = true; break;
      case 'resume': paused = false; break;
      case 'sensor-fault': fault = 'SENSOR_INVALID'; stop(); inspected = false; break;
      case 'clear-fault':
        if (!fault) return record(type, false, 'no-fault');
        fault = null; stop(); inspected = false; break;
      default: throw new TypeError('Unknown command');
    }
    return record(type, true);
  }
  function step(n = 1) {
    if (!Number.isSafeInteger(n) || n < 0 || n > 10000) throw new RangeError('Invalid fixed-step count');
    if (paused) return;
    for (let i = 0; i < n; i++) {
      ticks++;
      if (!running) continue;
      const next = Math.min(c.targetL, transferred + c.flowLps * c.stepSeconds);
      // Clamp tiny rounding error at the target, preserving source/destination balance.
      transferred = c.targetL - next < 1e-9 ? c.targetL : next;
      if (complete()) { stop(); record('complete', true); }
    }
  }
  function snapshot() {
    return {
      simulationSeconds: time(), inspected, valveOpen, running, paused, fault,
      phase: fault ? 'fault' : complete() ? 'complete' : paused ? 'paused' : running ? 'running' : 'stopped',
      // internal synthetic state is available to 3D; measured fields may be invalid.
      sourceL: c.sourceL - transferred, destinationL: transferred, targetL: c.targetL,
      progress: transferred / c.targetL,
      sensors: { quality: fault ? 'invalid' : 'valid', levelL: fault ? null : transferred,
        flowLps: fault ? null : running && !paused ? c.flowLps : 0 },
      events: events.map(e => ({ ...e }))
    };
  }
  return { command, step, snapshot };
}
