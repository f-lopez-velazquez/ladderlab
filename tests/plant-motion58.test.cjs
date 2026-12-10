const { test } = require("node:test"), assert = require("node:assert/strict");
const M = require("../public/plant-motion");

test("unwrap and angleLerp take the short way around a full turn", () => {
  assert.equal(M.unwrap(350, 10), 370);
  assert.equal(M.unwrap(10, 350), -10);
  assert.ok(Math.abs(M.angleLerp(350, 10, 0.5) - 360) < 1e-9);
  assert.equal(M.unwrap(100, 130), 130);
});

test("jumps are events, continuous motion is not", () => {
  assert.equal(M.isJump(25, 1), true);
  assert.equal(M.isJump(7.5, 7), false);
  assert.equal(M.isJump(15, 12), false, "a falling box accelerates gradually");
  assert.equal(M.isJump(3, 0), false, "tiny steps are never jumps");
});

test("visual offset decays exponentially and never changes sign", () => {
  let o = 80, prev = Infinity;
  for (let i = 0; i < 20; i++) { o = M.decay(o, 16.7); assert.ok(o > 0 && o < prev); prev = o; }
  assert.ok(M.decay(100, 110) > 36 && M.decay(100, 110) < 37.5);
});

// Salida del motor para una pieza que cae al desviador y sigue por el ramal A: caída de 80 px y tramo recto de 240 px.
const route = [
  { x: 714, y: 342, rotation: 0 },
  { x: 714, y: 421, rotation: 0 },
  { x: 954, y: 342, rotation: 0 },
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("transitPose starts and ends exactly on the engine's endpoints", () => {
  const a = M.transitPose(route, 0), b = M.transitPose(route, 1);
  assert.ok(dist(a, route[0]) < 1e-6);
  assert.ok(dist(b, route.at(-1)) < 1e-6);
});

test("transitPose is continuous and always advances (no teleports, no going back)", () => {
  const path = M.buildPath(route);
  let prev = M.transitPose(route, 0, { path }), travelled = 0, maxStep = 0;
  for (let i = 1; i <= 400; i++) {
    const cur = M.transitPose(route, i / 400, { path }), d = dist(prev, cur);
    travelled += d; maxStep = Math.max(maxStep, d); prev = cur;
  }
  assert.ok(travelled >= path.length * 0.98 && travelled <= path.length * 1.02, "arc length is preserved");
  assert.ok(maxStep < (path.length / 400) * 3.2, "no step jumps more than ~3 average steps");
});

test("the corner is rounded: the box never visits the sharp vertex, but stays within the fillet radius", () => {
  let closest = Infinity;
  for (let i = 0; i <= 2000; i++) closest = Math.min(closest, dist(M.transitPose(route, i / 2000), route[1]));
  assert.ok(closest > 1.5 && closest <= 14, `closest approach ${closest}`);
});

test("a steep first segment accelerates (gravity) while a flat run is uniform", () => {
  const dropShare = 80 / (80 + 253);
  const linear = M.profile(route, dropShare / 2);
  assert.ok(linear < dropShare / 2, "first half of the drop covers less than half of its length");
  assert.ok(Math.abs(M.profile(route, 1) - 1) < 1e-9 && M.profile(route, 0) === 0);
  const flat = [{ x: 0, y: 0, rotation: 0 }, { x: 300, y: 0, rotation: 0 }];
  assert.ok(Math.abs(M.profile(flat, 0.4) - 0.4) < 1e-9);
  assert.ok(M.profile(flat, 0.9, { settle: true }) > 0.9, "settling decelerates into the slot");
});

test("boxes tilt with the slope on a ramp but stay level on a steep drop", () => {
  const ramp = [{ x: 0, y: 100, rotation: 0 }, { x: 240, y: 20, rotation: 0 }];
  assert.ok(M.transitPose(ramp, 0.6).rotation < -10, "climbs ~18° up");
  const drop = [{ x: 0, y: 0, rotation: 0 }, { x: 10, y: 90, rotation: 0 }];
  assert.ok(Math.abs(M.transitPose(drop, 0.5).rotation) < 1e-9);
  assert.equal(M.transitPose(ramp, 0.6, { tilt: false }).rotation, 0);
});
