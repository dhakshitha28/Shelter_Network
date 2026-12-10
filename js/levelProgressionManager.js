/**
 * G0668 - SHELTER NETWORK
 * Phase 10: Five-Level Progression, Rewards & Persistence System
 */

(function (global) {
    'use strict';

    const DEFAULT_STORAGE_KEY = 'g0668_shelter_network_progress_v1';

    class LevelProgressionManager {
        /**
         * @param {number} totalLevels
         * @param {Object} [options]
         */
        constructor(totalLevels = 5, options = {}) {
            this.totalLevels = Math.max(1, Number(totalLevels) || 5);
            this.storageKey = options.storageKey || DEFAULT_STORAGE_KEY;
            this.storage = options.storage !== undefined ? options.storage : this._getSafeStorage();

            this.state = this._createDefaultState();
            this.loadProgress();
        }

        _getSafeStorage() {
            try {
                if (typeof global.localStorage !== 'undefined') {
                    return global.localStorage;
                }
            } catch (_err) {
                return null;
            }
            return null;
        }

        _createDefaultState() {
            return {
                unlockedLevels: [1],
                completedLevels: [],
                bestScores: {},
                bestStars: {},
                bestTimes: {},
                badges: {},
                achievements: [],
                currentLevelId: 1
            };
        }

        _sanitizeState(raw) {
            const def = this._createDefaultState();
            if (!raw || typeof raw !== 'object') return def;

            const unlockedSet = new Set([1]);
            if (Array.isArray(raw.unlockedLevels)) {
                raw.unlockedLevels.forEach((id) => {
                    const n = Number(id);
                    if (Number.isInteger(n) && n >= 1 && n <= this.totalLevels) {
                        unlockedSet.add(n);
                    }
                });
            }

            const completedSet = new Set();
            if (Array.isArray(raw.completedLevels)) {
                raw.completedLevels.forEach((id) => {
                    const n = Number(id);
                    if (Number.isInteger(n) && n >= 1 && n <= this.totalLevels) {
                        completedSet.add(n);
                        unlockedSet.add(n);
                        if (n < this.totalLevels) {
                            unlockedSet.add(n + 1);
                        }
                    }
                });
            }

            const bestScores = {};
            if (raw.bestScores && typeof raw.bestScores === 'object') {
                Object.keys(raw.bestScores).forEach((k) => {
                    const val = Number(raw.bestScores[k]);
                    if (Number.isFinite(val) && val >= 0) {
                        bestScores[k] = Math.round(val);
                    }
                });
            }

            const bestStars = {};
            if (raw.bestStars && typeof raw.bestStars === 'object') {
                Object.keys(raw.bestStars).forEach((k) => {
                    const val = Number(raw.bestStars[k]);
                    if (Number.isInteger(val) && val >= 0 && val <= 3) {
                        bestStars[k] = val;
                    }
                });
            }

            const bestTimes = {};
            if (raw.bestTimes && typeof raw.bestTimes === 'object') {
                Object.keys(raw.bestTimes).forEach((k) => {
                    const val = Number(raw.bestTimes[k]);
                    if (Number.isFinite(val) && val >= 0) {
                        bestTimes[k] = Number(val.toFixed(1));
                    }
                });
            }

            const badges = {};
            if (raw.badges && typeof raw.badges === 'object') {
                Object.keys(raw.badges).forEach((k) => {
                    if (Array.isArray(raw.badges[k])) {
                        badges[k] = raw.badges[k].filter((b) => typeof b === 'string');
                    }
                });
            }

            const achievementsSet = new Set();
            if (Array.isArray(raw.achievements)) {
                raw.achievements.forEach((a) => {
                    if (typeof a === 'string') achievementsSet.add(a);
                });
            }

            const cur = Number(raw.currentLevelId);
            const currentLevelId = (Number.isInteger(cur) && unlockedSet.has(cur)) ? cur : 1;

            return {
                unlockedLevels: Array.from(unlockedSet).sort((a, b) => a - b),
                completedLevels: Array.from(completedSet).sort((a, b) => a - b),
                bestScores,
                bestStars,
                bestTimes,
                badges,
                achievements: Array.from(achievementsSet),
                currentLevelId
            };
        }

        loadProgress() {
            if (!this.storage) {
                this.state = this._createDefaultState();
                return this.state;
            }

            try {
                const rawJson = this.storage.getItem(this.storageKey);
                if (!rawJson) {
                    this.state = this._createDefaultState();
                    return this.state;
                }
                const parsed = JSON.parse(rawJson);
                this.state = this._sanitizeState(parsed);
            } catch (err) {
                console.warn('LevelProgressionManager: Corrupted saved progress reset to defaults.', err);
                this.state = this._createDefaultState();
            }
            return this.state;
        }

        saveProgress() {
            if (!this.storage) return false;
            try {
                this.storage.setItem(this.storageKey, JSON.stringify(this.state));
                return true;
            } catch (err) {
                console.warn('LevelProgressionManager: Failed to save progress.', err);
                return false;
            }
        }

        resetProgress() {
            this.state = this._createDefaultState();
            this.saveProgress();
            return this.state;
        }

        isLevelUnlocked(levelId) {
            return this.state.unlockedLevels.includes(Number(levelId));
        }

        isLevelCompleted(levelId) {
            return this.state.completedLevels.includes(Number(levelId));
        }

        canStartLevel(levelId) {
            const n = Number(levelId);
            return Number.isInteger(n) && n >= 1 && n <= this.totalLevels && this.isLevelUnlocked(n);
        }

        setCurrentLevel(levelId) {
            if (this.canStartLevel(levelId)) {
                this.state.currentLevelId = Number(levelId);
                this.saveProgress();
                return true;
            }
            return false;
        }

        recordLevelCompletion(levelId, stats = {}) {
            const id = Number(levelId);
            if (!Number.isInteger(id) || id < 1 || id > this.totalLevels) {
                return null;
            }

            const remainingTime = Math.max(0, Number(stats.remainingTime) || 0);
            const totalDuration = Math.max(1, Number(stats.totalDuration) || 120);
            const elapsedTime = Math.max(0, Number(stats.elapsedTime) || 0);
            const connectionCount = Math.max(1, Number(stats.connectionCount) || 1);
            const requiredConnections = Math.max(1, Number(stats.requiredConnections) || 1);

            const baseReward = id * 500;
            const timeBonus = Math.round(remainingTime * 15);
            const efficiencyBonus = connectionCount <= requiredConnections ? 250 : 100;
            const fallbackScore = baseReward + timeBonus + efficiencyBonus;
            const score = Number.isFinite(stats.finalScore) ? Math.max(0, Math.round(stats.finalScore)) : fallbackScore;
            const stars = Number.isInteger(stats.stars) ? Math.max(1, Math.min(3, stats.stars)) : 1;

            const earnedBadges = ['SECTOR_CLEARED'];
            if (remainingTime >= totalDuration * 0.5) {
                earnedBadges.push('FAST_RESCUE');
            }
            if (connectionCount <= requiredConnections) {
                earnedBadges.push('OPTIMAL_GRID');
            }

            if (!this.state.completedLevels.includes(id)) {
                this.state.completedLevels.push(id);
                this.state.completedLevels.sort((a, b) => a - b);
            }

            let unlockedNextId = null;
            if (id < this.totalLevels && !this.state.unlockedLevels.includes(id + 1)) {
                unlockedNextId = id + 1;
                this.state.unlockedLevels.push(unlockedNextId);
                this.state.unlockedLevels.sort((a, b) => a - b);
            }

            const prevBest = this.state.bestScores[id] || 0;
            const isNewBest = score > prevBest;
            this.state.bestScores[id] = Math.max(prevBest, score);

            const prevStars = this.state.bestStars[id] || 0;
            this.state.bestStars[id] = Math.max(prevStars, stars);

            if (Array.isArray(stats.newlyUnlockedAchievements)) {
                stats.newlyUnlockedAchievements.forEach((achId) => {
                    if (typeof achId === 'string' && !this.state.achievements.includes(achId)) {
                        this.state.achievements.push(achId);
                    }
                });
            }

            const prevTime = this.state.bestTimes[id];
            if (prevTime === undefined || elapsedTime < prevTime) {
                this.state.bestTimes[id] = Number(elapsedTime.toFixed(1));
            }

            const existingBadges = new Set(this.state.badges[id] || []);
            earnedBadges.forEach((b) => existingBadges.add(b));
            this.state.badges[id] = Array.from(existingBadges);

            if (unlockedNextId) {
                this.state.currentLevelId = unlockedNextId;
            }

            this.saveProgress();

            return {
                levelId: id,
                score,
                stars,
                bestStars: this.state.bestStars[id],
                baseReward,
                timeBonus,
                efficiencyBonus,
                bestScore: this.state.bestScores[id],
                isNewBest,
                earnedBadges,
                newlyUnlockedAchievements: stats.newlyUnlockedAchievements || [],
                scoreBreakdown: stats.scoreBreakdown || null,
                unlockedNextId,
                totalScore: this.getTotalScore(),
                completionPercentage: this.getCompletionPercentage(),
                isCampaignComplete: this.isCampaignComplete()
            };
        }

        unlockAchievement(achievementId) {
            if (typeof achievementId !== 'string' || !achievementId) return false;
            if (this.state.achievements.includes(achievementId)) return false;
            this.state.achievements.push(achievementId);
            this.saveProgress();
            return true;
        }

        hasAchievement(achievementId) {
            return this.state.achievements.includes(achievementId);
        }

        getUnlockedAchievements() {
            return this.state.achievements.slice();
        }

        getBestStars(levelId) {
            return this.state.bestStars[Number(levelId)] || 0;
        }

        getBestScore(levelId) {
            return this.state.bestScores[Number(levelId)] || 0;
        }

        getBestTime(levelId) {
            return this.state.bestTimes[Number(levelId)] ?? null;
        }

        getTotalScore() {
            return Object.values(this.state.bestScores).reduce((sum, val) => sum + (Number(val) || 0), 0);
        }

        getCompletionPercentage() {
            return Math.round((this.state.completedLevels.length / this.totalLevels) * 100);
        }

        isCampaignComplete() {
            return this.state.completedLevels.length >= this.totalLevels;
        }

        getLevelProgress(levelId) {
            const id = Number(levelId);
            return {
                levelId: id,
                unlocked: this.isLevelUnlocked(id),
                completed: this.isLevelCompleted(id),
                bestScore: this.getBestScore(id),
                bestStars: this.getBestStars(id),
                bestTime: this.getBestTime(id),
                badges: this.state.badges[id] || []
            };
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.LevelProgressionManager = LevelProgressionManager;
})(typeof window !== 'undefined' ? window : globalThis);
