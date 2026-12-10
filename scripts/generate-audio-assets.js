'use strict';

/**
 * G0668 - SHELTER NETWORK
 * Procedural 16-bit PCM WAV asset generator for SFX, UI, Environment, and Music tracks.
 */

const fs = require('node:fs');
const path = require('node:path');

const SAMPLE_RATE = 22050;
const ROOT_DIR = path.resolve(__dirname, '..');

function writeWavFile(relPath, samples) {
    const absPath = path.join(ROOT_DIR, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });

    const numSamples = samples.length;
    const dataSize = numSamples * 2;
    const buffer = Buffer.alloc(44 + dataSize);

    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16); // PCM chunk size
    buffer.writeUInt16LE(1, 20);  // AudioFormat = 1 (PCM)
    buffer.writeUInt16LE(1, 22);  // NumChannels = 1 (Mono)
    buffer.writeUInt32LE(SAMPLE_RATE, 24);
    buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // ByteRate
    buffer.writeUInt16LE(2, 32);  // BlockAlign
    buffer.writeUInt16LE(16, 34); // BitsPerSample
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);

    for (let i = 0; i < numSamples; i++) {
        const clamped = Math.max(-1, Math.min(1, samples[i]));
        buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
    }

    fs.writeFileSync(absPath, buffer);
    return absPath;
}

function oscSample(type, phase) {
    const p = phase % (Math.PI * 2);
    if (type === 'triangle') {
        return 2 * Math.abs(2 * (p / (Math.PI * 2) - Math.floor(p / (Math.PI * 2) + 0.5))) - 1;
    }
    if (type === 'square') {
        return p < Math.PI ? 1 : -1;
    }
    if (type === 'sawtooth') {
        return 2 * (p / (Math.PI * 2)) - 1;
    }
    return Math.sin(p);
}

function synthSweep({ duration, freqStart, freqEnd, type = 'sine', volume = 0.35 }) {
    const len = Math.floor(SAMPLE_RATE * duration);
    const out = new Float32Array(len);
    let phase = 0;

    for (let i = 0; i < len; i++) {
        const t = i / len;
        const freq = freqStart + (freqEnd - freqStart) * t;
        phase += (2 * Math.PI * freq) / SAMPLE_RATE;

        const attack = Math.min(1, i / (SAMPLE_RATE * 0.01));
        const release = Math.min(1, (len - i) / (SAMPLE_RATE * 0.03));
        const env = attack * release * (1 - 0.35 * t);
        out[i] = oscSample(type, phase) * env * volume;
    }
    return out;
}

function synthArpeggio({ notes, noteDur, type = 'triangle', volume = 0.3 }) {
    const stepLen = Math.floor(SAMPLE_RATE * noteDur);
    const out = new Float32Array(stepLen * notes.length);

    notes.forEach((freq, idx) => {
        let phase = 0;
        const offset = idx * stepLen;
        for (let i = 0; i < stepLen; i++) {
            phase += (2 * Math.PI * freq) / SAMPLE_RATE;
            const attack = Math.min(1, i / (SAMPLE_RATE * 0.008));
            const decay = Math.exp(-3.2 * (i / stepLen));
            out[offset + i] = oscSample(type, phase) * attack * decay * volume;
        }
    });
    return out;
}

function synthNoiseBurst({ duration, cutoff = 0.25, rumbleFreq = 75, volume = 0.35 }) {
    const len = Math.floor(SAMPLE_RATE * duration);
    const out = new Float32Array(len);
    let seed = 1337;
    let lp = 0;
    let phase = 0;

    for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;
        lp += cutoff * (white - lp);
        phase += (2 * Math.PI * rumbleFreq) / SAMPLE_RATE;
        const t = i / len;
        const env = Math.min(1, i / (SAMPLE_RATE * 0.02)) * Math.pow(1 - t, 1.3);
        out[i] = (lp * 0.65 + Math.sin(phase) * 0.35) * env * volume;
    }
    return out;
}

function synthAmbience({ duration = 3.0, rainIntensity = 0.4, rumbleFreq = 55, cutoff = 0.18 }) {
    const len = Math.floor(SAMPLE_RATE * duration);
    const out = new Float32Array(len);
    let seed = Math.round(rainIntensity * 10000) + 42;
    let lp = 0;
    let phase = 0;

    for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;
        lp += cutoff * (white - lp);
        phase += (2 * Math.PI * rumbleFreq) / SAMPLE_RATE;
        const lfo = 0.75 + 0.25 * Math.sin((2 * Math.PI * i) / len);

        const fadeSamples = Math.floor(SAMPLE_RATE * 0.08);
        const fadeIn = Math.min(1, i / fadeSamples);
        const fadeOut = Math.min(1, (len - 1 - i) / fadeSamples);
        out[i] = (lp * rainIntensity + Math.sin(phase) * 0.12) * lfo * Math.min(fadeIn, fadeOut) * 0.35;
    }
    return out;
}

function synthMusicLoop({ chords, duration = 4.0, tempoHz = 2.0, type = 'triangle', volume = 0.24 }) {
    const len = Math.floor(SAMPLE_RATE * duration);
    const out = new Float32Array(len);
    const chordLen = Math.floor(len / chords.length);

    chords.forEach((chord, cIdx) => {
        const start = cIdx * chordLen;
        const end = cIdx === chords.length - 1 ? len : start + chordLen;
        const phases = chord.map(() => 0);

        for (let i = start; i < end; i++) {
            const localT = (i - start) / (end - start);
            const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * tempoHz * (i / SAMPLE_RATE));
            let mix = 0;
            for (let n = 0; n < chord.length; n++) {
                phases[n] += (2 * Math.PI * chord[n]) / SAMPLE_RATE;
                mix += oscSample(n === 0 ? 'sine' : type, phases[n]);
            }
            const env = Math.min(1, localT * 12) * Math.min(1, (1 - localT) * 12);
            out[i] = (mix / chord.length) * pulse * env * volume;
        }
    });
    return out;
}

const ASSET_GROUPS = {
    ui: {
        'assets/audio/ui/ui_click.wav': () => synthSweep({ duration: 0.06, freqStart: 600, freqEnd: 720, type: 'sine', volume: 0.3 }),
        'assets/audio/sfx/shelter_select.wav': () => synthSweep({ duration: 0.1, freqStart: 520, freqEnd: 680, type: 'sine', volume: 0.35 }),
        'assets/audio/sfx/shelter_deselect.wav': () => synthSweep({ duration: 0.09, freqStart: 420, freqEnd: 290, type: 'sine', volume: 0.3 }),
        'assets/audio/sfx/path_start.wav': () => synthSweep({ duration: 0.09, freqStart: 440, freqEnd: 560, type: 'triangle', volume: 0.32 })
    },
    connection: {
        'assets/audio/sfx/connect_success.wav': () => synthArpeggio({ notes: [523.25, 659.25, 783.99], noteDur: 0.08, type: 'triangle', volume: 0.35 }),
        'assets/audio/sfx/connect_fail.wav': () => synthSweep({ duration: 0.22, freqStart: 220, freqEnd: 130, type: 'sawtooth', volume: 0.28 }),
        'assets/audio/sfx/rescue_complete.wav': () => synthArpeggio({ notes: [587.33, 739.99, 880, 1174.66], noteDur: 0.075, type: 'triangle', volume: 0.35 })
    },
    alerts: {
        'assets/audio/sfx/timer_warning.wav': () => synthSweep({ duration: 0.14, freqStart: 740, freqEnd: 740, type: 'square', volume: 0.2 }),
        'assets/audio/sfx/hazard_warning.wav': () => synthSweep({ duration: 0.2, freqStart: 330, freqEnd: 250, type: 'sawtooth', volume: 0.25 }),
        'assets/audio/sfx/critical_alert.wav': () => synthArpeggio({ notes: [880, 660, 880], noteDur: 0.08, type: 'sawtooth', volume: 0.25 }),
        'assets/audio/sfx/thunder.wav': () => synthNoiseBurst({ duration: 0.55, cutoff: 0.12, rumbleFreq: 55, volume: 0.45 }),
        'assets/audio/sfx/debris_warning.wav': () => synthSweep({ duration: 0.16, freqStart: 620, freqEnd: 460, type: 'triangle', volume: 0.3 })
    },
    progression: {
        'assets/audio/sfx/challenge_complete.wav': () => synthArpeggio({ notes: [587.33, 739.99, 880], noteDur: 0.09, type: 'triangle', volume: 0.34 }),
        'assets/audio/sfx/achievement_unlock.wav': () => synthArpeggio({ notes: [659.25, 783.99, 987.77, 1318.51], noteDur: 0.09, type: 'sine', volume: 0.36 }),
        'assets/audio/sfx/level_complete.wav': () => synthArpeggio({ notes: [523.25, 659.25, 783.99, 1046.5], noteDur: 0.11, type: 'triangle', volume: 0.36 }),
        'assets/audio/sfx/game_over.wav': () => synthArpeggio({ notes: [392.0, 349.23, 311.13, 261.63], noteDur: 0.13, type: 'sawtooth', volume: 0.24 })
    },
    environment: {
        'assets/audio/environment/light_rain.wav': () => synthAmbience({ duration: 2.5, rainIntensity: 0.28, rumbleFreq: 48, cutoff: 0.22 }),
        'assets/audio/environment/moderate_rain.wav': () => synthAmbience({ duration: 2.5, rainIntensity: 0.42, rumbleFreq: 55, cutoff: 0.26 }),
        'assets/audio/environment/water_current.wav': () => synthAmbience({ duration: 2.5, rainIntensity: 0.48, rumbleFreq: 72, cutoff: 0.16 }),
        'assets/audio/environment/heavy_storm.wav': () => synthAmbience({ duration: 2.5, rainIntensity: 0.62, rumbleFreq: 60, cutoff: 0.20 }),
        'assets/audio/environment/cataclysm_storm.wav': () => synthAmbience({ duration: 2.5, rainIntensity: 0.78, rumbleFreq: 46, cutoff: 0.24 })
    },
    music: {
        'assets/audio/music/menu_theme.wav': () => synthMusicLoop({ chords: [[220, 261.63, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]], tempoHz: 1.0 }),
        'assets/audio/music/level1_calm.wav': () => synthMusicLoop({ chords: [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]], tempoHz: 1.2 }),
        'assets/audio/music/level2_tense.wav': () => synthMusicLoop({ chords: [[220, 261.63, 311.13], [207.65, 246.94, 311.13], [196, 233.08, 293.66], [174.61, 220, 277.18]], tempoHz: 1.8 }),
        'assets/audio/music/level3_rescue.wav': () => synthMusicLoop({ chords: [[246.94, 293.66, 369.99], [220, 261.63, 329.63], [196, 246.94, 293.66], [220, 277.18, 329.63]], tempoHz: 2.0 }),
        'assets/audio/music/level4_storm.wav': () => synthMusicLoop({ chords: [[196, 233.08, 293.66], [185, 220, 277.18], [164.81, 196, 246.94], [174.61, 207.65, 261.63]], tempoHz: 2.4 }),
        'assets/audio/music/level5_ultimate.wav': () => synthMusicLoop({ chords: [[174.61, 207.65, 261.63], [196, 233.08, 293.66], [220, 261.63, 329.63], [164.81, 207.65, 246.94]], tempoHz: 2.8 }),
        'assets/audio/music/victory_theme.wav': () => synthMusicLoop({ chords: [[261.63, 329.63, 392], [293.66, 369.99, 440], [329.63, 392, 493.88], [392, 493.88, 587.33]], tempoHz: 1.6 }),
        'assets/audio/music/gameover_theme.wav': () => synthMusicLoop({ chords: [[196, 233.08, 293.66], [174.61, 207.65, 261.63], [164.81, 196, 246.94], [146.83, 174.61, 220]], tempoHz: 0.8 })
    }
};

function generateGroup(groupName) {
    const groups = groupName === 'all' ? Object.keys(ASSET_GROUPS) : [groupName];
    const generated = [];

    for (const name of groups) {
        const entries = ASSET_GROUPS[name];
        if (!entries) {
            throw new Error(`Unknown audio group: ${name}`);
        }
        for (const [relPath, builder] of Object.entries(entries)) {
            const samples = builder();
            writeWavFile(relPath, samples);
            generated.push(relPath);
        }
    }
    return generated;
}

if (require.main === module) {
    const arg = process.argv.find((a) => a.startsWith('--group='));
    const group = arg ? arg.split('=')[1] : 'all';
    const files = generateGroup(group);
    console.log(`Generated ${files.length} WAV assets for group "${group}".`);
}

module.exports = { ASSET_GROUPS, generateGroup };
