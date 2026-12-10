'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('ChallengeManager tracks limited connection attempts and fails when exhausted', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ChallengeManager, CHALLENGE_STATUS, LEVEL_CONFIGS } = ShelterNetwork;

    const cm = new ChallengeManager();
    cm.initializeChallenges(LEVEL_CONFIGS[1]); // Level 2 has maxAttempts: 5
    assert.equal(cm.attemptsRemaining, 5);

    for (let i = 0; i < 5; i++) {
        cm.recordConnectionAttempt(false, 'BLOCKED');
    }

    const status = cm.checkChallengeProgress({ level: LEVEL_CONFIGS[1] });
    assert.equal(cm.attemptsRemaining, 0);
    assert.equal(status.overallStatus, CHALLENGE_STATUS.FAILED);
});

test('ChallengeManager fails emergency rescue if deadline passes before target links', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ChallengeManager, CHALLENGE_STATUS, CHALLENGE_TYPES } = ShelterNetwork;

    const cm = new ChallengeManager();
    const level = {
        id: 3,
        elapsedTime: 80,
        objectives: { requiredConnections: 1, timeLimitSeconds: 120 },
        challenges: [
            {
                id: 'ER-1',
                type: CHALLENGE_TYPES.EMERGENCY_RESCUE,
                title: 'Urgent Rescue',
                params: { targetShelterIds: ['S3-B'], timeLimitSeconds: 60 }
            }
        ]
    };

    cm.initializeChallenges(level);
    const mockShelterManager = {
        getShelterById: () => ({ id: 'S3-B', isConnected: false })
    };

    const status = cm.checkChallengeProgress({ level, shelterManager: mockShelterManager });
    assert.equal(status.overallStatus, CHALLENGE_STATUS.FAILED);
});
