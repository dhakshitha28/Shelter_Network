/**
 * G0668 - SHELTER NETWORK
 * Phase 3: Player Control, Movement, Mouse Interaction & Visual Representation
 */

(function (global) {
    'use strict';

    class Player {
        /**
         * @param {Object} options
         */
        constructor(options = {}) {
            this.x = options.x || 200;
            this.y = options.y || 360;
            this.vx = 0;
            this.vy = 0;
            this.radius = options.radius || 15;
            this.speed = options.speed || 260;
            this.angle = 0;
            this.isMoving = false;
            this.animTime = 0;

            this.bounds = {
                minX: 56,
                maxX: 1224,
                minY: 76,
                maxY: 664
            };

            this.hoveredShelterId = null;
            this.selectedShelterIds = new Set();
            this.clickPulses = [];
            this._boundsRect = { x: 0, y: 0, radius: this.radius, left: 0, right: 0, top: 0, bottom: 0 };
        }

        /**
         * Initialize / reset player state for a specific level configuration.
         * @param {Object} level
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         */
        resetForLevel(level, bounds) {
            if (bounds) {
                this.bounds.minX = bounds.minX;
                this.bounds.maxX = bounds.maxX;
                this.bounds.minY = bounds.minY;
                this.bounds.maxY = bounds.maxY;
            }

            const sourceShelter = level && Array.isArray(level.shelters)
                ? (level.shelters.find((s) => s.role === 'source') || level.shelters[0])
                : null;

            this.x = sourceShelter ? sourceShelter.x : 200;
            this.y = sourceShelter ? sourceShelter.y : 360;
            this.vx = 0;
            this.vy = 0;
            this.angle = 0;
            this.isMoving = false;
            this.hoveredShelterId = null;
            this.selectedShelterIds.clear();
            this.clickPulses.length = 0;
            this.clampToBounds();
        }

        /**
         * Update player movement, mouse interaction, and animations.
         * @param {number} dt
         * @param {InputManager} inputManager
         * @param {Object} level
         * @param {ShelterManager} [shelterManager]
         * @param {ConnectionManager} [connectionManager]
         * @param {PathManager} [pathManager]
         */
        update(dt, inputManager, level, shelterManager, connectionManager, pathManager, collisionManager, challengeManager, scoreManager, audioManager) {
            if (!inputManager) return;

            this.animTime += dt;
            this._updateMovement(dt, inputManager, level, collisionManager);
            this._updateMouseInteraction(inputManager, level, shelterManager, connectionManager, pathManager, challengeManager, scoreManager, audioManager);
            this._updateClickPulses(dt);
        }

        _updateMovement(dt, inputManager, level, collisionManager) {
            let moveX = 0;
            let moveY = 0;

            if (inputManager.isKeyPressed('KeyW') || inputManager.isKeyPressed('ArrowUp')) {
                moveY -= 1;
            }
            if (inputManager.isKeyPressed('KeyS') || inputManager.isKeyPressed('ArrowDown')) {
                moveY += 1;
            }
            if (inputManager.isKeyPressed('KeyA') || inputManager.isKeyPressed('ArrowLeft')) {
                moveX -= 1;
            }
            if (inputManager.isKeyPressed('KeyD') || inputManager.isKeyPressed('ArrowRight')) {
                moveX += 1;
            }

            if (moveX !== 0 || moveY !== 0) {
                const len = Math.hypot(moveX, moveY);
                const dirX = moveX / len;
                const dirY = moveY / len;

                this.vx = dirX * this.speed;
                this.vy = dirY * this.speed;
                this.isMoving = true;

                const nextX = this.x + this.vx * dt;
                const nextY = this.y + this.vy * dt;

                // Axis-separated movement validation for smooth obstacle sliding
                if (this.validatePosition(nextX, this.y, level, collisionManager)) {
                    this.x = nextX;
                }
                if (this.validatePosition(this.x, nextY, level, collisionManager)) {
                    this.y = nextY;
                }
                this.clampToBounds();
                this.angle = Math.atan2(dirY, dirX);
            } else {
                this.vx = 0;
                this.vy = 0;
                this.isMoving = false;

                const mouse = inputManager.getMousePosition();
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                if (dx * dx + dy * dy > 4) {
                    this.angle = Math.atan2(dy, dx);
                }
            }
        }

        _recordAttemptOutcome(result, level, challengeManager, scoreManager, audioManager) {
            if (!result) return;
            if (challengeManager) {
                challengeManager.recordConnectionAttempt(Boolean(result.success), result.reason);
            }
            if (scoreManager) {
                if (result.success && result.connection) {
                    scoreManager.recordConnectionSuccess(result.connection.id, level);
                } else if (!result.success) {
                    scoreManager.recordConnectionPenalty(result.reason);
                }
            }
            if (audioManager) {
                audioManager.playSound(result.success ? 'connect_success' : 'connect_fail');
            }
        }

        _handleShelterActivation(shelterId, level, shelterManager, connectionManager, challengeManager, scoreManager, audioManager) {
            if (connectionManager) {
                if (!connectionManager.activeStartShelterId) {
                    const started = connectionManager.startConnection(shelterId);
                    if (started && audioManager) audioManager.playSound('shelter_select');
                    return started;
                }
                if (connectionManager.activeStartShelterId === shelterId) {
                    connectionManager.cancelConnection();
                    if (audioManager) audioManager.playSound('shelter_deselect');
                    return false;
                }
                const result = connectionManager.completeConnection(shelterId, level);
                this._recordAttemptOutcome(result, level, challengeManager, scoreManager, audioManager);
                return Boolean(result && result.success);
            }

            if (shelterManager) {
                const valid = shelterManager.toggleShelterSelection(shelterId);
                if (valid) {
                    this.toggleShelterSelection(shelterId);
                }
                return valid;
            }

            this.toggleShelterSelection(shelterId);
            return true;
        }

        _updateMouseInteraction(inputManager, level, shelterManager, connectionManager, pathManager, challengeManager, scoreManager, audioManager) {
            const mouse = inputManager.getMousePosition();
            const pointer = inputManager.getPointer();
            const shelters = shelterManager
                ? shelterManager.getAllShelters()
                : (level && Array.isArray(level.shelters) ? level.shelters : []);

            this.hoveredShelterId = null;
            if (shelterManager) {
                const hovered = shelterManager.findShelterAt(mouse.x, mouse.y);
                if (hovered) {
                    this.hoveredShelterId = hovered.id;
                }
            } else {
                const hitRadiusSq = 30 * 30;
                for (let i = 0; i < shelters.length; i++) {
                    const s = shelters[i];
                    const dx = mouse.x - s.x;
                    const dy = mouse.y - s.y;
                    if (dx * dx + dy * dy <= hitRadiusSq) {
                        this.hoveredShelterId = s.id;
                        break;
                    }
                }
            }

            if (pathManager) {
                if (pointer.justPressed) {
                    let validHit = false;
                    if (connectionManager && connectionManager.activeStartShelterId && !pathManager.isDrawing) {
                        if (this.hoveredShelterId) {
                            validHit = this._handleShelterActivation(
                                this.hoveredShelterId,
                                level,
                                shelterManager,
                                connectionManager,
                                challengeManager,
                                scoreManager,
                                audioManager
                            );
                        } else {
                            connectionManager.cancelConnection();
                            if (audioManager) audioManager.playSound('shelter_deselect');
                        }
                    } else if (this.hoveredShelterId) {
                        validHit = pathManager.startDrawing(mouse.x, mouse.y);
                        if (validHit && audioManager) audioManager.playSound('path_start');
                    }
                    this._spawnClickPulse(mouse.x, mouse.y, validHit);
                }

                if (pointer.isDown && pathManager.isDrawing) {
                    pathManager.updateDrawing(mouse.x, mouse.y, level);
                }

                if (pointer.justReleased && pathManager.isDrawing) {
                    const res = pathManager.finishDrawing(mouse.x, mouse.y, level);
                    if (res && !res.keptStartSelected) {
                        this._recordAttemptOutcome(res, level, challengeManager, scoreManager, audioManager);
                    }
                    if (res && res.success) {
                        this._spawnClickPulse(mouse.x, mouse.y, true);
                    }
                }
            } else if (pointer.justPressed) {
                let validHit = false;
                if (this.hoveredShelterId) {
                    validHit = this._handleShelterActivation(
                        this.hoveredShelterId,
                        level,
                        shelterManager,
                        connectionManager,
                        challengeManager,
                        scoreManager,
                        audioManager
                    );
                } else if (connectionManager && connectionManager.activeStartShelterId) {
                    connectionManager.cancelConnection();
                }
                this._spawnClickPulse(mouse.x, mouse.y, validHit);
            }

            if (inputManager.wasKeyJustPressed('Space') || inputManager.wasKeyJustPressed('Enter')) {
                const nearest = this._findNearestShelter(shelters, 56);
                if (nearest) {
                    const valid = this._handleShelterActivation(
                        nearest.id,
                        level,
                        shelterManager,
                        connectionManager,
                        challengeManager,
                        scoreManager,
                        audioManager
                    );
                    this._spawnClickPulse(nearest.x, nearest.y, valid);
                }
            }
        }

        _findNearestShelter(shelters, maxDistance) {
            let best = null;
            let bestDistSq = maxDistance * maxDistance;

            for (let i = 0; i < shelters.length; i++) {
                const s = shelters[i];
                const dx = s.x - this.x;
                const dy = s.y - this.y;
                const distSq = dx * dx + dy * dy;
                if (distSq <= bestDistSq) {
                    bestDistSq = distSq;
                    best = s;
                }
            }
            return best;
        }

        toggleShelterSelection(shelterId) {
            if (!shelterId) return;
            if (this.selectedShelterIds.has(shelterId)) {
                this.selectedShelterIds.delete(shelterId);
            } else {
                this.selectedShelterIds.add(shelterId);
            }
        }

        _spawnClickPulse(x, y, isTargetHit) {
            this.clickPulses.push({
                x,
                y,
                radius: 6,
                maxRadius: isTargetHit ? 38 : 24,
                alpha: 0.9,
                isTargetHit
            });
        }

        _updateClickPulses(dt) {
            for (let i = this.clickPulses.length - 1; i >= 0; i--) {
                const pulse = this.clickPulses[i];
                pulse.radius += (pulse.isTargetHit ? 95 : 70) * dt;
                pulse.alpha -= 2.2 * dt;
                if (pulse.alpha <= 0 || pulse.radius >= pulse.maxRadius) {
                    this.clickPulses.splice(i, 1);
                }
            }
        }

        /**
         * Collision & boundary validation for player movement.
         * @param {number} nextX
         * @param {number} nextY
         * @param {Object} level
         * @param {CollisionManager} [collisionManager]
         * @returns {boolean}
         */
        validatePosition(nextX, nextY, level, collisionManager) {
            if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) return false;

            if (collisionManager && level && Array.isArray(level.obstacles)) {
                const probe = { x: nextX, y: nextY, radius: this.radius };
                for (let i = 0; i < level.obstacles.length; i++) {
                    if (collisionManager.checkCircleRectangleCollision(probe, level.obstacles[i])) {
                        return false;
                    }
                }
            }
            return true;
        }

        clampToBounds() {
            const minX = this.bounds.minX + this.radius;
            const maxX = this.bounds.maxX - this.radius;
            const minY = this.bounds.minY + this.radius;
            const maxY = this.bounds.maxY - this.radius;

            if (this.x < minX) this.x = minX;
            if (this.x > maxX) this.x = maxX;
            if (this.y < minY) this.y = minY;
            if (this.y > maxY) this.y = maxY;
        }

        getBounds() {
            this._boundsRect.x = this.x;
            this._boundsRect.y = this.y;
            this._boundsRect.radius = this.radius;
            this._boundsRect.left = this.x - this.radius;
            this._boundsRect.right = this.x + this.radius;
            this._boundsRect.top = this.y - this.radius;
            this._boundsRect.bottom = this.y + this.radius;
            return this._boundsRect;
        }

        /**
         * Render hover/selection rings around shelters.
         * @param {CanvasRenderingContext2D} ctx
         * @param {Array<Object>} shelters
         */
        renderShelterFeedback(ctx, shelters) {
            if (!Array.isArray(shelters)) return;

            for (let i = 0; i < shelters.length; i++) {
                const s = shelters[i];
                const isSelected = this.selectedShelterIds.has(s.id);
                const isHovered = this.hoveredShelterId === s.id;

                if (!isSelected && !isHovered) continue;

                ctx.save();
                ctx.strokeStyle = isSelected ? '#22c55e' : '#38bdf8';
                ctx.lineWidth = isSelected ? 2.5 : 1.5;
                ctx.setLineDash(isSelected ? [] : [4, 4]);
                ctx.beginPath();
                ctx.arc(s.x, s.y, isSelected ? 32 : 29, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }

        /**
         * Render the player unit and click feedback pulses.
         * @param {CanvasRenderingContext2D} ctx
         */
        render(ctx) {
            // Render click feedback ripples
            for (let i = 0; i < this.clickPulses.length; i++) {
                const p = this.clickPulses[i];
                ctx.save();
                ctx.strokeStyle = p.isTargetHit
                    ? `rgba(34, 197, 94, ${p.alpha})`
                    : `rgba(56, 189, 248, ${p.alpha})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Render player unit
            const pulse = 1 + Math.sin(this.animTime * 5) * (this.isMoving ? 0.08 : 0.04);

            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);

            // Movement thruster glow when moving
            if (this.isMoving) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
                ctx.beginPath();
                ctx.moveTo(-this.radius - 2, -5);
                ctx.lineTo(-this.radius - 13 * pulse, 0);
                ctx.lineTo(-this.radius - 2, 5);
                ctx.closePath();
                ctx.fill();
            }

            // Outer tactical ring
            ctx.strokeStyle = this.isMoving ? '#38bdf8' : 'rgba(56, 189, 248, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, this.radius * pulse, 0, Math.PI * 2);
            ctx.stroke();

            // Directional unit body (survival courier chevron)
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(this.radius - 2, 0);
            ctx.lineTo(-this.radius * 0.65, -this.radius * 0.65);
            ctx.lineTo(-this.radius * 0.35, 0);
            ctx.lineTo(-this.radius * 0.65, this.radius * 0.65);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Center core dot
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.Player = Player;
})(typeof window !== 'undefined' ? window : globalThis);
