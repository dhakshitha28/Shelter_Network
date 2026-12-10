'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('GAME_CONFIG and GAME_STATES expose valid immutable constants', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { GAME_CONFIG, GAME_STATES, COLORS } = ShelterNetwork;

    assert.equal(GAME_CONFIG.GAME_ID, 'G0668');
    assert.equal(GAME_CONFIG.LOGICAL_WIDTH, 1280);
    assert.equal(GAME_CONFIG.LOGICAL_HEIGHT, 720);
    assert.equal(Object.isFrozen(GAME_CONFIG), true);
    assert.equal(Object.isFrozen(GAME_STATES), true);
    assert.equal(Object.isFrozen(COLORS), true);
    assert.deepEqual(
        Array.from(Object.keys(GAME_STATES)),
        ['MENU', 'LEVEL_INTRO', 'PLAYING', 'PAUSED', 'LEVEL_COMPLETE', 'GAME_OVER', 'VICTORY']
    );
});

test('LEVEL_CONFIGS defines five valid levels within logical bounds', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { GAME_CONFIG, LEVEL_CONFIGS } = ShelterNetwork;

    assert.equal(LEVEL_CONFIGS.length, 5);
    LEVEL_CONFIGS.forEach((lvl, idx) => {
        assert.equal(lvl.id, idx + 1);
        assert.ok(lvl.shelters.length >= 2);
        assert.ok(lvl.objectives.requiredConnections >= 1);
        assert.ok(lvl.objectives.timeLimitSeconds > 0);
        assert.ok(lvl.shelters.some((s) => s.role === 'source'));
        assert.ok(lvl.shelters.some((s) => s.role === 'target'));

        const ids = new Set();
        lvl.shelters.forEach((s) => {
            assert.ok(!ids.has(s.id), `Duplicate shelter id ${s.id}`);
            ids.add(s.id);
            assert.ok(s.x > 0 && s.x < GAME_CONFIG.LOGICAL_WIDTH);
            assert.ok(s.y > 0 && s.y < GAME_CONFIG.LOGICAL_HEIGHT);
        });
    });
});
