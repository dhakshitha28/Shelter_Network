'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork, createMemoryStorage } = require('./helpers/loadModules');

test('ScoreManager calculates connection points, deduplicates penalties, and awards stars', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ScoreManager, LevelProgressionManager, LEVEL_CONFIGS } = ShelterNetwork;

    const storage = createMemoryStorage();
    const pm = new LevelProgressionManager(5, { storage });
    const sm = new ScoreManager();

    sm.initializeScore(LEVEL_CONFIGS[0], pm);
    assert.equal(sm.recordConnectionSuccess('CONN-001', LEVEL_CONFIGS[0]), 150);
    assert.equal(sm.recordConnectionSuccess('CONN-001', LEVEL_CONFIGS[0]), 0);

    sm.recordConnectionPenalty('INVALID', 'KEY-1');
    sm.recordConnectionPenalty('INVALID', 'KEY-1');
    assert.equal(sm.penaltyCount, 1);
    assert.equal(sm.penalties, 25);

    const final = sm.calculateFinalScore({
        level: LEVEL_CONFIGS[0],
        timerManager: { getRemainingTime: () => 90, totalDuration: 120 },
        connectionManager: { getConnectionCount: () => 1 },
        hazardManager: { getActiveHazards: () => [] },
        challengeManager: { getChallengeStatus: () => ({ completedObjectives: 2 }) }
    });

    assert.equal(final.stars, 3);
    assert.ok(final.finalScore >= 1700);
});

test('ScoreManager unlocks SHELTER_CHAMPION regardless of level completion order', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ScoreManager, LevelProgressionManager, ACHIEVEMENTS, LEVEL_CONFIGS } = ShelterNetwork;

    const storage = createMemoryStorage();
    const pm = new LevelProgressionManager(5, { storage });
    pm.state.completedLevels = [1, 2, 4, 5];

    const sm = new ScoreManager();
    sm.initializeScore(LEVEL_CONFIGS[2], pm);

    const res = sm.calculateFinalScore({
        level: LEVEL_CONFIGS[2],
        timerManager: { getRemainingTime: () => 70, totalDuration: 120 },
        connectionManager: { getConnectionCount: () => 2 }
    });

    assert.ok(res.newlyUnlockedAchievements.includes(ACHIEVEMENTS.SHELTER_CHAMPION.id));
});
