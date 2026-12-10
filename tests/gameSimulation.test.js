'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork, createMockCanvas } = require('./helpers/loadModules');

test('Game simulates all 5 sectors end-to-end including pause, restart audio, and victory', () => {
    const { ShelterNetwork, window } = loadShelterNetwork();
    const { Game, GAME_STATES } = ShelterNetwork;

    const canvas = createMockCanvas();
    const statesSeen = [];
    const game = new Game(canvas, {
        onStateChange: (next) => statesSeen.push(next)
    });

    assert.equal(game.isValid, true);
    assert.equal(game.state, GAME_STATES.MENU);

    // Start Level 1 with intro, then skip intro with Space key
    assert.equal(game.startLevel(1, false), true);
    assert.equal(game.state, GAME_STATES.LEVEL_INTRO);
    window.dispatchMockEvent('keydown', { code: 'Space', key: ' ', repeat: false, preventDefault() {} });
    assert.equal(game.state, GAME_STATES.PLAYING);

    // Pause and resume via KeyP
    window.dispatchMockEvent('keydown', { code: 'KeyP', key: 'p', repeat: false, preventDefault() {} });
    assert.equal(game.state, GAME_STATES.PAUSED);
    window.dispatchMockEvent('keydown', { code: 'KeyP', key: 'p', repeat: false, preventDefault() {} });
    assert.equal(game.state, GAME_STATES.PLAYING);

    // Trigger game over and verify restartLevel restores sector music & ambience
    game.triggerGameOver('TEST FAILURE');
    assert.equal(game.state, GAME_STATES.GAME_OVER);
    assert.equal(game.audioManager.currentMusicName, 'gameover');

    assert.equal(game.restartLevel(), true);
    assert.equal(game.state, GAME_STATES.PLAYING);
    assert.equal(game.audioManager.currentMusicName, 'exploration');
    assert.equal(game.audioManager.currentAmbienceName, 'light_rain');

    // Complete all 5 sectors sequentially and verify VICTORY on sector 5
    for (let lvl = 1; lvl <= 5; lvl++) {
        if (lvl > 1) {
            assert.equal(game.startLevel(lvl, true), true);
        }
        game.update(0.016);
        game.render();
        game.completeCurrentLevel();
        if (lvl < 5) {
            assert.equal(game.state, GAME_STATES.LEVEL_COMPLETE);
        } else {
            assert.equal(game.state, GAME_STATES.VICTORY);
        }
    }

    assert.equal(game.progressionManager.getCompletionPercentage(), 100);
    assert.ok(statesSeen.includes(GAME_STATES.VICTORY));
    game.destroy();
});
