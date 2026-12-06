/* Resume Analyzer - runs fully in the browser, no API needed. */

// ---------- 1. Data ----------
const ROLES = {
  "Software Engineer": ["data structures","algorithms","java","python","c++","javascript","sql","git","rest api","oop","docker","linux","testing","system design"],
  "Data Analyst": ["sql","python","excel","power bi","tableau","statistics","pandas","data cleaning","visualization","dashboard","etl","regression"],
  "Frontend Developer": ["html","css","javascript","react","typescript","responsive design","git","rest api","accessibility","testing","webpack"],
  "Cloud / DevOps": ["linux","docker","kubernetes","aws","ci/cd","terraform","git","bash","monitoring","networking"]
};
const SKILL_BANK = [...new Set(Object.values(ROLES).flat().concat(
  ["node.js","mongodb","redis","kafka","spring boot","django","flask","machine learning","tensorflow","azure","gcp","jenkins","graphql","microservices","agile","scrum","mysql","postgresql","c#","go"]))];
const STRONG_VERBS = ["built","designed","developed","implemented","created","led","optimized","reduced","increased","improved","automated","deployed","architected","launched","analyzed","migrated","integrated","engineered","managed","delivered"];
const WEAK_START = ["worked on","responsible for","helped","did","made","assisted","involved in","tried"];
const SECTIONS = { education:/education/i, experience:/experience|internship/i, projects:/projects?/i, skills:/skills/i };

// ---------- 2. Helpers ----------
const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const rx = k => new RegExp("(^|[^a-z0-9+#])" + k.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "($|[^a-z0-9+#])", "i");
const has = (text, k) => rx(k).test(text);
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

// ---------- 3. Analysis (pure function, easy to explain in viva) ----------
function analyze(resume, jd, role) {
  const text = resume.toLowerCase();
  const jdText = jd.toLowerCase();

  // Keywords: skills found in JD; fall back to the role's default list
  let required = SKILL_BANK.filter(k => has(jdText, k));
  if (required.length < 3) required = ROLES[role];
  const matched = required.filter(k => has(text, k));
  const missing = required.filter(k => !has(text, k));

  // Bullets = lines with at least 6 words
  const bullets = resume.split("\n").map(l => l.replace(/^[\s\-•*▪●·]+/, "").trim()).filter(l => l.split(/\s+/).length >= 6);
  const withNumber = bullets.filter(b => /\d+\s?%|\$\s?\d|\d+[kKmM+]|\d{2,}/.test(b));
  const goodVerb = bullets.filter(b => STRONG_VERBS.includes(b.split(/\s+/)[0].toLowerCase()));
  const weak = bullets.filter(b => !withNumber.includes(b) || WEAK_START.some(w => b.toLowerCase().startsWith(w))).slice(0, 5);

  // Structure: 4 sections + email + phone
  const found = Object.values(SECTIONS).filter(r => r.test(resume)).length;
  const email = /\S+@\S+\.\S+/.test(resume), phone = /\+?\d[\d\s\-]{8,}\d/.test(resume);
  const structure = pct(found + email + phone, 6);

  const scores = {
    "Keyword match": pct(matched.length, required.length),
    "Quantified impact": pct(withNumber.length, bullets.length),
    "Action verbs": pct(goodVerb.length, bullets.length),
    "Structure": structure
  };
  const total = Math.round(scores["Keyword match"]*0.4 + scores["Quantified impact"]*0.25 + scores["Action verbs"]*0.2 + structure*0.15);

  const checklist = [
    ["Email and phone number present", email && phone],
    ["GitHub or LinkedIn link present", /github\.com|linkedin\.com/i.test(resume)],
    ["Projects section present", SECTIONS.projects.test(resume)],
    ["Skills section present", SECTIONS.skills.test(resume)],
    ["Length between 250 and 800 words", (n => n >= 250 && n <= 800)(resume.split(/\s+/).length)],
    ["At least 60% keyword match", scores["Keyword match"] >= 60]
  ];
  return { required, matched, missing, weak, scores, total, checklist };
}

function questionsFor(r, role) {
  const q = r.missing.slice(0, 4).map(k => `Explain ${k} and describe where you would use it in a ${role} project.`);
  q.push("Describe a project from your resume and the hardest problem you solved in it.");
  q.push("Tell me about a time you worked in a team and handled a conflict.");
  return q;
}

// ---------- 4. Reading the resume file ----------
async function readFile(file) {
  if (file.name.toLowerCase().endsWith(".txt")) return file.text();
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const content = await (await pdf.getPage(p)).getTextContent();
    content.items.forEach(i => { out += i.str + (i.hasEOL ? "\n" : " "); });
    out += "\n";
  }
  return out;
}

// ---------- 5. Accounts (demo: data is kept only in this browser) ----------
const DB = { all: () => JSON.parse(localStorage.getItem("ra2") || "{}"), save: u => localStorage.setItem("ra2", JSON.stringify(u)) };
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
let me = null, lastR = null, lastBatch = [], batch = [], mode = "register";
const U = () => DB.all()[me];
const patch = fn => { const a = DB.all(); fn(a[me]); DB.save(a); };
const full = u => (u.fn + " " + u.ln).trim();
const today = () => new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
const say = (id, t, ok) => { const e = $(id); e.textContent = t; e.className = "note " + (ok ? "ok" : "bad"); };
const NAV = { student: [["dash", "Dashboard"], ["analyze", "Analyze Resume"], ["compare", "Compare Versions"], ["prep", "Interview Prep"], ["settings", "Profile & Settings"]],
              coordinator: [["coord", "Batch Review"], ["settings", "Profile & Settings"]] };

function setMode(m) {
  mode = m; const reg = m === "register";
  $("aTitle").textContent = reg ? "Create an Account" : "Welcome back";
  $("aSwap").innerHTML = reg ? 'Already have an account? <a id="sw">Log in</a>' : 'New here? <a id="sw">Create an account</a>';
  $("sw").onclick = () => setMode(reg ? "login" : "register");
  document.querySelectorAll(".regonly").forEach(e => e.hidden = !reg);
  $("go").textContent = reg ? "Create Account" : "Log in"; say("amsg", "");
}
$("eye").onclick = () => { $("pw").type = $("pw").type === "password" ? "text" : "password"; };
$("go").onclick = async () => {
  const email = $("em").value.trim().toLowerCase(), pw = $("pw").value, a = DB.all();
  if (!/\S+@\S+\.\S+/.test(email) || pw.length < 6) return say("amsg", "Enter a valid email and a password of 6+ characters.");
  const hash = await sha(email + pw);          // the password itself is never stored
  if (mode === "register") {
    if (!$("terms").checked) return say("amsg", "Please accept the terms to continue.");
    if (a[email]) return say("amsg", "This email is already registered.");
    a[email] = { fn: $("fn").value.trim() || email.split("@")[0], ln: $("ln").value.trim(), role: $("urole").value, phone: "", hash, history: [], interviews: [], practice: [] };
    DB.save(a);
  } else if (!a[email] || a[email].hash !== hash) return say("amsg", "Wrong email or password.");
  me = email; sessionStorage.setItem("ra2_me", email); enter();
};
function enter() {
  const u = U(); $("auth").hidden = true; $("app").hidden = false;
  $("who").textContent = full(u); $("av").textContent = u.fn[0].toUpperCase(); $("roleTag").textContent = u.role;
  $("nav").innerHTML = NAV[u.role].map(([k, t]) => `<button data-v="${k}">${t}</button>`).join("");
  $("nav").querySelectorAll("button").forEach(b => b.onclick = () => go(b.dataset.v));
  go(NAV[u.role][0][0]);
}
function go(v) {
  document.querySelectorAll(".view").forEach(e => e.hidden = e.id !== "v-" + v);
  $("nav").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  $("title").textContent = NAV[U().role].find(n => n[0] === v)[1];
  if (v === "dash") drawDash(); if (v === "prep") drawPrep(); if (v === "settings") drawSettings();
}
$("out").onclick = () => { me = null; lastR = null; sessionStorage.removeItem("ra2_me"); $("pw").value = ""; $("app").hidden = true; $("auth").hidden = false; };
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));

// ---------- 6. Charts and helpers (plain SVG/CSS, no library) ----------
const COLORS = ["#ff6b4a", "#12b5a0", "#6c8cff", "#f2a900"];
const grade = t => t >= 75 ? ["Placement ready", "#1b9e63", "Strong match. Fix the small gaps below and apply."]
  : t >= 50 ? ["Getting there", "#f2a900", "A fair base. Add the missing keywords and numbers."] : ["Needs work", "#d64545", "Low match. Start with the missing keywords and weak bullets."];
const ringHTML = (v, c) => `<div class="ring" style="--c:${c}" data-p="${v}"><b>0</b></div>`;
function animate(root) {
  root.querySelectorAll(".ring").forEach(r => {
    const p = +r.dataset.p, b = r.querySelector("b"); let n = 0;
    setTimeout(() => r.style.setProperty("--p", p), 50);
    const t = setInterval(() => { n = Math.min(p, n + Math.max(1, Math.round(p / 30))); b.textContent = n; if (n >= p) clearInterval(t); }, 30);
  });
}
function radarSVG(sc) {
  const names = Object.keys(sc), c = 110, R = 80, pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 2; return [c + R * v / 100 * Math.cos(a), c + R * v / 100 * Math.sin(a)]; };
  return [25, 50, 75, 100].map(l => `<polygon points="${names.map((_, i) => pt(i, l).join(",")).join(" ")}" fill="none" stroke="#dde3ea"/>`).join("")
    + names.map((n, i) => { const [x, y] = pt(i, 120); return `<text x="${x}" y="${y + 3}">${n.split(" ")[0]}</text>`; }).join("")
    + `<polygon points="${names.map((n, i) => pt(i, sc[n]).join(",")).join(" ")}" fill="#12b5a055" stroke="#12b5a0" stroke-width="2"/>`;
}
function trendSVG(h) {
  const l = h.slice(-8); if (l.length < 2) return `<text x="20" y="80">Analyze at least twice to see your progress line.</text>`;
  const x = i => 40 + i * (520 / (l.length - 1)), y = v => 140 - v * 1.2;
  return [0, 50, 100].map(v => `<line x1="40" x2="560" y1="${y(v)}" y2="${y(v)}" stroke="#e5eaf2"/><text x="8" y="${y(v) + 3}">${v}</text>`).join("")
    + `<polyline points="${l.map((e, i) => x(i) + "," + y(e.total)).join(" ")}" fill="none" stroke="#1d5fd1" stroke-width="3"/>`
    + l.map((e, i) => `<circle cx="${x(i)}" cy="${y(e.total)}" r="5" fill="#0b2545"/><text x="${x(i) - 6}" y="${y(e.total) - 10}">${e.total}</text><text x="${x(i) - 14}" y="162">${e.date}</text>`).join("");
}
const bars = (rows, col) => rows.map(([n, v, c, l]) => `<div class="bar">${n}: <b>${l ?? v}</b><div><i style="width:${Math.min(100, v)}%;background:${c || col}"></i></div></div>`).join("");
function dz(zone, input, fn) {
  zone.onclick = () => input.click(); input.onchange = () => fn([...input.files]);
  zone.ondragover = e => { e.preventDefault(); zone.classList.add("over"); }; zone.ondragleave = () => zone.classList.remove("over");
  zone.ondrop = e => { e.preventDefault(); zone.classList.remove("over"); fn([...e.dataTransfer.files]); };
}
async function loadInto(files, ta, zone) {
  if (!files[0]) return; zone.classList.add("busy");
  try { $(ta).value = await readFile(files[0]); } catch (e) { alert("Could not read this file. Please paste the text instead."); }
  zone.classList.remove("busy");
}

// ---------- 7. Dashboard ----------
function drawDash() {
  const u = U(), h = u.history, up = u.interviews.filter(i => i.start > Date.now()).length;
  const pr = u.practice.length ? (u.practice.reduce((s, p) => s + p.rating, 0) / u.practice.length).toFixed(1) : "-";
  $("gname").textContent = u.fn;
  $("stats").innerHTML = [["Analyses", h.length], ["Best score", h.length ? Math.max(...h.map(x => x.total)) : "-"], ["Upcoming interviews", up], ["Practice rating", pr]]
    .map(([k, v]) => `<div class="card stat"><small>${k}</small><b>${v}</b></div>`).join("");
  $("dtrend").innerHTML = trendSVG(h);
  $("drecent").innerHTML = h.length ? h.slice(-5).reverse().map(x => `<tr><td>${x.date}</td><td>${esc(x.role)}</td><td><b>${x.total}</b></td></tr>`).join("") : '<tr><td colspan="3">No analyses yet.</td></tr>';
}

// ---------- 8. Analyze one resume ----------
dz($("zA"), $("fA"), f => loadInto(f, "resume", $("zA")));
$("run").onclick = () => {
  const text = $("resume").value.trim(), role = $("role").value;
  if (text.split(/\s+/).length < 30) return say("msg", "Please add a resume (at least a few lines).");
  say("msg", ""); const r = lastR = analyze(text, $("jd").value, role), [label, color, note] = grade(r.total);
  $("repMeta").textContent = `${full(U())} | ${role} | ${new Date().toLocaleDateString("en-GB")}`;
  $("ringBox").innerHTML = ringHTML(r.total, color); $("verdict").textContent = label; $("verdict").style.background = color; $("vtext").textContent = note;
  $("parts").innerHTML = bars(Object.entries(r.scores).map(([n, v], i) => [n, v, COLORS[i], v + "%"]));
  $("radar").innerHTML = radarSVG(r.scores);
  $("matched").innerHTML = r.matched.map(k => `<span>${esc(k)}</span>`).join("") || "<em>None</em>";
  $("missing").innerHTML = r.missing.map(k => `<span>${esc(k)}</span>`).join("") || "<em>None</em>";
  $("weak").innerHTML = r.weak.map(b => `<li>${esc(b)}</li>`).join("") || "<li>All bullets look good.</li>";
  $("check").innerHTML = r.checklist.map(([t, ok]) => `<li class="${ok ? "done" : ""}">${t}</li>`).join("");
  const fit = Object.keys(ROLES).map(k => [k, analyze(text, "", k).total]).sort((a, b) => b[1] - a[1]);
  $("fit").innerHTML = bars(fit.map(([k, v], i) => [k + (i ? "" : " (best fit)"), v, i ? "#9bb0c9" : "#12b5a0"]));
  $("report").hidden = false; animate($("report"));
  patch(u => u.history.push({ date: today(), total: r.total, role, scores: r.scores }));
};
$("pdf").onclick = () => window.print();      // choose "Save as PDF" in the print window

// ---------- 9. Compare two versions ----------
dz($("zC1"), $("fC1"), f => loadInto(f, "t1", $("zC1"))); dz($("zC2"), $("fC2"), f => loadInto(f, "t2", $("zC2")));
$("cmp").onclick = () => {
  const a = $("t1").value.trim(), b = $("t2").value.trim(), role = $("crole").value, jd = $("cjd").value;
  if (a.split(/\s+/).length < 30 || b.split(/\s+/).length < 30) return say("cmsg", "Add both versions (at least a few lines each).");
  say("cmsg", ""); const A = analyze(a, jd, role), B = analyze(b, jd, role), d = B.total - A.total, sg = n => (n >= 0 ? "+" : "") + n;
  const rows = Object.keys(A.scores).map(k => { const x = B.scores[k] - A.scores[k]; return `<tr><td>${k}</td><td>${A.scores[k]}</td><td>${B.scores[k]}</td><td class="${x >= 0 ? "up" : "down"}">${sg(x)}</td></tr>`; }).join("");
  const gained = B.matched.filter(k => !A.matched.includes(k));
  $("cres").innerHTML = `<div class="row2"><div class="card center"><h4>Version A</h4>${ringHTML(A.total, grade(A.total)[1])}</div><div class="card center"><h4>Version B</h4>${ringHTML(B.total, grade(B.total)[1])}</div></div>
    <div class="card"><h3 class="${d >= 0 ? "up" : "down"}">${sg(d)} points</h3><table class="t"><tr><th>Measure</th><th>A</th><th>B</th><th>Change</th></tr>${rows}</table><p class="muted">Keywords gained in B: ${gained.map(esc).join(", ") || "none"}</p></div>`;
  animate($("cres"));
};

// ---------- 10. Interview prep: practice timer and scheduling ----------
const BANK = ["Tell me about yourself.", "Describe a project you are proud of and the hardest problem in it.", "Tell me about a time you worked in a team and handled a conflict.", "Why do you want this role?"];
let tm = null, left = 120;
const tick = () => { $("ptime").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"); $("pbar").style.width = (left / 120 * 100) + "%"; };
const stopT = () => { clearInterval(tm); tm = null; };
function pick(q) { $("pcur").textContent = q; $("pbox").hidden = false; $("prate").hidden = true; stopT(); left = 120; tick(); }
$("pstart").onclick = () => { if (tm) return; $("prate").hidden = true; if (left <= 0) left = 120; tm = setInterval(() => { left--; tick(); if (left <= 0) { stopT(); $("prate").hidden = false; } }, 1000); };
$("pstop").onclick = () => { stopT(); $("prate").hidden = false; };
document.querySelectorAll("#prate button").forEach(b => b.onclick = () => { patch(u => u.practice.push({ q: $("pcur").textContent, rating: +b.dataset.r })); $("pbox").hidden = true; drawPrep(); });
function drawPrep() {
  const u = U(), qs = lastR ? questionsFor(lastR, $("role").value) : BANK;
  $("pq").innerHTML = qs.map((q, i) => `<li><span>${esc(q)}</span><button data-i="${i}">Practise</button></li>`).join("");
  $("pq").querySelectorAll("button").forEach(b => b.onclick = () => pick(qs[b.dataset.i]));
  $("pavg").textContent = u.practice.length ? (u.practice.reduce((s, p) => s + p.rating, 0) / u.practice.length).toFixed(1) + " / 5 (" + u.practice.length + " answers)" : "-";
  const up = u.interviews.filter(i => i.start > Date.now()).sort((a, b) => a.start - b.start);
  $("slist").innerHTML = up.map(i => `<li>${esc(i.title)}<br><small class="muted">${new Date(i.start).toLocaleString("en-GB")} | ${i.mins} min</small></li>`).join("") || "<li>No upcoming interviews.</li>";
}
const fmt = d => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
function ev() {
  const t = $("stitle").value.trim(), s = new Date($("sdate").value);
  if (!t || isNaN(s)) { say("smsg", "Enter a title and a date and time."); return null; }
  say("smsg", "Added to your upcoming list.", 1);
  const x = { t, s, e: new Date(+s + $("sdur").value * 60000), n: $("snote").value.trim() };
  patch(u => u.interviews.push({ title: t, start: +s, mins: +$("sdur").value })); drawPrep(); return x;
}
$("sgcal").onclick = () => { const x = ev(); if (x) window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(x.t)}&dates=${fmt(x.s)}/${fmt(x.e)}&details=${encodeURIComponent(x.n)}`, "_blank"); };
$("sics").onclick = () => {
  const x = ev(); if (!x) return;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Resume Analyzer//EN", "BEGIN:VEVENT", "UID:" + Date.now() + "@resumeanalyzer", "DTSTAMP:" + fmt(new Date()),
    "DTSTART:" + fmt(x.s), "DTEND:" + fmt(x.e), "SUMMARY:" + x.t, "DESCRIPTION:" + x.n.replace(/\n/g, "\\n"), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "interview.ics"; a.click();
};

// ---------- 11. Coordinator: review many resumes ----------
dz($("zB"), $("fB"), f => { batch = f; $("bready").textContent = f.length + " file(s) ready"; });
$("brun").onclick = async () => {
  if (!batch.length) return say("bmsg", "Add at least one resume file first.");
  say("bmsg", ""); const role = $("brole").value, jd = $("bjd").value, out = []; $("bprog").hidden = false; $("zB").classList.add("busy");
  for (let i = 0; i < batch.length; i++) {
    $("bfill").style.width = (i / batch.length * 100) + "%";
    try { const r = analyze(await readFile(batch[i]), jd, role); out.push({ n: batch[i].name, t: r.total, k: r.scores["Keyword match"], m: r.missing.slice(0, 3).join(", ") }); }
    catch (e) { out.push({ n: batch[i].name, t: 0, k: 0, m: "could not read file" }); }
  }
  $("bfill").style.width = "100%"; $("zB").classList.remove("busy"); setTimeout(() => $("bprog").hidden = true, 400);
  out.sort((a, b) => b.t - a.t); lastBatch = out;
  const avg = Math.round(out.reduce((s, x) => s + x.t, 0) / out.length), n = f => out.filter(f).length;
  $("bres").innerHTML = `<div class="stats">${[["Resumes", out.length], ["Class average", avg], ["Highest", out[0].t], ["Placement ready (75+)", n(x => x.t >= 75)]].map(([k, v]) => `<div class="card stat"><small>${k}</small><b>${v}</b></div>`).join("")}</div>
    <div class="two"><div class="card"><h4>Score distribution</h4>${bars([["Needs work (0-49)", n(x => x.t < 50), "#d64545"], ["Getting there (50-74)", n(x => x.t >= 50 && x.t < 75), "#f2a900"], ["Ready (75-100)", n(x => x.t >= 75), "#1b9e63"]].map(([a, b, c]) => [a, b * (100 / out.length), c, b]))}<p class="muted">Bar length shows the share of the class.</p></div>
    <div class="card"><h4>Export</h4><p class="muted">Download the ranking as a spreadsheet file.</p><button id="csv" class="black">Download CSV</button></div></div>
    <div class="card"><h4>Ranking</h4><table class="t"><tr><th>#</th><th>File</th><th>Score</th><th>Keywords</th><th>Top missing</th></tr>${out.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.n)}</td><td><b>${x.t}</b></td><td>${x.k}%</td><td>${esc(x.m)}</td></tr>`).join("")}</table></div>`;
  $("csv").onclick = () => {
    const rows = [["Rank", "File", "Score", "Keyword %", "Top missing"]].concat(lastBatch.map((x, i) => [i + 1, x.n, x.t, x.k, x.m]));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n")], { type: "text/csv" })); a.download = "resume_ranking.csv"; a.click();
  };
};

// ---------- 12. Settings ----------
function drawSettings() { const u = U(); $("sfn").value = u.fn; $("sln").value = u.ln; $("sem").value = me; $("sph").value = u.phone; }
$("ssave").onclick = () => {
  patch(u => { u.fn = $("sfn").value.trim() || u.fn; u.ln = $("sln").value.trim(); u.phone = $("sph").value.trim(); });
  say("setmsg", "Saved.", 1); $("who").textContent = full(U()); $("av").textContent = U().fn[0].toUpperCase();
};
$("pwsave").onclick = async () => {
  const n = $("npw").value;
  if (await sha(me + $("opw").value) !== U().hash) return say("pmsg", "Old password is wrong.");
  if (n.length < 6 || n !== $("rpw").value) return say("pmsg", "New passwords must match and be 6+ characters.");
  const h = await sha(me + n); patch(u => u.hash = h); say("pmsg", "Password changed.", 1); ["opw", "npw", "rpw"].forEach(i => $(i).value = "");
};

// ---------- 13. Start ----------
["role", "crole", "brole"].forEach(id => $(id).innerHTML = Object.keys(ROLES).map(r => `<option>${r}</option>`).join(""));
const saved = sessionStorage.getItem("ra2_me");
if (saved && DB.all()[saved]) { me = saved; enter(); } else setMode("register");