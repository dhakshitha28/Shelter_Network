'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork, createMemoryStorage } = require('./helpers/loadModules');

test('LevelProgressionManager records completion, stars, and unlocks next sector', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { LevelProgressionManager } = ShelterNetwork;
    const storage = createMemoryStorage();

    const pm = new LevelProgressionManager(5, { storage });
    assert.equal(pm.canStartLevel(1), true);
    assert.equal(pm.canStartLevel(2), false);

    const reward = pm.recordLevelCompletion(1, {
        remainingTime: 80,
        totalDuration: 120,
        elapsedTime: 40,
        connectionCount: 1,
        requiredConnections: 1,
        finalScore: 1750,
        stars: 3,
        newlyUnlockedAchievements: ['FIRST_CONNECTION']
    });

    assert.equal(reward.stars, 3);
    assert.equal(pm.canStartLevel(2), true);
    assert.equal(pm.getBestScore(1), 1750);
    assert.equal(pm.getCompletionPercentage(), 20);

    const reloaded = new LevelProgressionManager(5, { storage });
    assert.equal(reloaded.getBestScore(1), 1750);
    assert.equal(reloaded.canStartLevel(2), true);
});

test('LevelProgressionManager sanitizes corrupted storage payloads safely', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { LevelProgressionManager } = ShelterNetwork;
    const storage = createMemoryStorage();
    storage.setItem('g0668_shelter_network_progress_v1', '{invalid-json');

    const pm = new LevelProgressionManager(5, { storage });
    assert.deepEqual(Array.from(pm.state.unlockedLevels), [1]);
    assert.deepEqual(Array.from(pm.state.completedLevels), []);

    pm.resetProgress();
    assert.equal(pm.getTotalScore(), 0);
});
