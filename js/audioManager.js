/**
 * G0668 - SHELTER NETWORK
 * Phase 16: Audio & Sound Effects System
 */

(function (global) {
    'use strict';

    const AUDIO_STORAGE_KEY = 'g0668_shelter_network_audio_v1';

    const AUDIO_ASSET_PATHS = Object.freeze({
        music: {
            menu: 'assets/audio/music/menu_theme.mp3',
            exploration: 'assets/audio/music/level1_calm.mp3',
            tense: 'assets/audio/music/level2_tense.mp3',
            rescue: 'assets/audio/music/level3_rescue.mp3',
            storm: 'assets/audio/music/level4_storm.mp3',
            ultimate: 'assets/audio/music/level5_ultimate.mp3',
            victory: 'assets/audio/music/victory_theme.mp3',
            gameover: 'assets/audio/music/gameover_theme.mp3'
        },
        environment: {
            light_rain: 'assets/audio/environment/light_rain.wav',
            moderate_rain: 'assets/audio/environment/moderate_rain.wav',
            water_current: 'assets/audio/environment/water_current.wav',
            heavy_storm: 'assets/audio/environment/heavy_storm.wav',
            cataclysm: 'assets/audio/environment/cataclysm_storm.wav'
        },
        sfx: {
            shelter_select: 'assets/audio/sfx/shelter_select.wav',
            shelter_deselect: 'assets/audio/sfx/shelter_deselect.wav',
            path_start: 'assets/audio/sfx/path_start.wav',
            connect_success: 'assets/audio/sfx/connect_success.wav',
            connect_fail: 'assets/audio/sfx/connect_fail.wav',
            rescue_complete: 'assets/audio/sfx/rescue_complete.wav',
            timer_warning: 'assets/audio/sfx/timer_warning.wav',
            hazard_warning: 'assets/audio/sfx/hazard_warning.wav',
            critical_alert: 'assets/audio/sfx/critical_alert.wav',
            thunder: 'assets/audio/sfx/thunder.wav',
            debris_warning: 'assets/audio/sfx/debris_warning.wav',
            challenge_complete: 'assets/audio/sfx/challenge_complete.wav',
            achievement_unlock: 'assets/audio/sfx/achievement_unlock.wav',
            level_complete: 'assets/audio/sfx/level_complete.wav',
            game_over: 'assets/audio/sfx/game_over.wav',
            ui_click: 'assets/audio/ui/ui_click.wav'
        }
    });

    const SYNTH_PRESETS = Object.freeze({
        shelter_select: { freq: 520, type: 'sine', duration: 0.09, slide: 660 },
        shelter_deselect: { freq: 420, type: 'sine', duration: 0.08, slide: 300 },
        path_start: { freq: 440, type: 'triangle', duration: 0.08, slide: 540 },
        connect_success: { freq: 523.25, type: 'triangle', duration: 0.22, slide: 783.99 },
        connect_fail: { freq: 210, type: 'sawtooth', duration: 0.2, slide: 135 },
        rescue_complete: { freq: 659.25, type: 'triangle', duration: 0.28, slide: 987.77 },
        timer_warning: { freq: 740, type: 'square', duration: 0.12, slide: 740, cooldownMs: 1200 },
        hazard_warning: { freq: 330, type: 'sawtooth', duration: 0.18, slide: 260, cooldownMs: 1400 },
        critical_alert: { freq: 880, type: 'sawtooth', duration: 0.22, slide: 660, cooldownMs: 1000, priority: true },
        thunder: { freq: 95, type: 'sawtooth', duration: 0.45, slide: 45, cooldownMs: 2500 },
        debris_warning: { freq: 620, type: 'triangle', duration: 0.15, slide: 480, cooldownMs: 1200 },
        challenge_complete: { freq: 587.33, type: 'triangle', duration: 0.26, slide: 880 },
        achievement_unlock: { freq: 698.46, type: 'sine', duration: 0.34, slide: 1046.5 },
        level_complete: { freq: 523.25, type: 'triangle', duration: 0.4, slide: 1046.5 },
        game_over: { freq: 261.63, type: 'sawtooth', duration: 0.45, slide: 130.81 },
        ui_click: { freq: 600, type: 'sine', duration: 0.05, slide: 680 }
    });

    class AudioManager {
        constructor(options = {}) {
            this.storageKey = options.storageKey || AUDIO_STORAGE_KEY;
            this.storage = options.storage !== undefined ? options.storage : this._getSafeStorage();

            this.settings = {
                masterVolume: 80,
                musicVolume: 55,
                sfxVolume: 85,
                muted: false,
                enabled: true
            };

            this.audioCtx = null;
            this.isUnlocked = false;
            this.isInitialized = false;

            this.assets = { music: {}, environment: {}, sfx: {} };
            this.currentMusicName = null;
            this.isMusicPlaying = false;
            this.isMusicPaused = false;
            this.currentAmbienceName = null;
            this.lastPlayedAt = new Map();
            this.lastError = null;
            this._activeOscillators = new Set();
        }

        _getSafeStorage() {
            try {
                if (typeof global.localStorage !== 'undefined') {
                    return global.localStorage;
                }
            } catch (_err) {
                return null;
            }
            return null;
        }

        initializeAudio() {
            if (this.isInitialized) return;
            this._loadSettings();
            this.loadAudioAssets();
            this.isInitialized = true;
        }

        unlockAudio() {
            if (this.isUnlocked) return;
            try {
                const AudioCtx = global.AudioContext || global.webkitAudioContext;
                if (AudioCtx && !this.audioCtx) {
                    this.audioCtx = new AudioCtx();
                }
                if (this.audioCtx && this.audioCtx.state === 'suspended') {
                    this.audioCtx.resume().catch(() => {});
                }
                this.isUnlocked = true;
            } catch (err) {
                this.handleAudioError(err);
            }
        }

        loadAudioAssets() {
            this.assets.music = { ...AUDIO_ASSET_PATHS.music };
            this.assets.environment = { ...AUDIO_ASSET_PATHS.environment };
            this.assets.sfx = { ...AUDIO_ASSET_PATHS.sfx };
            return this.assets;
        }

        _loadSettings() {
            if (!this.storage) return;
            try {
                const raw = this.storage.getItem(this.storageKey);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') return;

                if (Number.isFinite(Number(parsed.masterVolume))) {
                    this.settings.masterVolume = this._clampVolume(parsed.masterVolume);
                }
                if (Number.isFinite(Number(parsed.musicVolume))) {
                    this.settings.musicVolume = this._clampVolume(parsed.musicVolume);
                }
                if (Number.isFinite(Number(parsed.sfxVolume))) {
                    this.settings.sfxVolume = this._clampVolume(parsed.sfxVolume);
                }
                if (typeof parsed.muted === 'boolean') {
                    this.settings.muted = parsed.muted;
                }
                if (typeof parsed.enabled === 'boolean') {
                    this.settings.enabled = parsed.enabled;
                }
            } catch (err) {
                this.handleAudioError(err);
            }
        }

        _saveSettings() {
            if (!this.storage) return;
            try {
                this.storage.setItem(this.storageKey, JSON.stringify(this.settings));
            } catch (err) {
                this.handleAudioError(err);
            }
        }

        _clampVolume(val) {
            return Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
        }

        _getEffectiveGain(channel) {
            if (!this.settings.enabled || this.settings.muted) return 0;
            const master = this.settings.masterVolume / 100;
            const ch = channel === 'music'
                ? this.settings.musicVolume / 100
                : this.settings.sfxVolume / 100;
            return Math.max(0, Math.min(1, master * ch));
        }

        playMusic(trackName) {
            if (!trackName || !this.assets.music[trackName]) return false;
            if (this.currentMusicName === trackName && this.isMusicPlaying && !this.isMusicPaused) {
                return true;
            }

            this.currentMusicName = trackName;
            this.isMusicPlaying = true;
            this.isMusicPaused = false;
            return true;
        }

        stopMusic() {
            this.currentMusicName = null;
            this.isMusicPlaying = false;
            this.isMusicPaused = false;
        }

        pauseMusic() {
            if (!this.isMusicPlaying) return;
            this.isMusicPaused = true;
        }

        resumeMusic() {
            if (!this.isMusicPlaying) return;
            this.isMusicPaused = false;
        }

        playAmbience(ambienceName) {
            if (!ambienceName || !this.assets.environment[ambienceName]) {
                this.currentAmbienceName = null;
                return false;
            }
            this.currentAmbienceName = ambienceName;
            return true;
        }

        stopAmbience() {
            this.currentAmbienceName = null;
        }

        playSound(soundName) {
            if (!this.settings.enabled || this.settings.muted) return false;
            if (!soundName) return false;

            const preset = SYNTH_PRESETS[soundName];
            const now = Date.now();
            const cooldown = (preset && preset.cooldownMs) || 90;
            const prev = this.lastPlayedAt.get(soundName) || 0;

            if (now - prev < cooldown) {
                return false;
            }
            this.lastPlayedAt.set(soundName, now);

            const gainVal = this._getEffectiveGain('sfx') * 0.16;
            if (gainVal <= 0 || !this.audioCtx || !this.isUnlocked) {
                return true;
            }

            try {
                const ctx = this.audioCtx;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t0 = ctx.currentTime;
                const dur = (preset && preset.duration) || 0.12;

                osc.type = (preset && preset.type) || 'sine';
                osc.frequency.setValueAtTime((preset && preset.freq) || 440, t0);
                if (preset && preset.slide) {
                    osc.frequency.exponentialRampToValueAtTime(Math.max(30, preset.slide), t0 + dur);
                }

                gain.gain.setValueAtTime(gainVal, t0);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

                osc.connect(gain);
                gain.connect(ctx.destination);

                this._activeOscillators.add(osc);
                osc.onended = () => {
                    this._activeOscillators.delete(osc);
                };

                osc.start(t0);
                osc.stop(t0 + dur);
                return true;
            } catch (err) {
                this.handleAudioError(err);
                return false;
            }
        }

        stopSound(_soundName) {
            // One-shot SFX decay rapidly; stop active oscillators cleanly if requested
            this._activeOscillators.forEach((osc) => {
                try {
                    osc.stop();
                } catch (_err) {
                    // Ignore already stopped oscillators
                }
            });
            this._activeOscillators.clear();
        }

        setMasterVolume(value) {
            this.settings.masterVolume = this._clampVolume(value);
            this._saveSettings();
        }

        setMusicVolume(value) {
            this.settings.musicVolume = this._clampVolume(value);
            this._saveSettings();
        }

        setSFXVolume(value) {
            this.settings.sfxVolume = this._clampVolume(value);
            this._saveSettings();
        }

        muteAudio() {
            this.settings.muted = true;
            this.stopSound();
            this._saveSettings();
        }

        unmuteAudio() {
            this.settings.muted = false;
            this._saveSettings();
        }

        toggleMute() {
            if (this.settings.muted) {
                this.unmuteAudio();
            } else {
                this.muteAudio();
            }
            return this.settings.muted;
        }

        stopAllAudio() {
            this.stopMusic();
            this.stopAmbience();
            this.stopSound();
        }

        handleAudioError(error) {
            this.lastError = error ? String(error.message || error) : 'Unknown audio error';
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.AUDIO_ASSET_PATHS = AUDIO_ASSET_PATHS;
    global.ShelterNetwork.AudioManager = AudioManager;
})(typeof window !== 'undefined' ? window : globalThis);
