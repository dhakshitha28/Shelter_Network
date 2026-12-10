/**
 * G0668 - SHELTER NETWORK
 * Phase 4: Reusable Shelter Object System & 2D Graphics
 */

(function (global) {
    'use strict';

    const SHELTER_TYPES = Object.freeze({
        CABIN: 'cabin',
        EMERGENCY: 'emergency',
        SAFE_ZONE: 'safe-zone'
    });

    const SHELTER_STATUS = Object.freeze({
        UNCONNECTED: 'unconnected',
        SELECTED: 'selected',
        CONNECTED: 'connected',
        TARGET: 'target',
        DAMAGED: 'damaged'
    });

    const DEFAULT_DIMENSIONS = Object.freeze({
        cabin: { width: 48, height: 44 },
        emergency: { width: 54, height: 48 },
        'safe-zone': { width: 62, height: 54 }
    });

    class Shelter {
        /**
         * @param {Object} config
         */
        constructor(config = {}) {
            this.id = String(config.id || '');
            this.label = String(config.label || this.id || 'Shelter');
            this.type = Object.values(SHELTER_TYPES).includes(config.type)
                ? config.type
                : SHELTER_TYPES.CABIN;
            this.role = config.role || 'relay';

            const dims = DEFAULT_DIMENSIONS[this.type] || DEFAULT_DIMENSIONS.cabin;
            this.width = Number(config.width) || dims.width;
            this.height = Number(config.height) || dims.height;

            this.x = Number(config.x) || 0;
            this.y = Number(config.y) || 0;

            this.isTarget = this.role === 'target' || Boolean(config.isTarget);
            this.isDamaged = Boolean(config.isDamaged);
            this.isConnected = this.role === 'source' || Boolean(config.isConnected);
            this.isSelected = false;
            this.isHovered = false;

            this.animTime = Math.random() * Math.PI * 2;
            this.selectAnim = 0;
            this.hoverAnim = 0;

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
            const halfW = this.width / 2;
            const halfH = this.height / 2;
            this._bounds.x = this.x;
            this._bounds.y = this.y;
            this._bounds.width = this.width;
            this._bounds.height = this.height;
            this._bounds.left = this.x - halfW;
            this._bounds.right = this.x + halfW;
            this._bounds.top = this.y - halfH;
            this._bounds.bottom = this.y + halfH;
        }

        getBounds() {
            this._syncBounds();
            return this._bounds;
        }

        getStatus() {
            if (this.isDamaged) return SHELTER_STATUS.DAMAGED;
            if (this.isSelected) return SHELTER_STATUS.SELECTED;
            if (this.isConnected) return SHELTER_STATUS.CONNECTED;
            if (this.isTarget) return SHELTER_STATUS.TARGET;
            return SHELTER_STATUS.UNCONNECTED;
        }

        canSelect() {
            return !this.isDamaged;
        }

        containsPoint(px, py) {
            const b = this.getBounds();
            const pad = 8;
            return (
                px >= b.left - pad &&
                px <= b.right + pad &&
                py >= b.top - pad &&
                py <= b.bottom + pad
            );
        }

        resetState() {
            this.isSelected = false;
            this.isHovered = false;
            this.isConnected = this.role === 'source';
            this.selectAnim = 0;
            this.hoverAnim = 0;
        }

        update(dt) {
            this.animTime += dt;
            const targetSelect = this.isSelected ? 1 : 0;
            const targetHover = this.isHovered ? 1 : 0;
            const speed = Math.min(1, dt * 10);
            this.selectAnim += (targetSelect - this.selectAnim) * speed;
            this.hoverAnim += (targetHover - this.hoverAnim) * speed;
        }

        _getStateColor() {
            const status = this.getStatus();
            switch (status) {
                case SHELTER_STATUS.DAMAGED:
                    return '#ef4444';
                case SHELTER_STATUS.SELECTED:
                    return '#38bdf8';
                case SHELTER_STATUS.CONNECTED:
                    return '#22c55e';
                case SHELTER_STATUS.TARGET:
                    return '#f59e0b';
                default:
                    return '#94a3b8';
            }
        }

        render(ctx) {
            const statusColor = this._getStateColor();
            const halfW = this.width / 2;
            const halfH = this.height / 2;
            const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 3.2);

            ctx.save();
            ctx.translate(this.x, this.y);

            // Selection / hover / target aura
            if (this.selectAnim > 0.02 || this.hoverAnim > 0.02) {
                const auraRadius = Math.max(halfW, halfH) + 12 + this.selectAnim * 6;
                ctx.save();
                ctx.strokeStyle = this.isSelected ? '#38bdf8' : 'rgba(56, 189, 248, 0.7)';
                ctx.lineWidth = 2 + this.selectAnim;
                ctx.globalAlpha = 0.35 + 0.55 * Math.max(this.selectAnim, this.hoverAnim);
                if (!this.isSelected) {
                    ctx.setLineDash([5, 4]);
                }
                ctx.beginPath();
                ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            if (this.isTarget && !this.isConnected && !this.isDamaged) {
                ctx.save();
                ctx.strokeStyle = `rgba(245, 158, 11, ${0.25 + pulse * 0.45})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, Math.max(halfW, halfH) + 8 + pulse * 5, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Building base by shelter type
            this._drawBuildingBody(ctx, halfW, halfH, statusColor);

            // Entrance indicator (bottom center docking pad)
            ctx.fillStyle = this.isDamaged ? '#7f1d1d' : statusColor;
            ctx.fillRect(-7, halfH - 5, 14, 5);

            // Connection status LED (top right)
            ctx.fillStyle = statusColor;
            ctx.beginPath();
            ctx.arc(halfW - 7, -halfH + 7, 3.2, 0, Math.PI * 2);
            ctx.fill();

            // Damaged X overlay
            if (this.isDamaged) {
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(-12, -10);
                ctx.lineTo(12, 10);
                ctx.moveTo(12, -10);
                ctx.lineTo(-12, 10);
                ctx.stroke();
            }

            // Identification label & status sublabel
            ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
            ctx.fillStyle = this.isDamaged ? '#fca5a5' : '#f1f5f9';
            ctx.textAlign = 'center';
            ctx.fillText(this.label.toUpperCase(), 0, halfH + 16);

            ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
            ctx.fillStyle = statusColor;
            const roleTag = this.isDamaged ? 'DAMAGED' : this.role.toUpperCase();
            ctx.fillText(`${this.id} • ${roleTag}`, 0, halfH + 28);

            ctx.restore();
        }

        _drawBuildingBody(ctx, halfW, halfH, statusColor) {
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = statusColor;
            ctx.lineWidth = 2.2;

            if (this.type === SHELTER_TYPES.CABIN) {
                // Small survival cabin with pitched roof
                ctx.beginPath();
                ctx.moveTo(0, -halfH);
                ctx.lineTo(halfW, -4);
                ctx.lineTo(halfW - 4, halfH);
                ctx.lineTo(-halfW + 4, halfH);
                ctx.lineTo(-halfW, -4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Cabin window
                ctx.fillStyle = this.isDamaged ? '#450a0a' : 'rgba(245, 158, 11, 0.55)';
                ctx.fillRect(-8, -4, 16, 8);
            } else if (this.type === SHELTER_TYPES.EMERGENCY) {
                // Reinforced emergency bunker with chamfered corners
                const cut = 10;
                ctx.beginPath();
                ctx.moveTo(-halfW + cut, -halfH);
                ctx.lineTo(halfW - cut, -halfH);
                ctx.lineTo(halfW, -halfH + cut);
                ctx.lineTo(halfW, halfH);
                ctx.lineTo(-halfW, halfH);
                ctx.lineTo(-halfW, -halfH + cut);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Emergency cross emblem
                ctx.fillStyle = this.isDamaged ? '#7f1d1d' : 'rgba(56, 189, 248, 0.45)';
                ctx.fillRect(-3, -10, 6, 16);
                ctx.fillRect(-8, -5, 16, 6);
            } else {
                // Fortified safe-zone building
                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') {
                    ctx.roundRect(-halfW, -halfH, this.width, this.height, 6);
                } else {
                    ctx.rect(-halfW, -halfH, this.width, this.height);
                }
                ctx.fill();
                ctx.stroke();

                // Inner command core
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(-halfW + 8, -halfH + 8, this.width - 16, this.height - 18);
            }
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.SHELTER_TYPES = SHELTER_TYPES;
    global.ShelterNetwork.SHELTER_STATUS = SHELTER_STATUS;
    global.ShelterNetwork.Shelter = Shelter;
})(typeof window !== 'undefined' ? window : globalThis);
