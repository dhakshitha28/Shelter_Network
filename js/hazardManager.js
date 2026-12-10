/**
 * G0668 - SHELTER NETWORK
 * Phase 11: Dynamic Hazard System & Warning Manager
 */

(function (global) {
    'use strict';

    const HAZARD_TYPES = Object.freeze({
        RISING_FLOOD: 'rising-flood',
        WATER_CURRENT: 'water-current',
        STORM_ZONE: 'storm-zone',
        FALLING_DEBRIS: 'falling-debris',
        MOVING_BARRIER: 'moving-barrier'
    });

    const WARNING_LEVELS = Object.freeze({
        SAFE: 'SAFE',
        WARNING: 'WARNING',
        DANGER: 'DANGER',
        CRITICAL: 'CRITICAL'
    });

    class HazardManager {
        /**
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         */
        constructor(bounds) {
            this.bounds = bounds || { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
            this.hazards = [];
            this.hazardMap = new Map();
            this.lastLevelConfig = null;
            this.intensityMultiplier = 1.0;
            this.animTime = 0;

            this.debrisSpawner = null;
            this._nextDebrisId = 1;

            this.warningLevel = WARNING_LEVELS.SAFE;
            this.warningMessage = '';
        }

        initializeHazards(levelConfig) {
            this.hazards.length = 0;
            this.hazardMap.clear();
            this.lastLevelConfig = levelConfig || null;
            this.intensityMultiplier = 1.0;
            this.animTime = 0;
            this._nextDebrisId = 1;
            this.warningLevel = WARNING_LEVELS.SAFE;
            this.warningMessage = '';

            const settings = levelConfig && levelConfig.hazardSettings ? levelConfig.hazardSettings : {};
            this.intensityMultiplier = Number(settings.baseIntensity) || 1.0;

            if (settings.debrisInterval > 0) {
                this.debrisSpawner = {
                    interval: settings.debrisInterval,
                    timer: settings.debrisInterval * 0.65,
                    radius: settings.debrisRadius || 38,
                    warningDuration: settings.debrisWarning || 1.8,
                    activeDuration: settings.debrisDuration || 2.5
                };
            } else {
                this.debrisSpawner = null;
            }

            if (levelConfig && Array.isArray(levelConfig.hazards)) {
                for (let i = 0; i < levelConfig.hazards.length; i++) {
                    this.createHazard(levelConfig.hazards[i]);
                }
            }

            this._updateWarningState(0);
        }

        createHazard(config) {
            if (!config || !config.id) {
                console.warn('HazardManager: Cannot create hazard without a valid id.');
                return null;
            }

            const id = String(config.id);
            if (this.hazardMap.has(id)) {
                console.warn(`HazardManager: Duplicate hazard ID "${id}" ignored.`);
                return null;
            }

            const rawType = config.type || HAZARD_TYPES.STORM_ZONE;
            const type = rawType === 'storm-cell' || rawType === 'radiation-zone'
                ? HAZARD_TYPES.STORM_ZONE
                : rawType;

            const isRect = type === HAZARD_TYPES.RISING_FLOOD || type === HAZARD_TYPES.MOVING_BARRIER;
            const hazard = {
                id,
                type,
                x: Number(config.x) || 0,
                y: Number(config.y) || 0,
                vx: Number(config.vx) || 0,
                vy: Number(config.vy) || 0,
                radius: isRect ? undefined : (Number(config.radius) || 44),
                width: isRect ? (Number(config.width) || 100) : undefined,
                height: isRect ? (Number(config.height) || 40) : undefined,
                maxHeight: type === HAZARD_TYPES.RISING_FLOOD ? (Number(config.maxHeight) || 95) : undefined,
                riseRate: type === HAZARD_TYPES.RISING_FLOOD ? (Number(config.riseRate) || 1.4) : 0,
                moveBounds: config.moveBounds ? { ...config.moveBounds } : null,
                active: config.active !== undefined ? Boolean(config.active) : true,
                warningTimer: Number(config.warningTimer) || 0,
                remainingDuration: config.duration !== undefined ? Number(config.duration) : null,
                intensity: Number(config.intensity) || 1.0,
                phase: Math.random() * Math.PI * 2
            };

            if (type === HAZARD_TYPES.RISING_FLOOD) {
                hazard.x = this.bounds.minX;
                hazard.width = this.bounds.maxX - this.bounds.minX;
                hazard.height = Number(config.initialHeight) || 18;
                hazard.y = this.bounds.maxY - hazard.height;
            }

            this.hazards.push(hazard);
            this.hazardMap.set(id, hazard);
            return hazard;
        }

        removeHazard(id) {
            const key = String(id);
            if (!this.hazardMap.has(key)) return false;

            this.hazardMap.delete(key);
            const idx = this.hazards.findIndex((h) => h.id === key);
            if (idx !== -1) {
                this.hazards.splice(idx, 1);
            }
            return true;
        }

        getHazardById(id) {
            return this.hazardMap.get(String(id)) || null;
        }

        getActiveHazards() {
            const active = [];
            for (let i = 0; i < this.hazards.length; i++) {
                if (this.hazards[i].active) {
                    active.push(this.hazards[i]);
                }
            }
            return active;
        }

        activateHazard(id) {
            const hz = this.getHazardById(id);
            if (!hz) return false;
            hz.active = true;
            return true;
        }

        deactivateHazard(id) {
            const hz = this.getHazardById(id);
            if (!hz) return false;
            hz.active = false;
            return true;
        }

        increaseHazardIntensity(delta = 0.1) {
            this.intensityMultiplier = Math.max(0.5, Math.min(3.0, this.intensityMultiplier + delta));
        }

        resetHazards() {
            this.initializeHazards(this.lastLevelConfig);
        }

        updateHazards(dt, dangerLevel = 0) {
            if (!Number.isFinite(dt) || dt <= 0) return;

            this.animTime += dt;
            const speedScale = this.intensityMultiplier * (1 + Math.max(0, dangerLevel) * 0.45);

            // Spawn periodic falling debris when configured
            if (this.debrisSpawner) {
                this.debrisSpawner.timer -= dt * (1 + dangerLevel * 0.35);
                if (this.debrisSpawner.timer <= 0) {
                    this.debrisSpawner.timer = this.debrisSpawner.interval;
                    this._spawnFallingDebris();
                }
            }

            for (let i = this.hazards.length - 1; i >= 0; i--) {
                const hz = this.hazards[i];
                hz.phase += dt * 3;

                if (hz.type === HAZARD_TYPES.FALLING_DEBRIS) {
                    if (hz.warningTimer > 0) {
                        hz.warningTimer = Math.max(0, hz.warningTimer - dt);
                        if (hz.warningTimer === 0) {
                            hz.active = true;
                        }
                    } else if (hz.remainingDuration !== null) {
                        hz.remainingDuration -= dt;
                        if (hz.remainingDuration <= 0) {
                            this.removeHazard(hz.id);
                            continue;
                        }
                    }
                    continue;
                }

                if (!hz.active) continue;

                if (hz.type === HAZARD_TYPES.RISING_FLOOD) {
                    const targetH = Math.min(hz.maxHeight, 18 + (hz.maxHeight - 18) * Math.max(dangerLevel, 0.05) + hz.riseRate * this.animTime * 0.15);
                    hz.height += (targetH - hz.height) * Math.min(1, dt * 2.5);
                    hz.y = this.bounds.maxY - hz.height;
                    continue;
                }

                if (hz.vx !== 0 || hz.vy !== 0) {
                    hz.x += hz.vx * dt * speedScale;
                    hz.y += hz.vy * dt * speedScale;

                    const b = hz.moveBounds || this.bounds;
                    if (typeof hz.radius === 'number') {
                        if (hz.x - hz.radius < b.minX) {
                            hz.x = b.minX + hz.radius;
                            hz.vx = Math.abs(hz.vx);
                        } else if (hz.x + hz.radius > b.maxX) {
                            hz.x = b.maxX - hz.radius;
                            hz.vx = -Math.abs(hz.vx);
                        }
                        if (hz.y - hz.radius < b.minY) {
                            hz.y = b.minY + hz.radius;
                            hz.vy = Math.abs(hz.vy);
                        } else if (hz.y + hz.radius > b.maxY) {
                            hz.y = b.maxY - hz.radius;
                            hz.vy = -Math.abs(hz.vy);
                        }
                    } else {
                        if (hz.x < b.minX) {
                            hz.x = b.minX;
                            hz.vx = Math.abs(hz.vx);
                        } else if (hz.x + hz.width > b.maxX) {
                            hz.x = b.maxX - hz.width;
                            hz.vx = -Math.abs(hz.vx);
                        }
                        if (hz.y < b.minY) {
                            hz.y = b.minY;
                            hz.vy = Math.abs(hz.vy);
                        } else if (hz.y + hz.height > b.maxY) {
                            hz.y = b.maxY - hz.height;
                            hz.vy = -Math.abs(hz.vy);
                        }
                    }
                }
            }

            this._updateWarningState(dangerLevel);
        }

        _spawnFallingDebris() {
            if (!this.debrisSpawner) return;
            const pad = 90;
            const x = this.bounds.minX + pad + Math.random() * (this.bounds.maxX - this.bounds.minX - pad * 2);
            const y = this.bounds.minY + pad + Math.random() * (this.bounds.maxY - this.bounds.minY - pad * 2);

            const id = `DEBRIS-${this._nextDebrisId++}`;
            this.createHazard({
                id,
                type: HAZARD_TYPES.FALLING_DEBRIS,
                x,
                y,
                radius: this.debrisSpawner.radius,
                active: false,
                warningTimer: this.debrisSpawner.warningDuration,
                duration: this.debrisSpawner.activeDuration
            });
        }

        _updateWarningState(dangerLevel) {
            let hasIncomingDebris = false;
            let hasFloodWarning = false;

            for (let i = 0; i < this.hazards.length; i++) {
                const hz = this.hazards[i];
                if (hz.type === HAZARD_TYPES.FALLING_DEBRIS && hz.warningTimer > 0) {
                    hasIncomingDebris = true;
                }
                if (hz.type === HAZARD_TYPES.RISING_FLOOD && hz.height >= hz.maxHeight * 0.7) {
                    hasFloodWarning = true;
                }
            }

            if (dangerLevel >= 0.8 || (hasFloodWarning && dangerLevel >= 0.65)) {
                this.warningLevel = WARNING_LEVELS.CRITICAL;
                this.warningMessage = hasFloodWarning ? 'CRITICAL: FLOODWATER SURGE' : 'CRITICAL: EXTREME HAZARD';
            } else if (hasIncomingDebris || dangerLevel >= 0.55) {
                this.warningLevel = WARNING_LEVELS.DANGER;
                this.warningMessage = hasIncomingDebris ? 'DANGER: FALLING DEBRIS INBOUND' : 'DANGER: STORM INTENSIFYING';
            } else if (this.hazards.length > 0 && dangerLevel >= 0.25) {
                this.warningLevel = WARNING_LEVELS.WARNING;
                this.warningMessage = 'WARNING: ACTIVE HAZARDS';
            } else {
                this.warningLevel = WARNING_LEVELS.SAFE;
                this.warningMessage = this.hazards.length > 0 ? 'HAZARDS MONITORED' : 'SECTOR CLEAR';
            }
        }

        checkHazardCollision(target, collisionManager) {
            if (!target || !collisionManager) return [];
            const active = this.getActiveHazards();

            if (Array.isArray(target)) {
                const hit = collisionManager.checkPathCollision(target, [], active, this.bounds);
                return hit.collided ? [hit.hitObject] : [];
            }

            return collisionManager.getCollidingObjects(target, active);
        }

        renderHazards(ctx) {
            for (let i = 0; i < this.hazards.length; i++) {
                const hz = this.hazards[i];
                ctx.save();

                if (hz.type === HAZARD_TYPES.RISING_FLOOD) {
                    this._renderRisingFlood(ctx, hz);
                } else if (hz.type === HAZARD_TYPES.WATER_CURRENT) {
                    this._renderWaterCurrent(ctx, hz);
                } else if (hz.type === HAZARD_TYPES.FALLING_DEBRIS) {
                    this._renderFallingDebris(ctx, hz);
                } else if (hz.type === HAZARD_TYPES.MOVING_BARRIER) {
                    this._renderMovingBarrier(ctx, hz);
                } else {
                    this._renderStormZone(ctx, hz);
                }

                ctx.restore();
            }
        }

        _renderRisingFlood(ctx, hz) {
            const grad = ctx.createLinearGradient(0, hz.y, 0, hz.y + hz.height);
            grad.addColorStop(0, 'rgba(14, 165, 233, 0.34)');
            grad.addColorStop(1, 'rgba(3, 105, 161, 0.56)');
            ctx.fillStyle = grad;
            ctx.fillRect(hz.x, hz.y, hz.width, hz.height);

            // Animated waterline wave
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let wx = hz.x; wx <= hz.x + hz.width; wx += 28) {
                const wy = hz.y + Math.sin(wx * 0.04 + this.animTime * 3.5) * 3;
                if (wx === hz.x) ctx.moveTo(wx, wy);
                else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
        }

        _renderWaterCurrent(ctx, hz) {
            const r = hz.radius;
            const grad = ctx.createRadialGradient(hz.x, hz.y, 6, hz.x, hz.y, r);
            grad.addColorStop(0, 'rgba(14, 165, 233, 0.38)');
            grad.addColorStop(1, 'rgba(14, 165, 233, 0.06)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, r, 0, Math.PI * 2);
            ctx.stroke();

            // Direction arrow
            const angle = Math.atan2(hz.vy || 0, hz.vx || 1);
            ctx.translate(hz.x, hz.y);
            ctx.rotate(angle);
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-10, 0);
            ctx.lineTo(10, 0);
            ctx.lineTo(4, -5);
            ctx.moveTo(10, 0);
            ctx.lineTo(4, 5);
            ctx.stroke();
        }

        _renderStormZone(ctx, hz) {
            const pulse = 0.88 + Math.sin(hz.phase) * 0.12;
            const r = hz.radius * pulse;

            const grad = ctx.createRadialGradient(hz.x, hz.y, 4, hz.x, hz.y, r);
            grad.addColorStop(0, 'rgba(239, 68, 68, 0.36)');
            grad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
            ctx.stroke();
        }

        _renderFallingDebris(ctx, hz) {
            if (hz.warningTimer > 0) {
                // Incoming warning reticle
                const blink = 0.45 + 0.55 * Math.abs(Math.sin(this.animTime * 8));
                ctx.strokeStyle = `rgba(245, 158, 11, ${blink})`;
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
                ctx.stroke();

                ctx.setLineDash([]);
                ctx.fillStyle = `rgba(245, 158, 11, ${blink})`;
                ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('!', hz.x, hz.y + 4);
                return;
            }

            // Active impact zone
            ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        _renderMovingBarrier(ctx, hz) {
            ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.fillRect(hz.x, hz.y, hz.width, hz.height);
            ctx.strokeRect(hz.x, hz.y, hz.width, hz.height);
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.HAZARD_TYPES = HAZARD_TYPES;
    global.ShelterNetwork.WARNING_LEVELS = WARNING_LEVELS;
    global.ShelterNetwork.HazardManager = HazardManager;
})(typeof window !== 'undefined' ? window : globalThis);
