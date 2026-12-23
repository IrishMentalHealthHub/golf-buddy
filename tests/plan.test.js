// Run with: node --test tests/   (pytest runs this automatically when node is installed)
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../static/plan.js");
const G = require("../static/data.js");

const START = "2026-12-21"; // a Monday
function fresh(week) {
  const s = P.blankState();
  s.profile.start = START;
  if (week) s.profile.week = week;
  return s;
}

test("every drill has a source, an area and a unique id", () => {
  const ids = new Set();
  for (const d of G.DRILLS) {
    assert.ok(d.src && d.src.url.startsWith("https://"), d.id);
    assert.ok(G.AREAS[d.area], d.id);
    assert.ok(!ids.has(d.id), "duplicate " + d.id);
    ids.add(d.id);
  }
  for (const list of [...Object.values(G.GYM), ...Object.values(G.HOME), ...G.BASELINE.flatMap(b => b.tests)].flat())
    assert.ok(P.byId[list], "missing " + list);
});

test("before the start date there's no session", () => {
  const s = fresh();
  assert.equal(P.session(s, "2026-12-20").preStart, true);
  assert.equal(P.session(P.blankState(), "2026-12-21").preStart, true);
});

test("week 0 is the baseline test week", () => {
  const s = fresh();
  const titles = [...Array(7)].map((_, i) => P.session(s, P.addDays(START, i)).title);
  assert.match(titles[0], /Baseline · Speed/);
  assert.match(titles[3], /Wedges, strike \+ yardages/);
  assert.match(titles[5], /Baseline round/);
  assert.ok(P.session(s, START).blocks.some(b => b.drills.includes("t-speed")));
});

test("year structure: 8 six-week blocks, week 6 test + deload, 3 weeks off, then repeats", () => {
  assert.equal(P.blockOf(0), 0);
  assert.equal(P.blockOf(1), 1);
  assert.equal(P.blockOf(6), 1);
  assert.ok(P.isTestWeek(6));
  assert.equal(P.blockOf(7), 2);
  assert.equal(P.blockOf(48), 8);
  assert.ok(P.isTestWeek(48));
  assert.equal(P.blockOf(49), 9);
  assert.equal(P.blockOf(51), 9);
  assert.equal(P.blockOf(52), 1);
  assert.match(P.blockName(13), /Block 3 · Speed \+ long game · week 1/);
  assert.match(P.blockName(12), /testing \+ deload/);
});

test("gym phases follow the blocks", () => {
  assert.equal(P.gymPhase(0), "baseline");
  assert.equal(P.gymPhase(1), "restart");
  assert.equal(P.gymPhase(3), "restart");
  assert.equal(P.gymPhase(4), "muscle");
  assert.equal(P.gymPhase(6), "deload");
  assert.equal(P.gymPhase(9), "strength");
  assert.equal(P.gymPhase(13), "kiran1");
  assert.equal(P.gymPhase(17), "kiran3");
  assert.equal(P.gymPhase(22), "power");
  assert.equal(P.gymPhase(25), "maintenance");
  assert.equal(P.gymPhase(49), "off");
});

test("Kiran block: 3 circuit sessions; in-season: maintenance + primer on qualifier day", () => {
  const s = fresh();
  const k = P.addDays(START, 13 * 7);
  const slots = P.weekSlots(s, k);
  assert.equal(Object.values(slots.gym).filter(x => x === "full").length, 3);
  const kiranDay = Object.keys(slots.gym).find(d => slots.gym[d] === "full");
  assert.match(P.session(s, kiranDay).blocks.find(b => b.id === "gym").title, /Kiran/);
  const inSeason = P.addDays(START, 25 * 7);
  const q = P.weekSlots(s, inSeason).qualifier;
  const sess = P.session(s, q);
  assert.ok(sess.blocks.some(b => b.id === "primer"));
});

test("testing week spreads every test over the week and deloads the gym", () => {
  const s = fresh();
  const ws = P.addDays(START, 6 * 7);
  const all = [];
  for (let i = 0; i < 7; i++) {
    const sess = P.session(s, P.addDays(ws, i));
    sess.blocks.filter(b => b.id === "tests").forEach(b => all.push(...b.drills));
    const g = sess.blocks.find(b => b.id === "gym");
    if (g) assert.match(g.dose, /half the sets/);
    assert.ok(!sess.blocks.some(b => b.area === "speed"));
  }
  assert.deepEqual([...all].sort(), [...P.weekTests(6)].sort());
  assert.ok(P.weekTests(24).includes("t-21") && P.weekTests(24).includes("t-carry"));
  assert.ok(!P.weekTests(6).includes("t-21"));
});

test("year-end break has no golf", () => {
  const s = fresh();
  for (let i = 0; i < 7; i++) {
    const sess = P.session(s, P.addDays(START, 49 * 7 + i));
    assert.ok(!sess.blocks.some(b => ["strike", "putting", "short", "wedges", "irons", "long", "course"].includes(b.area)));
  }
});

test("levels: one pass moves up, drop needs two fails", () => {
  const s = fresh();
  assert.equal(P.levels(s).putting.level, null);
  s.logs["2027-01-01|t-putt"] = { done: true, score: "7", t: 1 };
  assert.equal(P.levels(s).putting.level, 2);
  s.logs["2027-02-05|t-putt"] = { done: true, score: "9", t: 2 };
  assert.equal(P.levels(s).putting.level, 4);
  s.logs["2027-03-19|t-putt"] = { done: true, score: "6", t: 3 };
  assert.equal(P.levels(s).putting.level, 4, "one bad test doesn't drop you");
  s.logs["2027-04-30|t-putt"] = { done: true, score: "6", t: 4 };
  assert.equal(P.levels(s).putting.level, 1);
  s.logs["2027-01-01|t-combine"] = { done: true, score: "30", t: 1 };
  assert.equal(P.levels(s).wedges.level, 1, "lower is better for proximity");
});

test("levels steer practice: low level = build drills and more time; weakest area leads block 7", () => {
  const s = fresh();
  const d = P.addDays(START, 25 * 7 + 2); // block 5 (games by default)
  s.logs["2027-01-01|t-strike"] = { done: true, score: "40", t: 1 };
  const blk = P.session(s, d).blocks.find(b => b.id === "strike");
  assert.ok(blk.drills.some(id => P.byId[id].stage === "build"));
  assert.equal(blk.mins, Math.round(45 * 1.1));
  for (const [t, v] of [["t-strike", "96"], ["t-putt", "9"], ["t-lag", "85"], ["t-upd", "35"], ["t-bunker", "10"], ["t-combine", "30"], ["t-fairway", "11"], ["t-windows", "9"]])
    s.logs["2027-01-02|" + t] = { done: true, score: v, t: 2 };
  assert.equal(P.weakestArea(P.levels(s)), "wedges");
  const b7 = P.addDays(START, 37 * 7 + 2);
  assert.match(P.session(s, b7).blocks.find(b => b.area === "wedges").title, /weakest/);
});

test("night shift day: recovery only", () => {
  const s = fresh();
  s.dayTypes["2026-12-29"] = { v: "night", t: 1 };
  const sess = P.session(s, "2026-12-29");
  assert.equal(sess.title, "Night shift · recovery");
  assert.ok(sess.mins <= 15);
  assert.ok(!P.weekSlots(s, "2026-12-28").gym["2026-12-29"]);
});

test("two easy days in a row make the next day light", () => {
  const s = fresh();
  s.checkins["2026-12-28"] = { sleep: 3, energy: 3, soreness: 8, t: 1 };
  s.checkins["2026-12-29"] = { sleep: 4, energy: 3, soreness: 7, t: 1 };
  const sess = P.session(s, "2026-12-30");
  assert.equal(sess.level.label, "Light day");
  assert.ok(!sess.blocks.some(b => b.area === "speed"));
  s.checkins["2026-12-30"] = { sleep: 9, energy: 9, soreness: 1, t: 2 };
  assert.equal(P.session(s, "2026-12-30").level.key, "go");
});

test("D1 rule: strike, putting and short game 3+ times a week on different patterns", () => {
  const patterns = [
    ["work", "work", "off", "work", "short", "off", "rest"],
    ["off", "off", "rest", "work", "work", "work", "short"],
    ["work", "work", "work", "work", "work", "off", "rest"],
    ["off", "short", "work", "work", "off", "short", "rest"],
  ];
  for (const pat of patterns) {
    const cv = P.coverage(fresh(pat), "2026-12-28");
    for (const a of ["strike", "putting", "short"]) assert.ok((cv[a] || 0) >= 3, `${a} ${cv[a]} on ${pat}`);
    assert.ok((cv.gym || 0) >= 3, `gym ${cv.gym} on ${pat}`);
  }
});

test("full gym goes on days off, home sessions on work days", () => {
  const s = fresh();
  const wk = P.weekSlots(s, "2026-12-28");
  for (const [d, kind] of Object.entries(wk.gym)) {
    const t = P.dayType(s, d);
    if (kind === "full") assert.ok(t === "off" || t === "short");
    if (kind === "home") assert.equal(t, "work");
  }
  assert.ok(P.session(s, "2026-12-28").blocks.some(b => b.id === "home"));
  assert.match(P.session(s, "2026-12-30").blocks.find(b => b.id === "gym").dose, /3 reps left/);
});

test("weekly qualifier lands on the last day off when there are two", () => {
  const s = fresh();
  assert.match(P.session(s, "2027-01-02").title, /qualifier/);
  assert.ok(!/qualifier/.test(P.session(s, "2026-12-30").title));
});

test("changing a day's type rebuilds the session", () => {
  const s = fresh();
  assert.equal(P.session(s, "2026-12-29").type, "work");
  s.dayTypes["2026-12-29"] = { v: "off", t: 1 };
  const sess = P.session(s, "2026-12-29");
  assert.equal(sess.type, "off");
  assert.ok(sess.mins > 120);
});

test("check-in: low scores dial the day back", () => {
  const s = fresh();
  const d = "2026-12-30";
  const normal = P.session(s, d);
  assert.ok(normal.blocks.some(b => b.area === "speed"));
  s.checkins[d] = { sleep: 3, energy: 3, soreness: 8, t: 1 };
  const easy = P.session(s, d);
  assert.equal(easy.level.key, "easy");
  assert.ok(!easy.blocks.some(b => b.area === "speed"));
  assert.ok(easy.mins < normal.mins);
  assert.match(easy.blocks.find(b => b.id === "gym").title, /easy/);
  s.checkins[d] = { sleep: 8, energy: 8, soreness: 2, t: 2 };
  assert.equal(P.session(s, d).level.key, "go");
});

test("block status follows ticks, and misses carry over by reason", () => {
  const s = fresh();
  const d = "2026-12-30";
  const blk = P.session(s, d).blocks.find(b => b.id === "putt");
  assert.equal(P.blockStatus(s, d, blk), null);
  s.logs[P.logKey(d, blk.drills[0])] = { done: true, t: 1 };
  assert.equal(P.blockStatus(s, d, blk), blk.drills.length > 1 ? "partial" : "done");
  s.blocks[P.blockKey(d, "strike")] = { status: "missed", reason: "work", t: 1 };
  s.blocks[P.blockKey(d, "short")] = { status: "missed", reason: "wrecked", t: 1 };
  const carry = P.carryOvers(s, "2026-12-31");
  assert.deepEqual(carry.map(c => c.block.id), ["strike"]);
  s.blocks[P.blockKey(d, "strike")].madeUp = true;
  assert.equal(P.carryOvers(s, "2026-12-31").length, 0);
});

test("score history is sorted and numeric", () => {
  const s = fresh();
  s.logs["2026-12-30|six5433"] = { done: true, score: "11", t: 1 };
  s.logs["2026-12-23|six5433"] = { done: true, score: "8", t: 1 };
  s.logs["2026-12-24|six5433"] = { done: true, score: "", t: 1 };
  assert.deepEqual(P.history(s, "six5433"), [{ date: "2026-12-23", score: 8 }, { date: "2026-12-30", score: 11 }]);
});

test("sync merge: newest edit wins per record, nothing lost", () => {
  const a = fresh(), b = fresh();
  a.logs["2026-12-30|coin"] = { done: true, t: 10 };
  b.logs["2026-12-30|coin"] = { done: false, t: 20 };
  b.logs["2026-12-30|lag35"] = { done: true, score: "60", t: 5 };
  a.checkins["2026-12-30"] = { sleep: 7, energy: 7, soreness: 2, t: 3 };
  b.profile = { ...b.profile, notes: "break 80", t: 50 };
  const m = P.mergeStates(a, b);
  assert.equal(m.logs["2026-12-30|coin"].done, false);
  assert.equal(m.logs["2026-12-30|lag35"].score, "60");
  assert.equal(m.checkins["2026-12-30"].sleep, 7);
  assert.equal(m.profile.notes, "break 80");
  assert.equal(P.fingerprint(P.mergeStates(m, a)), P.fingerprint(m));
});

test("normState repairs bad data", () => {
  const s = P.normState({ profile: { week: [1, 2] }, logs: "nope" });
  assert.equal(s.profile.week.length, 7);
  assert.deepEqual(s.logs, {});
  assert.equal(P.normState(null).v, 1);
});
