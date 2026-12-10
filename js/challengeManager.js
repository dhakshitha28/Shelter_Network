/**
 * G0668 - SHELTER NETWORK
 * Phase 13: Advanced Survival Challenges & Objective Tracking
 */

(function (global) {
    'use strict';

    const CHALLENGE_TYPES = Object.freeze({
        TIME_PRESSURE: 'time-pressure',
        LIMITED_CONNECTION: 'limited-connection',
        HAZARD_SURVIVAL: 'hazard-survival',
        NETWORK_STABILITY: 'network-stability',
        EMERGENCY_RESCUE: 'emergency-rescue'
    });

    const CHALLENGE_STATUS = Object.freeze({
        ACTIVE: 'ACTIVE',
        COMPLETED: 'COMPLETED',
        FAILED: 'FAILED'
    });

    class ChallengeManager {
        constructor() {
            this.challenges = [];
            this.challengeMap = new Map();
            this.lastLevelConfig = null;

            this.maxAttempts = null;
            this.attemptsRemaining = null;
            this.timeRemaining = 0;
            this.overallStatus = CHALLENGE_STATUS.ACTIVE;

            this.feedbackMessage = '';
            this.feedbackTimer = 0;
        }

        _setFeedback(message, duration = 2.2) {
            this.feedbackMessage = message;
            this.feedbackTimer = duration;
        }

        initializeChallenges(levelConfig) {
            this.challenges.length = 0;
            this.challengeMap.clear();
            this.lastLevelConfig = levelConfig || null;
            this.overallStatus = CHALLENGE_STATUS.ACTIVE;

            const settings = levelConfig && levelConfig.challengeSettings ? levelConfig.challengeSettings : {};
            this.maxAttempts = Number.isInteger(settings.maxAttempts) ? Math.max(1, settings.maxAttempts) : null;
            this.attemptsRemaining = this.maxAttempts;
            this.timeRemaining = (levelConfig && levelConfig.objectives && levelConfig.objectives.timeLimitSeconds) || 120;

            if (levelConfig) {
                this.loadLevelChallenges(levelConfig.id, levelConfig);
            }

            const first = this.challenges[0];
            this._setFeedback(first ? `CHALLENGE STARTED: ${first.title}` : 'SECTOR CHALLENGES ACTIVE', 2.4);
        }

        loadLevelChallenges(levelId, levelConfigOverride = null) {
            const { LEVEL_CONFIGS } = global.ShelterNetwork;
            const levelConfig = levelConfigOverride ||
                (Array.isArray(LEVEL_CONFIGS) ? LEVEL_CONFIGS.find((l) => l.id === Number(levelId)) : null);

            if (!levelConfig || !Array.isArray(levelConfig.challenges)) {
                return [];
            }

            const created = [];
            for (let i = 0; i < levelConfig.challenges.length; i++) {
                const ch = this.createChallenge(levelConfig.challenges[i]);
                if (ch) created.push(ch);
            }
            return created;
        }

        createChallenge(config) {
            if (!config || !config.id) {
                console.warn('ChallengeManager: Cannot create challenge without id.');
                return null;
            }

            const id = String(config.id);
            if (this.challengeMap.has(id)) {
                console.warn(`ChallengeManager: Duplicate challenge ID "${id}" ignored.`);
                return null;
            }

            const challenge = {
                id,
                type: config.type || CHALLENGE_TYPES.NETWORK_STABILITY,
                title: String(config.title || 'SURVIVAL OBJECTIVE'),
                description: String(config.description || ''),
                params: config.params ? { ...config.params } : {},
                status: CHALLENGE_STATUS.ACTIVE
            };

            this.challenges.push(challenge);
            this.challengeMap.set(id, challenge);
            return challenge;
        }

        recordConnectionAttempt(success, reason = '') {
            if (this.overallStatus !== CHALLENGE_STATUS.ACTIVE) return;

            if (this.maxAttempts !== null) {
                this.attemptsRemaining = Math.max(0, this.attemptsRemaining - 1);
            }

            const attemptText = this.maxAttempts !== null
                ? ` (${this.attemptsRemaining} ATTEMPTS LEFT)`
                : '';

            if (success) {
                this._setFeedback(`CONNECTION ACCEPTED${attemptText}`, 1.8);
            } else {
                const err = reason || 'INVALID ROUTE';
                this._setFeedback(`CONNECTION REJECTED: ${err}${attemptText}`, 2.0);
            }
        }

        updateChallenges(dt, context = {}) {
            if (this.feedbackTimer > 0) {
                this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
            }

            if (this.overallStatus !== CHALLENGE_STATUS.ACTIVE) return;

            if (context.timerManager) {
                this.timeRemaining = context.timerManager.getRemainingTime();
            }

            this.checkChallengeProgress(context);
        }

        checkChallengeProgress(context = {}) {
            if (this.overallStatus !== CHALLENGE_STATUS.ACTIVE) return this.getChallengeStatus();

            const level = context.level || this.lastLevelConfig;
            const timerManager = context.timerManager || null;
            const connectionManager = context.connectionManager || null;
            const shelterManager = context.shelterManager || null;
            const dualTargetManager = context.dualTargetManager || null;

            const dualTargetsReady = dualTargetManager && typeof dualTargetManager.areTargetsComplete === 'function'
                ? dualTargetManager.areTargetsComplete()
                : true;

            const networkComplete = connectionManager && level
                ? (connectionManager.areObjectivesComplete(level) && dualTargetsReady)
                : false;

            const elapsed = level && typeof level.elapsedTime === 'number' ? level.elapsedTime : 0;

            for (let i = 0; i < this.challenges.length; i++) {
                const ch = this.challenges[i];
                if (ch.status !== CHALLENGE_STATUS.ACTIVE) continue;

                if (ch.type === CHALLENGE_TYPES.NETWORK_STABILITY) {
                    if (networkComplete) {
                        this.completeChallenge(ch.id);
                    }
                } else if (ch.type === CHALLENGE_TYPES.TIME_PRESSURE) {
                    if (timerManager && timerManager.isTimeExpired()) {
                        this.failChallenge(ch.id, 'TIME EXPIRED');
                    } else if (networkComplete) {
                        this.completeChallenge(ch.id);
                    }
                } else if (ch.type === CHALLENGE_TYPES.LIMITED_CONNECTION) {
                    if (networkComplete && (this.attemptsRemaining === null || this.attemptsRemaining >= 0)) {
                        this.completeChallenge(ch.id);
                    } else if (this.attemptsRemaining !== null && this.attemptsRemaining <= 0 && !networkComplete) {
                        this.failChallenge(ch.id, 'OUT OF CONNECTION ATTEMPTS');
                    }
                } else if (ch.type === CHALLENGE_TYPES.HAZARD_SURVIVAL) {
                    if (networkComplete) {
                        this.completeChallenge(ch.id);
                    }
                } else if (ch.type === CHALLENGE_TYPES.EMERGENCY_RESCUE) {
                    const targetIds = Array.isArray(ch.params.targetShelterIds) ? ch.params.targetShelterIds : [];
                    const deadline = Number(ch.params.timeLimitSeconds) || 75;
                    const allTargetsLinked = shelterManager && targetIds.length > 0
                        ? targetIds.every((id) => {
                            const s = shelterManager.getShelterById(id);
                            return s && s.isConnected;
                        })
                        : networkComplete;

                    if (allTargetsLinked) {
                        this.completeChallenge(ch.id);
                    } else if (elapsed > deadline) {
                        this.failChallenge(ch.id, 'EMERGENCY RESCUE TIMED OUT');
                    }
                }
            }

            const status = this.getChallengeStatus();
            if (status.failedObjectives > 0) {
                this.overallStatus = CHALLENGE_STATUS.FAILED;
            } else if (status.totalObjectives > 0 && status.remainingObjectives === 0) {
                this.overallStatus = CHALLENGE_STATUS.COMPLETED;
                this._setFeedback('ALL SURVIVAL CHALLENGES COMPLETED', 2.5);
            }

            return this.getChallengeStatus();
        }

        completeChallenge(challengeId) {
            const ch = this.challengeMap.get(String(challengeId));
            if (!ch || ch.status !== CHALLENGE_STATUS.ACTIVE) return false;
            ch.status = CHALLENGE_STATUS.COMPLETED;
            this._setFeedback(`OBJECTIVE COMPLETED: ${ch.title}`, 2.0);
            return true;
        }

        failChallenge(challengeId, reason = 'CHALLENGE FAILED') {
            const ch = this.challengeMap.get(String(challengeId));
            if (!ch || ch.status === CHALLENGE_STATUS.FAILED) return false;
            ch.status = CHALLENGE_STATUS.FAILED;
            this.overallStatus = CHALLENGE_STATUS.FAILED;
            this._setFeedback(`CHALLENGE FAILED: ${reason}`, 3.0);
            return true;
        }

        getActiveChallenges() {
            return this.challenges.filter((c) => c.status === CHALLENGE_STATUS.ACTIVE);
        }

        getChallengeStatus() {
            let completed = 0;
            let failed = 0;
            let active = 0;
            let currentChallenge = null;

            for (let i = 0; i < this.challenges.length; i++) {
                const c = this.challenges[i];
                if (c.status === CHALLENGE_STATUS.COMPLETED) completed += 1;
                else if (c.status === CHALLENGE_STATUS.FAILED) failed += 1;
                else {
                    active += 1;
                    if (!currentChallenge) currentChallenge = c;
                }
            }

            return {
                totalObjectives: this.challenges.length,
                completedObjectives: completed,
                remainingObjectives: active,
                failedObjectives: failed,
                attemptsRemaining: this.attemptsRemaining,
                maxAttempts: this.maxAttempts,
                timeRemaining: this.timeRemaining,
                currentChallenge,
                overallStatus: this.overallStatus,
                feedbackMessage: this.feedbackMessage
            };
        }

        resetChallenges() {
            this.initializeChallenges(this.lastLevelConfig);
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.CHALLENGE_TYPES = CHALLENGE_TYPES;
    global.ShelterNetwork.CHALLENGE_STATUS = CHALLENGE_STATUS;
    global.ShelterNetwork.ChallengeManager = ChallengeManager;
})(typeof window !== 'undefined' ? window : globalThis);
