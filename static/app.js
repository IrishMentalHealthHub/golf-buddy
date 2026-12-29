/* Golf Buddy — app screens. Data lives on the device (localStorage) and, if you log in,
 * syncs end-to-end encrypted (same system as Task Buddy). */
(function () {
  "use strict";
  const G = window.GBData, P = window.GBPlan, Sync = window.GBSync;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const todayISO = () => P.iso(new Date());
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const fmt = (iso, opts) => P.parse(iso).toLocaleDateString("en-IE", opts || { weekday: "long", day: "numeric", month: "long" });
  const FLAG = '<svg class="flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 21V3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M8 4l10 4-10 4z" fill="currentColor"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // ======================= state =======================
  const KEY = "golfbuddy.state";
  function loadState() { try { return P.normState(JSON.parse(localStorage.getItem(KEY) || "null")); } catch { return P.blankState(); } }
  let S = loadState();
  const now = (prev) => Math.max(Date.now(), ((prev && prev.t) || 0) + 1);
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Couldn't save on this device. Storage may be full."); } }
  function commit() { saveLocal(); render(); markDirty(); }
  function setProfile(fn) { fn(S.profile); S.profile.t = now(S.profile); commit(); }
  window.addEventListener("storage", e => { if (e.key === KEY) { S = loadState(); render(); } });

  // ======================= UI state =======================
  let ciEdit = false; const blkOpen = {};
  let view = "today", selDate = todayISO(), weekOffset = 0, libArea = "all", libQuery = "";
  let missCtx = null, typeDate = null;

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.tm); toast.tm = setTimeout(() => { t.hidden = true; }, 3200);
  }
  function openSheet(id) { $("#" + id).hidden = false; document.body.style.overflow = "hidden"; }
  function closeSheet(id) { $("#" + id).hidden = true; if ($$(".scrim:not([hidden])").length === 0) document.body.style.overflow = ""; }
  $$("[data-close]").forEach(b => b.onclick = () => closeSheet(b.dataset.close));
  $$(".scrim").forEach(sc => sc.addEventListener("click", e => { if (e.target === sc) closeSheet(sc.id); }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".scrim:not([hidden])").forEach(sc => closeSheet(sc.id)); });

  function show(v) {
    if (v !== "play" && typeof stopBreath === "function") stopBreath();
    if (v !== "play") { $$("video").forEach(x => x.pause()); editing = null; if (typeof vid !== "undefined" && vid.mode !== "list") vid = { mode: "list", drill: vid.drill }; }
    view = v;
    $$(".view").forEach(x => x.hidden = x.id !== "view-" + v);
    $$("#tabbar button").forEach(b => b.toggleAttribute("aria-current", b.dataset.view === v));
    window.scrollTo(0, 0);
    render();
  }
  $$("#tabbar button").forEach(btn => btn.onclick = () => { if (btn.dataset.view === "today") selDate = todayISO(); show(btn.dataset.view); });

  function render() {
    if (view === "today") renderToday();
    else if (view === "week") renderWeek();
    else if (view === "library") renderLibrary();
    else if (view === "play") renderPlay();
    else if (view === "stats") renderStats();
    else if (view === "profile") renderProfile();
  }


  // ---- folding cards: long screens show headings; tap one to open it ----
  const foldOpen = {};
  function foldCards(root, openByDefault) {
    root.querySelectorAll(".card").forEach(card => {
      if (card.parentElement.closest(".card") || card.classList.contains("fold")) return;
      const h = card.querySelector(":scope > h3");
      if (!h) return;
      const key = root.id + ":" + h.textContent.trim();
      const open = key in foldOpen ? foldOpen[key] : openByDefault.includes(h.textContent.trim());
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "fold-head"; btn.setAttribute("aria-expanded", String(open));
      h.replaceWith(btn); btn.appendChild(h);
      card.classList.add("fold"); card.classList.toggle("open", open);
      btn.onclick = () => { const o = !card.classList.contains("open"); card.classList.toggle("open", o); btn.setAttribute("aria-expanded", String(o)); foldOpen[key] = o; };
    });
  }

  // ---- plain "what to do" brief for a drill ----
  function briefHTML(id, date, blk, compact) {
    const M = window.GBMissions; if (!M) return "";
    let b; try { b = M.brief(id, { date, phaseDose: blk && blk.dose }); } catch (e) { return ""; }
    if (!b) return "";
    const pb = P.personalBest(S, id), d = P.byId[id];
    const tgt = pb && pb.best ? `Beat ${pb.best.score} (your best)` : d && d.score ? "First go: this sets your benchmark" : "";
    if (compact) return `<div class="brief brief-c">
      ${b.setup.length ? `<p class="brief-setup">${esc(b.setup.join(" "))}</p>` : ""}
      <ol>${b.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
      ${tgt ? `<p class="brief-tgt">${esc(tgt)}</p>` : ""}
    </div>`;
    return `<div class="brief">
      ${d && b.objective !== d.name ? `<p class="brief-obj">${esc(b.objective)}</p>` : ""}
      ${b.setup.length ? `<h4>Set up</h4><ul>${b.setup.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <h4>Do this</h4><ol>${b.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
      ${tgt ? `<p class="brief-tgt">${esc(tgt)}${d && d.score ? `. Log: ${esc(d.score.charAt(0).toLowerCase() + d.score.slice(1))}` : ""}</p>` : ""}
    </div>`;
  }

  // ---- shot-by-shot entry: type each shot, the app works out the score ----
  function hasShots(id) { try { return !!(window.GBMissions && GBMissions.shotList(id, { date: selDate })); } catch (e) { return false; } }
  function openShots(id, date, onSave) {
    const L = GBMissions.shotList(id, { date }); if (!L) return;
    const d = P.byId[id], k = P.logKey(date, id), prev = S.logs[k] || {};
    const shots = L.reps.map((_, i) => prev.shots && prev.shots[i] != null ? String(prev.shots[i]) : "");
    $("#shotName").textContent = d.name;
    const unit = r => r.input === "ft" ? "ft" : r.unit || "";
    const row = (r, i) => r.input === "yes"
      ? `<div class="shot-row"><span>${esc(r.label)}</span><div class="yn">
          <button type="button" data-shot="${i}" data-v="1" aria-pressed="${shots[i] === "1"}">${esc(r.ok)}</button>
          <button type="button" data-shot="${i}" data-v="0" aria-pressed="${shots[i] === "0"}">${esc(r.no)}</button></div></div>`
      : `<label class="shot-row"><span>${esc(r.label)}</span><span class="shot-inp"><input inputmode="decimal" data-shot="${i}" value="${esc(shots[i])}" aria-label="${esc(r.label)}">${unit(r) ? `<i>${esc(unit(r))}</i>` : ""}</span></label>`;
    const body = $("#shotBody");
    body.innerHTML = `<p class="shot-live" id="shotLive"></p><div class="shot-list">${L.reps.map(row).join("")}</div>
      <button type="button" class="primary wide" id="shotSave">Save shots</button>`;
    const live = () => {
      const v = GBMissions.shotScore(id, { date }, shots), n = shots.filter(x => x !== "").length;
      $("#shotLive").innerHTML = `<b>${v == null ? "–" : esc(String(v))}</b> ${esc(d.score)}<br><span>${n} of ${shots.length} shots entered</span>`;
    };
    body.oninput = e => { const i = e.target.dataset.shot; if (i == null) return; shots[+i] = e.target.value.trim(); live(); };
    body.onclick = e => {
      const b = e.target.closest("[data-shot][data-v]");
      if (b) { const i = +b.dataset.shot; shots[i] = shots[i] === b.dataset.v ? "" : b.dataset.v; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(shots[i] === x.dataset.v))); live(); return; }
      if (e.target.id === "shotSave") {
        const v = GBMissions.shotScore(id, { date }, shots), p0 = S.logs[k] || {};
        S.logs[k] = { ...p0, shots: shots.slice(), score: v == null ? (p0.score || "") : String(v), done: v != null ? true : !!p0.done, t: now(p0) };
        commit(); closeSheet("shotScrim");
        const pb = v != null ? P.personalBest(S, id, date) : null;
        toast(pb && pb.isNew ? `New best on ${d.name}: ${pb.score}` : v == null ? "Shots saved" : `Saved: ${v}`);
        if (onSave) onSave(v);
      }
    };
    live(); openSheet("shotScrim");
    const first = body.querySelector("input[data-shot]"); if (first && !shots.some(x => x !== "")) setTimeout(() => first.focus(), 250);
  }
  // ======================= Today =======================
  function renderToday() {
    const el = $("#view-today");
    const isToday = selDate === todayISO();
    if (!S.profile.start) { el.innerHTML = onboardingHTML(); bindOnboarding(); return; }
    const sess = P.session(S, selDate);
    const typeInfo = P.DAY_TYPES[sess.type];
    const head = `
      <div class="day-head">
        <p class="day-when">${esc(isToday ? "Today, " + fmt(selDate, { weekday: "long", day: "numeric", month: "long" }) : fmt(selDate))}</p>
        <h2 id="todayTitle">${esc(sess.preStart ? "No session yet" : mainTitle(sess.title))}</h2>
        <p class="day-sub">${esc(sess.preStart ? "Before your start date" : (sess.mins ? sess.mins + " min. " : "") + blockLine(sess))}</p>
        ${!sess.preStart && P.dayVenues(sess).length ? `<p class="day-where"><b>Where:</b> ${P.dayVenues(sess).map(v => `<span class="venue" data-v="${v}">${esc(P.VENUES[v])}</span>`).join(" ")}</p>` : ""}
        <div class="day-nav">
          <button type="button" class="type-btn" data-act="type" aria-label="Change day type: ${esc(typeInfo.label)}">${esc(typeInfo.label)}<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>
          ${rosterTag(selDate)}
          ${sess.night ? `<span class="tag">Night ${sess.night.no} of this run</span>` : ""}
          ${sess.kiranWeek ? `<span class="tag gold">Coach speed block, week ${sess.kiranWeek} of 6</span>` : ""}
          ${isToday ? "" : `<button type="button" class="back-today" data-act="today">Back to today</button>`}
        </div>
      </div>`;
    if (sess.preStart) {
      el.innerHTML = head + `<div class="card"><h3>Your programme starts ${esc(fmt(S.profile.start))}</h3><p>Week one is the baseline week: tests for speed, putting, short game, wedges, mobility and a round. Change the start date in Profile.</p></div>`;
      return;
    }
    const c = S.checkins[selDate];
    const lvl = P.readinessLevel(P.readiness(c));
    const val = k => (c && c[k] != null) ? c[k] : (k === "soreness" ? 3 : 7);
    const ciShort = c && !ciEdit ? `
      <div class="card checkin ci-done">
        <div class="spread"><p class="ci-line"><b>${lvl ? esc(lvl.label) : "Checked in"}</b> Sleep ${c.sleep}, soreness ${c.soreness}, energy ${c.energy}</p>
        <button type="button" class="link-btn" data-act="ciedit">Change</button></div>
        ${sess.level && sess.level.auto ? `<p class="small">${esc(sess.level.note)}</p>` : lvl && lvl.key !== "go" ? `<p class="small">${esc(lvl.note)}</p>` : ""}
      </div>` : "";
    const checkin = ciShort || `
      <div class="card checkin">
        <div class="spread"><h3>How do you feel?</h3>${c ? '<button type="button" class="link-btn" data-act="ciclose">Done</button>' : ""}</div>
        <div class="sliders">
          ${[["sleep", "Sleep"], ["soreness", "Soreness"], ["energy", "Energy"]].map(([k, l]) => `
            <div class="slider"><label for="ci-${k}">${l} <b id="civ-${k}">${val(k)}/10</b></label>
            <input type="range" id="ci-${k}" min="0" max="10" step="1" value="${val(k)}" data-ci="${k}"></div>`).join("")}
        </div>
        ${sess.level && sess.level.auto ? `<div class="level" data-k="easy"><b>${esc(sess.level.label)}</b>${esc(sess.level.note)}</div>` : ""}
        ${lvl && !(sess.level && sess.level.auto) ? `<div class="level" data-k="${lvl.key}"><b>${esc(lvl.label)}, ${P.readiness(c)} out of 10</b>${esc(lvl.note)}</div>`
        : c ? "" : `<button type="button" class="primary wide" data-act="checkin">Save check-in</button>`}
      </div>`;
    const carry = isToday ? P.carryOvers(S, selDate) : [];
    const carryHTML = carry.length ? `
      <div class="card carry"><p class="carry-h"><b>Catch up if you can</b></p>
      <ul>${carry.map(x => `<li><b>${esc(x.block.title)}</b>, ${esc(fmt(x.date, { weekday: "long" }))} (${esc(P.REASONS[x.reason].toLowerCase())})
        <button type="button" class="link-btn" data-act="madeup" data-date="${x.date}" data-block="${esc(x.block.id)}">Done now</button></li>`).join("")}</ul></div>` : "";
    const next = sess.blocks.find(b => P.blockStatus(S, selDate, b) !== "done" && b.drills.length);
    const blocks = sess.blocks.map(blk => blockHTML(blk, next && next.id === blk.id)).join("");
    const fuel = fuelToday(sess);
    const allDone = sess.blocks.length && !next;
    const go = !sess.blocks.length ? "" : allDone
      ? `<div class="go done"><b>Session done</b><span>Nice work. Log any scores you haven't yet.</span></div>`
      : `<button type="button" class="go" data-act="session"><b>${sess.blocks.some(b => P.blockStatus(S, selDate, b) === "done") ? "Keep going" : "Start session"}</b><span>Next: ${esc(next.title)}, ${next.mins} min</span></button>`;
    el.innerHTML = head + eventBanner(sess) + weatherCard(sess) + cardStrip(sess) + checkin + go + carryHTML + `<div class="sheet-blocks">${blocks}</div>` + fuel;
  }

  // ---- scorecard pieces ----
  const SHORT = { mobility: "Mob", speed: "Speed", strike: "Strike", putting: "Putt", short: "Chip", wedges: "Wedge", irons: "Irons", long: "Long", mental: "Mind", gym: "Gym", home: "Home", test: "Tests", course: "Round", sequencing: "Move" };
  function mainTitle(t) {
    const parts = String(t).split(" · ");
    const x = parts.length > 1 ? parts.slice(1).join(", ") : parts[0];
    return x.charAt(0).toUpperCase() + x.slice(1);
  }
  function blockLine(sess) {
    if (sess.week === 0) return `Baseline week, day ${P.progDay(S, sess.date) + 1} of 7`;
    if (sess.blockNo === 9) return `Year-end break, week ${sess.weekInBlock} of 3`;
    const B = G.BLOCKS[sess.blockNo];
    if (!B) return sess.block;
    return P.isTestWeek(sess.week) ? `Block ${sess.blockNo}: ${B.name}. Testing and deload week` : `Block ${sess.blockNo}: ${B.name}. Week ${sess.weekInBlock} of 6`;
  }
  function cardStrip(sess) {
    if (!sess.blocks.length) return "";
    const st = sess.blocks.map(b => P.blockStatus(S, selDate, b));
    const done = st.filter(x => x === "done").length;
    const cells = sess.blocks.map((b, i) => `<button type="button" class="hole" data-act="jump" data-block="${esc(b.id)}" data-st="${st[i] || ""}" aria-label="${esc(b.title)}, ${b.mins} minutes${st[i] ? ", " + st[i] : ""}">
        <span class="hole-n">${esc(SHORT[b.area] || b.area)}</span><span class="hole-s">${st[i] === "done" ? FLAG : st[i] === "missed" ? "✕" : b.mins}</span></button>`).join("");
    return `<div class="card-strip" role="group" aria-label="Today's session, ${done} of ${sess.blocks.length} blocks done">
      <div class="holes">${cells}<div class="hole total"><span class="hole-n">Total</span><span class="hole-s">${sess.mins}</span></div></div>
      <p class="strip-foot"><span>${done} of ${sess.blocks.length} done</span><span>minutes per block</span></p></div>`;
  }

  function blockHTML(blk, isNext) {
    const st = P.blockStatus(S, selDate, blk);
    const fk = selDate + "|" + blk.id;
    const open = fk in blkOpen ? blkOpen[fk] : !!isNext && st !== "done";
    const rec = S.blocks[P.blockKey(selDate, blk.id)];
    const stTag = st ? `<span class="status ${st}">${{ done: "Done", partial: "Partly done", missed: "Missed" }[st]}${rec && rec.reason ? ": " + esc(P.REASONS[rec.reason].toLowerCase()) : ""}</span>` : "";
    const drills = blk.drills.map(id => {
      const d = P.byId[id]; if (!d) return "";
      const lg = S.logs[P.logKey(selDate, id)] || {};
      return `<li class="drill" data-done="${!!lg.done}">
        <button type="button" class="check" aria-pressed="${!!lg.done}" aria-label="Done: ${esc(d.name)}" data-act="tick" data-drill="${id}" data-block="${esc(blk.id)}">${TICK}</button>
        <button type="button" class="drill-name" data-act="drill" data-drill="${id}"><b>${esc(d.name)}</b><span>${d.mins} min${d.score ? `. Log: ${esc(d.score.charAt(0).toLowerCase() + d.score.slice(1))}` : ""}</span></button>
        ${d.score ? `<input class="score-inp" inputmode="decimal" placeholder="score" aria-label="Score for ${esc(d.name)}: ${esc(d.score)}" data-score="${id}" value="${esc(lg.score == null ? "" : lg.score)}">` : "<span></span>"}
        ${hasShots(id) ? `<button type="button" class="shots-btn" data-act="shots" data-drill="${id}">${lg.shots && lg.shots.some(x => x !== "") ? `Shots entered: ${lg.shots.filter(x => x !== "").length} of ${lg.shots.length}. Edit` : "Enter each shot"}</button>` : ""}
        ${lg.done ? "" : briefHTML(id, selDate, blk, true)}
      </li>`;
    }).join("");
    return `<article class="block" id="blk-${esc(blk.id)}" data-st="${st || ""}" data-open="${open}">
      <div class="block-head">
        <button type="button" class="blk-toggle" data-act="blkfold" data-block="${esc(blk.id)}" aria-expanded="${open}"><span class="spread"><h3><small class="venue" data-v="${P.blockVenue(blk)}">${esc(P.VENUES[P.blockVenue(blk)])}${isNext && st !== "done" ? " · up next" : ""}</small>${esc(blk.title)}</h3>${stTag || '<span class="blk-plus" aria-hidden="true"></span>'}</span>
        <span class="blk-peek">${blk.mins} min. ${esc(blk.drills.map(id => (P.byId[id] || {}).name).filter(Boolean).join(", "))}</span></button>
        <p class="block-sub blk-body">${blk.mins} min${blk.optional ? ". Optional, only if you have energy" : ""}${blk.phaseLabel ? `. ${esc(blk.phaseLabel)}` : ""}${blk.roundFocus ? `. Extra time: your rounds lose most in ${esc(focusLabel(blk.roundFocus).toLowerCase())}` : ""}</p>
        ${blk.dose ? `<div class="dose">${esc(blk.dose)}</div>` : ""}
        ${blk.progression ? `<div class="dose">${esc(G.PROGRESSION)}</div>` : ""}
        ${blk.note ? `<p class="block-note warn">${esc(blk.note)}</p>` : ""}
      </div>
      <ul class="drills">${drills}</ul>
      <div class="block-acts">
        ${st === "done"
          ? `<button type="button" class="link-btn" data-act="blockdone" data-block="${esc(blk.id)}">Undo</button>`
          : `${blk.drills.length ? `<button type="button" class="primary" data-act="guide" data-block="${esc(blk.id)}">Start</button>` : ""}
             <button type="button" class="link-btn" data-act="blockdone" data-block="${esc(blk.id)}">Mark done</button>
             <button type="button" class="link-btn muted-link" data-act="miss" data-block="${esc(blk.id)}">Skipped it</button>`}
      </div>
    </article>`;
  }

  const focusLabel = k => (P.SG_LABEL[k] || (G.ROUND_BENCH[k] || {}).label || k);
  function levelTag(area) {
    const l = P.areaLevel(P.levels(S), area);
    if (l == null) return "";
    const how = l < 2 ? "build" : l < 3 ? "transfer" : l < 4 ? "pressure" : "maintain";
    return `<span class="tag green">Level ${l}, ${how}</span>`;
  }
  function findBlock(date, id) { return P.session(S, date).blocks.find(x => x.id === id); }

  $("#view-today").addEventListener("click", e => {
    const t = e.target.closest("[data-act]"); if (!t) return;
    const act = t.dataset.act;
    if (act === "type") return openType(selDate);
    if (act === "jump") { const el2 = document.getElementById("blk-" + t.dataset.block); if (el2) el2.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); return; }
    if (act === "today") { selDate = todayISO(); return render(); }
    if (act === "swap" || act === "unswap") {
      S.swaps[selDate] = { on: act === "swap", t: now(S.swaps[selDate]) };
      commit();
      return toast(act === "swap" ? "Swapped to indoor work for today" : "Back to the outdoor plan");
    }
    if (act === "drill") return openDrill(t.dataset.drill);
    if (act === "checkin") { ciEdit = false; return saveCheckin(); }
    if (act === "shots") return openShots(t.dataset.drill, selDate);
    if (act === "blkfold") { const k = selDate + "|" + t.dataset.block, a = t.closest(".block"); const o = a.dataset.open !== "true"; blkOpen[k] = o; a.dataset.open = String(o); t.setAttribute("aria-expanded", String(o)); return; }
    if (act === "ciedit") { ciEdit = true; return renderToday(); }
    if (act === "ciclose") { ciEdit = false; return renderToday(); }
    if (act === "session") { const sess = P.session(S, selDate); const nx = sess.blocks.find(b => P.blockStatus(S, selDate, b) !== "done" && b.drills.length); if (nx) startGuide(selDate, nx, true); return; }
    if (act === "tick") {
      const k = P.logKey(selDate, t.dataset.drill), prev = S.logs[k] || {};
      S.logs[k] = { ...prev, done: !prev.done, t: now(prev) };
      const blk = findBlock(selDate, t.dataset.block);
      if (blk && P.blockStatus(S, selDate, blk) === "done" && !prev.done) toast(`${blk.title} done.`);
      return commit();
    }
    if (act === "blockdone") {
      const blk = findBlock(selDate, t.dataset.block); if (!blk) return;
      const bk = P.blockKey(selDate, blk.id), prev = S.blocks[bk];
      const undo = P.blockStatus(S, selDate, blk) === "done";
      S.blocks[bk] = { status: undo ? null : "done", reason: null, t: now(prev) };
      for (const id of blk.drills) { const k = P.logKey(selDate, id), p = S.logs[k] || {}; S.logs[k] = { ...p, done: !undo, t: now(p) }; }
      return commit();
    }
    if (act === "miss") return openMiss(selDate, t.dataset.block);
    if (act === "guide") { const blk = findBlock(selDate, t.dataset.block); if (blk) startGuide(selDate, blk); return; }
    if (act === "madeup") {
      const bk = P.blockKey(t.dataset.date, t.dataset.block), prev = S.blocks[bk] || {};
      S.blocks[bk] = { ...prev, madeUp: true, t: now(prev) };
      toast("Nice. Marked as made up.");
      return commit();
    }
  });
  $("#view-today").addEventListener("input", e => {
    const ci = e.target.dataset.ci;
    if (ci) { $("#civ-" + ci).textContent = e.target.value + "/10"; if (S.checkins[selDate]) saveCheckin(true); }
  });
  $("#view-today").addEventListener("change", e => {
    const id = e.target.dataset.score; if (!id) return;
    const k = P.logKey(selDate, id), prev = S.logs[k] || {};
    const v = e.target.value.trim();
    S.logs[k] = { ...prev, score: v, done: v !== "" ? true : !!prev.done, t: now(prev) };
    commit();
    const pb = v !== "" ? P.personalBest(S, id, selDate) : null;
    if (pb && pb.isNew) toast(`New best on ${P.byId[id].name}: ${pb.score} (was ${pb.prev.score})`);
  });
  function saveCheckin(quiet) {
    const prev = S.checkins[selDate];
    S.checkins[selDate] = { sleep: +$("#ci-sleep").value, soreness: +$("#ci-soreness").value, energy: +$("#ci-energy").value, t: now(prev) };
    if (quiet) { saveLocal(); markDirty(); clearTimeout(saveCheckin.tm); saveCheckin.tm = setTimeout(render, 500); return; }
    commit();
  }

  // ---- onboarding ----
  function onboardingHTML() {
    const t = todayISO();
    return `<div class="day-head"><p class="day-when">D1 + tour pro programme</p><h2 id="todayTitle">Let's set up your programme</h2></div>
      <div class="card"><h3>How it works</h3>
        <p>The coach sets the plan. Every day you get a set session built around your day: gym, range, short game, putting, mental. You attack it, tick it off, and anything you miss gets a reason so the plan can react.</p>
        <p>Week one is a <b>baseline week</b> of tests. Then Block 1 rebuilds strike and putting while the gym restarts gently.</p></div>
      <div class="card"><h3>Start date</h3>
        <div class="field"><label for="obStart">Programme starts</label><input type="date" id="obStart" value="${t}"></div></div>
      <div class="card"><h3>Your usual week</h3>
        <p>Until Roster Buddy is linked (next update), pick what a normal week looks like. You can change any single day later.</p>
        ${patternHTML("ob")}</div>
      <button type="button" class="primary wide" id="obGo">Start my programme</button>`;
  }
  function patternHTML(prefix) {
    return `<div class="week-pattern">${DAYS.map((d, i) => `<div><label for="${prefix}-wd${i}">${d}</label>
      <select id="${prefix}-wd${i}" data-wd="${i}">${P.TYPE_ORDER.map(t => `<option value="${t}"${S.profile.week[i] === t ? " selected" : ""}>${P.DAY_TYPES[t].short}</option>`).join("")}</select></div>`).join("")}</div>`;
  }
  function bindOnboarding() {
    $("#obGo").onclick = () => {
      const start = $("#obStart").value || todayISO();
      setProfile(p => { p.start = start; p.week = DAYS.map((_, i) => $("#ob-wd" + i).value); });
      selDate = todayISO();
      const t = todayISO();
      toast(start > t ? `Set. Your baseline week starts ${fmt(start, { weekday: "long", day: "numeric", month: "short" })}.`
        : start === t ? "You're in. Baseline week starts today." : `You're in: ${P.blockName(P.weekIndex(S, t)).toLowerCase()}.`);
    };
  }

  // ======================= Week =======================
  function renderWeek() {
    const el = $("#view-week");
    if (!S.profile.start) { el.innerHTML = `<h2 class="view-title">Week</h2><div class="card"><p>Set up your programme on the Today tab first.</p></div>`; return; }
    const base = P.progDay(S, todayISO()) >= 0 ? P.weekStart(S, todayISO()) : S.profile.start;
    const start = P.addDays(base, weekOffset * 7);
    const w = P.weekIndex(S, start);
    const rows = [...Array(7)].map((_, i) => {
      const d = P.addDays(start, i), sess = P.session(S, d), st = P.dayStatus(S, d);
      const misses = sess.blocks.filter(bk => (S.blocks[P.blockKey(d, bk.id)] || {}).status === "missed").length;
      return `<button type="button" class="day-row" data-date="${d}" data-today="${d === todayISO()}">
        <div class="day-date"><span>${esc(fmt(d, { weekday: "short" }))}</span><b>${P.parse(d).getDate()}</b></div>
        <div class="day-info"><b>${esc(sess.preStart ? "Before start" : mainTitle(sess.title))}</b>
          <span class="day-what">${esc(P.DAY_TYPES[sess.type].label)}${sess.preStart || !sess.mins ? "" : `, ${sess.mins} min`}${misses ? `, ${misses} missed` : ""}</span>
          ${sess.preStart || !sess.blocks.length ? "" : `<span>${esc((P.dayVenues(sess).map(v => P.VENUES[v]).join(" · ")) || "Anywhere")}</span>`}</div>
        <div class="day-st" data-st="${st || ""}">${st === "done" ? TICK : ""}</div>
      </button>`;
    }).join("");
    const grid = `<div class="week-card" role="table" aria-label="Week at a glance">
      <div class="wk-row wk-head" role="row">${[...Array(7)].map((_, i) => `<span role="columnheader">${esc(fmt(P.addDays(start, i), { weekday: "narrow" }))}</span>`).join("")}</div>
      <div class="wk-row" role="row">${[...Array(7)].map((_, i) => { const d = P.addDays(start, i), st = P.dayStatus(S, d), sess = P.session(S, d);
        return `<button type="button" role="cell" class="wk-cell" data-date="${d}" data-st="${st || ""}" data-today="${d === todayISO()}" aria-label="${esc(fmt(d))}: ${esc(sess.preStart ? "before start" : mainTitle(sess.title))}${st ? ", " + st : ""}">
          <b>${P.parse(d).getDate()}</b><span>${st === "done" ? FLAG : st === "missed" ? "✕" : st === "partial" ? "½" : esc(P.DAY_TYPES[sess.type].short)}</span></button>`; }).join("")}</div></div>`;
    let cover = "";
    const bNo = P.blockOf(w), testWk = P.isTestWeek(w);
    if (testWk) cover = `<div class="card"><h3>Testing + deload week</h3><p>Tests are spread over the week and the gym is lighter: same sessions, half the sets. Your results set your levels for the next block.</p></div>`;
    else if (bNo === 9) cover = `<div class="card"><h3>Year-end break</h3><p>Three weeks with no golf. Light gym or rest only.</p></div>`;
    const restDays = [...Array(7)].filter((_, i) => ["rest", "night"].includes(P.dayType(S, P.addDays(start, i)))).length;
    const restNote = [1, 2, 8].includes(bNo) && !testWk && restDays < 2 ? `<div class="card carry"><h3>Off-season: 2 rest days</h3><p>Off-season blocks aim for 2 rest days a week, like NCAA off-season rules. This week has ${restDays}. Change a day's type if you can.</p></div>` : "";
    if (w >= 1 && !testWk && bNo !== 9) {
      const cv = P.coverage(S, start);
      const core = ["strike", "putting", "short", "gym"];
      cover = `<div class="card"><h3>This week's coverage</h3><p>D1 rule: strike, putting, short game and gym each at least 3 times a week.</p>
        <div class="cover">${core.map(a => `<div data-low="${(cv[a] || 0) < 3}"><span>${esc(G.AREAS[a])}</span><b>${cv[a] || 0}</b></div>`).join("")}
        ${Object.keys(cv).filter(a => !core.includes(a)).map(a => `<div><span>${esc(G.AREAS[a] || a)}</span><b>${cv[a]}</b></div>`).join("")}</div></div>`;
    }
    const pct = P.completion(S, todayISO());
    el.innerHTML = `<h2 class="view-title">Week</h2>
      <div class="week-nav">
        <button type="button" data-wk="-1" aria-label="Previous week"><svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <div><b>${esc(w <= 0 ? P.blockName(w) : bNo === 9 ? "Year-end break" : `Block ${bNo}: ${G.BLOCKS[bNo].name}`)}</b><span class="small muted">${esc(w > 0 && bNo !== 9 ? (testWk ? "Testing week, " : `Week ${P.weekInBlock(w)} of 6, `) : "")}${esc(fmt(start, { day: "numeric", month: "short" }))} – ${esc(fmt(P.addDays(start, 6), { day: "numeric", month: "short" }))}</span></div>
        <button type="button" data-wk="1" aria-label="Next week"><svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
      ${grid}${rows}${cover}${restNote}
      ${pct != null ? `<div class="card"><h3>Last 4 weeks</h3><p>${pct}% of planned blocks done.</p></div>` : ""}
      <button type="button" class="ghost wide" id="printWeek">Print this week</button>
      <p class="small muted">Tap a day to open it. Change a day's type there (e.g. a work day becomes a day off).</p>`;
    $("#printWeek").onclick = () => printWeek(start);
  }
  // One-page plan for the range: every day's blocks and drills with tick boxes.
  function printWeek(start) {
    const w = P.weekIndex(S, start);
    const days = [...Array(7)].map((_, i) => { const d = P.addDays(start, i); return { d, sess: P.session(S, d) }; });
    let el = $("#printSheet");
    if (!el) { el = document.createElement("div"); el.id = "printSheet"; document.body.appendChild(el); }
    el.innerHTML = `<h1>Golf Buddy: week of ${esc(fmt(start, { day: "numeric", month: "long" }))}</h1>
      <p class="ps-sub">${esc(w <= 0 ? P.blockName(w) : P.blockName(w).replace(/ · /g, ", "))}</p>
      ${days.map(({ d, sess }) => { const rs = P.rosterShift(S, d), ev = P.eventContext(S, d);
        return `<section class="ps-day"><h2>${esc(fmt(d, { weekday: "long", day: "numeric", month: "short" }))} <span>${esc(P.DAY_TYPES[sess.type].label)}${rs && rs.code ? `, ${esc(rs.label)}${rs.time ? " " + esc(rs.time) : ""}` : ""}${ev && ev.kind === "event" ? `, ${esc(ev.ev.name)}` : ""}${sess.mins ? `, ${sess.mins} min` : ""}</span></h2>
        ${sess.blocks.length ? `<ul>${sess.blocks.map(b => `<li><b>☐ ${esc(b.title)}</b> <i>${b.mins} min</i>${b.drills.length ? `<span>${b.drills.map(id => P.byId[id] ? esc(P.byId[id].name) + (P.byId[id].score ? " ____" : "") : "").filter(Boolean).join(", ")}</span>` : ""}</li>`).join("")}</ul>` : `<p>Rest.</p>`}</section>`; }).join("")}
      <p class="ps-foot">Blanks are for scores. Tick each block as you go, then log it in the app.</p>`;
    window.print();
  }
  $("#view-week").addEventListener("click", e => {
    const wk = e.target.closest("[data-wk]");
    if (wk) { weekOffset += +wk.dataset.wk; return renderWeek(); }
    const row = e.target.closest(".day-row, .wk-cell");
    if (row) { selDate = row.dataset.date; show("today"); }
  });

  // ======================= Library =======================
  // ---- food and hydration ----
  const fuelSrc = keys => keys.map(k => G.SRC[k]).filter(Boolean);
  function fuelSection(k, open) {
    const F = G.FUEL[k];
    return `<details class="fuel"${open ? " open" : ""}><summary>${esc(F.title)}</summary><ul>${F.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
      <p class="small muted src">${srcLinks(fuelSrc(F.src))}</p></details>`;
  }
  function fuelToday(sess) {
    if (sess.preStart) return "";
    const golf = sess.blocks.some(b => ["course", "strike", "wedges", "irons", "long", "short", "putting"].includes(b.area)) && sess.mins >= 90;
    const keys = sess.type === "night" ? ["night", "caffeine"] : sess.type === "work" ? ["work"] : golf || (sess.event && sess.event.kind === "event") ? ["round"] : [];
    if (!keys.length) return "";
    return `<div class="card fuel-card"><h3>Food and drink today</h3>${keys.map((k, i) => fuelSection(k, false)).join("")}</div>`;
  }

  function renderLibrary() {
    $("#libFuel").innerHTML = `<div class="card fuel-card"><h3>Food and hydration</h3><p class="small">Plain guidance for golf days and shifts. No calorie counting.</p>${Object.keys(G.FUEL).map(k => fuelSection(k, false)).join("")}</div>`;
    const areas = ["all", ...Object.keys(G.AREAS)];
    $("#libAreas").innerHTML = areas.map(a => `<button type="button" class="chip" data-area="${a}" aria-pressed="${libArea === a}">${a === "all" ? "All" : esc(G.AREAS[a])}</button>`).join("");
    const q = libQuery.toLowerCase();
    const list = G.DRILLS.filter(d => (libArea === "all" || d.area === libArea) && (!q || (d.name + " " + (d.how || "") + " " + d.src.label).toLowerCase().includes(q)));
    const groups = {};
    list.forEach(d => (groups[d.area] = groups[d.area] || []).push(d));
    $("#libList").innerHTML = Object.keys(groups).length ? Object.entries(groups).map(([a, ds]) => `<div class="lib-group"><h3>${esc(G.AREAS[a])}</h3>
      ${ds.map(d => `<button type="button" class="lib-item" data-drill="${d.id}"><b>${esc(d.name)}</b><span>${d.mins} min, ${esc(d.src.label)}${d.pillar ? `. Coach pillar: ${esc(d.pillar.toLowerCase())}` : ""}</span></button>`).join("")}</div>`).join("")
      : `<p class="muted">No drills match that.</p>`;    foldCards($("#libFuel"), []);
  }
  $("#libSearch").addEventListener("input", e => { libQuery = e.target.value; renderLibrary(); });
  $("#libAreas").addEventListener("click", e => { const c = e.target.closest("[data-area]"); if (c) { libArea = c.dataset.area; renderLibrary(); } });
  $("#libList").addEventListener("click", e => { const c = e.target.closest("[data-drill]"); if (c) openDrill(c.dataset.drill); });

  function openDrill(id) {
    const d = P.byId[id]; if (!d) return;
    $("#drillName").textContent = d.name;
    const hist = P.history(S, id);
    $("#drillBody").innerHTML = `
      <p class="block-sub">${d.mins} min. ${esc(G.AREAS[d.area])}</p>
      ${briefHTML(id, selDate) || `<div class="drill-sec"><h4>How</h4><p>${esc(d.how || "Follow the sets and reps on your session card.")}</p></div>`}
      <details class="fuel"><summary>Why and more detail</summary><p>${esc(d.how || "")}</p></details>
      ${d.score ? `<div class="drill-sec"><h4>Score</h4><p>${esc(d.score)}. ${d.better === "low" ? "Lower is better" : "Higher is better"}</p></div>` : ""}
      ${(() => { const L = G.LEVELS.find(x => x.test === id); return L ? `<div class="drill-sec"><h4>Level pass marks</h4><p>${L.marks.map((m, i) => `L${i + 1}: ${L.better === "low" ? "≤" : "≥"}${m}`).join(", ")}</p><p class="small muted">${esc(L.basis)}</p></div>` : ""; })()}
      ${hist.length ? `<div class="drill-sec"><h4>Your best</h4><p><b>${esc(P.personalBest(S, id).best.score)}</b> on ${esc(fmt(P.personalBest(S, id).best.date, { day: "numeric", month: "short" }))}</p></div>` : ""}
      ${hist.length ? `<div class="drill-sec"><h4>Your scores</h4><div class="hist">${hist.slice(-12).map(h => `<span>${esc(fmt(h.date, { day: "numeric", month: "short" }))}: ${esc(h.score)}</span>`).join("")}</div></div>` : ""}
      <div class="drill-sec"><h4>Source</h4><p><a href="${esc(d.src.url)}" target="_blank" rel="noopener noreferrer">${esc(d.src.label)}</a></p></div>
      <div class="drill-sec"><button type="button" class="ghost wide" id="drillVid" data-drill="${esc(id)}">Film this drill</button></div>
      ${d.video ? `<div class="drill-sec"><h4>Video</h4><p><a href="${esc(d.video)}" target="_blank" rel="noopener noreferrer">Watch on the coach's YouTube</a></p></div>` : ""}`;
    openSheet("drillScrim");
    $("#drillVid").onclick = () => { closeSheet("drillScrim"); playTab = "videos"; vid = { mode: "new", drill: id }; show("play"); };
  }

  // ======================= Day type sheet =======================
  function openType(date) {
    typeDate = date;
    const cur = P.dayType(S, date), own = S.dayTypes[date] && S.dayTypes[date].v;
    const rs = P.rosterShift(S, date), rt = P.rosterType(S, date);
    $("#typeNote").textContent = rt
      ? `${fmt(date)}. Your roster says ${rs.label.toLowerCase()}${rs.time ? ` (${rs.time})` : ""}, so this is a ${P.DAY_TYPES[rt].label.toLowerCase()}. Change it if your day is different. The session rebuilds to fit.`
      : `${fmt(date)}. Your pattern says ${P.DAY_TYPES[S.profile.week[P.weekday(date)]].label.toLowerCase()}. The session rebuilds to fit.`;
    $("#typeReset").textContent = rt ? "Use my roster" : "Use my weekly pattern";
    $("#typeOpts").innerHTML = P.TYPE_ORDER.map(t => `<button type="button" class="opt" data-type="${t}" aria-pressed="${cur === t}">
      <b>${esc(P.DAY_TYPES[t].label)}</b><span>${{ off: "Full college-style day, about 4 hours plus gym", short: "About 90 minutes", work: "One slot: a home session or a short golf session", night: "Sleep first: gentle mobility and breathing only, no hard training", rest: "Mobility and breathing only" }[t]}</span></button>`).join("");
    $("#typeReset").hidden = !own;
    openSheet("typeScrim");
  }
  $("#typeOpts").addEventListener("click", e => {
    const o = e.target.closest("[data-type]"); if (!o) return;
    const prev = S.dayTypes[typeDate];
    S.dayTypes[typeDate] = { v: o.dataset.type, t: now(prev) };
    closeSheet("typeScrim"); commit();
  });
  $("#typeReset").onclick = () => {
    const prev = S.dayTypes[typeDate];
    S.dayTypes[typeDate] = { v: null, t: now(prev) };
    closeSheet("typeScrim"); commit();
  };

  // ======================= Missed sheet =======================
  function openMiss(date, blockId) {
    const blk = findBlock(date, blockId); if (!blk) return;
    const rec = S.blocks[P.blockKey(date, blockId)] || {};
    missCtx = { date, blockId, st: rec.status === "partial" ? "partial" : "missed" };
    $("#missNote").textContent = `${blk.title}. The reason decides what happens next: work or plans carry the key work forward; wrecked or sore eases off for recovery.`;
    renderMiss(rec.reason);
    openSheet("missScrim");
  }
  function renderMiss(sel) {
    $$("#missSeg button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.st === missCtx.st)));
    $("#missOpts").innerHTML = Object.entries(P.REASONS).map(([k, l]) => `<button type="button" class="opt" data-reason="${k}" aria-pressed="${sel === k}">
      <b>${esc(l)}</b><span>${P.CARRY.has(k) ? "Carries forward to the next days" : "Eases off: no pile-up"}</span></button>`).join("");
  }
  $("#missSeg").addEventListener("click", e => { const x = e.target.closest("[data-st]"); if (x) { missCtx.st = x.dataset.st; renderMiss(); } });
  $("#missOpts").addEventListener("click", e => {
    const o = e.target.closest("[data-reason]"); if (!o) return;
    const bk = P.blockKey(missCtx.date, missCtx.blockId), prev = S.blocks[bk];
    S.blocks[bk] = { status: missCtx.st, reason: o.dataset.reason, madeUp: false, t: now(prev) };
    closeSheet("missScrim");
    toast(P.CARRY.has(o.dataset.reason) ? "Logged. It'll show as carried over." : "Logged. Recovery comes first.");
    commit();
  });








  // ======================= Guided session =======================
  // Full-screen coach for one block: timer per drill, rep counter, rest timer for gym, spoken cues, scores at the end.
  let guide = null;
  const SPEAK = "golfbuddy.speak";
  const speakOn = () => localStorage.getItem(SPEAK) !== "0";
  function say(t) { try { if (speakOn() && "speechSynthesis" in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "en-IE"; speechSynthesis.speak(u); } } catch (e) { /* no speech on this phone */ } }
  function beep() {
    try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 350); } catch (e) { /* silent */ }
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* no vibration */ }
  }
  async function wake(on) {
    try { if (on && "wakeLock" in navigator) guide.lock = await navigator.wakeLock.request("screen"); else if (!on && guide && guide.lock) { await guide.lock.release(); guide.lock = null; } } catch (e) { /* screen may sleep */ }
  }
  const mmss = s2 => `${Math.floor(Math.max(0, s2) / 60)}:${String(Math.max(0, s2) % 60).padStart(2, "0")}`;
  function startGuide(date, blk, chain) {
    const steps = P.guideSteps(blk);
    if (!steps.length) return;
    guide = { chain: !!chain, date, blk, steps, i: 0, left: steps[0].secs, reps: 0, running: false, timer: null, rest: 0, scores: {}, lock: null };
    let el = $("#guide");
    if (!el) { el = document.createElement("div"); el.id = "guide"; el.className = "guide"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "gTitle"); document.body.appendChild(el); }
    el.hidden = false; document.body.style.overflow = "hidden";
    drawGuide(); say(`${blk.title}. First: ${steps[0].name}`);
  }
  function drawGuide() {
    const g = guide, st = g.steps[g.i], last = g.i === g.steps.length - 1;
    $("#guide").innerHTML = `<div class="g-top"><button type="button" class="icon" id="gClose" aria-label="Close guided session"><svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <span class="g-step">${esc(g.blk.title)}, drill ${g.i + 1} of ${g.steps.length}</span>
        <button type="button" class="ghost g-voice" id="gVoice" aria-pressed="${speakOn()}">Voice ${speakOn() ? "on" : "off"}</button></div>
      <h2 id="gTitle">${esc(st.name)}</h2>
      <div class="g-clock" aria-live="off"><b id="gTime">${g.rest > 0 ? mmss(g.rest) : mmss(g.left)}</b><span id="gLabel">${g.rest > 0 ? "Rest" : g.running ? "Go" : "Ready"}</span></div>
      <div class="g-ctrl">
        <button type="button" class="ghost" id="gMinus" aria-label="One minute less">−1 min</button>
        <button type="button" class="primary" id="gPlay">${g.running ? "Pause" : "Start"}</button>
        <button type="button" class="ghost" id="gPlus" aria-label="One minute more">+1 min</button>
      </div>
      <div class="g-reps"><span>Reps</span><button type="button" class="ghost" id="gRepM" aria-label="One rep fewer">−</button><b id="gReps">${g.reps}</b><button type="button" class="primary" id="gRepP" aria-label="One more rep">+1</button></div>
      ${st.gym ? `<div class="g-rest"><span>Rest timer</span>${[60, 90, 120, 180].map(r => `<button type="button" class="chip" data-rest="${r}">${r < 120 ? r + " s" : r / 60 + " min"}</button>`).join("")}</div>` : ""}
      ${st.score ? `<div class="field g-score"><label for="gScore">${esc(st.score)}</label><input id="gScore" inputmode="decimal" value="${esc(g.scores[st.id] ?? "")}" placeholder="score">${GBMissions && GBMissions.shotList(st.id, { date: g.date }) ? `<button type="button" class="shots-btn" id="gShots">Enter each shot</button>` : ""}</div>` : ""}
      ${briefHTML(st.id, g.date, g.blk) || `<p class="g-howtxt">${esc(st.how)}</p>`}
      <div class="g-nav">
        <button type="button" class="ghost" id="gPrev" ${g.i === 0 ? "disabled" : ""}>Back</button>
        <button type="button" class="primary" id="gNext">${last ? "Finish block" : "Next drill"}</button>
      </div>`;
    const tick = () => {
      if (g.rest > 0) { g.rest--; if (g.rest === 0) { beep(); say("Rest over. Next set."); } }
      else { g.left--; if (g.left === 10) say("Ten seconds"); if (g.left <= 0) { g.left = 0; stopTimer(); beep(); say(last ? "Time. Finish the block when you're ready." : `Time. Next: ${g.steps[g.i + 1].name}`); } }
      const t = $("#gTime"); if (t) t.textContent = g.rest > 0 ? mmss(g.rest) : mmss(g.left);
      const l = $("#gLabel"); if (l) l.textContent = g.rest > 0 ? "Rest" : g.running ? "Go" : "Ready";
    };
    const startTimer = () => { if (g.timer) return; g.running = true; g.timer = setInterval(tick, 1000); wake(true); };
    const stopTimer = () => { clearInterval(g.timer); g.timer = null; g.running = false; const b = $("#gPlay"); if (b) b.textContent = "Start"; };
    const keepScore = () => { const i = $("#gScore"); if (i) g.scores[st.id] = i.value.trim(); };
    const gs = $("#gShots"); if (gs) gs.onclick = () => openShots(st.id, g.date, v => { if (v != null) { g.scores[st.id] = String(v); const i = $("#gScore"); if (i) i.value = v; } });
    $("#gPlay").onclick = () => { if (g.running) stopTimer(); else { if (g.left <= 0) g.left = st.secs; startTimer(); $("#gPlay").textContent = "Pause"; } };
    $("#gPlus").onclick = () => { g.left += 60; tick(); g.left++; };
    $("#gMinus").onclick = () => { g.left = Math.max(0, g.left - 60); $("#gTime").textContent = mmss(g.left); };
    $("#gRepP").onclick = () => { g.reps++; $("#gReps").textContent = g.reps; };
    $("#gRepM").onclick = () => { g.reps = Math.max(0, g.reps - 1); $("#gReps").textContent = g.reps; };
    $$("[data-rest]").forEach(b => b.onclick = () => { g.rest = Number(b.dataset.rest); startTimer(); $("#gPlay").textContent = "Pause"; tick(); g.rest++; });
    $("#gVoice").onclick = () => { localStorage.setItem(SPEAK, speakOn() ? "0" : "1"); drawGuide(); };
    $("#gPrev").onclick = () => { keepScore(); stopTimer(); g.i--; g.left = g.steps[g.i].secs; g.reps = 0; g.rest = 0; drawGuide(); };
    $("#gNext").onclick = () => {
      keepScore(); stopTimer();
      if (!last) { g.i++; g.left = g.steps[g.i].secs; g.reps = 0; g.rest = 0; drawGuide(); say(g.steps[g.i].name); return; }
      finishGuide(true);
    };
    $("#gClose").onclick = () => { keepScore(); stopTimer(); if (confirm("Leave the guided session? Drills you finished will be ticked.")) finishGuide(false); };
  }
  function finishGuide(all) {
    const g = guide; if (!g) return;
    clearInterval(g.timer); wake(false);
    try { speechSynthesis.cancel(); } catch (e) { /* no speech */ }
    const upto = all ? g.steps.length : g.i;
    g.steps.slice(0, upto).forEach(st => { const k = P.logKey(g.date, st.id), p = S.logs[k] || {}; S.logs[k] = { ...p, done: true, ...(g.scores[st.id] ? { score: g.scores[st.id] } : {}), t: now(p) }; });
    Object.entries(g.scores).forEach(([id, v]) => { if (!v) return; const k = P.logKey(g.date, id), p = S.logs[k] || {}; S.logs[k] = { ...p, score: v, done: true, t: now(p) }; });
    if (all) { const bk = P.blockKey(g.date, g.blk.id); S.blocks[bk] = { status: "done", reason: null, t: now(S.blocks[bk]) }; }
    $("#guide").hidden = true; document.body.style.overflow = "";
    const bests = Object.keys(g.scores).map(id => ({ id, pb: P.personalBest(S, id, g.date) })).filter(x => x.pb && x.pb.isNew);
    const chain = g.chain && all;
    guide = null;
    commit();
    toast(bests.length ? `Block done. New best on ${P.byId[bests[0].id].name}!` : all ? "Block done" : "Progress saved");
    if (chain) {
      const nx = P.session(S, g.date).blocks.find(x => P.blockStatus(S, g.date, x) !== "done" && x.drills.length);
      if (nx) setTimeout(() => startGuide(g.date, nx, true), 900);
    }
  }


  // ======================= Calendar reminders =======================
  function remindSettings() { const D = P.REMIND_DEFAULT, r = S.reminders || {}; return { ...D, ...r, on: { ...D.on, ...(r.on || {}) } }; }
  function remindersHTML() {
    if (!S.profile.start) return "";
    const R = remindSettings();
    const row = (k, label, time) => `<label class="rm-row"><input type="checkbox" data-rm="${k}" ${R.on[k] ? "checked" : ""}><span>${label}</span>${time ? `<input type="time" data-rmt="${time}" value="${esc(R[time])}" aria-label="${label} time">` : ""}</label>`;
    return `<div class="card"><h3>Reminders</h3>
      <p class="small">Add the next two weeks to your phone's calendar with alerts. Your calendar fires them even when Golf Buddy is closed, and it uses nothing on the server.</p>
      ${row("checkin", "Morning check-in", "checkin")}
      ${row("session", "Session on days off and short days (30 min warning)", "session")}
      ${row("review", "Sunday weekly review", "review")}
      ${row("round", "Log your round after a tournament", null)}
      <p class="small muted">Follows your roster: check-in an hour before an early shift and mid-afternoon after nights, home sessions 45 minutes after a long day ends, nothing during night shifts or before day sleep.</p>
      <button type="button" class="primary wide" id="rmAdd">Add the next 2 weeks to my calendar</button>
      <p class="small muted">Do this again every week or two, or after your roster changes. Most calendars update the same events; if yours shows doubles, delete the old Golf Buddy events first.</p></div>`;
  }
  function bindReminders() {
    if (!$("#rmAdd")) return;
    const save = () => {
      const R = remindSettings();
      $$("[data-rm]").forEach(c => { R.on[c.dataset.rm] = c.checked; });
      $$("[data-rmt]").forEach(i => { if (/^\d{2}:\d{2}$/.test(i.value)) R[i.dataset.rmt] = i.value; });
      S.reminders = { ...R, t: now(S.reminders) }; saveLocal(); markDirty();
    };
    $$("[data-rm], [data-rmt]").forEach(i => i.onchange = save);
    $("#rmAdd").onclick = () => {
      save();
      const ev = P.reminderEvents(S, todayISO(), 14);
      if (!ev.length) return toast("Nothing to remind you about yet");
      const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      const blob = new Blob([P.toICS(ev, stamp)], { type: "text/calendar" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `golf-buddy-reminders-${todayISO()}.ics`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(`${ev.length} reminders ready: open the file to add them to your calendar`);
    };
  }

  // ======================= Coach view =======================
  const SHARE_SENT = "golfbuddy.shareSent";
  let shareBusy = false;
  async function publishShare(force) {
    const sh = S.share;
    if (!sh || !sh.on || !sh.id || !sh.key || !acct.email || shareBusy) return false;
    const snap = P.coachSnapshot(S, todayISO());
    if (!snap) return false;
    const body = JSON.stringify(snap), sig = sh.id + "|" + body.length + "|" + body.slice(0, 64) + "|" + body.slice(-64) + "|" + todayISO();
    if (!force && localStorage.getItem(SHARE_SENT) === sig) return false;
    shareBusy = true;
    try {
      const box = await GBShare.encrypt(snap, sh.key);
      const r = await Sync.api("/api/share", "PUT", { id: sh.id, ...box });
      if (!r.ok) throw new Error(r.data && r.data.error || "share failed");
      localStorage.setItem(SHARE_SENT, sig);
      return true;
    } finally { shareBusy = false; }
  }
  function coachCardHTML() {
    const sh = S.share;
    if (!acct.email) return `<div class="card"><h3>Coach view</h3><p class="small">Send a coach or playing partner a private, read-only page of your week, levels, tests and rounds. Sign in first (top right) so there's somewhere to keep it.</p></div>`;
    if (!sh.on) return `<div class="card"><h3>Coach view</h3>
      <p class="small">A private, read-only page of your programme, this week and last, levels, test results, rounds and where your shots go. They can't change anything. Check-ins, notes, videos and your roster are never included.</p>
      <p class="small">It's encrypted on this phone with a key that's only in the link, so even the server can't read it. Anyone with the link can, so send it only to people you choose.</p>
      <button type="button" class="primary wide" id="coachOn">Make a coach link</button></div>`;
    const url = GBShare.link(location.origin, sh);
    return `<div class="card"><h3>Coach view</h3>
      <p class="small"><b>On.</b> The page updates each time you sync.</p>
      <div class="field"><label for="coachUrl">Coach link</label><textarea id="coachUrl" rows="3" readonly spellcheck="false">${esc(url)}</textarea></div>
      <div class="sheet-acts"><button type="button" class="ghost" id="coachCopy">${navigator.share ? "Share link" : "Copy link"}</button><a class="ghost" href="${esc(url)}" target="_blank" rel="noopener">Preview</a></div>
      <button type="button" class="link-btn danger" id="coachOff">Switch off the link</button>
      <p class="small muted">Switching off deletes it from the server. A new link next time gets a new key, so old links stop working for good.</p></div>`;
  }
  function bindCoachCard() {
    if ($("#coachOn")) $("#coachOn").onclick = async () => {
      const n = GBShare.newShare();
      S.share = { on: true, id: n.id, key: n.key, t: now(S.share) };
      commit();
      try { await publishShare(true); toast("Coach link ready"); } catch (e) { toast("Link made. It goes live when you're back online."); }
      renderProfile();
    };
    if ($("#coachCopy")) $("#coachCopy").onclick = async () => {
      const url = $("#coachUrl").value;
      try { if (navigator.share) await navigator.share({ title: "My Golf Buddy summary", url }); else { await navigator.clipboard.writeText(url); toast("Link copied"); } }
      catch (e) { if (e && e.name !== "AbortError") { $("#coachUrl").select(); toast("Select the link and copy it"); } }
    };
    if ($("#coachOff")) $("#coachOff").onclick = async () => {
      if (!confirm("Switch off the coach link? Anyone who has it won't be able to open it any more.")) return;
      try { const r = await Sync.api("/api/share", "DELETE", {}); if (!r.ok && r.status !== 0) throw new Error(); }
      catch (e) { toast("Couldn't reach the server. Try again."); return; }
      localStorage.removeItem(SHARE_SENT);
      S.share = { on: false, id: null, key: null, t: now(S.share) };
      commit(); toast("Coach link switched off");
    };
  }

  // ======================= Coach speed block (on demand) =======================
  function kiranCardHTML() {
    if (!S.profile.start) return "";
    const st = P.kiranStatus(S, todayISO());
    const src = `<p class="small muted src"><a href="${esc(G.SRC.kiranResearch.url)}" target="_blank" rel="noopener">${esc(G.SRC.kiranResearch.label)}</a></p>`;
    const what = `<p class="small">Six weeks, three gym sessions a week, every session finishing with max-intent swings. Gym switches to the coach's speed circuit, which Golf Buddy runs as two weeks of muscle, two of max strength, then two of contrast work (a heavy set straight into a fast throw or swing). Golf practice carries on as normal. Testing weeks stay as deloads.</p>
      <p class="small">On his research page, 5 golfers averaged +8.4 mph of clubhead speed over the 6 weeks. That was a small group with no control group, so treat it as a guide, not a promise.</p>`;
    if (st && !st.done) return `<div class="card kiran-card"><h3>Coach speed block</h3>
      <p><b>${st.upcoming ? `Starts ${esc(fmt(st.start))}` : `Week ${st.week} of 6`}</b>, ending ${esc(fmt(st.end, { day: "numeric", month: "long" }))}.</p>
      <p class="small">Test your clubhead speed in the first week and again in week 6 (log it on the "Clubhead / ball speed test" in Library) so the Stats tab shows what you gained.</p>
      ${what}<button type="button" class="ghost danger" id="kStop">Stop the block</button>${src}</div>`;
    const nextMon = P.weekStart(S, P.addDays(todayISO(), 7));
    return `<div class="card kiran-card"><h3>Coach speed block</h3>
      ${st && st.done ? `<p class="small"><b>Last block finished ${esc(fmt(st.end, { day: "numeric", month: "long" }))}.</b></p>` : ""}
      ${what}
      <div class="sheet-acts"><button type="button" class="primary" id="kNext">Start ${esc(fmt(nextMon, { weekday: "short", day: "numeric", month: "short" }))}</button><button type="button" class="ghost" id="kNow">Start this week</button></div>
      <p class="small muted">Block 3 of your year already uses it, so you don't need to start it then.</p>${src}</div>`;
  }
  function bindKiranCard() {
    const start = d => {
      S.kiran = { on: true, start: d, t: now(S.kiran) };
      commit();
      toast(`Coach speed block starts ${fmt(P.weekStart(S, d), { weekday: "short", day: "numeric", month: "short" })}`);
    };
    if ($("#kNext")) $("#kNext").onclick = () => start(P.weekStart(S, P.addDays(todayISO(), 7)));
    if ($("#kNow")) $("#kNow").onclick = () => start(P.weekStart(S, todayISO()));
    if ($("#kStop")) $("#kStop").onclick = () => {
      if (!confirm("Stop the Coach speed block? Gym goes back to your normal programme.")) return;
      S.kiran = { on: false, start: null, t: now(S.kiran) };
      commit(); toast("Coach speed block stopped");
    };
  }

  // ======================= Weather =======================
  let wxDays = (GBWeather.cached() || {}).days || null, wxFinds = [], wxBusy = false;
  async function loadWeather(force) {
    const days = await GBWeather.load(P.weatherPlace(S), force);
    if (!days) return;
    wxDays = days;
    if (view === "today" || view === "week") render();
  }
  const wxJudge = date => wxDays && wxDays[date] ? GBWeather.judge(wxDays[date], P.weatherLimits(S), G.WEATHER.practiceWind) : null;
  function wxWord(date) {
    const d = wxDays && wxDays[date];
    if (!d) return "";
    const j = wxJudge(date);
    return ` ${GBWeather.short(d)}${j && j.level === "swap" ? " (bad weather)" : ""}.`;
  }
  function weatherCard(sess) {
    if (sess.event && sess.event.kind === "event") return "";
    const d = wxDays && wxDays[selDate];
    const sw = S.swaps[selDate] && S.swaps[selDate].on;
    const outdoor = sess.blocks.some(b => P.OUTDOOR.includes(b.area));
    if (!d) return sw ? `<div class="card wx-card"><p><b>Swapped to indoor work.</b> <button type="button" class="link-btn" data-act="unswap">Undo</button></p></div>` : "";
    const j = wxJudge(selDate);
    const place = P.weatherPlace(S).name;
    const line = `${d.tMax != null ? Math.round(d.tMax) + "°C" : ""}${d.rain >= 0.5 ? `, ${d.rain} mm of rain` : ", dry"}${`, wind up to ${d.wind} km/h`}${d.gust >= 40 ? ` (gusts ${d.gust})` : ""}`;
    if (sw) return `<div class="card wx-card" data-k="swap"><h3>Indoor day</h3><p class="small">${esc(place)}: ${esc(line)}.</p>
      <p>Outdoor blocks are swapped for indoor work.</p><button type="button" class="ghost" data-act="unswap">Undo, train outside</button></div>`;
    if (j.level === "swap" && outdoor) return `<div class="card wx-card" data-k="swap"><h3>${j.safety ? "Stay off the course" : "Poor weather for practice"}</h3>
      <p class="small">${esc(place)}: ${esc(line)}.</p><ul class="small">${j.why.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <button type="button" class="primary wide" data-act="swap">Swap outdoor blocks for indoor work</button>
      <p class="small muted">Gym, speed and home work stay as planned. You can undo it.</p></div>`;
    const outTests = sess.blocks.some(b => b.area === "test" && b.drills.some(id => ["range", "green", "course"].includes((P.byId[id] || {}).where)));
    if (j.level === "swap" && !outdoor && outTests) return `<div class="card wx-card" data-k="swap"><h3>Poor weather for outdoor tests</h3>
      <p class="small">${esc(place)}: ${esc(line)}.</p><ul class="small">${j.why.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="small">Wind and rain skew test scores. Do the indoor and gym tests today, and move the range, green and course tests to a calmer day this week (tap Didn't finish, then pick Weather, and they carry over).</p></div>`;
    if (j.level === "wind" && outdoor) return `<div class="card wx-card" data-k="wind"><p><b>Windy but playable.</b> ${esc(line)}. Hit some knock-down shots and play for the wind: it's practice for real rounds.</p></div>`;
    return `<p class="wx-line small">${esc(place)}: ${esc(line)}.</p>`;
  }
  function weatherSettingsHTML() {
    const pl = P.weatherPlace(S), L = P.weatherLimits(S);
    return `<div class="card"><h3>Weather</h3>
      <p class="small">Forecast for <b>${esc(pl.name)}</b>. When it's beyond your limits, Today offers to swap outdoor practice for indoor work.</p>
      <div class="field"><label for="wxFind">Change place</label><span class="pair2"><input id="wxFind" type="text" autocomplete="off" placeholder="Town or course"><button type="button" class="ghost" id="wxGo" ${wxBusy ? "disabled" : ""}>Find</button></span></div>
      ${wxFinds.length ? `<div class="opt-list">${wxFinds.map((f, i) => `<button type="button" class="opt" data-wxi="${i}"><b>${esc(f.name)}</b></button>`).join("")}</div>` : ""}
      <div class="grid2">
        <div class="field"><label for="wxWind">Wind limit (km/h)</label><input id="wxWind" type="number" inputmode="numeric" min="10" max="80" value="${L.wind}"></div>
        <div class="field"><label for="wxGust">Gust limit (km/h)</label><input id="wxGust" type="number" inputmode="numeric" min="20" max="120" value="${L.gust}"></div>
        <div class="field"><label for="wxRain">Rain limit (mm in the day)</label><input id="wxRain" type="number" inputmode="decimal" min="0" max="50" step="0.5" value="${L.rain}"></div>
        <div class="field"><label for="wxFrost">Frost below (°C, morning)</label><input id="wxFrost" type="number" inputmode="decimal" min="-5" max="5" step="0.5" value="${L.frost}"></div>
      </div>
      <p class="small muted">Thunderstorms always trigger the offer. <a href="${G.WEATHER.src[0].url}" target="_blank" rel="noopener">${esc(G.WEATHER.src[0].label)}</a></p>
    </div>`;
  }
  function bindWeatherSettings() {
    $("#wxGo").onclick = async () => {
      const q = $("#wxFind").value.trim();
      if (q.length < 2) return;
      wxBusy = true;
      try { wxFinds = await GBWeather.findPlace(q); if (!wxFinds.length) toast("No place found with that name"); }
      catch (e) { toast("Couldn't search right now. Try again later."); }
      wxBusy = false; renderProfile();
    };
    $$("[data-wxi]").forEach(b => b.onclick = () => {
      const f = wxFinds[Number(b.dataset.wxi)];
      S.weather = { ...S.weather, place: f, t: now(S.weather) };
      wxFinds = []; commit(); toast(`Forecast now for ${f.name}`); loadWeather(true);
    });
    const lim = () => {
      const v = (id, lo, hi, def) => { const n = Number($(id).value); return Number.isFinite(n) && $(id).value !== "" ? Math.min(hi, Math.max(lo, n)) : def; };
      const D = G.WEATHER.limits;
      S.weather = { ...S.weather, limits: { wind: v("#wxWind", 10, 80, D.wind), gust: v("#wxGust", 20, 120, D.gust), rain: v("#wxRain", 0, 50, D.rain), frost: v("#wxFrost", -5, 5, D.frost) }, t: now(S.weather) };
      saveLocal(); markDirty();
    };
    ["#wxWind", "#wxGust", "#wxRain", "#wxFrost"].forEach(id => $(id).onchange = lim);
  }

  // ======================= Play: rounds + mental =======================
  let playTab = "rounds", editing = null;   // editing: null, "new" or a round id
  let breathTimer = null;
  const RB_LABEL = { vsPar: "Score vs par", fir: "Fairways", gir: "Greens", putts: "Putts", upd: "Up-and-downs", sand: "Sand saves",
    pen: "Penalties", threeP: "Three-putts", doubles: "Doubles or worse", rushed: "Rushed shots", routine: "Routine kept" };
  const vsParTxt = v => v == null ? "" : v === 0 ? "level" : v > 0 ? `+${v}` : `${v}`;
  const rid = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function renderPlay() {
    const el = $("#view-play");
    stopBreath();
    el.innerHTML = `<h2 class="view-title">Play</h2>
      <div class="seg" role="tablist">
        <button type="button" role="tab" data-pt="rounds" aria-pressed="${playTab === "rounds"}">Rounds</button>
        <button type="button" role="tab" data-pt="events" aria-pressed="${playTab === "events"}">Events</button>
        <button type="button" role="tab" data-pt="mental" aria-pressed="${playTab === "mental"}">Mental</button>
        <button type="button" role="tab" data-pt="videos" aria-pressed="${playTab === "videos"}">Videos</button>
        <button type="button" role="tab" data-pt="yards" aria-pressed="${playTab === "yards"}">Yards</button>
      </div>
      ${playTab === "rounds" ? (editing ? roundFormHTML() : roundsHTML()) : playTab === "events" ? (editing ? eventFormHTML() : eventsHTML()) : playTab === "videos" ? `<div id="vidRoot"><p class="muted">Loading your clips…</p></div>` : playTab === "yards" ? yardsHTML() : mentalHTML()}`;
    $$("[data-pt]").forEach(b => b.onclick = () => { playTab = b.dataset.pt; editing = null; vid = { mode: "list" }; renderPlay(); });
    if (playTab === "rounds") editing ? bindRoundForm() : bindRounds();
    else if (playTab === "events") editing ? bindEventForm() : bindEvents();
    else if (playTab === "videos") renderVideos();
    else if (playTab === "yards") bindYards();
    else bindMental();
  }

  // ---------- rounds list ----------
  function roundsHTML() {
    const list = P.roundList(S), st = P.roundStats(S, 5), focus = P.roundFocus(S);
    const rows = Object.entries(G.ROUND_BENCH).map(([k, b]) => {
      const v = st.avg[k];
      const vs = v == null ? "" : (b.better === "high" ? v >= b.scratch : v <= b.scratch) ? "at or better than scratch" : "behind scratch";
      return `<tr><th scope="row">${esc(b.label)}</th><td><b>${v == null ? "–" : v + b.unit}</b></td><td>${b.scratch}${b.unit}</td><td>${b.tour == null ? "–" : b.tour + b.unit}${b.estimate === "tour" ? "*" : ""}</td><td class="vs" data-ok="${vs === "at or better than scratch"}">${v == null ? "" : vs === "behind scratch" ? "behind" : "on par"}</td></tr>`;
    }).join("");
    return `<button type="button" class="primary wide" id="newRound">Log a round</button>
      ${handicapHTML()}
      ${st.count ? `<div class="card">
        <h3>Last ${st.count} round${st.count === 1 ? "" : "s"}</h3>
        <p class="small">Average ${vsParTxt(st.avg.vsPar)} vs par per 18${st.avg.rushed != null ? `, ${st.avg.rushed} rushed shots` : ""}${st.avg.routine != null ? `, routine kept ${st.avg.routine}/10` : ""}.</p>
        <table class="cmp"><thead><tr><th scope="col">Per 18</th><th scope="col">You</th><th scope="col">Scratch</th><th scope="col">Tour</th><th scope="col"><span class="sr">Against scratch</span></th></tr></thead><tbody>${rows}</tbody></table>
        <p class="small muted">*Estimate. Sources: <a href="${G.ROUND_BENCH.fir.src.url}" target="_blank" rel="noopener">${esc(G.ROUND_BENCH.fir.src.label)}</a>; <a href="${G.ROUND_BENCH.upd.src.url}" target="_blank" rel="noopener">${esc(G.ROUND_BENCH.upd.src.label)}</a>.</p>
        ${focus ? `<div class="level" data-k="steady"><b>Biggest loss: ${esc(focusLabel(focus.stat).toLowerCase())}</b>${focus.sg ? `About ${focus.lost} shots a round against scratch.` : `You average ${focus.you}${G.ROUND_BENCH[focus.stat].unit} against scratch ${focus.scratch}${G.ROUND_BENCH[focus.stat].unit}.`} ${esc(G.AREAS[focus.area] || focus.area)} sessions get about 10% more time until it closes.</div>`
          : st.count < 3 ? `<p class="small">Log ${3 - st.count} more round${3 - st.count === 1 ? "" : "s"} and Golf Buddy starts steering practice toward your biggest gap.</p>` : ""}
      </div>${sgHTML()}` : `<div class="card"><h3>No rounds yet</h3><p>Log every round you play: score, fairways, greens, putts, up-and-downs and rushed shots. After 3 rounds, the plan steers practice toward where you lose the most against scratch.</p></div>`}
      ${list.length ? `<h3 class="sec-title">Your rounds</h3><div class="sheet-blocks">${list.map(r => { const n = P.roundNumbers(r);
        return `<button type="button" class="round-row" data-rid="${esc(r.id)}"><span class="rr-score"><b>${esc(r.score)}</b><em>${esc(vsParTxt(num0(r.score) - num0(r.par)))}</em></span>
          <span class="rr-info"><b>${esc(r.course || "Round")}${Number(r.holes) === 9 ? " (9 holes)" : ""}</b><span>${esc(fmt(r.date, { weekday: "short", day: "numeric", month: "short" }))}${[n.fir != null ? `fairways ${n.fir}%` : "", r.gir !== "" && r.gir != null ? `greens ${r.gir}` : "", r.putts !== "" && r.putts != null ? `${r.putts} putts` : "", r.rushed !== "" && r.rushed != null ? `${r.rushed} rushed` : ""].filter(Boolean).map(x => ", " + x).join("")}</span></span></button>`; }).join("")}</div>` : ""}`;
  }
  const num0 = v => Number(v) || 0;
  // Where the shots go against scratch: one bar per part of the game (estimate from scorecard stats).
  function sgHTML() {
    const sl = P.strokesLost(S, 5);
    if (!sl) return `<div class="card"><h3>Where the shots go</h3><p class="small">Log putts with your score and Golf Buddy estimates how many shots each part of your game costs against scratch.</p></div>`;
    const rows = ["tee", "approach", "short", "putting", "penalties"].map(k => [k, sl[k]]);
    const max = Math.max(1, ...rows.map(r => Math.abs(r[1])));
    return `<div class="card"><h3>Where the shots go</h3>
      <p class="small">Estimated shots lost against scratch per round, last ${sl.count} round${sl.count === 1 ? "" : "s"}. Total ${sl.total > 0 ? "+" : ""}${sl.total}.</p>
      <div class="sg" role="img" aria-label="${rows.map(([k, v]) => `${P.SG_LABEL[k]} ${v}`).join(", ")}">
        ${rows.map(([k, v]) => `<div class="sg-row"><span>${esc(P.SG_LABEL[k])}</span><span class="sg-bar"><i data-neg="${v < 0}" data-w="${Math.round(Math.abs(v) / max * 100)}"></i></span><b>${v > 0 ? "+" : ""}${v}</b></div>`).join("")}
      </div>
      <p class="small muted">Positive means shots lost, negative means shots gained. Putting and penalties come straight from your scorecard; the rest of the gap is shared between long game and short game by how far your greens and up-and-downs trail scratch, so it's an estimate${sl.partial ? ". Add greens and up-and-downs to your rounds for a better split" : ""}. Shot-by-shot strokes gained (Mark Broadie's method) needs every shot's position, which a scorecard doesn't have.</p></div>`;
  }
  function handicapHTML() {
    const list = P.handicapList(S), cur = list[list.length - 1], first = list[0], goal = S.hcpGoal.value;
    const change = cur && first && list.length > 1 ? Math.round((cur.index - first.index) * 10) / 10 : null;
    return `<div class="card hcp-card"><h3>Handicap index</h3>
      ${cur ? `<div class="hero"><b>${esc(P.showIndex(cur.index))}</b><span>since ${esc(shortDate(cur.date))}${change != null ? `. ${change < 0 ? "Down" : change > 0 ? "Up" : "No change"} ${Math.abs(change)} since ${esc(shortDate(first.date))}` : ""}</span></div>`
        : `<p class="small">Log your Golf Ireland handicap index each time it updates, and track it against your goal.</p>`}
      ${goal != null ? `<p class="small">Goal: <b>${esc(P.showIndex(goal))}</b>${cur ? ` (${Math.abs(Math.round((cur.index - goal) * 10) / 10)} to go)` : ""}</p>` : ""}
      <div class="grid2">
        <div class="field"><label for="hcpVal">New index</label><input id="hcpVal" inputmode="decimal" placeholder="e.g. 12.4 or +1.2" autocomplete="off"></div>
        <div class="field"><label for="hcpDate">Date</label><input id="hcpDate" type="date" value="${todayISO()}"></div>
      </div>
      <div class="sheet-acts"><button type="button" class="primary" id="hcpAdd">Save index</button></div>
      <div class="field"><label for="hcpGoal">Goal index</label><input id="hcpGoal" inputmode="decimal" placeholder="e.g. 5.0" value="${esc(goal != null ? P.showIndex(goal) : "")}"></div>
      ${list.length ? `<div class="hist">${list.slice().reverse().slice(0, 8).map(h => `<span>${esc(shortDate(h.date))}: ${esc(P.showIndex(h.index))} <button type="button" class="hcp-del" data-hdel="${esc(h.id)}" aria-label="Delete ${esc(P.showIndex(h.index))} on ${esc(shortDate(h.date))}">×</button></span>`).join("")}</div>` : ""}
    </div>`;
  }
  function bindRounds() {
    $("#hcpAdd").onclick = () => {
      const v = P.parseIndex($("#hcpVal").value), d = $("#hcpDate").value;
      if (v == null) return toast("Enter an index like 12.4, or +1.2 for a plus handicap (up to 54.0)");
      if (!d) return toast("Pick the date it changed");
      const id = "h" + Date.now().toString(36);
      S.handicaps[id] = { date: d, index: v, t: now(null) };
      commit(); toast(`Handicap index ${P.showIndex(v)} saved`);
    };
    $("#hcpGoal").onchange = e => {
      const raw = e.target.value.trim(), v = raw === "" ? null : P.parseIndex(raw);
      if (raw !== "" && v == null) return toast("Enter a goal like 5.0 or +1.0");
      S.hcpGoal = { value: v, t: now(S.hcpGoal) }; commit();
    };
    $$("[data-hdel]").forEach(b => b.onclick = () => { if (!confirm("Delete this handicap entry?")) return; S.handicaps[b.dataset.hdel] = { deleted: true, t: now(S.handicaps[b.dataset.hdel]) }; commit(); });
    $$(".sg-bar i").forEach(i => { i.style.width = i.dataset.w + "%"; });
    $("#newRound").onclick = () => { editing = "new"; renderPlay(); };
    $$(".round-row").forEach(b => b.onclick = () => { editing = b.dataset.rid; renderPlay(); });
  }

  // ---------- round form ----------
  function roundFormHTML() {
    const r = editing === "new" ? { date: todayISO(), holes: 18, par: 72, firOf: 14 } : (S.rounds[editing] || {});
    const f = (k, label, attrs = "", hint = "") => `<div class="field"><label for="rf-${k}">${label}</label><input id="rf-${k}" name="${k}" inputmode="numeric" type="number" ${attrs} value="${esc(r[k] ?? "")}">${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
    const pair = (a, b, label) => `<div class="field"><label for="rf-${a}">${label}</label><span class="pair"><input id="rf-${a}" name="${a}" type="number" inputmode="numeric" min="0" value="${esc(r[a] ?? "")}" aria-label="${label}: made"><span>out of</span><input name="${b}" type="number" inputmode="numeric" min="0" value="${esc(r[b] ?? "")}" aria-label="${label}: tried"></span></div>`;
    return `<form class="card round-form" id="roundForm" novalidate>
      <h3>${editing === "new" ? "Log a round" : "Edit round"}</h3>
      <p class="small muted">Only the date and score are needed. The rest helps the plan find where you lose shots.</p>
      <div class="grid2">
        <div class="field"><label for="rf-date">Date</label><input id="rf-date" name="date" type="date" required value="${esc(r.date || "")}"></div>
        <div class="field"><label for="rf-holes">Holes</label><select id="rf-holes" name="holes"><option value="18" ${Number(r.holes) !== 9 ? "selected" : ""}>18</option><option value="9" ${Number(r.holes) === 9 ? "selected" : ""}>9</option></select></div>
      </div>
      <div class="field"><label for="rf-course">Course</label><input id="rf-course" name="course" type="text" maxlength="60" autocomplete="off" value="${esc(r.course || "")}" placeholder="Luttrellstown"></div>
      <div class="grid2">${f("score", "Score", 'min="20" max="200" required')}${f("par", "Par", 'min="27" max="80"')}</div>
      <h4>Long game</h4>
      ${pair("fir", "firOf", "Fairways hit")}
      ${f("gir", "Greens in regulation", 'min="0" max="18"')}
      <h4>Short game and putting</h4>
      ${pair("upd", "updOf", "Up-and-downs")}
      ${pair("sand", "sandOf", "Sand saves")}
      <div class="grid2">${f("putts", "Putts", 'min="0" max="80"')}${f("threeP", "Three-putts", 'min="0" max="18"')}</div>
      <h4>Mistakes and mind</h4>
      <div class="grid2">${f("pen", "Penalty shots", 'min="0" max="30"')}${f("doubles", "Doubles or worse", 'min="0" max="18"')}</div>
      <div class="grid2">${f("rushed", "Rushed shots", 'min="0" max="80"', "Hit without your full routine")}${f("routine", "Routine kept (0–10)", 'min="0" max="10"')}</div>
      <div class="field"><label for="rf-good">What went well</label><textarea id="rf-good" name="good" rows="2" maxlength="300">${esc(r.good || "")}</textarea></div>
      <div class="field"><label for="rf-cost">What cost shots</label><textarea id="rf-cost" name="cost" rows="2" maxlength="300">${esc(r.cost || "")}</textarea></div>
      <p class="form-err" id="rfErr" role="alert" hidden></p>
      <div class="sheet-acts"><button type="button" class="ghost" id="rfCancel">Cancel</button><button type="submit" class="primary">Save round</button></div>
      ${editing !== "new" ? `<button type="button" class="link-btn danger" id="rfDelete">Delete round</button>` : ""}
    </form>`;
  }
  function bindRoundForm() {
    const form = $("#roundForm");
    $("#rfCancel").onclick = () => { editing = null; renderPlay(); };
    if ($("#rfDelete")) $("#rfDelete").onclick = () => {
      if (!confirm("Delete this round?")) return;
      S.rounds[editing] = { t: now(S.rounds[editing]), deleted: true };
      editing = null; commit(); toast("Round deleted");
    };
    form.onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form).entries());
      const err = $("#rfErr");
      const bad = msg => { err.textContent = msg; err.hidden = false; };
      if (!d.date) return bad("Add the date of the round.");
      const score = Number(d.score);
      if (!d.score || score < 20 || score > 200) return bad("Add your score (the total strokes).");
      for (const [a, b, label] of [["fir", "firOf", "fairways"], ["upd", "updOf", "up-and-downs"], ["sand", "sandOf", "sand saves"]])
        if (d[a] !== "" && d[b] !== "" && Number(d[a]) > Number(d[b])) return bad(`You can't make more ${label} than you tried.`);
      if (d.gir !== "" && Number(d.gir) > Number(d.holes)) return bad(`Greens in regulation can't be more than ${d.holes}.`);
      const id = editing === "new" ? rid() : editing;
      const rec = { t: now(S.rounds[id]), date: d.date, course: d.course.trim(), holes: Number(d.holes) };
      for (const k of ["score", "par", "fir", "firOf", "gir", "putts", "upd", "updOf", "sand", "sandOf", "pen", "threeP", "doubles", "rushed", "routine"])
        rec[k] = d[k] === "" ? "" : Number(d[k]);
      rec.good = d.good.trim(); rec.cost = d.cost.trim();
      S.rounds[id] = rec;
      const wasNew = editing === "new";
      editing = null;
      commit();
      toast(wasNew ? "Round saved" : "Round updated");
    };
    $("#rf-holes").onchange = e => { const p = $("#rf-par"), fo = form.querySelector("[name=firOf]");
      if (e.target.value === "9") { if (p.value === "72") p.value = 36; if (fo.value === "14") fo.value = 7; }
      else { if (p.value === "36") p.value = 72; if (fo.value === "7") fo.value = 14; } };
  }


  // ---------- tournaments ----------
  function eventWord(date) {
    const c = P.eventContext(S, date);
    if (!c) return "";
    return c.kind === "event" ? `${c.ev.name}. ` : c.kind === "prep" ? "Event prep. " : c.kind === "taper" ? "Taper. " : "";
  }
  function eventBanner(sess) {
    const c = sess.event || sess.taper;
    if (!c) return "";
    const e = c.ev, T = G.TAPER[e.priority];
    const where = e.course ? ` at ${esc(e.course)}` : "";
    if (c.kind === "event") return `<div class="card event-card"><h3>${esc(e.name)}${where}</h3><p>${e.days > 1 ? `Round ${c.dayNo} of ${e.days}. ` : ""}Same routine as every shot in practice. Think Box, Play Box, and the reset after a bad shot.</p>${c.warn ? `<p class="form-err">${esc(c.warn)} Change the day or the event if that's wrong.</p>` : ""}</div>`;
    if (c.kind === "prep") return `<div class="card event-card"><h3>${esc(e.name)} tomorrow</h3><p>No gym, no speed work, nothing new. Learn the course, get the feel of the greens, and get to bed early.</p></div>`;
    if (c.kind === "after") return `<div class="card event-card"><h3>Recovery day</h3><p>${esc(e.name)} is done. Log your rounds in Play, Rounds if you haven't, then take it easy: no gym or speed work today.</p></div>`;
    return `<div class="card event-card"><h3>${esc(e.name)} in ${c.daysTo} days</h3><p>${esc(T.label)}: taper ${c.factor <= 0.5 ? "final week" : "week one"}. Practice time is cut to about ${Math.round(c.factor * 100)}%, but speed work and intensity stay the same.</p></div>`;
  }
  function eventsHTML() {
    const list = P.eventList(S), today = todayISO();
    const up = list.filter(e => P.addDays(e.date, e.days - 1) >= today), past = list.filter(e => P.addDays(e.date, e.days - 1) < today).reverse();
    const row = e => { const to = P.diffDays(today, e.date);
      return `<button type="button" class="round-row ev-row" data-eid="${esc(e.id)}"><span class="rr-score"><b>${to > 0 ? to : to === 0 ? "Today" : "✓"}</b><em>${to > 0 ? (to === 1 ? "day" : "days") : ""}</em></span>
        <span class="rr-info"><b>${esc(e.name)}</b><span>${esc(fmt(e.date, { weekday: "short", day: "numeric", month: "short" }))}${e.days > 1 ? `, ${e.days} days` : ""}${e.course ? `, ${esc(e.course)}` : ""}. ${esc(G.TAPER[e.priority].label)}</span></span></button>`; };
    return `<button type="button" class="primary wide" id="newEvent">Add a tournament</button>
      ${up.length ? `<h3 class="sec-title">Coming up</h3><div class="sheet-blocks">${up.map(row).join("")}</div>`
        : `<div class="card"><h3>No tournaments yet</h3><p>Add a competition and the plan works back from it: a taper for big events, a prep day before, the tournament days, then a recovery day.</p></div>`}
      <div class="card"><h3>How the taper works</h3>
        ${["A", "B", "C"].map(k => `<div class="goal"><b>${esc(G.TAPER[k].label)}</b><span>${esc(G.TAPER[k].note)}</span></div>`).join("")}
        <p class="small muted src">${srcLinks(G.TAPER.src)}</p></div>
      ${past.length ? `<h3 class="sec-title">Past events</h3><div class="sheet-blocks">${past.map(row).join("")}</div>` : ""}`;
  }
  function bindEvents() {
    $("#newEvent").onclick = () => { editing = "new"; renderPlay(); };
    $$(".ev-row").forEach(b => b.onclick = () => { editing = b.dataset.eid; renderPlay(); });
  }
  function eventFormHTML() {
    const e = editing === "new" ? { days: 1, priority: "B" } : (S.events[editing] || {});
    return `<form class="card round-form" id="eventForm" novalidate>
      <h3>${editing === "new" ? "Add a tournament" : "Edit tournament"}</h3>
      <div class="field"><label for="ef-name">Name</label><input id="ef-name" name="name" type="text" maxlength="60" required autocomplete="off" value="${esc(e.name || "")}" placeholder="Club championship"></div>
      <div class="field"><label for="ef-course">Course</label><input id="ef-course" name="course" type="text" maxlength="60" autocomplete="off" value="${esc(e.course || "")}"></div>
      <div class="grid2">
        <div class="field"><label for="ef-date">First day</label><input id="ef-date" name="date" type="date" required value="${esc(e.date || "")}"></div>
        <div class="field"><label for="ef-days">Days</label><select id="ef-days" name="days">${[1, 2, 3, 4].map(n => `<option value="${n}" ${Number(e.days) === n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      </div>
      <fieldset class="field opt-list" id="ef-pri"><legend class="small">How big is it?</legend>
        ${["A", "B", "C"].map(k => `<label class="opt-radio"><input type="radio" name="priority" value="${k}" ${e.priority === k ? "checked" : ""}><span><b>${esc(G.TAPER[k].label)}</b><span>${esc(G.TAPER[k].note)}</span></span></label>`).join("")}
      </fieldset>
      <p class="form-err" id="efErr" role="alert" hidden></p>
      <div class="sheet-acts"><button type="button" class="ghost" id="efCancel">Cancel</button><button type="submit" class="primary">Save tournament</button></div>
      ${editing !== "new" ? `<button type="button" class="link-btn danger" id="efDelete">Delete tournament</button>` : ""}
    </form>`;
  }
  function bindEventForm() {
    const form = $("#eventForm");
    $("#efCancel").onclick = () => { editing = null; renderPlay(); };
    if ($("#efDelete")) $("#efDelete").onclick = () => {
      if (!confirm("Delete this tournament? The taper comes off your plan.")) return;
      S.events[editing] = { t: now(S.events[editing]), deleted: true };
      editing = null; commit(); toast("Tournament deleted");
    };
    form.onsubmit = ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(form).entries());
      const err = $("#efErr"), bad = m => { err.textContent = m; err.hidden = false; };
      if (!d.name.trim()) return bad("Give the tournament a name.");
      if (!d.date) return bad("Add the first day.");
      const id = editing === "new" ? "e" + Date.now().toString(36) : editing;
      S.events[id] = { t: now(S.events[id]), name: d.name.trim(), course: d.course.trim(), date: d.date, days: Number(d.days) || 1, priority: d.priority || "B" };
      const wasNew = editing === "new";
      editing = null;
      commit();
      const T = G.TAPER[S.events[id].priority];
      toast(wasNew ? (T.days ? `Saved. Your taper starts ${fmt(P.addDays(d.date, -T.days), { weekday: "short", day: "numeric", month: "short" })}.` : "Saved. Prep day is the day before.") : "Tournament updated");
    };
  }


  // ---------- swing videos (stay on this phone) ----------
  let vid = { mode: "list" };          // list | new | play | compare
  let vidUrls = [];
  const freeUrls = () => { vidUrls.forEach(u => URL.revokeObjectURL(u)); vidUrls = []; };
  const mb = n => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.round(n / 1e6) + " MB";
  async function renderVideos() {
    const root = $("#vidRoot"); if (!root) return;
    freeUrls();
    let clips = [];
    try { clips = await GBVideos.list(); }
    catch (e) { root.innerHTML = `<div class="card"><p>This browser can't store videos here (private browsing blocks it). Open Golf Buddy normally to use swing videos.</p></div>`; return; }
    if (vid.mode === "new") return videoNew(root);
    if (vid.mode === "play") return videoPlayer(root, clips);
    if (vid.mode === "compare") return videoCompare(root, clips);
    const use = await GBVideos.usage();
    const g = GBVideos.grouped(clips);
    root.innerHTML = `<div class="vid-add">
        <label class="primary vid-btn">Record a swing<input type="file" accept="video/*" capture="environment" id="vidRec" hidden></label>
        <label class="ghost vid-btn">From gallery<input type="file" accept="video/*" id="vidPick" hidden></label>
      </div>
      <p class="small muted">Clips stay on this phone: never uploaded, never synced, no server space used. Save the ones you want to keep to your gallery too.${use && use.used ? ` Using ${mb(use.used)} of storage.` : ""}</p>
      ${clips.length ? Object.entries(g).map(([club, list]) => `<h3 class="sec-title">${esc(club)}</h3><div class="vid-grid">${list.map(c => `
        <button type="button" class="vid-card" data-vid="${esc(c.id)}">${c.thumb ? `<img src="${c.thumb}" alt="">` : `<span class="vid-ph"></span>`}
          <b>${esc(GBVideos.ANGLES[c.angle] || "Swing")}</b><span>${esc(shortDate(c.date))}${c.drill && P.byId[c.drill] ? `, ${esc(P.byId[c.drill].name)}` : ""}</span></button>`).join("")}</div>`).join("")
        : `<div class="card"><h3>No clips yet</h3><p>Film face-on (camera at chest height, opposite your hands) or down the line (camera behind your hands, pointing at the target). Same spot each time makes clips easy to compare.</p></div>`}`;
    const got = file => { if (file) { vid = { mode: "new", file, drill: vid.drill }; renderVideos(); } };
    $("#vidRec").onchange = e => got(e.target.files[0]);
    $("#vidPick").onchange = e => got(e.target.files[0]);
    $$("[data-vid]").forEach(b => b.onclick = () => { vid = { mode: "play", id: b.dataset.vid }; renderVideos(); });
  }

  function videoNew(root) {
    const drill = vid.drill && P.byId[vid.drill];
    if (!vid.file) {
      root.innerHTML = `<div class="card"><h3>Film${drill ? `: ${esc(drill.name)}` : " a swing"}</h3>
        <div class="vid-add"><label class="primary vid-btn">Record<input type="file" accept="video/*" capture="environment" id="vidRec" hidden></label>
        <label class="ghost vid-btn">From gallery<input type="file" accept="video/*" id="vidPick" hidden></label></div>
        <button type="button" class="link-btn" id="vidBack">Back</button></div>`;
      const got = file => { if (file) { vid = { ...vid, file }; renderVideos(); } };
      $("#vidRec").onchange = e => got(e.target.files[0]);
      $("#vidPick").onchange = e => got(e.target.files[0]);
      $("#vidBack").onclick = () => { vid = { mode: "list" }; renderVideos(); };
      return;
    }
    const url = URL.createObjectURL(vid.file); vidUrls.push(url);
    root.innerHTML = `<form class="card round-form" id="vidForm">
      <h3>Save this clip</h3>
      <video class="vid" src="${url}" playsinline muted controls preload="metadata"></video>
      <div class="grid2">
        <div class="field"><label for="vf-club">Club</label><select id="vf-club" name="club">${[...G.CLUBS, "Putter", "Other"].map(c => `<option ${c === "7-iron" ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label for="vf-angle">Camera</label><select id="vf-angle" name="angle">${Object.entries(GBVideos.ANGLES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></div>
      </div>
      ${drill ? `<p class="small">Linked to <b>${esc(drill.name)}</b>.</p>` : ""}
      <div class="field"><label for="vf-note">Note</label><input id="vf-note" name="note" type="text" maxlength="120" autocomplete="off" placeholder="What you were working on"></div>
      <p class="form-err" id="vfErr" role="alert" hidden></p>
      <div class="sheet-acts"><button type="button" class="ghost" id="vfCancel">Cancel</button><button type="submit" class="primary" id="vfSave">Save clip</button></div>
    </form>`;
    $("#vfCancel").onclick = () => { vid = { mode: "list" }; renderVideos(); };
    $("#vidForm").onsubmit = async e => {
      e.preventDefault();
      const btn = $("#vfSave"); btn.disabled = true; btn.textContent = "Saving…";
      const d = Object.fromEntries(new FormData(e.target).entries());
      try {
        const { thumb, duration } = await GBVideos.thumbnail(vid.file);
        const meta = { id: "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), date: todayISO(),
          club: d.club, angle: d.angle, note: d.note.trim(), drill: vid.drill || null, thumb, duration, impact: null, lines: [] };
        await GBVideos.put(meta, vid.file);
        GBVideos.keep();
        vid = { mode: "play", id: meta.id };
        toast("Clip saved on this phone");
        renderVideos();
      } catch (err) {
        btn.disabled = false; btn.textContent = "Save clip";
        const m = $("#vfErr"); m.hidden = false;
        m.textContent = err && err.name === "QuotaExceededError" ? "Your phone is out of space for videos. Delete some clips and try again." : "Couldn't save the clip. Try again.";
      }
    };
  }

  // One player: video + drawing layer + golf controls.
  function playerHTML(k, c, url) {
    return `<div class="vid-stage" id="stage-${k}"><video class="vid" id="v-${k}" src="${url}" playsinline muted preload="auto"></video><canvas class="vid-draw" id="cv-${k}"></canvas></div>
      <input type="range" class="vid-scrub" id="sc-${k}" min="0" max="1000" value="0" aria-label="Scrub ${esc(GBVideos.label(c))}">
      <p class="small muted vid-time" id="tm-${k}">0.00 s${c.impact != null ? `. Impact at ${c.impact.toFixed(2)} s` : ""}</p>`;
  }
  async function loadClip(id) { const c = await GBVideos.get(id), b = await GBVideos.blob(id); if (!c || !b) return null; const url = URL.createObjectURL(b); vidUrls.push(url); return { c, url, b }; }
  function wirePlayer(k, c) {
    const v = $(`#v-${k}`), sc = $(`#sc-${k}`), tm = $(`#tm-${k}`), cv = $(`#cv-${k}`);
    const draw = () => {
      const r = v.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
      cv.style.width = r.width + "px"; cv.style.height = r.height + "px";
      const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
      g.lineWidth = 3 * devicePixelRatio; g.strokeStyle = "#f2c230"; g.lineCap = "round";
      for (const l of c.lines || []) { const a = GBVideos.fromFrac(l.a, cv.width, cv.height), b = GBVideos.fromFrac(l.b, cv.width, cv.height); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    };
    const upd = () => { if (v.duration) sc.value = Math.round(v.currentTime / v.duration * 1000);
      tm.textContent = `${v.currentTime.toFixed(2)} s${c.impact != null ? `. Impact at ${c.impact.toFixed(2)} s` : ""}`; };
    v.addEventListener("timeupdate", upd); v.addEventListener("seeked", upd); v.addEventListener("loadedmetadata", () => { draw(); upd(); });
    window.addEventListener("resize", draw);
    sc.oninput = () => { v.pause(); if (v.duration) v.currentTime = sc.value / 1000 * v.duration; };
    let start = null;
    cv.onpointerdown = e => { if (!cv.dataset.on) return; const r = cv.getBoundingClientRect(); start = GBVideos.toFrac(e.clientX - r.left, e.clientY - r.top, r.width, r.height); cv.setPointerCapture(e.pointerId); };
    cv.onpointerup = async e => {
      if (!start) return; const r = cv.getBoundingClientRect(); const end = GBVideos.toFrac(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
      if (Math.hypot(end.x - start.x, end.y - start.y) > 0.03) { c.lines = [...(c.lines || []), { a: start, b: end }]; await GBVideos.update(c.id, { lines: c.lines }); draw();
        const ang = $(`#ang-${k}`); if (ang) ang.textContent = `Last line: ${Math.abs(GBVideos.angleDeg({ a: start, b: end }))}° from flat`; }
      start = null;
    };
    return { v, draw };
  }
  const speedBtns = cur => [0.25, 0.5, 1].map(r => `<button type="button" class="chip" data-rate="${r}" aria-pressed="${cur === r}">${r === 1 ? "1x" : r === 0.5 ? "½x" : "¼x"}</button>`).join("");

  async function videoPlayer(root, clips) {
    const x = await loadClip(vid.id);
    if (!x) { vid = { mode: "list" }; return renderVideos(); }
    const { c, url, b } = x;
    root.innerHTML = `<div class="card vid-card-play">
      <button type="button" class="link-btn" id="vBack">All clips</button>
      <h3>${esc(GBVideos.label(c))}</h3><p class="small muted">${esc(fmt(c.date))}${c.note ? `. ${esc(c.note)}` : ""}${c.drill && P.byId[c.drill] ? `. ${esc(P.byId[c.drill].name)}` : ""}</p>
      ${playerHTML("a", c, url)}
      <div class="vid-ctrl">
        <button type="button" class="ghost" id="vStepB" aria-label="Back one frame">◀ 1</button>
        <button type="button" class="primary" id="vPlay">Play</button>
        <button type="button" class="ghost" id="vStepF" aria-label="Forward one frame">1 ▶</button>
      </div>
      <div class="chips">${speedBtns(0.5)}</div>
      <div class="vid-tools">
        <button type="button" class="ghost" id="vImpact">Mark impact here</button>
        <button type="button" class="ghost" id="vDraw" aria-pressed="false">Draw lines</button>
        <button type="button" class="ghost" id="vClear">Clear lines</button>
      </div>
      <p class="small muted" id="ang-a">Pause, tap Draw lines, then drag along the shaft or your spine to mark a line.</p>
      <div class="vid-tools">
        <button type="button" class="ghost" id="vCompare" ${clips.length < 2 ? "disabled" : ""}>Compare with another clip</button>
        <a class="ghost" id="vSave" href="${url}" download="golf-${esc((c.club || "swing").replace(/[^A-Za-z0-9-]/g, ""))}-${c.date}.${(b.type.split("/")[1] || "mp4").replace("quicktime", "mov")}">Save to gallery</a>
        <button type="button" class="link-btn danger" id="vDel">Delete clip</button>
      </div>
      ${vid.pick ? `<div class="opt-list">${clips.filter(o => o.id !== c.id).map(o => `<button type="button" class="opt" data-cmp="${esc(o.id)}"><b>${esc(GBVideos.label(o))}</b><span>${esc(shortDate(o.date))}${o.note ? `, ${esc(o.note)}` : ""}</span></button>`).join("")}</div>` : ""}
    </div>`;
    const { v, draw } = wirePlayer("a", c);
    v.playbackRate = 0.5; v.addEventListener("loadedmetadata", () => { v.playbackRate = 0.5; });
    $("#vBack").onclick = () => { vid = { mode: "list" }; renderVideos(); };
    $("#vPlay").onclick = () => { if (v.paused) { v.play(); $("#vPlay").textContent = "Pause"; } else { v.pause(); $("#vPlay").textContent = "Play"; } };
    v.onended = v.onpause = () => { $("#vPlay").textContent = "Play"; };
    $("#vStepB").onclick = () => { v.pause(); v.currentTime = GBVideos.stepTime(v.currentTime, -1, v.duration); };
    $("#vStepF").onclick = () => { v.pause(); v.currentTime = GBVideos.stepTime(v.currentTime, 1, v.duration); };
    $$("[data-rate]").forEach(btn => btn.onclick = () => { v.playbackRate = Number(btn.dataset.rate); $$("[data-rate]").forEach(o => o.setAttribute("aria-pressed", o === btn)); });
    $("#vImpact").onclick = async () => { c.impact = Math.round(v.currentTime * 1000) / 1000; await GBVideos.update(c.id, { impact: c.impact }); toast(`Impact marked at ${c.impact.toFixed(2)} s`); v.dispatchEvent(new Event("seeked")); };
    $("#vDraw").onclick = e => { v.pause(); const cv = $("#cv-a"), on = !cv.dataset.on; if (on) cv.dataset.on = "1"; else delete cv.dataset.on; e.target.setAttribute("aria-pressed", on); cv.classList.toggle("on", on); };
    $("#vClear").onclick = async () => { c.lines = []; await GBVideos.update(c.id, { lines: [] }); draw(); };
    $("#vCompare").onclick = () => { vid = { ...vid, pick: !vid.pick }; renderVideos(); };
    $$("[data-cmp]").forEach(o => o.onclick = () => { vid = { mode: "compare", a: c.id, b: o.dataset.cmp }; renderVideos(); });
    $("#vDel").onclick = async () => { if (!confirm("Delete this clip from your phone? Save it to your gallery first if you want to keep it.")) return; await GBVideos.remove(c.id); vid = { mode: "list" }; toast("Clip deleted"); renderVideos(); };
  }

  async function videoCompare(root) {
    const A = await loadClip(vid.a), Bc = await loadClip(vid.b);
    if (!A || !Bc) { vid = { mode: "list" }; return renderVideos(); }
    const sync = GBVideos.syncStarts(A.c, Bc.c);
    root.innerHTML = `<div class="card vid-card-play">
      <button type="button" class="link-btn" id="vBack">Back to clip</button>
      <h3>Side by side</h3>
      <div class="vid-pair">
        <div><p class="small"><b>${esc(GBVideos.label(A.c))}</b>, ${esc(shortDate(A.c.date))}</p>${playerHTML("a", A.c, A.url)}</div>
        <div><p class="small"><b>${esc(GBVideos.label(Bc.c))}</b>, ${esc(shortDate(Bc.c.date))}</p>${playerHTML("b", Bc.c, Bc.url)}</div>
      </div>
      <div class="vid-ctrl">
        <button type="button" class="ghost" id="cStepB" aria-label="Both back one frame">◀ 1</button>
        <button type="button" class="primary" id="cPlay">Play both</button>
        <button type="button" class="ghost" id="cStepF" aria-label="Both forward one frame">1 ▶</button>
      </div>
      <div class="chips">${speedBtns(0.5)}</div>
      <button type="button" class="ghost wide" id="cSync" ${sync ? "" : "disabled"}>Line up at impact</button>
      <p class="small muted">${sync ? "Both clips start just before impact, so the moments match." : "Mark impact on both clips (open each one, pause at impact, tap Mark impact) to line them up."}</p>
    </div>`;
    const pa = wirePlayer("a", A.c), pb = wirePlayer("b", Bc.c);
    const both = f => [pa.v, pb.v].forEach(f);
    both(v => { v.playbackRate = 0.5; v.addEventListener("loadedmetadata", () => { v.playbackRate = Number(($("[data-rate][aria-pressed=true]") || {}).dataset?.rate || 0.5); }); });
    $("#vBack").onclick = () => { vid = { mode: "play", id: vid.a }; renderVideos(); };
    $("#cPlay").onclick = () => { if (pa.v.paused) { both(v => v.play()); $("#cPlay").textContent = "Pause both"; } else { both(v => v.pause()); $("#cPlay").textContent = "Play both"; } };
    $("#cStepB").onclick = () => both(v => { v.pause(); v.currentTime = GBVideos.stepTime(v.currentTime, -1, v.duration); });
    $("#cStepF").onclick = () => both(v => { v.pause(); v.currentTime = GBVideos.stepTime(v.currentTime, 1, v.duration); });
    $$("[data-rate]").forEach(btn => btn.onclick = () => { both(v => { v.playbackRate = Number(btn.dataset.rate); }); $$("[data-rate]").forEach(o => o.setAttribute("aria-pressed", o === btn)); });
    if (sync) $("#cSync").onclick = () => { both(v => v.pause()); pa.v.currentTime = sync.a; pb.v.currentTime = sync.b; $("#cPlay").textContent = "Play both"; };
  }


  // ---------- yardage card + club picker ----------
  let pick = { dist: "", dir: "none", wind: null, temp: null };
  function yardsHTML() {
    const list = P.carries(S), gp = P.gaps(list);
    const today = wxDays && wxDays[todayISO()], hr = new Date().getHours();
    const nowWx = today && today.hours ? (today.hours[hr] || today.hours[Math.min(19, Math.max(8, hr))]) : null;
    if (pick.wind == null && nowWx) pick.wind = nowWx.wind;
    if (pick.temp == null && nowWx && nowWx.temp != null) pick.temp = Math.round(nowWx.temp);
    const flagTxt = { overlap: "same distance or less: one of these isn't earning its place", tight: "very close together", wide: "big gap: you'll be between clubs here" };
    const gapFor = c => gp.find(g => g.from === c);
    const res = pick.dist ? (() => {
      const pl = P.playsLike(Number(pick.dist), { windKmh: Number(pick.wind) || 0, dir: pick.dir, tempC: pick.temp === "" || pick.temp == null ? null : Number(pick.temp) });
      return { pl, c: P.pickClub(list, pl) };
    })() : null;
    return `<div class="card">
        <h3>Club picker</h3>
        ${list.length ? "" : `<p class="small">Add your carry distances below first.</p>`}
        <div class="grid2">
          <div class="field"><label for="pkDist">Distance to target (yd)</label><input id="pkDist" type="number" inputmode="numeric" min="10" max="350" value="${esc(pick.dist)}"></div>
          <div class="field"><label for="pkTemp">Temperature (°C)</label><input id="pkTemp" type="number" inputmode="numeric" min="-10" max="40" value="${esc(pick.temp ?? "")}"></div>
        </div>
        <div class="field"><span class="lbl">Wind on this shot</span><div class="seg" role="group" aria-label="Wind direction">
          ${[["none", "None"], ["into", "Into"], ["help", "Helping"], ["cross", "Across"]].map(([k, v]) => `<button type="button" data-dir="${k}" aria-pressed="${pick.dir === k}">${v}</button>`).join("")}</div></div>
        <div class="field"><label for="pkWind">Wind speed (km/h)${nowWx ? `, forecast now ${nowWx.wind}` : ""}</label><input id="pkWind" type="number" inputmode="numeric" min="0" max="100" value="${esc(pick.wind ?? "")}"></div>
        ${res ? `<div class="pick-out">
            <p class="pick-pl">Plays like <b>${res.pl} yd</b>${res.pl !== Number(pick.dist) ? ` (${res.pl > pick.dist ? "+" : ""}${res.pl - pick.dist})` : ""}</p>
            ${res.c ? `<p class="pick-club"><b>${esc(res.c.club)}</b> <span>carries ${res.c.carry}</span></p>
              <p class="small">${res.c.short ? "That's your longest club and it won't get there: plan a lay-up. " : ""}${res.c.down ? `Less: ${esc(res.c.down.club)} (${res.c.down.carry}). ` : ""}${res.c.up ? `More: ${esc(res.c.up.club)} (${res.c.up.carry}).` : ""}</p>` : ""}
            ${pick.dir === "cross" ? `<p class="small">Crosswind doesn't change the distance much; aim off and pick your safe side.</p>` : ""}
            ${pick.dir === "into" && Number(pick.wind) >= 20 ? `<p class="small">Into the wind, a lower flight with normal spin holds up better: club up and swing smooth rather than hit harder.</p>` : ""}
          </div>` : ""}
      </div>
      <div class="card">
        <h3>Your yardage card</h3>
        <p class="small">Average carry for each club from good strikes (the carry test in Library gives you these). Changes here save to Profile too.</p>
        <table class="ycard"><thead><tr><th scope="col">Club</th><th scope="col">Carry (yd)</th><th scope="col">Gap</th></tr></thead><tbody>
        ${G.CLUBS.map(c => { const g = gapFor(c); const cur = (S.profile.equipment.clubs || {})[c] || "";
          return `<tr><th scope="row">${esc(c)}</th><td><input inputmode="numeric" maxlength="3" data-yclub="${esc(c)}" aria-label="${esc(c)} carry in yards" value="${esc(cur)}"></td>
            <td class="gap" data-flag="${g ? g.flag : ""}">${g ? `${g.gap} to ${esc(g.to)}${g.flag ? `<span>${esc(flagTxt[g.flag])}</span>` : ""}` : ""}</td></tr>`; }).join("")}
        </tbody></table>
        <p class="small muted">Scratch players usually have about 9–14 yards between irons and 16–18 between full wedges. Flags show gaps under 6 or over 18 yards (22 for wedges and woods).</p>
        <p class="small muted src">${srcLinks(G.YARDS.src)}</p>
      </div>`;
  }
  function bindYards() {
    const upd = () => {   // re-render, keeping scroll position and the field you're typing in
      const y = window.scrollY, id = document.activeElement && document.activeElement.id;
      renderPlay(); window.scrollTo(0, y);
      if (id && $("#" + id)) { const el = $("#" + id); el.focus(); try { const n = el.value.length; el.setSelectionRange(n, n); } catch (e) { /* number inputs */ } }
    };
    $("#pkDist").oninput = e => { pick.dist = e.target.value; clearTimeout(bindYards.t); bindYards.t = setTimeout(upd, 500); };
    $("#pkWind").onchange = e => { pick.wind = e.target.value; upd(); };
    $("#pkTemp").onchange = e => { pick.temp = e.target.value; upd(); };
    $$("[data-dir]").forEach(b => b.onclick = () => { pick.dir = b.dataset.dir; upd(); });
    $$("[data-yclub]").forEach(i => i.onchange = () => { setProfile(pp => { pp.equipment.clubs[i.dataset.yclub] = i.value.replace(/[^\d]/g, ""); }); upd(); });
  }

  // ---------- mental ----------
  function srcLinks(list) { return list.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("; "); }
  function mentalHTML() {
    const M = G.MENTAL, sess = P.session(S, todayISO()), B = G.BLOCKS[sess.blockNo];
    const st = P.roundStats(S, 5);
    return `<div class="card">
        <h3>Your routine</h3><p class="small">${esc(M.routine.intro)}</p>
        ${M.routine.boxes.map(b => `<div class="box-row"><b>${esc(b.name)}</b><p class="small muted">${esc(b.hint)}</p>
          <label class="sr" for="mc-${b.key}">Your ${esc(b.name)} cue</label>
          <textarea id="mc-${b.key}" data-cue="${b.key}" rows="2" maxlength="200" placeholder="${esc(b.def)}">${esc(S.mental[b.key] || "")}</textarea></div>`).join("")}
        <p class="small muted src">${srcLinks(M.routine.src)}</p>
      </div>
      <div class="card reset-card">
        <h3>After a bad shot</h3><p class="small">${esc(M.reset.intro)}</p>
        <ol class="reset-steps">${M.reset.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
        ${st.avg.rushed != null ? `<p class="small"><b>Rushed shots:</b> ${st.avg.rushed} per round over your last ${st.count}. The aim is 0.</p>` : ""}
        <p class="small muted src">${srcLinks(M.reset.src)}</p>
      </div>
      <div class="card breath-card">
        <h3>Breathing: ${esc(M.breathing.name)}</h3>
        <p class="small">${esc(M.breathing.how)}</p>
        <div class="breath" id="breath" aria-live="polite"><b id="brPhase">Ready</b><span id="brLeft"></span><i class="br-bar"><i id="brFill"></i></i></div>
        <div class="sheet-acts"><button type="button" class="ghost" data-br="60">1 minute</button><button type="button" class="ghost" data-br="300">5 minutes</button><button type="button" class="ghost" id="brStop" hidden>Stop</button></div>
        <p class="small muted">${esc(M.breathing.why)} Use 1 minute on the course, 5 minutes as a daily session.</p>
        <p class="small muted src">${srcLinks(M.breathing.src)}</p>
      </div>
      ${B ? `<div class="card"><h3>This block: ${esc(B.skill)}</h3><p class="small">Block ${sess.blockNo}, ${esc(B.name)}. Mental drills in your sessions:</p>
        <div class="chips">${B.mental.map(id => P.byId[id] ? `<button type="button" class="chip" data-drill="${id}">${esc(P.byId[id].name)}</button>` : "").join("")}</div></div>` : ""}`;
  }
  function bindMental() {
    let tmr = null;
    $$("[data-cue]").forEach(t => t.oninput = () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { S.mental = { ...S.mental, [t.dataset.cue]: t.value.trim(), t: now(S.mental) }; saveLocal(); markDirty(); }, 600);
    });
    $$("[data-br]").forEach(b => b.onclick = () => startBreath(Number(b.dataset.br)));
    $("#brStop").onclick = () => { stopBreath(); $("#brPhase").textContent = "Stopped"; $("#brLeft").textContent = ""; };
    $$("[data-drill]").forEach(c => c.onclick = () => openDrill(c.dataset.drill));
  }
  function startBreath(total) {
    stopBreath();
    const phases = G.MENTAL.breathing.phases, cycle = phases.reduce((a, p) => a + p[1], 0);
    const t0 = Date.now();
    $("#brStop").hidden = false;
    const tick = () => {
      const el = (Date.now() - t0) / 1000;
      if (!$("#brPhase")) return stopBreath();
      if (el >= total) { stopBreath(); $("#brPhase").textContent = "Done"; $("#brLeft").textContent = "Notice how you feel."; $("#brFill").style.width = "0"; return; }
      let c = el % cycle, i = 0;
      while (c >= phases[i][1]) { c -= phases[i][1]; i++; }
      $("#brPhase").textContent = phases[i][0];
      $("#brLeft").textContent = `${Math.ceil(total - el)} s left`;
      const fill = i < 2 ? ((phases.slice(0, i).reduce((a, p) => a + p[1], 0) + c) / (phases[0][1] + phases[1][1])) : 1 - c / phases[2][1];
      $("#brFill").style.width = Math.round(fill * 100) + "%";
    };
    tick();
    breathTimer = setInterval(tick, 200);
  }
  function stopBreath() { if (breathTimer) clearInterval(breathTimer); breathTimer = null; const s2 = $("#brStop"); if (s2) s2.hidden = true; }

  // ======================= Stats =======================
  let statsOffset = 0;   // 0 = this programme week, -1 = last week, ...
  const shortDate = iso => fmt(iso, { day: "numeric", month: "short" });
  const hm = m => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}` : `${m}m`).trim();
  const STAT_TESTS = ["t-strike", "t-putt", "t-lag", "t-upd", "t-combine", "t-bunker", "t-fairway", "t-windows", "t-21", "t-qual",
    "t-speed", "t-vforce", "t-cmj", "t-throw", "t-chest", "t-hang", "t-mob", "t-round"];

  function renderStats() {
    const el = $("#view-stats");
    if (!S.profile.start) { el.innerHTML = `<h2 class="view-title">Stats</h2><p class="view-sub">Set a start date in Profile and your results show up here.</p>`; return; }
    const today = todayISO();
    const curW = P.weekIndex(S, today);
    const w = Math.max(0, Math.min(curW, curW + statsOffset));
    const date = P.addDays(S.profile.start, w * 7);
    const r = P.weekReview(S, date, today);
    el.innerHTML = `<h2 class="view-title">Stats</h2>
      <p class="view-sub">Your week, your levels, and every test against scratch and tour numbers.</p>
      ${streaksHTML(today)}
      ${reviewHTML(r, w, curW)}
      ${levelBarsHTML()}
      ${chartsHTML()}
      ${consistencyHTML(today)}`;
    $("#rvPrev").onclick = () => { statsOffset--; renderStats(); };
    $("#rvNext").onclick = () => { statsOffset++; renderStats(); };
    $$(".chart .hit").forEach(c => c.onclick = () => {
      const cap = c.closest(".chart-card").querySelector(".chart-cap");
      cap.textContent = `${shortDate(c.dataset.d)}: ${c.dataset.v}`;
    });    foldCards(el, ["This week", "Streaks", "Your streaks", "Personal bests"]);
  }

  function streaksHTML(today) {
    const st = P.streaks(S, today);
    const bests = [];
    for (const d of G.DRILLS) if (d.score) { const h = P.history(S, d.id); if (h.length > 1) { const pb = P.personalBest(S, d.id); bests.push({ d, pb: pb.best }); } }
    bests.sort((a, b) => b.pb.date.localeCompare(a.pb.date));
    if (!st.logDays && !st.d1Weeks && !bests.length) return "";
    return `<div class="card streaks"><div class="streak-row">
        <div><b>${st.logDays}</b><span>day${st.logDays === 1 ? "" : "s"} in a row with training logged</span></div>
        <div><b>${st.d1Weeks}</b><span>week${st.d1Weeks === 1 ? "" : "s"} in a row hitting the D1 minimum</span></div></div>
      ${bests.length ? `<h4>Personal bests</h4><ul class="test-list">${bests.slice(0, 6).map(x => `<li><span>${esc(x.d.name)}</span><b>${esc(x.pb.score)}</b><em>${esc(shortDate(x.pb.date))}</em></li>`).join("")}</ul>` : ""}
      <p class="small muted">Rest days don't break the logging streak; testing weeks don't count for or against the D1 streak.</p></div>`;
  }
  function reviewHTML(r, w, curW) {
    const sess0 = P.session(S, r.from);
    const finished = r.upcoming === 0;
    const title = w === curW ? (finished ? "This week" : "This week so far") : w === curW - 1 ? "Last week" : `Week of ${shortDate(r.from)}`;
    const reasons = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]);
    const area = { strike: "Strike", putting: "Putting", short: "Short game", gym: "Gym" };
    const d1 = ["strike", "putting", "short", "gym"].filter(a => r.areas[a]).map(a => {
      const x = r.areas[a], n = Math.round(x.done * 10) / 10, plannedTxt = x.planned;
      return `<div class="meter-row"><span>${area[a]}</span>
        <span class="meter" role="img" aria-label="${n} of 3">${[0, 1, 2].map(i => `<i data-on="${n >= i + 1 ? "1" : n > i ? "half" : "0"}"></i>`).join("")}</span>
        <b>${n} of 3</b><em>${plannedTxt} planned</em></div>`;
    }).join("");
    const next = r.next.session;
    const weakest = r.weakest ? (G.AREAS[r.weakest] || r.weakest) : null;
    return `<div class="card review">
      <div class="week-nav">
        <button type="button" id="rvPrev" aria-label="Earlier week" ${w <= 0 ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <div><b>${esc(title)}</b><span class="small muted">${esc(shortDate(r.from))} to ${esc(shortDate(r.to))}. ${esc(blockLine(sess0))}</span></div>
        <button type="button" id="rvNext" aria-label="Later week" ${w >= curW ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
      ${r.pct == null ? `<p class="muted">Nothing due yet this week.</p>` : `
      <div class="hero"><b>${r.pct}%</b><span>of the work due so far is done</span></div>
      <p class="tally">${r.done} done, ${r.partial} part-done, ${r.missed} missed${r.open ? `, ${r.open} not logged` : ""}${r.upcoming ? `. ${r.upcoming} still to come` : ""}.</p>
      <p class="small">Trained about ${hm(r.minsDone)} of ${hm(r.minsPlanned)} planned${r.readiness != null ? `. Average check-in ${r.readiness} out of 10` : ""}${r.workDays || r.nights ? `. ${r.workDays} work day${r.workDays === 1 ? "" : "s"}, ${r.nights} night${r.nights === 1 ? "" : "s"}` : ""}.</p>`}
      ${d1 ? `<h4>D1 minimum: three times a week</h4>${d1}` : ""}
      ${reasons.length ? `<h4>Why work was missed</h4><p class="small">${reasons.map(([k, n]) => `${esc(P.REASONS[k] || k)} (${n})`).join(", ")}.</p>` : ""}
      ${r.tests.length ? `<h4>Tests this week</h4><ul class="test-list">${r.tests.map(t => `<li><span>${esc(t.label)}</span><b>${esc(t.score)}</b><em data-up="${t.better == null || t.same ? "" : t.better ? "1" : "0"}">${t.prev == null ? "first result" : t.same ? "same as last time" : (t.better ? "better than " : "worse than ") + esc(t.prev)}</em></li>`).join("")}</ul>` : ""}
      ${finished || w === curW ? `<h4>Next week</h4><p class="small">${esc(blockLine(next))}.${r.next.tests.length ? ` Testing week: ${r.next.tests.length} tests spread over your days off.` : ""}${weakest ? ` Weakest area right now: ${esc(weakest)}, so it gets extra time first.` : " Your first testing week sets your levels and steers the plan."}${r.lowAreas.length ? ` Get ${r.lowAreas.map(a => area[a].toLowerCase()).join(" and ")} to three sessions.` : ""}</p>` : ""}
    </div>`;
  }

  function levelBarsHTML() {
    const lv = P.levels(S);
    return `<div class="card"><h3>Your levels</h3><p class="small">Set by testing-week results. One pass moves you up; you only drop after missing your level twice running.</p>
      ${G.LEVELS.map(L => { const x = lv[L.area]; const n = x.level || 0;
        return `<div class="lvl-row"><div><b>${esc(L.label)}</b><span>${x.level == null ? "Not tested yet" : `${x.level ? "Level " + x.level : "Below level 1"}. Last ${esc(x.last.score)} (${esc(shortDate(x.last.date))})`}</span></div>
          <span class="lvl-bar" role="img" aria-label="Level ${n} of 4">${[1, 2, 3, 4].map(i => `<i data-on="${n >= i ? 1 : 0}"></i>`).join("")}</span>
          <em>${x.level == null ? "" : x.next == null ? "Top level" : `Next ${L.better === "low" ? "≤" : "≥"} ${x.next}`}</em></div>`; }).join("")}
    </div>`;
  }

  // One test: your results as a line, with scratch and tour as labelled reference lines.
  function chartSVG(test, h, L, B) {
    const W = 320, H = 150, pl = 34, pr = 70, pt = 14, pb = 24;
    const vals = h.map(x => x.score);
    const refs = [];
    if (B && B.scratch != null) refs.push({ k: "Scratch", v: B.scratch });
    if (B && B.tour != null) refs.push({ k: "Tour", v: B.tour });
    if (B && B.goal != null) refs.push({ k: "Goal", v: B.goal });
    let lo = Math.min(...vals, ...refs.map(r => r.v)), hi = Math.max(...vals, ...refs.map(r => r.v));
    if (lo === hi) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const n = h.length;
    const x = i => n === 1 ? pl + (W - pl - pr) / 2 : pl + i * (W - pl - pr) / (n - 1);
    const dp = hi - lo > 6 ? 0 : 1, rnd = v => Math.round(v * 10 ** dp) / 10 ** dp;
    const ticks = [...new Set([lo + pad, (lo + hi) / 2, hi - pad].map(rnd))];
    const path = h.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join("");
    // keep the two reference labels apart
    const ry = refs.map(r => ({ ...r, y: y(r.v) }));
    if (ry.length === 2 && Math.abs(ry[0].y - ry[1].y) < 13) { const m = (ry[0].y + ry[1].y) / 2, up = ry[0].y < ry[1].y ? 0 : 1; ry[up].ly = m - 7; ry[1 - up].ly = m + 7; }
    const last = h[n - 1];
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L)} results: ${h.map(p => `${shortDate(p.date)} ${p.score}`).join(", ")}">
      ${ticks.map(t => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${pl - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join("")}
      ${ry.map(r => `<line class="ref ref-${r.k.toLowerCase()}" x1="${pl}" x2="${W - pr + 4}" y1="${r.y}" y2="${r.y}"/><text class="ref-lbl" x="${W - pr + 8}" y="${(r.ly || r.y) + 4}">${r.k} ${r.v}</text>`).join("")}
      ${n > 1 ? `<path class="line" d="${path}"/>` : ""}
      ${h.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${y(p.score)}" r="4.5"/><circle class="hit" cx="${x(i)}" cy="${y(p.score)}" r="16" data-d="${p.date}" data-v="${p.score}" tabindex="0"><title>${shortDate(p.date)}: ${p.score}</title></circle>`).join("")}
      <text class="val" x="${x(n - 1)}" y="${y(last.score) - 10}" text-anchor="middle">${last.score}</text>
      <text class="tick" x="${pl}" y="${H - 6}">${shortDate(h[0].date)}</text>
      ${n > 1 ? `<text class="tick" x="${W - pr}" y="${H - 6}" text-anchor="end">${shortDate(last.date)}</text>` : ""}
    </svg>`;
  }

  function chartsHTML() {
    const lvByTest = Object.fromEntries(G.LEVELS.map(L => [L.test, L]));
    const done = [], todo = [];
    for (const t of STAT_TESTS) {
      const d = P.byId[t]; if (!d || d.score == null) continue;
      const h = P.history(S, t);
      (h.length ? done : todo).push({ t, d, h });
    }
    const cards = done.map(({ t, d, h }) => {
      const B = G.BENCH[t], L = lvByTest[t];
      const low = (L && L.better === "low") || d.better === "low";
      return `<div class="card chart-card"><h3>${esc(d.name)}</h3>
        <p class="small muted">${esc(d.score)}${low ? ". Lower is better" : ""}</p>
        ${chartSVG(t, h, d.name, B)}
        <p class="chart-cap small" aria-live="polite">Tap a point to see it.</p>
        <div class="hist">${h.slice().reverse().map(p => `<span>${esc(shortDate(p.date))}: ${esc(p.score)}</span>`).join("")}</div>
        ${B ? `<p class="small muted src">${B.estimate ? "Estimate. " : ""}<a href="${esc(B.url)}" target="_blank" rel="noopener">${esc(B.src)}</a></p>` : ""}
      </div>`;
    }).join("");
    const curW = P.weekIndex(S, todayISO());
    let nextTest = null;
    for (let w = Math.max(0, curW); w < curW + 60; w++) if (w === 0 || P.isTestWeek(w)) { nextTest = P.addDays(S.profile.start, w * 7); break; }
    const rl = P.roundList(S).slice().reverse();
    const roundCard = (title, unit, pts, B, low) => pts.length ? `<div class="card chart-card"><h3>${title}</h3><p class="small muted">${unit}${low ? ". Lower is better" : ""}</p>
      ${chartSVG(title, pts, title, B)}<p class="chart-cap small" aria-live="polite">Tap a point to see it.</p>
      <div class="hist">${pts.slice().reverse().map(p => `<span>${esc(shortDate(p.date))}: ${esc(p.score)}</span>`).join("")}</div></div>` : "";
    const ptsOf = k => rl.map(r => ({ date: r.date, score: P.roundNumbers(r)[k] })).filter(p => p.score != null);
    const hl = P.handicapList(S).map(h => ({ date: h.date, score: h.index }));
    const rounds = roundCard("Handicap index", "Plus handicaps show below 0", hl, { scratch: 0, ...(S.hcpGoal.value != null ? { goal: S.hcpGoal.value } : {}) }, true)
      + roundCard("Score vs par", "Per 18 holes", ptsOf("vsPar"), { scratch: 0 }, true)
      + roundCard("Rushed shots", "Shots hit without your full routine, per 18", ptsOf("rushed"), null, true);
    return `${rounds ? `<h3 class="sec-title">Rounds</h3>${rounds}` : ""}
      ${cards ? `<h3 class="sec-title">Tests</h3>${cards}` : ""}
      ${todo.length ? `<div class="card"><h3>Not tested yet</h3><p class="small">${nextTest ? (nextTest <= todayISO() ? (curW === 0 ? "Your baseline tests are this week. " : "This is a testing week. ") : `Next testing week starts ${esc(fmt(nextTest))}. `) : ""}Results show up here as charts, with scratch and tour lines where there's a published number.</p>
        <p class="small muted">${todo.map(x => esc(x.d.name)).join(", ")}.</p></div>` : ""}`;
  }

  function consistencyHTML(today) {
    const c28 = P.completion(S, today, 28), c7 = P.completion(S, today, 7);
    if (c28 == null) return "";
    return `<div class="card"><h3>Consistency</h3><p class="small">Planned work done: ${c7 ?? 0}% over the last 7 days, ${c28}% over the last 28. Missed days carry over or ease off, so a steady week beats a big one.</p></div>`;
  }

  // ======================= Roster Buddy link =======================
  const RCHECK = "golfbuddy.rosterChecked";
  let rosterState = { busy: false, error: "" };
  function rosterTag(date) {
    const rs = P.rosterShift(S, date);
    if (!rs) return "";
    const src = P.typeSource(S, date);
    const what = rs.code ? `${rs.label}${rs.time ? ", " + rs.time : ""}` : rs.label;
    return `<span class="tag roster-tag${src === "manual" ? " overridden" : ""}">${src === "manual" ? "Roster said" : "Roster"}: ${esc(what)}</span>`;
  }
  function rosterWord(date) {
    const rs = P.rosterShift(S, date);
    return rs && ["LD", "TT", "AL", "SD", "SICK"].includes(rs.code) ? rs.label + ". " : "";
  }
  function checkedAgo() {
    const t = Number(localStorage.getItem(RCHECK)) || 0;
    if (!t) return "not yet";
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : fmt(new Date(t).toISOString().slice(0, 10)) + " " + new Date(t).toTimeString().slice(0, 5);
  }
  function rosterCardHTML() {
    const r = S.roster;
    if (!r || !r.id) return `
      <div class="card roster-card"><h3>Roster Buddy</h3>
        <p>Link your roster and each day's session is built around your shifts: long days get one short slot, nights get recovery only, the day after nights is a rest day, and days off get the full session.</p>
        <ol class="steps">
          <li>In Roster Buddy, open Settings, then Golf Buddy, and tap Link Golf Buddy.</li>
          <li>Tap Copy code.</li>
          <li>Paste it here.</li>
        </ol>
        <div class="field"><label for="rbCode">Link code</label><textarea id="rbCode" rows="3" spellcheck="false" autocomplete="off" placeholder="RBF1.…"></textarea></div>
        ${rosterState.error ? `<p class="form-err" role="alert">${esc(rosterState.error)}</p>` : ""}
        <button type="button" class="primary wide" id="rbLink" ${rosterState.busy ? "disabled" : ""}>${rosterState.busy ? "Linking… (Roster Buddy may take a minute to wake up)" : "Link roster"}</button>
      </div>`;
    const shifts = Object.keys(r.days).filter(d => d >= todayISO() && ["LD", "N", "TT"].includes(r.days[d])).length;
    return `
      <div class="card roster-card"><h3>Roster Buddy</h3>
        <p><b>Linked.</b> ${shifts} shift${shifts === 1 ? "" : "s"} coming up${r.to ? `, roster known up to ${esc(fmt(r.to))}` : ""}. Days you change by hand stay as you set them.</p>
        <p class="small muted">Last checked ${esc(checkedAgo())}${r.updatedAt ? `. Roster Buddy last sent your shifts ${esc(fmt(String(r.updatedAt).slice(0, 10)))}` : ""}.</p>
        ${rosterState.error ? `<p class="form-err" role="alert">${esc(rosterState.error)}</p>` : ""}
        <div class="sheet-acts">
          <button type="button" class="ghost" id="rbCheck" ${rosterState.busy ? "disabled" : ""}>${rosterState.busy ? "Checking…" : "Check for changes"}</button>
          <button type="button" class="ghost danger" id="rbUnlink">Unlink</button>
        </div>
      </div>`;
  }
  function bindRosterCard() {
    const link = $("#rbLink"), chk = $("#rbCheck"), un = $("#rbUnlink");
    if (link) link.onclick = async () => {
      const parsed = GBRoster.parseCode($("#rbCode").value);
      if (!parsed) { rosterState.error = "That isn't a Roster Buddy link code. Copy it again from Roster Buddy, Settings, Golf Buddy."; return renderProfile(); }
      await rosterFetch(parsed, true);
    };
    if (chk) chk.onclick = () => rosterFetch(S.roster, false);
    if (un) un.onclick = () => {
      if (!confirm("Unlink Roster Buddy? Golf Buddy goes back to your usual week. To stop Roster Buddy sharing too, tap Stop sharing there.")) return;
      S.roster = { t: now(S.roster), id: null };
      localStorage.removeItem(RCHECK);
      rosterState.error = "";
      commit();
      toast("Roster unlinked");
    };
  }
  const ROSTER_ERR = {
    gone: "Roster Buddy isn't sharing your shifts any more. Link again with a new code, or unlink.",
    key: "That code can't open your roster. Copy a fresh code from Roster Buddy.",
    timeout: "Roster Buddy didn't answer in time (it may be waking up). Try again in a minute.",
    offline: "Couldn't reach Roster Buddy. Check your connection and try again.",
    server: "Roster Buddy had a problem. Try again later.",
    bad: "That link isn't valid. Copy a fresh code from Roster Buddy.",
  };
  async function rosterFetch(link, isNew) {
    if (!link || !link.id || rosterState.busy) return;
    rosterState = { busy: true, error: "" };
    if (view === "profile") renderProfile();
    try {
      const { payload, updatedAt } = await GBRoster.fetchFeed(link);
      const feed = P.cleanFeed(payload);
      if (!feed) throw Object.assign(new Error("bad feed"), { kind: "server" });
      localStorage.setItem(RCHECK, String(Date.now()));
      const old = S.roster || {};
      const same = !isNew && old.id === link.id && JSON.stringify([old.from, old.to, old.days, old.times]) === JSON.stringify([feed.from, feed.to, feed.days, feed.times]);
      rosterState = { busy: false, error: "" };
      if (same) { if (view === "profile") renderProfile(); return; }
      S.roster = { t: now(S.roster), origin: link.origin, id: link.id, key: link.key, ...feed, updatedAt };
      commit();
      toast(isNew ? "Roster linked. Your sessions now follow your shifts." : "Roster updated. Sessions rebuilt to fit.");
    } catch (e) {
      rosterState = { busy: false, error: ROSTER_ERR[e.kind] || ROSTER_ERR.server };
      if (view === "profile") renderProfile();
    }
  }
  // Quietly check for roster changes when the app opens or comes back, at most every 15 minutes.
  function rosterAuto() {
    if (!S.roster || !S.roster.id || !navigator.onLine) return;
    const last = Number(localStorage.getItem(RCHECK)) || 0;
    if (Date.now() - last < 15 * 60000) return;
    rosterFetch(S.roster, false);
  }

  // ======================= Profile =======================
  function renderProfile() {
    const el = $("#view-profile"), p = S.profile, eq = p.equipment;
    el.innerHTML = `<h2 class="view-title">Profile</h2>
      <div class="card"><h3>Programme</h3>
        <div class="field"><label for="pfStart">Start date (baseline week begins here)</label><input type="date" id="pfStart" value="${esc(p.start || "")}"></div>
        <p class="small">${S.roster && S.roster.id ? "Usual week (used for days your roster doesn't cover yet):" : "Usual week (your roster replaces this once Roster Buddy is linked):"}</p>
        ${patternHTML("pf")}
      </div>
      ${rosterCardHTML()}
      ${weatherSettingsHTML()}
      ${remindersHTML()}
      ${kiranCardHTML()}
      ${coachCardHTML()}
      ${yearHTML()}
      <div class="card"><h3>Starting profile</h3><p>What's going wrong now and the first focus for each area.</p>
        ${p.goals.map(g => `<div class="goal"><b>${esc(g.area)}</b><span>${esc(g.issue)}</span><em>→ ${esc(g.focus)}</em></div>`).join("")}
        <div class="field"><label for="pfNotes">Goals and notes</label><textarea id="pfNotes" rows="3" maxlength="2000" placeholder="e.g. break 80, add 10 mph, play a comp in March">${esc(p.notes)}</textarea></div>
      </div>
      <div class="card"><h3>Equipment</h3>
        <div class="field"><label for="pfBall">Slam ball weight</label><input id="pfBall" class="inp" maxlength="40" placeholder="Usually printed on the ball, e.g. 6 kg" value="${esc(eq.slamBall)}"></div>
        <div class="field"><label for="pfBands">Bands</label><input id="pfBands" class="inp" maxlength="120" placeholder="e.g. light, medium, heavy loop bands" value="${esc(eq.bands)}"></div>
        <p class="small">Carry yardages (filled in during the baseline week's yardage test):</p>
        <div class="clubs">${G.CLUBS.map(c => `<label>${esc(c)}<input inputmode="numeric" maxlength="4" data-club="${esc(c)}" placeholder="yd" value="${esc(eq.clubs[c] || "")}"></label>`).join("")}</div>
      </div>
      <div class="card"><h3>Your data</h3>
        <p>Saved on this device${acct.email ? " and synced to your account" : ". Sign in (top right) to sync across devices"}.</p>
        <div class="foot-acts">
          <button type="button" class="link-btn" id="exportBtn">Back up</button>
          <button type="button" class="link-btn" id="importBtn">Restore</button>
          <input type="file" id="importFile" accept="application/json,.json" hidden>
        </div>
      </div>
      <p class="small muted">Golf Buddy v0.26.0, full-year programme linked to your roster.</p>`;
    $("#pfStart").onchange = e => { if (e.target.value) setProfile(pp => { pp.start = e.target.value; }); };
    $$("#view-profile [data-wd]").forEach(s => s.onchange = () => setProfile(pp => { pp.week[+s.dataset.wd] = s.value; }));
    $("#pfNotes").onchange = e => setProfile(pp => { pp.notes = e.target.value; });
    $("#pfBall").onchange = e => setProfile(pp => { pp.equipment.slamBall = e.target.value.trim(); });
    $("#pfBands").onchange = e => setProfile(pp => { pp.equipment.bands = e.target.value.trim(); });
    $$("#view-profile [data-club]").forEach(i => i.onchange = () => setProfile(pp => { pp.equipment.clubs[i.dataset.club] = i.value.replace(/[^\d]/g, ""); }));
    bindRosterCard();
    bindKiranCard();
    bindCoachCard();
    bindReminders();
    bindWeatherSettings();
    $("#exportBtn").onclick = exportData;
    $("#importBtn").onclick = () => $("#importFile").click();
    $("#importFile").onchange = importData;    foldCards($("#view-profile"), ["Programme"]);
  }
  function levelsHTML() {
    const lv = P.levels(S);
    return `<div class="card"><h3>Your levels</h3><p>Set from testing-week results. One pass moves you up; you only drop after failing your level twice running.</p>
      ${G.LEVELS.map(L => { const x = lv[L.area]; return `<div class="goal"><b>${esc(L.label)}: ${x.level == null ? "not tested yet" : "Level " + x.level}</b>
        <span>${x.last ? `Last: ${esc(x.last.score)} (${esc(fmt(x.last.date, { day: "numeric", month: "short" }))})` : esc(P.byId[L.test].name)}</span>
        <em>${x.next == null ? "Top level: maintain" : `Next: ${L.better === "low" ? "≤" : "≥"}${x.next} on ${esc(P.byId[L.test].name)}`}</em></div>`; }).join("")}</div>`;
  }
  function yearHTML() {
    if (!S.profile.start) return "";
    const w = Math.max(0, P.weekIndex(S, todayISO())), cur = P.blockOf(w);
    return `<div class="card"><h3>Your year</h3><p>Baseline week, then eight 6-week blocks (week 6 is testing + deload), then 3 weeks off golf.</p>
      ${Object.entries(G.BLOCKS).map(([n, B]) => `<div class="goal"><b>${+n === cur ? "▶ " : ""}Block ${n}: ${esc(B.name)}</b><span>${esc(B.season)}. Gym: ${esc(G.GYM_PHASES[B.gym[0]].label)} → ${esc(G.GYM_PHASES[B.gym[4]].label)}</span><em>Mental: ${esc(B.skill)}</em></div>`).join("")}</div>`;
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `golf-buddy-backup-${todayISO()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Back-up saved to your downloads.");
  }
  function importData(e) {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data || !data.profile) throw new Error();
        S = P.mergeStates(S, data); commit(); toast("Restored and merged with what's here.");
      } catch { toast("That file isn't a Golf Buddy back-up."); }
    };
    r.readAsText(f);
    e.target.value = "";
  }

  // ======================= account & sync =======================
  const SYNC_KEY = "golfbuddy.sync";
  let acct = { email: null, version: 0, dirty: false, lastSync: 0, lastEmail: null };
  try { acct = { ...acct, ...JSON.parse(localStorage.getItem(SYNC_KEY) || "{}") }; } catch {}
  const saveAcct = () => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(acct)); } catch {} };
  let encKey = null, syncing = false, again = false, syncTimer = 0, editSeq = 0, syncState = "local";

  function markDirty() {
    editSeq++;
    if (!acct.email) return;
    acct.dirty = true; saveAcct();
    if (encKey) { setSync("pending"); clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1200); }
  }
  function ago(ms) {
    const m = Math.round((Date.now() - ms) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(ms).toLocaleDateString("en-IE", { day: "numeric", month: "short" });
  }
  function setSync(st) {
    syncState = st;
    const label = { local: "Sign in", synced: "Synced", pending: "Saving", syncing: "Syncing", offline: "Offline", locked: "Log in", error: "Sync issue" }[st];
    $("#acctBtn").dataset.state = st;
    $("#acctTxt").textContent = label;
    $("#acctBtn").setAttribute("aria-label", acct.email ? `Account: ${label}` : "Sign in to sync");
    if (!$("#acctScrim").hidden) renderAcct();
  }
  function syncLine() {
    return {
      synced: `Synced ${acct.lastSync ? ago(acct.lastSync) : "just now"}.`,
      pending: "Saving your latest changes…",
      syncing: "Syncing…",
      offline: "You're offline. Changes are saved here and will sync when you're back online.",
      locked: "Log in again to keep syncing on this device.",
      error: "Couldn't sync just now. Your logs are safe here. Tap Sync now to try again.",
    }[syncState] || "";
  }
  async function syncNow() {
    if (!acct.email || !encKey) return;
    if (syncing) { again = true; return; }
    syncing = true; setSync("syncing");
    try {
      let done = false;
      for (let attempt = 0; attempt < 5 && !done; attempt++) {
        const r = await Sync.api("/api/vault");
        if (r.status === 401) { return sessionEnded(); }
        if (!r.ok) throw Object.assign(new Error(r.data.error), { offline: r.status === 0 });
        if (r.data.version !== acct.version) {
          if (r.data.ciphertext) {
            const remote = P.normState(await Sync.decrypt(r.data, encKey));
            const merged = P.mergeStates(S, remote);
            if (P.fingerprint(merged) !== P.fingerprint(S)) { S = merged; saveLocal(); render(); }
            if (P.fingerprint(merged) !== P.fingerprint(remote)) acct.dirty = true;
          } else acct.dirty = true;
          acct.version = r.data.version; saveAcct();
        }
        if (!acct.dirty) { done = true; break; }
        const seq = editSeq;
        const blob = await Sync.encrypt(S, encKey);
        const w = await Sync.api("/api/vault", "PUT", { base_version: acct.version, ...blob });
        if (w.status === 409) continue;
        if (w.status === 401) { return sessionEnded(); }
        if (!w.ok) throw Object.assign(new Error(w.data.error), { offline: w.status === 0 });
        acct.version = w.data.version;
        acct.dirty = editSeq !== seq;
        saveAcct();
        if (!acct.dirty) done = true;
      }
      acct.lastSync = Date.now(); saveAcct();
      publishShare(false).catch(() => { /* tries again after the next sync */ });
      setSync(acct.dirty ? "pending" : "synced");
      if (acct.dirty) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1500); }
    } catch (e) {
      setSync(e && e.offline ? "offline" : "error");
      if (e && e.name === "OperationError") toast("Couldn't unlock your synced data. Log out and back in on this device.");
    } finally {
      syncing = false;
      if (again) { again = false; syncNow(); }
    }
  }
  function sessionEnded() { encKey = null; Sync.forgetKey(); setSync("locked"); }

  let authMode = "login", logoutArmed = false;
  function renderAcct() {
    const inNow = !!(acct.email && encKey);
    $("#acctOut").hidden = inNow; $("#acctIn").hidden = !inNow;
    $("#acctTitle").textContent = inNow ? "Your account" : "Sync across devices";
    if (inNow) {
      $("#acctEmail").textContent = acct.email;
      $("#acctState").textContent = syncLine();
      $("#logoutBtn").textContent = logoutArmed ? "Log out anyway" : "Log out";
      $("#logoutNote").hidden = !logoutArmed;
    } else {
      $$("#authSeg button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.mode === authMode)));
      const su = authMode === "signup";
      $("#pw2Field").hidden = !su; $("#pwWarn").hidden = !su;
      $("#authPw").autocomplete = su ? "new-password" : "current-password";
      $("#authGo").textContent = su ? "Create account" : "Log in";
      $("#lockedNote").hidden = !(acct.email && !encKey);
      if (acct.email && !$("#authEmail").value) $("#authEmail").value = acct.email;
    }
  }
  $("#acctBtn").onclick = () => { logoutArmed = false; $("#authErr").hidden = true; renderAcct(); openSheet("acctScrim"); };
  $$("#authSeg button").forEach(x => x.onclick = () => { authMode = x.dataset.mode; $("#authErr").hidden = true; renderAcct(); });
  $("#authForm").onsubmit = async e => {
    e.preventDefault();
    const email = $("#authEmail").value.trim().toLowerCase(), pw = $("#authPw").value, su = authMode === "signup";
    const err = m => { $("#authErr").textContent = m; $("#authErr").hidden = false; };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err("Enter a valid email address.");
    if (su && pw.length < 10) return err("Use at least 10 characters for your password.");
    if (su && pw !== $("#authPw2").value) return err("The two passwords don't match.");
    if (!pw) return err("Enter your password.");
    const go = $("#authGo"), label = go.textContent;
    go.disabled = true; go.textContent = "Unlocking…"; $("#authErr").hidden = true;
    try {
      const res = su ? await Sync.signup(email, pw) : await Sync.login(email, pw);
      if (acct.lastEmail && acct.lastEmail !== res.email) { S = P.blankState(); saveLocal(); }
      encKey = res.key;
      acct = { email: res.email, version: 0, dirty: true, lastSync: 0, lastEmail: res.email };
      saveAcct();
      $("#authPw").value = ""; $("#authPw2").value = "";
      closeSheet("acctScrim");
      toast(su ? "Account created. Your programme is syncing." : "Logged in. Syncing…");
      render();
      await syncNow();
    } catch (ex) {
      err(ex.message || "Something went wrong. Try again.");
    } finally {
      go.disabled = false; go.textContent = label;
    }
  };
  $("#syncNowBtn").onclick = () => syncNow();
  $("#logoutBtn").onclick = async () => {
    if (acct.dirty && !logoutArmed) { await syncNow(); if (acct.dirty) { logoutArmed = true; renderAcct(); return; } }
    await Sync.logout();
    encKey = null;
    acct = { email: null, version: 0, dirty: false, lastSync: 0, lastEmail: acct.lastEmail };
    saveAcct();
    S = P.blankState(); saveLocal();
    closeSheet("acctScrim"); setSync("local"); render();
    toast("Logged out. Your programme is safe in your account.");
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { syncNow(); rosterAuto(); loadWeather(false); } });
  window.addEventListener("online", () => syncNow());
  window.addEventListener("focus", () => syncNow());
  async function startSync() {
    if (!acct.email) return setSync("local");
    encKey = await Sync.loadKey();
    if (!encKey) return setSync("locked");
    setSync(acct.dirty ? "pending" : "synced");
    syncNow();
  }

  // ======================= start =======================
  let lastDay = todayISO();
  setInterval(() => { const t = todayISO(); if (t !== lastDay) { if (selDate === lastDay) selDate = t; lastDay = t; render(); } }, 60000);
  const go = new URLSearchParams(location.search).get("go");
  if (go) {
    history.replaceState(null, "", "/");
    if (go === "round") { playTab = "rounds"; editing = "new"; }
    else if (go === "video") { playTab = "videos"; vid = { mode: "new" }; }
    else if (go === "breathe") playTab = "mental";
    else if (go === "yards") playTab = "yards";
  }
  show(go && S.profile.start ? "play" : "today");
  startSync();
  rosterAuto();
  loadWeather(false);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
