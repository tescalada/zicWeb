const WORKSPACES_BASE = '/data/workspaces/rpi0';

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
  const exact = keys.find(k => k.toLowerCase() === trackName.toLowerCase());
  if (exact) return exact;
  const candidates = ['Drum1','Drum2','Drum3','Drum4','Sample1','Sample2','Synth1','Synth2'];
  return keys.find(k => candidates.includes(k)) || null;
}

function valuesArrayToKV(values) {
  if (!Array.isArray(values)) return [];
  return values.map(v => ({ key: v.key, value: v.value }));
}

// Engine label maps (partial) extracted from zicBox C++ engines
const DRUM_ENGINE_NAMES = [
  'Metalic', 'Perc', 'Bass', 'Clap', 'Kick', 'ER-1', 'Volc', 'FM', 'String'
];
const DRUM_PARAM_LABELS = {
  Metalic: ['Base Freq', 'Resonator', 'Timbre', 'Drive', 'Tone Decay', 'Reverb', 'Fm. Freq.', 'Fm. Amp.', 'Env. Mod.', 'Env. Shape'],
  Perc: ['Pitch', 'Bend freq.', 'Harmonics', 'Noise Tune', 'Noise Shape', 'Noise Dec', 'Mix', 'Punch', 'Drive', 'Reverb'],
  Bass: ['Pitch', 'Bend', 'Cutoff', 'Resonance', 'Clipping', 'Drive', 'Compression', 'Reverb', 'Waveform', 'Shape'],
  Clap: ['Burst Decay', 'Bursts', 'Spacing', 'Noise Color', 'Cutoff', 'Resonance', 'Punch', 'Transient', 'Boost', 'Reverb'],
  Kick: ['Pitch', 'Waveform', 'Freq. Env.', 'Env. Shape', 'LPF | HPF', 'Resonance', 'Transient', 'Boost', 'FX type', 'FX edit'],
  'ER-1': ['Pitch', 'Waveform', 'Mod Depth', 'Mod Speed', 'Mod Type', 'Transient', 'FX type', 'FX edit', 'FX2 type', 'FX2 edit'],
  Volc: ['Mix A/B', 'FX Blend', 'A Pitch', 'A Decay', 'A Wave', 'A Mod', 'B Pitch', 'B Decay', 'B Wave', 'B Mod'],
  FM: ['Body', 'Tone', 'Snap', 'Color', 'PitchEnv', 'Noise', 'LPF | HPF', 'Resonance', 'FX type', 'FX edit'],
  String: ['Pitch', 'Decay', 'Tone', 'Pluck Noise', 'Excitation Type', 'Damping', 'LPF | HPF', 'Resonance', 'FX type', 'FX edit']
  // Other engines will fall back to VAL_#
};

function mapInstrumentParamLabels(instrumentKey, kvPairs) {
  if (!kvPairs || kvPairs.length === 0) return kvPairs;
  const engineVal = kvPairs.find(p => p.key === 'ENGINE');
  const engineIndex = engineVal && Number.isFinite(engineVal.value) ? Math.floor(engineVal.value) : 0;
  if (/^drum\d+$/i.test(instrumentKey)) {
    const engineName = DRUM_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? DRUM_PARAM_LABELS[engineName] : null;
    return kvPairs.map(p => {
      if (p.key === 'ENGINE' && engineName) return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }
  if (/^synth\d+$/i.test(instrumentKey)) {
    const SYNTH_ENGINE_NAMES = ['FM','Wavtabl','Wavtabl2','Aditiv','Aditiv2','SuperSaw','Space','Bass','String'];
    const SYNTH_PARAM_LABELS = {
      FM: ['Body','Tone','Snap','Color','PitchEnv','LFO Rate','LPF | HPF','Resonance','FX type','FX edit'],
      Wavtabl: ['Pitch','LFO Rate','LFO','Freq. Mod.','Wave','Wave Edit','LPF | HPF','Resonance','FX type','FX edit'],
      Wavtabl2: ['Pitch','LFO Rate','LFO','Wave. Mod.','Wave','Wave Edit','LPF | HPF','Resonance','FX type','FX edit'],
      Aditiv: ['Body','Harmonics','Spread','Inharm','Decay','Odd/Even','LFO Rate','LFO Depth','FX type','FX edit'],
      Aditiv2: ['Body','Harm2','Harm3','Harm4','Brightness','Noise','LPF | HPF','Resonance','FX type','FX edit'],
      SuperSaw: ['Body','Voices','Detune','Noise','LPF | HPF','Resonance','FX type','FX edit','FX2 type','FX2 edit'],
      Space: ['Pitch','Saturation','Detune','Osc1 Level','Osc2 Level','Osc3 Level','LFO Rate','LFO Depth','FX Type','FX Amount'],
      Bass: ['Pitch','Bend','Cutoff','Resonance','Clipping','Drive','Compression','Reverb','Waveform','Shape'],
      String: ['Pitch','Decay','Tone','Pluck Noise','Excitation Type','Damping','LPF | HPF','Resonance','FX type','FX edit']
    };
    const engineName = SYNTH_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? SYNTH_PARAM_LABELS[engineName] : null;
    return kvPairs.map(p => {
      if (p.key === 'ENGINE' && engineName) return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }
  if (/^sample\d+$/i.test(instrumentKey)) {
    const SAMPLE_ENGINE_NAMES = ['Mono','Grain','AM','Stretch'];
    const SAMPLE_PARAM_LABELS = {
      Mono: ['Pitch','Start','Length','Loop','Slope','Gain','LPF | HPF','Resonance','FX type','FX edit','Browser'],
      Grain: ['Pitch','Grain Sz','Spray','Spread','Density','PitchSpr','LPF | HPF','Resonance','FX type','FX edit','Browser'],
      AM: ['Pitch','Rate','Depth','Ring','Drive','Tone','LPF | HPF','Resonance','FX type','FX edit','Browser'],
      Stretch: ['Pitch','Window','Stretch','Overlap','Formant','Tone','LPF | HPF','Resonance','FX type','FX edit','Browser']
    };
    const engineName = SAMPLE_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? SAMPLE_PARAM_LABELS[engineName] : null;
    return kvPairs.map(p => {
      if (p.key === 'ENGINE' && engineName) return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }
  return kvPairs;
}

function renderKV(container, title, kvPairs) {
  if (!kvPairs || kvPairs.length === 0) return;
  const h = document.createElement('div');
  h.className = 'section-title';
  h.textContent = title;
  container.appendChild(h);
  const grid = document.createElement('div');
  grid.className = 'kv';
  kvPairs.forEach(({ key, value }) => {
    const k = document.createElement('div');
    k.className = 'k';
    k.textContent = key;
    const v = document.createElement('div');
    v.className = 'v';
    v.textContent = typeof value === 'number' ? (Number.isInteger(value) ? String(value) : value.toFixed(2)) : String(value);
    grid.appendChild(k);
    grid.appendChild(v);
  });
  container.appendChild(grid);
}

function renderSequencer(container, steps) {
  const grid = document.createElement('div');
  grid.className = 'seq';
  const enabledByPos = new Map();
  (steps || []).forEach(s => {
    if (!s || !s.enabled) return;
    const pos = Number.isFinite(s.position) ? Math.floor(s.position) : NaN;
    if (!Number.isFinite(pos)) return;
    if (pos < 0 || pos > 63) return;
    enabledByPos.set(pos, s);
  });
  for (let i = 0; i < 64; i++) {
    const div = document.createElement('div');
    div.className = 'step';
    div.dataset.stepIndex = String(i);
    if (enabledByPos.has(i)) {
      div.classList.add('on');
      const st = enabledByPos.get(i);
      const vel = typeof st.velocity === 'number' ? st.velocity : 1;
      div.style.opacity = String(Math.min(1, Math.max(0.35, vel)));
      div.title = `pos ${i}, vel ${vel.toFixed ? vel.toFixed(2) : vel}`;
    } else {
      div.classList.add('off');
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
  const seqFileUrl = `${basePath}/${name}/0.json`;
  const baseJson = await fetchJson(baseJsonUrl).catch(() => ({}));
  const seqJson = await fetchJson(seqFileUrl).catch(() => null);
  const instrumentKey = detectInstrumentKey(name, baseJson);
  const instrumentObj = instrumentKey ? baseJson[instrumentKey] : null;
  let instrumentValues = instrumentObj ? valuesArrayToKV(instrumentObj.values) : [];
  instrumentValues = mapInstrumentParamLabels(name, instrumentValues);
  const fxValues = baseJson.TrackFx ? valuesArrayToKV(baseJson.TrackFx.values) : [];
  const baseSteps = (baseJson.Sequencer && Array.isArray(baseJson.Sequencer.STEPS)) ? baseJson.Sequencer.STEPS : [];
  const varSteps = (seqJson && seqJson.Sequencer && Array.isArray(seqJson.Sequencer.STEPS)) ? seqJson.Sequencer.STEPS : [];
  const params = new URLSearchParams(location.search);
  const varOnly = params.get('varOnly') === '1';
  let steps;
  if (varOnly && varSteps.length) {
    steps = varSteps;
  } else {
    // Merge: variation (0.json) takes priority on overlapping positions, base fills the rest
    const byPos = new Map();
    varSteps.forEach(s => { if (s && typeof s.position === 'number') byPos.set(s.position, s); });
    baseSteps.forEach(s => { if (s && typeof s.position === 'number' && !byPos.has(s.position)) byPos.set(s.position, s); });
    steps = Array.from(byPos.values());
  }
  const status = (seqJson && seqJson.Sequencer && seqJson.Sequencer.STATUS) || (baseJson.Sequencer && baseJson.Sequencer.STATUS) || 0;
  return { name, instrumentKey, instrumentValues, fxValues, steps, status };
}

function renderMixer(mixer) {
  const container = document.getElementById('mixer');
  container.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'section-title';
  title.textContent = 'Mixer';
  container.appendChild(title);
  const grid = document.createElement('div');
  grid.className = 'mixer-grid';
  const names = ['drum1','drum2','drum3','drum4','sample1','sample2','synth1','synth2'];
  const values = (mixer && Array.isArray(mixer.values)) ? mixer.values : [];
  function findVal(key) {
    const item = values.find(v => v.key === key);
    return item ? item.value : null;
  }
  names.forEach((n, idx) => {
    const i = idx + 1;
    const vol = findVal(`TRACK_${i}`);
    const mute = findVal(`MUTE_${i}`);
    const card = document.createElement('div');
    card.className = 'mix';
    const nm = document.createElement('div');
    nm.className = 'name';
    nm.textContent = trackDisplayName(n);
    const val = document.createElement('div');
    val.className = 'val';
    val.textContent = `Vol ${vol ?? '-'}${mute ? ' (Muted)' : ''}`;
    card.appendChild(nm);
    card.appendChild(val);
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

function renderTempo(tempo) {
  const el = document.getElementById('tempo');
  const bpm = tempo && Array.isArray(tempo.values) && tempo.values.find(v => v.key === 'BPM');
  el.textContent = bpm ? `Tempo: ${bpm.value} BPM` : 'Tempo: -';
}

function renderTracks(tracks) {
  const container = document.getElementById('tracks');
  container.innerHTML = '';
  const params = new URLSearchParams(location.search);
  const showDebug = params.get('debug') === '1';
  tracks.forEach(t => {
    const card = document.createElement('div');
    card.className = 'track';
    const h = document.createElement('h2');
    h.textContent = `${trackDisplayName(t.name)}${t.instrumentKey ? ` — ${t.instrumentKey}` : ''}`;
    card.appendChild(h);
    renderKV(card, 'Instrument', t.instrumentValues);
    renderKV(card, 'Track FX', t.fxValues);
    const seqTitle = document.createElement('div');
    seqTitle.className = 'section-title';
    seqTitle.textContent = 'Sequencer (64 steps)';
    card.appendChild(seqTitle);
    renderSequencer(card, t.steps);
    if (showDebug) {
      const enabledPositions = (t.steps || [])
        .filter(s => s && s.enabled && Number.isFinite(s.position))
        .map(s => Math.floor(s.position))
        .filter(p => p >= 0 && p <= 63)
        .sort((a, b) => a - b);
      const dbg = document.createElement('div');
      dbg.className = 'debug-positions';
      dbg.textContent = `Enabled: ${enabledPositions.join(', ')}`;
      card.appendChild(dbg);
    }
    container.appendChild(card);
  });
}

async function listWorkspaces() {
  // Best-effort: parse simple directory listing output when served by python http.server
  // Expect anchors like: <a href="W02/">W02/</a>
  const html = await fetchText(`${WORKSPACES_BASE}/`);
  const div = document.createElement('div');
  div.innerHTML = html;
  const anchors = Array.from(div.querySelectorAll('a[href]'));
  const names = anchors
    .map(a => (a.getAttribute('href') || '').replace(/\/?$/, ''))
    .filter(h => h && !h.includes('.') && h !== 'default' && h !== 'current.cfg')
    .map(h => h.replace(/\/$/, ''));
  // De-duplicate
  return Array.from(new Set(names)).sort();
}

function updateWsTitle(ws) {
  const el = document.getElementById('ws-title');
  el.textContent = `Workspace ${ws}`;
}

class ZicApp extends HTMLElement {
  async connectedCallback() {
    try {
      // Build structure expected by existing render functions
      this.innerHTML = '';
      const header = document.createElement('header');
      const h1 = document.createElement('h1');
      const wsTitle = document.createElement('span');
      wsTitle.id = 'ws-title';
      h1.appendChild(wsTitle);
      header.appendChild(h1);
      const label = document.createElement('label');
      label.className = 'wsctl';
      label.textContent = 'WS:';
      const picker = document.createElement('select');
      picker.id = 'ws-picker';
      label.appendChild(picker);
      header.appendChild(label);
      const tempoDiv = document.createElement('div');
      tempoDiv.id = 'tempo';
      header.appendChild(tempoDiv);
      const transport = document.createElement('div');
      transport.id = 'transport';
      const playBtn = document.createElement('button');
      playBtn.className = 'btn';
      playBtn.textContent = 'Play';
      const stopBtn = document.createElement('button');
      stopBtn.className = 'btn';
      stopBtn.textContent = 'Stop';
      transport.appendChild(playBtn);
      transport.appendChild(stopBtn);
      header.appendChild(transport);
      this.appendChild(header);

      const mixerSection = document.createElement('section');
      mixerSection.id = 'mixer';
      const mixerEl = document.createElement('zic-mixer');
      mixerSection.appendChild(mixerEl);
      this.appendChild(mixerSection);

      const tracksMain = document.createElement('main');
      tracksMain.id = 'tracks';
      this.appendChild(tracksMain);

      const params = new URLSearchParams(location.search);
      const wsParam = params.get('ws');
      const current = wsParam || (await fetchText(`${WORKSPACES_BASE}/current.cfg`).then(t => t.trim()).catch(() => 'W02'));
      updateWsTitle(current);

      const workspaces = await listWorkspaces().catch(() => [current]);
      picker.innerHTML = '';
      workspaces.forEach(w => {
        const opt = document.createElement('option');
        opt.value = w;
        opt.textContent = w;
        if (w === current) opt.selected = true;
        picker.appendChild(opt);
      });
      picker.onchange = () => {
        const next = picker.value;
        const url = new URL(location.href);
        url.searchParams.set('ws', next);
        location.href = url.toString();
      };

      const names = ['drum1','drum2','drum3','drum4','sample1','sample2','synth1','synth2'];
      const master = await fetchJson(`${WORKSPACES_BASE}/${current}/master.json`).catch(() => ({}));
      renderTempo(master.Tempo);
      mixerEl.data = master.Mixer;
      const tracks = await Promise.all(names.map(n => loadTrack(current, n)));
      tracksMain.innerHTML = '';
      tracks.forEach(t => {
        const card = document.createElement('zic-track');
        card.data = t;
        tracksMain.appendChild(card);
      });

      // WebAudio transport
      let audioCtx = null;
      let timerId = null;
      let step = 0;
      const bpmVal = (master.Tempo && Array.isArray(master.Tempo.values) && master.Tempo.values.find(v => v.key === 'BPM')) ? master.Tempo.values.find(v => v.key === 'BPM').value : 120;
      const msPerStep = (60_000 / bpmVal) / 4; // 16th notes
      function highlightStep(idx) {
        // Mark current step across all sequencers
        document.querySelectorAll('.seq .step.current').forEach(el => el.classList.remove('current'));
        if (idx < 0) return;
        document.querySelectorAll(`.seq .step[data-step-index="${idx}"]`).forEach(el => el.classList.add('current'));
      }
      function playBeep(frequency = 440, durationMs = 60, gain = 0.1) {
        const ctx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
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
        return tracks.some(t => (t.steps || []).some(s => s && s.enabled && Math.floor(s.position) === pos));
      }
      playBtn.onclick = async () => {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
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
        if (timerId) { clearInterval(timerId); timerId = null; }
        highlightStep(-1);
        if (audioCtx && audioCtx.state !== 'closed') {
          // leave ctx alive for user gesture reuse
        }
      };
    } catch (err) {
      console.error(err);
      const pre = document.createElement('pre');
      pre.textContent = String(err && err.message || err);
      this.appendChild(pre);
    }
  }
}

class ZicSequencer extends HTMLElement {
  set steps(v) { this._steps = Array.isArray(v) ? v : []; this.render(); }
  connectedCallback() { this.render(); }
  render() {
    this.innerHTML = '';
    renderSequencer(this, this._steps || []);
  }
}

class ZicInstrument extends HTMLElement {
  set data(v) {
    this._instrumentKey = v && v.instrumentKey || 'Instrument';
    this._values = (v && Array.isArray(v.values)) ? v.values : [];
    this.render();
  }
  connectedCallback() { this.render(); }
  render() {
    this.innerHTML = '';
    renderKV(this, this._instrumentKey, this._values);
  }
}

class ZicTrackFx extends HTMLElement {
  set values(v) { this._values = Array.isArray(v) ? v : []; this.render(); }
  connectedCallback() { this.render(); }
  render() {
    this.innerHTML = '';
    renderKV(this, 'Track FX', this._values || []);
  }
}

class ZicTrack extends HTMLElement {
  set data(v) { this._data = v || {}; this.render(); }
  connectedCallback() { this.render(); }
  render() {
    const t = this._data;
    if (!t) return;
    this.className = 'track';
    this.innerHTML = '';
    const h = document.createElement('h2');
    h.textContent = `${trackDisplayName(t.name)}${t.instrumentKey ? ` — ${t.instrumentKey}` : ''}`;
    this.appendChild(h);

    const inst = document.createElement('zic-instrument');
    inst.data = { instrumentKey: t.instrumentKey, values: t.instrumentValues };
    this.appendChild(inst);

    const fx = document.createElement('zic-track-fx');
    fx.values = t.fxValues;
    this.appendChild(fx);

    const seqTitle = document.createElement('div');
    seqTitle.className = 'section-title';
    seqTitle.textContent = 'Sequencer (64 steps)';
    this.appendChild(seqTitle);
    const seq = document.createElement('zic-sequencer');
    seq.steps = t.steps;
    this.appendChild(seq);

    const params = new URLSearchParams(location.search);
    if (params.get('debug') === '1') {
      const enabledPositions = (t.steps || [])
        .filter(s => s && s.enabled && Number.isFinite(s.position))
        .map(s => Math.floor(s.position))
        .filter(p => p >= 0 && p <= 63)
        .sort((a, b) => a - b);
      const dbg = document.createElement('div');
      dbg.className = 'debug-positions';
      dbg.textContent = `Enabled: ${enabledPositions.join(', ')}`;
      this.appendChild(dbg);
    }
  }
}

class ZicMixer extends HTMLElement {
  set data(v) { this._data = v || {}; this.render(); }
  connectedCallback() { this.render(); }
  render() {
    this.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = 'Mixer';
    this.appendChild(title);
    const grid = document.createElement('div');
    grid.className = 'mixer-grid';
    const names = ['drum1','drum2','drum3','drum4','sample1','sample2','synth1','synth2'];
    const values = (this._data && Array.isArray(this._data.values)) ? this._data.values : [];
    function findVal(key) {
      const item = values.find(v => v.key === key);
      return item ? item.value : null;
    }
    names.forEach((n, idx) => {
      const i = idx + 1;
      const vol = findVal(`TRACK_${i}`);
      const mute = findVal(`MUTE_${i}`);
      const card = document.createElement('div');
      card.className = 'mix';
      const nm = document.createElement('div');
      nm.className = 'name';
      nm.textContent = trackDisplayName(n);
      const val = document.createElement('div');
      val.className = 'val';
      val.textContent = `Vol ${vol ?? '-'}${mute ? ' (Muted)' : ''}`;
      card.appendChild(nm);
      card.appendChild(val);
      grid.appendChild(card);
    });
    this.appendChild(grid);
  }
}

customElements.define('zic-app', ZicApp);
customElements.define('zic-sequencer', ZicSequencer);
customElements.define('zic-instrument', ZicInstrument);
customElements.define('zic-track-fx', ZicTrackFx);
customElements.define('zic-track', ZicTrack);
customElements.define('zic-mixer', ZicMixer);


