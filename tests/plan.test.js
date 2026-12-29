// Run with: node --test tests/   (pytest runs this automatically when node is installed)
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../static/plan.js");
const G = require("../static/data.js");
// Day-specific planned sessions are real dates; keep them out of the generic tests.
const PLANNED0 = { ...G.PLANNED }; for (const k of Object.keys(G.PLANNED)) delete G.PLANNED[k];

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
  assert.match(P.session(s, kiranDay).blocks.find(b => b.id === "gym").title, /Coach/);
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

test("night run: first night is a range hour, later nights depend on the check-in", () => {
  const s = fresh();
  for (const d of ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]) s.dayTypes[d] = { v: "night", t: 1 };
  const n1 = P.session(s, "2026-12-29");
  assert.match(n1.title, /First night/);
  assert.ok(n1.mins >= 50 && n1.mins <= 75);
  assert.ok(!n1.blocks.some(b => ["gym", "speed", "home"].includes(b.area)));
  assert.ok(!P.weekSlots(s, "2026-12-28").gym["2026-12-29"]);
  // Night 2, no check-in yet: sleep first, check in when you wake.
  const n2 = P.session(s, "2026-12-30");
  assert.equal(n2.night.no, 2);
  assert.ok(n2.mins <= 15);
  assert.match(n2.blocks[0].note, /check-in/);
  // Wrecked: recovery only.
  s.checkins["2026-12-30"] = { sleep: 2, energy: 2, soreness: 7, t: 1 };
  assert.ok(P.session(s, "2026-12-30").mins <= 15);
  // Some energy: an optional session, rotating range, short game, a few holes.
  const opts = [];
  for (const d of ["2026-12-30", "2026-12-31", "2027-01-01"]) {
    s.checkins[d] = { sleep: 6, energy: 7, soreness: 3, t: 2 };
    const x = P.session(s, d);
    assert.match(x.title, /optional/);
    assert.ok(x.blocks[0].optional);
    opts.push(x.blocks[0].area);
  }
  assert.deepEqual(opts, ["strike", "gym", "short"]);
  const top = P.session(s, "2026-12-31").blocks[0];
  assert.ok(top.mins <= 30 && top.optional && /2 ×/.test(top.dose));
  assert.ok(!P.session(s, "2026-12-31").blocks.some(b => b.area === "speed"));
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

// ---------------------------------------------------------------- Roster Buddy link (v0.3)
function linked(days, from = "2027-01-01", to = "2027-03-31", times = {}) {
  const s = P.blankState();
  s.profile.start = "2026-12-28";
  s.roster = { t: 1, origin: "https://roster-buddy.onrender.com", id: "AbCdEfGhIjKlMnOpQrStUv", key: "k".repeat(43), from, to, days, times };
  return P.normState(s);
}

test("roster shifts set day types (long day, night, after nights, before nights, leave, study, sick)", () => {
  const s = linked({
    "2027-01-04": "LD", "2027-01-05": "LD",
    "2027-01-07": "N", "2027-01-08": "N",
    "2027-01-11": "AL", "2027-01-12": "SD", "2027-01-13": "SICK", "2027-01-15": "TT",
  });
  assert.equal(P.dayType(s, "2027-01-15"), "short");
  assert.equal(P.dayType(s, "2027-01-04"), "work");
  assert.equal(P.dayType(s, "2027-01-06"), "short");   // night tonight
  assert.equal(P.dayType(s, "2027-01-07"), "night");
  assert.equal(P.dayType(s, "2027-01-08"), "night");
  assert.equal(P.dayType(s, "2027-01-09"), "rest");    // off after nights
  assert.equal(P.dayType(s, "2027-01-10"), "off");
  assert.equal(P.dayType(s, "2027-01-11"), "off");     // annual leave = full day
  assert.equal(P.dayType(s, "2027-01-12"), "short");
  assert.equal(P.dayType(s, "2027-01-13"), "rest");
  assert.equal(P.typeSource(s, "2027-01-04"), "roster");
});

test("hand changes beat the roster; outside the roster window the usual week is used", () => {
  const s = linked({ "2027-01-04": "LD" });
  s.dayTypes["2027-01-04"] = { v: "off", t: 5 };
  assert.equal(P.dayType(s, "2027-01-04"), "off");
  assert.equal(P.typeSource(s, "2027-01-04"), "manual");
  s.dayTypes["2027-01-04"] = { v: null, t: 6 };          // "Use my roster"
  assert.equal(P.dayType(s, "2027-01-04"), "work");
  const outside = "2027-05-03";                           // a Monday after the window
  assert.equal(P.typeSource(s, outside), "usual");
  assert.equal(P.dayType(s, outside), s.profile.week[P.weekday(outside)]);
});

test("roster nights: first night of the run is a range hour, the next is recovery until you check in", () => {
  const s = linked({ "2027-01-07": "N", "2027-01-08": "N" });
  const a = P.session(s, "2027-01-07"), b = P.session(s, "2027-01-08");
  assert.equal(a.type, "night"); assert.match(a.title, /First night/);
  assert.equal(b.type, "night"); assert.ok(b.mins <= 20);
});

test("feed cleaning drops bad dates, codes and times", () => {
  const f = P.cleanFeed({ v: 1, from: "2027-01-01", to: "2027-01-31",
    days: { "2027-01-02": "LD", "2027-02-10": "LD", "bad": "N", "2027-01-03": "HACK" },
    times: { "2027-01-02": ["08:00", "20:00"], "2027-01-05": ["x", "y"] } });
  assert.deepEqual(f.days, { "2027-01-02": "LD" });
  assert.deepEqual(f.times, { "2027-01-02": ["08:00", "20:00"] });
  assert.equal(P.cleanFeed({ v: 2 }), null);
  assert.deepEqual(P.rosterShift(linked({ "2027-01-02": "LD" }, "2027-01-01", "2027-01-31", { "2027-01-02": ["08:00", "20:00"] }), "2027-01-02"),
    { code: "LD", label: "Long day", time: "08:00 to 20:00" });
});

test("roster link merges newest-wins, and unlinking syncs to other devices", () => {
  const a = linked({ "2027-01-04": "LD" });
  const b = P.normState({ ...a, roster: { t: 9, id: null } });
  const m = P.mergeStates(a, b);
  assert.equal(m.roster.id, null);
  assert.equal(P.typeSource(P.normState(m), "2027-01-04"), "usual");
  const newer = linked({ "2027-01-05": "N" }); newer.roster.t = 20;
  assert.equal(P.mergeStates(b, newer).roster.days["2027-01-05"], "N");
  assert.notEqual(P.fingerprint(a), P.fingerprint(newer));
});

test("link code parsing and feed decryption (same format Roster Buddy writes)", async () => {
  const R = require("../static/roster.js");
  const b64u = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const key = b64u(crypto.getRandomValues(new Uint8Array(32)));
  const id = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const code = "RBF1." + b64u(Buffer.from(JSON.stringify({ o: "https://roster-buddy.onrender.com", i: id, k: key })));
  assert.deepEqual(R.parseCode(" " + code + "\n"), { origin: "https://roster-buddy.onrender.com", id, key });
  assert.equal(R.parseCode("RBF1." + b64u(Buffer.from(JSON.stringify({ o: "http://evil.example", i: id, k: key })))), null);
  assert.equal(R.parseCode("RBF1." + b64u(Buffer.from(JSON.stringify({ o: "javascript:alert(1)", i: id, k: key })))), null);
  assert.equal(R.parseCode("hello"), null);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await crypto.subtle.importKey("raw", Buffer.from(key.replace(/-/g, "+").replace(/_/g, "/"), "base64"), "AES-GCM", false, ["encrypt"]);
  const payload = { v: 1, from: "2027-01-01", to: "2027-01-31", days: { "2027-01-02": "N" }, times: {} };
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("rb-feed-v1") }, k, new TextEncoder().encode(JSON.stringify(payload)));
  const box = { ct: Buffer.from(ct).toString("base64"), iv: Buffer.from(iv).toString("base64") };
  assert.deepEqual(await R.decrypt(box, key), payload);
  await assert.rejects(R.decrypt(box, b64u(crypto.getRandomValues(new Uint8Array(32)))));
});

// ---------------------------------------------------------------- Stats and weekly review (v0.4)
test("weekly review counts done, part-done, missed, reasons and upcoming work", () => {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  s.profile.week = ["off", "off", "off", "off", "off", "off", "off"];
  const mon = "2026-12-21", tue = "2026-12-22", wed = "2026-12-23";
  const b = d => P.session(s, d).blocks;
  b(mon).forEach(x => { s.blocks[P.blockKey(mon, x.id)] = { status: "done", t: 1 }; });
  s.blocks[P.blockKey(tue, b(tue)[0].id)] = { status: "missed", reason: "work", t: 1 };
  s.blocks[P.blockKey(tue, b(tue)[1].id)] = { status: "partial", reason: "weather", t: 1 };
  const r = P.weekReview(s, wed, wed);
  assert.equal(r.from, "2026-12-21");
  assert.equal(r.to, "2026-12-27");
  assert.equal(r.done, b(mon).length);
  assert.equal(r.missed, 1);
  assert.equal(r.partial, 1);
  assert.deepEqual(r.reasons, { work: 1, weather: 1 });
  assert.ok(r.upcoming > 0, "Thursday to Sunday still to come");
  assert.ok(r.pct > 0 && r.pct < 100);
  assert.ok(r.minsDone > 0 && r.minsDone < r.minsPlanned);
  assert.ok(r.next.session.date === "2026-12-28");
});

test("weekly review lists tests with the change from last time, and flags D1 areas under three", () => {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  s.logs[P.logKey("2026-11-05", "t-putt")] = { done: true, score: 6, t: 1 };
  s.logs[P.logKey("2026-12-10", "t-putt")] = { done: true, score: 8, t: 1 };
  s.logs[P.logKey("2026-12-10", "t-combine")] = { done: true, score: 30, t: 1 };
  const r = P.weekReview(s, "2026-12-10", "2026-12-31");
  const putt = r.tests.find(t => t.test === "t-putt");
  assert.equal(putt.score, 8); assert.equal(putt.prev, 6); assert.equal(putt.better, true);
  assert.equal(r.tests.find(t => t.test === "t-combine").prev, null);
  assert.ok(r.lowAreas.length > 0, "nothing logged, so D1 areas are under three");
});

test("every benchmark points at a real test and has a source", () => {
  for (const [id, b] of Object.entries(G.BENCH)) {
    assert.ok(P.byId[id], id);
    assert.ok(b.src && /^https:\/\//.test(b.url), id);
    assert.ok(b.scratch != null || b.tour != null, id);
  }
});

// ---------------------------------------------------------------- Rounds and mental (v0.5)
function withRounds(list) {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  list.forEach((r, i) => { s.rounds["r" + i] = { t: i + 1, holes: 18, par: 72, firOf: 14, ...r }; });
  return P.normState(s);
}

test("round numbers: per-18 totals, 9-hole rounds doubled, percentages kept", () => {
  const n = P.roundNumbers({ holes: 18, par: 72, score: 80, fir: 7, firOf: 14, gir: 9, putts: 33, upd: 4, updOf: 8, threeP: 2, rushed: 5 });
  assert.equal(n.vsPar, 8); assert.equal(n.fir, 50); assert.equal(n.gir, 50); assert.equal(n.upd, 50); assert.equal(n.putts, 33);
  const nine = P.roundNumbers({ holes: 9, par: 36, score: 41, fir: 4, firOf: 7, gir: 3, putts: 16, rushed: 2 });
  assert.equal(nine.vsPar, 10); assert.equal(nine.putts, 32); assert.equal(nine.gir, 33); assert.equal(nine.rushed, 4);
});

test("deleted and score-less rounds are left out; newest first", () => {
  const s = withRounds([{ date: "2026-12-01", score: 80 }, { date: "2026-12-10", score: 78 }, { date: "2026-12-05", score: "" }, { date: "2026-12-07", deleted: true }]);
  assert.deepEqual(P.roundList(s).map(r => r.date), ["2026-12-10", "2026-12-01"]);
});

test("round focus needs 3 rounds and picks the biggest gap to scratch", () => {
  const base = { score: 82, fir: 8, firOf: 14, gir: 10, putts: 36, upd: 5, updOf: 10, threeP: 4, doubles: 1 };
  assert.equal(P.roundFocus(withRounds([{ date: "2026-12-01", ...base }, { date: "2026-12-02", ...base }])), null);
  const s = withRounds([1, 2, 3].map(d => ({ date: `2026-12-0${d}`, ...base })));
  const f = P.roundFocus(s);
  assert.equal(f.stat, "putting");           // 36 putts vs scratch 30.7: the biggest estimated loss
  assert.equal(f.area, "putting"); assert.ok(f.sg);
});

test("the round-focus area gets about 10% more practice time", () => {
  const base = { score: 82, fir: 2, firOf: 14, gir: 10, putts: 30, upd: 6, updOf: 10, threeP: 1, doubles: 0 };
  const s = withRounds([1, 2, 3].map(d => ({ date: `2026-12-0${d}`, ...base })));
  s.profile.week = ["off", "off", "off", "off", "off", "off", "off"];
  assert.equal(P.roundFocus(s).area, "long");
  const plain = P.normState({ ...s, rounds: {} });
  let found = false;
  for (let i = 0; i < 14 && !found; i++) {
    const d = P.addDays("2027-02-08", i);   // block 3: speed + long game
    const a = P.session(s, d).blocks.find(b => b.area === "long"), b = P.session(plain, d).blocks.find(x => x.area === "long");
    if (a && b) { found = true; assert.ok(a.mins > b.mins); assert.equal(a.roundFocus, "tee"); }
  }
  assert.ok(found, "a long-game block in block 3");
});

test("rounds and routine cues sync newest-wins", () => {
  const a = withRounds([{ date: "2026-12-01", score: 80 }]);
  const b = P.normState(JSON.parse(JSON.stringify(a)));
  b.rounds.r0 = { ...b.rounds.r0, score: 79, t: 50 };
  b.rounds.x = { t: 3, date: "2026-12-03", score: 75, holes: 18, par: 72 };
  a.mental = { t: 10, think: "Pick the shot", play: "", memory: "" };
  const m = P.mergeStates(a, b);
  assert.equal(m.rounds.r0.score, 79);
  assert.ok(m.rounds.x);
  assert.equal(m.mental.think, "Pick the shot");
  assert.notEqual(P.fingerprint(a), P.fingerprint(m));
});

test("mental toolkit and round benchmarks have sources", () => {
  for (const b of Object.values(G.ROUND_BENCH)) assert.ok(/^https:\/\//.test(b.src.url));
  for (const k of ["routine", "reset", "breathing"]) assert.ok(G.MENTAL[k].src.every(x => /^https:\/\//.test(x.url)), k);
  assert.equal(G.MENTAL.routine.boxes.length, 3);
});

// ---------------------------------------------------------------- Tournaments (v0.6)
function withEvent(ev) {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  s.profile.week = Array(7).fill("off");
  s.events.e1 = { t: 1, ...ev };
  return P.normState(s);
}
const golfMins = sess => sess.blocks.filter(b => ["strike", "putting", "short", "wedges", "irons", "long", "course"].includes(b.area)).reduce((a, b) => a + b.mins, 0);

test("main event: two-week taper, 75% then 50% golf volume, speed kept", () => {
  const s = withEvent({ name: "Leinster Boys", date: "2027-03-20", days: 2, priority: "A" });
  const plain = P.normState({ ...s, events: {} });
  assert.equal(P.eventContext(s, "2027-03-05"), null);                 // 15 days out: normal
  const c1 = P.eventContext(s, "2027-03-06"), c2 = P.eventContext(s, "2027-03-18");
  assert.equal(c1.factor, 0.75); assert.equal(c2.factor, 0.5);
  const a = P.session(s, "2027-03-18"), b = P.session(plain, "2027-03-18");
  assert.ok(golfMins(a) < golfMins(b));
  assert.deepEqual(a.blocks.filter(x => x.area === "speed").map(x => x.mins), b.blocks.filter(x => x.area === "speed").map(x => x.mins));
  const gym = a.blocks.find(x => x.area === "gym" || x.area === "home");
  if (gym) assert.match(gym.dose, /Taper/);
});

test("prep day, tournament days and recovery day", () => {
  const s = withEvent({ name: "Club champs", date: "2027-03-20", days: 2, priority: "C" });
  assert.equal(P.eventContext(s, "2027-03-10"), null);                 // club competition: no taper
  const prep = P.session(s, "2027-03-19");
  assert.equal(prep.event.kind, "prep");
  assert.ok(!prep.blocks.some(b => ["gym", "home", "speed"].includes(b.area)));
  const d2 = P.session(s, "2027-03-21");
  assert.equal(d2.event.kind, "event"); assert.equal(d2.event.dayNo, 2);
  assert.ok(d2.blocks.some(b => b.drills.includes("ev-round")));
  const after = P.session(s, "2027-03-22");
  assert.equal(after.event.kind, "after");
  assert.ok(!after.blocks.some(b => ["gym", "home", "speed"].includes(b.area)));
});

test("important event: one-week taper at 60%", () => {
  const s = withEvent({ name: "Open", date: "2027-03-20", days: 1, priority: "B" });
  assert.equal(P.eventContext(s, "2027-03-12"), null);
  assert.equal(P.eventContext(s, "2027-03-13").factor, 0.6);
  assert.equal(P.eventContext(s, "2027-03-18").factor, 0.6);
});

test("tournament on a work or night day keeps the plan with a warning; events sync and delete", () => {
  const s = withEvent({ name: "Open", date: "2027-03-20", days: 1, priority: "B" });
  s.dayTypes["2027-03-20"] = { v: "night", t: 2 };
  assert.ok(P.session(s, "2027-03-20").event.warn);
  const b = P.normState(JSON.parse(JSON.stringify(s)));
  b.events.e1 = { t: 9, deleted: true };
  const m = P.normState(P.mergeStates(s, b));
  assert.equal(P.eventList(m).length, 0);
  assert.equal(P.eventContext(m, "2027-03-18"), null);
});

// ---------------------------------------------------------------- Weather (v0.7)
const W = require("../static/weather.js");
function hourly(date, f) {
  const H = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], weather_code: [], wind_speed_10m: [], wind_gusts_10m: [] };
  for (let h = 0; h < 24; h++) {
    const v = { temp: 8, prob: 0, rain: 0, code: 1, wind: 10, gust: 18, ...f(h) };
    H.time.push(`${date}T${String(h).padStart(2, "0")}:00`); H.temperature_2m.push(v.temp); H.precipitation_probability.push(v.prob);
    H.precipitation.push(v.rain); H.weather_code.push(v.code); H.wind_speed_10m.push(v.wind); H.wind_gusts_10m.push(v.gust);
  }
  return { hourly: H };
}
const L = G.WEATHER.limits;

test("weather: daylight summary ignores night-time rain and wind", () => {
  const d = W.summarise(hourly("2027-01-05", h => h < 6 ? { rain: 5, wind: 60, prob: 90 } : {}))["2027-01-05"];
  assert.equal(d.rain, 0); assert.equal(d.wind, 10);
  assert.equal(W.judge(d, L, 20).level, "ok");
});

test("weather: rain, wind, gusts, frost and thunder trigger the swap offer; a breeze is wind practice", () => {
  const j = f => W.judge(W.summarise(hourly("2027-01-05", f))["2027-01-05"], L, 20);
  assert.equal(j(h => h >= 9 && h <= 12 ? { rain: 1.5, prob: 80 } : {}).level, "swap");
  assert.equal(j(h => h >= 9 && h <= 12 ? { rain: 1.5, prob: 30 } : {}).level, "ok");     // unlikely rain
  assert.equal(j(h => h === 14 ? { wind: 40 } : {}).level, "swap");
  assert.equal(j(h => h === 14 ? { gust: 70 } : {}).level, "swap");
  assert.equal(j(h => h === 9 ? { temp: 0 } : {}).level, "swap");
  const th = j(h => h === 15 ? { code: 95 } : {});
  assert.equal(th.level, "swap"); assert.equal(th.safety, true);
  assert.equal(j(h => h === 14 ? { wind: 25 } : {}).level, "wind");
  assert.equal(W.judge(W.summarise(hourly("2027-01-05", h => h === 14 ? { wind: 40 } : {}))["2027-01-05"], { ...L, wind: 45 }, 20).level, "wind");
});

test("indoor swap replaces outdoor golf with indoor drills and leaves gym and speed alone", () => {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  s.profile.week = Array(7).fill("off");
  const d = "2026-12-21";
  const before = P.session(s, d);
  assert.ok(!before.blocks.some(b => b.drills.some(id => P.byId[id].indoor)), "no indoor drills on a normal day");
  s.swaps[d] = { on: true, t: 1 };
  const after = P.session(s, d);
  assert.ok(after.swapped);
  for (const b of after.blocks) {
    if (P.OUTDOOR.includes(b.area)) assert.ok(b.drills.every(id => P.byId[id].where !== "range" && P.byId[id].where !== "green" && P.byId[id].where !== "course"), b.title);
  }
  const keep = x => x.blocks.filter(b => ["gym", "home", "speed"].includes(b.area)).map(b => b.id + b.mins);
  assert.deepEqual(keep(after), keep(before));
  s.swaps[d] = { on: false, t: 2 };
  assert.ok(!P.session(s, d).swapped);
});

test("tournament days are never swapped indoors", () => {
  const s = withEvent({ name: "Open", date: "2027-03-20", days: 1, priority: "C" });
  s.swaps["2027-03-20"] = { on: true, t: 1 };
  assert.ok(!P.session(s, "2027-03-20").swapped);
});

// ---------------------------------------------------------------- Swing videos (v0.8)
const V = require("../static/videos.js");
test("videos: frame steps stay inside the clip", () => {
  assert.equal(V.stepTime(1, 1, 5), 1.033);
  assert.equal(V.stepTime(0, -1, 5), 0);
  assert.equal(V.stepTime(4.99, 1, 5), 5);
  assert.equal(V.stepTime(2, -1, 5, 60), 1.983);
});
test("videos: lining up two clips at impact", () => {
  assert.deepEqual(V.syncStarts({ impact: 3.2 }, { impact: 2.0 }), { a: 1.7, b: 0.5, lead: 1.5 });
  assert.deepEqual(V.syncStarts({ impact: 0.8 }, { impact: 2.5 }), { a: 0, b: 1.7, lead: 0.8 });   // short run-up
  assert.equal(V.syncStarts({ impact: null }, { impact: 2 }), null);
});
test("videos: lines stored as fractions, angles measured from flat, clips grouped by club", () => {
  const a = V.toFrac(50, 150, 200, 300), b = V.toFrac(150, 50, 200, 300);
  assert.deepEqual(a, { x: 0.25, y: 0.5 });
  assert.deepEqual(V.fromFrac(b, 400, 600), { x: 300, y: 100 });
  assert.equal(V.angleDeg({ a: { x: 0, y: 1 }, b: { x: 1, y: 0 } }), 45);
  const g = V.grouped([{ club: "Driver", created: 1 }, { club: "7-iron", created: 3 }, { club: "Driver", created: 2 }]);
  assert.deepEqual(Object.keys(g).sort(), ["7-iron", "Driver"]);
  assert.equal(g.Driver[0].created, 2);
  assert.equal(V.label({ club: "Driver", angle: "dtl" }), "Driver, Down the line");
});

// ---------------------------------------------------------------- Kiran speed block on demand (v0.9)
test("Kiran block on demand: 6 weeks of his circuit, 3 gym sessions a week, then back to normal", () => {
  const s = P.blankState();
  s.profile.start = "2026-11-02";
  s.profile.week = ["work", "off", "short", "work", "off", "short", "off"];
  const ws = "2026-12-21";                                // week 7 (block 2, week 1)
  assert.equal(P.kiranWeek(s, 7), 0);
  s.kiran = { on: true, start: "2026-12-23", t: 1 };      // any day in the week starts that week
  assert.equal(P.kiranWeek(s, 7), 1);
  assert.equal(P.kiranWeek(s, 9), 3);
  assert.equal(P.kiranWeek(s, 11), 5);
  assert.equal(P.kiranWeek(s, 12), 0);                    // block 2's testing week stays a deload
  assert.equal(P.kiranWeek(s, 13), 0);                    // six weeks are over
  const slots = P.weekSlots(s, ws);
  assert.equal(Object.values(slots.gym).filter(x => x === "full").length, 3);
  const gymDay = Object.keys(slots.gym).find(d => slots.gym[d] === "full");
  const g = P.session(s, gymDay).blocks.find(b => b.area === "gym");
  assert.match(g.title, /Coach/);
  assert.equal(P.session(s, gymDay).kiranWeek, 1);
  const st = P.kiranStatus(s, "2026-12-25");
  assert.equal(st.week, 1); assert.equal(st.start, ws); assert.equal(st.end, P.addDays(ws, 41));
  s.kiran = { on: false, start: null, t: 2 };
  assert.equal(P.kiranWeek(s, 7), 0);
  assert.equal(P.kiranStatus(s, "2026-12-25"), null);
});

// ---------------------------------------------------------------- Yardages (v0.11)
test("plays-like distance: headwind 1%/mph, tailwind 0.5%/mph, about 2 yd per 10°F from 75°F", () => {
  assert.equal(P.playsLike(150, { windKmh: 16.09, dir: "into" }), 165);
  assert.equal(P.playsLike(150, { windKmh: 16.09, dir: "help" }), 143);
  assert.equal(P.playsLike(150, { windKmh: 30, dir: "cross" }), 150);
  assert.equal(P.playsLike(150, { tempC: 7.2 }), 156);          // 45°F: 6 yards longer
  assert.equal(P.playsLike(150, { tempC: 23.9 }), 150);         // 75°F: no change
});
test("yardage gaps are flagged and the club picker reaches the target", () => {
  const s = P.blankState();
  Object.assign(s.profile.equipment.clubs, { Driver: "250", "7-iron": "150", "8-iron": "147", "9-iron": "125", PW: "115" });
  const list = P.carries(s);
  assert.deepEqual(list.map(x => x.club), ["Driver", "7-iron", "8-iron", "9-iron", "PW"]);
  const g = P.gaps(list);
  assert.equal(g.find(x => x.from === "7-iron").flag, "tight");    // 3 yards
  assert.equal(g.find(x => x.from === "8-iron").flag, "wide");     // 22 yards between irons
  assert.equal(g.find(x => x.from === "Driver").flag, "wide");     // 100 yards: no woods or long irons
  const p = P.pickClub(list, 140);
  assert.equal(p.club, "8-iron"); assert.equal(p.up.club, "7-iron"); assert.equal(p.down.club, "9-iron");
  assert.equal(P.pickClub(list, 300).short, true);
});

// ---------------------------------------------------------------- Strokes lost (v0.12)
test("strokes lost: parts add up to the score against scratch, putting and penalties from the card", () => {
  const s = withRounds([1, 2, 3].map(d => ({ date: `2026-12-0${d}`, score: 84, putts: 34, pen: 2, fir: 5, firOf: 14, gir: 6, upd: 3, updOf: 10 })));
  const sl = P.strokesLost(s);
  assert.equal(sl.count, 3); assert.equal(sl.total, 12);
  assert.equal(sl.putting, 3.3); assert.equal(sl.penalties, 2);
  assert.ok(Math.abs(sl.tee + sl.approach + sl.short + sl.putting + sl.penalties - sl.total) < 0.25);
  assert.ok(sl.approach > 0 && sl.short > 0 && sl.tee > 0);
  assert.equal(P.strokesLost(withRounds([{ date: "2026-12-01", score: 80 }])), null);   // needs putts
});

// ---------------------------------------------------------------- Coach view (v0.13)
test("coach summary: programme, weeks, levels, tests, rounds; no check-ins, notes, roster or videos", async () => {
  const s = withRounds([{ date: "2026-12-01", score: 80, putts: 32, good: "private note" }]);
  s.checkins["2026-12-20"] = { sleep: 3, soreness: 9, energy: 2, t: 1 };
  s.logs[P.logKey("2026-12-10", "t-putt")] = { done: true, score: 7, t: 1 };
  s.roster = { t: 1, origin: "https://x.onrender.com", id: "AbCdEfGhIjKlMnOpQrStUv", key: "k".repeat(43), from: "2026-12-01", to: "2027-01-31", days: {}, times: {} };
  const snap = P.coachSnapshot(s, "2026-12-25");
  assert.equal(snap.programme.blockNo, 2);
  assert.equal(snap.tests["t-putt"].history[0].score, 7);
  assert.equal(snap.rounds[0].score, 80);
  const txt = JSON.stringify(snap);
  assert.ok(!txt.includes("private note") && !txt.includes("checkins") && !txt.includes("onrender") && !txt.includes("kkkk"));
  const S2 = require("../static/share.js");
  const n = S2.newShare(), box = await S2.encrypt(snap, n.key);
  assert.deepEqual(await S2.decrypt(box, n.key), snap);
  await assert.rejects(S2.decrypt(box, S2.newShare().key));
  assert.deepEqual(S2.parse("#" + n.id + "." + n.key), n);
  assert.equal(S2.parse("#bad.key"), null);
});

test("food and hydration guide: every section has points and real sources, no calorie targets", () => {
  for (const [k, F] of Object.entries(G.FUEL)) {
    assert.ok(F.points.length >= 2, k);
    assert.ok(F.src.every(x => G.SRC[x] && /^https:\/\//.test(G.SRC[x].url)), k);
    assert.ok(!/kcal|calorie target|grams? of/i.test(F.points.join(" ")), k);
  }
});

// ---------------------------------------------------------------- Bests and streaks (v0.15)
test("personal bests respect lower-is-better and only count against earlier scores", () => {
  const s = P.blankState(); s.profile.start = "2026-11-02";
  s.logs[P.logKey("2026-11-05", "t-putt")] = { done: true, score: 6, t: 1 };
  s.logs[P.logKey("2026-12-10", "t-putt")] = { done: true, score: 8, t: 1 };
  assert.equal(P.personalBest(s, "t-putt", "2026-12-10").isNew, true);
  assert.equal(P.personalBest(s, "t-putt", "2026-11-05").isNew, false);       // first ever result isn't a "new best"
  s.logs[P.logKey("2026-11-06", "t-combine")] = { done: true, score: 30, t: 1 };
  s.logs[P.logKey("2026-12-11", "t-combine")] = { done: true, score: 26, t: 1 };
  assert.equal(P.personalBest(s, "t-combine", "2026-12-11").isNew, true);     // feet from target: lower is better
  assert.equal(P.personalBest(s, "t-combine").best.score, 26);
});
test("streaks: logged days skip rest days; D1 weeks need 3+ sessions of each core area", () => {
  const s = P.blankState(); s.profile.start = "2026-11-02";
  s.profile.week = ["off", "off", "off", "off", "off", "off", "rest"];
  for (const d of ["2026-12-21", "2026-12-22", "2026-12-23"]) s.logs[P.logKey(d, "k-mob10")] = { done: true, t: 1 };
  assert.equal(P.streaks(s, "2026-12-23").logDays, 3);
  assert.equal(P.streaks(s, "2026-12-24").logDays, 3);                         // nothing yet today: still 3
  assert.equal(P.streaks(s, "2026-12-23").d1Weeks, 0);
  const wk = "2026-12-07";                                                     // week 5 (week 6 is testing: skipped)
  for (let i = 0; i < 7; i++) { const d = P.addDays(wk, i); for (const b of P.session(s, d).blocks) s.blocks[P.blockKey(d, b.id)] = { status: "done", t: 1 }; }
  assert.equal(P.streaks(s, "2026-12-23").d1Weeks, 1);
});

// ---------------------------------------------------------------- Guided session (v0.16)
test("guided steps share the block's minutes across its drills, at least 2 minutes each", () => {
  const s = P.blankState(); s.profile.start = "2026-11-02"; s.profile.week = Array(7).fill("off");
  const blk = P.session(s, "2026-12-21").blocks.find(b => b.drills.length > 1);
  const steps = P.guideSteps(blk);
  assert.equal(steps.length, blk.drills.length);
  assert.ok(steps.every(x => x.secs >= 120 && x.name));
  const total = steps.reduce((a, x) => a + x.secs, 0) / 60;
  assert.ok(Math.abs(total - blk.mins) <= steps.length * 2, `${total} vs ${blk.mins}`);
});

// ---------------------------------------------------------------- Calendar reminders (v0.17)
test("reminders follow the roster: early check-in before a long day, afternoon after nights, no session on nights", () => {
  const s = P.blankState(); s.profile.start = "2026-11-02";
  s.roster = { t: 1, origin: "https://x.onrender.com", id: "AbCdEfGhIjKlMnOpQrStUv", key: "k".repeat(43), from: "2026-12-20", to: "2027-01-31",
    days: { "2026-12-28": "LD", "2026-12-30": "N" }, times: { "2026-12-28": ["08:00", "20:00"], "2026-12-30": ["20:00", "08:00"] } };
  const ev = P.reminderEvents(s, "2026-12-27", 5);
  const at = (d, kind) => ev.find(e => e.uid === `${d}-${kind}`);
  assert.equal(at("2026-12-28", "checkin").start, "06:45");
  assert.equal(at("2026-12-28", "session").start, "20:45");
  assert.equal(at("2026-12-30", "checkin").start, "14:30");
  assert.equal(at("2026-12-30", "session"), undefined);
  assert.equal(at("2026-12-31", "checkin").start, "14:30");     // after the night
  assert.ok(at("2026-12-27", "review"));                        // Sunday
  s.reminders = { t: 2, on: { checkin: false } };
  assert.ok(!P.reminderEvents(s, "2026-12-27", 5).some(e => e.uid.endsWith("checkin")));
});
test("calendar file: valid lines, escaped text, alarms, folded long lines", () => {
  const ics = P.toICS([{ uid: "2026-12-27-x", date: "2026-12-27", start: "23:50", mins: 20, title: "A, B; C", desc: "x".repeat(120), alarm: 30 }], "20261225T120000Z");
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /SUMMARY:A\\, B\\; C/);
  assert.match(ics, /DTEND:20261228T001000/);                    // past midnight rolls to the next day
  assert.match(ics, /TRIGGER:-PT30M/);
  assert.ok(ics.split("\r\n").every(l => l.length <= 75));
});

// ---------------------------------------------------------------- Handicap (v0.18)
test("handicap index: plus handicaps, WHS range, sorted history, sync and coach summary", () => {
  assert.equal(P.parseIndex("12.4"), 12.4); assert.equal(P.parseIndex("+1.2"), -1.2); assert.equal(P.parseIndex("8"), 8);
  assert.equal(P.parseIndex("12,4"), 12.4); assert.equal(P.parseIndex("55"), null); assert.equal(P.parseIndex("abc"), null);
  assert.equal(P.showIndex(-1.2), "+1.2"); assert.equal(P.showIndex(12), "12.0");
  const s = P.blankState(); s.profile.start = "2026-11-02";
  s.handicaps = { a: { t: 1, date: "2026-12-10", index: 14.1 }, b: { t: 1, date: "2026-11-10", index: 15.3 }, c: { t: 2, deleted: true } };
  assert.deepEqual(P.handicapList(P.normState(s)).map(h => h.index), [15.3, 14.1]);
  const b2 = P.normState(JSON.parse(JSON.stringify(s))); b2.handicaps.d = { t: 5, date: "2026-12-20", index: 13.6 }; b2.hcpGoal = { t: 3, value: 5 };
  const m = P.normState(P.mergeStates(s, b2));
  assert.equal(P.handicapList(m).length, 3); assert.equal(m.hcpGoal.value, 5);
  assert.equal(P.coachSnapshot(m, "2026-12-25").handicap.history.length, 3);
});

test("a planned day (120-ball range catch-up) replaces the normal session", () => {
  Object.assign(G.PLANNED, PLANNED0);
  const s = fresh();
  s.dayTypes["2026-12-28"] = { v: "night", t: 1 };
  const x = P.session(s, "2026-12-28");
  for (const k of Object.keys(G.PLANNED)) delete G.PLANNED[k];
  assert.match(x.title, /120 balls/);
  assert.equal(x.blocks.length, 6);
  const M = require("../static/missions.js");
  const balls = { "r120-warm": 10, "r120-wedge": 30, "r120-iron": 25, "r120-green": 15, "r120-fw": 25, "r120-finish": 15 };
  assert.equal(x.blocks.reduce((a, b) => a + M.plan(b.drills[0], { date: "2026-12-29" }).reps.length, 0), 120);
  for (const b of x.blocks) assert.equal(M.plan(b.drills[0], {}).reps.length, balls[b.drills[0]]);
});

test("every drill has a plain brief with steps", () => {
  const M = require("../static/missions.js");
  for (const d of G.DRILLS) {
    const b = M.brief(d.id, { date: "2026-12-29" });
    assert.ok(b && b.steps.length, d.id);
    assert.ok(b.steps.length <= 12, d.id);
    for (const st of b.steps) assert.ok(!/\?$/.test(st.trim()), d.id + ": " + st);
  }
  assert.match(M.brief("line-drill").steps[0], /30 × 8-iron/);
});

test("venues: each block says where it happens", () => {
  assert.equal(P.venueOf(P.byId["line-drill"]), "range");
  assert.equal(P.venueOf(P.byId["tiger-gate"]), "putt");
  assert.equal(P.venueOf(P.byId["par36"]), "chip");
  assert.equal(P.venueOf(P.byId["sim-ctp"]), "sim");
  assert.equal(P.venueOf(P.byId["g-trapbar"]), "gym");
  assert.equal(P.venueOf(P.byId["breath"]), "any");
  const s = fresh(); s.dayTypes["2026-12-30"] = { v: "off", t: 1 };
  const v = P.dayVenues(P.session(s, "2026-12-30"));
  assert.ok(v.length >= 2 && !v.includes("any"));
});

test("shot-by-shot entry works out the score", () => {
  const M = require("../static/missions.js");
  assert.ok(M.shotList("r120-wedge"));
  assert.equal(M.shotScore("r120-wedge", {}, ["10", "20", "", "30"]), 20);
  assert.equal(M.shotScore("r120-fw", {}, ["1", "0", "1", "1"]), 3);
  assert.equal(M.shotScore("seal-deal", {}, ["2", "3", "1"]), 6);
  assert.equal(M.shotList("coin"), null);
  assert.equal(M.shotList("k-flow"), null);
});
