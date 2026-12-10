/**
 * G0668 - SHELTER NETWORK
 * Phase 14: Score, Star Rating, Penalty & Achievement System
 */

(function (global) {
    'use strict';

    const ACHIEVEMENTS = Object.freeze({
        FIRST_CONNECTION: { id: 'FIRST_CONNECTION', title: 'First Connection', description: 'Complete your first shelter connection.' },
        RESCUE_EXPERT: { id: 'RESCUE_EXPERT', title: 'Rescue Expert', description: 'Complete rescue objectives.' },
        QUICK_SURVIVOR: { id: 'QUICK_SURVIVOR', title: 'Quick Survivor', description: 'Finish a level with at least 50% time remaining.' },
        HAZARD_MASTER: { id: 'HAZARD_MASTER', title: 'Hazard Master', description: 'Complete a hazardous level (Level 4+).' },
        PERFECT_NETWORK: { id: 'PERFECT_NETWORK', title: 'Perfect Network', description: 'Complete a level with zero penalties.' },
        ULTIMATE_SURVIVOR: { id: 'ULTIMATE_SURVIVOR', title: 'Ultimate Survivor', description: 'Complete Level 5.' },
        SHELTER_CHAMPION: { id: 'SHELTER_CHAMPION', title: 'Shelter Champion', description: 'Complete all five levels.' }
    });

    const DEFAULT_REWARD_CONFIG = Object.freeze({
        baseCompletion: 400,
        connectionPoints: 150,
        invalidPenalty: 25,
        timeMultiplier: 10,
        survivalPoints: 100,
        challengeBonusPerObjective: 100,
        starThresholds: [400, 1200, 1700]
    });

    class ScoreManager {
        constructor() {
            this.currentLevelId = 1;
            this.rewardConfig = { ...DEFAULT_REWARD_CONFIG };
            this.progressionManager = null;

            this.currentScore = 0;
            this.connectionPoints = 0;
            this.timeBonus = 0;
            this.survivalBonus = 0;
            this.challengeBonus = 0;
            this.penalties = 0;
            this.penaltyCount = 0;

            this.scoredConnectionIds = new Set();
            this.appliedPenaltyKeys = new Set();
            this.lastScoreEvent = null;
        }

        initializeScore(levelConfig, progressionManager = null) {
            this.currentLevelId = levelConfig ? levelConfig.id : 1;
            this.progressionManager = progressionManager || this.progressionManager;
            this.rewardConfig = (levelConfig && levelConfig.rewardConfig)
                ? { ...DEFAULT_REWARD_CONFIG, ...levelConfig.rewardConfig }
                : { ...DEFAULT_REWARD_CONFIG };

            this.resetScore();
        }

        resetScore() {
            this.currentScore = 0;
            this.connectionPoints = 0;
            this.timeBonus = 0;
            this.survivalBonus = 0;
            this.challengeBonus = 0;
            this.penalties = 0;
            this.penaltyCount = 0;
            this.scoredConnectionIds.clear();
            this.appliedPenaltyKeys.clear();
            this.lastScoreEvent = null;
        }

        addScore(points, reason = 'SCORE') {
            const val = Math.max(0, Math.round(Number(points) || 0));
            if (val <= 0) return this.currentScore;
            this.currentScore += val;
            this.lastScoreEvent = { delta: val, reason, timer: 1.8 };
            return this.currentScore;
        }

        subtractScore(points, reason = 'PENALTY', eventKey = null) {
            if (eventKey !== null && eventKey !== undefined) {
                const key = String(eventKey);
                if (this.appliedPenaltyKeys.has(key)) {
                    return this.currentScore;
                }
                this.appliedPenaltyKeys.add(key);
            }

            const val = Math.max(0, Math.round(Number(points) || 0));
            if (val <= 0) return this.currentScore;

            this.currentScore = Math.max(0, this.currentScore - val);
            this.penalties += val;
            this.penaltyCount += 1;
            this.lastScoreEvent = { delta: -val, reason, timer: 1.8 };
            return this.currentScore;
        }

        recordConnectionSuccess(connectionId, levelContext) {
            if (!connectionId || this.scoredConnectionIds.has(connectionId)) {
                return 0;
            }
            this.scoredConnectionIds.add(connectionId);

            const pts = this.rewardConfig.connectionPoints;
            this.connectionPoints += pts;
            this.addScore(pts, 'SHELTER LINKED');

            // Unlock First Connection achievement immediately
            if (this.progressionManager) {
                this.progressionManager.unlockAchievement(ACHIEVEMENTS.FIRST_CONNECTION.id);
            }
            return pts;
        }

        recordConnectionPenalty(reason = 'INVALID CONNECTION', eventKey = null) {
            return this.subtractScore(this.rewardConfig.invalidPenalty, reason, eventKey);
        }

        calculateLevelScore() {
            return Math.max(0, Math.round(this.rewardConfig.baseCompletion));
        }

        calculateConnectionBonus(connectionCount = 1, requiredConnections = 1) {
            const efficient = connectionCount <= requiredConnections;
            return efficient ? Math.round(this.rewardConfig.connectionPoints * 0.5) : 0;
        }

        calculateTimeBonus(remainingTime = 0) {
            const rem = Math.max(0, Number(remainingTime) || 0);
            return Math.max(0, Math.round(rem * this.rewardConfig.timeMultiplier));
        }

        calculateSurvivalBonus(hazardManager = null) {
            const base = this.rewardConfig.survivalPoints;
            const hazardCount = hazardManager && typeof hazardManager.getActiveHazards === 'function'
                ? hazardManager.getActiveHazards().length
                : 0;
            const cleanBonus = this.penaltyCount === 0 ? 100 : 0;
            return Math.max(0, Math.round(base + hazardCount * 25 + cleanBonus));
        }

        calculateChallengeBonus(challengeManager = null) {
            if (!challengeManager || typeof challengeManager.getChallengeStatus !== 'function') {
                return 0;
            }
            const status = challengeManager.getChallengeStatus();
            const completed = Math.max(0, status.completedObjectives || 0);
            return completed * this.rewardConfig.challengeBonusPerObjective;
        }

        calculateStars(finalScore) {
            const thresholds = Array.isArray(this.rewardConfig.starThresholds)
                ? this.rewardConfig.starThresholds
                : DEFAULT_REWARD_CONFIG.starThresholds;

            if (finalScore >= thresholds[2]) return 3;
            if (finalScore >= thresholds[1]) return 2;
            return 1;
        }

        calculateFinalScore(context = {}) {
            const level = context.level || null;
            const timerManager = context.timerManager || null;
            const connectionManager = context.connectionManager || null;
            const hazardManager = context.hazardManager || null;
            const challengeManager = context.challengeManager || null;

            const remainingTime = timerManager ? timerManager.getRemainingTime() : 0;
            const totalDuration = timerManager ? timerManager.totalDuration : 120;
            const connCount = connectionManager ? connectionManager.getConnectionCount() : 1;
            const reqConn = (level && level.objectives && level.objectives.requiredConnections) || 1;

            const levelBase = this.calculateLevelScore();
            const connectionBonus = this.calculateConnectionBonus(connCount, reqConn);
            this.timeBonus = this.calculateTimeBonus(remainingTime);
            this.survivalBonus = this.calculateSurvivalBonus(hazardManager);
            this.challengeBonus = this.calculateChallengeBonus(challengeManager);

            const finalScore = Math.max(
                0,
                this.currentScore + levelBase + connectionBonus + this.timeBonus + this.survivalBonus + this.challengeBonus
            );
            this.currentScore = finalScore;

            const stars = this.calculateStars(finalScore);
            const newlyUnlockedAchievements = this._evaluateAchievements({
                levelId: level ? level.id : this.currentLevelId,
                remainingTime,
                totalDuration,
                challengeManager
            });

            return {
                levelBase,
                connectionPoints: this.connectionPoints,
                connectionBonus,
                timeBonus: this.timeBonus,
                survivalBonus: this.survivalBonus,
                challengeBonus: this.challengeBonus,
                penalties: this.penalties,
                finalScore,
                stars,
                newlyUnlockedAchievements
            };
        }

        _evaluateAchievements({ levelId, remainingTime, totalDuration, challengeManager }) {
            const unlockedNow = [];
            const tryUnlock = (ach) => {
                if (!this.progressionManager) {
                    unlockedNow.push(ach.id);
                    return;
                }
                if (this.progressionManager.unlockAchievement(ach.id)) {
                    unlockedNow.push(ach.id);
                }
            };

            tryUnlock(ACHIEVEMENTS.FIRST_CONNECTION);

            if (levelId >= 3 || (challengeManager && challengeManager.getChallengeStatus().completedObjectives >= 2)) {
                tryUnlock(ACHIEVEMENTS.RESCUE_EXPERT);
            }
            if (totalDuration > 0 && remainingTime >= totalDuration * 0.5) {
                tryUnlock(ACHIEVEMENTS.QUICK_SURVIVOR);
            }
            if (levelId >= 4) {
                tryUnlock(ACHIEVEMENTS.HAZARD_MASTER);
            }
            if (this.penaltyCount === 0) {
                tryUnlock(ACHIEVEMENTS.PERFECT_NETWORK);
            }
            if (levelId === 5) {
                tryUnlock(ACHIEVEMENTS.ULTIMATE_SURVIVOR);
            }
            if (this.progressionManager) {
                const completedSet = new Set(this.progressionManager.state.completedLevels);
                completedSet.add(levelId);
                const totalLevels = this.progressionManager.totalLevels || 5;
                if (completedSet.size >= totalLevels) {
                    tryUnlock(ACHIEVEMENTS.SHELTER_CHAMPION);
                }
            }

            return unlockedNow;
        }

        getCurrentScore() {
            return this.currentScore;
        }

        getBestScore(levelId = this.currentLevelId) {
            return this.progressionManager ? this.progressionManager.getBestScore(levelId) : 0;
        }

        update(dt) {
            if (this.lastScoreEvent && this.lastScoreEvent.timer > 0) {
                this.lastScoreEvent.timer = Math.max(0, this.lastScoreEvent.timer - dt);
                if (this.lastScoreEvent.timer === 0) {
                    this.lastScoreEvent = null;
                }
            }
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.ACHIEVEMENTS = ACHIEVEMENTS;
    global.ShelterNetwork.ScoreManager = ScoreManager;
})(typeof window !== 'undefined' ? window : globalThis);
