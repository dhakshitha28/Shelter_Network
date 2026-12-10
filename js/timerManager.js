/**
 * G0668 - SHELTER NETWORK
 * Phase 9: Countdown Timer & Survival Pressure System
 */

(function (global) {
    'use strict';

    const TIMER_STATES = Object.freeze({
        NORMAL: 'NORMAL',
        WARNING: 'WARNING',
        CRITICAL: 'CRITICAL',
        TIME_OVER: 'TIME_OVER'
    });

    class TimerManager {
        constructor() {
            this.totalDuration = 120;
            this.remainingTime = 120;
            this.elapsedTime = 0;
            this.isRunning = false;
            this.isPaused = false;
            this.hasExpired = false;
            this.onExpire = null;
            this.survivalCondition = {
                type: 'calm',
                label: 'CALM NIGHT',
                hazardScale: 1.0
            };
        }

        /**
         * Initialize timer for a level. Prevents multiple simultaneous timers.
         * @param {number} durationSeconds
         * @param {Object} [options]
         */
        initializeTimer(durationSeconds, options = {}) {
            const validDuration = Number(durationSeconds) > 0 ? Number(durationSeconds) : 120;

            this.stopTimer();
            this.totalDuration = validDuration;
            this.remainingTime = validDuration;
            this.elapsedTime = 0;
            this.isPaused = false;
            this.hasExpired = false;
            this.onExpire = typeof options.onExpire === 'function' ? options.onExpire : null;

            if (options.survivalCondition) {
                this.survivalCondition = { ...options.survivalCondition };
            } else {
                this.survivalCondition = { type: 'calm', label: 'CALM NIGHT', hazardScale: 1.0 };
            }
        }

        startTimer() {
            if (this.hasExpired || this.remainingTime <= 0) return;
            this.isRunning = true;
            this.isPaused = false;
        }

        updateTimer(dt) {
            if (!this.isRunning || this.isPaused || this.hasExpired) return;
            if (!Number.isFinite(dt) || dt <= 0) return;

            this.elapsedTime += dt;
            this.remainingTime = Math.max(0, this.remainingTime - dt);

            if (this.remainingTime <= 0) {
                this.remainingTime = 0;
                this.hasExpired = true;
                this.isRunning = false;
                if (this.onExpire) {
                    this.onExpire();
                }
            }
        }

        pauseTimer() {
            if (!this.isRunning) return;
            this.isPaused = true;
        }

        resumeTimer() {
            if (!this.isRunning || this.hasExpired) return;
            this.isPaused = false;
        }

        resetTimer() {
            this.remainingTime = this.totalDuration;
            this.elapsedTime = 0;
            this.isPaused = false;
            this.hasExpired = false;
            this.isRunning = false;
        }

        stopTimer() {
            this.isRunning = false;
            this.isPaused = false;
        }

        getRemainingTime() {
            return Math.max(0, this.remainingTime);
        }

        isTimeExpired() {
            return this.hasExpired || this.remainingTime <= 0;
        }

        getProgress() {
            if (this.totalDuration <= 0) return 0;
            return Math.max(0, Math.min(1, this.remainingTime / this.totalDuration));
        }

        getDangerLevel() {
            return 1 - this.getProgress();
        }

        getHazardSpeedMultiplier() {
            const scale = (this.survivalCondition && this.survivalCondition.hazardScale) || 1.0;
            return 1 + this.getDangerLevel() * (scale - 1);
        }

        getAlertState() {
            if (this.isTimeExpired()) {
                return TIMER_STATES.TIME_OVER;
            }
            const criticalThreshold = Math.min(15, this.totalDuration * 0.2);
            if (this.remainingTime <= criticalThreshold) {
                return TIMER_STATES.CRITICAL;
            }
            const warningThreshold = Math.min(35, this.totalDuration * 0.4);
            if (this.remainingTime <= warningThreshold) {
                return TIMER_STATES.WARNING;
            }
            return TIMER_STATES.NORMAL;
        }

        formatTime(seconds = this.remainingTime) {
            const clamped = Math.max(0, Math.ceil(seconds));
            const mins = Math.floor(clamped / 60);
            const secs = clamped % 60;
            return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.TIMER_STATES = TIMER_STATES;
    global.ShelterNetwork.TimerManager = TimerManager;
})(typeof window !== 'undefined' ? window : globalThis);
