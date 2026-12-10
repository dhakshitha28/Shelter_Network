/**
 * G0668 - SHELTER NETWORK
 * Phase 5: Shelter Connection Mechanic & Network Validation
 */

(function (global) {
    'use strict';

    function segmentIntersectsRect(x1, y1, x2, y2, rect) {
        const minX = rect.x;
        const maxX = rect.x + rect.width;
        const minY = rect.y;
        const maxY = rect.y + rect.height;

        let t0 = 0;
        let t1 = 1;
        const dx = x2 - x1;
        const dy = y2 - y1;

        const p = [-dx, dx, -dy, dy];
        const q = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];

        for (let i = 0; i < 4; i++) {
            if (p[i] === 0) {
                if (q[i] < 0) return false;
            } else {
                const t = q[i] / p[i];
                if (p[i] < 0) {
                    if (t > t1) return false;
                    if (t > t0) t0 = t;
                } else {
                    if (t < t0) return false;
                    if (t < t1) t1 = t;
                }
            }
        }
        return t0 <= t1;
    }

    function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, radius) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq === 0) {
            return Math.hypot(cx - x1, cy - y1) <= radius;
        }
        let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        const closestX = x1 + t * dx;
        const closestY = y1 + t * dy;
        const distSq = (cx - closestX) * (cx - closestX) + (cy - closestY) * (cy - closestY);
        return distSq <= radius * radius;
    }

    class ConnectionManager {
        /**
         * @param {ShelterManager} shelterManager
         * @param {CollisionManager} [collisionManager]
         */
        constructor(shelterManager, collisionManager = null) {
            this.shelterManager = shelterManager;
            this.collisionManager = collisionManager;
            this.connections = [];
            this.activeStartShelterId = null;
            this._nextId = 1;
            this.animTime = 0;
            this.invalidFeedback = null;
            this.statusMessage = '';
            this.statusTimer = 0;
        }

        _generateId() {
            const id = `CONN-${String(this._nextId).padStart(3, '0')}`;
            this._nextId += 1;
            return id;
        }

        _setFeedback(message, duration = 1.6) {
            this.statusMessage = message;
            this.statusTimer = duration;
        }

        startConnection(shelterId) {
            if (!this.shelterManager || !shelterId) return false;

            const shelter = this.shelterManager.getShelterById(shelterId);
            if (!shelter || !shelter.canSelect()) {
                this._setFeedback('SHELTER UNAVAILABLE');
                return false;
            }

            if (this.activeStartShelterId && this.activeStartShelterId !== shelter.id) {
                this.shelterManager.deselectShelter(this.activeStartShelterId);
            }

            this.activeStartShelterId = shelter.id;
            this.shelterManager.selectShelter(shelter.id);
            this._setFeedback(`LINKING FROM ${shelter.label.toUpperCase()}...`, 2.0);
            return true;
        }

        validateConnection(fromId, toId, levelContext, customPoints = null) {
            if (!this.shelterManager) {
                return { valid: false, reason: 'SHELTER SYSTEM UNAVAILABLE' };
            }
            if (!fromId || !toId) {
                return { valid: false, reason: 'INVALID SHELTER SELECTION' };
            }
            if (fromId === toId) {
                return { valid: false, reason: 'CANNOT CONNECT SHELTER TO ITSELF' };
            }

            const fromShelter = this.shelterManager.getShelterById(fromId);
            const toShelter = this.shelterManager.getShelterById(toId);
            if (!fromShelter || !toShelter) {
                return { valid: false, reason: 'SHELTER NOT FOUND' };
            }
            if (!fromShelter.canSelect() || !toShelter.canSelect()) {
                return { valid: false, reason: 'SHELTER DAMAGED OR UNAVAILABLE' };
            }
            if (this.isConnected(fromId, toId)) {
                return { valid: false, reason: 'CONNECTION ALREADY EXISTS' };
            }

            // If customPoints are not supplied, validate straight-line route
            if (!Array.isArray(customPoints) || customPoints.length < 2) {
                const obstacles = levelContext && Array.isArray(levelContext.obstacles) ? levelContext.obstacles : [];
                const hazards = levelContext && Array.isArray(levelContext.hazards) ? levelContext.hazards : [];

                if (this.collisionManager) {
                    const hit = this.collisionManager.checkPathCollision(
                        [{ x: fromShelter.x, y: fromShelter.y }, { x: toShelter.x, y: toShelter.y }],
                        obstacles,
                        hazards
                    );
                    if (hit.collided) {
                        return { valid: false, reason: hit.reason, hitObject: hit.hitObject, hitPoint: hit.hitPoint };
                    }
                } else {
                    for (let i = 0; i < obstacles.length; i++) {
                        if (segmentIntersectsRect(fromShelter.x, fromShelter.y, toShelter.x, toShelter.y, obstacles[i])) {
                            return { valid: false, reason: 'ROUTE BLOCKED BY OBSTACLE' };
                        }
                    }
                    for (let i = 0; i < hazards.length; i++) {
                        const hz = hazards[i];
                        if (segmentIntersectsCircle(fromShelter.x, fromShelter.y, toShelter.x, toShelter.y, hz.x, hz.y, hz.radius)) {
                            return { valid: false, reason: 'HAZARD ZONE IN PATH' };
                        }
                    }
                }
            }

            return { valid: true };
        }

        completeConnection(destinationShelterId, levelContext, customPoints = null) {
            if (!this.activeStartShelterId) {
                return { success: false, reason: 'NO STARTING SHELTER SELECTED' };
            }

            const fromId = this.activeStartShelterId;
            const toId = destinationShelterId;
            const validation = this.validateConnection(fromId, toId, levelContext, customPoints);

            const fromShelter = this.shelterManager.getShelterById(fromId);
            const toShelter = this.shelterManager.getShelterById(toId);

            if (!validation.valid) {
                if (fromShelter && toShelter) {
                    this.invalidFeedback = {
                        x1: fromShelter.x,
                        y1: fromShelter.y,
                        x2: toShelter.x,
                        y2: toShelter.y,
                        alpha: 1,
                        reason: validation.reason
                    };
                }
                this._setFeedback(validation.reason || 'INVALID CONNECTION', 1.8);
                this.cancelConnection();
                return { success: false, reason: validation.reason };
            }

            const savedPoints = Array.isArray(customPoints) && customPoints.length >= 2
                ? customPoints.map((pt) => ({ x: pt.x, y: pt.y }))
                : [{ x: fromShelter.x, y: fromShelter.y }, { x: toShelter.x, y: toShelter.y }];

            const connection = {
                id: this._generateId(),
                fromId,
                toId,
                points: savedPoints,
                glowTimer: 1.0
            };

            this.connections.push(connection);
            this.cancelConnection();
            this._recomputeNetworkConnectivity();
            this._setFeedback(`LINK ESTABLISHED: ${fromShelter.label.toUpperCase()} → ${toShelter.label.toUpperCase()}`, 1.8);

            return { success: true, connection };
        }

        cancelConnection() {
            if (this.activeStartShelterId && this.shelterManager) {
                this.shelterManager.deselectShelter(this.activeStartShelterId);
            }
            this.activeStartShelterId = null;
        }

        removeConnection(connectionId) {
            const idx = this.connections.findIndex((c) => c.id === connectionId);
            if (idx === -1) return false;
            this.connections.splice(idx, 1);
            this._recomputeNetworkConnectivity();
            return true;
        }

        getConnections() {
            return this.connections;
        }

        getConnectionCount() {
            return this.connections.length;
        }

        isConnected(shelterAId, shelterBId) {
            if (!shelterAId) return false;
            if (!shelterBId) {
                return this.connections.some((c) => c.fromId === shelterAId || c.toId === shelterAId);
            }
            return this.connections.some(
                (c) =>
                    (c.fromId === shelterAId && c.toId === shelterBId) ||
                    (c.fromId === shelterBId && c.toId === shelterAId)
            );
        }

        _recomputeNetworkConnectivity() {
            if (!this.shelterManager) return;
            const shelters = this.shelterManager.getAllShelters();

            const adjacency = new Map();
            for (let i = 0; i < shelters.length; i++) {
                const s = shelters[i];
                s.isConnected = s.role === 'source';
                adjacency.set(s.id, []);
            }

            for (let i = 0; i < this.connections.length; i++) {
                const c = this.connections[i];
                if (adjacency.has(c.fromId) && adjacency.has(c.toId)) {
                    adjacency.get(c.fromId).push(c.toId);
                    adjacency.get(c.toId).push(c.fromId);
                }
            }

            // BFS from all source shelters so network reachability updates cleanly
            const queue = [];
            for (let i = 0; i < shelters.length; i++) {
                if (shelters[i].role === 'source') {
                    queue.push(shelters[i].id);
                }
            }

            while (queue.length > 0) {
                const currentId = queue.shift();
                const neighbors = adjacency.get(currentId) || [];
                for (let i = 0; i < neighbors.length; i++) {
                    const neighbor = this.shelterManager.getShelterById(neighbors[i]);
                    if (neighbor && !neighbor.isConnected && !neighbor.isDamaged) {
                        neighbor.isConnected = true;
                        queue.push(neighbor.id);
                    }
                }
            }
        }

        getDisconnectedTargets() {
            if (!this.shelterManager) return [];
            return this.shelterManager
                .getAllShelters()
                .filter((s) => s.isTarget && !s.isConnected && !s.isDamaged);
        }

        areObjectivesComplete(levelContext) {
            if (!levelContext || !this.shelterManager) return false;
            const required = (levelContext.objectives && levelContext.objectives.requiredConnections) || 1;
            const disconnectedTargets = this.getDisconnectedTargets();
            return this.connections.length >= required && disconnectedTargets.length === 0;
        }

        resetConnections() {
            this.cancelConnection();
            this.connections.length = 0;
            this.invalidFeedback = null;
            this.statusMessage = '';
            this.statusTimer = 0;
            this._recomputeNetworkConnectivity();
        }

        update(dt) {
            this.animTime += dt;

            for (let i = 0; i < this.connections.length; i++) {
                if (this.connections[i].glowTimer > 0) {
                    this.connections[i].glowTimer = Math.max(0, this.connections[i].glowTimer - dt * 1.4);
                }
            }

            if (this.invalidFeedback) {
                this.invalidFeedback.alpha -= dt * 1.3;
                if (this.invalidFeedback.alpha <= 0) {
                    this.invalidFeedback = null;
                }
            }

            if (this.statusTimer > 0) {
                this.statusTimer = Math.max(0, this.statusTimer - dt);
                if (this.statusTimer === 0) {
                    this.statusMessage = '';
                }
            }
        }

        render(ctx, pointerPos, levelContext) {
            if (!this.shelterManager) return;

            // Render established connections
            for (let i = 0; i < this.connections.length; i++) {
                const conn = this.connections[i];
                const from = this.shelterManager.getShelterById(conn.fromId);
                const to = this.shelterManager.getShelterById(conn.toId);
                if (!from || !to) continue;

                const pts = Array.isArray(conn.points) && conn.points.length >= 2
                    ? conn.points
                    : [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];

                const glowBoost = conn.glowTimer > 0 ? conn.glowTimer * 6 : 0;

                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                // Outer activation glow
                ctx.strokeStyle = `rgba(34, 197, 94, ${0.22 + conn.glowTimer * 0.4})`;
                ctx.lineWidth = 8 + glowBoost;
                this._tracePolyline(ctx, pts);
                ctx.stroke();

                // Core network line
                ctx.strokeStyle = '#22c55e';
                ctx.lineWidth = 3;
                this._tracePolyline(ctx, pts);
                ctx.stroke();

                // Animated signal pulse along the polyline
                const t = (this.animTime * 0.55 + i * 0.25) % 1;
                const pulsePos = this._samplePolyline(pts, t);
                ctx.fillStyle = '#e2e8f0';
                ctx.beginPath();
                ctx.arc(pulsePos.x, pulsePos.y, 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // Render active connection preview line
            if (this.activeStartShelterId && pointerPos) {
                const startShelter = this.shelterManager.getShelterById(this.activeStartShelterId);
                if (startShelter) {
                    const hovered = this.shelterManager.findShelterAt(pointerPos.x, pointerPos.y);
                    const targetX = hovered ? hovered.x : pointerPos.x;
                    const targetY = hovered ? hovered.y : pointerPos.y;

                    let previewValid = true;
                    if (hovered && hovered.id !== startShelter.id) {
                        previewValid = this.validateConnection(startShelter.id, hovered.id, levelContext).valid;
                    }

                    ctx.save();
                    ctx.strokeStyle = previewValid ? 'rgba(56, 189, 248, 0.85)' : 'rgba(239, 68, 68, 0.9)';
                    ctx.lineWidth = 2.5;
                    ctx.setLineDash([8, 6]);
                    ctx.lineDashOffset = -this.animTime * 35;
                    ctx.beginPath();
                    ctx.moveTo(startShelter.x, startShelter.y);
                    ctx.lineTo(targetX, targetY);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // Render invalid connection flash
            if (this.invalidFeedback) {
                const fb = this.invalidFeedback;
                ctx.save();
                ctx.strokeStyle = `rgba(239, 68, 68, ${fb.alpha})`;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(fb.x1, fb.y1);
                ctx.lineTo(fb.x2, fb.y2);
                ctx.stroke();
                ctx.restore();
            }
        }
        _tracePolyline(ctx, points) {
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i].x, points[i].y);
            }
        }

        _samplePolyline(points, t) {
            if (points.length === 2) {
                return {
                    x: points[0].x + (points[1].x - points[0].x) * t,
                    y: points[0].y + (points[1].y - points[0].y) * t
                };
            }
            const segIdx = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
            const localT = t * (points.length - 1) - segIdx;
            const a = points[segIdx];
            const b = points[segIdx + 1];
            return {
                x: a.x + (b.x - a.x) * localT,
                y: a.y + (b.y - a.y) * localT
            };
        }
    }

    ConnectionManager.segmentIntersectsRect = segmentIntersectsRect;
    ConnectionManager.segmentIntersectsCircle = segmentIntersectsCircle;

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.ConnectionManager = ConnectionManager;
})(typeof window !== 'undefined' ? window : globalThis);
