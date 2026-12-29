/* Golf Buddy — programme logic (pure functions, tested with Node).
 *
 * The coach sets the plan: each day's session comes from the programme week, the day type
 * (day off / short day off / work day / rest) and the gym schedule. Phase 1 takes day types
 * from your weekly pattern (Roster Buddy fills them in from phase 2).
 */
(function (root) {
  "use strict";
  const G = (typeof module !== "undefined" && module.exports) ? require("./data.js") : root.GBData;
  const byId = Object.fromEntries(G.DRILLS.map(d => [d.id, d]));

  // ---------- dates (local, ISO yyyy-mm-dd) ----------
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const weekday = s => (parse(s).getDay() + 6) % 7; // 0 = Monday
  const mondayOf = s => addDays(s, -weekday(s));

  const DAY_TYPES = {
    off: { label: "Day off", short: "Off", mins: 240 },
    short: { label: "Short day off", short: "Short", mins: 90 },
    work: { label: "Work day", short: "Work", mins: 40 },
    rest: { label: "Rest day", short: "Rest", mins: 15 },
    night: { label: "Night shift / after nights", short: "Night", mins: 15 },
  };
  const TYPE_ORDER = ["off", "short", "work", "night", "rest"];

  const REASONS = {
    work: "Work ran over",
    plans: "Plans came up",
    wrecked: "Wrecked / low energy",
    sore: "Sore or a niggle",
    weather: "Weather",
    skipped: "Just didn't do it",
  };
  // Reasons where the work carries forward (wrecked/sore ease off instead).
  const CARRY = new Set(["work", "plans", "weather", "skipped"]);

  // ---------- state ----------
  function blankState() {
    return {
      v: 1,
      profile: {
        t: 0,
        start: null,                                     // programme start (ISO, any day; weeks run from it)
        week: ["work", "work", "off", "work", "short", "off", "rest"], // Mon..Sun default pattern
        goals: G.STARTING_PROFILE.map(p => ({ ...p })),
        notes: "",
        equipment: { slamBall: "", bands: "", clubs: Object.fromEntries(G.CLUBS.map(c => [c, ""])) },
      },
      dayTypes: {},  // date -> {v, t}
      checkins: {},  // date -> {sleep, soreness, energy, t}
      logs: {},      // "date|drillId" -> {done, score, note, t}
      blocks: {},    // "date|blockId" -> {status: done|partial|missed, reason, madeUp, t}
      rounds: {},    // id -> {t, date, course, holes, par, score, fir, firOf, gir, putts, upd, updOf, sand, sandOf, pen, threeP, doubles, rushed, routine, good, cost, deleted}
      mental: { t: 0, think: "", play: "", memory: "" },
      kiran: { t: 0, on: false, start: null },
      reminders: null,   // {t, checkin, session, review, on: {checkin, session, review, round}} (null = defaults)
      share: { t: 0, on: false, id: null, key: null },   // coach view link (key stays on your devices and in the link)     // Coach speed block started on demand (6 weeks from start)
      swaps: {},     // date -> {t, on}: outdoor blocks swapped for indoor work (bad weather)
      weather: { t: 0, place: null, limits: null },   // your forecast place and limits (null = defaults)
      handicaps: {}, // id -> {t, date, index (plus handicaps negative), deleted}
      hcpGoal: { t: 0, value: null },
      events: {},    // id -> {t, name, course, date (first day), days 1-4, priority A|B|C, deleted}  // your own routine cues
      roster: null,  // Roster Buddy link: {t, origin, id, key, from, to, days{date: LD|N|AL|SD|SICK|REST}, times{date: [start, end]}, updatedAt}
    };
  }

  function normState(s) {
    const b = blankState();
    if (!s || typeof s !== "object") return b;
    const out = { ...b, ...s };
    out.profile = { ...b.profile, ...(s.profile || {}) };
    out.profile.equipment = { ...b.profile.equipment, ...((s.profile || {}).equipment || {}) };
    out.profile.equipment.clubs = { ...b.profile.equipment.clubs, ...(((s.profile || {}).equipment || {}).clubs || {}) };
    if (!Array.isArray(out.profile.week) || out.profile.week.length !== 7) out.profile.week = b.profile.week;
    if (!Array.isArray(out.profile.goals)) out.profile.goals = b.profile.goals;
    for (const k of ["dayTypes", "checkins", "logs", "blocks", "rounds", "events", "swaps", "handicaps"]) out[k] = (s[k] && typeof s[k] === "object") ? s[k] : {};
    out.hcpGoal = { ...b.hcpGoal, ...((s.hcpGoal && typeof s.hcpGoal === "object") ? s.hcpGoal : {}) };
    out.share = { ...b.share, ...((s.share && typeof s.share === "object") ? s.share : {}) };
    out.kiran = { ...b.kiran, ...((s.kiran && typeof s.kiran === "object") ? s.kiran : {}) };
    out.weather = { ...b.weather, ...((s.weather && typeof s.weather === "object") ? s.weather : {}) };
    out.mental = { ...b.mental, ...((s.mental && typeof s.mental === "object") ? s.mental : {}) };
    out.roster = normRoster(s.roster);
    return out;
  }

  // Two devices: newest edit wins, per record.
  function mergeMap(a = {}, b = {}) {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) if (!out[k] || (v && (v.t || 0) > (out[k].t || 0))) out[k] = v;
    return out;
  }
  function mergeStates(a, b) {
    a = normState(a); b = normState(b);
    return {
      v: 1,
      profile: (b.profile.t || 0) > (a.profile.t || 0) ? b.profile : a.profile,
      dayTypes: mergeMap(a.dayTypes, b.dayTypes),
      checkins: mergeMap(a.checkins, b.checkins),
      logs: mergeMap(a.logs, b.logs),
      blocks: mergeMap(a.blocks, b.blocks),
      rounds: mergeMap(a.rounds, b.rounds),
      events: mergeMap(a.events, b.events),
      handicaps: mergeMap(a.handicaps, b.handicaps),
      hcpGoal: (b.hcpGoal.t || 0) > (a.hcpGoal.t || 0) ? b.hcpGoal : a.hcpGoal,
      swaps: mergeMap(a.swaps, b.swaps),
      kiran: (b.kiran.t || 0) > (a.kiran.t || 0) ? b.kiran : a.kiran,
      share: (b.share.t || 0) > (a.share.t || 0) ? b.share : a.share,
      reminders: ((b.reminders || {}).t || 0) > ((a.reminders || {}).t || 0) ? b.reminders : a.reminders,
      weather: (b.weather.t || 0) > (a.weather.t || 0) ? b.weather : a.weather,
      mental: (b.mental.t || 0) > (a.mental.t || 0) ? b.mental : a.mental,
      roster: newestRoster(a.roster, b.roster),
    };
  }
  function fingerprint(s) {
    const sort = o => Object.keys(o).sort().map(k => [k, o[k]]);
    s = normState(s);
    return JSON.stringify([s.profile, sort(s.dayTypes), sort(s.checkins), sort(s.logs), sort(s.blocks), s.roster, sort(s.rounds), s.mental, sort(s.events), sort(s.swaps), s.weather, s.kiran, s.share, s.reminders, sort(s.handicaps), s.hcpGoal]);
  }


  // ---------- Roster Buddy link ----------
  // Shift codes from Roster Buddy. Long days are 12 hours, so a work day gets one short slot; nights get recovery only.
  const SHIFT_CODES = ["LD", "N", "TT", "AL", "SD", "SICK", "REST"];
  const SHIFT_LABEL = { LD: "Long day", N: "Night", TT: "Transfer / tribunal", AL: "Annual leave", SD: "Study day", SICK: "Sick", REST: "Off" };
  const ISO_RE = /^\d{4}-\d{2}-\d{2}$/, HM_RE = /^\d{2}:\d{2}$/;
  function cleanFeed(p) {
    // Only trust well-formed dates, known codes and HH:MM times from the decrypted feed.
    if (!p || p.v !== 1 || !ISO_RE.test(p.from) || !ISO_RE.test(p.to) || p.from > p.to) return null;
    const days = {}, times = {};
    for (const [d, c] of Object.entries(p.days || {})) if (ISO_RE.test(d) && SHIFT_CODES.includes(c) && d >= p.from && d <= p.to) days[d] = c;
    for (const [d, t] of Object.entries(p.times || {})) if (days[d] && Array.isArray(t) && t.length === 2 && HM_RE.test(t[0]) && HM_RE.test(t[1])) times[d] = [t[0], t[1]];
    return { from: p.from, to: p.to, days, times };
  }
  function normRoster(r) {
    if (!r || typeof r !== "object") return null;
    if (!r.id || !r.key || !r.origin) return r.t ? { t: Number(r.t) || 0, id: null } : null;  // unlinked (kept so it syncs)
    const f = cleanFeed({ v: 1, from: r.from, to: r.to, days: r.days, times: r.times });
    return { t: Number(r.t) || 0, origin: String(r.origin), id: String(r.id), key: String(r.key),
      from: f ? f.from : null, to: f ? f.to : null, days: f ? f.days : {}, times: f ? f.times : {}, updatedAt: r.updatedAt || null };
  }
  function newestRoster(a, b) {
    // Unlinking is stored as {t, id: null} so it beats an older linked copy on another device.
    const ta = (a && a.t) || 0, tb = (b && b.t) || 0;
    return tb > ta ? b : a;
  }
  function rosterType(s, date) {
    const r = s.roster;
    if (!r || !r.from || date < r.from || date > r.to) return null;
    const code = r.days[date], prev = r.days[addDays(date, -1)], next = r.days[addDays(date, 1)];
    if (code === "N") return "night";
    if (code === "LD") return "work";
    if (code === "SD" || code === "TT") return "short";   // study day, or a 4-hour transfer / tribunal: about 90 minutes around it
    if (code === "SICK") return "rest";
    if (prev === "N") return "rest";          // came off a night this morning: sleep and recover
    if (next === "N") return "short";         // night tonight: train early, stay fresh
    return "off";                             // day off or annual leave
  }
  function rosterShift(s, date) {
    const r = s.roster;
    if (!r || !r.from || date < r.from || date > r.to) return null;
    const code = r.days[date];
    if (!code) return { code: null, label: r.days[addDays(date, -1)] === "N" ? "Off after a night" : "Off" };
    const t = r.times[date];
    return { code, label: SHIFT_LABEL[code], time: t ? `${t[0]} to ${t[1]}` : "" };
  }

  // ---------- programme calendar ----------
  // Week 0 = baseline. Then a 51-week cycle: 8 six-week blocks (weeks 1–5 train, week 6 test + deload) and 3 weeks off. With the baseline, year one is 52 weeks.
  const progDay = (s, date) => s.profile.start ? diffDays(s.profile.start, date) : -1;
  const weekIndex = (s, date) => Math.floor(progDay(s, date) / 7);
  const weekStart = (s, date) => addDays(s.profile.start, weekIndex(s, date) * 7);
  // A day's type: what you set by hand, else what your roster says, else your usual week.
  const dayType = (s, date) => (s.dayTypes[date] && s.dayTypes[date].v) || rosterType(s, date) || s.profile.week[weekday(date)] || "work";
  const typeSource = (s, date) => (s.dayTypes[date] && s.dayTypes[date].v) ? "manual" : rosterType(s, date) ? "roster" : "usual";
  const yearWeek = w => (w - 1) % 51;                     // 0..50 for w >= 1
  function blockOf(w) {
    if (w <= 0) return 0;
    const yw = yearWeek(w);
    return yw < 48 ? Math.floor(yw / 6) + 1 : 9;           // 9 = year-end break
  }
  const weekInBlock = w => (w <= 0 ? 0 : blockOf(w) === 9 ? yearWeek(w) - 47 : (yearWeek(w) % 6) + 1);
  const isTestWeek = w => { const b = blockOf(w); return b >= 1 && b <= 8 && weekInBlock(w) === 6; };
  const rirFor = wib => (wib <= 1 ? 3 : wib <= 3 ? 2 : 1);

  function gymPhase(w) {
    if (w <= 0) return "baseline";
    const b = blockOf(w);
    if (b === 9) return "off";
    if (isTestWeek(w)) return "deload";
    return G.BLOCKS[b].gym[weekInBlock(w) - 1];
  }
  // Coach's speed block on demand: 6 programme weeks from the week it starts. Gym becomes his circuit, 3 sessions a week.
  // Testing weeks stay deloads and the year-end break stays a break.
  const KIRAN_WEEKS = ["kiran1", "kiran1", "kiran2", "kiran2", "kiran3", "kiran3"];
  function kiranWeek(s, w) {
    const k = s.kiran;
    if (!k || !k.on || !k.start || !s.profile.start) return 0;
    const i = w - weekIndex(s, k.start);
    if (i < 0 || i > 5 || w <= 0 || isTestWeek(w) || blockOf(w) === 9) return 0;
    return i + 1;
  }
  const phaseFor = (s, w) => { const kw = kiranWeek(s, w); return kw ? KIRAN_WEEKS[kw - 1] : gymPhase(w); };
  function kiranStatus(s, today) {
    const k = s.kiran;
    if (!k || !k.on || !k.start) return null;
    const w0 = weekIndex(s, k.start), w = weekIndex(s, today);
    const end = addDays(weekStart(s, k.start), 6 * 7 - 1);
    return { start: weekStart(s, k.start), end, week: w - w0 + 1, upcoming: w < w0, done: w > w0 + 5, active: kiranWeek(s, w) };
  }

  function blockName(w) {
    if (w < 0) return "Not started";
    if (w === 0) return "Baseline week";
    const b = blockOf(w);
    if (b === 9) return `Year-end break · week ${weekInBlock(w)} of 3`;
    if (isTestWeek(w)) return `Block ${b} · ${G.BLOCKS[b].name} · testing + deload week`;
    return `Block ${b} · ${G.BLOCKS[b].name} · week ${weekInBlock(w)}`;
  }
  function dose(phase, w) {
    const d = (G.GYM_PHASES[phase] || G.GYM_PHASES.muscle).dose;
    return d.replace("{rir}", String(rirFor(weekInBlock(w))));
  }

  // ---------- levels (from testing-week results) ----------
  function levelFromScore(L, score) {
    let lvl = 0;
    L.marks.forEach((m, i) => { if (L.better === "high" ? score >= m : score <= m) lvl = i + 1; });
    return lvl;
  }
  // Move up on one pass; drop only after failing the held level in two tests running.
  function levels(s) {
    const out = {};
    for (const L of G.LEVELS) {
      const h = history(s, L.test);
      if (!h.length) { out[L.area] = { ...L, level: null, last: null, next: L.marks[0] }; continue; }
      const a = levelFromScore(L, h[h.length - 1].score);
      const bLvl = h.length > 1 ? levelFromScore(L, h[h.length - 2].score) : a;
      const level = Math.max(a, bLvl);
      out[L.area] = { ...L, level, last: h[h.length - 1], next: level < 4 ? L.marks[level] : null };
    }
    return out;
  }
  // Session areas → the level(s) that drive them.
  const AREA_LEVELS = { strike: ["strike"], putting: ["putting", "lag"], short: ["short", "bunker"], wedges: ["wedges"], irons: ["irons"], long: ["long"], course: ["course"] };
  function areaLevel(lv, area) {
    const ls = (AREA_LEVELS[area] || []).map(a => lv[a] && lv[a].level).filter(x => x != null);
    return ls.length ? Math.min(...ls) : null;
  }
  function areaStage(lv, area, fallback) {
    const l = areaLevel(lv, area);
    if (l == null) return fallback;
    return l < 2 ? "build" : "game";
  }
  // Time weighting: below L2 gets ~10% more, L4 drops to maintenance.
  function weightMins(lv, area, mins) {
    const l = areaLevel(lv, area);
    if (l == null) return mins;
    if (l < 2) return Math.round(mins * 1.1);
    if (l >= 4) return Math.round(mins * 0.7);
    return mins;
  }
  function weakestArea(lv) {
    const cands = ["strike", "putting", "short", "wedges", "irons", "long"].map(a => [a, areaLevel(lv, a)]).filter(x => x[1] != null);
    if (!cands.length) return "strike";
    cands.sort((x, y) => x[1] - y[1]);
    return cands[0][0];
  }

  // ---------- weekly slots ----------
  const CAP = { off: 240, short: 90, work: 40, rest: 0, night: 0 };  // optional night sessions sit outside the weekly plan
  function weekTests(w) {
    const b = blockOf(w);
    return [...G.TESTS.every, ...(b % 2 === 0 ? G.TESTS.second : []), ...(b >= 4 ? G.TESTS.from4 : [])];
  }
  function weekSlots(s, start) {
    const w = weekIndex(s, start);
    const b = blockOf(w);
    const phase = phaseFor(s, w);
    const B = G.BLOCKS[b] || { full: 0, home: 0 };
    const kw = kiranWeek(s, w);
    const fullTarget = b === 9 ? 1 : kw ? Math.max(3, B.full) : B.full, homeTarget = b === 9 || kw ? 0 : B.home;
    const days = [...Array(7)].map((_, i) => addDays(start, i));
    const types = days.map(d => dayType(s, d));
    const gym = {}, speed = {};
    let full = 0, home = 0, sp = 0;
    types.forEach((t, i) => { if ((t === "off" || t === "short") && full < fullTarget) { gym[days[i]] = "full"; full++; } });
    types.forEach((t, i) => { if (t === "work" && home < homeTarget + (fullTarget - full)) { gym[days[i]] = "home"; home++; } });
    // Speed twice a week (low-volume overspeed): days off first, then short days without gym. Not in test or break weeks.
    if (!isTestWeek(w) && b !== 9) {
      types.forEach((t, i) => { if (t === "off" && sp < 2) { speed[days[i]] = true; sp++; } });
      types.forEach((t, i) => { if (t === "short" && gym[days[i]] !== "full" && sp < 2) { speed[days[i]] = true; sp++; } });
    }
    const offDays = days.filter((d, i) => types[i] === "off");
    const qualifier = offDays.length >= 2 ? offDays[offDays.length - 1] : null;
    // D1 rule: strike, putting, short game 3+ times a week; work-day golf sessions fill the gaps.
    const count = { strike: 0, putting: 0, short: 0 };
    days.forEach((d, i) => {
      const t = types[i];
      if (t === "off" && d === qualifier) { count.putting++; count.short++; }
      else if (t === "off") { count.strike++; count.putting++; count.short++; }
      else if (t === "short" && gym[d] === "full") count.putting++;
      else if (t === "short") { count.strike++; count.putting++; count.short++; }
    });
    const workFocus = {};
    days.forEach((d, i) => {
      if (types[i] !== "work" || gym[d] === "home") return;
      const two = Object.keys(count).sort((a, c) => count[a] - count[c] || a.localeCompare(c)).slice(0, 2);
      two.forEach(a => count[a]++);
      workFocus[d] = two;
    });
    const gymLetter = {};
    let n = 0;
    days.forEach(d => { if (gym[d] === "full") gymLetter[d] = ((w * 2 + n++) % 2) ? "B" : "A"; });
    // Testing week: spread the tests over the week, longest first, into the day with most room.
    const tests = {};
    if (isTestWeek(w)) {
      const room = Object.fromEntries(days.map((d, i) => [d, CAP[types[i]] || 0]));
      days.forEach(d => { tests[d] = []; if (gym[d] === "full") room[d] -= 40; if (gym[d] === "home") room[d] = 0; });
      const list = weekTests(w).map(id => byId[id]).sort((a, c) => c.mins - a.mins);
      const used = Object.fromEntries(days.map(d => [d, 0]));
      // The qualifier goes on the last day off; everything else spreads to the day with least testing so far.
      const q = list.find(t => t.id === "t-qual");
      if (q && qualifier) { tests[qualifier].push(q.id); room[qualifier] -= q.mins; used[qualifier] += q.mins; }
      for (const t of list) {
        if (t.id === "t-qual" && qualifier) continue;
        let best = null;
        for (const d of days) if (room[d] >= t.mins && (best === null || used[d] < used[best] || (used[d] === used[best] && room[d] > room[best]))) best = d;
        if (best === null) best = days.reduce((a, d) => (room[d] > room[a] ? d : a), days[0]);
        tests[best].push(t.id); room[best] -= t.mins; used[best] += t.mins;
      }
    }
    return { gym, speed, qualifier, gymLetter, types, days, workFocus, tests, phase };
  }

  // ---------- drill picking ----------
  function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pick(areas, mins, stage, seed, where) {
    let pool = G.DRILLS.filter(d => areas.includes(d.area) && d.mins <= Math.max(mins, 15) && (!where || d.where === where || d.where === "any")
      && (!d.indoor || where === "home"));   // indoor fallbacks only on bad-weather swaps
    if (!pool.length) return [];
    const rot = list => { const st = hash(seed) % (list.length || 1); return list.map((_, i) => list[(st + i) % list.length]); };
    const ordered = [...rot(pool.filter(d => d.stage === stage || d.stage === "both")), ...rot(pool.filter(d => d.stage !== stage && d.stage !== "both"))];
    const out = []; let total = 0;
    for (const d of ordered) {
      if (out.length >= 3 || total >= mins * 0.8) break;
      out.push(d.id); total += d.mins;
    }
    return out;
  }

  const B = (id, area, title, mins, drills, extra) => Object.assign({ id, area, title, mins, drills }, extra || {});

  // ---------- check-in ----------
  function readiness(c) {
    if (!c) return null;
    const v = (Number(c.sleep) + Number(c.energy) + (10 - Number(c.soreness))) / 3;
    return Math.round(v * 10) / 10;
  }
  function readinessLevel(r) {
    if (r == null) return null;
    if (r < 4.5) return { key: "easy", label: "Easy day", note: "Low scores: speed work is off, gym becomes mobility plus light sets, golf volume drops about 30%." };
    if (r < 6.5) return { key: "steady", label: "Steady day", note: "Middling scores: no speed work today, and leave 2 extra reps in the tank in the gym." };
    return { key: "go", label: "Full go", note: "Good scores: train as planned." };
  }
  // Recovery rule: two easy days in a row make the next day light, unless today's check-in is a full go.
  function dayLevel(s, date) {
    const today = readinessLevel(readiness(s.checkins[date]));
    const r1 = readiness(s.checkins[addDays(date, -1)]), r2 = readiness(s.checkins[addDays(date, -2)]);
    if (r1 != null && r2 != null && r1 < 4.5 && r2 < 4.5 && !(today && today.key === "go"))
      return { key: "easy", label: "Light day", note: "Two easy days in a row, so today is light automatically: no speed work, mobility instead of heavy gym, less golf volume.", auto: true };
    return today;
  }

  // ---------- the day's session ----------
  const NAMES = { wedges: "Wedges", irons: "Irons", long: "Long game", strike: "Strike + low point", putting: "Putting", short: "Chipping & pitching" };
  const WHERE = { strike: "range", putting: "green", short: null, wedges: "range", irons: "range", long: "range" };


  // ---------- bad-weather swap ----------
  const OUTDOOR = ["strike", "putting", "short", "wedges", "irons", "long", "course"];
  const weatherPlace = s => (s.weather && s.weather.place) || G.WEATHER.place;
  const weatherLimits = s => ({ ...G.WEATHER.limits, ...((s.weather && s.weather.limits) || {}) });
  function indoorSwap(s, date, sess) {
    const sw = s.swaps && s.swaps[date];
    if (!sw || !sw.on) return sess;
    let changed = 0;
    const blocks = sess.blocks.map(b => {
      if (!OUTDOOR.includes(b.area)) return b;
      changed++;
      const mins = Math.min(b.mins, 30);   // indoor work is shorter: quality over volume
      if (b.area === "course") return { ...b, title: "Course plan and imagery (indoors)", mins: 20, drills: ["decade", "imagery"], swapped: true };
      const drills = pick([b.area], mins, "both", date + "in" + b.id, "home");
      return { ...b, title: `${b.title} (indoors)`, mins, drills: drills.length ? drills : ["imagery"], swapped: true };
    });
    return changed ? finish({ ...sess, blocks, swapped: true }) : sess;
  }

  // ---------- tournaments ----------
  function eventList(s) {
    return Object.entries(s.events || {}).filter(([, e]) => e && !e.deleted && e.date && e.name)
      .map(([id, e]) => ({ id, ...e, days: Math.min(4, Math.max(1, Number(e.days) || 1)), priority: G.TAPER[e.priority] ? e.priority : "B" }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const eventEnd = e => addDays(e.date, e.days - 1);
  // What a date means for tournaments: an event day, the prep day, a taper day, or the day after.
  function eventContext(s, date) {
    const list = eventList(s);
    for (const e of list) if (date >= e.date && date <= eventEnd(e)) return { kind: "event", ev: e, dayNo: diffDays(e.date, date) + 1 };
    for (const e of list) if (addDays(e.date, -1) === date) return { kind: "prep", ev: e, daysTo: 1 };
    for (const e of list) {
      const T = G.TAPER[e.priority], to = diffDays(date, e.date);
      if (to >= 2 && to <= T.days) {
        let factor = 1;   // steps run from furthest out to closest: [[8, 0.75], [2, 0.5]] = days 8-14 at 75%, days 2-7 at 50%
        for (const [from, f] of T.steps) if (to >= from) { factor = f; break; }
        if (factor < 1) return { kind: "taper", ev: e, daysTo: to, factor };
      }
    }
    for (const e of list) if (addDays(eventEnd(e), 1) === date) return { kind: "after", ev: e };
    return null;
  }
  function nextEvent(s, date) { return eventList(s).find(e => eventEnd(e) >= date) || null; }

  const GOLF_AREAS = ["strike", "putting", "short", "wedges", "irons", "long", "course"];
  function session(s, date) {
    s = normState(s);
    const sess0 = buildSession(s, date);
    if (sess0.preStart) return sess0;
    const ctx = eventContext(s, date);
    const sess = ctx && ctx.kind === "event" ? sess0 : indoorSwap(s, date, sess0);
    if (!ctx) return sess;
    const e = ctx.ev, T = G.TAPER[e.priority];
    if (ctx.kind === "event") {
      // Night shift on a tournament day still gets the tournament plan, with a warning.
      const blocks = [
        B("ev-warm", "mental", "Warm-up", 60, ["warmup"], { note: "Arrive about an hour early." }),
        B("ev-play", "course", e.days > 1 ? `Round ${ctx.dayNo} of ${e.days}` : "Tournament round", 240, ["ev-round"]),
        B("ev-after", "mental", "After the round", 10, ["reflect"], { note: "Log the round in Play, Rounds. If you play again tomorrow, 10–15 minutes of putting at most, then rest." }),
      ];
      return finish({ ...sess, title: `Tournament · ${e.name}`, blocks, event: { ...ctx, warn: sess.type === "night" || sess.type === "work" ? "Your roster has you working today." : "" } });
    }
    if (ctx.kind === "prep") {
      const light = sess.type === "work" || sess.type === "night";
      const blocks = light
        ? [B("pr-putt", "putting", "Putting feel", 15, ["feel-short"]), B("pr-img", "mental", "See the first tee shot", 10, ["imagery"])]
        : [B("pr-course", "course", "Practice round or course walk", 120, ["prac-round"], { note: "Not on site? Walk through the course on a map and plan each tee shot." }),
           B("pr-feel", "short", "Feel session", 30, ["feel-short"]),
           B("pr-mob", "mobility", "Mobility", 10, ["k-flow"]),
           B("pr-img", "mental", "Imagery", 10, ["imagery"])];
      return finish({ ...sess, title: `Tournament prep · ${e.name} tomorrow`, blocks, event: ctx });
    }
    if (ctx.kind === "after") {
      const blocks = sess.blocks.filter(b => !["gym", "home", "speed"].includes(b.area)).map(b => GOLF_AREAS.includes(b.area) ? { ...b, mins: Math.max(10, Math.round(b.mins * 0.5)) } : b);
      return finish({ ...sess, title: "Recovery day after the event", blocks, event: ctx });
    }
    // Taper: less volume, same intensity and frequency (speed work stays as it is).
    const blocks = sess.blocks.map(b => {
      if (GOLF_AREAS.includes(b.area)) return { ...b, mins: Math.max(10, Math.round(b.mins * ctx.factor)) };
      if (b.area === "gym" || b.area === "home") return { ...b, mins: Math.max(15, Math.round(b.mins * ctx.factor)), dose: `Taper: same weights and speed as last week, about ${Math.round((1 - ctx.factor) * 100)}% fewer sets` };
      return b;
    });
    return finish({ ...sess, blocks, taper: { ...ctx, label: T.label } });
  }

  function buildSession(s, date) {
    const pd = progDay(s, date);
    const type = dayType(s, date);
    if (!s.profile.start || pd < 0) return { preStart: true, date, type, blocks: [] };
    const w = Math.floor(pd / 7);
    const b = blockOf(w), wib = weekInBlock(w);
    const phase = phaseFor(s, w);
    const level = dayLevel(s, date);
    const seed = `${date}`;
    const blocks = [];
    const base = { date, type, week: w, blockNo: b, weekInBlock: wib, phase, block: blockName(w), level, kiranWeek: kiranWeek(s, w) };

    const planned = G.PLANNED && G.PLANNED[date];
    if (planned) {
      for (const [id, area, title, mins, drills, note] of planned.blocks) blocks.push(B(id, area, title, mins, drills, note ? { note } : null));
      return finish({ ...base, planned: true, title: planned.title, blocks });
    }
    if (type === "night") {
      // Nights come in runs. Night 1: you're still on a normal body clock, so a short range hour early on.
      // Later nights: it depends on how you slept. Wrecked = sleep only; some energy = an optional short session.
      let n = 1; while (n < 14 && dayType(s, addDays(date, -n)) === "night") n++;
      const night = { no: n, first: n === 1 };
      const rd = readiness(s.checkins[date]);
      const NOTE = "Done by early afternoon, eat properly, then nap before the shift. No gym or speed work on a night.";
      if (n === 1 && w > 0) {
        blocks.push(B("warm", "mobility", "Warm-up", 10, ["k-mob10"]));
        blocks.push(B("strike", "strike", "Strike: ball first", 20, ["line-drill"], { note: NOTE }));
        blocks.push(B("wedges", "wedges", "Wedges to the number", 15, ["callout"]));
        blocks.push(B("long", "long", "Driver fairways", 15, ["fairway-finder"]));
        return finish({ ...base, night, title: "First night · range hour", blocks });
      }
      if (n > 1 && rd != null && rd >= 4.5 && w > 0) {
        // Twice a run (nights 3 and 6) the option is a short strength top-up: one short session a week holds most strength.
        const opt = { 2: "range", 3: "strength", 4: "short", 5: "holes", 6: "strength", 7: "range" }[n] || ["range", "short", "holes"][(n - 2) % 3];
        const o = { optional: true, note: "Only if you've energy. " + NOTE };
        if (opt === "range") { blocks.push(B("strike", "strike", "Range: strike", 20, ["line-drill"], o)); blocks.push(B("wedges", "wedges", "Wedges to the number", 15, ["callout"])); }
        if (opt === "short") { blocks.push(B("short", "short", "Up-and-down game", 25, ["par36"], o)); blocks.push(B("putting", "putting", "21 Around the World", 15, ["around21"])); }
        if (opt === "strength") blocks.push(B("gym", "gym", "Strength top-up", 25, ["g-trapbar", "g-dbbench", "g-row", "g-pallof"], { ...o, dose: "2 × 5–6, stop with 3 reps left. Rest 2 minutes.",
          note: "Keeps your strength ticking over through nights. Nothing to failure, no jumps or speed work. No gym? Do it at home: slam ball and band squats, presses and rows, same sets. " + NOTE }));
        if (opt === "holes") blocks.push(B("course", "course", "A few holes (6 is plenty)", 75, ["nine-qual"], { ...o, note: "Play 6 holes like a qualifier: full routine, hole everything out, count rushed shots. " + NOTE }));
        blocks.push(B("mind", "mental", "Breathing before your nap", 5, ["breath"]));
        return finish({ ...base, night, title: `Night ${n} · optional session`, blocks });
      }
      blocks.push(B("mob", "mobility", "Gentle mobility", 10, ["k-flow"], { note: n > 1 && rd == null
        ? "Sleep first. When you wake, do your check-in: if you've a bit of energy, a short optional session (range, chipping and putting, or a few holes) shows up here."
        : "Sleep comes first today. A 20–30 minute nap before the shift helps. No hard gym, speed or long practice." }));
      blocks.push(B("mind", "mental", "Breathing", 5, ["breath"]));
      return finish({ ...base, night, title: n > 1 ? `Night ${n} · recovery` : "Night shift · recovery", blocks });
    }

    if (w === 0) {
      const day = G.BASELINE[pd];
      blocks.push(B("mob", "mobility", "Mobility primer", 10, ["k-mob10"]));
      if (day.tests.length) blocks.push(B("tests", "test", day.title, day.tests.reduce((a, t) => a + byId[t].mins, 0), day.tests,
        { note: type === "work" && day.tests.some(t => byId[t].mins > 60) ? "Long test: do it on your next day off and mark this as missed with a reason." : null }));
      else blocks.push(B("rest", "mental", "Rest + breathing", 5, ["breath"]));
      return finish({ ...base, title: `Baseline · ${day.title}`, blocks });
    }

    const slots = weekSlots(s, weekStart(s, date));
    const gym = slots.gym[date];
    const lv = levels(s);
    const BL = G.BLOCKS[b];
    const defStage = b === 1 || (b === 2 && wib <= 2) ? "build" : "game";

    const fullGym = () => {
      const letter = slots.gymLetter[date] || "A";
      const list = phase.startsWith("kiran") ? G.GYM.K : phase === "maintenance" ? G.GYM.M : G.GYM[letter];
      if (level && level.key === "easy") return B("gym", "gym", "Gym: easy version", 30, ["k-flow", ...G.GYM[letter].slice(2, 5)], { dose: "1–2 easy sets each" });
      const title = phase.startsWith("kiran") ? "Gym: Coach speed circuit" : phase === "maintenance" ? "Gym: in-season maintenance" : phase === "deload" ? `Gym: session ${letter} (deload)` : `Gym: session ${letter}`;
      return B("gym", "gym", title, phase === "maintenance" ? 40 : phase === "deload" ? 40 : 60, list,
        { dose: dose(phase, w), phaseLabel: G.GYM_PHASES[phase].label, progression: !["deload", "off", "restart"].includes(phase) });
    };
    const homeGym = (mins) => {
      const short = mins < 30 || phase === "maintenance";
      const list = short ? G.HOME.short : G.HOME[(w + weekday(date)) % 2 ? "B" : "A"];
      const total = list.reduce((a, id) => a + byId[id].mins, 0);
      return B("home", "home", short ? "Home session: 15-minute version" : "Home session: slam ball + bands", total, list,
        { dose: phase === "deload" ? G.GYM_PHASES.deload.dose : "Power at max intent with full rest; band sets stop with 2–3 reps left" });
    };
    // Round stats: the area with the biggest gap to scratch gets about 10% more time (unless test levels already gave it more).
    const focus = roundFocus(s);
    const wm = (area, mins) => { const m = weightMins(lv, area, mins); return focus && focus.area === area && m <= mins ? Math.round(mins * 1.1) : m; };
    const golf = (area, mins, sfx, title) => B(area === "putting" ? "putt" : area, area, title || NAMES[area], wm(area, mins),
      pick([area], wm(area, mins), areaStage(lv, area, defStage), seed + sfx, WHERE[area]), focus && focus.area === area ? { roundFocus: focus.stat } : undefined);

    // Year-end break: no golf.
    if (b === 9) {
      blocks.push(B("mob", "mobility", "Mobility", 10, ["k-mob10"]));
      if (gym === "full" && type !== "rest") blocks.push(B("gym", "gym", "Light gym (optional)", 30, G.GYM.M.slice(2), { dose: G.GYM_PHASES.off.dose }));
      return finish({ ...base, title: "Year-end break · no golf", blocks });
    }

    // Testing + deload week.
    if (isTestWeek(w)) {
      const tests = slots.tests[date] || [];
      if (type !== "rest" && gym !== "home") blocks.push(B("mob", "mobility", "Mobility primer", 10, ["k-mob10"]));
      if (tests.length) blocks.push(B("tests", "test", "Tests", tests.reduce((a, t) => a + byId[t].mins, 0), tests));
      if (gym === "full") blocks.push(fullGym());
      if (gym === "home") blocks.push(homeGym(DAY_TYPES.work.mins));
      if (!blocks.length || (type === "rest")) blocks.push(B("mind", "mental", "Breathing", 5, ["breath"]));
      return finish({ ...base, title: tests.length ? "Testing week · tests" : type === "rest" ? "Testing week · rest" : "Testing week · deload", blocks });
    }

    const speedDay = slots.speed[date] && (!level || level.key === "go");
    let title;
    if (type === "rest") {
      title = "Rest day";
      blocks.push(B("mob", "mobility", "Hip flow", 10, ["k-flow"]), B("mind", "mental", "Breathing", 5, ["breath"]));
    } else if (type === "work") {
      title = gym === "home" ? "Work day · home session" : "Work day · short session";
      if (gym === "home") blocks.push(homeGym(DAY_TYPES.work.mins));
      else for (const a of slots.workFocus[date] || ["putting", "short"]) blocks.push(golf(a, 20, a, a === "strike" ? "Strike" : null));
    } else if (type === "short") {
      title = "Short day off";
      blocks.push(B("mob", "mobility", "Mobility primer", 10, ["k-mob10"]));
      if (gym === "full") { blocks.push(fullGym()); blocks.push(golf("putting", 20, "p")); }
      else {
        if (speedDay) blocks.push(B("speed", "speed", "Speed", 13, ["jump-prime", "speed-sticks"]));
        blocks.push(golf("strike", 25, "s", "Strike"));
        blocks.push(golf("putting", 25, "p"));
        blocks.push(golf("short", 20, "c"));
      }
    } else {
      const qual = slots.qualifier === date;
      title = qual ? "Day off · qualifier" : "Day off · full session";
      blocks.push(B("mob", "mobility", "Mobility primer", 10, ["k-mob10"]));
      if (qual && BL.primer) blocks.push(B("primer", "speed", "Pre-round primer", 15, ["primer"]));
      else if (speedDay) blocks.push(B("speed", "speed", "Speed", 13, ["jump-prime", "speed-sticks"]));
      if (qual) {
        blocks.push(B("warm", "mental", "Pre-round warm-up", 30, ["warmup"]));
        blocks.push(B("round", "course", "9-hole qualifier", 120, ["nine-qual", "decade", "reset"]));
        blocks.push(golf("putting", 20, "p"));
        blocks.push(golf("short", 20, "c"));
        blocks.push(B("reflect", "mental", "Reflection", 5, ["reflect"]));
      } else {
        const ball = BL.ball[(wib + weekday(date)) % BL.ball.length];
        const first = BL.weakest ? weakestArea(lv) : "strike";
        blocks.push(golf(first, 45, "s", first === "strike" ? "Strike + low point" : `${NAMES[first]} · weakest area`));
        if (ball !== first) blocks.push(golf(ball, 30, "b"));
        if (first !== "putting") blocks.push(golf("putting", 40, "p"));
        if (first !== "short") blocks.push(golf("short", 35, "c"));
        blocks.push(B("mental", "mental", `Mental: ${BL.skill}`, 15, [...BL.mental, "reset"].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3)));
      }
      if (gym === "full") blocks.push(fullGym());
    }
    return finish({ ...base, title, blocks });
  }

  function finish(sess) {
    if (sess.level && sess.level.key === "easy") {
      sess.blocks = sess.blocks.filter(b => b.area !== "speed").map(b =>
        ["strike", "putting", "short", "wedges", "irons", "long"].includes(b.area) ? { ...b, mins: Math.round(b.mins * 0.7) } : b);
    }
    sess.mins = sess.blocks.reduce((a, b) => a + b.mins, 0);
    return sess;
  }

  // Areas trained in a programme week (D1 rule: every core area at least 3 times).
  function coverage(s, date) {
    s = normState(s);
    const start = weekStart(s, date);
    const out = {};
    for (let i = 0; i < 7; i++) for (const b of session(s, addDays(start, i)).blocks) {
      const a = b.area === "home" || b.area === "gym" ? "gym" : b.area;
      out[a] = (out[a] || 0) + 1;
    }
    return out;
  }

  // ---------- logging helpers ----------
  const logKey = (date, drill) => `${date}|${drill}`;
  const blockKey = (date, block) => `${date}|${block}`;
  function blockStatus(s, date, blk) {
    const rec = s.blocks[blockKey(date, blk.id)];
    if (rec && rec.status) return rec.status;
    const done = blk.drills.filter(d => s.logs[logKey(date, d)] && s.logs[logKey(date, d)].done).length;
    if (!done) return null;
    return done >= blk.drills.length ? "done" : "partial";
  }
  function dayStatus(s, date) {
    const sess = session(s, date);
    if (sess.preStart || !sess.blocks.length) return null;
    const st = sess.blocks.map(b => blockStatus(s, date, b));
    if (st.every(x => x === "done")) return "done";
    if (st.some(x => x === "done" || x === "partial")) return "partial";
    if (st.some(x => x === "missed")) return "missed";
    return null;
  }
  // Missed key work from the last 3 days that still needs doing (wrecked/sore ease off instead).
  function carryOvers(s, today) {
    s = normState(s);
    const out = [];
    for (let i = 1; i <= 3; i++) {
      const d = addDays(today, -i);
      const sess = session(s, d);
      for (const b of sess.blocks) {
        const rec = s.blocks[blockKey(d, b.id)];
        if (rec && (rec.status === "missed" || rec.status === "partial") && CARRY.has(rec.reason) && !rec.madeUp
          && (!["mobility", "mental", "test"].includes(b.area) || (b.area === "test" && rec.reason === "weather"))) out.push({ date: d, block: b, reason: rec.reason });
      }
    }
    return out;
  }
  function history(s, drillId) {
    return Object.entries(s.logs)
      .filter(([k, v]) => k.endsWith("|" + drillId) && v && v.score !== "" && v.score != null)
      .map(([k, v]) => ({ date: k.split("|")[0], score: Number(v.score) }))
      .filter(x => !Number.isNaN(x.score))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  function completion(s, today, days = 28) {
    let planned = 0, done = 0;
    for (let i = 1; i <= days; i++) {
      const d = addDays(today, -i);
      const sess = session(s, d);
      if (sess.preStart) continue;
      for (const b of sess.blocks) { planned++; const st = blockStatus(s, d, b); if (st === "done") done++; else if (st === "partial") done += 0.5; }
    }
    return planned ? Math.round((done / planned) * 100) : null;
  }



  // ---------- rounds ----------
  const num = v => (v === "" || v == null || Number.isNaN(Number(v))) ? null : Number(v);
  function roundList(s) {
    return Object.entries(s.rounds || {}).filter(([, r]) => r && !r.deleted && r.date && num(r.score) != null)
      .map(([id, r]) => ({ id, ...r })).sort((a, b) => b.date.localeCompare(a.date) || (b.t || 0) - (a.t || 0));
  }
  // One round as per-18 numbers (9-hole rounds count double for totals; percentages stay as they are).
  function roundNumbers(r) {
    const k = Number(r.holes) === 9 ? 2 : 1;
    const pct = (a, b) => (num(a) != null && num(b)) ? Math.round(num(a) / num(b) * 100) : null;
    const per = v => num(v) == null ? null : num(v) * k;
    return {
      vsPar: num(r.par) != null ? (num(r.score) - num(r.par)) * k : null,
      fir: pct(r.fir, r.firOf), gir: num(r.gir) != null ? Math.round(num(r.gir) / (Number(r.holes) === 9 ? 9 : 18) * 100) : null,
      putts: per(r.putts), upd: pct(r.upd, r.updOf), sand: pct(r.sand, r.sandOf),
      pen: per(r.pen), threeP: per(r.threeP), doubles: per(r.doubles), rushed: per(r.rushed), routine: num(r.routine),
    };
  }
  function roundStats(s, n = 5) {
    const list = roundList(s).slice(0, n);
    const keys = ["vsPar", "fir", "gir", "putts", "upd", "sand", "pen", "threeP", "doubles", "rushed", "routine"];
    const avg = {};
    for (const k of keys) {
      const v = list.map(r => roundNumbers(r)[k]).filter(x => x != null);
      avg[k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
    }
    return { count: list.length, avg };
  }
  // Biggest gap to scratch over your last 5 rounds (needs 3). Gaps are relative, so a % stat and a count compare fairly.
  function roundFocus(s) {
    const st = roundStats(s, 5);
    if (st.count < 3) return null;
    const sl = strokesLost(s, 5);
    if (sl && sl.count >= 3) {
      const cats = ["tee", "approach", "short", "putting", "penalties"].map(k => [k, sl[k]]).sort((x, y) => y[1] - x[1]);
      if (cats[0][1] >= 0.5) return { stat: cats[0][0], sg: true, lost: cats[0][1], area: SG_AREA[cats[0][0]] };
    }
    let best = null;
    for (const [k, b] of Object.entries(G.ROUND_BENCH)) {
      const v = st.avg[k];
      if (v == null || b.scratch == null) continue;
      const gap = b.better === "high" ? (b.scratch - v) / b.scratch : (v - b.scratch) / Math.max(b.scratch, 1);
      if (gap > 0.05 && (!best || gap > best.gap)) best = { stat: k, gap: Math.round(gap * 100) / 100, you: v, scratch: b.scratch, area: G.ROUND_AREA[k] };
    }
    return best;
  }


  // ---------- yardages ----------
  function carries(s) {
    const c = (s.profile.equipment && s.profile.equipment.clubs) || {};
    return G.CLUBS.map(club => ({ club, carry: Number(c[club]) || null })).filter(x => x.carry);
  }
  const WIDE = ["Driver", "3-wood", "Hybrid", "PW", "GW", "SW", "LW"];
  function gaps(list) {
    const out = [];
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1], gap = a.carry - b.carry;
      const [lo, hi] = WIDE.includes(a.club) || WIDE.includes(b.club) ? G.YARDS.gapWedge : G.YARDS.gapIron;
      out.push({ from: a.club, to: b.club, gap, flag: gap <= 0 ? "overlap" : gap < lo ? "tight" : gap > hi ? "wide" : "" });
    }
    return out;
  }
  // How far a shot plays: wind along the line (km/h; dir "into" | "help" | "cross" | "none") and temperature (°C).
  function playsLike(dist, { windKmh = 0, dir = "none", tempC = null } = {}) {
    const mph = windKmh / 1.609;
    let d = dist;
    if (dir === "into") d *= 1 + G.YARDS.headPerMph * mph;
    else if (dir === "help") d *= 1 - G.YARDS.tailPerMph * mph;
    if (tempC != null) d -= ((tempC * 9 / 5 + 32) - 75) / 10 * G.YARDS.tempPer10F;   // cold plays longer
    return Math.round(d);
  }
  // The club whose carry is closest to the playing distance, preferring one that gets there.
  function pickClub(list, target) {
    if (!list.length) return null;
    const sorted = list.slice().sort((a, b) => a.carry - b.carry);
    const reach = sorted.find(x => x.carry >= target - 3);
    const best = reach || sorted[sorted.length - 1];
    const i = sorted.indexOf(best);
    return { club: best.club, carry: best.carry, short: !reach, down: sorted[i - 1] || null, up: sorted[i + 1] || null };
  }


  // ---------- strokes lost against scratch (estimate) ----------
  // Uses only scorecard stats, so it's an estimate. The parts add up exactly to your score against scratch (par):
  // putting = your putts − scratch putts; penalties = one shot each; the rest is split between long game and short game
  // by how far your greens and up-and-down rates trail scratch (long game split again into tee and approach).
  function strokesLost(s, n = 5) {
    const B = G.ROUND_BENCH;
    const rs = roundList(s).map(roundNumbers).filter(r => r.vsPar != null && r.putts != null).slice(0, n);
    if (!rs.length) return null;
    const avg = k => { const v = rs.map(r => r[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const total = avg("vsPar"), putts = avg("putts");
    const putting = putts - B.putts.scratch;
    const penalties = avg("pen") || 0;
    const rest = total - putting - penalties;
    const gir = avg("gir"), upd = avg("upd"), fir = avg("fir");
    const gLong = gir == null ? null : Math.max(0, (B.gir.scratch - gir) / B.gir.scratch);
    const gShort = upd == null ? null : Math.max(0, (B.upd.scratch - upd) / B.upd.scratch);
    let longShare = 0.5;
    if (gLong != null && gShort != null && gLong + gShort > 0) longShare = gLong / (gLong + gShort);
    else if (gLong != null && gShort == null) longShare = 1;
    else if (gShort != null && gLong == null) longShare = 0;
    const long = rest * longShare, short = rest - long;
    const gTee = fir == null ? 0 : Math.max(0, (B.fir.scratch - fir) / B.fir.scratch);
    const teeShare = gLong == null ? 0.5 : (gTee + gLong > 0 ? gTee / (gTee + gLong) : 0.5);
    const r1 = x => Math.round(x * 10) / 10;
    return { count: rs.length, total: r1(total), putting: r1(putting), penalties: r1(penalties), short: r1(short),
      tee: r1(long * teeShare), approach: r1(long * (1 - teeShare)), partial: gir == null || upd == null };
  }
  const SG_LABEL = { tee: "Off the tee", approach: "Approach shots", short: "Short game", putting: "Putting", penalties: "Penalties" };
  const SG_AREA = { tee: "long", approach: "irons", short: "short", putting: "putting", penalties: "course" };


  // ---------- coach view summary ----------
  // What a coach sees: programme position, this and last week, levels, test history, rounds, where shots go, events.
  // No check-in details, notes, videos, roster or account information.
  function coachSnapshot(s, today) {
    s = normState(s);
    if (!s.profile.start) return null;
    const w = weekIndex(s, today), sess = session(s, today);
    const wk = r => r && { from: r.from, to: r.to, pct: r.pct, done: r.done, partial: r.partial, missed: r.missed, upcoming: r.upcoming,
      minsDone: r.minsDone, minsPlanned: r.minsPlanned, reasons: r.reasons, areas: r.areas, tests: r.tests };
    const lv = levels(s);
    const tests = {};
    for (const d of G.DRILLS) if (d.area === "test" && d.score) { const h = history(s, d.id); if (h.length) tests[d.id] = { name: d.name, unit: d.score, better: d.better || "high", history: h.slice(-10) }; }
    return {
      v: 1, made: today,
      programme: { start: s.profile.start, week: w, blockNo: sess.blockNo, block: G.BLOCKS[sess.blockNo] ? G.BLOCKS[sess.blockNo].name : null,
        weekInBlock: sess.weekInBlock, testWeek: isTestWeek(w), gym: sess.phase && G.GYM_PHASES[sess.phase] ? G.GYM_PHASES[sess.phase].label : null,
        kiran: kiranStatus(s, today) },
      goals: (s.profile.goals || []).filter(g => typeof g === "string" ? g.trim() : g),
      thisWeek: wk(weekReview(s, today, today)),
      lastWeek: w > 0 ? wk(weekReview(s, addDays(weekStart(s, today), -7), today)) : null,
      consistency: { d7: completion(s, today, 7), d28: completion(s, today, 28) },
      levels: G.LEVELS.map(L => ({ label: L.label, level: lv[L.area].level, last: lv[L.area].last, next: lv[L.area].next, better: L.better })),
      tests,
      handicap: { history: handicapList(s).slice(-12), goal: s.hcpGoal.value },
      rounds: roundList(s).slice(0, 10).map(r => ({ date: r.date, course: r.course || "", holes: r.holes, score: r.score, par: r.par, n: roundNumbers(r) })),
      strokes: strokesLost(s, 5),
      events: eventList(s).filter(e => addDays(e.date, e.days - 1) >= today).slice(0, 5).map(e => ({ name: e.name, date: e.date, days: e.days, kind: G.TAPER[e.priority].label })),
    };
  }


  // ---------- personal bests and streaks ----------
  function betterOf(drillId) {
    const L = G.LEVELS.find(x => x.test === drillId), d = byId[drillId];
    return (L && L.better) || (d && d.better) || "high";
  }
  // Best score before a date, and whether the score logged on that date beats it.
  function personalBest(s, drillId, date) {
    const h = history(s, drillId), low = betterOf(drillId) === "low";
    if (!h.length) return null;
    const pick = list => list.reduce((b, x) => (b == null || (low ? x.score < b.score : x.score > b.score)) ? x : b, null);
    const best = pick(h);
    if (!date) return { best };
    const today = h.find(x => x.date === date), earlier = pick(h.filter(x => x.date < date));
    const isNew = !!(today && earlier && (low ? today.score < earlier.score : today.score > earlier.score));
    return { best, isNew, prev: earlier, score: today ? today.score : null };
  }
  function streaks(s, today) {
    s = normState(s);
    if (!s.profile.start) return { d1Weeks: 0, logDays: 0 };
    // D1 weeks: finished programme weeks in a row (most recent first) where every core area planned got 3+ sessions.
    let d1Weeks = 0;
    for (let w = weekIndex(s, today) - 1; w >= 1; w--) {
      const r = weekReview(s, addDays(s.profile.start, w * 7), today);
      const core = ["strike", "putting", "short", "gym"].filter(a => r.areas[a] && r.areas[a].planned >= 3);
      if (isTestWeek(w) || !core.length) continue;   // testing weeks and break weeks neither count nor break it
      if (core.some(a => r.areas[a].done < 3)) break;
      d1Weeks++;
    }
    // Days in a row with training logged (today counts once something is logged; rest days don't break it).
    let logDays = 0;
    const logged = d => Object.entries(s.logs).some(([k, v]) => k.startsWith(d + "|") && v && v.done)
      || Object.entries(s.blocks).some(([k, v]) => k.startsWith(d + "|") && v && (v.status === "done" || v.status === "partial"));
    let d = logged(today) ? today : addDays(today, -1);
    for (let i = 0; i < 400; i++) {
      if (progDay(s, d) < 0) break;
      if (logged(d)) logDays++;
      else if (dayType(s, d) !== "rest") break;
      d = addDays(d, -1);
    }
    return { d1Weeks, logDays };
  }


  // ---------- guided session ----------
  // A block as timed steps: each drill gets its share of the block's minutes (at least 2 minutes).
  function guideSteps(blk) {
    const ds = blk.drills.map(id => byId[id]).filter(Boolean);
    if (!ds.length) return [];
    const total = ds.reduce((a, d) => a + (d.mins || 5), 0) || 1;
    return ds.map(d => ({ id: d.id, name: d.name, how: d.how || "", score: d.score || null,
      secs: Math.max(120, Math.round((d.mins || 5) / total * blk.mins) * 60), gym: blk.area === "gym" || blk.area === "home" }));
  }


  // ---------- where each block happens ----------
  const VENUES = { range: "Range", sim: "Sim bay", putt: "Putting green", chip: "Chipping green", course: "Course", gym: "Gym", home: "Home", any: "Anywhere" };
  function venueOf(d) {
    if (!d) return "any";
    if (/^sim-/.test(d.id)) return "sim";
    const w = d.where || "any";
    if (w === "green") return d.area === "putting" || ["t-putt", "t-lag", "quiet-eye"].includes(d.id) ? "putt" : "chip";
    return { range: "range", course: "course", gym: "gym", home: "home" }[w] || "any";
  }
  function blockVenue(blk) {
    const n = {};
    for (const id of blk.drills) { const v = venueOf(byId[id]); if (v !== "any") n[v] = (n[v] || 0) + 1; }
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    return top || "any";
  }
  function dayVenues(sess) {
    const out = [];
    for (const b of sess.blocks) { const v = blockVenue(b); if (v !== "any" && !out.includes(v)) out.push(v); }
    return out;
  }

  // ---------- calendar reminders ----------
  // Reminders become calendar events with alerts, so the phone's calendar fires them even when Golf Buddy is closed.
  const REMIND_DEFAULT = { checkin: "08:00", session: "10:00", review: "19:00", on: { checkin: true, session: true, review: true, round: true } };
  const hhmm = m => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
  const mins = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
  function reminderEvents(s, from, days = 14) {
    s = normState(s);
    const R = { ...REMIND_DEFAULT, ...(s.reminders || {}), on: { ...REMIND_DEFAULT.on, ...((s.reminders || {}).on || {}) } };
    const out = [];
    for (let i = 0; i < days; i++) {
      const d = addDays(from, i), sess = session(s, d);
      if (sess.preStart) continue;
      const rs = rosterShift(s, d), times = s.roster && s.roster.times && s.roster.times[d];
      const prevNight = dayType(s, addDays(d, -1)) === "night";
      const ctx = eventContext(s, d);
      // Check-in: normal mornings; mid-afternoon after a night or on a night-shift day; an hour before an early shift.
      if (R.on.checkin) {
        let t = R.checkin;
        if (sess.type === "night" || prevNight) t = "14:30";
        else if (times && mins(times[0]) < mins(R.checkin) + 30) t = hhmm(mins(times[0]) - 75);
        out.push({ uid: `${d}-checkin`, date: d, start: t, mins: 5, title: "Golf Buddy: morning check-in", desc: "Sleep, soreness and energy. Takes 20 seconds and sets today's session.", alarm: 0 });
      }
      // Session: days off and short days at your session time; work days after the shift; never on nights or rest days.
      if (R.on.session && sess.blocks.length && !["night", "rest"].includes(sess.type) && !(ctx && ctx.kind === "event")) {
        let t = R.session;
        if (sess.type === "work") t = times ? hhmm(mins(times[1]) + 45) : "19:00";
        const list = sess.blocks.map(b => `${b.title} (${b.mins} min)`).join(", ");
        out.push({ uid: `${d}-session`, date: d, start: t, mins: Math.max(15, sess.mins), title: `Golf Buddy: ${(t2 => t2.charAt(0).toUpperCase() + t2.slice(1))(sess.title.split(" · ").pop())}`,
          desc: `${list}.${rs && rs.code ? ` Roster: ${rs.label}${rs.time ? " " + rs.time : ""}.` : ""} Open Golf Buddy and tap Start on each block.`, alarm: 30 });
      }
      // Tournament: log the round that evening.
      if (R.on.round && ctx && ctx.kind === "event")
        out.push({ uid: `${d}-round`, date: d, start: "19:30", mins: 10, title: `Golf Buddy: log your ${ctx.ev.name} round`, desc: "Score, fairways, greens, putts, up-and-downs and rushed shots, while you remember them.", alarm: 0 });
      // Sunday evening: weekly review.
      if (R.on.review && weekday(d) === 6 && sess.type !== "night")
        out.push({ uid: `${d}-review`, date: d, start: R.review, mins: 10, title: "Golf Buddy: weekly review", desc: "Stats tab: what you did, what you missed and what next week holds.", alarm: 0 });
    }
    return out;
  }
  function toICS(events, stamp) {
    const esc2 = v => String(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const fold = line => { const parts = []; while (line.length > 74) { parts.push(line.slice(0, 74)); line = " " + line.slice(74); } parts.push(line); return parts.join("\r\n"); };
    const dt = (d, t) => d.replace(/-/g, "") + "T" + t.replace(":", "") + "00";
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Golf Buddy//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Golf Buddy"];
    for (const e of events) {
      const endMin = mins(e.start) + e.mins, endDate = endMin >= 1440 ? addDays(e.date, 1) : e.date;
      lines.push("BEGIN:VEVENT", `UID:${e.uid}@golfbuddy`, `DTSTAMP:${stamp}`, `DTSTART:${dt(e.date, e.start)}`, `DTEND:${dt(endDate, hhmm(endMin))}`,
        `SUMMARY:${esc2(e.title)}`, `DESCRIPTION:${esc2(e.desc)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc2(e.title)}`,
        `TRIGGER:-PT${e.alarm}M`, "END:VALARM", "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
  }


  // ---------- handicap index (World Handicap System) ----------
  // Plus handicaps ("+1.2") are stored as negative numbers; 54.0 is the WHS maximum.
  function parseIndex(v) {
    const t = String(v || "").trim().replace(",", ".");
    if (!/^\+?\d{1,2}(\.\d)?$/.test(t)) return null;
    const n = Number(t.replace("+", "")) * (t.startsWith("+") ? -1 : 1);
    return n >= -10 && n <= 54 ? Math.round(n * 10) / 10 : null;
  }
  const showIndex = n => n == null ? "" : n < 0 ? `+${Math.abs(n).toFixed(1)}` : n.toFixed(1);
  function handicapList(s) {
    return Object.entries(s.handicaps || {}).filter(([, h]) => h && !h.deleted && h.date && typeof h.index === "number")
      .map(([id, h]) => ({ id, date: h.date, index: h.index })).sort((a, b) => a.date.localeCompare(b.date));
  }

  // ---------- weekly review ----------
  // One programme week: what was planned, what got done, why things were missed, and what comes next.
  const D1_AREAS = ["strike", "putting", "short", "gym"];
  function weekReview(s, date, today) {
    s = normState(s);
    const from = weekStart(s, date), to = addDays(from, 6);
    const r = { from, to, week: weekIndex(s, from), planned: 0, done: 0, partial: 0, missed: 0, open: 0, upcoming: 0,
      minsPlanned: 0, minsDone: 0, reasons: {}, areas: {}, days: [], tests: [], readiness: null, nights: 0, workDays: 0 };
    const reads = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(from, i);
      const sess = session(s, d);
      if (sess.preStart) continue;
      if (sess.type === "night") r.nights++;
      if (sess.type === "work") r.workDays++;
      const rd = readiness(s.checkins[d]);
      if (rd != null) reads.push(rd);
      for (const b of sess.blocks) {
        const a = b.area === "home" ? "gym" : b.area;
        r.areas[a] = r.areas[a] || { planned: 0, done: 0 };
        r.areas[a].planned++;
        r.planned++;
        r.minsPlanned += b.mins || 0;
        if (d > today) { r.upcoming++; continue; }
        const st = blockStatus(s, d, b);
        const rec = s.blocks[blockKey(d, b.id)];
        if (st === "done") { r.done++; r.minsDone += b.mins || 0; r.areas[a].done++; }
        else if (st === "partial") { r.partial++; r.minsDone += Math.round((b.mins || 0) / 2); r.areas[a].done += 0.5; }
        else if (st === "missed") r.missed++;
        else r.open++;
        if (rec && rec.reason && (st === "missed" || st === "partial")) r.reasons[rec.reason] = (r.reasons[rec.reason] || 0) + 1;
      }
      r.days.push({ date: d, type: sess.type, status: d > today ? "upcoming" : dayStatus(s, d) });
    }
    r.readiness = reads.length ? Math.round(reads.reduce((a, b) => a + b, 0) / reads.length * 10) / 10 : null;
    const past = r.planned - r.upcoming;
    r.pct = past ? Math.round(((r.done + r.partial / 2) / past) * 100) : null;
    // Tests logged this week, with the change from the previous result.
    for (const L of G.LEVELS) {
      const h = history(s, L.test);
      h.forEach((x, i) => {
        if (x.date < from || x.date > to) return;
        const prev = i ? h[i - 1].score : null;
        const better = prev == null ? null : (L.better === "low" ? x.score < prev : x.score > prev);
        r.tests.push({ test: L.test, label: L.label, score: x.score, prev, better, same: prev === x.score });
      });
    }
    // D1 rule: strike, putting, short game and gym at least 3 times a week.
    r.lowAreas = D1_AREAS.filter(a => r.areas[a] && r.areas[a].done < 3 && r.upcoming === 0);
    const lv = levels(s);
    r.weakest = Object.values(lv).some(x => x.level != null) ? weakestArea(lv) : null;   // only once something is tested
    const nextDate = addDays(to, 1);
    r.next = { date: nextDate, session: session(s, nextDate), tests: isTestWeek(weekIndex(s, nextDate)) ? weekTests(weekIndex(s, nextDate)) : [] };
    return r;
  }

  const api = {
    iso, parse, addDays, diffDays, weekday, mondayOf, DAY_TYPES, TYPE_ORDER, REASONS, CARRY,
    blankState, normState, mergeStates, fingerprint, typeSource, rosterType, rosterShift, cleanFeed, SHIFT_LABEL,
    progDay, weekIndex, weekStart, dayType, gymPhase, blockName, weekSlots, blockOf, weekInBlock, isTestWeek, levels, areaLevel, weakestArea, weekTests,
    VENUES, venueOf, blockVenue, dayVenues,
    readiness, readinessLevel, session, coverage, strokesLost, SG_LABEL, coachSnapshot, personalBest, streaks, betterOf, guideSteps, reminderEvents, toICS, REMIND_DEFAULT, parseIndex, showIndex, handicapList, carries, gaps, playsLike, pickClub, kiranWeek, kiranStatus, weatherPlace, weatherLimits, OUTDOOR, eventList, eventContext, nextEvent, weekReview, roundList, roundNumbers, roundStats, roundFocus, logKey, blockKey, blockStatus, dayStatus, carryOvers, history, completion, byId,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBPlan = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
