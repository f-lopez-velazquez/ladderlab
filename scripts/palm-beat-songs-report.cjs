/* Palm Beat songbook report: lets the music be proofread without listening.
     node scripts/palm-beat-songs-report.cjs score  [edition]                       chords and pillars with a chord-tone check
     node scripts/palm-beat-songs-report.cjs roll   [edition] [players] [bar] [bars]  piano roll by bar: band vs player
     node scripts/palm-beat-songs-report.cjs charts [edition]                        playability invariants for every level and player count
     node scripts/palm-beat-songs-report.cjs timeline [edition]                      where each section starts in a render (mm:ss) with chords and tempo
   Pure Node: no browser, no audio. Exits 1 when an invariant fails. */
'use strict';
const Ident = require('../public/palm-beat-identity.js'), Songs = require('../public/palm-beat-songs.js'), Palm = require('../public/palm-beat-model.js'), Sound = require('../public/palm-beat-sound.js');
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const EDITIONS = Object.keys(Songs.SONGS), [command = 'score', only, ...rest] = process.argv.slice(2);
const note = (rootSemi, semi) => { const a = rootSemi + semi; return NAMES[((a % 12) + 12) % 12] + (3 + Math.floor(a / 12)); };
const hzName = hz => { const m = Math.round(69 + 12 * Math.log2(hz / 440)); return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
const targets = () => (only && EDITIONS.includes(only) ? [only] : EDITIONS);
// Classic's two songs live under the ids classic1 / classic2 and are selected by the number of players.
const configOf = (id, players) => (id.startsWith('classic') ? { edition: 'classic', players: Number(id.slice(-1)) } : { edition: id, players });
const playersOf = id => (id.startsWith('classic') ? [Number(id.slice(-1))] : [1, 2]);

// The endless generator forgets stages it has passed, so charts and phases are collected while time advances.
function collect(edition, players, level = 0, seconds = 260) {
  const cfg = Palm.normalizeSettings({ ...configOf(edition, players), goalMode: 'infinite', endless: true }), game = new Palm.Game({ ...cfg, runSeed: 21 }, level); game.start(0);
  const notes = new Map(), phases = new Map();
  for (let t = 0; t <= seconds * 1000; t += 1500) { game._ensureEndless(t); for (const n of game.notes) if (!notes.has(n.id)) notes.set(n.id, { ...n }); for (const p of game._phases) if (!phases.has(p.stage)) phases.set(p.stage, { ...p }); }
  return { game, notes: [...notes.values()].sort((a, b) => a.at - b.at), phases: [...phases.values()].sort((a, b) => a.stage - b.stage) };
}

function score() {
  let bad = 0;
  for (const id of targets()) {
    const identity = Ident.get(id), song = Songs.SONGS[id], rs = identity.score.rootSemi;
    console.log(`\n=== ${id}  key ${NAMES[rs]}  scale ${song.scale}  template ${song.tpl}  lifts ${song.lifts}`);
    song.cells.forEach((c, i) => {
      console.log(` cell ${i} ${c.m.padEnd(6)} ${c.ch}  | ${c.chords.map(ch => ch.map(n => note(rs, n)).join('-')).join(' | ')}  riffs ${c.r.join(',')}`);
      for (let rep = 0; rep < 2; rep++) {
        const chords = c.chords.slice(rep * 2, rep * 2 + 2), { events, pillars } = Songs.expandRep(song, c, rep, chords);
        const check = pillars.map((p, k) => { const snapped = Songs.snapToChord(p, chords[k >= 2 ? 1 : 0]); if (snapped !== p) bad++; return snapped === p ? 'ok' : `snaps to ${note(rs, snapped)}`; });
        if (new Set(pillars).size !== 4) bad++;
        const tiers = {}; for (const e of events) tiers[e.tier] = (tiers[e.tier] || 0) + 1;
        console.log(`    rep${rep} pillars ${pillars.map(p => note(rs, p)).join(' ')}  [${check.join(', ')}]  events/tier ${JSON.stringify(tiers)}`);
      }
    });
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nall pillars are chord tones and distinct'); return bad;
}

function roll() {
  const id = targets()[0], players = id.startsWith('classic') ? Number(id.slice(-1)) : Number(rest[0] || 2), fromBar = Number(rest[1] || 0), bars = Number(rest[2] || 8), identity = Ident.get(id);
  const { game, notes, phases } = collect(id, players, 0, 150), seed = game.seed;
  const events = Sound.identityEvents({ identity, from: 0, to: phases.at(-1).nextStageAt, seed, phases, notes, heat: 0 }), rows = [];
  for (const ph of phases) for (let b = 0; b < ph.totalBeats / 4; b++) rows.push({ ph, t0: ph.stageStartMs + b * 4 * ph.beatMs, bar: rows.length });
  const beatOf = (at, row) => ((at - row.t0) / row.ph.beatMs).toFixed(2);
  for (const row of rows.slice(fromBar, fromBar + bars)) {
    const t1 = row.t0 + 4 * row.ph.beatMs, fr = Songs.frameAt(identity, row.t0 + 1, row.ph), inBar = e => e.at >= row.t0 - 1e-6 && e.at < t1 - 1e-6;
    const drums = {}; for (const e of events.filter(inBar)) if (e.drum) (drums[e.drum] ||= Array(16).fill('.'))[Math.round((e.at - row.t0) / (row.ph.beatMs / 4)) % 16] = e.velocity > 0.5 ? 'X' : 'x';
    console.log(`\n── bar ${row.bar}  stage ${row.ph.stage} (${row.ph.section}, tier ${row.ph.tier}, ${row.ph.bpm} BPM)  chord ${fr.chord.map(n => hzName(fr.hz(n))).join('-')}  mood ${fr.mood} lift ${fr.lift}`);
    for (const [k, v] of Object.entries(drums)) console.log(`   ${k.padEnd(9)} ${v.join('')}`);
    const bass = events.filter(e => inBar(e) && e.layer.startsWith('b:')).map(e => `${beatOf(e.at, row)}:${hzName(e.frequency)}`).join(' '); if (bass) console.log(`   bass       ${bass}`);
    const ghost = events.filter(e => inBar(e) && e.layer === 'ghost').map(e => `${beatOf(e.at, row)}:${hzName(e.frequency)}`).join(' '); if (ghost) console.log(`   band ghost ${ghost}`);
    const groove = Songs.songOf(identity)?.kind === 'groove', player = notes.filter(n => n.at >= row.t0 - 1e-6 && n.at < t1 - 1e-6).map(n => `${beatOf(n.at, row)}:${n.gesture === 'pair' ? 'CLAP' + n.lanes.join('') : (n.p || []).map(([s, l]) => (groove ? Songs.drumOfLane(Songs.songOf(identity), l) : hzName(fr.hz(s))) + '/L' + l).join('+')}`).join(' ');
    console.log(`   PLAYER     ${player || '(none)'}`);
  }
  return 0;
}

function charts() {
  let bad = 0;
  for (const edition of targets()) for (const players of playersOf(edition)) for (const level of [0, 1, 2]) {
    const { notes, phases } = collect(edition, players, level), count = players * 2, lanes = new Set(), first = new Set(), label = `${edition} ${players}P L${level}`;
    notes.forEach((n, i) => {
      if (i && n.at - notes[i - 1].at < 339.9) { console.log('GAP', label, n.id, Math.round(n.at - notes[i - 1].at)); bad++; }
      if (!n.lanes.length || n.lanes.some(l => l >= count)) { console.log('LANE', label, n.id, n.lanes); bad++; }
      if (n.gesture !== 'pair' && !(n.p && n.p.length)) { console.log('NO PITCH', label, n.id); bad++; }
      if (n.windowMs < 60) { console.log('WINDOW', label, n.id, n.windowMs); bad++; }
      n.lanes.forEach(l => { lanes.add(l); if (n.stage === 1) first.add(l); });
    });
    if (lanes.size !== count) { console.log('LANES USED', label, [...lanes]); bad++; }
    if (level === 0 && first.size !== count) { console.log('STAGE 1 LANES', label, [...first]); bad++; }
    if (level === 0 && players === playersOf(edition).at(-1)) console.log(`${edition.padEnd(9)} stages ${phases.slice(0, 6).map(p => `${p.stage}:${p.section}/${notes.filter(n => n.stage === p.stage).length}n@${p.bpm}`).join('  ')}`);
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nchart invariants OK'); return bad;
}

// Where each section starts in a render of a perfect session (the 3-beat count-in is part of the WAV), with its chords and tempo.
function timeline() {
  const stamp = ms => { const sec = Math.round(ms / 1000); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
  for (const id of targets()) {
    const identity = Ident.get(id), song = Songs.SONGS[id], rs = identity.score.rootSemi, { game, phases } = collect(id, playersOf(id)[0], 0, 200), countIn = 3 * game.beatMs;
    console.log(`\n${id} (${NAMES[rs]} ${song.scale || 'minor'}, ${song.kind === 'groove' ? 'groove de batería' : song.tpl})`);
    for (const ph of phases.slice(0, 8)) for (let k = 0; k < ph.totalBeats / 16; k++) {
      const idx = ph.cell0 + k, { cell: c, loop } = Songs.cellAt(song, idx), at = ph.stageStartMs + k * 16 * ph.beatMs;
      console.log(`  ${stamp(at + countIn).padStart(5)}  stage ${ph.stage}${k ? '+' : ' '} ${c.m.padEnd(6)} ${String(ph.bpm).padStart(3)} BPM  ${c.chords.map(ch => note(rs + Songs.liftOf(song, loop), ch[0]).replace(/\d/, '') + (Songs.CHORDS ? '' : '')).join(' | ')}  (${c.ch})${loop ? `  vuelta ${loop + 1}, +${Songs.liftOf(song, loop)} semitonos` : ''}`);
    }
  }
  return 0;
}

const code = { score, roll, charts, timeline }[command]?.() ?? (console.error('commands: score | roll | charts | timeline'), 1);
process.exit(code ? 1 : 0);
