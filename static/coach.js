// Golf Buddy — coach view (read-only). Decrypts the summary in this browser with the key from the link's #fragment.
(function () {
  const G = window.GBData;
  const root = document.getElementById("coachRoot");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const d = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short" });
  const vsPar = (s, p) => (p === "" || p == null) ? "" : (s - p === 0 ? "level" : s - p > 0 ? `+${s - p}` : `${s - p}`);
  const hm = m => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}` : `${m}m`).trim();
  const REASONS = { work: "Work ran over", plans: "Plans came up", wrecked: "Low energy", sore: "Sore", weather: "Weather", skipped: "Skipped" };
  const SG = { tee: "Off the tee", approach: "Approach shots", short: "Short game", putting: "Putting", penalties: "Penalties" };

  function msg(t) { root.innerHTML = `<div class="card"><h3>Can't open this summary</h3><p>${esc(t)}</p></div>`; }

  async function start() {
    const link = GBShare.parse(location.hash);
    if (!link) return msg("The link looks incomplete. Ask for it to be sent again, and open the whole link including everything after the #.");
    let r;
    try { r = await fetch(`/api/share/${link.id}`, { cache: "no-store", credentials: "omit" }); }
    catch (e) { return msg("Couldn't reach Golf Buddy. Check your connection and try again (the server may take a minute to wake up)."); }
    if (r.status === 404) return msg("This coach link has been switched off.");
    if (!r.ok) return msg("Golf Buddy had a problem. Try again in a minute.");
    const box = await r.json();
    let s;
    try { s = await GBShare.decrypt(box, link.key); } catch (e) { return msg("This link's key doesn't match. Ask for a fresh link."); }
    render(s, box.updated_at);
  }

  function weekCard(title, w) {
    if (!w) return "";
    const d1 = ["strike", "putting", "short", "gym"].filter(a => w.areas && w.areas[a]).map(a => `<div class="meter-row"><span>${{ strike: "Strike", putting: "Putting", short: "Short game", gym: "Gym" }[a]}</span><span class="meter">${[0, 1, 2].map(i => `<i data-on="${w.areas[a].done >= i + 1 ? 1 : w.areas[a].done > i ? "half" : 0}"></i>`).join("")}</span><b>${Math.round(w.areas[a].done * 10) / 10} of 3</b><em></em></div>`).join("");
    const reasons = Object.entries(w.reasons || {});
    return `<div class="card review"><h3>${title}</h3><p class="small muted">${d(w.from)} to ${d(w.to)}</p>
      ${w.pct == null ? `<p class="muted">Nothing due yet.</p>` : `<div class="hero"><b>${w.pct}%</b><span>of the work due was done</span></div>
      <p class="tally">${w.done} done, ${w.partial} part-done, ${w.missed} missed${w.upcoming ? `. ${w.upcoming} still to come` : ""}. About ${hm(w.minsDone)} of ${hm(w.minsPlanned)} trained.</p>`}
      ${d1 ? `<h4>D1 minimum: three times a week</h4>${d1}` : ""}
      ${reasons.length ? `<h4>Why work was missed</h4><p class="small">${reasons.map(([k, n]) => `${esc(REASONS[k] || k)} (${n})`).join(", ")}.</p>` : ""}
      ${(w.tests || []).length ? `<h4>Tests</h4><ul class="test-list">${w.tests.map(t => `<li><span>${esc(t.label)}</span><b>${esc(t.score)}</b><em data-up="${t.better == null || t.same ? "" : t.better ? 1 : 0}">${t.prev == null ? "first result" : t.same ? "same as last time" : (t.better ? "better than " : "worse than ") + esc(t.prev)}</em></li>`).join("")}</ul>` : ""}
    </div>`;
  }

  function render(s, at) {
    const p = s.programme;
    const prog = p.week === 0 ? "Baseline week of tests" : p.block ? `Block ${p.blockNo}: ${p.block}. ${p.testWeek ? "Testing and deload week" : `Week ${p.weekInBlock} of 6`}` : "";
    const sgRows = s.strokes ? Object.keys(SG).map(k => [k, s.strokes[k]]) : [];
    const sgMax = Math.max(1, ...sgRows.map(r => Math.abs(r[1])));
    root.innerHTML = `
      <p class="day-when">Training summary, updated ${esc(at ? new Date(at).toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : d(s.made))}</p>
      <h2 class="view-title">${esc(prog || "Programme")}</h2>
      <p class="day-sub">${p.gym ? `Gym: ${esc(p.gym)}. ` : ""}${p.kiran && p.kiran.active ? `Kiran speed block, week ${p.kiran.week} of 6. ` : ""}Started ${d(p.start)}.</p>
      ${(s.events || []).length ? `<div class="card event-card"><h3>Coming up</h3>${s.events.map(e => `<div class="goal"><b>${esc(e.name)}</b><span>${d(e.date)}${e.days > 1 ? `, ${e.days} days` : ""}. ${esc(e.kind)}</span></div>`).join("")}</div>` : ""}
      ${s.handicap && s.handicap.history.length ? (() => { const h = s.handicap.history, cur = h[h.length - 1], show = n => n < 0 ? "+" + Math.abs(n).toFixed(1) : n.toFixed(1);
        return `<div class="card"><h3>Handicap index</h3><div class="hero"><b>${show(cur.index)}</b><span>since ${d(cur.date)}${h.length > 1 ? `. Was ${show(h[0].index)} on ${d(h[0].date)}` : ""}</span></div>${s.handicap.goal != null ? `<p class="small">Goal: ${show(s.handicap.goal)}</p>` : ""}</div>`; })() : ""}
      ${weekCard("This week", s.thisWeek)}
      ${weekCard("Last week", s.lastWeek)}
      ${s.consistency && s.consistency.d28 != null ? `<div class="card"><h3>Consistency</h3><p class="small">Planned work done: ${s.consistency.d7 ?? 0}% over 7 days, ${s.consistency.d28}% over 28 days.</p></div>` : ""}
      <div class="card"><h3>Levels</h3>${s.levels.map(L => { const n = L.level || 0; return `<div class="lvl-row"><div><b>${esc(L.label)}</b><span>${L.level == null ? "Not tested yet" : `${L.level ? "Level " + L.level : "Below level 1"}. Last ${esc(L.last.score)} (${d(L.last.date)})`}</span></div><span class="lvl-bar">${[1, 2, 3, 4].map(i => `<i data-on="${n >= i ? 1 : 0}"></i>`).join("")}</span><em>${L.level == null ? "" : L.next == null ? "Top level" : `Next ${L.better === "low" ? "≤" : "≥"} ${L.next}`}</em></div>`; }).join("")}</div>
      ${s.strokes ? `<div class="card"><h3>Where the shots go</h3><p class="small">Estimated shots lost against scratch per round, last ${s.strokes.count}. Total ${s.strokes.total > 0 ? "+" : ""}${s.strokes.total}.</p>
        <div class="sg">${sgRows.map(([k, v]) => `<div class="sg-row"><span>${SG[k]}</span><span class="sg-bar"><i data-neg="${v < 0}" data-w="${Math.round(Math.abs(v) / sgMax * 100)}"></i></span><b>${v > 0 ? "+" : ""}${v}</b></div>`).join("")}</div>
        <p class="small muted">Estimate from scorecard stats: putting and penalties are exact, the rest is shared by how greens and up-and-downs compare with scratch.</p></div>` : ""}
      ${Object.keys(s.tests || {}).length ? `<div class="card"><h3>Test results</h3><table class="cmp"><thead><tr><th scope="col">Test</th><th scope="col">Latest</th><th scope="col">Before</th><th scope="col">Scratch / tour</th></tr></thead><tbody>
        ${Object.entries(s.tests).map(([id, t]) => { const h = t.history, last = h[h.length - 1], prev = h[h.length - 2], B = G.BENCH[id];
          return `<tr><th scope="row">${esc(t.name)}<span class="small muted cmp-unit">${esc(t.unit)}</span></th><td><b>${esc(last.score)}</b></td><td>${prev ? esc(prev.score) : "–"}</td><td>${B ? `${B.scratch ?? "–"} / ${B.tour ?? "–"}` : "–"}</td></tr>`; }).join("")}
        </tbody></table></div>` : ""}
      ${(s.rounds || []).length ? `<div class="card"><h3>Rounds</h3><div class="sheet-blocks">${s.rounds.map(r => `<div class="round-row"><span class="rr-score"><b>${esc(r.score)}</b><em>${esc(vsPar(Number(r.score), r.par === "" ? null : Number(r.par)))}</em></span><span class="rr-info"><b>${esc(r.course || "Round")}${Number(r.holes) === 9 ? " (9 holes)" : ""}</b><span>${d(r.date)}${[r.n.fir != null ? `fairways ${r.n.fir}%` : "", r.n.gir != null ? `greens ${r.n.gir}%` : "", r.n.putts != null ? `${r.n.putts} putts` : "", r.n.rushed != null ? `${r.n.rushed} rushed` : ""].filter(Boolean).map(x => ", " + x).join("")}</span></span></div>`).join("")}</div></div>` : ""}
      ${(s.goals || []).length ? `<div class="card"><h3>Starting profile</h3>${s.goals.map(g => `<div class="goal"><b>${esc(g.area)}</b><span>${esc(g.issue)}</span><em>${esc(g.focus)}</em></div>`).join("")}</div>` : ""}
      <p class="small muted">This page is read-only and encrypted: only people with this exact link can open it.</p>`;
    root.querySelectorAll(".sg-bar i").forEach(i => { i.style.width = i.dataset.w + "%"; });
  }
  start();
})();
