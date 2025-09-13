// Read label helpers from global, but avoid re-declaring identifiers
const ZL = window.ZicLabels || {};

const WORKSPACES_BASE = "/data/workspaces/rpi0";

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.text();
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.json();
}

function detectInstrumentKey(trackName, baseJson) {
  const keys = Object.keys(baseJson || {});
  const exact = keys.find((k) => k.toLowerCase() === trackName.toLowerCase());
  if (exact) return exact;
  const candidates = [
    "Drum1",
    "Drum2",
    "Drum3",
    "Drum4",
    "Sample1",
    "Sample2",
    "Synth1",
    "Synth2",
  ];
  return keys.find((k) => candidates.includes(k)) || null;
}

function valuesArrayToKV(values) {
  if (!Array.isArray(values)) return [];
  return values.map((v) => ({ key: v.key, value: v.value }));
}

// labels imported at top

function renderKV(container, title, kvPairs) {
  if (!kvPairs || kvPairs.length === 0) return;
  const h = document.createElement("div");
  h.className = "section-title";
  h.textContent = title;
  container.appendChild(h);
  const grid = document.createElement("div");
  grid.className = "kv";
  kvPairs.forEach(({ key, value }) => {
    const k = document.createElement("div");
    k.className = "k";
    k.textContent = key;
    const v = document.createElement("div");
    v.className = "v";
    v.textContent =
      typeof value === "number"
        ? Number.isInteger(value)
          ? String(value)
          : value.toFixed(2)
        : String(value);
    grid.appendChild(k);
    grid.appendChild(v);
  });
  container.appendChild(grid);
}

function renderSequencer(container, steps) {
  const grid = document.createElement("div");
  grid.className = "seq";
  const enabledByPos = new Map();
  (steps || []).forEach((s) => {
    if (!s || !s.enabled) return;
    const pos = Number.isFinite(s.position) ? Math.floor(s.position) : NaN;
    if (!Number.isFinite(pos)) return;
    if (pos < 0 || pos > 63) return;
    enabledByPos.set(pos, s);
  });
  for (let i = 0; i < 64; i++) {
    const div = document.createElement("div");
    div.className = "step";
    div.dataset.stepIndex = String(i);
    if (enabledByPos.has(i)) {
      div.classList.add("on");
      const st = enabledByPos.get(i);
      const vel = typeof st.velocity === "number" ? st.velocity : 1;
      div.style.opacity = String(Math.min(1, Math.max(0.35, vel)));
      div.title = `pos ${i}, vel ${vel.toFixed ? vel.toFixed(2) : vel}`;
    } else {
      div.classList.add("off");
    }
    grid.appendChild(div);
  }
  container.appendChild(grid);
}

function trackDisplayName(name) {
  return name.toUpperCase();
}

async function loadTrack(ws, name) {
  const basePath = `${WORKSPACES_BASE}/${ws}`;
  const baseJsonUrl = `${basePath}/${name}.json`;
  const params = new URLSearchParams(location.search);
  const varIdx = params.get("var");
  const seqIdx = Number.isFinite(Number(varIdx)) ? String(Number(varIdx)) : "0";
  const seqFileUrl = `${basePath}/${name}/${seqIdx}.json`;
  const baseJson = await fetchJson(baseJsonUrl).catch(() => ({}));
  const seqJson = await fetchJson(seqFileUrl).catch(() => null);
  const instrumentKey = detectInstrumentKey(name, baseJson);
  const instrumentObj = instrumentKey ? baseJson[instrumentKey] : null;
  let instrumentValues = instrumentObj
    ? valuesArrayToKV(instrumentObj.values)
    : [];
  instrumentValues = (ZL.mapInstrumentParamLabels || ((k, v) => v))(
    name,
    instrumentValues,
  );
  const fxValues = baseJson.TrackFx
    ? valuesArrayToKV(baseJson.TrackFx.values)
    : [];
  const baseSteps =
    baseJson.Sequencer && Array.isArray(baseJson.Sequencer.STEPS)
      ? baseJson.Sequencer.STEPS
      : [];
  const varSteps =
    seqJson && seqJson.Sequencer && Array.isArray(seqJson.Sequencer.STEPS)
      ? seqJson.Sequencer.STEPS
      : [];
  const varOnly = params.get("varOnly") === "1";
  let steps;
  if (varOnly && varSteps.length) {
    steps = varSteps;
  } else {
    // Merge: variation (0.json) takes priority on overlapping positions, base fills the rest
    const byPos = new Map();
    varSteps.forEach((s) => {
      if (s && typeof s.position === "number") byPos.set(s.position, s);
    });
    baseSteps.forEach((s) => {
      if (s && typeof s.position === "number" && !byPos.has(s.position))
        byPos.set(s.position, s);
    });
    steps = Array.from(byPos.values());
  }
  const status =
    (seqJson && seqJson.Sequencer && seqJson.Sequencer.STATUS) ||
    (baseJson.Sequencer && baseJson.Sequencer.STATUS) ||
    0;
  return { name, instrumentKey, instrumentValues, fxValues, steps, status };
}

async function listWorkspaces() {
  // Best-effort: parse simple directory listing output when served by python http.server
  // Expect anchors like: <a href="W02/">W02/</a>
  const html = await fetchText(`${WORKSPACES_BASE}/`);
  const div = document.createElement("div");
  div.innerHTML = html;
  const anchors = Array.from(div.querySelectorAll("a[href]"));
  const names = anchors
    .map((a) => (a.getAttribute("href") || "").replace(/\/?$/, ""))
    .filter(
      (h) => h && !h.includes(".") && h !== "default" && h !== "current.cfg",
    )
    .map((h) => h.replace(/\/$/, ""));
  // De-duplicate
  return Array.from(new Set(names)).sort();
}

function updateWsTitle(ws) {
  const el = document.getElementById("ws-title");
  el.textContent = `Workspace ${ws}`;
}

class ZicApp extends HTMLElement {
  async connectedCallback() {
    try {
      const picker = this.querySelector("#ws-picker");
      const tracksMain = this.querySelector("#tracks");
      const mixerEl = this.querySelector("zic-mixer");
      const playBtn = this.querySelector("#play-btn");
      const stopBtn = this.querySelector("#stop-btn");

      const params = new URLSearchParams(location.search);
      const wsParam = params.get("ws");
      const current =
        wsParam ||
        (await fetchText(`${WORKSPACES_BASE}/current.cfg`)
          .then((t) => t.trim())
          .catch(() => "W02"));
      updateWsTitle(current);

      const workspaces = await listWorkspaces().catch(() => [current]);
      picker.innerHTML = "";
      workspaces.forEach((w) => {
        const opt = document.createElement("option");
        opt.value = w;
        opt.textContent = w;
        if (w === current) opt.selected = true;
        picker.appendChild(opt);
      });
      picker.onchange = () => {
        const next = picker.value;
        const url = new URL(location.href);
        url.searchParams.set("ws", next);
        location.href = url.toString();
      };

      const master = await fetchJson(
        `${WORKSPACES_BASE}/${current}/master.json`,
      ).catch(() => ({}));
      const tempoEl = this.querySelector("#tempo");
      if (tempoEl) tempoEl.data = master.Tempo || {};
      mixerEl.data = master.Mixer;
      // Trigger child tracks to (re)load for current workspace
      tracksMain
        .querySelectorAll("zic-track")
        .forEach((el) => el.connectedCallback && el.connectedCallback());

      // WebAudio transport
      let audioCtx = null;
      let timerId = null;
      let step = 0;
      const bpmVal =
        master.Tempo &&
        Array.isArray(master.Tempo.values) &&
        master.Tempo.values.find((v) => v.key === "BPM")
          ? master.Tempo.values.find((v) => v.key === "BPM").value
          : 120;
      const msPerStep = 60_000 / bpmVal / 4; // 16th notes
      function highlightStep(idx) {
        // Mark current step across all sequencers
        document
          .querySelectorAll(".seq .step.current")
          .forEach((el) => el.classList.remove("current"));
        if (idx < 0) return;
        document
          .querySelectorAll(`.seq .step[data-step-index="${idx}"]`)
          .forEach((el) => el.classList.add("current"));
      }
      function playBeep(frequency = 440, durationMs = 60, gain = 0.1) {
        const ctx =
          audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        audioCtx = ctx;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.frequency.value = frequency;
        g.gain.value = gain;
        osc.connect(g).connect(ctx.destination);
        const now = ctx.currentTime;
        osc.start(now);
        osc.stop(now + durationMs / 1000);
      }
      function stepHasAnyEnabledAt(pos) {
        return !!document.querySelector(
          `.seq .step.on[data-step-index="${pos}"]`,
        );
      }
      playBtn.onclick = async () => {
        if (!audioCtx)
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === "suspended") await audioCtx.resume();
        if (timerId) return; // already playing
        step = 0;
        highlightStep(step);
        timerId = setInterval(() => {
          // simple tick
          if (stepHasAnyEnabledAt(step)) {
            playBeep(440 + (step % 4) * 30, 40, 0.08);
          }
          step = (step + 1) % 64;
          highlightStep(step);
        }, msPerStep);
      };
      stopBtn.onclick = () => {
        if (timerId) {
          clearInterval(timerId);
          timerId = null;
        }
        highlightStep(-1);
        if (audioCtx && audioCtx.state !== "closed") {
          // leave ctx alive for user gesture reuse
        }
      };
    } catch (err) {
      console.error(err);
      const pre = document.createElement("pre");
      pre.textContent = String((err && err.message) || err);
      this.appendChild(pre);
    }
  }
}

class ZicSequencer extends HTMLElement {
  set steps(v) {
    this._steps = Array.isArray(v) ? v : [];
    this.render();
  }
  connectedCallback() {
    this.render();
  }
  render() {
    this.innerHTML = "";
    renderSequencer(this, this._steps || []);
  }
}
class ZicTempo extends HTMLElement {
  set data(v) {
    this._tempo = v || {};
    this.render();
  }
  connectedCallback() {
    this.render();
  }
  render() {
    const bpm =
      this._tempo &&
      Array.isArray(this._tempo.values) &&
      this._tempo.values.find((v) => v.key === "BPM");
    this.textContent = bpm ? `Tempo: ${bpm.value} BPM` : "Tempo: -";
  }
}

class ZicInstrument extends HTMLElement {
  set data(v) {
    this._instrumentKey = (v && v.instrumentKey) || "Instrument";
    this._values = v && Array.isArray(v.values) ? v.values : [];
    this.render();
  }
  connectedCallback() {
    this.render();
  }
  render() {
    this.innerHTML = "";
    renderKV(this, this._instrumentKey, this._values);
  }
}

class ZicTrackFx extends HTMLElement {
  set values(v) {
    this._values = Array.isArray(v) ? v : [];
    this.render();
  }
  connectedCallback() {
    this.render();
  }
  render() {
    this.innerHTML = "";
    renderKV(this, "Track FX", this._values || []);
  }
}

class ZicTrack extends HTMLElement {
  async connectedCallback() {
    this.className = "track";
    // Ensure structure exists by stamping external template once
    if (!this._templated) {
      try {
        const tplHtml = await fetch("track.template.html").then((r) =>
          r.text(),
        );
        const div = document.createElement("div");
        div.innerHTML = tplHtml;
        const tpl = div.querySelector("#zic-track-template");
        if (tpl && tpl.content) {
          this.appendChild(tpl.content.cloneNode(true));
        }
      } catch (e) {
        // If fetch fails, we continue; component will still render into existing elements
      }
      this._templated = true;
    }
    const name = this.getAttribute("name");
    const params = new URLSearchParams(location.search);
    const current =
      params.get("ws") ||
      (await fetchText(`${WORKSPACES_BASE}/current.cfg`)
        .then((t) => t.trim())
        .catch(() => "W02"));
    const t = await loadTrack(current, name);
    const h = this.querySelector("h2");
    if (h)
      h.textContent = `${trackDisplayName(t.name)}${t.instrumentKey ? ` — ${t.instrumentKey}` : ""}`;
    const inst = this.querySelector("zic-instrument");
    if (inst) inst.data = { instrumentKey: t.name, values: t.instrumentValues };
    const fx = this.querySelector("zic-track-fx");
    if (fx) fx.values = t.fxValues;
    const seq = this.querySelector("zic-sequencer");
    if (seq) seq.steps = t.steps;
    if (params.get("debug") === "1") {
      let dbg = this.querySelector(".debug-positions");
      if (!dbg) {
        dbg = document.createElement("div");
        dbg.className = "debug-positions";
        this.appendChild(dbg);
      }
      const enabledPositions = (t.steps || [])
        .filter((s) => s && s.enabled && Number.isFinite(s.position))
        .map((s) => Math.floor(s.position))
        .filter((p) => p >= 0 && p <= 63)
        .sort((a, b) => a - b);
      dbg.textContent = `Enabled: ${enabledPositions.join(", ")}`;
    }
  }
}

class ZicMixer extends HTMLElement {
  set data(v) {
    this._data = v || {};
    this.render();
  }
  connectedCallback() {
    this.render();
  }
  render() {
    this.innerHTML = "";
    const title = document.createElement("div");
    title.className = "section-title";
    title.textContent = "Mixer";
    this.appendChild(title);
    const grid = document.createElement("div");
    grid.className = "mixer-grid";
    const names = [
      "drum1",
      "drum2",
      "drum3",
      "drum4",
      "sample1",
      "sample2",
      "synth1",
      "synth2",
    ];
    const values =
      this._data && Array.isArray(this._data.values) ? this._data.values : [];
    function findVal(key) {
      const item = values.find((v) => v.key === key);
      return item ? item.value : null;
    }
    names.forEach((n, idx) => {
      const i = idx + 1;
      const vol = findVal(`TRACK_${i}`);
      const mute = findVal(`MUTE_${i}`);
      const card = document.createElement("div");
      card.className = "mix";
      const nm = document.createElement("div");
      nm.className = "name";
      nm.textContent = trackDisplayName(n);
      const val = document.createElement("div");
      val.className = "val";
      val.textContent = `Vol ${vol ?? "-"}${mute ? " (Muted)" : ""}`;
      card.appendChild(nm);
      card.appendChild(val);
      grid.appendChild(card);
    });
    this.appendChild(grid);
  }
}

customElements.define("zic-app", ZicApp);
customElements.define("zic-sequencer", ZicSequencer);
customElements.define("zic-instrument", ZicInstrument);
customElements.define("zic-track-fx", ZicTrackFx);
customElements.define("zic-track", ZicTrack);
customElements.define("zic-mixer", ZicMixer);
customElements.define("zic-tempo", ZicTempo);
