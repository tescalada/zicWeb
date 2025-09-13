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
  const instrumentValues = instrumentObj ? valuesArrayToKV(instrumentObj.values) : [];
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


