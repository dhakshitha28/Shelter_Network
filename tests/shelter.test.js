'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('Shelter tracks status, selection rules, and bounds', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { Shelter, SHELTER_STATUS } = ShelterNetwork;

    const s = new Shelter({ id: 'S1', label: 'Alpha', x: 200, y: 300, type: 'cabin', role: 'source' });
    assert.equal(s.isConnected, true);
    assert.equal(s.getStatus(), SHELTER_STATUS.CONNECTED);
    assert.equal(s.canSelect(), true);

    s.isSelected = true;
    assert.equal(s.getStatus(), SHELTER_STATUS.SELECTED);

    s.isDamaged = true;
    assert.equal(s.canSelect(), false);
    assert.equal(s.getStatus(), SHELTER_STATUS.DAMAGED);
});

test('ShelterManager clamps coordinates to bounds and prevents duplicate IDs', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ShelterManager } = ShelterNetwork;

    const sm = new ShelterManager({ minX: 60, maxX: 1220, minY: 80, maxY: 660 });
    const clamped = sm.createShelter({ id: 'S-EDGE', x: 0, y: 0, type: 'cabin' });
    assert.ok(clamped.x >= 60 + clamped.width / 2);
    assert.ok(clamped.y >= 80 + clamped.height / 2);

    assert.equal(sm.createShelter({ id: 'S-EDGE', x: 300, y: 300 }), null);
    assert.equal(sm.selectShelter('S-EDGE'), true);
    assert.equal(sm.getSelectedShelters().length, 1);
    assert.equal(sm.deselectShelter('S-EDGE'), true);
    assert.equal(sm.getSelectedShelters().length, 0);
});
