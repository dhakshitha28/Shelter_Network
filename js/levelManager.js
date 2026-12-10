/**
 * G0668 - SHELTER NETWORK
 * Phase 2: Reusable LevelManager with Runtime State & Lifecycle
 */

(function (global) {
    'use strict';

    class LevelManager {
        /**
         * @param {Array<Object>} levelConfigs
         */
        constructor(levelConfigs) {
            this.levels = Array.isArray(levelConfigs) ? levelConfigs : [];
            this.currentLevelId = this.levels.length > 0 ? this.levels[0].id : 1;
            this.unlockedIds = new Set([1]);
            this.completedIds = new Set();
            this.runtimeState = null;

            if (this.levels.length > 0) {
                this.loadLevel(this.currentLevelId);
            }
        }

        _cloneLevelData(levelConfig) {
            return {
                ...levelConfig,
                environment: { ...levelConfig.environment },
                objectives: { ...levelConfig.objectives },
                shelters: (levelConfig.shelters || []).map((s) => ({ ...s, connected: false })),
                obstacles: (levelConfig.obstacles || []).map((o) => ({ ...o })),
                hazards: (levelConfig.hazards || []).map((h) => ({ ...h })),
                connections: [],
                elapsedTime: 0,
                status: 'ready'
            };
        }

        getAllLevels() {
            return this.levels;
        }

        getLevelCount() {
            return this.levels.length;
        }

        getLevelById(id) {
            const numericId = Number(id);
            if (!Number.isInteger(numericId) || numericId < 1) {
                return null;
            }
            return this.levels.find((lvl) => lvl.id === numericId) || null;
        }

        loadLevel(levelNumber) {
            const levelConfig = this.getLevelById(levelNumber);
            if (!levelConfig) {
                console.warn(`LevelManager: Invalid level number "${levelNumber}".`);
                return null;
            }

            this.currentLevelId = levelConfig.id;
            this.runtimeState = this._cloneLevelData(levelConfig);
            return this.runtimeState;
        }

        startLevel() {
            if (!this.runtimeState || this.runtimeState.id !== this.currentLevelId) {
                this.loadLevel(this.currentLevelId);
            }
            if (!this.runtimeState) return null;

            this.runtimeState.elapsedTime = 0;
            this.runtimeState.status = 'active';
            return this.runtimeState;
        }

        resetLevel() {
            return this.loadLevel(this.currentLevelId);
        }

        restartLevel() {
            const reset = this.resetLevel();
            if (!reset) return null;
            return this.startLevel();
        }

        completeLevel() {
            if (!this.runtimeState) return null;

            this.runtimeState.status = 'completed';
            this.completedIds.add(this.currentLevelId);

            const hasNext = this.hasNextLevel();
            const nextId = hasNext ? this.currentLevelId + 1 : null;
            if (nextId !== null) {
                this.unlockLevel(nextId);
            }

            return {
                completedLevelId: this.currentLevelId,
                hasNextLevel: hasNext,
                nextLevelId: nextId
            };
        }

        getCurrentLevel() {
            return this.runtimeState || this.getLevelById(this.currentLevelId) || this.levels[0] || null;
        }

        selectLevel(id) {
            return this.loadLevel(id);
        }

        syncUnlockedLevels(unlockedArray) {
            this.unlockedIds.clear();
            this.unlockedIds.add(1);
            if (Array.isArray(unlockedArray)) {
                unlockedArray.forEach((id) => this.unlockLevel(id));
            }
        }

        isLevelUnlocked(id) {
            return this.unlockedIds.has(Number(id));
        }

        unlockLevel(id) {
            if (this.getLevelById(id)) {
                this.unlockedIds.add(Number(id));
            }
        }

        hasNextLevel() {
            return this.currentLevelId < this.levels.length;
        }

        nextLevel() {
            if (!this.hasNextLevel()) return null;
            return this.loadLevel(this.currentLevelId + 1);
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.LevelManager = LevelManager;
})(typeof window !== 'undefined' ? window : globalThis);
