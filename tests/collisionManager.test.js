'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('CollisionManager detects rect, circle, point, and segment collisions', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { CollisionManager } = ShelterNetwork;
    const cm = new CollisionManager({ minX: 50, maxX: 1200, minY: 50, maxY: 670 });

    assert.equal(
        cm.checkRectangleCollision({ x: 100, y: 100, width: 50, height: 50 }, { x: 130, y: 120, width: 40, height: 40 }),
        true
    );
    assert.equal(
        cm.checkRectangleCollision({ x: 100, y: 100, width: 50, height: 50 }, { x: 200, y: 200, width: 40, height: 40 }),
        false
    );
    assert.equal(
        cm.checkCircleCollision({ x: 200, y: 200, radius: 30 }, { x: 245, y: 200, radius: 20 }),
        true
    );
    assert.equal(
        cm.checkCircleRectangleCollision({ x: 110, y: 110, radius: 15 }, { x: 120, y: 100, width: 40, height: 40 }),
        true
    );
    assert.equal(cm.checkPointCollision(115, 115, { x: 100, y: 100, width: 30, height: 30 }), true);
    assert.equal(cm.segmentsIntersect({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 }), true);
});

test('CollisionManager checkPathCollision flags bounds, obstacles, and hazards', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { CollisionManager } = ShelterNetwork;
    const cm = new CollisionManager({ minX: 50, maxX: 1200, minY: 50, maxY: 670 });

    const outOfBounds = cm.checkPathCollision([{ x: 20, y: 200 }, { x: 300, y: 200 }]);
    assert.equal(outOfBounds.collided, true);
    assert.equal(outOfBounds.reason, 'PATH OUT OF BOUNDS');

    const hitObstacle = cm.checkPathCollision(
        [{ x: 100, y: 200 }, { x: 400, y: 200 }],
        [{ id: 'O1', x: 220, y: 160, width: 80, height: 80 }]
    );
    assert.equal(hitObstacle.collided, true);
    assert.equal(hitObstacle.reason, 'PATH BLOCKED BY OBSTACLE');

    const hitHazard = cm.checkPathCollision(
        [{ x: 100, y: 200 }, { x: 400, y: 200 }],
        [],
        [{ id: 'H1', x: 250, y: 200, radius: 30 }]
    );
    assert.equal(hitHazard.collided, true);
    assert.equal(hitHazard.reason, 'PATH ENTERS HAZARD ZONE');

    const clear = cm.checkPathCollision(
        [{ x: 100, y: 100 }, { x: 400, y: 100 }],
        [{ id: 'O1', x: 220, y: 220, width: 80, height: 80 }],
        [{ id: 'H1', x: 250, y: 300, radius: 30 }]
    );
    assert.equal(clear.collided, false);
});
