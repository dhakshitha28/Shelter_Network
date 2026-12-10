/**
 * G0668 - SHELTER NETWORK
 * Phase 8: Reusable Obstacle Class & 8 Survival Obstacle Types
 */

(function (global) {
    'use strict';

    const OBSTACLE_TYPES = Object.freeze({
        ROCK: 'rock',
        FALLEN_TREE: 'fallen-tree',
        BROKEN_BRIDGE: 'broken-bridge',
        FLOODED_AREA: 'flooded-area',
        WATER_ZONE: 'water-zone',
        MOVING_BARRIER: 'moving-barrier',
        COLLAPSED_STRUCTURE: 'ruin',
        HAZARD_ZONE: 'hazard-zone'
    });

    class Obstacle {
        /**
         * @param {Object} config
         */
        constructor(config = {}) {
            this.id = String(config.id || '');
            this.type = config.type || OBSTACLE_TYPES.ROCK;
            this.x = Number(config.x) || 0;
            this.y = Number(config.y) || 0;
            this.width = Math.max(20, Number(config.width) || 80);
            this.height = Math.max(20, Number(config.height) || 60);

            this.initialX = this.x;
            this.initialY = this.y;
            this.vx = Number(config.vx) || 0;
            this.vy = Number(config.vy) || 0;
            this.initialVx = this.vx;
            this.initialVy = this.vy;
            this.speed = Math.hypot(this.vx, this.vy);

            this.moveBounds = config.moveBounds ? { ...config.moveBounds } : null;
            this.active = config.active !== undefined ? Boolean(config.active) : true;
            this.isHazardous = Boolean(
                config.isHazardous ||
                this.type === OBSTACLE_TYPES.WATER_ZONE ||
                this.type === OBSTACLE_TYPES.FLOODED_AREA ||
                this.type === OBSTACLE_TYPES.HAZARD_ZONE ||
                this.type === OBSTACLE_TYPES.MOVING_BARRIER
            );
            this.damage = Number(config.damage) || (this.isHazardous ? 1 : 0);
            this.animTime = Math.random() * Math.PI * 2;

            this._bounds = {
                x: this.x,
                y: this.y,
                width: this.width,
                height: this.height,
                left: 0,
                right: 0,
                top: 0,
                bottom: 0
            };
            this._syncBounds();
        }

        _syncBounds() {
            this._bounds.x = this.x;
            this._bounds.y = this.y;
            this._bounds.width = this.width;
            this._bounds.height = this.height;
            this._bounds.left = this.x;
            this._bounds.right = this.x + this.width;
            this._bounds.top = this.y;
            this._bounds.bottom = this.y + this.height;
        }

        getBounds() {
            this._syncBounds();
            return this._bounds;
        }

        isDynamic() {
            return this.vx !== 0 || this.vy !== 0;
        }

        reset() {
            this.x = this.initialX;
            this.y = this.initialY;
            this.vx = this.initialVx;
            this.vy = this.initialVy;
            this.active = true;
            this._syncBounds();
        }

        update(dt, playfieldBounds) {
            if (!this.active) return;
            this.animTime += dt;

            if (!this.isDynamic()) return;

            this.x += this.vx * dt;
            this.y += this.vy * dt;

            const bounds = this.moveBounds || playfieldBounds;
            if (bounds) {
                if (this.x < bounds.minX) {
                    this.x = bounds.minX;
                    this.vx = Math.abs(this.vx);
                } else if (this.x + this.width > bounds.maxX) {
                    this.x = bounds.maxX - this.width;
                    this.vx = -Math.abs(this.vx);
                }

                if (this.y < bounds.minY) {
                    this.y = bounds.minY;
                    this.vy = Math.abs(this.vy);
                } else if (this.y + this.height > bounds.maxY) {
                    this.y = bounds.maxY - this.height;
                    this.vy = -Math.abs(this.vy);
                }
            }

            this._syncBounds();
        }

        render(ctx) {
            if (!this.active) return;

            ctx.save();
            switch (this.type) {
                case OBSTACLE_TYPES.ROCK:
                    this._renderRock(ctx);
                    break;
                case OBSTACLE_TYPES.FALLEN_TREE:
                    this._renderFallenTree(ctx);
                    break;
                case OBSTACLE_TYPES.BROKEN_BRIDGE:
                    this._renderBrokenBridge(ctx);
                    break;
                case OBSTACLE_TYPES.FLOODED_AREA:
                    this._renderFloodedArea(ctx);
                    break;
                case OBSTACLE_TYPES.WATER_ZONE:
                    this._renderWaterZone(ctx);
                    break;
                case OBSTACLE_TYPES.MOVING_BARRIER:
                    this._renderMovingBarrier(ctx);
                    break;
                case OBSTACLE_TYPES.HAZARD_ZONE:
                    this._renderHazardZone(ctx);
                    break;
                case OBSTACLE_TYPES.COLLAPSED_STRUCTURE:
                default:
                    this._renderCollapsedStructure(ctx);
                    break;
            }
            ctx.restore();
        }

        _renderRock(ctx) {
            const { x, y, width: w, height: h } = this;
            ctx.fillStyle = '#273244';
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 2;

            ctx.beginPath();
            ctx.moveTo(x + w * 0.14, y + h * 0.12);
            ctx.lineTo(x + w * 0.65, y + h * 0.04);
            ctx.lineTo(x + w * 0.94, y + h * 0.36);
            ctx.lineTo(x + w * 0.85, y + h * 0.88);
            ctx.lineTo(x + w * 0.25, y + h * 0.94);
            ctx.lineTo(x + w * 0.05, y + h * 0.56);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Rock ridge highlight
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + w * 0.22, y + h * 0.28);
            ctx.lineTo(x + w * 0.58, y + h * 0.22);
            ctx.lineTo(x + w * 0.72, y + h * 0.52);
            ctx.stroke();
        }

        _renderFallenTree(ctx) {
            const { x, y, width: w, height: h } = this;
            // Trunk
            ctx.fillStyle = '#3b2b20';
            ctx.strokeStyle = '#78583f';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(x + 4, y + h * 0.25, w - 8, h * 0.5, 8);
            } else {
                ctx.rect(x + 4, y + h * 0.25, w - 8, h * 0.5);
            }
            ctx.fill();
            ctx.stroke();

            // Bark striations
            ctx.strokeStyle = 'rgba(161, 122, 91, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + 14, y + h * 0.42);
            ctx.lineTo(x + w - 18, y + h * 0.42);
            ctx.moveTo(x + 20, y + h * 0.58);
            ctx.lineTo(x + w - 12, y + h * 0.58);
            ctx.stroke();

            // Foliage / moss clusters
            ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
            ctx.beginPath();
            ctx.arc(x + w * 0.2, y + h * 0.3, 12, 0, Math.PI * 2);
            ctx.arc(x + w * 0.78, y + h * 0.68, 14, 0, Math.PI * 2);
            ctx.fill();
        }

        _renderBrokenBridge(ctx) {
            const { x, y, width: w, height: h } = this;
            const gapW = w * 0.24;
            const leftW = (w - gapW) * 0.5;
            const rightX = x + leftW + gapW;

            ctx.fillStyle = '#29303d';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;

            ctx.fillRect(x, y + 4, leftW, h - 8);
            ctx.strokeRect(x, y + 4, leftW, h - 8);

            ctx.fillRect(rightX, y + 4, leftW, h - 8);
            ctx.strokeRect(rightX, y + 4, leftW, h - 8);

            // Warning gap markers
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(x + leftW + 2, y + 8, gapW - 4, h - 16);
        }

        _renderFloodedArea(ctx) {
            const { x, y, width: w, height: h } = this;
            const pulse = Math.sin(this.animTime * 2.2) * 0.06;

            ctx.fillStyle = `rgba(14, 116, 144, ${0.28 + pulse})`;
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(x, y, w, h, 14);
            } else {
                ctx.rect(x, y, w, h);
            }
            ctx.fill();
            ctx.stroke();

            // Animated ripple ring
            const rippleR = 8 + ((this.animTime * 14) % Math.min(w, h) * 0.36);
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x + w * 0.5, y + h * 0.5, rippleR, 0, Math.PI * 2);
            ctx.stroke();
        }

        _renderWaterZone(ctx) {
            const { x, y, width: w, height: h } = this;
            ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);

            // Animated wave lines
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
            ctx.lineWidth = 1.5;
            const offset = Math.sin(this.animTime * 3) * 5;
            for (let row = 1; row <= 2; row++) {
                const wy = y + (h / 3) * row;
                ctx.beginPath();
                ctx.moveTo(x + 8, wy);
                ctx.quadraticCurveTo(x + w * 0.5, wy + offset, x + w - 8, wy);
                ctx.stroke();
            }
        }

        _renderMovingBarrier(ctx) {
            const { x, y, width: w, height: h } = this;
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.5;
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);

            // Hazard stripes
            ctx.save();
            ctx.beginPath();
            ctx.rect(x + 2, y + 2, w - 4, h - 4);
            ctx.clip();
            ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
            for (let sx = -h; sx < w + h; sx += 18) {
                ctx.beginPath();
                ctx.moveTo(x + sx, y + h);
                ctx.lineTo(x + sx + 8, y + h);
                ctx.lineTo(x + sx + h + 8, y);
                ctx.lineTo(x + sx + h, y);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        _renderHazardZone(ctx) {
            const { x, y, width: w, height: h } = this;
            const pulse = 0.16 + Math.sin(this.animTime * 3.5) * 0.08;
            ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 5]);
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);
        }

        _renderCollapsedStructure(ctx) {
            const { x, y, width: w, height: h } = this;
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(x, y, w, h, 6);
            } else {
                ctx.rect(x, y, w, h);
            }
            ctx.fill();
            ctx.stroke();

            // Structural rubble detail
            ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
            ctx.fillRect(x + 8, y + 8, w - 16, 6);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
            ctx.beginPath();
            ctx.moveTo(x + 12, y + 22);
            ctx.lineTo(x + w - 14, y + h - 12);
            ctx.stroke();
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.OBSTACLE_TYPES = OBSTACLE_TYPES;
    global.ShelterNetwork.Obstacle = Obstacle;
})(typeof window !== 'undefined' ? window : globalThis);
