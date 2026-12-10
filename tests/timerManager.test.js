'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadShelterNetwork } = require('./helpers/loadModules');

test('TimerManager counts down, pauses, formats time, and fires onExpire once', () => {
    const { ShelterNetwork } = loadShelterNetwork();
    const { TimerManager, TIMER_STATES } = ShelterNetwork;

    let expiredCalls = 0;
    const tm = new TimerManager();
    tm.initializeTimer(100, {
        survivalCondition: { type: 'storm', label: 'STORM', hazardScale: 1.5 },
        onExpire: () => { expiredCalls += 1; }
    });

    assert.equal(tm.formatTime(), '01:40');
    assert.equal(tm.getAlertState(), TIMER_STATES.NORMAL);

    tm.startTimer();
    tm.updateTimer(70);
    assert.equal(tm.getAlertState(), TIMER_STATES.WARNING);

    tm.pauseTimer();
    tm.updateTimer(20);
    assert.equal(tm.getRemainingTime(), 30);

    tm.resumeTimer();
    tm.updateTimer(15);
    assert.equal(tm.getAlertState(), TIMER_STATES.CRITICAL);
    assert.ok(tm.getHazardSpeedMultiplier() > 1.0);

    tm.updateTimer(20);
    assert.equal(tm.isTimeExpired(), true);
    assert.equal(tm.getAlertState(), TIMER_STATES.TIME_OVER);
    assert.equal(expiredCalls, 1);
});
