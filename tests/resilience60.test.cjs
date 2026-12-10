const { test } = require('node:test');
const assert = require('node:assert/strict');
const Autosave = require('../public/autosave');
const Resilience = require('../public/resilience');

// ── Retención del historial de recuperación ───────────────────────────────────────────────────────────────────────────
const MIN = 60 * 1000, now = Date.UTC(2026, 9, 20, 12, 0, 0);
const entry = (id, minutesAgo, bytes = 1000) => ({ id, t: now - minutesAgo * MIN, bytes });

test('autosave: las 20 más recientes siempre se conservan', () => {
  const entries = Array.from({ length: 20 }, (_, i) => entry(i, i * 0.1));
  assert.deepEqual(Autosave.retention(entries, now), []);
});

test('autosave: de las antiguas queda una por cada 15 minutos dentro de las últimas 24 h', () => {
  const recent = Array.from({ length: 20 }, (_, i) => entry(`r${i}`, i * 0.1));
  // 30 versiones guardadas cada minuto entre 60 y 90 minutos atrás → 2 casilleros de 15 min como máximo por cada media hora.
  const old = Array.from({ length: 30 }, (_, i) => entry(`o${i}`, 60 + i));
  const drop = Autosave.retention([...recent, ...old], now);
  const kept = old.filter((e) => !drop.includes(e.id));
  assert.ok(kept.length >= 2 && kept.length <= 3, `se esperaban 2–3 versiones antiguas, quedaron ${kept.length}`);
  assert.equal(drop.filter((id) => String(id).startsWith('r')).length, 0);
});

test('autosave: lo que supera las 24 h se borra', () => {
  const recent = Array.from({ length: 20 }, (_, i) => entry(`r${i}`, i));
  const drop = Autosave.retention([...recent, entry('viejo', 25 * 60)], now);
  assert.deepEqual(drop, ['viejo']);
});

test('autosave: el tope de espacio borra primero lo más viejo pero respeta un mínimo', () => {
  const big = Array.from({ length: 10 }, (_, i) => entry(i, i, 20 * 1024 * 1024));
  const drop = Autosave.retention(big, now);
  const kept = big.filter((e) => !drop.includes(e.id));
  assert.ok(kept.reduce((n, e) => n + e.bytes, 0) <= Autosave.LIMITS.bytes, 'el espacio debe quedar bajo el tope');
  assert.ok(kept.length >= Autosave.LIMITS.minKeep, 'siempre quedan las más recientes');
  assert.ok(kept.some((e) => e.id === 0), 'la más reciente nunca se borra');
  assert.ok(!kept.some((e) => e.id === 9), 'lo más viejo se borra primero');
});

test('autosave: aunque un proyecto sea enorme, las versiones mínimas se conservan', () => {
  const huge = Array.from({ length: 6 }, (_, i) => entry(i, i, 60 * 1024 * 1024));
  const kept = huge.filter((e) => !Autosave.retention(huge, now).includes(e.id));
  assert.equal(kept.length, Autosave.LIMITS.minKeep);
});

test('autosave: la huella distingue contenidos distintos y es estable', () => {
  assert.equal(Autosave.fnv('abc'), Autosave.fnv('abc'));
  assert.notEqual(Autosave.fnv('abc'), Autosave.fnv('abd'));
  assert.notEqual(Autosave.fnv('abc'), Autosave.fnv('abc '));
});

// ── Contención de errores ───────────────────────────────────────────────────────────────────────────────────────────
test('guard: un fallo nunca se propaga y la tarea sigue funcionando', () => {
  let calls = 0;
  const fn = Resilience.guard('prueba', () => { if (++calls < 3) throw new Error('boom'); return 'ok'; }, { limit: 10, quiet: true });
  assert.equal(fn(), undefined);
  assert.equal(fn(), undefined);
  assert.equal(fn(), 'ok');
  assert.equal(fn.stats().total, 2);
});

test('guard: tras varios fallos seguidos avisa una vez y reinicia la cuenta', () => {
  let gaveUp = 0;
  const fn = Resilience.guard('ciclo', () => { throw new Error('siempre'); }, { limit: 3, quiet: true, onGiveUp: () => gaveUp++ });
  for (let i = 0; i < 7; i++) fn();
  assert.equal(gaveUp, 2, 'a los fallos 3 y 6');
});

test('guard: si el aviso de rendición también falla, no se rompe nada', () => {
  const fn = Resilience.guard('x', () => { throw new Error('a'); }, { limit: 1, quiet: true, onGiveUp: () => { throw new Error('b'); } });
  assert.doesNotThrow(() => fn());
  assert.ok(Resilience.incidents().some((i) => i.where === 'x/onGiveUp'));
});
