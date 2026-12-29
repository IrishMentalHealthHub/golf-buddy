// Golf Buddy — missions: every drill as an exact, rep-by-rep script with a target to beat.
// A mission: { objective, setup[], mode, reps[] | next(), score(results), unit, better }.
// Rep inputs: "yes" (success / miss), "zone" (pick a band with points), "ft" (feet from target), "num" (a number),
// "set" (reps + kg for gym), "done" (do it, tap next). Pure: Node-testable.
(function (root) {
  const G = root.GBData || (typeof require !== "undefined" ? require("./data.js") : null);

  // ---- small helpers ----
  const seeded = seed => { let h = 2166136261; for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; };
  const shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const yes = (label, d, ok = "Yes", no = "No") => ({ label, do: d, input: "yes", ok, no });
  const ft = (label, d) => ({ label, do: d, input: "ft" });
  const num = (label, d, unit) => ({ label, do: d, input: "num", unit });
  const done = (label, d) => ({ label, do: d, input: "done" });
  const zone = (label, d, opts) => ({ label, do: d, input: "zone", opts });
  const Z42 = [{ t: "Inside 4 ft", v: 2 }, { t: "Inside 8 ft", v: 1 }, { t: "Outside 8 ft", v: 0 }];
  const Z126 = [{ t: "Inside 6 ft", v: 2 }, { t: "Inside 12 ft", v: 1 }, { t: "Outside 12 ft", v: 0 }];
  const sum = r => r.reduce((a, x) => a + (typeof x.v === "number" ? x.v : 0), 0);
  const made = r => r.filter(x => x.v === 1).length;
  const pct = (r, n) => Math.round(made(r) / n * 100);
  const avg = r => { const v = r.filter(x => typeof x.v === "number"); return v.length ? Math.round(v.reduce((a, x) => a + x.v, 0) / v.length * 10) / 10 : null; };
  const best = r => { const v = r.filter(x => typeof x.v === "number").map(x => x.v); return v.length ? Math.max(...v) : null; };
  const WINDOWS = ["High draw", "High straight", "High cut", "Mid draw", "Mid straight", "Mid cut", "Low draw", "Low straight", "Low cut"];
  const spots = n => ["straight uphill", "straight downhill", "left-to-right", "right-to-left", "uphill left-to-right", "downhill right-to-left", "flat"][n % 7];

  // ---- scripts for each drill ----
  const S = {};
  S["line-drill"] = () => ({ objective: "Ball first, turf after: every strike on or past the line.", setup: ["Draw a line on the mat or scratch the turf, about an inch in front of where the ball sits.", "8-iron. Ball just behind the line. Half to three-quarter swings."],
    reps: [1, 2, 3].flatMap(s => [...Array(10)].map((_, b) => yes(`Set ${s}, ball ${b + 1} of 10`, "8-iron off the line. Turf contact on or past the line counts.", "On or past", "Behind"))), score: r => pct(r, 30) });
  S["laneway"] = () => ({ objective: "Every divot starts at the front edge of the ball line.", setup: ["Mark a lane on the turf with two clubs or a towel line.", "Wedge or short iron."],
    reps: [...[...Array(5)].map((_, i) => done(`Brush ${i + 1} of 5`, "No ball. Brush the turf on the target side of the line.")), ...[...Array(20)].map((_, i) => yes(`Ball ${i + 1} of 20`, "Strike. Divot starts in front of the line?", "In front", "Behind"))],
    score: r => pct(r.filter(x => x.input === "yes"), 20) });
  S["ground-diff"] = () => { const reps = []; for (const y of [10, 20, 30]) { for (let i = 1; i <= 3; i++) reps.push(zone(`${y} yd, crisp ${i} of 3`, "Clean strike, ball first.", Z42)); for (let i = 1; i <= 3; i++) reps.push(zone(`${y} yd, fat on purpose ${i} of 3`, "Hit 1–2 inches behind the ball deliberately.", Z42)); for (let i = 1; i <= 3; i++) reps.push(zone(`${y} yd, very fat ${i} of 3`, "Hit 3–4 inches behind on purpose. Feel the difference.", Z42)); }
    reps.push(zone("Final ball, 20 yd", "Your normal chip. This is the one that counts most.", Z42));
    return { objective: "Feel bad strikes so you know exactly where the good one is.", setup: ["Chipping green. Targets at 10, 20 and 30 yards.", "Score each ball by where it finishes."], reps, score: sum }; };
  S["face-diff"] = () => { const reps = []; for (const y of [40, 60, 80]) for (const [k, t] of [["middle", "Strike the middle of the face."], ["heel", "Strike the heel on purpose."], ["toe", "Strike the toe on purpose."]]) for (let i = 1; i <= 3; i++) reps.push(zone(`${y} yd, ${k} ${i} of 3`, t, Z126));
    reps.push(zone("Final ball, 60 yd", "Middle strike. Make it count.", Z126));
    return { objective: "Control strike location across the face.", setup: ["Pitching targets at 40, 60 and 80 yards.", "Foot spray or a dry-erase pen on the face helps you check."], reps, score: sum }; };
  S["strike-ladder"] = () => { const clubs = ["SW", "PW", "9-iron", "8-iron", "7-iron", "6-iron", "5-iron", "4-iron"];
    return { objective: "Climb the bag: pass 2 of 3 on the line with each club to move up.", setup: ["Line drill setup: a line an inch in front of the ball.", "Start with the sand wedge."], mode: "ladder",
      next: st => { const ci = st.level, n = st.inLevel; if (ci >= clubs.length) return null; return yes(`${clubs[ci]}, ball ${n + 1} of 3`, `${clubs[ci]} off the line. ${st.levelMakes} of 2 needed so far.`, "On or past", "Behind"); },
      rule: { per: 3, pass: 2, stopOnFail: true }, score: (r, st) => st.level }; };
  S["tiger-gate"] = () => ({ objective: "Start every putt on line through a gate just wider than the putter.", setup: ["Two tees just wider than the putter head, a ball's width in front of the ball.", "4 feet from the hole, straight putt."],
    reps: [...[...Array(20)].map((_, i) => yes(`Right hand only, putt ${i + 1} of 20`, "Right hand only. Through the gate without touching?", "Clean", "Touched")), ...[...Array(20)].map((_, i) => yes(`Both hands, putt ${i + 1} of 20`, "Both hands. Through the gate clean? (this half is your score)", "Clean", "Touched")), done("Finish", "5 lag putts from 30 feet to reset your pace.")],
    score: r => made(r.slice(20, 40)) });
  S["six5433"] = () => { const plan = [[6, "4–7 ft"], [5, "8–11 ft"], [4, "11–17 ft"], [3, "17–30 ft"]]; const reps = []; let n = 0; for (const [c, d] of plan) for (let i = 0; i < c; i++) reps.push(yes(`Putt ${++n} of 18: ${spots(n)}`, `${d}. New spot and a different break every putt.`, "Holed", "Missed"));
    return { objective: "Hole as many as you can: 18 putts, each from a new spot.", setup: ["Practice green with a mix of breaks.", "Full routine on every putt."], reps, score: made }; };
  S["coin"] = () => ({ objective: "Roll over the coin 10 times in as few putts as possible.", setup: ["Coin on the green 5 feet away, straight putt."], mode: "until", goal: 10,
    rep: i => yes(`Putt ${i}`, "Roll the ball over the coin.", "Over it", "Missed"), score: r => r.length });
  S["in-a-row"] = () => ({ objective: "Longest streak of 5-footers.", setup: ["5 feet, straight or gentle break. Full routine every putt."], mode: "streak", cap: 50,
    rep: i => yes(`Putt ${i}`, "5 ft. Streak resets on a miss.", "Holed", "Missed"), score: (r, st) => st.bestStreak });
  S["in-3ft"] = () => ({ objective: "Longest streak of 3-footers on the mat.", setup: ["Putting mat, or a glass on its side on carpet."], mode: "streak", cap: 60,
    rep: i => yes(`Putt ${i}`, "3 ft, full routine. Restart on a miss.", "Holed", "Missed"), score: (r, st) => st.bestStreak });
  S["lag-ladder"] = () => ({ objective: "Step back a yard after every lag inside 3 feet. How far can you get?", setup: ["Start 3 yards from the hole. A tee at each yard helps."], mode: "ladder",
    next: st => yes(`${3 + st.level} yards`, `Lag from ${3 + st.level} yards. Inside 3 feet to step back.`, "Inside 3 ft", "Outside"), rule: { per: 1, pass: 1, stopOnFail: true }, score: (r, st) => st.level ? 3 + st.level - 1 : 0 });
  S["lag35"] = () => { const tech = ["normal", "more wrist", "dead hands", "tight grip", "loose grip"];
    return { objective: "70% or more finishing inside 3 feet from 35 feet.", setup: ["35 feet from the hole.", "Change technique each putt so pace comes from feel."], reps: [...Array(10)].map((_, i) => yes(`Putt ${i + 1} of 10`, `35 ft, ${tech[i % 5]}.`, "Inside 3 ft", "Outside")), score: r => pct(r, 10) }; };
  S["read-check"] = () => ({ objective: "Read break properly: play more break than it looks.", setup: ["6-foot breaking putt. Lay a club along the low side of the hole."],
    reps: [...Array(10)].map((_, i) => zone(`Putt ${i + 1} of 10`, "6 ft, play high side.", [{ t: "Holed (+1)", v: 1 }, { t: "Missed high (0)", v: 0 }, { t: "Hit the club (−1)", v: -1 }])), score: sum });
  S["seal-deal"] = () => { const plan = [["Long", "30–40 ft"], ["Mid", "12–20 ft"], ["Short", "4–8 ft"]]; const reps = [];
    for (let h = 0; h < 18; h++) { const [k, d] = plan[Math.floor(h / 6)]; reps.push(num(`Hole ${h + 1} of 18`, `${k} putt, ${d}. Hole out. How many putts?`, "putts")); }
    return { objective: "A putting round: fewest total putts over 18 holes.", setup: ["Six long, six mid, six short putts. Hole out every one."], reps, score: sum, better: "low" }; };
  S["var-chip"] = () => ({ objective: "Up and down from 10 different spots. Never the same shot twice.", setup: ["Spread 10 balls round the green: different lies, lengths and slopes.", "Chip, then putt out."],
    reps: [...Array(10)].map((_, i) => yes(`Spot ${i + 1} of 10`, ["Tight lie, 10 yards", "Fluffy rough, 15 yards", "Uphill, short-sided", "Downhill to a long pin", "Fringe, 25 yards", "Bare lie, 8 yards", "Into the slope", "Over a bunker", "Long chip, 30 yards", "Your choice: hardest spot"][i] + ". Chip and putt out in 2?", "Up and down", "No")), score: made });
  S["traj-chip"] = () => { const reps = []; for (const y of [10, 20, 30]) for (const f of ["High", "Low", "Mid"]) reps.push(zone(`${y} yd, ${f.toLowerCase()} flight`, `${f} chip from ${y} yards.`, Z42)); reps.push(zone("Final ball, 20 yd", "Your preferred flight.", Z42));
    return { objective: "Control flight: high, low and mid from every distance.", setup: ["Chipping targets at 10, 20 and 30 yards."], reps, score: sum }; };
  S["chip-seal"] = () => ({ objective: "Climb the levels: three chips with 20 ft spread or less, then move back 5 yards.", setup: ["Start at 15 yards.", "Each set: one long, one short, one in between, all within 20 feet front to back."], mode: "ladder",
    next: st => st.tries >= 10 ? null : yes(`Level ${st.level + 1}, ${15 + st.level * 5} yards (set ${st.tries + 1} of 10)`, "Three chips: long, short, in between. Spread 20 ft or less?", "Passed", "Failed"),
    rule: { per: 1, pass: 1, stopOnFail: false, dropAfter: 3 }, score: (r, st) => st.maxLevel });
  S["par36"] = () => ({ objective: "18 up-and-downs, par 2 each. Beat your score against 36.", setup: ["6 easy, 6 medium, 6 hard spots round the green.", "Chip and putt out every hole."],
    reps: [...Array(18)].map((_, i) => num(`Hole ${i + 1} of 18`, `${["Easy", "Medium", "Hard"][Math.floor(i / 6)]} spot. Strokes to hole out?`, "strokes")), score: r => sum(r) - 36, better: "low" });
  S["t-upd"] = S["par36"];
  S["r120-warm"] = () => ({ objective: "Loosen up and find the middle of the face.", setup: ["Wedge and 8-iron. No targets yet."], reps: [...[...Array(6)].map((_, i) => done(`Wedge ${i + 1} of 6`, "Easy half-swing wedge, ball first.")), ...[...Array(4)].map((_, i) => done(`8-iron ${i + 1} of 4`, "Smooth three-quarter 8-iron."))], score: () => null });
  S["r120-wedge"] = () => ({ objective: "Wedges to the number: lowest average distance from the pin.", setup: ["Set the closest to the pin game to 40, 50, 60, 70, 80 and 90 yards."], reps: [40, 50, 60, 70, 80, 90].flatMap(y => [1, 2, 3, 4, 5].map(b => ft(`${y} yd, ball ${b} of 5`, `${y} yards, full routine.`))), score: avg, better: "low" });
  S["r120-iron"] = () => ({ objective: "Irons to the number: lowest average distance from the pin.", setup: ["Set the game to 100, 120, 140, 160 and 180 yards. Right club for each."], reps: [100, 120, 140, 160, 180].flatMap(y => [1, 2, 3, 4, 5].map(b => ft(`${y} yd, ball ${b} of 5`, `${y} yards, full routine.`))), score: avg, better: "low" });
  S["r120-green"] = () => ({ objective: "Get the long clubs up and onto the green.", setup: ["Green target at about 170 to 190 yards."], reps: ["5-iron", "4-iron", "Hybrid"].flatMap(c => [1, 2, 3, 4, 5].map(b => yes(`${c}, ball ${b} of 5`, `${c} at the green.`, "On the green", "Missed"))), score: made });
  S["r120-fw"] = () => ({ objective: "Find the fairway with the long clubs.", setup: ["Two markers about 30 yards apart as your fairway. About 80% effort."], reps: [["Driver", 10], ["Fairway wood", 8], ["Hybrid", 7]].flatMap(([c, n]) => [...Array(n)].map((_, b) => yes(`${c}, ball ${b + 1} of ${n}`, `${c}, full routine.`, "Fairway", "Missed"))), score: made });
  S["r120-finish"] = d => { const rnd = seeded(d + "fin"); const shots = ["Driver to the fairway", "Wedge to " + (40 + 10 * Math.floor(rnd() * 6)) + " yards", "Long iron at a green", "Hybrid to the fairway", "Iron to " + (100 + 20 * Math.floor(rnd() * 5)) + " yards"];
    return { objective: "One ball, one chance: play it like a round.", setup: ["Different club and target every ball. No do-overs."], reps: [...Array(15)].map((_, i) => yes(`Ball ${i + 1} of 15`, shots[i % 5] + ".", "Hit it", "Missed")), score: made }; };
  S["pitch-holes"] = () => { const Z = [{ t: "0–5 ft (9.5)", v: 9.5 }, { t: "5–10 ft (5.5)", v: 5.5 }, { t: "10–15 ft (3)", v: 3 }, { t: "15–25 ft (1.5)", v: 1.5 }, { t: "25+ ft (0.5)", v: 0.5 }, { t: "Missed green (−1.5)", v: -1.5 }];
    return { objective: "Score as many points as you can from 40 to 120 yards.", setup: ["Two balls from each distance."], reps: [40, 60, 80, 100, 120].flatMap(y => [1, 2].map(b => zone(`${y} yd, ball ${b} of 2`, `Pitch from ${y} yards.`, Z))), score: r => Math.round(sum(r) * 10) / 10 }; };
  S["assault"] = () => ({ objective: "Clear as many levels as you can with 10 balls. Golf Buddy's version: distances grow each level.", setup: ["Each level is four shots: a lag putt, a pitch, a chip and a short putt. All four must hit their target."], mode: "ladder",
    next: st => st.tries >= 10 ? null : yes(`Level ${st.level + 1} (ball ${st.tries + 1} of 10)`, `Lag ${30 + 3 * st.level} ft inside two putter lengths, pitch ${30 + 3 * st.level} yd inside 20 ft, chip ${15 + 2 * st.level} yd inside three club lengths, hole a ${3 + Math.floor(st.level / 3)} ft putt. All four?`, "Cleared", "Failed"),
    rule: { per: 1, pass: 1, stopOnFail: false }, score: (r, st) => st.maxLevel });
  S["donald30"] = () => ({ objective: "Lowest average distance from the pin.", setup: ["Rangefinder or yardage markers. Move back 3 yards every 3 balls, from 75 to 102 yards."],
    reps: [...Array(10)].flatMap((_, k) => [1, 2, 3].map(b => ft(`${75 + 3 * k} yd, ball ${b} of 3`, `Wedge to ${75 + 3 * k} yards. Feet from the pin?`))), score: avg, better: "low" });
  S["wedge-combine"] = d => { const rnd = seeded(d), list = shuffle([60, 70, 80, 90, 100].flatMap(y => [y, y, y]), rnd);
    return { objective: "Lowest average distance from target, yardages in mixed order.", setup: ["Targets at 60, 70, 80, 90 and 100 yards."], reps: list.map((y, i) => ft(`Ball ${i + 1} of 15: ${y} yd`, `${y} yards. Feet from the target?`)), score: avg, better: "low" }; };
  S["t-combine"] = d => { const rnd = seeded(d), list = shuffle([60, 70, 80, 90, 100, 120].flatMap(y => [y, y, y]), rnd);
    return { objective: "Wedge combine test: lowest average distance from target.", setup: ["Targets at 60, 70, 80, 90, 100 and 120 yards, mixed order."], reps: list.map((y, i) => ft(`Ball ${i + 1} of 18: ${y} yd`, `${y} yards. Feet from the target?`)), score: avg, better: "low" }; };
  S["tiger-wedge"] = d => { const rnd = seeded(d + "tw"); const ys = [...Array(10)].map(() => 40 + Math.round(rnd() * 14) * 5); const types = ["High", "Low", "Left to right", "Right to left", "High", "Low", "Left to right", "Right to left", "High", "Low"];
    return { objective: "20 wedges, never the same shot twice: 15 or more inside 15 feet.", setup: ["Wedge targets from 40 to 110 yards."], reps: [...ys.map((y, i) => yes(`Ball ${i + 1} of 20: ${y} yd`, `New target: ${y} yards. Inside 15 ft?`, "Inside 15 ft", "Outside")), ...types.map((t, i) => yes(`Ball ${11 + i} of 20: ${t.toLowerCase()}`, `${t} wedge to any target. Inside 15 ft?`, "Inside 15 ft", "Outside"))], score: made }; };
  S["callout"] = d => { const rnd = seeded(d + "co"); const ys = [...Array(12)].map(() => 40 + Math.round(rnd() * 70));
    return { objective: "Hit the number. Lowest average distance from each called yardage.", setup: ["Rangefinder or marked targets."], reps: ys.map((y, i) => ft(`Ball ${i + 1} of 12: ${y} yd`, `Exactly ${y} yards. Feet from the number?`)), score: avg, better: "low" }; };
  S["take-ten"] = () => ({ objective: "Take 8–10 yards off the same club with a shorter swing.", setup: ["9-iron. Rangefinder or launch monitor for carry."],
    reps: [1, 2, 3, 4, 5].flatMap(p => [num(`Pair ${p}, full`, "Full 9-iron. Carry?", "yd"), num(`Pair ${p}, shorter`, "Same club, shorter backswing and follow-through, same pace. Carry?", "yd")]),
    score: r => { const g = []; for (let i = 0; i + 1 < r.length; i += 2) if (typeof r[i].v === "number" && typeof r[i + 1].v === "number") g.push(r[i].v - r[i + 1].v); return g.length ? Math.round(g.reduce((a, b) => a + b, 0) / g.length * 10) / 10 : null; } });
  S["start-gate"] = () => ({ objective: "Start every iron through the window.", setup: ["Two alignment sticks a few yards ahead, a window about a yard wide on your line.", "7-iron."], reps: [...Array(20)].map((_, i) => yes(`Ball ${i + 1} of 20`, "7-iron. Through the window?", "Through", "Missed")), score: r => pct(r, 20) });
  S["scheffler"] = d => { const rnd = seeded(d + "sc"); const shots = ["Low draw", "High cut", "Stock", "Low cut", "High draw", "Knockdown"]; const clubs = ["9-iron", "8-iron", "7-iron", "6-iron", "5-iron", "PW"];
    return { objective: "Hit what's called, straight away. No repeats.", setup: ["Pick 3 or 4 targets on the range."], reps: [...Array(12)].map((_, i) => yes(`Call ${i + 1} of 12`, `${shots[Math.floor(rnd() * 6)]}, ${clubs[Math.floor(rnd() * 6)]}, target ${1 + Math.floor(rnd() * 4)}. Matched the call?`, "Matched", "Missed")), score: r => pct(r, 12) }; };
  S["nine-windows"] = () => ({ objective: "Hit all nine windows with a 7-iron, centre strike each time.", setup: ["One target. 7-iron."], reps: WINDOWS.map((w, i) => yes(`Window ${i + 1} of 9: ${w.toLowerCase()}`, `${w}. Hit it?`, "Hit", "Missed")), score: made });
  S["t-windows"] = S["nine-windows"];
  S["long-windows"] = () => { const clubs = ["4-iron", "Hybrid", "3-wood"];
    return { objective: "Nine windows with long clubs: get it up first, then the low one.", setup: ["One target."], reps: WINDOWS.map((w, i) => yes(`Window ${i + 1} of 9: ${w.toLowerCase()}`, `${clubs[i % 3]}, ${w.toLowerCase()}. Hit it?`, "Hit", "Missed")), score: made }; };
  S["face-control"] = () => ({ objective: "Fade and draw on command with the driver.", setup: ["Pick a target and a fairway on the range."],
    reps: [...[...Array(6)].map((_, i) => done(`Stock ${i + 1} of 6`, "Normal driver. Note where it starts.")), ...[...Array(6)].map((_, i) => yes(`Fade ${i + 1} of 6`, "Face open to path. Did it fade?", "Faded", "No")), ...[...Array(6)].map((_, i) => yes(`Draw ${i + 1} of 6`, "Face closed to path. Did it draw?", "Drew", "No"))],
    score: r => made(r.filter(x => x.input === "yes")) });
  S["fairway-finder"] = () => ({ objective: "Hit the fairway: 14 drivers, full routine each.", setup: ["Two range markers about 30 yards apart as your fairway."], reps: [...Array(14)].map((_, i) => yes(`Drive ${i + 1} of 14`, "Driver, full routine. In the fairway?", "Fairway", "Missed")), score: r => pct(r, 14) });
  S["t-fairway"] = () => ({ ...S["fairway-finder"](), objective: "Fairway test: 14 drivers into a marked fairway.", score: made });
  const around = () => ({ objective: "21 putts, one attempt each. 18+ is excellent.", setup: ["7 spots round the hole. From each: 3 ft, 6 ft, then 9 ft."],
    reps: [...Array(21)].map((_, i) => yes(`Putt ${i + 1} of 21`, `Spot ${Math.floor(i / 3) + 1} of 7, ${[3, 6, 9][i % 3]} ft, ${spots(Math.floor(i / 3))}.`, "Holed", "Missed")), score: made });
  S["around21"] = around; S["t-21"] = around;
  S["bunker"] = () => ({ objective: "Splash it close: lowest average distance from the pin.", setup: ["Greenside bunker. Change the pin every ball."], reps: [...Array(10)].map((_, i) => ft(`Splash ${i + 1} of 10`, "Feet from the pin?")), score: avg, better: "low" });
  S["t-bunker"] = S["bunker"];
  S["t-putt"] = () => ({ objective: "10 short putts: tour players hole about 97% from 3–5 ft.", setup: ["Mixed breaks."], reps: [...[...Array(5)].map((_, i) => yes(`4 ft, putt ${i + 1} of 5`, `4 ft, ${spots(i)}.`, "Holed", "Missed")), ...[...Array(5)].map((_, i) => yes(`6 ft, putt ${i + 1} of 5`, `6 ft, ${spots(i + 2)}.`, "Holed", "Missed"))], score: made });
  S["t-lag"] = () => ({ objective: "Lag test: as many as possible inside 3 feet.", setup: ["10 putts from 30–40 feet, mixed slopes."], reps: [...Array(10)].map((_, i) => yes(`Putt ${i + 1} of 10`, `${30 + (i % 3) * 5} ft, ${spots(i)}. Inside 3 ft?`, "Inside 3 ft", "Outside")), score: r => pct(r, 10) });
  S["t-strike"] = () => ({ objective: "Strike test: 20 short irons off the line.", setup: ["Line an inch in front of the ball. 8-iron."], reps: [...Array(20)].map((_, i) => yes(`Ball ${i + 1} of 20`, "On or past the line?", "On or past", "Behind")), score: r => pct(r, 20) });
  S["t-speed"] = () => ({ objective: "Top driver speed after a full warm-up.", setup: ["Launch monitor, radar or speed app."], reps: [1, 2, 3, 4, 5].map(i => num(`Max drive ${i} of 5`, "Full effort. Clubhead speed (or ball speed or carry)?", "mph")), score: best });
  S["t-cmj"] = () => ({ objective: "Best jump.", setup: ["Jump-and-reach against a wall, or a phone jump app."], reps: [1, 2, 3].map(i => num(`Jump ${i} of 3`, "Countermovement jump, max height.", "cm")), score: best });
  S["t-throw"] = () => ({ objective: "Best rotational throw, worse side counts.", setup: ["Outside, same slam ball every test."], reps: ["Lead side", "Trail side"].flatMap(sd => [1, 2, 3].map(i => num(`${sd}, throw ${i} of 3`, "Rotational throw for distance.", "m"))),
    score: r => { const a = best(r.slice(0, 3)), b = best(r.slice(3)); return a == null || b == null ? null : Math.min(a, b); } });
  S["t-chest"] = () => ({ objective: "Best seated chest throw.", setup: ["Sit against a wall."], reps: [1, 2, 3].map(i => num(`Throw ${i} of 3`, "Chest throw for distance.", "m")), score: best });
  S["t-hang"] = () => ({ objective: "Longest dead hang.", setup: ["Bar, full grip."], reps: [num("Hang", "One max hang. Seconds?", "s")], score: best });
  S["t-mob"] = () => ({ objective: "Pass all five movement checks.", setup: ["Use the coach's free mobility check page."], reps: ["Thoracic mobility", "Hip range", "Side-flexion symmetry", "Contralateral coordination", "Rotational sequencing"].map((t, i) => yes(`Check ${i + 1} of 5: ${t}`, `${t}. Passed?`, "Pass", "Fail")), score: made });
  S["t-vforce"] = () => ({ objective: "V-Force score.", setup: ["Use the coach's free V-Force calculator."], reps: [num("Result", "Percentage of body weight it gives you.", "%")], score: best });
  S["t-carry"] = () => { const clubs = (G && G.CLUBS ? G.CLUBS : []).slice().reverse();
    return { objective: "Know your numbers: average carry for every club.", setup: ["Range with a launch monitor or a rangefinder to the landing spot. Good strikes only."], reps: clubs.flatMap(c => [1, 2, 3, 4, 5].map(i => num(`${c}, ball ${i} of 5`, `${c}. Carry?`, "yd"))), score: () => null, carry: clubs }; };
  const holes = (n, title, extra) => () => ({ objective: title, setup: ["Full routine every shot, Decade targets, hole everything out.", extra || "After each hole, put down your score."].filter(Boolean),
    reps: [...Array(n)].map((_, i) => num(`Hole ${i + 1} of ${n}`, "Strokes on this hole?", "strokes")), score: sum, better: "low" });
  S["qual-round"] = holes(18, "Qualifying round: post your best score.");
  S["t-round"] = holes(18, "Baseline round: play as normal and record every hole.");
  S["nine-qual"] = holes(9, "9-hole qualifier: post your best 9.");
  S["worst-ball"] = holes(9, "Worst ball: two balls every shot, play the worse one.", "Hit two balls each shot and play the worse.");
  S["t-qual"] = () => ({ ...holes(18, "18-hole qualifier test: score against par.")(), score: r => null, vsPar: true });
  S["preshot"] = () => ({ objective: "Full routine on all 15 balls.", setup: ["Lie, wind, target, miss side, club. Step behind, see it, one breath, commit."], reps: [...Array(15)].map((_, i) => yes(`Ball ${i + 1} of 15`, "Full routine before this ball?", "Full routine", "Rushed")), score: made });
  S["quiet-eye"] = () => ({ objective: "20 putts with a quiet final look: hole as many as you can.", setup: ["6–10 feet. Eyes settle on the back of the ball for 2–3 seconds, still through the stroke."], reps: [...Array(20)].map((_, i) => yes(`Putt ${i + 1} of 20`, `${6 + (i % 5)} ft. Quiet eye, then putt.`, "Holed", "Missed")), score: made });
  S["speed-sticks"] = () => ({ objective: "Max intent every swing: chase a new top speed.", setup: ["Speed sticks or your driver. Full warm-up first."], reps: [1, 2, 3].map(s => num(`Set ${s} of 3`, "10 max-intent swings (alternate sides if using sticks), then 2 minutes' rest. Top speed this set?", "mph")), score: best });
  S["in-gate"] = () => ({ objective: "20 putts through the gate on the carpet.", setup: ["Two tees or coins just wider than the putter, a ball's width ahead."], reps: [...Array(20)].map((_, i) => yes(`Putt ${i + 1} of 20`, `${4 + (i % 3)} ft through the gate.`, "Clean", "Touched")), score: made });
  S["in-low"] = () => ({ objective: "30 brushes past the line, no ball.", setup: ["Towel or line on a mat. Wedge, half swings."], reps: [...Array(30)].map((_, i) => yes(`Brush ${i + 1} of 30`, i < 15 ? "Slow. Brush on the target side?" : "Normal speed. Brush on the target side?", "Past the line", "Behind")), score: made });
  S["in-chip"] = () => ({ objective: "Soft-ball chips into the target.", setup: ["Basket, chair or cushion 3–5 yards away."], reps: [...Array(20)].map((_, i) => yes(`Chip ${i + 1} of 20`, `${["Wedge", "9-iron", "PW", "SW"][i % 4]}, pick a landing spot.`, "In", "Missed")), score: made });
  S["reflect"] = () => ({ objective: "Three honest lines after the round.", setup: [], reps: [done("Went well", "What went well? Write it in the round's notes."), done("Cost shots", "What cost shots?"), num("Rushed shots", "How many shots were rushed or played without a plan?", "shots")], score: r => r[2] && typeof r[2].v === "number" ? r[2].v : null, better: "low" });

  // ---- step-by-step for drills without a score ----
  function steps(d) {
    const parts = d.id === "k-4step" ? ["Backswing: pause at the top.", "Down: pause as the hands reach hip height.", "Left: pause with pressure into the lead side.", "Drive: through to the finish.", "Blend all four into one motion, slow.", "Blend at speed: 5 reps."]
      : (d.how || "").split(/(?<=[.!?])\s+|,\s(?=[A-Z][a-z])/).map(x => x.trim()).filter(x => x.length > 3 && !/\b(stud(y|ies)|research|evidence|shown|showed|according|in trials?|per cent|percent)\b/i.test(x));
    const list = parts.length ? parts : [d.how || d.name];
    return { objective: d.name, setup: [], reps: list.map((p, i) => done(`Step ${i + 1} of ${list.length}`, p)), score: () => null };
  }
  // ---- gym and home: set by set from the phase dose ----
  function sets(d, phaseDose) {
    const MAIN = ["g-trapbar", "g-squat", "g-kbfs", "g-dbbench", "g-landmine", "g-row", "g-pullup"];
    let dose = phaseDose || "3 × 8–12";
    if (/;\s*accessories/i.test(dose)) { const [mainPart, acc] = dose.split(/;\s*accessories/i); dose = MAIN.includes(d.id) ? mainPart : "accessories" + acc; }
    if (!/×/.test(dose)) { const r = /(\d)\s*rounds/.exec(dose); dose = r ? `${r[1]} × 3–5, heavy, then a fast throw or swing straight after` : "3 × 8–12, stop with 2–3 reps left"; }
    if (/^Main lifts/i.test(dose) && !MAIN.includes(d.id) && !/accessories/i.test(dose)) dose = "3 × 6–8, controlled, stop with 2–3 reps left";
    if (/fast throw or swing straight after/.test(dose) && !MAIN.includes(d.id)) dose = "3 × 8–10, controlled";
    const src = d.how && /\d\s*×/.test(d.how) ? d.how : dose;
    const m = src.match(/(\d)(?:–(\d))?\s*(?:rounds\s*)?×\s*([\d–-]+(?:\s*m\b)?)/);
    let n = m ? Number(m[2] || m[1]) : 3; const repTxt = m ? m[3] : "8–12";
    if (/half the sets/i.test(phaseDose || "")) n = Math.max(1, Math.ceil(n / 2));
    const left = (src.match(/(\d(?:–\d)?) reps? left|about (\d) reps left|\{rir\}/) || [])[0];
    const weighted = /kg/i.test(d.score || ""), power = /max intent|max height|max-intent|fast|explosive/i.test(src + (d.how || ""));
    const rest = power ? "Full rest, about 2 minutes" : weighted ? "Rest 2–3 minutes" : "Rest 60–90 seconds";
    const doseSent = src.split(/(?<=\.)\s+|;\s*/).find(x => /×/.test(x)) || src;
    const extra = (doseSent.replace(/\.$/, "").match(/×\s*[\d–-]+(?:\s*m\b)?\s*(?:reps)?,?\s*(.*)$/) || [])[1] || "";
    const extraTxt = extra && !/reps? left|stop with/i.test(extra) ? `, ${extra.replace(/\.$/, "")}` : "";
    const reps = [...Array(n)].map((_, i) => ({ label: `Set ${i + 1} of ${n}`, do: `${repTxt}${/m$/.test(repTxt) ? "" : " reps"}${extraTxt}${left && !/stop with/i.test(extraTxt) ? `, stop with ${left.replace("{rir}", "the planned").replace(/^about /, "")}` : ""}${power && !/max intent|fast/i.test(extraTxt) ? ", every rep max intent" : ""}.${/rest/i.test(extraTxt) ? "" : ` ${rest}.`}`, input: weighted ? "set" : /cm|s\)|\(s\)|seconds|hang/i.test(d.score || "") ? "num" : "done", unit: /cm/i.test(d.score || "") ? "cm" : /hang|\(s\)/i.test(d.score || "") ? "s" : undefined }));
    return { objective: `${d.name}: ${n} sets of ${repTxt}.`, setup: d.how && src !== d.how ? [d.how] : d.how ? d.how.split(/(?<=\.)\s+/).filter(x => !/×/.test(x)) : [], reps, score: r => weighted ? best(r.map(x => ({ v: x.kg }))) : best(r) };
  }

  // Build the mission for a drill. ctx: { date, phaseDose }.
  function plan(drillId, ctx = {}) {
    const d = (G.DRILLS || []).find(x => x.id === drillId);
    if (!d) return null;
    let m;
    if (S[drillId]) m = S[drillId](ctx.date || "");
    else if (d.area === "gym" || d.area === "home" || /^h-|^g-/.test(d.id)) m = sets(d, ctx.phaseDose);
    else m = steps(d);
    return { id: d.id, name: d.name, unit: d.score || null, better: m.better || d.better || "high", mode: m.mode || "fixed", ...m };
  }

  // Ladder / streak / until state from results so far.
  function state(m, results) {
    const st = { level: 0, inLevel: 0, levelMakes: 0, tries: results.length, streak: 0, bestStreak: 0, fails: 0, maxLevel: 0, over: false };
    for (const r of results) {
      if (m.mode === "streak") { st.streak = r.v === 1 ? st.streak + 1 : 0; st.bestStreak = Math.max(st.bestStreak, st.streak); continue; }
      if (m.mode !== "ladder") continue;
      const R = m.rule;
      st.inLevel++; if (r.v === 1) st.levelMakes++;
      if (st.inLevel >= R.per || st.levelMakes >= R.pass || (R.per - st.inLevel) < (R.pass - st.levelMakes)) {
        if (st.levelMakes >= R.pass) { st.level++; st.maxLevel = Math.max(st.maxLevel, st.level); st.fails = 0; }
        else { st.fails++; if (R.stopOnFail) st.over = true; if (R.dropAfter && st.fails >= R.dropAfter) { st.level = Math.max(0, st.level - 1); st.fails = 0; } }
        st.inLevel = 0; st.levelMakes = 0;
      }
    }
    return st;
  }
  // The next rep to show, or null when the mission is finished.
  function nextRep(m, results) {
    const st = state(m, results), i = results.length + 1;
    if (m.mode === "fixed") return results.length < m.reps.length ? m.reps[results.length] : null;
    if (m.mode === "until") return made(results) >= m.goal ? null : m.rep(i);
    if (m.mode === "streak") return results.length >= m.cap ? null : m.rep(i);
    if (m.mode === "ladder") return st.over ? null : m.next(st);
    return null;
  }
  function total(m) { return m.mode === "fixed" ? m.reps.length : m.mode === "until" ? null : m.mode === "streak" ? m.cap : null; }
  function scoreOf(m, results) { const st = state(m, results); const v = m.score(results, st); return v == null || Number.isNaN(v) ? null : v; }

  // Points: 1 per successful rep (zone points count as they are), 10 for finishing, 15 for beating the target, 25 for a best.
  function points(m, results, { finished, beatTarget, newBest } = {}) {
    let p = 0;
    for (const r of results) if (r.input === "yes") p += r.v === 1 ? 1 : 0; else if (r.input === "zone") p += Math.max(0, r.v || 0); else p += 1;
    return Math.round(p + (finished ? 10 : 0) + (beatTarget ? 15 : 0) + (newBest ? 25 : 0));
  }
  // Target: beat your best if you have one; otherwise reach the level-1 pass mark if the drill is a levelled test.
  function target(m, best0, passMark) {
    if (best0 != null) return { value: best0, why: "your best" };
    if (passMark != null) return { value: passMark, why: "level 1 pass mark" };
    return null;
  }
  const beats = (m, v, t) => v != null && t != null && (m.better === "low" ? v < t.value : v > t.value);

  // A short, readable brief: objective, setup, and numbered steps (repeated reps grouped).
  function brief(drillId, ctx = {}) {
    const m = plan(drillId, ctx);
    if (!m) return null;
    let steps = [];
    if (m.mode === "fixed") {
      const yd = m.reps.map(r => (/^(\d+) yards\b/.exec(r.do) || [])[1]);
      if (m.reps.length > 4 && yd.every(Boolean)) {
        const runs = []; for (const y of yd) { const r = runs[runs.length - 1]; if (r && r.y === y) r.n++; else runs.push({ y, n: 1 }); }
        const even = runs.length > 1 && runs.every(r => r.n === runs[0].n && r.n > 1);
        steps = [even ? `${runs[0].n} balls at each: ${runs.map(r => r.y).join(", ")} yards.` : `${m.reps.length} balls, one at a time, in this order (yards): ${yd.join(", ")}.`, "Log how many feet each one finishes from the number. Guided mode calls each one."];
      } else {
        const clean = t => t.replace(/\s*\([^)]*score[^)]*\)/i, "").split(/(?<=[.!?])\s+/).filter(x => !/\?$/.test(x.trim()) && !/counts\.?$/i.test(x.trim())).join(" ").trim();
        const groups = [];
        for (const r of m.reps) { const g = groups[groups.length - 1]; if (g && g.do === r.do) g.n++; else groups.push({ do: r.do, label: r.label, r, n: 1 }); }
        const said = new Set();
        steps = groups.map(g => {
          const what = clean(g.do) || g.label;
          const label = g.label.replace(/^(Step|Putt|Spot|Ball|Hole|Drive|Call|Window|Chip|Brush|Splash|Set|Pair|Jump|Throw|Max drive) \d+ of \d+(: |$)/, "").replace(/^(Set|Pair) \d+, /, "");
          const counts = g.r.input === "yes" ? ` Counts if: ${g.r.ok.toLowerCase()}.` : g.r.input === "ft" ? " Log feet from the target." : g.r.input === "num" && g.r.unit ? ` Log ${g.r.unit}.` : "";
          const c = said.has(counts) ? "" : counts; said.add(counts);
          return (g.n > 1 ? `${g.n} × ${what}` : label && !what.startsWith(label) ? `${label}: ${what}` : what) + c;
        });
      }
      if (steps.length > 12) steps = [...steps.slice(0, 11), `…and ${steps.length - 11} more like this. Guided mode calls each one.`];
    } else {
      const first = m.mode === "ladder" ? m.next(state(m, [])) : m.rep(1);
      const q = first ? first.do.replace(/\s*\d+ of \d+ needed so far\.?/, "").split(/(?<=[.!?])\s+/) : [];
      const okTxt = first && first.input === "yes" ? ` Counts if: ${first.ok.toLowerCase()}.` : "";
      steps = [q.filter(x => !/\?$/.test(x.trim())).join(" ") + (q.some(x => /\?$/.test(x.trim())) ? " " + q.filter(x => /\?$/.test(x.trim())).join(" ").replace(/\?$/, ".").replace(/^(\w)/, c => c) : "") + okTxt, m.mode === "streak" ? "Keep going. A miss resets the count. Your best streak is the score." : m.mode === "until" ? "Keep going until you've made it 10 times. Fewer putts is better." : "Pass to move up a level. The level you reach is the score."].filter(Boolean);
    }
    return { objective: m.objective, setup: (m.setup || []).filter(Boolean), steps, scored: !!(G.DRILLS.find(d => d.id === drillId) || {}).score, better: m.better };
  }

  // Shot-by-shot entry: only for fixed missions where every rep is a distance, a number or a yes/no.
  function shotList(drillId, ctx = {}) {
    const m = plan(drillId, ctx);
    if (!m || m.mode !== "fixed" || !m.reps.length) return null;
    if (!m.reps.every(r => ["ft", "yes", "num"].includes(r.input))) return null;
    if (!(G.DRILLS.find(d => d.id === drillId) || {}).score) return null;
    return { m, reps: m.reps };
  }
  // Score from what's been entered so far (blanks skipped).
  function shotScore(drillId, ctx, shots) {
    const L = shotList(drillId, ctx); if (!L) return null;
    const res = L.reps.map((r, i) => ({ input: r.input, v: shots[i] === "" || shots[i] == null ? null : Number(shots[i]) })).filter(x => x.v != null && !Number.isNaN(x.v));
    if (!res.length) return null;
    const v = L.m.score(res, state(L.m, res));
    return v == null || Number.isNaN(v) ? null : Math.round(v * 10) / 10;
  }

  const api = { shotList, shotScore, brief, plan, nextRep, state, total, scoreOf, points, target, beats, scripted: Object.keys(S) };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBMissions = api;
})(typeof window !== "undefined" ? window : globalThis);
