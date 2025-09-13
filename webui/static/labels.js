// Engine label maps extracted from zicBox C++ engines

const DRUM_ENGINE_NAMES = [
  "Metalic",
  "Perc",
  "Bass",
  "Clap",
  "Kick",
  "ER-1",
  "Volc",
  "FM",
  "String",
];

const DRUM_PARAM_LABELS = {
  Metalic: [
    "Base Freq",
    "Resonator",
    "Timbre",
    "Drive",
    "Tone Decay",
    "Reverb",
    "Fm. Freq.",
    "Fm. Amp.",
    "Env. Mod.",
    "Env. Shape",
  ],
  Perc: [
    "Pitch",
    "Bend freq.",
    "Harmonics",
    "Noise Tune",
    "Noise Shape",
    "Noise Dec",
    "Mix",
    "Punch",
    "Drive",
    "Reverb",
  ],
  Bass: [
    "Pitch",
    "Bend",
    "Cutoff",
    "Resonance",
    "Clipping",
    "Drive",
    "Compression",
    "Reverb",
    "Waveform",
    "Shape",
  ],
  Clap: [
    "Burst Decay",
    "Bursts",
    "Spacing",
    "Noise Color",
    "Cutoff",
    "Resonance",
    "Punch",
    "Transient",
    "Boost",
    "Reverb",
  ],
  Kick: [
    "Pitch",
    "Waveform",
    "Freq. Env.",
    "Env. Shape",
    "LPF | HPF",
    "Resonance",
    "Transient",
    "Boost",
    "FX type",
    "FX edit",
  ],
  "ER-1": [
    "Pitch",
    "Waveform",
    "Mod Depth",
    "Mod Speed",
    "Mod Type",
    "Transient",
    "FX type",
    "FX edit",
    "FX2 type",
    "FX2 edit",
  ],
  Volc: [
    "Mix A/B",
    "FX Blend",
    "A Pitch",
    "A Decay",
    "A Wave",
    "A Mod",
    "B Pitch",
    "B Decay",
    "B Wave",
    "B Mod",
  ],
  FM: [
    "Body",
    "Tone",
    "Snap",
    "Color",
    "PitchEnv",
    "Noise",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
  String: [
    "Pitch",
    "Decay",
    "Tone",
    "Pluck Noise",
    "Excitation Type",
    "Damping",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
};

const SYNTH_ENGINE_NAMES = [
  "FM",
  "Wavtabl",
  "Wavtabl2",
  "Aditiv",
  "Aditiv2",
  "SuperSaw",
  "Space",
  "Bass",
  "String",
];

const SYNTH_PARAM_LABELS = {
  FM: [
    "Body",
    "Tone",
    "Snap",
    "Color",
    "PitchEnv",
    "LFO Rate",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
  Wavtabl: [
    "Pitch",
    "LFO Rate",
    "LFO",
    "Freq. Mod.",
    "Wave",
    "Wave Edit",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
  Wavtabl2: [
    "Pitch",
    "LFO Rate",
    "LFO",
    "Wave. Mod.",
    "Wave",
    "Wave Edit",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
  Aditiv: [
    "Body",
    "Harmonics",
    "Spread",
    "Inharm",
    "Decay",
    "Odd/Even",
    "LFO Rate",
    "LFO Depth",
    "FX type",
    "FX edit",
  ],
  Aditiv2: [
    "Body",
    "Harm2",
    "Harm3",
    "Harm4",
    "Brightness",
    "Noise",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
  SuperSaw: [
    "Body",
    "Voices",
    "Detune",
    "Noise",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
    "FX2 type",
    "FX2 edit",
  ],
  Space: [
    "Pitch",
    "Saturation",
    "Detune",
    "Osc1 Level",
    "Osc2 Level",
    "Osc3 Level",
    "LFO Rate",
    "LFO Depth",
    "FX Type",
    "FX Amount",
  ],
  Bass: [
    "Pitch",
    "Bend",
    "Cutoff",
    "Resonance",
    "Clipping",
    "Drive",
    "Compression",
    "Reverb",
    "Waveform",
    "Shape",
  ],
  String: [
    "Pitch",
    "Decay",
    "Tone",
    "Pluck Noise",
    "Excitation Type",
    "Damping",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
  ],
};

const SAMPLE_ENGINE_NAMES = ["Mono", "Grain", "AM", "Stretch"];

const SAMPLE_PARAM_LABELS = {
  Mono: [
    "Pitch",
    "Start",
    "Length",
    "Loop",
    "Slope",
    "Gain",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
    "Browser",
  ],
  Grain: [
    "Pitch",
    "Grain Sz",
    "Spray",
    "Spread",
    "Density",
    "PitchSpr",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
    "Browser",
  ],
  AM: [
    "Pitch",
    "Rate",
    "Depth",
    "Ring",
    "Drive",
    "Tone",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
    "Browser",
  ],
  Stretch: [
    "Pitch",
    "Window",
    "Stretch",
    "Overlap",
    "Formant",
    "Tone",
    "LPF | HPF",
    "Resonance",
    "FX type",
    "FX edit",
    "Browser",
  ],
};

function mapInstrumentParamLabels(instrumentKey, kvPairs) {
  if (!kvPairs || kvPairs.length === 0) return kvPairs;
  const engineVal = kvPairs.find((p) => p.key === "ENGINE");
  const engineIndex =
    engineVal && Number.isFinite(engineVal.value)
      ? Math.floor(engineVal.value)
      : 0;

  if (/^drum\d+$/i.test(instrumentKey)) {
    const engineName = DRUM_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? DRUM_PARAM_LABELS[engineName] : null;
    return kvPairs.map((p) => {
      if (p.key === "ENGINE" && engineName)
        return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }

  if (/^synth\d+$/i.test(instrumentKey)) {
    const engineName = SYNTH_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? SYNTH_PARAM_LABELS[engineName] : null;
    return kvPairs.map((p) => {
      if (p.key === "ENGINE" && engineName)
        return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }

  if (/^sample\d+$/i.test(instrumentKey)) {
    const engineName = SAMPLE_ENGINE_NAMES[engineIndex] || null;
    const labels = engineName ? SAMPLE_PARAM_LABELS[engineName] : null;
    return kvPairs.map((p) => {
      if (p.key === "ENGINE" && engineName)
        return { key: p.key, value: engineName };
      const m = /^VAL_(\d+)$/.exec(p.key);
      if (!labels || !m) return p;
      const idx = parseInt(m[1], 10) - 1;
      const label = labels[idx] || p.key;
      return { key: label, value: p.value };
    });
  }

  return kvPairs;
}

// Expose as global for non-module environments
window.ZicLabels = {
  DRUM_ENGINE_NAMES,
  DRUM_PARAM_LABELS,
  SYNTH_ENGINE_NAMES,
  SYNTH_PARAM_LABELS,
  SAMPLE_ENGINE_NAMES,
  SAMPLE_PARAM_LABELS,
  mapInstrumentParamLabels,
};
