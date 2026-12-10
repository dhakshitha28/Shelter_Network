/**
 * G0668 - SHELTER NETWORK
 * Phase 8: Reusable ObstacleManager
 */

(function (global) {
    'use strict';

    class ObstacleManager {
        /**
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         */
        constructor(bounds) {
            this.bounds = bounds || { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
            this.obstacles = [];
            this.obstacleMap = new Map();
            this.lastLevelConfig = null;
        }

        createObstacle(config) {
            if (!config || !config.id) {
                console.warn('ObstacleManager: Cannot create obstacle without a valid id.');
                return null;
            }

            const id = String(config.id);
            if (this.obstacleMap.has(id)) {
                console.warn(`ObstacleManager: Duplicate obstacle ID "${id}" ignored.`);
                return null;
            }

            const { Obstacle } = global.ShelterNetwork;
            const obstacle = new Obstacle(config);
            this.obstacles.push(obstacle);
            this.obstacleMap.set(id, obstacle);
            return obstacle;
        }

        removeObstacle(id) {
            const key = String(id);
            if (!this.obstacleMap.has(key)) return false;

            this.obstacleMap.delete(key);
            const idx = this.obstacles.findIndex((o) => o.id === key);
            if (idx !== -1) {
                this.obstacles.splice(idx, 1);
            }
            return true;
        }

        getObstacleById(id) {
            return this.obstacleMap.get(String(id)) || null;
        }

        getAllObstacles() {
            return this.obstacles;
        }

        getActiveObstacles() {
            return this.obstacles.filter((o) => o.active);
        }

        getDynamicObstacles() {
            return this.obstacles.filter((o) => o.active && o.isDynamic());
        }

        loadFromLevel(levelConfig) {
            this.obstacles.length = 0;
            this.obstacleMap.clear();
            this.lastLevelConfig = levelConfig || null;

            if (!levelConfig || !Array.isArray(levelConfig.obstacles)) {
                return;
            }

            for (let i = 0; i < levelConfig.obstacles.length; i++) {
                this.createObstacle(levelConfig.obstacles[i]);
            }
        }

        resetObstacles(levelConfig) {
            if (levelConfig) {
                this.loadFromLevel(levelConfig);
                return;
            }
            for (let i = 0; i < this.obstacles.length; i++) {
                this.obstacles[i].reset();
            }
        }

        updateObstacles(dt) {
            for (let i = 0; i < this.obstacles.length; i++) {
                this.obstacles[i].update(dt, this.bounds);
            }
        }

        renderObstacles(ctx) {
            for (let i = 0; i < this.obstacles.length; i++) {
                this.obstacles[i].render(ctx);
            }
        }

        checkObstacleCollision(entity, collisionManager) {
            if (!entity || !collisionManager) return [];
            return collisionManager.getCollidingObjects(entity, this.getActiveObstacles());
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.ObstacleManager = ObstacleManager;
})(typeof window !== 'undefined' ? window : globalThis);
