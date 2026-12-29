/* The contact terminal.

   TO RECEIVE MESSAGES STRAIGHT FROM THE PAGE:
   1. Make a free form at https://formspree.io with the email you want messages sent to.
   2. It gives you an address like https://formspree.io/f/abcdwxyz. Paste it between the quotes below.
   While this is empty, ping opens the visitor's own email app with the message filled in. */
const FORM_URL = "";
const EMAIL = "l0stfr3qu3ncy@gmail.com";

(() => {
  "use strict";
  const site = window.site; if (!site) return;
  const $ = (s) => document.querySelector(s);
  const out = $("#out"), form = $("#form"), input = $("#cmd"), prompt = $("#prompt"), chips = $("#chips");
  const PROMPT = "guest@ayush:~$", past = [];
  let pastAt = 0, ask = null, busy = false;

  const LINKS = {
    exoplanet: ["Exoplanet visualizer, live demo", "https://ayushdev077.github.io/exoplanet-visualizer/"],
    quantum: ["Quantum simulator", "https://github.com/AYUSHDEV077/-single-qubit-quantum-state-on-the-Bloch-sphere"],
    ecogrid: ["EcoGrid", "https://github.com/jidnyah/student-electricity-budget-tracker"],
    budget: ["Student budget tracker", "https://github.com/AYUSHDEV077/student-budget-tracker"],
    linxray: ["LinXray", "https://github.com/suyashksingh2008-pixel/LinXray"],
    github: ["GitHub", "https://github.com/AYUSHDEV077"],
    linkedin: ["LinkedIn", "https://www.linkedin.com/in/ayush-kumar-436690423"],
    instagram: ["Instagram", "https://www.instagram.com/jai_singh.v7"],
  };

  /* Lines are built from text and nodes, never from HTML, so nothing a visitor types can run. */
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const b = (t) => el("b", t);
  const a = (t, href) => el("a", t, href.startsWith("http") ? { href, target: "_blank", rel: "noopener" } : { href });
  function say(parts, cls) {
    const p = document.createElement("p"); if (cls) p.className = cls;
    p.append(...[].concat(parts)); out.append(p); out.scrollTop = out.scrollHeight; return p;
  }
  const rows = (list) => list.forEach(([k, v]) => say([b(k.padEnd(12)), v]));

  function setChips(list) {
    chips.replaceChildren(...list.map((c) => { const x = el("button", c, { type: "button" }); x.addEventListener("click", () => run(c)); return x; }));
  }
  const HOME = ["ping", "projects", "star", "qubit", "meter 140", "help"];

  /* ---------- ping: asks three questions, shows the message, sends it ---------- */
  const steps = [
    { key: "name", label: "name:", q: "What's your name?", ok: (v) => v.length > 0 || "I need a name to reply to." },
    { key: "email", label: "email:", q: "Your email, so I can write back?", ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || "That doesn't look like an email address. Try again?" },
    { key: "message", label: "message:", q: "And your message?", ok: (v) => v.length > 1 || "The message is empty. What would you like to say?" },
  ];
  function setPrompt(t) { prompt.textContent = t; }
  function startPing() {
    ask = { i: 0, data: {} };
    say(["Let's send Ayush a message. Type ", b("cancel"), " at any point to stop."], "soft");
    site.ripple(); nextStep();
  }
  function nextStep() {
    const s = steps[ask.i];
    if (s) { say(s.q); setPrompt(s.label); setChips(["cancel"]); return; }
    const d = ask.data;
    say("Ready to send:", "soft"); rows([["from", `${d.name} <${d.email}>`], ["message", d.message]]);
    say(["Send it? ", b("yes"), " or ", b("no")]); setPrompt("send?"); setChips(["yes", "no"]);
  }
  function endPing() { ask = null; setPrompt(PROMPT); setChips(HOME); }
  async function answer(raw) {
    const v = raw.trim(), s = steps[ask.i];
    say(v, "in").dataset.p = prompt.textContent;
    if (/^(cancel|exit|quit)$/i.test(v)) { endPing(); say("Cancelled. Nothing was sent.", "soft"); return; }
    if (s) {
      const ok = s.ok(v); if (ok !== true) { say(ok, "bad"); return; }
      ask.data[s.key] = v; ask.i++; nextStep(); return;
    }
    if (/^n(o)?$/i.test(v)) { endPing(); say(["Not sent. Type ", b("ping"), " to start again."], "soft"); return; }
    if (!/^y(es)?$/i.test(v)) { say(["Please type ", b("yes"), " or ", b("no"), "."], "bad"); return; }
    await send(ask.data);
  }
  function byEmail(d) {
    return `mailto:${EMAIL}?subject=${encodeURIComponent("Ping from " + d.name)}&body=${encodeURIComponent(d.message + "\n\n" + d.name + "\n" + d.email)}`;
  }
  async function send(d) {
    if (!FORM_URL) {
      const href = byEmail(d); endPing(); site.ripple();
      say("Your email app should open with the message filled in. Press send there to finish.", "good");
      say(["Nothing opened? ", a("Try again", href), " or write to ", b(EMAIL), "."], "soft");
      location.href = href; return;
    }
    busy = true; input.disabled = true; setPrompt("sending"); setChips([]);
    let sent = false;
    try {
      const r = await fetch(FORM_URL, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(d) });
      sent = r.ok;
    } catch (e) { /* offline or blocked: handled below */ }
    busy = false; input.disabled = false; endPing();
    if (sent) { site.ripple(); say(`Sent. Thanks, ${d.name}. I'll reply to ${d.email}.`, "good"); }
    else say(["That didn't go through. Your message is safe: ", a("send it by email", byEmail(d)), " instead, or write to ", b(EMAIL), "."], "bad");
    if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  }

  /* ---------- commands ---------- */
  function open(key) {
    const l = LINKS[key]; if (!l) { say(["I can open: ", b(Object.keys(LINKS).join(", "))], "bad"); return; }
    say([`Opening ${l[0]}. If nothing happens, use this link: `, a(l[1].replace("https://", ""), l[1])]);
    window.open(l[1], "_blank", "noopener");
  }
  const cmds = {
    help() {
      rows([["ping", "leave me a message"], ["about", "who I am"], ["projects", "what I've built"], ["open", "open a project, e.g. open quantum"], ["skills", "what I use"], ["links", "GitHub, LinkedIn, Instagram, email"]]);
      say("Change the sphere:", "soft");
      rows([["star", "a planet crossing its star"], ["qubit", "then try gate h, gate x or gate reset"], ["meter 140", "an electricity reading from 0 to 200"], ["clear", "empty the screen"]]);
    },
    about() { say("Ayush Kumar, 18, computer science undergrad in India. I love building software and exploring new tech and the world."); },
    skills() { rows([["use", "Python, JavaScript, HTML, CSS, SQLite, Flask, FastAPI, Streamlit, Git"], ["learning", "C++ and AI"]]); },
    projects() {
      rows([["exoplanet", "draws the dip in a star's light as a planet passes"], ["quantum", "a qubit you can turn with gates"], ["ecogrid", "electricity billing for a campus"], ["budget", "tracks what a student spends"], ["linxray", "checks links for phishing (team, I did the AI part)"]]);
      say(["Type ", b("open"), " and a name, like ", b("open exoplanet"), "."], "soft");
    },
    open(arg) { open(arg); },
    links() { rows([["github", a("AYUSHDEV077", LINKS.github[1])], ["linkedin", a("ayush-kumar", LINKS.linkedin[1])], ["instagram", a("jai_singh.v7", LINKS.instagram[1])], ["email", a(EMAIL, "mailto:" + EMAIL)]]); },
    email() { say(["Write to ", a(EMAIL, "mailto:" + EMAIL)]); },
    star() { site.show("star"); say("A star, with a planet the size of HAT-P-7 b crossing it."); },
    qubit() { site.show("qubit"); say(["A qubit. Turn it with ", b("gate h"), ", ", b("gate x"), ", ", b("gate y"), " or ", b("gate z"), "."]); setChips(["gate h", "gate x", "gate z", "gate reset", "ping", "help"]); },
    gate(arg) {
      const g = arg === "reset" ? arg : arg.toUpperCase(), p = site.gate(g);
      if (p === null) { say(["Gates are ", b("h, x, y, z"), " and ", b("reset"), "."], "bad"); return; }
      site.show("qubit"); say(`Chance of measuring 0: ${p}%, of 1: ${100 - p}%`);
    },
    meter(arg) {
      if (arg && !/^\d+(\.\d+)?$/.test(arg)) { say(["Give me a number from 0 to 200, like ", b("meter 140"), "."], "bad"); return; }
      const m = site.meter(arg ? +arg : 72); site.show("meter");
      say(`${m.kwh} kWh: bill ${m.bill}, ${m.points} points.${m.kwh > 100 ? " Over the 100 kWh line, so no points." : ""}`);
    },
    pause() { site.setPlaying(false); say("Planet paused. Type play to start it again."); },
    play() { site.setPlaying(true); site.show("star"); say("Planet moving."); },
    clear() { out.replaceChildren(); },
    ls() { cmds.projects(); },
    whoami() { say("A guest, for now. Type ping and introduce yourself."); },
    sudo() { say("No need. Everything here is open to guests."); },
    ping: startPing,
  };
  for (const k of ["github", "linkedin", "instagram"]) cmds[k] = () => open(k);

  function run(raw) {
    if (busy) return;
    if (ask) { answer(raw); return; }
    const line = raw.trim().replace(/\s+/g, " ");
    say(line, "in").dataset.p = PROMPT;
    if (!line) return;
    past.push(line); pastAt = past.length;
    const [name, ...rest] = line.toLowerCase().split(" ");
    setChips(HOME);
    if (Object.hasOwn(cmds, name)) cmds[name](rest.join(" "));
    else say([`I don't know "${name}". Type `, b("help"), " for the list."], "bad");
    out.scrollTop = out.scrollHeight;
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; run(v); });
  input.addEventListener("keydown", (e) => {
    if (ask) return;
    if (e.key === "ArrowUp" && past.length) { e.preventDefault(); pastAt = Math.max(0, pastAt - 1); input.value = past[pastAt]; }
    else if (e.key === "ArrowDown" && past.length) { e.preventDefault(); pastAt = Math.min(past.length, pastAt + 1); input.value = past[pastAt] || ""; }
    else if (e.key === "Tab" && !e.shiftKey && input.value) {
      const m = Object.keys(cmds).filter((k) => k.startsWith(input.value.toLowerCase()));
      if (m.length === 1 && m[0] !== input.value) { e.preventDefault(); input.value = m[0]; }
    }
  });
  $(".term__shell").addEventListener("click", (e) => { if (!e.target.closest("a, button") && !String(getSelection())) input.focus({ preventScroll: true }); });
  document.querySelector("[data-ping]").addEventListener("click", () => { if (!ask) run("ping"); if (matchMedia("(pointer: fine)").matches) setTimeout(() => input.focus({ preventScroll: true }), 900); });

  setPrompt(PROMPT); setChips(HOME);
  say(["Hi. Type ", b("ping"), " to leave me a message, or ", b("help"), " to see what else this does."]);
})();
