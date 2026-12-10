'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('ConnectionManager validates routes, prevents duplicates, and updates BFS reachability', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ShelterManager, CollisionManager, ConnectionManager, LEVEL_CONFIGS } = ShelterNetwork;

    const bounds = { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
    const sm = new ShelterManager(bounds);
    const cm = new CollisionManager(bounds);
    const conn = new ConnectionManager(sm, cm);

    const lvl1 = LEVEL_CONFIGS[0];
    sm.loadFromLevel(lvl1);

    // Straight line on LVL 01 passes through rock obstacle O1-1 / O1-2 gap or hits depending on Y=360
    // Test explicit custom clear polyline vs blocked polyline
    assert.equal(conn.startConnection('S1-A'), true);
    const blocked = conn.validateConnection('S1-A', 'S1-B', {
        obstacles: [{ id: 'BLOCK', x: 580, y: 310, width: 100, height: 100 }],
        hazards: []
    });
    assert.equal(blocked.valid, false);

    assert.equal(conn.startConnection('S1-A'), true);
    const res = conn.completeConnection('S1-B', lvl1, [
        { x: 250, y: 360 },
        { x: 640, y: 140 },
        { x: 1030, y: 360 }
    ]);
    assert.equal(res.success, true);
    assert.equal(sm.getShelterById('S1-B').isConnected, true);
    assert.equal(conn.areObjectivesComplete(lvl1), true);

    // Duplicate connection rejected
    assert.equal(conn.startConnection('S1-A'), true);
    const dup = conn.completeConnection('S1-B', lvl1, [{ x: 250, y: 360 }, { x: 1030, y: 360 }]);
    assert.equal(dup.success, false);
    assert.equal(dup.reason, 'CONNECTION ALREADY EXISTS');

    // Removing connection updates target reachability
    assert.equal(conn.removeConnection(res.connection.id), true);
    assert.equal(sm.getShelterById('S1-B').isConnected, false);
});
