'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('HazardManager initializes hazards, moves currents, and escalates rising floods', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { HazardManager, LEVEL_CONFIGS } = ShelterNetwork;

    const hm = new HazardManager({ minX: 56, maxX: 1224, minY: 76, maxY: 664 });
    hm.initializeHazards(LEVEL_CONFIGS[1]); // Level 2 has moving water-current

    const current = hm.getHazardById('H2-1');
    assert.ok(current);
    const startX = current.x;
    hm.updateHazards(0.5, 0.2);
    assert.notEqual(current.x, startX);

    // Level 5 has rising-flood + debris spawner
    hm.initializeHazards(LEVEL_CONFIGS[4]);
    const flood = hm.hazards.find((h) => h.type === 'rising-flood');
    assert.ok(flood);
    const initialHeight = flood.height;
    hm.updateHazards(1.0, 0.85);
    assert.ok(flood.height > initialHeight);
});

test('HazardManager spawns falling debris after interval and expires after duration', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { HazardManager, HAZARD_TYPES } = ShelterNetwork;

    const hm = new HazardManager({ minX: 56, maxX: 1224, minY: 76, maxY: 664 });
    hm.initializeHazards({
        hazardSettings: {
            baseIntensity: 1.0,
            debrisInterval: 1.0,
            debrisWarning: 1.0,
            debrisDuration: 0.5
        },
        hazards: []
    });

    hm.updateHazards(0.7, 0);
    const debris = hm.hazards.find((h) => h.type === HAZARD_TYPES.FALLING_DEBRIS);
    assert.ok(debris);
    assert.equal(debris.active, false);

    hm.updateHazards(0.4, 0);
    assert.equal(debris.active, true);

    hm.updateHazards(0.6, 0);
    assert.equal(hm.getHazardById(debris.id), null);
});
