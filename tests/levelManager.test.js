'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('LevelManager clones level data without mutating static config', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { LevelManager, LEVEL_CONFIGS } = ShelterNetwork;

    const lm = new LevelManager(LEVEL_CONFIGS);
    assert.equal(lm.getLevelCount(), 5);

    const runtime = lm.startLevel();
    assert.equal(runtime.status, 'active');
    runtime.shelters[0].connected = true;
    runtime.connections.push({ id: 'TEMP' });

    const fresh = lm.resetLevel();
    assert.equal(fresh.shelters[0].connected, false);
    assert.equal(fresh.connections.length, 0);
    assert.equal(LEVEL_CONFIGS[0].shelters[0].connected, undefined);
});

test('LevelManager handles invalid IDs and unlocks next level on completion', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { LevelManager, LEVEL_CONFIGS } = ShelterNetwork;

    const lm = new LevelManager(LEVEL_CONFIGS);
    assert.equal(lm.loadLevel(0), null);
    assert.equal(lm.loadLevel(99), null);

    lm.startLevel();
    const result = lm.completeLevel();
    assert.deepEqual({ ...result }, {
        completedLevelId: 1,
        hasNextLevel: true,
        nextLevelId: 2
    });
    assert.equal(lm.isLevelUnlocked(2), true);
});
