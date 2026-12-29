/* Golf Buddy — drill and exercise library.
 * Every drill names where it comes from (tour player, D1 coach, coach's published plan or research).
 * score: what to log. better: "high" = bigger is better, "low" = smaller is better.
 * where: range | green | course | gym | home | any
 * stage: build (learn it, blocked/experimental) | game (random, scored, transfer) | both
 */
(function (root) {
  "use strict";

  const SRC = {
    adam: { label: "Adam Young short game plan", url: "https://www.adamyounggolf.com/wp-content/uploads/2021/08/Short-Game-Practice-Plan.pdf" },
    tigerGate: { label: "Golf Digest: Tiger's putting gate", url: "https://www.golfdigest.com/story/tiger-woods-putting-drill-gate-two-tees" },
    mackenzie: { label: "Golf Digest: MacKenzie 6-5-4-3", url: "https://www.golfdigest.com/story/stats-say-15-minute-putting-practice-crucial-making-more-putts-dr-sasho-mackenzie" },
    donaldWedge: { label: "Golf Digest: Luke Donald 30-ball game", url: "https://www.golfdigest.com/story/luke-donald-30-ball-wedge-game-golf-digest-improve" },
    donaldVar: { label: "Golf Digest: Luke Donald variability", url: "https://www.golfdigest.com/story/luke-donald-feel/amp" },
    tigerWedge: { label: "Golf.com: Tiger's wedge practice", url: "https://golf.com/instruction/tiger-woods-wedge-practice-pga-championship/?amp=1" },
    nine: { label: "GolfMagic: Tiger's nine windows", url: "https://www.golfmagic.com/node/110008" },
    scheffler: { label: "Scheffler & Randy Smith call-outs", url: "https://www.essentiallysports.com/golf-news-scottie-schefflers-coach-calls-out-golfers-biggest-driving-range-mistake-with-unconventional-advice/" },
    schefflerSession: { label: "Golf Digest: Scheffler practice session", url: "https://www.golfdigest.com/story/scottie-scheffler-practice-session-what-you-can-learn" },
    combine: { label: "Golf Digest: Trackman Combine", url: "https://www.golfdigest.com/story/golf-johnson-equipment-0816" },
    straka: { label: "Trackman: Sepp Straka", url: "https://www.trackman.com/blog/how-sepp-straka-transformed-his-approach-play" },
    lineDrill: { label: "PGA: line drill", url: "https://www.pga.com/archive/coach-golfers-consistently-find-low-point-of-their-swings" },
    laneway: { label: "Titleist: low point laneway", url: "https://www.titleist.com/teamtitleist/b/tourblog/posts/titleist-tips-consistent-ball-striking-leads-to-more-consistent-golf" },
    face: { label: "Titleist: face control drill", url: "https://www.titleist.com/learning-lab/performance/physics-of-ball-striking-in-golf" },
    vision54: { label: "Vision54: Think Box and Play Box (Golf Digest)", url: "https://www.golfdigest.com/story/weekend-tip-use-your-think-box" },
    playBox: { label: "Pia Nilsson: the Play Box lasts about 4–9 seconds (Golf.com)", url: "https://golf.com/news/slow-play-doctors-legends-curing-disease/" },
    cotterill: { label: "Cotterill 2010: pre-performance routines review", url: "https://doi.org/10.1080/1750984X.2010.488269" },
    balban: { label: "Balban et al. 2023: cyclic sighing (Cell Reports Medicine)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947" },
    roundStats: { label: "Golf Monthly: PGA Tour pro vs scratch stats", url: "https://golfmonthly.com/features/pga-tour-pro-vs-scratch-handicap-how-the-stats-compare" },
    scratchStats: { label: "Golf Monthly / Shot Scope: the stats behind a scratch golfer", url: "https://www.golfmonthly.com/features/the-stats-behind-a-scratch-golfer" },
    bosquet: { label: "Bosquet et al. 2007: tapering meta-analysis", url: "https://pubmed.ncbi.nlm.nih.gov/17762369/" },
    taper2023: { label: "Wang et al. 2023: tapering meta-analysis (PLOS One)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10171681/" },
    openMeteo: { label: "Weather data by Open-Meteo.com", url: "https://open-meteo.com/" },
    pettlep: { label: "PETTLEP imagery + practice study", url: "https://etds.lib.ntnu.edu.tw/thesis/detail/567a46fb65b879e813f14c457662536a" },
    tempCarry: { label: "Golf.com / Andrew Rice Trackman study: temperature and carry", url: "https://golf.com/instruction/temperature-affects-carry-distance-play-smart/" },
    windRule: { label: "Colorado AvidGolfer: headwind 1% per mph, tailwind 0.5%", url: "https://coloradoavidgolfer.com/ride-like-the-wind/" },
    gapping: { label: "MyGolfSpy / Shot Scope: normal yardage gaps", url: "https://mygolfspy.com/?p=314592" },
    sda: { label: "Sports Dietitians Australia: food for golf", url: "https://sportsdietitians.com.au/?p=313" },
    golfNutr: { label: "Nutrition strategies for golf performance (review, 2023)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10574085" },
    pgaHydrate: { label: "PGA.com: preparing to play 36 holes", url: "https://pga.com/story/preparing-to-play-36-holes-in-one-day" },
    niosh: { label: "NIOSH: diet suggestions for night-shift nurses", url: "https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/08.html" },
    nioshSleep: { label: "NIOSH: diet suggestions (continued)", url: "https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/09.html" },
    scheer: { label: "NIH: daytime meals and night shift (Scheer et al. 2021)", url: "https://www.nih.gov/news-events/nih-research-matters/daytime-meals-may-reduce-health-risks-night-shift-work" },
    drake: { label: "Drake et al. 2013: caffeine 0, 3 or 6 hours before bed", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3805807" },
    decade: { label: "Elm Wealth on Scott Fawcett's Decade", url: "https://elmwealth.com/better-golfer-better-investor/" },
    hjgt: { label: "HJGT: a D1 player's routine", url: "https://www.hjgt.org/?p=19340" },
    callout: { label: "Practical Golf: call-out wedges", url: "https://shopindoorgolf.com/blogs/helpful-articles-videos/help-those-awkward-distance-shots" },
    kiranPod: { label: "Coach on the On the Mark podcast", url: "https://open.spotify.com/episode/2cMZLoXefPCvgIAekZg9q6" },
    kiranSite: { label: "The Golf Athlete method", url: "https://thegolfathletex.com/" },
    kiranResearch: { label: "The Golf Athlete research block", url: "https://thegolfathletex.com/research" },
    kiran4: { label: "Coach's 4-step drill", url: "https://www.pinterest.com/pin/kiran-mistry-on-instagram-junior-golfers-do-this-to-increase-your-speed-and-coordination-in-your-golf-swing-and-if-you-are-a-coach-then-get-yourself-onto-t-in-2024--516225176055410065/" },
    kiranMob: { label: "Coach's mobility self-check", url: "https://thegolfathletex.com/mobility-check" },
    kiranV: { label: "Coach's V-Force calculator", url: "https://thegolfathletex.com/vforce-calculator" },
    kiranYT: { label: "Coach on YouTube", url: "https://www.youtube.com/@thegolfathletex" },
    overspeed: { label: "GolfWRX: low-volume overspeed", url: "https://www.golfwrx.com/579526/dangers-of-overspeed-training-revealed-how-to-protect-yourself/" },
    pap: { label: "PAP study: jumps before swings", url: "https://pubmed.ncbi.nlm.nih.gov/23007486/" },
    mbThrow: { label: "Review: med ball throws +15% speed", url: "https://repository.essex.ac.uk/43284/1/brazier-et-al-2025-the-effect-of-physical-training-on-hitting-performance-in-sport-a-systematic-review.pdf" },
    bands: { label: "Meta-analysis: bands vs weights", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6383082" },
    oranchuk: { label: "Oranchuk 2020: barbell work for college golfers", url: "https://pubmed.ncbi.nlm.nih.gov/29461422/" },
    chhMeta: { label: "2024 meta-analysis: what links to speed", url: "https://link.springer.com/article/10.1007/s40279-024-02004-5" },
    golfwrxBands: { label: "GolfWRX: band chops", url: "https://golfwrx.com/329714/6-exercises-using-resistance-bands-for-more-distance/" },
    mccann: { label: "McCann 2001: pre-shot routines", url: "https://dspace.stir.ac.uk/handle/1893/7663?mode=full" },
    collins: { label: "Collins & Cruickshank: between shots", url: "https://clok.uclan.ac.uk/15658/1/Collins%20Cruickshank.pdf" },
    greenRead: { label: "Golf.com: 96% under-read putts", url: "https://golf.com/instruction/96-percent-golfers-make-this-mistake/?amp=1" },
    roadmap: { label: "First Tee College Golf Road Map", url: "https://firstteetampabay.org/wp-content/uploads/sites/162/2016/11/College-Golf-Road-Map-First-Edition-FINAL.pdf" },
  };

  const D = (o) => Object.assign({ stage: "both", where: "any", mins: 15, score: null, better: "high", pillar: null, video: null }, o);

  const DRILLS = [
    // ---------- strike & low point ----------
    D({ id: "line-drill", name: "Line drill", area: "strike", where: "range", mins: 15, stage: "build",
      how: "Draw a line about an inch past the ball (chalk on a mat, or scratch the turf). Short iron. Strike so the club meets the ground on or after the line, never behind it. 10 balls a set.",
      score: "% of strikes on or past the line", src: SRC.lineDrill }),
    D({ id: "laneway", name: "Low point laneway", area: "strike", where: "range", mins: 10, stage: "build",
      how: "Mark a lane on the turf. Make repeated brushes and strikes, every divot starting at the front edge of the ball line. Grooves where the club bottoms out.",
      score: "% of divots in front of the line", src: SRC.laneway }),
    D({ id: "ground-diff", name: "Ground strike differential", area: "strike", where: "range", mins: 15, stage: "build",
      how: "Chips from 10, 20 and 30 yd: three crisp, three hitting 1–2 in behind on purpose, three hitting 3–4 in behind, then one normal from 20 yd. Feeling the bad strikes teaches where the good one is.",
      score: "Points (1 inside 8 ft, 2 inside 4 ft)", src: SRC.adam }),
    D({ id: "face-diff", name: "Face strike differential", area: "strike", where: "range", mins: 15, stage: "build",
      how: "Pitches from 40, 60 and 80 yd: three middle, three heel, three toe on purpose, then a middle strike from 60 yd.",
      score: "Points (1 inside 12 ft, 2 inside 6 ft)", src: SRC.adam }),
    D({ id: "strike-ladder", name: "Strike up the bag", area: "strike", where: "range", mins: 20, stage: "game",
      how: "Line drill with every club from wedge to long iron, 3 balls each. Move up a club only when 2 of 3 strike on or past the line.",
      score: "Highest club passed (number of clubs)", src: SRC.lineDrill }),

    // ---------- putting ----------
    D({ id: "tiger-gate", name: "Tiger's putting gate", area: "putting", where: "green", mins: 15, stage: "build",
      how: "Two tees just wider than the putter head, about 4 ft from the hole. 20–30 putts right hand only, then 20–30 with both hands. Then move to lag putts.",
      score: "Putts through clean out of 20", src: SRC.tigerGate }),
    D({ id: "six5433", name: "6-5-4-3 putting", area: "putting", where: "green", mins: 15, stage: "game",
      how: "18 putts, each from a new spot and break: 6 from 4–7 ft, 5 from 8–11 ft, 4 from 11–17 ft, 3 from 17–30 ft. Most of the work is inside 17 ft, where good and poor putters split.",
      score: "Putts holed out of 18", src: SRC.mackenzie }),
    D({ id: "coin", name: "Coin start line", area: "putting", where: "green", mins: 10, stage: "build",
      how: "Putt at a coin from 5 ft until you've rolled over it 10 times.",
      score: "Attempts needed", better: "low", src: SRC.adam }),
    D({ id: "in-a-row", name: "In a row (5 ft)", area: "putting", where: "green", mins: 10, stage: "game",
      how: "5 ft putts. Count consecutive makes. Reset to zero on a miss.",
      score: "Best streak", src: SRC.adam }),
    D({ id: "lag-ladder", name: "Lag ladder", area: "putting", where: "green", mins: 15, stage: "game",
      how: "Start 3 yd from the hole. After each putt that finishes inside 3 ft, step back a yard. Stop at the first miss.",
      score: "Distance reached (yd)", src: SRC.adam }),
    D({ id: "lag35", name: "Lag 35", area: "putting", where: "green", mins: 15, stage: "build",
      how: "10 putts from 35 ft, varying technique (normal, more wrist, dead hands, tight grip, loose grip). Once you average over 70%, vary the distance between 30 and 40 ft.",
      score: "% finishing inside 3 ft", src: SRC.adam }),
    D({ id: "read-check", name: "Green reading check", area: "putting", where: "green", mins: 10, stage: "build",
      how: "6 ft breaking putt with a club laid on the low side. Play more break than it looks: most golfers under-read by a lot.",
      score: "+1 holed, −1 hits club, 0 high miss (total of 10)", src: SRC.greenRead }),
    D({ id: "seal-deal", name: "Seal the Deal (putting round)", area: "putting", where: "green", mins: 25, stage: "game",
      how: "18-hole putting round: 6 long, 6 mid, 6 short putts. Hole out every one.",
      score: "Total putts", better: "low", src: SRC.adam }),

    // ---------- chipping & pitching ----------
    D({ id: "var-chip", name: "Variability chipping", area: "short", where: "green", mins: 20, stage: "game",
      how: "Chip to several targets, or spread balls round the green and chip to one target from many spots. Never the same shot twice — Luke Donald's 'variability practice'.",
      score: "Up-and-downs out of 10", src: SRC.donaldVar }),
    D({ id: "traj-chip", name: "Trajectory variability", area: "short", where: "green", mins: 15, stage: "build",
      how: "Chips from 10, 20 and 30 yd: high, low and mid, never repeating a shot. Last ball your preferred flight from 20 yd.",
      score: "Points (1 inside 8 ft, 2 inside 4 ft)", src: SRC.adam }),
    D({ id: "chip-seal", name: "Chipping Seal the Deal", area: "short", where: "green", mins: 15, stage: "game",
      how: "From 15 yd, chip three balls: one long, one short, one in between, with front-to-back spread 20 ft or less. Pass and move back 5 yd. Three fails drops you back a level.",
      score: "Level reached", src: SRC.adam }),
    D({ id: "par36", name: "Par 36 up-and-downs", area: "short", where: "green", mins: 30, stage: "game",
      how: "18 up-and-downs: 6 easy, 6 medium, 6 hard. Chip and putt out each, par 2 a hole.",
      score: "Score vs 36", better: "low", src: SRC.adam }),
    D({ id: "pitch-holes", name: "Pitching holes", area: "short", where: "range", mins: 20, stage: "game",
      how: "Two-shot holes from 40, 60, 80, 100 and 120 yd. Scoring: 0–5 ft 9.5, 5–10 ft 5.5, 10–15 ft 3, 15–25 ft 1.5, 25+ ft 0.5, missed green −1.5.",
      score: "Points", src: SRC.adam }),
    D({ id: "assault", name: "Short Game Assault Course", area: "short", where: "green", mins: 30, stage: "game",
      how: "10 balls, 15 levels. Each level: a lag putt, pitch, chip and short putt target. Level 1: 30 ft lag within two putter lengths, 30 yd pitch within 20 ft, 15 yd chip within three club lengths, 3 ft putt.",
      score: "Level reached", src: SRC.adam }),

    // ---------- wedges & irons ----------
    D({ id: "donald30", name: "Luke Donald 30-ball wedges", area: "wedges", where: "range", mins: 25, stage: "game",
      how: "3 balls each from 75, 78, 81 … 102 yd (move back 3 yd a set). Measure every shot to the pin. Or stay put and change targets.",
      score: "Average feet from pin", better: "low", src: SRC.donaldWedge }),
    D({ id: "wedge-combine", name: "Wedge combine", area: "wedges", where: "range", mins: 25, stage: "game",
      how: "Targets at 60, 70, 80, 90 and 100 yd, hit in mixed order, 3 balls each. Sepp Straka starts every session with a 50–130 yd combine.",
      score: "Average feet from target", better: "low", src: SRC.straka }),
    D({ id: "tiger-wedge", name: "Tiger's wedge routine", area: "wedges", where: "range", mins: 20, stage: "both",
      how: "10 minutes of distance control with a new target almost every shot. Then shot types that never repeat back to back: high then low, left then right.",
      score: "Shots inside 15 ft out of 20", src: SRC.tigerWedge }),
    D({ id: "callout", name: "Call-out numbers", area: "wedges", where: "range", mins: 15, stage: "game",
      how: "Call random yardages (47, 65, 82…) and hit each one. Earn distance control with reps, then test it randomly.",
      score: "Average feet from number", better: "low", src: SRC.callout }),
    D({ id: "take-ten", name: "Take 8–10 yards off", area: "irons", where: "range", mins: 15, stage: "build",
      how: "Full 9-iron, then the same club 8–10 yd shorter with a shorter backswing and follow-through at the same pace (Scheffler's session).",
      score: "Gap achieved (yd)", src: SRC.schefflerSession }),
    D({ id: "start-gate", name: "Start-line gate (irons)", area: "irons", where: "range", mins: 15, stage: "build",
      how: "Two alignment sticks as a window a few yards ahead. The face sets about 75% of start direction with irons, so this trains the face.",
      score: "% through the window", src: SRC.face }),
    D({ id: "scheffler", name: "Scheffler call-outs", area: "irons", where: "range", mins: 20, stage: "game",
      how: "Call (or let the app call) a shot — low draw, high cut, new club, new target — and hit it straight away. Almost no repeated shots.",
      score: "% matching the call", src: SRC.scheffler }),
    D({ id: "nine-windows", name: "Nine windows", area: "irons", where: "range", mins: 20, stage: "game",
      how: "High, medium and low, each as a draw, straight and cut. Centre strike every time.",
      score: "Windows hit out of 9", src: SRC.nine }),

    // ---------- long game ----------
    D({ id: "face-control", name: "Face control drill", area: "long", where: "range", mins: 20, stage: "build",
      how: "6–10 normal shots: note start direction. Then 6 fades (face open to path) and 6 draws (face closed to path). With a driver the face sets about 85% of start direction.",
      score: "Shots matching the call out of 12", src: SRC.face }),
    D({ id: "long-windows", name: "Long club windows", area: "long", where: "range", mins: 20, stage: "game",
      how: "Nine windows with long irons, hybrid and 3-wood. Work on getting the ball up first, then a low option.",
      score: "Windows hit out of 9", src: SRC.nine }),
    D({ id: "fairway-finder", name: "Fairway finder", area: "long", where: "range", mins: 15, stage: "game",
      how: "Pick two range markers as a fairway. Driver, full routine each ball. Combine-style scoring.",
      score: "% in the fairway out of 14", src: SRC.combine }),
    // ---------- 120-ball range with a set-your-own-yardage closest to the pin ----------
    D({ id: "r120-warm", name: "Warm-up (10 balls)", area: "wedges", where: "range", mins: 8, stage: "both",
      how: "6 easy half-swing wedges, then 4 smooth three-quarter 8-irons. Ball first. No scoring.", src: SRC.combine }),
    D({ id: "r120-wedge", name: "Closest to the pin: wedges (30 balls)", area: "wedges", where: "range", mins: 20, stage: "game",
      how: "Set the game to 40, 50, 60, 70, 80 and 90 yards. 5 balls at each, full routine every ball. Log the average distance from the pin the game gives you.",
      score: "Average feet from the pin (wedges)", better: "low", src: SRC.combine }),
    D({ id: "r120-iron", name: "Closest to the pin: irons (25 balls)", area: "irons", where: "range", mins: 18, stage: "game",
      how: "Set the game to 100, 120, 140, 160 and 180 yards. 5 balls at each with the right club. Pick your target, see the shot, commit. Log the average distance from the pin.",
      score: "Average feet from the pin (irons)", better: "low", src: SRC.combine }),
    D({ id: "r120-green", name: "Long irons to greens (15 balls)", area: "long", where: "range", mins: 12, stage: "game",
      how: "Pick a green target at about 170 to 190 yards. 5 balls each with the 5-iron, 4-iron and hybrid. Get it up and land it on the green. Count the greens hit.",
      score: "Greens hit out of 15", src: SRC.combine }),
    D({ id: "r120-fw", name: "Fairways (25 balls)", area: "long", where: "range", mins: 18, stage: "game",
      how: "Pick a fairway, two markers about 30 yards apart. 10 drivers, 8 fairway woods, 7 hybrids, full routine every ball, about 80% effort. Count the fairways hit.",
      score: "Fairways out of 25", src: SRC.combine }),
    D({ id: "r120-finish", name: "One-ball finisher (15 balls)", area: "course", where: "range", mins: 12, stage: "game",
      how: "Play it like a round. Every ball is a different club and target: driver to the fairway, then a random wedge yardage, then a long iron at a green, and so on. One ball each, no do-overs. Count the hits.",
      score: "Hits out of 15", src: SRC.combine }),
    // ---------- sim bay (e.g. Swingers: an hour, unlimited balls) ----------
    D({ id: "sim-warm", name: "Sim bay warm-up", area: "wedges", where: "any", mins: 5, stage: "both",
      how: "5 minutes. 10 easy half swings with a wedge, then 5 three-quarter wedges at a target. Ball first, smooth tempo. No scoring yet.", src: SRC.combine }),
    D({ id: "sim-ctp", name: "Sim closest to the pin", area: "wedges", where: "any", mins: 30, stage: "game",
      how: "Closest to the pin game on the sim (about 40 to 170 yards). Each target gives you 5 chances to reach the score needed to move on. Full routine on every ball: pick the club, see the shot, one breath, commit. Play for as many points as you can in 30 minutes. If you play more than one game, log your best. Write down the yardage where you got stuck.",
      score: "Points (sim closest to the pin, best game)", src: SRC.donaldVar }),
    D({ id: "sim-long", name: "Sim long-club session", area: "long", where: "any", mins: 20, stage: "game",
      how: "20 minutes, 4 balls each, in this order: 6-iron, 5-iron, 4-iron, hybrid, fairway wood, driver. Full routine on every ball. A ball scores if it finishes inside the sim fairway, or inside 10 yards of the target line for the irons. Ball first, and for the hybrid and wood, think about getting the ball up.",
      score: "On target out of 24", src: SRC.combine }),
    D({ id: "speed-sticks", name: "Low-volume overspeed", area: "speed", where: "any", mins: 10, stage: "both",
      how: "About 30 max-intent swings, rest about 2 minutes every 10. Twice a week, after the warm-up. Lower volume matched higher volume in trials.",
      score: "Top speed (mph)", src: SRC.overspeed }),
    D({ id: "jump-prime", name: "Jump primer", area: "speed", where: "any", mins: 3, stage: "both",
      how: "3 countermovement jumps, then swing within a minute. Raised clubhead speed by about 2.25 mph in a study.",
      score: null, src: SRC.pap }),

    // ---------- on-course & mental ----------
    D({ id: "qual-round", name: "Qualifying round", area: "course", where: "course", mins: 240, stage: "game",
      how: "A scored round treated like D1 qualifying: full routine, every putt holed, log stats after.",
      score: "Score", better: "low", src: SRC.roadmap }),
    D({ id: "nine-qual", name: "9-hole qualifier", area: "course", where: "course", mins: 120, stage: "game",
      how: "9 holes with full routines and Decade targets. Log the score and how many shots were rushed.",
      score: "Score", better: "low", src: SRC.roadmap }),
    D({ id: "worst-ball", name: "Worst ball", area: "course", where: "course", mins: 120, stage: "game",
      how: "Hit two balls every shot, play the worse one, hole out.",
      score: "Score", better: "low", src: SRC.adam }),
    D({ id: "decade", name: "Decade targets", area: "course", where: "any", mins: 10, stage: "both",
      how: "For each shot pick the target with the lowest expected strokes, often not the pin (e.g. from 180 yd: a spot right of and short of the pin beat the pin). Keep one stock shape.",
      score: null, src: SRC.decade }),
    D({ id: "preshot", name: "Pre-shot routine reps", area: "mental", where: "range", mins: 15, stage: "both",
      how: "Every ball: lie, wind, target, miss side, club. Step behind, see it, one breath, commit. Pre-shot routines improved wedge play in a controlled study.",
      score: "Balls with full routine out of 15", src: SRC.mccann }),
    D({ id: "reset", name: "Bad-shot reset", area: "mental", where: "any", mins: 5, stage: "both",
      how: "After a poor shot: react for up to 10 seconds, then two cyclic sighs (two breaths in through the nose, one long breath out). Say where the ball is in a few words, walk slowly, and do your full routine on the next shot. No ball gets hit without the routine.",
      score: null, src: SRC.balban }),
    D({ id: "breath", name: "Breathing session", area: "mental", where: "any", mins: 5, stage: "both",
      how: "5 minutes of cyclic sighing: breathe in through the nose, take a second short breath in to fill up, then a long slow breath out through the mouth. Use the breathing timer in Play, Mental.",
      score: null, src: SRC.balban }),
    D({ id: "reflect", name: "Post-round reflection", area: "mental", where: "any", mins: 5, stage: "both",
      how: "Three lines: what went well, what cost shots, how many shots were rushed or played without a plan.",
      score: "Rushed shots", better: "low", src: SRC.collins }),

    D({ id: "ev-round", name: "Tournament round", area: "course", where: "course", mins: 240, stage: "both",
      how: "Full warm-up, then play with your full Think Box and Play Box on every shot. After a bad shot, use the reset. Log the round in Play, Rounds when you're done.",
      score: null, src: SRC.vision54 }),
    D({ id: "prac-round", name: "Practice round or course walk", area: "course", where: "course", mins: 120, stage: "both",
      how: "Play or walk the course: tee-shot landing areas, the safe miss on each hole, green slopes and where not to short-side yourself. Plan each tee shot with Decade targets and write it down.",
      score: null, src: SRC.decade }),
    D({ id: "feel-short", name: "Feel session: chips and putts", area: "short", where: "green", mins: 30, stage: "both",
      how: "No technique work. A few chips to different pins, then lag putts and short putts until the pace feels right. Finish with 10 short putts holed in a row.",
      score: null, src: SRC.bosquet }),

    // Indoor fallbacks for bad-weather days (where: "home").
    D({ id: "in-gate", name: "Carpet gate putts", area: "putting", where: "home", mins: 15, stage: "both", indoor: true,
      how: "Two tees (or coins) just wider than the putter head, a ball's width in front of the ball. 20 putts of 4–6 ft on carpet or a mat, through the gate without touching.",
      score: "Clean through the gate out of 20", src: SRC.tigerGate }),
    D({ id: "in-3ft", name: "Mat 3-footer streak", area: "putting", where: "home", mins: 10, stage: "both", indoor: true,
      how: "On a putting mat or to a cup or glass on its side: hole 3-footers in a row with your full routine. Restart on a miss.", score: "Best streak", src: SRC.tigerGate }),
    D({ id: "in-low", name: "Towel low-point brushes", area: "strike", where: "home", mins: 10, stage: "both", indoor: true,
      how: "No ball. Lay a towel or line on a mat; make half swings with a wedge so the club brushes the mat on the target side of the line. 30 reps, slow then normal speed.",
      score: "Brushes past the line out of 30", src: SRC.lineDrill }),
    D({ id: "in-clock", name: "Wedge clock rehearsal", area: "wedges", where: "home", mins: 10, stage: "both", indoor: true,
      how: "In front of a mirror or window: 10 swings each to your 7:30, 9:00 and 10:30 backswing lengths with the same tempo. Then close your eyes and feel each length.",
      score: null, src: SRC.pettlep }),
    D({ id: "in-shape", name: "Shape rehearsal (slow motion)", area: "irons", where: "home", mins: 10, stage: "both", indoor: true,
      how: "Slow-motion swings with a mid iron: set the face and path for a draw, then a cut, holding the finish. Picture each ball flight to a real target as you go.",
      score: null, src: SRC.face }),
    D({ id: "in-tee", name: "Tee-shot imagery", area: "long", where: "home", mins: 10, stage: "both", indoor: true,
      how: "Holding your driver in your stance, see and feel 10 tee shots on holes you know: target, shape, landing spot. Then make the swing at full speed without a ball.",
      score: null, src: SRC.pettlep }),
    D({ id: "in-chip", name: "Soft-ball chipping", area: "short", where: "home", mins: 15, stage: "both", indoor: true,
      how: "With foam or soft balls, chip into a basket, chair or cushion from 3–5 yards using different clubs. Pick a landing spot every time.",
      score: "In the target out of 20", src: SRC.pettlep }),
    D({ id: "warmup", name: "D1 pre-round warm-up", area: "mental", where: "course", mins: 60, stage: "both",
      how: "Arrive about an hour early. Light mobility, wedges up to driver, short putts and long lag putts only, just a handful of drivers.",
      score: null, src: SRC.hjgt }),

    D({ id: "quiet-eye", name: "Quiet eye putting", area: "mental", where: "green", mins: 10, stage: "both",
      how: "Before each putt, settle your eyes on the back of the ball for a steady final look (2–3 seconds), keep them still through the stroke and hold until after the ball has gone. 20 putts from 6–10 ft.",
      score: "Putts holed out of 20", src: { label: "Vine 2011: quiet eye training", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3111367" } }),
    D({ id: "imagery", name: "Imagery reps (PETTLEP)", area: "mental", where: "any", mins: 10, stage: "both",
      how: "In golf posture, holding the club, see and feel the shot at real speed to a real target: setup, swing, ball flight, landing. Then hit it. 10 shots, alternate imagined and real.",
      score: null, src: { label: "PETTLEP imagery + practice study", url: "https://etds.lib.ntnu.edu.tw/thesis/detail/567a46fb65b879e813f14c457662536a" } }),
    D({ id: "around21", name: "21 Around the World", area: "putting", where: "green", mins: 15, stage: "game",
      how: "Pressure game with consequences: putts from different spots around the hole, one attempt each. 18–21 excellent, 15–17 good, 12–14 average.",
      score: "Score out of 21", src: { label: "Golf.com: pressure putting games", url: "https://golf.com/instruction/putting/two-putting-games-test-performance-under-pressure/" } }),
    D({ id: "bunker", name: "Bunker splash ladder", area: "short", where: "green", mins: 15, stage: "both",
      how: "10 greenside splashes to varied pins. Measure each to the hole. Tour players average about 10 ft from sand, scratch about 19 ft.",
      score: "Average feet from pin", better: "low", src: { label: "Golf Digest: pros vs scratch", url: "https://www.golfdigest.com/story/statistics-pros-better-than-scratch-golfers-how-do-you-compare" } }),
    D({ id: "primer", name: "Pre-round primer", area: "speed", where: "any", mins: 15, stage: "both",
      how: "Short power session the day before or morning of a round: 3 × 3 jumps, 3 × 3 rotational throws each side, a few max-intent swings. Note how you play after it.",
      score: null, src: { label: "White 2026: in-season priming", url: "https://repository.essex.ac.uk/43057/" } }),

    // ---------- Coach movement library ----------
    D({ id: "k-mob10", name: "Coach's 10-minute mobility", area: "mobility", pillar: "Mobility", where: "any", mins: 10, stage: "both",
      how: "Seated A-frame openers, alternating lunge openers, squat hold extensions, kneeling lat rolls, side extension dropbacks, hamstring single-leg depressions, quad hip extensions. One controlled round.",
      src: SRC.kiranPod, video: SRC.kiranYT.url }),
    D({ id: "k-flow", name: "Hip flow: CARs, Cossacks, 90/90", area: "mobility", pillar: "Mobility", where: "any", mins: 10, stage: "both",
      how: "Controlled articular rotations for hips and shoulders, Cossack squats side to side, 90/90 hip switches. Slow and controlled.",
      src: SRC.kiranResearch, video: SRC.kiranYT.url }),
    D({ id: "k-weight-shift", name: "Squat pattern + lateral pressure shift", area: "mobility", pillar: "Stability", where: "any", mins: 8, stage: "build",
      how: "Rehearse the squat move and the lateral pressure shift into the lead side in golf posture, slowly, then at speed. From the coach's Feb 2024 post: watch the video for the exact feel.",
      src: SRC.kiranSite, video: SRC.kiranYT.url }),
    D({ id: "k-single-leg", name: "Single-leg holds in golf posture", area: "mobility", pillar: "Stability", where: "any", mins: 5, stage: "both",
      how: "Hold golf posture on one leg, 3 × 20 s each side, then add a slow half-swing turn.",
      score: "Seconds held (worse side)", src: SRC.kiranSite }),
    D({ id: "k-4step", name: "Coach's 4-step drill", area: "sequencing", pillar: "Motor control", where: "any", mins: 8, stage: "both",
      how: "1. Backswing 2. Down 3. Left 4. Drive. Slow reps pausing at each step, then blend into one motion at speed.",
      src: SRC.kiran4, video: SRC.kiranYT.url }),
    D({ id: "k-shallow", name: "Shallowing feels (no club)", area: "sequencing", pillar: "Motor control", where: "any", mins: 8, stage: "build",
      how: "The coach's body feels for shallowing in transition without holding a club. Follow his video for the three drills.",
      src: SRC.kiranSite, video: SRC.kiranYT.url }),
    D({ id: "k-hipclear", name: "Clear the hips before release", area: "sequencing", pillar: "Motor control", where: "any", mins: 8, stage: "build",
      how: "Rehearse the hips opening before the arms and club release. Band around the hips optional. Follow his video for the exact drill.",
      src: SRC.kiranSite, video: SRC.kiranYT.url }),
    D({ id: "k-band-swing", name: "Band swing patterns", area: "sequencing", pillar: "Motor control", where: "home", mins: 8, stage: "build",
      how: "Anchor a band and rehearse the swing pattern against light resistance: backswing load, transition, through to finish.",
      src: SRC.kiranSite, video: SRC.kiranYT.url }),

    // ---------- home power & strength (slam ball + bands) ----------
    D({ id: "h-slam", name: "Overhead slam", area: "home", where: "home", mins: 5, stage: "both", how: "3 × 5, max intent, full rest between sets.", src: SRC.mbThrow }),
    D({ id: "h-rot-slam", name: "Rotational side slam", area: "home", where: "home", mins: 5, stage: "both", how: "3 × 4 each side, turn and slam beside your lead foot, max intent.", src: SRC.mbThrow }),
    D({ id: "h-scoop", name: "Split-stance scoop toss", area: "home", where: "home", mins: 5, stage: "both", how: "3 × 4 each side into a sturdy wall or along the ground outside, max intent.", src: SRC.mbThrow }),
    D({ id: "h-cmj", name: "Countermovement jumps", area: "home", where: "any", mins: 3, stage: "both", how: "3 × 3, max height, full reset between jumps.", score: "Best jump (cm)", src: SRC.chhMeta }),
    D({ id: "h-band-squat", name: "Band split squat", area: "home", where: "home", mins: 5, stage: "both", how: "2–4 × 10–15 each leg, stop with 2–3 reps left.", src: SRC.bands }),
    D({ id: "h-band-hinge", name: "Band pull-through", area: "home", where: "home", mins: 5, stage: "both", how: "2–4 × 12–15, hinge at the hips, squeeze glutes at the top.", src: SRC.bands }),
    D({ id: "h-band-row", name: "Band row", area: "home", where: "home", mins: 5, stage: "both", how: "2–4 × 12–15.", src: SRC.bands }),
    D({ id: "h-band-press", name: "Band press", area: "home", where: "home", mins: 5, stage: "both", how: "2–4 × 12–15.", src: SRC.bands }),
    D({ id: "h-band-walk", name: "Band lateral walk", area: "home", where: "home", mins: 3, stage: "both", how: "2–3 × 12 steps each way.", src: SRC.bands }),
    D({ id: "h-pallof", name: "Pallof press", area: "home", where: "home", mins: 4, stage: "both", how: "3 × 10 each side in golf posture, resist the twist.", src: SRC.bands }),
    D({ id: "h-chop", name: "Band woodchop (backswing to impact)", area: "home", where: "home", mins: 5, stage: "both", how: "Anchor high. From the top of the backswing pull down to an impact position in golf posture. Heavy, low-rep: 3 × 2–5 each side.", src: SRC.golfwrxBands }),

    // ---------- full gym ----------
    D({ id: "g-cmj", name: "Countermovement jumps", area: "gym", mins: 3, where: "gym", stage: "both", how: "3 × 3, max height.", score: "Best jump (cm)", src: SRC.chhMeta }),
    D({ id: "g-box", name: "Box jumps or lateral bounds", area: "gym", mins: 3, where: "gym", stage: "both", how: "3 × 3 (bounds: 3 each side), stick the landing.", src: SRC.chhMeta }),
    D({ id: "g-mb-rot", name: "Rotational med ball throw", area: "gym", mins: 5, where: "gym", stage: "both", how: "3 × 4 each side into a wall, max intent.", src: SRC.mbThrow }),
    D({ id: "g-mb-chest", name: "Med ball chest pass / scoop toss", area: "gym", mins: 5, where: "gym", stage: "both", how: "3 × 4, max intent.", src: SRC.mbThrow }),
    D({ id: "g-trapbar", name: "Trap bar deadlift", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-squat", name: "Back squat or goblet squat", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-kbfs", name: "Kettlebell front squat", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.kiranResearch }),
    D({ id: "g-dbbench", name: "Dumbbell bench press", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.kiranResearch }),
    D({ id: "g-landmine", name: "Landmine press", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.chhMeta }),
    D({ id: "g-row", name: "Chest-supported row", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-pullup", name: "Pull-ups or lat pulldown", area: "gym", mins: 6, where: "gym", stage: "both", score: "Reps or kg", src: SRC.oranchuk }),
    D({ id: "g-rfess", name: "Rear-foot elevated split squat", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-latlunge", name: "Lateral lunge", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-hipthrust", name: "Hip thrust", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-rdl", name: "Romanian deadlift", area: "gym", mins: 6, where: "gym", stage: "both", score: "Top set (kg)", src: SRC.oranchuk }),
    D({ id: "g-chop", name: "Cable woodchop in golf posture", area: "gym", mins: 6, where: "gym", stage: "both", src: SRC.golfwrxBands }),
    D({ id: "g-pallof", name: "Pallof press", area: "gym", mins: 6, where: "gym", stage: "both", src: SRC.bands }),
    D({ id: "g-carry", name: "Farmer carry", area: "gym", mins: 6, where: "gym", stage: "both", how: "3 × 30–40 m heavy.", score: "Weight per hand (kg)", src: SRC.chhMeta }),
    D({ id: "g-hang", name: "Dead hang", area: "gym", mins: 6, where: "gym", stage: "both", how: "2–3 holds to near failure.", score: "Best hang (s)", src: SRC.chhMeta }),

    // ---------- tests (baseline week + testing days) ----------
    D({ id: "t-speed", name: "Clubhead / ball speed test", area: "test", where: "range", mins: 15, how: "After a full warm-up, 5 max-effort drivers. Log the best clubhead speed (or ball speed, or carry if you have no monitor).", score: "Best speed (mph) or carry (yd)", src: SRC.kiranResearch }),
    D({ id: "t-cmj", name: "Jump test", area: "test", mins: 5, how: "Best of 3 countermovement jumps (jump-and-reach against a wall, or a phone jump app).", score: "Best jump (cm)", src: SRC.chhMeta }),
    D({ id: "t-throw", name: "Slam ball rotational throw", area: "test", where: "home", mins: 10, how: "Outside, rotational throw for distance, best of 3 each side. Same ball every test.", score: "Best throw, worse side (m)", src: SRC.mbThrow }),
    D({ id: "t-chest", name: "Seated chest throw", area: "test", where: "home", mins: 5, how: "Seated against a wall, chest throw for distance, best of 3.", score: "Best throw (m)", src: SRC.chhMeta }),
    D({ id: "t-hang", name: "Dead hang test", area: "test", where: "gym", mins: 5, how: "One max hang.", score: "Seconds", src: SRC.chhMeta }),
    D({ id: "t-mob", name: "Coach's mobility self-check", area: "test", mins: 10, how: "Five movement tests on his free site: thoracic mobility, hip range, side-flexion symmetry, contralateral coordination, rotational sequencing. Log how many you pass.", score: "Tests passed out of 5", src: SRC.kiranMob }),
    D({ id: "t-vforce", name: "Coach's V-Force check", area: "test", mins: 5, how: "Enter body weight, driver speed, contact quality and jump height on his free calculator. Log the % of body weight it gives you (scratch 195%, tour 211%).", score: "Force (% of body weight)", src: SRC.kiranV }),
    D({ id: "t-putt", name: "Short putt test", area: "test", where: "green", mins: 15, how: "10 putts: 5 from 4 ft and 5 from 6 ft, mixed breaks. Tour: about 97% from 3–5 ft; scratch about 77%.", score: "Holed out of 10", src: SRC.mackenzie }),
    D({ id: "t-lag", name: "Lag test", area: "test", where: "green", mins: 15, how: "10 putts from 30–40 ft, mixed slopes.", score: "% inside 3 ft", src: SRC.adam }),
    D({ id: "t-upd", name: "Up-and-down test", area: "test", where: "green", mins: 30, how: "Par 36: 18 up-and-downs (6 easy, 6 medium, 6 hard), chip and putt out.", score: "Score vs 36", better: "low", src: SRC.adam }),
    D({ id: "t-combine", name: "Wedge combine test", area: "test", where: "range", mins: 30, how: "3 balls each to 60, 70, 80, 90, 100, 120 yd in mixed order. Tour pros average about 16 ft from 50–75 yd and 20 ft from 100–125 yd.", score: "Average feet from target", better: "low", src: SRC.combine }),
    D({ id: "t-carry", name: "Carry yardages, every club", area: "test", where: "range", mins: 40, how: "5 good strikes per club, wedge to driver. Note the average carry for each club in Profile → Equipment.", score: null, src: SRC.straka }),
    D({ id: "t-strike", name: "Strike test (line drill)", area: "test", where: "range", mins: 10, how: "20 short irons off a line. Count strikes that meet the ground on or past it.", score: "% on or past the line", src: SRC.lineDrill }),
    D({ id: "t-bunker", name: "Bunker test", area: "test", where: "green", mins: 15, how: "10 greenside splashes to varied pins, measure each.", score: "Average feet from pin", better: "low", src: { label: "Golf Digest: pros vs scratch", url: "https://www.golfdigest.com/story/statistics-pros-better-than-scratch-golfers-how-do-you-compare" } }),
    D({ id: "t-fairway", name: "Fairway finder test", area: "test", where: "range", mins: 15, how: "14 drivers into a marked fairway, full routine each.", score: "Fairways out of 14", src: SRC.combine }),
    D({ id: "t-windows", name: "Nine windows test", area: "test", where: "range", mins: 15, how: "One ball per window: high, mid, low × draw, straight, cut.", score: "Windows out of 9", src: SRC.nine }),
    D({ id: "t-21", name: "21 Around the World test", area: "test", where: "green", mins: 15, how: "One attempt per spot, full pressure.", score: "Score out of 21", src: { label: "Golf.com: pressure putting games", url: "https://golf.com/instruction/putting/two-putting-games-test-performance-under-pressure/" } }),
    D({ id: "t-qual", name: "18-hole qualifier (test)", area: "test", where: "course", mins: 240, how: "Full qualifier: warm-up, routines, Decade targets. Log the score vs par and how many shots were rushed.", score: "Score vs par", better: "low", src: SRC.roadmap }),
    D({ id: "t-round", name: "Baseline round", area: "test", where: "course", mins: 240, how: "Play a full round as normal. Log score, fairways, greens, putts, up-and-downs and rushed shots.", score: "Score", better: "low", src: SRC.roadmap }),
  ];

  // Full gym templates: alternate A / B. Exercise order: primer → power → strength → core → carry.
  const GYM = {
    A: ["g-cmj", "g-mb-rot", "g-trapbar", "g-dbbench", "g-row", "g-rfess", "g-hipthrust", "g-chop", "g-carry"],
    B: ["g-box", "g-mb-chest", "g-squat", "g-landmine", "g-pullup", "g-latlunge", "g-rdl", "g-pallof", "g-hang"],
    // The coach's 6-week speed block: 5–6 station circuit finishing with max-intent swings.
    K: ["k-flow", "g-mb-rot", "g-kbfs", "g-dbbench", "g-rdl", "g-pallof", "speed-sticks"],
    // In-season maintenance: one heavy lower lift, one push, one pull, short power.
    M: ["g-cmj", "g-mb-rot", "g-trapbar", "g-dbbench", "g-row"],
  };
  // Home sessions alternate A / B so each fits a work-day slot (~35–40 min).
  const HOME = {
    A: ["k-mob10", "h-cmj", "h-slam", "h-rot-slam", "h-band-squat", "h-band-row", "h-pallof"],
    B: ["k-mob10", "h-scoop", "h-band-hinge", "h-band-press", "h-chop", "h-band-walk", "k-4step"],
    short: ["k-mob10", "h-slam", "h-rot-slam"],
  };

  // Sets × reps by gym phase (from the plan's research rules).
  // Gym phases. {rir} is filled with the week's reps-in-reserve target (3 → 2 → 1 across a block).
  const GYM_PHASES = {
    restart: { label: "Restart", dose: "2 × 10–12, stop with about 3 reps left" },
    muscle: { label: "Muscle build", dose: "3 × 8–12, stop with {rir} reps left" },
    strength: { label: "Max strength", dose: "Main lifts 4 × 5–6 with {rir} reps left; accessories 3 × 8" },
    power: { label: "Power", dose: "Main lifts 3 × 3–5 moved fast; follow each heavy set with a jump or throw" },
    kiran1: { label: "Coach speed block: muscle", dose: "Circuit, 3 rounds × 10–12, {rir} reps left; finish with max-intent swings" },
    kiran2: { label: "Coach speed block: max strength", dose: "Circuit, 4 rounds × 4–6, {rir} reps left; finish with max-intent swings" },
    kiran3: { label: "Coach speed block: contrast", dose: "Heavy set then a fast throw or swing straight after, 4 rounds; finish with max-intent swings" },
    maintenance: { label: "In-season maintenance", dose: "2–3 × 4–6 with 2–3 reps left. Keep it short and fresh for golf" },
    deload: { label: "Deload", dose: "Same exercises, half the sets, lighter: stop with 3–4 reps left" },
    off: { label: "Year-end break", dose: "Optional: light full-body session, nothing hard" },
  };
  const PROGRESSION = "Double progression: once every set reaches the top of the rep range at the target reps-left, add the smallest jump (about 2.5 kg lower body, 1–2 kg per dumbbell) next session.";

  // The year: 8 six-week blocks (5 training weeks + a test/deload week), then 3 weeks off.
  // ball: areas rotated through the off-day long-game slot. mental: that block's new skill drills.
  const BLOCKS = {
    1: { name: "Rebuild", season: "Off-season", ball: ["wedges", "irons", "long"], mental: ["preshot", "reset"], skill: "Pre-shot routine + reset",
      gym: ["restart", "restart", "restart", "muscle", "muscle"], full: 2, home: 1 },
    2: { name: "Distance control", season: "Off-season", ball: ["wedges", "wedges", "irons"], mental: ["breath", "quiet-eye"], skill: "Breathing + quiet eye",
      gym: ["muscle", "muscle", "strength", "strength", "strength"], full: 2, home: 1 },
    3: { name: "Speed + long game", season: "Pre-season", ball: ["long", "long", "irons"], mental: ["imagery"], skill: "Imagery",
      gym: ["kiran1", "kiran1", "kiran2", "kiran2", "kiran3"], full: 3, home: 0, kiran: true },
    4: { name: "Shapes + strategy", season: "Pre-season", ball: ["irons", "long", "wedges"], mental: ["decade", "imagery"], skill: "Course management",
      gym: ["strength", "strength", "strength", "power", "power"], full: 2, home: 1 },
    5: { name: "Scoring", season: "In-season", ball: ["wedges", "wedges", "irons"], mental: ["around21", "preshot"], skill: "Pressure training",
      gym: ["maintenance", "maintenance", "maintenance", "maintenance", "maintenance"], full: 1, home: 1, primer: true },
    6: { name: "Competition", season: "In-season", ball: ["wedges", "irons", "long"], mental: ["warmup", "decade"], skill: "Competition routines",
      gym: ["maintenance", "maintenance", "maintenance", "maintenance", "maintenance"], full: 1, home: 1, primer: true },
    7: { name: "Weakest area", season: "In-season", ball: ["wedges", "irons", "long"], mental: ["reflect", "around21"], skill: "Review under pressure",
      gym: ["maintenance", "maintenance", "maintenance", "maintenance", "maintenance"], full: 1, home: 1, primer: true, weakest: true },
    8: { name: "Review + reset", season: "Post-season", ball: ["wedges", "irons", "long"], mental: ["reflect", "preshot"], skill: "Season review",
      gym: ["muscle", "muscle", "muscle", "muscle", "muscle"], full: 2, home: 1, weakest: true },
  };

  // Levels: four pass marks per area on one test. better: high | low.
  const LEVELS = [
    { area: "strike", label: "Strike", test: "t-strike", marks: [50, 70, 85, 95], better: "high", basis: "Golf Buddy target" },
    { area: "putting", label: "Short putts", test: "t-putt", marks: [6, 7, 8, 9], better: "high", basis: "Scratch 77% from 3–5 ft, tour 97%" },
    { area: "lag", label: "Lag putting", test: "t-lag", marks: [40, 55, 70, 80], better: "high", basis: "70% is Adam Young's move-on mark" },
    { area: "short", label: "Up-and-downs", test: "t-upd", marks: [44, 40, 38, 36], better: "low", basis: "Golf Buddy target" },
    { area: "wedges", label: "Wedges", test: "t-combine", marks: [35, 28, 22, 18], better: "low", basis: "Scratch 19–27 ft, tour 16–20 ft" },
    { area: "bunker", label: "Bunker", test: "t-bunker", marks: [30, 24, 19, 12], better: "low", basis: "Scratch 19 ft, tour about 10 ft" },
    { area: "long", label: "Driver", test: "t-fairway", marks: [6, 8, 9, 10], better: "high", basis: "Golf Buddy target" },
    { area: "irons", label: "Shape", test: "t-windows", marks: [3, 5, 7, 9], better: "high", basis: "Golf Buddy target" },
    { area: "pressure", label: "Pressure putting", test: "t-21", marks: [12, 15, 18, 21], better: "high", basis: "Golf.com: 18–21 excellent" },
    { area: "course", label: "Scoring", test: "t-qual", marks: [12, 8, 4, 0], better: "low", basis: "Golf Buddy target" },
  ];


  // Scratch and tour lines for the Stats charts. Only where there's a published number (or a clear estimate from one).
  const BENCH = {
    "t-speed": { scratch: 110, tour: 117, unit: "mph", src: "Trackman combine (scratch or better 110 mph); PGA Tour 2025 average about 117 mph",
      url: "https://www.trackman.com/blog/what-is-club-speed" },
    "t-fairway": { scratch: 7, tour: 8.2, unit: "of 14", src: "Shot Scope: scratch finds 48–51% of fairways, PGA Tour about 58–60%",
      url: "https://golfmonthly.com/features/pga-tour-pro-vs-scratch-handicap-how-the-stats-compare" },
    "t-putt": { tour: 7.8, unit: "of 10", src: "Tour make rates: about 88% from 4 ft and 66–71% from 6 ft",
      url: "https://scramble.golftec.com/blog/2017/09/golf-stats-pga-tour-putting-averages/" },
    "t-combine": { scratch: 23, tour: 19, unit: "ft", src: "PGA Tour average 18 ft 10 in from 50–125 yd; scratch about 19–27 ft",
      url: "https://pgatour.com/stats/detail/340" },
    "t-bunker": { scratch: 19, tour: 10, unit: "ft", src: "PGA Tour proximity from sand about 9–12 ft; scratch about 19 ft",
      url: "https://pgatour.com/stats/stat.375.html" },
    "t-upd": { scratch: 44, tour: 43, unit: "vs 36", estimate: true, src: "Estimated from up-and-down rates: scratch 57% from 0–25 yd (Shot Scope), tour about 5% more",
      url: "https://www.golfmonthly.com/features/the-stats-behind-a-scratch-golfer" },
    "t-vforce": { scratch: 195, tour: 211, unit: "%", src: "Coach's V-Force calculator: scratch 195%, tour 211% of body weight",
      url: "https://thegolfathletex.com/vforce-calculator" },
    "t-qual": { scratch: 0, tour: -3, unit: "vs par", estimate: true, src: "Scratch plays to par by definition; tour players average about 3 under the course rating",
      url: "https://golfmonthly.com/features/pga-tour-pro-vs-scratch-handicap-how-the-stats-compare" },
  };


  // Round stats against scratch and tour, per 18 holes. Only published numbers (or a marked estimate).
  const ROUND_BENCH = {
    fir: { label: "Fairways", unit: "%", scratch: 51, tour: 59, better: "high", src: SRC.roundStats },
    gir: { label: "Greens in regulation", unit: "%", scratch: 56, tour: 66, better: "high", src: SRC.roundStats },
    putts: { label: "Putts", unit: "", scratch: 30.7, tour: 29, better: "low", src: SRC.roundStats },
    upd: { label: "Up-and-downs", unit: "%", scratch: 57, tour: 62, better: "high", estimate: "tour", src: SRC.scratchStats },
    threeP: { label: "Three-putts", unit: "", scratch: 1.3, better: "low", src: SRC.scratchStats },
    doubles: { label: "Doubles or worse", unit: "", scratch: 0.7, better: "low", src: SRC.scratchStats },
  };
  // Which practice area each round stat points to.
  const ROUND_AREA = { fir: "long", gir: "irons", putts: "putting", threeP: "putting", upd: "short", doubles: "course", pen: "course" };

  // The mental toolkit (Play → Mental). Your own cues are saved in Profile and synced.
  const MENTAL = {
    routine: {
      intro: "One routine for every shot, with a clear line between deciding and hitting. Rushing after a bad shot is the two boxes running together.",
      boxes: [
        { key: "think", name: "Think Box", hint: "Behind the ball. Lie, wind, target, miss side, club and shot. Make one clear decision and say it.", def: "Lie, wind, target, safe side. Pick the shot. Say it out loud." },
        { key: "play", name: "Play Box", hint: "Cross the decision line and just play: about 4–9 seconds, one feel, eyes to target, go.", def: "One breath out. Eyes on target. One feel. Go." },
        { key: "memory", name: "Memory Box", hint: "After the shot: keep a good one for a few seconds; for a bad one, note the fact and let it go.", def: "Good shot: hold the finish and enjoy it. Bad shot: name the fact, then reset." },
      ],
      src: [SRC.vision54, SRC.playBox, SRC.cotterill],
    },
    reset: {
      intro: "For your habit of rushing after a bad shot. Do this every time, before you take a club out of the bag.",
      steps: [
        "React for up to 10 seconds. Then it's done.",
        "Two cyclic sighs: two breaths in through the nose, one long breath out.",
        "Say the fact in a few words: \"In the left rough, 150 out.\"",
        "Walk slower than normal to the ball.",
        "Full Think Box. Pick the smart shot, not the hero shot.",
        "Full Play Box. No ball gets hit without the routine.",
      ],
      src: [SRC.balban, SRC.vision54],
    },
    breathing: {
      name: "Cyclic sighing",
      how: "Breathe in through the nose, take a second short breath in to top up, then a long slow breath out through the mouth.",
      why: "In a month-long trial, 5 minutes a day of exhale-focused cyclic sighing improved mood and slowed breathing more than mindfulness meditation.",
      phases: [["In", 2], ["In again", 1], ["Long breath out", 6]],
      src: [SRC.balban],
    },
  };


  // Tournaments: how much to cut training before each kind of event. Volume drops, intensity and frequency stay.
  const TAPER = {
    A: { label: "Main event", days: 14, steps: [[8, 0.75], [2, 0.5]],
      note: "Two-week taper: volume cut step by step to about half, intensity kept the same. That pattern gave the biggest gains across 27 studies." },
    B: { label: "Important", days: 7, steps: [[2, 0.6]],
      note: "One-week step taper: about 40% less volume in the last week, same intensity. Shorter tapers still helped in a 2023 meta-analysis." },
    C: { label: "Club competition", days: 0, steps: [],
      note: "No taper: train as normal, with a prep session the day before." },
    src: [SRC.bosquet, SRC.taper2023],
  };


  // Weather: when an outdoor block is worth swapping. Your own limits in Profile override these.
  const WEATHER = {
    place: { name: "Castleknock", lat: 53.372, lon: -6.41 },
    limits: { wind: 35, gust: 60, rain: 4, frost: 1 },      // km/h sustained, km/h gusts, mm in daylight, °C at 8–10am
    practiceWind: 20,                                       // above this, still go: practise flighting it down
    src: [SRC.openMeteo],
  };


  // Yardage card and club picker. Rules of thumb from Trackman-based research; your own numbers always win.
  const YARDS = {
    tempPer10F: 2,          // yards of carry per club per 10°F away from 75°F
    headPerMph: 0.01,       // headwind: plays about 1% longer per mph
    tailPerMph: 0.005,      // tailwind: about 0.5% shorter per mph
    gapIron: [6, 18],       // flag iron gaps under 6 or over 18 yards (scratch: about 9–14)
    gapWedge: [6, 22],      // wedges and woods can run wider (scratch wedges: about 16–18)
    src: [SRC.tempCarry, SRC.windRule, SRC.gapping],
  };


  // Food and hydration: plain guidance by situation, no calorie counting.
  const FUEL = {
    round: { title: "Before and during a round", points: [
      "Eat a proper meal about 3–4 hours before you tee off: some carbohydrate for fuel, a drink, and a little protein so you don't get hungry halfway round. Too nervous to eat? A fruit smoothie with yoghurt or milk does the job.",
      "On the course, have a small snack every 3–4 holes (a banana, half a sandwich, a cereal bar) so your energy and focus don't dip on the back nine.",
      "Drink little and often: a few mouthfuls every hole or two, more in the heat. On long practice days or competition days, a sports drink adds fluid, salts and a bit of fuel.",
    ], src: ["sda", "pgaHydrate", "golfNutr"] },
    work: { title: "Long day shift", points: [
      "Eat a filling meal before the shift and bring food with you rather than relying on whatever's on the ward.",
      "Keep a water bottle at the station and drink through the shift.",
      "Training after work? Have a snack an hour or two before, so the session isn't done on empty.",
    ], src: ["niosh"] },
    night: { title: "Night shift", points: [
      "Have a proper meal before the shift. Between midnight and 6am, eat as little as you can, or keep it to light snacks (fruit, yoghurt, nuts, a wholegrain sandwich).",
      "Eating at night pushes blood sugar up: in a controlled NIH study, keeping meals to the daytime prevented that rise during simulated night work.",
      "Before your day sleep, have a small breakfast so hunger doesn't wake you, but avoid a big meal in the 1–2 hours before you sleep.",
      "Skip heavy, fatty or spicy food on shift, and keep caffeine light.",
    ], src: ["niosh", "nioshSleep", "scheer"] },
    caffeine: { title: "Caffeine and sleep", points: [
      "Caffeine taken even 6 hours before bed cut sleep by about an hour in a controlled study, and people didn't notice. Have your last coffee at least 6 hours before you plan to sleep, including before day sleep after nights.",
      "Use it early in a shift or before a round, not on the drive home.",
    ], src: ["drake"] },
  };

  // Testing weeks (week 6 of each block). "every" each testing week; "second" on even blocks; "from4" from block 4.
  const TESTS = {
    every: ["t-putt", "t-lag", "t-upd", "t-combine", "t-strike", "t-fairway", "t-windows", "t-speed", "t-cmj", "t-throw", "t-chest", "t-hang", "t-qual"],
    second: ["t-bunker", "t-carry", "t-mob", "t-vforce"],
    from4: ["t-21"],
  };

  // Baseline (test) week, one list of tests per programme day.
  const BASELINE = [
    { title: "Speed + body tests", tests: ["t-speed", "t-cmj", "t-throw", "t-chest", "t-vforce"] },
    { title: "Putting tests", tests: ["t-putt", "t-lag"] },
    { title: "Short game tests", tests: ["t-upd", "t-bunker"] },
    { title: "Wedges, strike + yardages", tests: ["t-combine", "t-strike", "t-carry"] },
    { title: "Mobility check", tests: ["t-mob", "t-hang"] },
    { title: "Baseline round", tests: ["t-round"] },
    { title: "Rest", tests: [] },
  ];

  const AREAS = {
    strike: "Strike", putting: "Putting", short: "Chipping & pitching", wedges: "Wedges", irons: "Irons",
    long: "Long game", speed: "Speed", course: "On-course", mental: "Mental", mobility: "Mobility",
    sequencing: "Sequencing", home: "Home power & bands", gym: "Gym", test: "Tests",
  };

  // Starting profile from the build plan (editable in the app).
  const STARTING_PROFILE = [
    { area: "Strike", issue: "Heavy contact from chips to long irons", focus: "Low-point control first" },
    { area: "Putting", issue: "Short-putt confidence, lag, reading — not putted in months", focus: "Start line → pace → reading" },
    { area: "Chipping & pitching", issue: "Uncomfortable, mostly heavy, no distance or accuracy", focus: "Strike, then landing spots and distance" },
    { area: "Wedges & short irons", issue: "Distance control, aim, contact", focus: "Yardages, ladders, start line" },
    { area: "Mid & long irons", issue: "Contact; long irons hard to launch, push right", focus: "Launch and a small stock draw" },
    { area: "Hybrid & 3-wood", issue: "Low flight, distance, no consistent shape", focus: "Higher stock flight, low option, one shape" },
    { area: "Driver", issue: "Slicing lately; aim and accuracy; needs speed", focus: "Face control, target work, speed programme" },
    { area: "On-course", issue: "Rushing after bad shots, not thinking enough", focus: "Pre-shot checklist + reset routine" },
    { area: "Gym", issue: "Out of the gym for a while", focus: "2–3 week restart, then build" },
  ];

  const CLUBS = ["Driver", "3-wood", "Hybrid", "4-iron", "5-iron", "6-iron", "7-iron", "8-iron", "9-iron", "PW", "GW", "SW", "LW"];

  // Sessions set for a specific day on request (these win over the normal plan for that date).
  const PLANNED = {
    "2026-12-29": { title: "Catch-up: Monday's range · 120 balls", blocks: [
      ["warm", "wedges", "Warm-up: 10 balls", 8, ["r120-warm"]],
      ["wedge", "wedges", "Closest to the pin: wedges, 30 balls", 20, ["r120-wedge"], "Monday's session rebuilt for a 120-ball range. Count your balls: 10 + 30 + 25 + 15 + 25 + 15 = 120."],
      ["iron", "irons", "Closest to the pin: irons, 25 balls", 18, ["r120-iron"]],
      ["green", "long", "Long irons to greens, 15 balls", 12, ["r120-green"]],
      ["fw", "long", "Driver, wood, hybrid to fairways, 25 balls", 18, ["r120-fw"]],
      ["finish", "course", "One-ball finisher, 15 balls", 12, ["r120-finish"], "Night shift tonight: if you're flagging, drop this block and go home."] ] },
    "2026-12-28": { title: "Range · 120 balls (caught up Tuesday)", blocks: [
      ["warm", "wedges", "Warm-up: 10 balls", 8, ["r120-warm"]],
      ["wedge", "wedges", "Closest to the pin: wedges, 30 balls", 20, ["r120-wedge"], "Monday's session rebuilt for a 120-ball range. Count your balls: 10 + 30 + 25 + 15 + 25 + 15 = 120."],
      ["iron", "irons", "Closest to the pin: irons, 25 balls", 18, ["r120-iron"]],
      ["green", "long", "Long irons to greens, 15 balls", 12, ["r120-green"]],
      ["fw", "long", "Driver, wood, hybrid to fairways, 25 balls", 18, ["r120-fw"]],
      ["finish", "course", "One-ball finisher, 15 balls", 12, ["r120-finish"], "Night shift tonight: if you're flagging, drop this block and go home."] ] },
  };
  const api = { PLANNED, SRC, DRILLS, GYM, HOME, GYM_PHASES, PROGRESSION, BLOCKS, LEVELS, BENCH, ROUND_BENCH, ROUND_AREA, MENTAL, TAPER, WEATHER, YARDS, FUEL, TESTS, BASELINE, AREAS, STARTING_PROFILE, CLUBS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBData = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
