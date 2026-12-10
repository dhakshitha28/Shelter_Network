/**
 * G0668 - SHELTER NETWORK
 * Phase 6: Interactive Path Drawing, Validation & Rendering System
 */

(function (global) {
    'use strict';

    class PathManager {
        /**
         * @param {ShelterManager} shelterManager
         * @param {ConnectionManager} connectionManager
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         * @param {CollisionManager} [collisionManager]
         */
        constructor(shelterManager, connectionManager, bounds, collisionManager = null) {
            this.shelterManager = shelterManager;
            this.connectionManager = connectionManager;
            this.collisionManager = collisionManager;
            this.bounds = bounds || { minX: 56, maxX: 1224, minY: 76, maxY: 664 };

            this.minPointSpacing = 12;
            this.isDrawing = false;
            this.activeStartShelterId = null;
            this.activePoints = [];
            this.isActivePathValid = true;
            this.invalidReason = '';
            this.animTime = 0;
            this.rejectedPathFlash = null;
        }

        _isWithinBounds(x, y) {
            return (
                x >= this.bounds.minX &&
                x <= this.bounds.maxX &&
                y >= this.bounds.minY &&
                y <= this.bounds.maxY
            );
        }

        startDrawing(startX, startY) {
            if (!this.shelterManager || !this.connectionManager) return false;

            const startShelter = this.shelterManager.findShelterAt(startX, startY);
            if (!startShelter || !startShelter.canSelect()) {
                return false;
            }

            this.isDrawing = true;
            this.activeStartShelterId = startShelter.id;
            this.activePoints = [{ x: startShelter.x, y: startShelter.y }];
            this.isActivePathValid = true;
            this.invalidReason = '';

            this.connectionManager.startConnection(startShelter.id);
            return true;
        }

        updateDrawing(x, y, levelContext) {
            if (!this.isDrawing || this.activePoints.length === 0) return;

            const lastPt = this.activePoints[this.activePoints.length - 1];
            const dist = Math.hypot(x - lastPt.x, y - lastPt.y);

            if (dist >= this.minPointSpacing) {
                this.activePoints.push({ x, y });
            }

            const check = this._validatePointsGeometry(this.activePoints, levelContext);
            this.isActivePathValid = check.valid;
            this.invalidReason = check.reason || '';
        }

        finishDrawing(endX, endY, levelContext) {
            if (!this.isDrawing) {
                return { success: false, reason: 'NOT CURRENTLY DRAWING' };
            }

            const startId = this.activeStartShelterId;
            const endShelter = this.shelterManager.findShelterAt(endX, endY);

            // If released quickly on the same starting shelter without dragging, preserve click-to-connect start
            if (endShelter && endShelter.id === startId && this.activePoints.length <= 2) {
                this.isDrawing = false;
                this.activePoints = [];
                return { success: false, keptStartSelected: true };
            }

            if (!endShelter) {
                this._triggerRejectedFlash(this.activePoints, 'END PATH ON A DESTINATION SHELTER');
                this.cancelDrawing();
                return { success: false, reason: 'END PATH ON A DESTINATION SHELTER' };
            }

            const finalPoints = this.activePoints.slice();
            finalPoints.push({ x: endShelter.x, y: endShelter.y });

            const validation = this.validatePath(finalPoints, startId, endShelter.id, levelContext);
            if (!validation.valid) {
                if (this.collisionManager && (validation.hitObject || validation.hitPoint)) {
                    this.collisionManager.highlightCollision(validation.hitObject, validation.hitPoint);
                }
                this._triggerRejectedFlash(finalPoints, validation.reason);
                this.cancelDrawing();
                return { success: false, reason: validation.reason };
            }

            const result = this.connectionManager.completeConnection(endShelter.id, levelContext, finalPoints);
            this.isDrawing = false;
            this.activeStartShelterId = null;
            this.activePoints = [];
            this.isActivePathValid = true;
            this.invalidReason = '';

            return result;
        }

        _validatePointsGeometry(points, levelContext) {
            const obstacles = levelContext && Array.isArray(levelContext.obstacles) ? levelContext.obstacles : [];
            const hazards = levelContext && Array.isArray(levelContext.hazards) ? levelContext.hazards : [];

            if (this.collisionManager) {
                const hit = this.collisionManager.checkPathCollision(points, obstacles, hazards, this.bounds);
                if (hit.collided) {
                    return {
                        valid: false,
                        reason: hit.reason,
                        hitObject: hit.hitObject,
                        hitPoint: hit.hitPoint
                    };
                }
                return { valid: true };
            }

            const { ConnectionManager } = global.ShelterNetwork;
            const segIntersectsRect = ConnectionManager.segmentIntersectsRect;
            const segIntersectsCircle = ConnectionManager.segmentIntersectsCircle;

            for (let i = 0; i < points.length; i++) {
                if (!this._isWithinBounds(points[i].x, points[i].y)) {
                    return { valid: false, reason: 'PATH OUT OF BOUNDS' };
                }
            }

            for (let i = 0; i < points.length - 1; i++) {
                const a = points[i];
                const b = points[i + 1];

                for (let j = 0; j < obstacles.length; j++) {
                    if (segIntersectsRect(a.x, a.y, b.x, b.y, obstacles[j])) {
                        return { valid: false, reason: 'PATH BLOCKED BY OBSTACLE' };
                    }
                }

                for (let j = 0; j < hazards.length; j++) {
                    const hz = hazards[j];
                    if (segIntersectsCircle(a.x, a.y, b.x, b.y, hz.x, hz.y, hz.radius)) {
                        return { valid: false, reason: 'PATH ENTERS HAZARD ZONE' };
                    }
                }
            }

            return { valid: true };
        }

        validatePath(points, startId, endId, levelContext) {
            if (!Array.isArray(points) || points.length < 2) {
                return { valid: false, reason: 'PATH TOO SHORT' };
            }
            if (!startId || !endId) {
                return { valid: false, reason: 'INVALID SHELTER ENDPOINTS' };
            }
            if (startId === endId) {
                return { valid: false, reason: 'CANNOT CONNECT SHELTER TO ITSELF' };
            }

            const startShelter = this.shelterManager.getShelterById(startId);
            const endShelter = this.shelterManager.getShelterById(endId);
            if (!startShelter || !endShelter) {
                return { valid: false, reason: 'SHELTER NOT FOUND' };
            }
            if (!startShelter.canSelect() || !endShelter.canSelect()) {
                return { valid: false, reason: 'SHELTER UNAVAILABLE' };
            }
            if (this.connectionManager.isConnected(startId, endId)) {
                return { valid: false, reason: 'DUPLICATE PATH REJECTED' };
            }

            const geomCheck = this._validatePointsGeometry(points, levelContext);
            if (!geomCheck.valid) {
                return geomCheck;
            }

            // Prevent non-adjacent path crossings in multi-path levels (Levels 3-5)
            if (this.collisionManager && levelContext && levelContext.id >= 3) {
                const existing = this.connectionManager.getConnections();
                for (let c = 0; c < existing.length; c++) {
                    const conn = existing[c];
                    if (
                        conn.fromId === startId || conn.toId === startId ||
                        conn.fromId === endId || conn.toId === endId
                    ) {
                        continue;
                    }
                    const cPts = conn.points || [];
                    for (let i = 0; i < points.length - 1; i++) {
                        for (let j = 0; j < cPts.length - 1; j++) {
                            if (this.collisionManager.segmentsIntersect(points[i], points[i + 1], cPts[j], cPts[j + 1])) {
                                return {
                                    valid: false,
                                    reason: 'PATHS CANNOT CROSS',
                                    hitPoint: { x: points[i + 1].x, y: points[i + 1].y }
                                };
                            }
                        }
                    }
                }
            }

            return { valid: true };
        }

        _triggerRejectedFlash(points, reason) {
            if (Array.isArray(points) && points.length >= 2) {
                this.rejectedPathFlash = {
                    points: points.map((p) => ({ x: p.x, y: p.y })),
                    alpha: 1.0
                };
            }
            if (this.connectionManager && reason) {
                this.connectionManager._setFeedback(reason, 1.8);
            }
        }

        cancelDrawing() {
            this.isDrawing = false;
            this.activeStartShelterId = null;
            this.activePoints = [];
            this.isActivePathValid = true;
            this.invalidReason = '';
            if (this.connectionManager) {
                this.connectionManager.cancelConnection();
            }
        }

        removePath(connectionId) {
            return this.connectionManager ? this.connectionManager.removeConnection(connectionId) : false;
        }

        resetPaths() {
            this.isDrawing = false;
            this.activeStartShelterId = null;
            this.activePoints = [];
            this.isActivePathValid = true;
            this.invalidReason = '';
            this.rejectedPathFlash = null;
            if (this.connectionManager) {
                this.connectionManager.resetConnections();
            }
        }

        update(dt) {
            this.animTime += dt;
            if (this.rejectedPathFlash) {
                this.rejectedPathFlash.alpha -= dt * 1.5;
                if (this.rejectedPathFlash.alpha <= 0) {
                    this.rejectedPathFlash = null;
                }
            }
        }

        renderPath(ctx) {
            // Render rejected path warning flash
            if (this.rejectedPathFlash && this.rejectedPathFlash.points.length >= 2) {
                const pts = this.rejectedPathFlash.points;
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.strokeStyle = `rgba(239, 68, 68, ${this.rejectedPathFlash.alpha})`;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) {
                    ctx.lineTo(pts[i].x, pts[i].y);
                }
                ctx.stroke();
                ctx.restore();
            }

            // Render active drawn path preview
            if (!this.isDrawing || this.activePoints.length < 2) return;

            const pts = this.activePoints;
            const strokeColor = this.isActivePathValid ? '#38bdf8' : '#ef4444';
            const glowColor = this.isActivePathValid
                ? 'rgba(56, 189, 248, 0.25)'
                : 'rgba(239, 68, 68, 0.28)';

            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Active glow
            ctx.strokeStyle = glowColor;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.stroke();

            // Animated core line
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 3.5;
            ctx.setLineDash([10, 6]);
            ctx.lineDashOffset = -this.animTime * 42;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.stroke();

            // Direction indicator arrow at tip
            const prev = pts[pts.length - 2];
            const tip = pts[pts.length - 1];
            const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
            ctx.setLineDash([]);
            ctx.translate(tip.x, tip.y);
            ctx.rotate(angle);
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.moveTo(8, 0);
            ctx.lineTo(-5, -5);
            ctx.lineTo(-5, 5);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.PathManager = PathManager;
})(typeof window !== 'undefined' ? window : globalThis);
