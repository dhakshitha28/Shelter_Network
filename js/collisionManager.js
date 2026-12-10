/**
 * G0668 - SHELTER NETWORK
 * Phase 7: Reusable Collision Detection Engine & Visual Feedback
 */

(function (global) {
    'use strict';

    class CollisionManager {
        /**
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         */
        constructor(bounds) {
            this.bounds = bounds || { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
            this.highlights = [];
        }

        _normalizeRect(rect) {
            if (rect.left !== undefined && rect.right !== undefined && rect.top !== undefined && rect.bottom !== undefined) {
                return rect;
            }
            return {
                left: rect.x,
                right: rect.x + rect.width,
                top: rect.y,
                bottom: rect.y + rect.height
            };
        }

        checkRectangleCollision(rectA, rectB) {
            if (!rectA || !rectB) return false;
            const a = this._normalizeRect(rectA);
            const b = this._normalizeRect(rectB);
            return (
                a.left < b.right &&
                a.right > b.left &&
                a.top < b.bottom &&
                a.bottom > b.top
            );
        }

        checkCircleCollision(circleA, circleB) {
            if (!circleA || !circleB) return false;
            const dx = circleB.x - circleA.x;
            const dy = circleB.y - circleA.y;
            const rSum = (circleA.radius || 0) + (circleB.radius || 0);
            return dx * dx + dy * dy <= rSum * rSum;
        }

        checkCircleRectangleCollision(circle, rect) {
            if (!circle || !rect) return false;
            const r = this._normalizeRect(rect);
            const closestX = Math.max(r.left, Math.min(circle.x, r.right));
            const closestY = Math.max(r.top, Math.min(circle.y, r.bottom));
            const dx = circle.x - closestX;
            const dy = circle.y - closestY;
            const rad = circle.radius || 0;
            return dx * dx + dy * dy <= rad * rad;
        }

        checkCollision(entityA, entityB) {
            if (!entityA || !entityB) return false;
            const aIsCircle = typeof entityA.radius === 'number';
            const bIsCircle = typeof entityB.radius === 'number';

            if (aIsCircle && bIsCircle) {
                return this.checkCircleCollision(entityA, entityB);
            }
            if (aIsCircle && !bIsCircle) {
                return this.checkCircleRectangleCollision(entityA, entityB);
            }
            if (!aIsCircle && bIsCircle) {
                return this.checkCircleRectangleCollision(entityB, entityA);
            }
            return this.checkRectangleCollision(entityA, entityB);
        }

        checkPointCollision(px, py, target) {
            if (!target) return false;
            if (typeof target.containsPoint === 'function') {
                return target.containsPoint(px, py);
            }
            if (typeof target.radius === 'number') {
                const dx = px - target.x;
                const dy = py - target.y;
                return dx * dx + dy * dy <= target.radius * target.radius;
            }
            const r = this._normalizeRect(target);
            return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
        }

        checkLineCollision(x1, y1, x2, y2, obstacle) {
            if (!obstacle) return false;
            if (typeof obstacle.radius === 'number') {
                return this._segmentIntersectsCircle(x1, y1, x2, y2, obstacle.x, obstacle.y, obstacle.radius);
            }
            return this._segmentIntersectsRect(x1, y1, x2, y2, obstacle);
        }

        _segmentIntersectsRect(x1, y1, x2, y2, rect) {
            const r = this._normalizeRect(rect);
            let t0 = 0;
            let t1 = 1;
            const dx = x2 - x1;
            const dy = y2 - y1;

            const p = [-dx, dx, -dy, dy];
            const q = [x1 - r.left, r.right - x1, y1 - r.top, r.bottom - y1];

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

        _segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, radius) {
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

        segmentsIntersect(a1, a2, b1, b2) {
            const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
            const d1 = cross(b1, b2, a1);
            const d2 = cross(b1, b2, a2);
            const d3 = cross(a1, a2, b1);
            const d4 = cross(a1, a2, b2);

            return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
                   ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
        }

        checkBoundaryCollision(entity, customBounds) {
            const b = customBounds || this.bounds;
            if (!entity || !b) return false;

            if (typeof entity.radius === 'number') {
                return (
                    entity.x - entity.radius < b.minX ||
                    entity.x + entity.radius > b.maxX ||
                    entity.y - entity.radius < b.minY ||
                    entity.y + entity.radius > b.maxY
                );
            }
            if (typeof entity.width === 'number' && typeof entity.height === 'number') {
                const r = this._normalizeRect(entity);
                return r.left < b.minX || r.right > b.maxX || r.top < b.minY || r.bottom > b.maxY;
            }
            return entity.x < b.minX || entity.x > b.maxX || entity.y < b.minY || entity.y > b.maxY;
        }

        checkPathCollision(points, obstacles = [], hazards = [], customBounds = null) {
            if (!Array.isArray(points) || points.length < 2) {
                return { collided: false };
            }

            const b = customBounds || this.bounds;
            for (let i = 0; i < points.length; i++) {
                if (this.checkBoundaryCollision(points[i], b)) {
                    return {
                        collided: true,
                        reason: 'PATH OUT OF BOUNDS',
                        hitObject: null,
                        hitPoint: { x: points[i].x, y: points[i].y }
                    };
                }
            }

            for (let i = 0; i < points.length - 1; i++) {
                const p1 = points[i];
                const p2 = points[i + 1];

                for (let j = 0; j < obstacles.length; j++) {
                    if (this._segmentIntersectsRect(p1.x, p1.y, p2.x, p2.y, obstacles[j])) {
                        return {
                            collided: true,
                            reason: 'PATH BLOCKED BY OBSTACLE',
                            hitObject: obstacles[j],
                            hitPoint: { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 }
                        };
                    }
                }

                for (let j = 0; j < hazards.length; j++) {
                    const hz = hazards[j];
                    const hit = typeof hz.radius === 'number'
                        ? this._segmentIntersectsCircle(p1.x, p1.y, p2.x, p2.y, hz.x, hz.y, hz.radius)
                        : this._segmentIntersectsRect(p1.x, p1.y, p2.x, p2.y, hz);
                    if (hit) {
                        return {
                            collided: true,
                            reason: 'PATH ENTERS HAZARD ZONE',
                            hitObject: hz,
                            hitPoint: { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 }
                        };
                    }
                }
            }

            return { collided: false };
        }

        getCollidingObjects(entity, objects) {
            if (!entity || !Array.isArray(objects)) return [];
            const hits = [];
            for (let i = 0; i < objects.length; i++) {
                if (this.checkCollision(entity, objects[i])) {
                    hits.push(objects[i]);
                }
            }
            return hits;
        }

        highlightCollision(hitObject, hitPoint) {
            this.highlights.push({
                hitObject: hitObject || null,
                hitPoint: hitPoint ? { x: hitPoint.x, y: hitPoint.y } : null,
                alpha: 1.0
            });
        }

        clearHighlights() {
            this.highlights.length = 0;
        }

        update(dt) {
            for (let i = this.highlights.length - 1; i >= 0; i--) {
                this.highlights[i].alpha -= dt * 1.6;
                if (this.highlights[i].alpha <= 0) {
                    this.highlights.splice(i, 1);
                }
            }
        }

        renderHighlights(ctx) {
            for (let i = 0; i < this.highlights.length; i++) {
                const hl = this.highlights[i];
                const alpha = Math.max(0, hl.alpha);

                ctx.save();
                if (hl.hitObject) {
                    if (typeof hl.hitObject.radius === 'number') {
                        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.arc(hl.hitObject.x, hl.hitObject.y, hl.hitObject.radius + 4, 0, Math.PI * 2);
                        ctx.stroke();
                    } else if (typeof hl.hitObject.width === 'number') {
                        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
                        ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.18})`;
                        ctx.lineWidth = 3;
                        ctx.fillRect(hl.hitObject.x, hl.hitObject.y, hl.hitObject.width, hl.hitObject.height);
                        ctx.strokeRect(hl.hitObject.x, hl.hitObject.y, hl.hitObject.width, hl.hitObject.height);
                    }
                }

                if (hl.hitPoint) {
                    const r = 8 + (1 - alpha) * 14;
                    ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(hl.hitPoint.x, hl.hitPoint.y, r, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.restore();
            }
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.CollisionManager = CollisionManager;
})(typeof window !== 'undefined' ? window : globalThis);
