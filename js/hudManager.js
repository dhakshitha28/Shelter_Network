/**
 * G0668 - SHELTER NETWORK
 * Phase 15: Professional HUD & Notification Manager
 */

(function (global) {
    'use strict';

    const NOTIFICATION_ICONS = Object.freeze({
        success: '✓',
        warning: '⚠',
        danger: '✕',
        achievement: '★',
        info: '⚡'
    });

    class HUDManager {
        constructor() {
            this.managers = {};
            this.dom = {};
            this.notifications = [];
            this._nextNotifId = 1;
            this._cache = {};
            this._lastAlertState = null;
            this._lastHazardLevel = null;
            this._lastScoreEventRef = null;
            this.isInitialized = false;
        }

        initializeHUD(managers = {}, domRefs = {}) {
            this.managers = managers;
            this.dom = domRefs;
            this.notifications = [];
            this._cache = {};
            this._lastAlertState = null;
            this._lastHazardLevel = null;
            this._lastScoreEventRef = null;
            this.isInitialized = true;
            this.renderHUD();
        }

        _setText(key, el, text) {
            if (!el) return;
            if (this._cache[key] !== text) {
                el.textContent = text;
                this._cache[key] = text;
            }
        }

        _setClass(key, el, className) {
            if (!el) return;
            if (this._cache[key] !== className) {
                el.className = className;
                this._cache[key] = className;
            }
        }

        updateHUD(deltaTime) {
            if (!this.isInitialized) return;

            for (let i = this.notifications.length - 1; i >= 0; i--) {
                const n = this.notifications[i];
                if (!n.persistent) {
                    n.remaining -= deltaTime;
                    if (n.remaining <= 0) {
                        this.notifications.splice(i, 1);
                        this._cache.notifSig = '';
                    }
                }
            }

            this._detectStateTransitions();
            this.renderHUD();
        }

        _detectStateTransitions() {
            const { timerManager, hazardManager, scoreManager, audioManager } = this.managers;

            if (timerManager) {
                const alert = timerManager.getAlertState();
                if (alert !== this._lastAlertState) {
                    if (alert === 'WARNING') {
                        this.showNotification('Time running low! Stabilize shelter links.', 'warning', 2.8);
                        if (audioManager) audioManager.playSound('timer_warning');
                    } else if (alert === 'CRITICAL') {
                        this.showNotification('CRITICAL TIME! Complete network immediately!', 'danger', 3.2);
                        if (audioManager) audioManager.playSound('critical_alert');
                    }
                    this._lastAlertState = alert;
                }
            }

            if (hazardManager) {
                const lvl = hazardManager.warningLevel;
                if (lvl !== this._lastHazardLevel) {
                    if (lvl === 'DANGER' || lvl === 'CRITICAL') {
                        this.showNotification(hazardManager.warningMessage || 'Hazard escalating!', 'warning', 2.8);
                        if (audioManager) audioManager.playSound(lvl === 'CRITICAL' ? 'critical_alert' : 'hazard_warning');
                    }
                    this._lastHazardLevel = lvl;
                }
            }

            if (scoreManager && scoreManager.lastScoreEvent && scoreManager.lastScoreEvent !== this._lastScoreEventRef) {
                this._lastScoreEventRef = scoreManager.lastScoreEvent;
                const ev = scoreManager.lastScoreEvent;
                if (ev.delta > 0) {
                    this.showNotification(`+${ev.delta} PTS • ${ev.reason}`, 'success', 2.0);
                } else if (ev.delta < 0) {
                    this.showNotification(`${ev.delta} PTS • ${ev.reason}`, 'danger', 2.2);
                }
            }
        }

        renderHUD() {
            if (!this.isInitialized) return;
            this.renderTopBar();
            this.renderTimer();
            this.renderScore();
            this.renderShelterStatus();
            this.renderConnectionStatus();
            this.renderHazardWarnings();
            this.renderChallengeProgress();
            this.renderLevelProgress();
            this.renderNotifications();
        }

        renderTopBar() {
            const { levelManager } = this.managers;
            const level = levelManager ? levelManager.getCurrentLevel() : null;
            if (!level) return;

            this._setText('levelCode', this.dom.levelCode, level.code);
            this._setText('levelName', this.dom.levelName, level.name);
        }

        renderTimer() {
            const { timerManager } = this.managers;
            if (!timerManager) return;

            this._setText('timerVal', this.dom.timerValue, timerManager.formatTime());

            if (this.dom.timerBar) {
                const pct = Math.max(0, Math.min(100, timerManager.getProgress() * 100)).toFixed(1);
                if (this._cache.timerBarW !== pct) {
                    this.dom.timerBar.style.width = `${pct}%`;
                    this._cache.timerBarW = pct;
                }
            }

            if (timerManager.survivalCondition && this.dom.survivalBadge) {
                this._setText('survBadge', this.dom.survivalBadge, timerManager.survivalCondition.label);
            }

            const alert = timerManager.getAlertState();
            const alertClass = alert === 'CRITICAL'
                ? 'hud-timer timer-critical'
                : alert === 'WARNING'
                    ? 'hud-timer timer-warning'
                    : alert === 'TIME_OVER'
                        ? 'hud-timer timer-over'
                        : 'hud-timer timer-normal';
            this._setClass('timerClass', this.dom.timerBox, alertClass);
        }

        renderScore() {
            const { scoreManager } = this.managers;
            if (!scoreManager) return;

            this._setText('scoreVal', this.dom.scoreValue, scoreManager.getCurrentScore().toLocaleString());

            if (this.dom.scoreDelta) {
                const ev = scoreManager.lastScoreEvent;
                if (ev && ev.timer > 0) {
                    const sign = ev.delta >= 0 ? '+' : '';
                    this._setText('scoreDelta', this.dom.scoreDelta, `${sign}${ev.delta}`);
                    this._setClass('scoreDeltaClass', this.dom.scoreDelta, ev.delta >= 0 ? 'score-delta pos' : 'score-delta neg');
                } else {
                    this._setText('scoreDelta', this.dom.scoreDelta, '');
                    this._setClass('scoreDeltaClass', this.dom.scoreDelta, 'score-delta');
                }
            }
        }

        renderShelterStatus() {
            const { shelterManager, levelManager } = this.managers;
            if (!shelterManager) return;

            const shelters = shelterManager.getAllShelters();
            const total = shelters.length;
            let connected = 0;
            let targetsTotal = 0;
            let targetsConnected = 0;
            const targetLabels = [];

            for (let i = 0; i < shelters.length; i++) {
                const s = shelters[i];
                if (s.isConnected) connected += 1;
                if (s.isTarget) {
                    targetsTotal += 1;
                    if (s.isConnected) targetsConnected += 1;
                    targetLabels.push(`${s.label}:${s.isConnected ? 'OK' : '..'}`);
                }
            }

            const level = levelManager ? levelManager.getCurrentLevel() : null;
            const isLevel3 = level && level.id === 3;
            const text = isLevel3
                ? `SHELTERS ${connected}/${total} • RESCUE: ${targetLabels.join(' ')}`
                : `SHELTERS: ${connected}/${total} • TARGETS: ${targetsConnected}/${targetsTotal}`;

            this._setText('shelterStatus', this.dom.shelterStatus, text);
        }

        renderConnectionStatus() {
            const { connectionManager, shelterManager, challengeManager, levelManager } = this.managers;
            if (!connectionManager) return;

            const level = levelManager ? levelManager.getCurrentLevel() : null;
            const req = (level && level.objectives && level.objectives.requiredConnections) || 1;
            const count = connectionManager.getConnectionCount();

            let stateText = `LINKS: ${count}/${req}`;
            if (connectionManager.activeStartShelterId && shelterManager) {
                const start = shelterManager.getShelterById(connectionManager.activeStartShelterId);
                if (start) {
                    stateText = `FROM: ${start.label.toUpperCase()} → SELECT TARGET`;
                }
            } else if (challengeManager) {
                const cs = challengeManager.getChallengeStatus();
                if (cs.attemptsRemaining !== null) {
                    stateText += ` • ATT: ${cs.attemptsRemaining}/${cs.maxAttempts}`;
                }
            }

            this._setText('connStatus', this.dom.connectionStatus, stateText);
        }

        renderHazardWarnings() {
            const { hazardManager } = this.managers;
            if (!hazardManager) return;

            const count = hazardManager.getActiveHazards().length;
            const lvl = hazardManager.warningLevel || 'SAFE';
            const msg = hazardManager.warningMessage || 'SECTOR CLEAR';

            this._setText('hazardStatus', this.dom.hazardStatus, `[${lvl}] ${msg} (${count})`);
            const lvlClass = lvl === 'CRITICAL'
                ? 'hud-panel panel-critical'
                : lvl === 'DANGER'
                    ? 'hud-panel panel-danger'
                    : lvl === 'WARNING'
                        ? 'hud-panel panel-warning'
                        : 'hud-panel panel-safe';
            this._setClass('hazardClass', this.dom.hazardPanel, lvlClass);
        }

        renderChallengeProgress() {
            const { challengeManager } = this.managers;
            if (!challengeManager) return;

            const cs = challengeManager.getChallengeStatus();
            const activeTitle = cs.currentChallenge ? cs.currentChallenge.title : 'ALL OBJECTIVES MET';
            this._setText('challengeStatus', this.dom.challengeStatus, `OBJ ${cs.completedObjectives}/${cs.totalObjectives}: ${activeTitle}`);
        }

        renderLevelProgress() {
            const { progressionManager, levelManager } = this.managers;
            if (!progressionManager || !levelManager) return;

            const pct = progressionManager.getCompletionPercentage();
            const cur = levelManager.currentLevelId;
            const total = levelManager.getLevelCount();
            this._setText('levelProg', this.dom.levelProgress, `SECTOR ${cur}/${total} • CAMPAIGN ${pct}%`);
        }

        showNotification(message, type = 'info', duration = 2.6, persistent = false) {
            if (!message) return null;

            const duplicate = this.notifications.find((n) => n.message === message);
            if (duplicate) {
                duplicate.remaining = duration;
                return duplicate.id;
            }

            const id = this._nextNotifId++;
            this.notifications.push({
                id,
                message: String(message),
                type,
                remaining: duration,
                persistent
            });

            // Keep at most 3 simultaneous notifications to prevent overlap
            while (this.notifications.length > 3) {
                const removableIdx = this.notifications.findIndex((n) => !n.persistent);
                this.notifications.splice(removableIdx !== -1 ? removableIdx : 0, 1);
            }

            this._cache.notifSig = '';
            this.renderNotifications();
            return id;
        }

        hideNotification(id) {
            if (id === undefined || id === null) {
                this.notifications.shift();
            } else {
                const idx = this.notifications.findIndex((n) => n.id === id);
                if (idx !== -1) this.notifications.splice(idx, 1);
            }
            this._cache.notifSig = '';
            this.renderNotifications();
        }

        renderNotifications() {
            const container = this.dom.notifications;
            if (!container || typeof document === 'undefined') return;

            const sig = this.notifications.map((n) => `${n.id}:${n.type}`).join('|');
            if (this._cache.notifSig === sig) return;
            this._cache.notifSig = sig;

            container.innerHTML = '';
            for (let i = 0; i < this.notifications.length; i++) {
                const n = this.notifications[i];
                const toast = document.createElement('div');
                toast.className = `hud-toast toast-${n.type}`;
                const icon = NOTIFICATION_ICONS[n.type] || NOTIFICATION_ICONS.info;
                toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${n.message}</span>`;
                container.appendChild(toast);
            }
        }

        resetHUD() {
            this.notifications.length = 0;
            this._cache = {};
            this._lastAlertState = null;
            this._lastHazardLevel = null;
            this._lastScoreEventRef = null;
            this.renderHUD();
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.HUDManager = HUDManager;
})(typeof window !== 'undefined' ? window : globalThis);
