'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { ROOT_DIR, loadShelterNetwork, createMemoryStorage } = require('./helpers/loadModules');

test('AudioManager manages volume clamping, mute state, and sound cooldowns', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { AudioManager } = ShelterNetwork;

    const storage = createMemoryStorage();
    const am = new AudioManager({ storage });
    am.initializeAudio();

    am.setMasterVolume(140);
    assert.equal(am.settings.masterVolume, 100);
    am.setMusicVolume(-20);
    assert.equal(am.settings.musicVolume, 0);

    assert.equal(am.playMusic('exploration'), true);
    assert.equal(am.isMusicPlaying, true);
    am.pauseMusic();
    assert.equal(am.isMusicPaused, true);
    am.resumeMusic();
    assert.equal(am.isMusicPaused, false);

    assert.equal(am.playSound('ui_click'), true);
    assert.equal(am.playSound('ui_click'), false); // Within 90ms cooldown

    assert.equal(am.toggleMute(), true);
    assert.equal(am.playSound('connect_success'), false);
    assert.equal(am.toggleMute(), false);
});

test('All AUDIO_ASSET_PATHS entries exist on disk as valid RIFF WAVE files', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { AUDIO_ASSET_PATHS } = ShelterNetwork;

    const categories = ['music', 'environment', 'sfx'];
    for (const cat of categories) {
        for (const [key, relPath] of Object.entries(AUDIO_ASSET_PATHS[cat])) {
            const absPath = path.join(ROOT_DIR, relPath);
            assert.equal(fs.existsSync(absPath), true, `Missing audio file for ${cat}.${key}: ${relPath}`);
            const buf = fs.readFileSync(absPath);
            assert.ok(buf.length > 44, `Audio file too small: ${relPath}`);
            assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
            assert.equal(buf.subarray(8, 12).toString('ascii'), 'WAVE');
        }
    }
});
