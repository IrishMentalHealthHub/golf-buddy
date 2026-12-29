# Golf Buddy

A private, phone-first golf training programme — part of the Buddy family with Roster Buddy, Budget Buddy and Task Buddy. It runs you like a D1 college player with a tour pro's methods on top: the coach sets the plan, you attack it, and anything you miss gets a reason so the plan can react.

## v0.26.1
- Fix: in guided mode, the "Enter each shot" list opened behind the guided screen.

## v0.26.0: enter each shot
- "Enter each shot" on any drill that's scored shot by shot: type feet from the pin, tap Hit or Missed, or type strokes, and the app works out the average or the total live. You can save part-way and come back.
- It works on Today and in guided mode, and the shots are kept with the log.

## v0.25.0: 120-ball range catch-up
- Monday's range session rebuilt for a range with a 120-ball bucket and a set-your-own-yardage closest to the pin: a 10-ball warm-up, 30 wedges (40 to 90 yards), 25 irons (100 to 180), 15 long irons to greens, 25 driver, wood and hybrid to fairways, then a 15-ball one-ball finisher.
- It's on Tuesday 29 December as "Catch-up", and on Monday 28 so you can look back at it.

## v0.24.0: strength through nights
- On nights 3 and 6 of a run, if your check-in shows some energy, the optional session is a 25-minute strength top-up instead of golf. It's trap bar deadlift, dumbbell bench, row and Pallof press at 2 × 5–6, stopping with 3 reps left, with a home version using the slam ball and bands. There are no jumps or speed work on nights.
- The other nights rotate between range, chipping and putting, and a few holes, as before.

## v0.23.0: exact orders on the Today screen
- Each drill in the open block now shows its setup, numbered reps and your target to beat, without tapping in. It hides once the drill is ticked.
- Gym exercises show exact sets, reps, reps left and rest. Main lifts and accessories get their own doses (for example 4 × 5–6 for main lifts, 3 × 8 for accessories in the strength phase), and the power and contrast phases are handled properly.

## v0.22.0: where each session happens
- Every block now has a colour label saying where it happens: Range, Sim bay, Putting green, Chipping green, Course, Gym, Home or Anywhere.
- Today shows "Where:" with every place you need for the day, and Week rows list the places instead of the areas.

## v0.21.1
- Ladder drills now read as plain statements too.

## v0.21.0: plain reading
- On Today, only the "Up next" block is open. Every other block shows one line with its minutes and drill names, and opens when you tap it.
- Each drill now has a plain brief: the objective, the setup and numbered "Do this" steps (for example "30 × 8-iron off the line. Counts if: on or past"), plus your best score to beat. The briefs come from the rep-by-rep scripts in missions.js.
- Guided mode shows the brief right away instead of hiding it under "How to do it".

## v0.20.0: easier to use and look at
- Today has one big Start session button that runs every block in order, one after another.
- Once you've saved the check-in, it shrinks to one line, with Change to edit it.
- Blocks are simpler: just the minutes and one Start button, with "Mark done" and "Skipped it" as plain links. Finished blocks fold away. The level and area tags and the footer hint are gone.
- Week rows show the day type, the minutes and the areas covered.
- Profile, Stats and the food guide fold into headings you tap to open. Library rows show just the drill name.

## v0.19.1
- New sim bay drills: a 5-minute warm-up, the 30-minute closest to the pin game, and a 20-minute long-club session (4 balls each from 6-iron through to driver). Each one has a score to log.
- Today, 28 December, is set to the Swingers session. Sessions planned for a specific day live in GBData.PLANNED and replace the normal plan for that date.

## v0.19.0
- Night runs: the first night of a run gives you a one-hour range session in the morning (strike, wedges to the number, driver fairways), with no gym or speed work.
- Later nights depend on your check-in. If you slept badly it's recovery only. If you have some energy, you get an optional short session that rotates between range, chipping and putting, and a few holes.
- Started on rep-by-rep missions (static/missions.js). They aren't hooked up to the screens yet.

## v0.18.1: "coach" instead of the coach's name

- Drills, the speed block, sources and the coach page now say "coach" (e.g. "Coach's 10-minute mobility", "Coach speed block").

## v0.18.0: handicap tracker

- Play, Rounds: log your Golf Ireland handicap index each time it changes (World Handicap System format, up to 54.0,
  plus handicaps like +1.2), set a goal, see the change since your first entry, delete mistakes.
- Stats: a handicap chart with your goal and scratch lines. The coach view shows it too. Syncs across devices.

## v0.17.0: calendar reminders

- Profile, Reminders: "Add the next 2 weeks to my calendar" downloads a calendar file with alerts: morning check-in,
  sessions on days off and short days (30-minute warning), Sunday weekly review, and "log your round" after tournaments.
  Pick which ones and the times.
- Follows your roster: check-in about an hour before an early shift and mid-afternoon after nights, home sessions 45
  minutes after a long day ends, nothing on night shifts or rest days.
- Why a calendar file: real notifications with the app closed would need the server to read your plan on a schedule,
  but your plan is encrypted and the free server sleeps. Calendar alerts always fire and cost nothing.

## v0.16.0: guided session mode

- Every block on Today has a Start button: a full-screen coach with a big timer for each drill (the block's minutes shared
  across its drills), plus or minus a minute, a rep counter, rest timers for gym and home sessions (60 s to 3 min), the
  drill's how-to, and a score box when the drill has one.
- Beeps, vibration and a spoken cue when time's up ("Next: Coin start line"); voice can be turned off. Keeps the screen on.
- Finishing ticks every drill, saves scores, marks the block done and tells you about any new best. Leaving early keeps
  what you finished.

## v0.15.0: printable week, shortcuts, personal bests and streaks

- Week, "Print this week": a one-page plan with every day's type, shift, blocks and drills, tick boxes and blanks for scores.
- Home screen shortcuts (long-press the app icon, where the phone supports it): Log a round, Record a swing, Breathing,
  Club picker.
- Personal bests: a "New best" message when a score beats every earlier one (lower-is-better tests handled), your best in
  each drill's details, and recent bests on Stats.
- Streaks on Stats: days in a row with training logged (rest days don't break it) and weeks in a row hitting the D1
  minimum of strike, putting, short game and gym three times each (testing weeks are skipped).

## v0.14.0: food and hydration

- Today shows "Food and drink today" for golf days (before and during a round), long day shifts and night shifts
  (with caffeine and sleep), and Library has the full guide. Plain guidance with food examples, no calorie counting.
- Sources: Sports Dietitians Australia, a 2023 golf nutrition review, PGA.com, NIOSH guidance for night-shift nurses,
  an NIH study on daytime meals during night work (Scheer et al. 2021) and Drake et al. 2013 on caffeine and sleep.

## v0.13.0: coach view

- Profile, Coach view (needs sign-in): make a private, read-only link for a coach or playing partner. It shows your
  programme position, this week and last, consistency, levels, test results with scratch and tour numbers, where your shots
  go, recent rounds, upcoming events and your starting profile. Check-ins, notes, videos and your roster are never included.
- End-to-end encrypted: the summary is encrypted on your phone with a key that's only in the link after "#" (never sent to
  the server). It updates each time you sync. Switch it off to delete it; a new link gets a new key.
- New server routes: PUT/DELETE /api/share (signed in), GET /api/share/<id> (encrypted), /coach page.

## v0.12.0: where the shots go (strokes lost estimate)

- Play, Rounds: estimated shots lost against scratch per round, split into off the tee, approach shots, short game, putting
  and penalties, over your last 5 rounds. Putting (your putts minus scratch's 30.7) and penalties come straight from the card;
  the rest of the gap is shared between long and short game by how far greens and up-and-downs trail scratch. The parts add
  up to your real score against par. It's an estimate: shot-by-shot strokes gained needs every shot's position.
- The plan's round focus now uses the biggest loss (0.5 shots a round or more): that practice area gets about 10% more time.

## v0.11.0: yardage card and club picker

- Play, Yards: your carry for every club (same numbers as Profile, Equipment), with each gap checked: under 6 yards or over
  18 (22 for wedges and woods) is flagged. Scratch players usually have about 9–14 yards between irons (MyGolfSpy / Shot Scope).
- Club picker: distance to target, temperature and wind (pre-filled from the forecast for this hour), wind into, helping or
  across. Shows what the shot plays like and the club, with one less and one more. Headwind about 1% per mph, tailwind about
  0.5%, about 2 yards per club per 10°F away from 75°F (Andrew Rice / Trackman).

## v0.10.0: polish pass

- Walked every screen as a new user at 360px wide: nothing spills off the screen.
- Tested sign-up, a second device logging in, and changes syncing both ways; tested reloading offline.
- Fixed: coming back to Play reopened a half-done form instead of your list (forms now close when you leave Play).
- Fixed: "weakest area" showed before anything was tested; the baseline week was called "next testing week".
- Bad weather on a test day now says to move outdoor tests; tests missed for weather carry over.
- Profile reordered: Programme first, then Roster Buddy, Weather, Coach speed block.

## v0.9.0: Coach speed block on demand

- Profile, Coach speed block: start his 6-week block this week or next, any time of year (block 3 already uses it).
- Gym becomes his speed circuit for 6 programme weeks, 3 gym sessions a week, each ending with max-intent swings
  (Golf Buddy runs it as 2 weeks muscle, 2 max strength, 2 contrast). Golf practice carries on as normal; testing weeks stay
  deloads; tapers still apply. Today shows "Coach speed block, week x of 6". Stop it any time. Syncs across devices.
- Card notes his research page result (5 golfers, +8.4 mph average, no control group) and reminds you to test clubhead
  speed in week 1 and week 6.

## v0.8.0: swing videos

- Play, Videos: record a swing with the phone camera or pick one from the gallery, label the club and camera angle
  (face-on or down the line), add a note, and link it to a drill ("Film this drill" in any drill's details).
- Clips stay on the phone (IndexedDB). They are never uploaded or synced, so they use no Render or Neon space.
  "Save to gallery" keeps a copy; clearing the app's data deletes them.
- Player: quarter, half and full speed, frame-by-frame back and forward, a scrub bar, "Mark impact here", and drawn lines
  on the frame (shaft plane, spine angle) with the angle shown.
- Side by side: compare any two clips, play and step both together, and "Line up at impact" starts both just before their
  impact marks.

## v0.7.0: weather check

- Forecast for your place (Castleknock by default; change it in Profile, Weather) from Open-Meteo, free with no account,
  cached for an hour. Practice hours (8am to 8pm) are what count.
- Today shows the forecast. If it's past your limits (wind 35 km/h, gusts 60 km/h, 4 mm of rain likely, frost at 1°C or
  below in the morning, or any thunderstorm), it offers to swap outdoor golf for indoor work: carpet putting, low-point
  brushes, wedge clock rehearsal, shape rehearsal, tee-shot imagery, soft-ball chipping, course planning. Gym, speed and
  home work stay. Undo any time. Never on tournament days.
- A breezy day (20 km/h or more) gets a tip to practise knock-downs instead.
- Week rows show each day's weather. Limits are yours to change in Profile.

## v0.6.0: tournaments, peaking and tapering

- Play, Events: add a tournament (name, course, first day, 1–4 days, and how big it is).
- Main event: two-week taper (practice volume to about 75%, then about 50% in the final week). Important: one-week taper at
  about 60%. Club competition: no taper. Intensity and speed work stay the same; gym keeps the same weights with fewer sets.
  Based on Bosquet et al. 2007 and Wang et al. 2023.
- Day before: prep session (practice round or course walk, feel session, mobility, imagery; no gym or speed). On a work or
  night day it's 15 minutes of putting feel plus imagery.
- Tournament days: warm-up, the round, and a reminder to log it. Warns if your roster has you working.
- Day after: recovery (no gym or speed, golf halved).
- Today shows a banner for taper, prep, tournament and recovery days; Week rows show them too.

## v0.5.0: rounds and the mental game

- New Play tab with two parts.
- Rounds: log score, course, 9 or 18 holes, fairways, greens, putts, up-and-downs, sand saves, three-putts, penalties, doubles,
  rushed shots, how well you kept your routine, and two notes. Last-5 averages per 18 against scratch and tour (Golf Monthly /
  Shot Scope). After 3 rounds, the stat with the biggest gap to scratch gives its practice area about 10% more time; that block
  is tagged on Today.
- Mental: your routine as Think Box / Play Box / Memory Box (Vision54) with your own cues (synced), a step-by-step reset after a
  bad shot for the rushing habit, and a guided cyclic-sighing breathing timer (Balban et al. 2023), plus this block's mental skill.
- Stats: score vs par and rushed shots charts.
- Reset and breathing drills updated to cyclic sighing.

## v0.4.0: Stats tab and weekly review

- New Stats tab. Weekly review for any programme week: % of due work done, done / part-done / missed counts, minutes trained,
  average check-in, work days and nights, the D1 minimum (strike, putting, short game, gym three times a week), why work was missed,
  tests logged that week with the change from last time, and what next week holds (block, testing week, weakest area).
- Levels with a bar for each area (moved here from Profile).
- A chart for every test you've logged, with scratch and tour lines where there's a published number (Trackman, Shot Scope,
  PGA Tour stats, Coach's V-Force), each with its source. Tap a point to see it; the list under each chart has every result.
- Consistency over the last 7 and 28 days.

## v0.3.0: linked to Roster Buddy

- Profile, Roster Buddy: paste the link code from Roster Buddy (Settings, Golf Buddy). Each day's type then follows your shifts:
  long day = work day (one short slot), night = recovery only, the day after nights = rest day, the day before a night = short day,
  study day or transfer / tribunal = short day, sick = rest day, days off and annual leave = full day off.
- Days you change by hand stay as you set them ("Use my roster" puts them back). Days the roster doesn't cover use your usual week.
- Today shows the shift (e.g. "Roster: Long day, 08:00 to 20:00"); Week rows show it too.
- Checks for roster changes when the app opens or comes back to the screen (at most every 15 minutes), or tap Check for changes.
- The shifts arrive encrypted; the key is in the link code and never goes to either server.
- Stopped the 45-second background sync check (it now syncs when you open the app, change something, or come back to it), which saves Render hours and Neon compute.
- Optional env var `ROSTER_ORIGIN` if Roster Buddy is hosted somewhere other than onrender.com.

## v0.2.1: new look

- Light scorecard design: paper card on fairway green, Archivo type, flag yellow for finished work.
- Today's session shows as a scorecard strip; tap a hole to jump to that block.
- Week tab gets the same scorecard grid.
- Cleaner wording throughout.

## v0.2.0 — Full-year programme

- **The year**: baseline week, then eight 6-week blocks (Rebuild, Distance control, Speed + long game, Shapes + strategy, Scoring, Competition, Weakest area, Review + reset). Week 6 of every block is a testing + deload week. 3 weeks off golf at year end, then it repeats
- **Levels**: four levels per area with pass marks (tour/scratch-based where possible). Your level decides how each area is practised (build → transfer → pressure → maintain) and how much time it gets. One pass moves you up; you only drop after failing twice running
- **Testing weeks**: all tests spread over the week automatically, gym deloaded (same sessions, half the sets)
- **Gym**: RIR targets that step 3 → 2 → 1 through each block, double progression, The coach's 6-week speed block in Block 3, in-season maintenance plus a pre-round primer before qualifiers
- **Mental**: a new skill each block (routines, breathing + quiet eye, imagery, course management, pressure training, competition routines)
- **Recovery**: new *Night shift / after nights* day type (sleep first, mobility only), two easy check-ins in a row make the next day light automatically, off-season 2-rest-day reminder
- **Profile**: Your levels and Your year cards
- New drills and tests: quiet eye putting, imagery reps, 21 Around the World, bunker ladder, pre-round primer, strike / bunker / fairway / nine windows / pressure / qualifier tests

## v0.1.0 — Phase 1

- **Baseline week**: day-by-day tests for speed, jump, slam ball throws, putting, up-and-downs, wedge combine, carry yardages for every club, the coach's mobility check and V-Force, and a baseline round
- **Block 1 · Rebuild**: strike and low-point first, putting rebuild, short game, wedges, long game, routines, with blocked practice early and scored games later
- **Gym**: 2–3 week restart, then 6-week muscle → strength → power blocks. Full gym A/B sessions on days off, slam ball + band home sessions (A/B) on work days, built around the coach's method
- **Today tab**: morning check-in (sleep, soreness, energy) that dials the day back when scores are low, the day's session in blocks, tick drills, log scores, mark anything not done with a reason. Work/plans/weather/skipped carries over; wrecked/sore eases off
- **Week tab**: the programme week, day status, and D1 coverage (strike, putting, short game and gym 3+ times a week). Tap a day to open it
- **Library**: every drill with its how-to, score and source (Luke Donald, Tiger, Scheffler, Straka, Adam Young, MacKenzie, the coach, research papers)
- **Profile**: start date, usual week pattern, starting profile and goals, equipment (slam ball, bands, carry yardages), back up / restore
- **Login + sync**: same end-to-end encrypted system as Task Buddy. Invite-only via `ALLOWED_EMAILS`

Stack: Python Flask serving plain HTML/CSS/JS, no build step. Runs locally on port **5007**.

## Run it on your PC (fish)

```fish
cd ~/websites
mv ~/Downloads/golf-buddy-v0.1.0.zip ~/websites/
unzip -o golf-buddy-v0.1.0.zip
cd golf-buddy
python3 -m venv .venv
source .venv/bin/activate.fish
pip install -r requirements-dev.txt
pytest -q
python app.py
```

Open http://127.0.0.1:5007

## Go live: GitHub + Neon + Render

### 1. GitHub
Create a new **private** repo called `golf-buddy` in IrishMentalHealthHub (no README), then:

```fish
cd ~/websites/golf-buddy
git init
git add .
git commit -m "Golf Buddy v0.1.0"
git branch -M main
git remote add origin https://github.com/IrishMentalHealthHub/golf-buddy.git
git push -u origin main
```

### 2. Neon — make the database
Neon console → your existing project → **Databases** → **New database** → `golf_buddy` → **Connect** → copy the connection string.

### 3. Render — new web service
Render → **New** → **Blueprint** → pick the `golf-buddy` repo (it reads `render.yaml`). Then in **Environment** set:

| Key | Value |
|---|---|
| `DATABASE_URL` | the Neon connection string |
| `ALLOWED_EMAILS` | your email |
| `SECRET_KEY` | generated automatically (or paste one) |

Make your own secret key if needed:
```fish
python3 -c "import secrets; print(secrets.token_hex(32))"
```

### 4. On your phone
Open the live link → Profile isn't needed yet: the Today tab walks you through the start date and your usual week. Then **Share → Add to Home Screen**. Sign in (top right) → **Create account** to sync with your PC.

## Updating from a previous version (fish)

```fish
cd ~/websites
mv ~/Downloads/golf-buddy-v0.2.0.zip ~/websites/
unzip -o golf-buddy-v0.2.0.zip
cd golf-buddy
source .venv/bin/activate.fish
pytest -q
git add .
git commit -m "Golf Buddy v0.2.0: full-year programme"
git push
```

## Updating later

```fish
cd ~/websites/golf-buddy
git add .
git commit -m "Golf Buddy v0.x.x"
git push
```

Bump `__version__` in `app.py` and `VERSION` in `static/sw.js` with each release so phones pick up the new files.

## Tests

`pytest -q` runs the API tests (signup, login, lockout, encrypted sync, conflicts), page tests, and the programme logic tests in Node (baseline week, gym phases, D1 coverage on different week patterns, check-in, carry-overs, sync merge).

## Roadmap

- **Phase 2**: read shifts from Roster Buddy; smart re-planning of missed work across the week; weather check
- **Phase 3**: testing days every few weeks, Stats tab with tour vs scratch benchmark lines, weekly review
- **Phase 4**: season blocks, add a tournament, build and taper into it
- **Phase 5**: hole-by-hole round logging, Mental tab, swing video uploads
