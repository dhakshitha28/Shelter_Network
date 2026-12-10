'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('Obstacle updates dynamic position, bounces within bounds, and resets cleanly', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { Obstacle, OBSTACLE_TYPES } = ShelterNetwork;

    const obs = new Obstacle({
        id: 'M1',
        type: OBSTACLE_TYPES.MOVING_BARRIER,
        x: 300,
        y: 200,
        width: 40,
        height: 80,
        vx: 100,
        vy: 0,
        moveBounds: { minX: 250, maxX: 360, minY: 150, maxY: 350 }
    });

    assert.equal(obs.isDynamic(), true);
    assert.equal(obs.isHazardous, true);

    obs.update(0.5);
    assert.ok(obs.x <= 320);
    assert.equal(obs.vx, -100);

    obs.reset();
    assert.equal(obs.x, 300);
    assert.equal(obs.vx, 100);
});

test('ObstacleManager loads level obstacles and checks collisions', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { ObstacleManager, CollisionManager, LEVEL_CONFIGS } = ShelterNetwork;

    const om = new ObstacleManager({ minX: 56, maxX: 1224, minY: 76, maxY: 664 });
    const cm = new CollisionManager({ minX: 56, maxX: 1224, minY: 76, maxY: 664 });
    om.loadFromLevel(LEVEL_CONFIGS[3]);

    assert.equal(om.getAllObstacles().length, LEVEL_CONFIGS[3].obstacles.length);
    assert.ok(om.getDynamicObstacles().length >= 1);

    const first = om.getAllObstacles()[0];
    const hits = om.checkObstacleCollision({ x: first.x + 5, y: first.y + 5, width: 10, height: 10 }, cm);
    assert.equal(hits.length, 1);
});
