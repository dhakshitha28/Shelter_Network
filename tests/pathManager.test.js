'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('PathManager draws, validates obstacle clearance, and rejects crossing paths on level 3+', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ShelterManager, CollisionManager, ConnectionManager, PathManager } = ShelterNetwork;

    const bounds = { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
    const sm = new ShelterManager(bounds);
    const cm = new CollisionManager(bounds);
    const conn = new ConnectionManager(sm, cm);
    const pm = new PathManager(sm, conn, bounds, cm);

    const level3 = {
        id: 3,
        objectives: { requiredConnections: 2 },
        obstacles: [{ id: 'O', x: 900, y: 280, width: 60, height: 60 }],
        hazards: []
    };

    sm.loadFromLevel({
        shelters: [
            { id: 'A', label: 'A', x: 200, y: 150, role: 'source' },
            { id: 'B', label: 'B', x: 800, y: 500, role: 'relay' },
            { id: 'C', label: 'C', x: 200, y: 500, role: 'relay' },
            { id: 'D', label: 'D', x: 800, y: 150, role: 'target' }
        ]
    });

    // Reject path passing through obstacle
    assert.equal(pm.startDrawing(800, 500), true);
    pm.updateDrawing(930, 310, level3);
    const blocked = pm.finishDrawing(800, 150, level3);
    assert.equal(blocked.success, false);
    assert.equal(blocked.reason, 'PATH BLOCKED BY OBSTACLE');

    // Draw valid path A -> B avoiding obstacle
    assert.equal(pm.startDrawing(200, 150), true);
    pm.updateDrawing(200, 350, level3);
    pm.updateDrawing(800, 500, level3);
    const ok = pm.finishDrawing(800, 500, level3);
    assert.equal(ok.success, true);

    // Draw crossing path C -> D that intersects A -> B
    assert.equal(pm.startDrawing(200, 500), true);
    pm.updateDrawing(800, 150, level3);
    const crossing = pm.finishDrawing(800, 150, level3);
    assert.equal(crossing.success, false);
    assert.equal(crossing.reason, 'PATHS CANNOT CROSS');
});
