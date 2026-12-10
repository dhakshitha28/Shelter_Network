/**
 * G0668 - SHELTER NETWORK
 * Phase 2: Core Game Engine, Loop, State Machine & Canvas Rendering System
 */

(function (global) {
    'use strict';

    class Game {
        /**
         * @param {HTMLCanvasElement} canvas
         * @param {Object} options
         */
        constructor(canvas, options = {}) {
            const { GAME_CONFIG, GAME_STATES, COLORS, LEVEL_CONFIGS, LevelManager, LevelProgressionManager, InputManager, ShelterManager, ObstacleManager, HazardManager, ChallengeManager, ScoreManager, AudioManager, HUDManager, CollisionManager, ConnectionManager, PathManager, TimerManager, Player } = global.ShelterNetwork;

            this.config = GAME_CONFIG;
            this.states = GAME_STATES;
            this.colors = COLORS;
            this.canvas = canvas || null;
            this.ctx = (this.canvas && typeof this.canvas.getContext === 'function')
                ? this.canvas.getContext('2d')
                : null;

            if (!this.canvas || !this.ctx) {
                console.error('Game: Missing or invalid HTML5 Canvas element.');
                this.isValid = false;
                return;
            }
            this.isValid = true;

            const pad = this.config.PLAYFIELD_PADDING;
            this.playfieldBounds = {
                minX: pad,
                maxX: this.config.LOGICAL_WIDTH - pad,
                minY: pad + 20,
                maxY: this.config.LOGICAL_HEIGHT - pad
            };

            this.state = this.states.MENU;
            this.levelManager = new LevelManager(LEVEL_CONFIGS);
            this.progressionManager = new LevelProgressionManager(this.levelManager.getLevelCount());
            this.levelManager.syncUnlockedLevels(this.progressionManager.state.unlockedLevels);
            this.levelManager.loadLevel(this.progressionManager.state.currentLevelId);

            this.collisionManager = new CollisionManager(this.playfieldBounds);
            this.shelterManager = new ShelterManager(this.playfieldBounds);
            this.obstacleManager = new ObstacleManager(this._getObstacleBounds());
            this.hazardManager = new HazardManager(this.playfieldBounds);
            this.challengeManager = new ChallengeManager();
            this.scoreManager = new ScoreManager();
            this.audioManager = new AudioManager();
            this.audioManager.initializeAudio();
            this.hudManager = new HUDManager();
            this.timerManager = new TimerManager();
            const initialLevel = this.levelManager.getCurrentLevel();
            this._loadLevelManagers(initialLevel);
            this.connectionManager = new ConnectionManager(this.shelterManager, this.collisionManager);
            this.pathManager = new PathManager(this.shelterManager, this.connectionManager, this.playfieldBounds, this.collisionManager);
            this.inputManager = new InputManager(this.canvas, {
                logicalWidth: this.config.LOGICAL_WIDTH,
                logicalHeight: this.config.LOGICAL_HEIGHT
            });
            this.player = new Player();

            this.onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;
            this.onHudUpdate = typeof options.onHudUpdate === 'function' ? options.onHudUpdate : null;
            this.onMuteChange = typeof options.onMuteChange === 'function' ? options.onMuteChange : null;
            this.lastCompletionReward = null;
            this.lastFailureReason = '';
            this.introTimer = 0;
            this.introDuration = 1.4;

            this.dpr = 1;
            this.visualEffectsEnabled = true;
            this.maxDprOverride = this.config.MAX_DPR;
            this.elapsedTime = 0;
            this.deltaTime = 0;
            this.lastTimestamp = 0;
            this.rafId = null;
            this.isRunning = false;

            // Frame-rate tracking
            this.fps = 0;
            this._frameCount = 0;
            this._fpsAccumulator = 0;

            // Screen transition fade alpha
            this.transitionAlpha = 0;

            this.particles = this._createAmbientParticles(40);
            this._onResize = this.resize.bind(this);
            this._boundTick = this._tick.bind(this);

            this._init();
        }

        _init() {
            this.resize();
            window.addEventListener('resize', this._onResize);

            const unlock = () => {
                if (this.audioManager) {
                    this.audioManager.unlockAudio();
                    if (this.state === this.states.MENU) {
                        this.audioManager.playMusic('menu');
                    }
                }
            };
            this.inputManager.on('pointerdown', unlock);

            this.inputManager.on('keydown', (event) => {
                unlock();
                if (event.repeat) return;

                if (event.code === 'Escape' || event.code === 'KeyP') {
                    if (this.state === this.states.PLAYING || this.state === this.states.PAUSED) {
                        this.togglePause();
                    }
                } else if ((event.code === 'Space' || event.code === 'Enter') && this.state === this.states.LEVEL_INTRO) {
                    this.beginActiveGameplay();
                } else if (event.code === 'KeyM') {
                    if (this.audioManager) {
                        this.audioManager.toggleMute();
                        if (typeof this.onMuteChange === 'function') {
                            this.onMuteChange(this.audioManager.settings.muted);
                        }
                    }
                } else if (event.code === 'KeyR') {
                    if (
                        this.state === this.states.PLAYING ||
                        this.state === this.states.PAUSED ||
                        this.state === this.states.GAME_OVER
                    ) {
                        this.restartLevel();
                    }
                }
            });
        }

        _createAmbientParticles(count) {
            const particles = [];
            for (let i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * this.config.LOGICAL_WIDTH,
                    y: Math.random() * this.config.LOGICAL_HEIGHT,
                    vx: (Math.random() - 0.5) * 18,
                    vy: -8 - Math.random() * 18,
                    size: 1 + Math.random() * 2.2,
                    alpha: 0.15 + Math.random() * 0.45
                });
            }
            return particles;
        }

        _syncParticlesToLevel(level) {
            const targetCount = level && level.environment ? (level.environment.particleDensity || 40) : 40;
            if (this.particles.length === targetCount) return;

            while (this.particles.length < targetCount) {
                this.particles.push({
                    x: Math.random() * this.config.LOGICAL_WIDTH,
                    y: Math.random() * this.config.LOGICAL_HEIGHT,
                    vx: (Math.random() - 0.5) * 18,
                    vy: -8 - Math.random() * 18,
                    size: 1 + Math.random() * 2.2,
                    alpha: 0.15 + Math.random() * 0.45
                });
            }
            if (this.particles.length > targetCount) {
                this.particles.length = targetCount;
            }
        }

        applySettings(settings) {
            if (!settings) return;
            this.visualEffectsEnabled = settings.visualEffects !== false;
            this.maxDprOverride = settings.graphicsQuality === 'standard' ? 1 : this.config.MAX_DPR;
            this.resize();
        }

        resize() {
            if (!this.isValid) return;

            const parent = this.canvas.parentElement;
            const availWidth = parent ? parent.clientWidth : window.innerWidth;
            const availHeight = parent ? parent.clientHeight : window.innerHeight;

            const targetAspect = this.config.LOGICAL_WIDTH / this.config.LOGICAL_HEIGHT;
            let displayWidth = availWidth;
            let displayHeight = displayWidth / targetAspect;

            if (displayHeight > availHeight) {
                displayHeight = availHeight;
                displayWidth = displayHeight * targetAspect;
            }

            displayWidth = Math.max(320, Math.floor(displayWidth));
            displayHeight = Math.max(180, Math.floor(displayHeight));

            this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDprOverride || this.config.MAX_DPR);

            this.canvas.style.width = `${displayWidth}px`;
            this.canvas.style.height = `${displayHeight}px`;
            this.canvas.width = Math.floor(this.config.LOGICAL_WIDTH * this.dpr);
            this.canvas.height = Math.floor(this.config.LOGICAL_HEIGHT * this.dpr);
        }

        setState(newState) {
            if (!Object.values(this.states).includes(newState)) {
                console.warn(`Game: Invalid state "${newState}".`);
                return false;
            }
            if (this.state === newState) return true;

            const previousState = this.state;
            this.state = newState;
            this.transitionAlpha = 0.45;

            if (this.onStateChange) {
                this.onStateChange(
                    newState,
                    previousState,
                    this.levelManager.getCurrentLevel(),
                    this.lastCompletionReward,
                    this.lastFailureReason
                );
            }
            return true;
        }

        _getObstacleBounds() {
            return this.playfieldBounds;
        }

        attachHUD(domRefs) {
            if (!this.hudManager) return;
            this.hudManager.initializeHUD({
                levelManager: this.levelManager,
                progressionManager: this.progressionManager,
                shelterManager: this.shelterManager,
                connectionManager: this.connectionManager,
                pathManager: this.pathManager,
                timerManager: this.timerManager,
                hazardManager: this.hazardManager,
                challengeManager: this.challengeManager,
                scoreManager: this.scoreManager,
                audioManager: this.audioManager,
                dualTargetManager: this.dualTargetManager || null
            }, domRefs);
        }

        _loadLevelManagers(level) {
            this.shelterManager.loadFromLevel(level);
            this.obstacleManager.loadFromLevel(level);
            this.hazardManager.initializeHazards(level);
            this.challengeManager.initializeChallenges(level);
            this.scoreManager.initializeScore(level, this.progressionManager);
            if (level) {
                level.obstacles = this.obstacleManager.getActiveObstacles();
                level.hazards = this.hazardManager.getActiveHazards();
                const duration = (level.objectives && level.objectives.timeLimitSeconds) || 120;
                const survivalCondition = level.environment && level.environment.survivalCondition;
                this.timerManager.initializeTimer(duration, {
                    survivalCondition,
                    onExpire: () => this.triggerGameOver('TIME EXPIRED')
                });
            }
        }

        _emitHudUpdate() {
            if (!this.onHudUpdate || !this.timerManager) return;
            this.onHudUpdate({
                formattedTime: this.timerManager.formatTime(),
                remainingTime: this.timerManager.getRemainingTime(),
                progress: this.timerManager.getProgress(),
                alertState: this.timerManager.getAlertState(),
                dangerLevel: this.timerManager.getDangerLevel(),
                survivalCondition: this.timerManager.survivalCondition,
                challengeStatus: this.challengeManager ? this.challengeManager.getChallengeStatus() : null
            });
        }

        selectLevel(levelId) {
            if (!this.progressionManager.canStartLevel(levelId)) {
                console.warn(`Game: Level ${levelId} is locked.`);
                return null;
            }
            const level = this.levelManager.loadLevel(levelId);
            if (!level) return null;
            this.progressionManager.setCurrentLevel(level.id);
            this._loadLevelManagers(level);
            this.pathManager.resetPaths();
            this.collisionManager.clearHighlights();
            this._syncParticlesToLevel(level);
            return level;
        }

        startLevel(levelId, skipIntro = false) {
            if (!this.isValid) return false;

            const targetId = (levelId !== undefined && levelId !== null)
                ? Number(levelId)
                : this.levelManager.currentLevelId;

            if (!this.progressionManager.canStartLevel(targetId)) {
                console.warn(`Game: Cannot start locked level ${targetId}.`);
                return false;
            }

            const loaded = this.selectLevel(targetId);
            if (!loaded) return false;

            const activeLevel = this.levelManager.startLevel();
            this._loadLevelManagers(activeLevel);
            this.pathManager.resetPaths();
            this.collisionManager.clearHighlights();
            this.player.resetForLevel(activeLevel, this.playfieldBounds);
            this.lastCompletionReward = null;
            this.lastFailureReason = '';

            if (skipIntro) {
                this.beginActiveGameplay();
            } else {
                this.introTimer = 0;
                this.setState(this.states.LEVEL_INTRO);
                if (this.hudManager) this.hudManager.resetHUD();
                this._emitHudUpdate();
            }
            return true;
        }

        beginActiveGameplay() {
            if (!this.isValid) return;
            this.timerManager.startTimer();
            this.setState(this.states.PLAYING);
            const lvl = this.levelManager.getCurrentLevel();
            if (this.audioManager && lvl && lvl.audioConfig) {
                this.audioManager.playMusic(lvl.audioConfig.musicTrack);
                this.audioManager.playAmbience(lvl.audioConfig.ambienceTrack);
            }
            if (this.hudManager) {
                this.hudManager.resetHUD();
                if (lvl) {
                    this.hudManager.showNotification(`${lvl.code}: ${lvl.name} — Link shelters!`, 'info', 2.8);
                }
            }
            this._emitHudUpdate();
        }

        restartLevel() {
            if (!this.isValid) return false;
            const restarted = this.levelManager.restartLevel();
            if (!restarted) return false;

            this._loadLevelManagers(restarted);
            this.pathManager.resetPaths();
            this.collisionManager.clearHighlights();
            this._syncParticlesToLevel(restarted);
            this.player.resetForLevel(restarted, this.playfieldBounds);
            this.lastCompletionReward = null;
            this.lastFailureReason = '';
            this.timerManager.startTimer();
            this.setState(this.states.PLAYING);
            if (this.audioManager && restarted.audioConfig) {
                this.audioManager.playMusic(restarted.audioConfig.musicTrack);
                this.audioManager.playAmbience(restarted.audioConfig.ambienceTrack);
            }
            if (this.hudManager) this.hudManager.resetHUD();
            this._emitHudUpdate();
            return true;
        }

        pause() {
            if (this.state === this.states.PLAYING) {
                this.timerManager.pauseTimer();
                if (this.audioManager) this.audioManager.pauseMusic();
                this.setState(this.states.PAUSED);
            }
        }

        resume() {
            if (this.state === this.states.PAUSED) {
                this.timerManager.resumeTimer();
                if (this.audioManager) this.audioManager.resumeMusic();
                this.setState(this.states.PLAYING);
            }
        }

        togglePause() {
            if (this.state === this.states.PLAYING) {
                this.pause();
            } else if (this.state === this.states.PAUSED) {
                this.resume();
            }
        }

        completeCurrentLevel() {
            this.timerManager.stopTimer();
            if (this.audioManager) {
                this.audioManager.stopAmbience();
                this.audioManager.playSound('level_complete');
                this.audioManager.playMusic('victory');
            }
            const currentLevel = this.levelManager.getCurrentLevel();
            const result = this.levelManager.completeLevel();
            if (!result) return;

            if (currentLevel) {
                this.challengeManager.checkChallengeProgress({
                    level: currentLevel,
                    timerManager: this.timerManager,
                    connectionManager: this.connectionManager,
                    shelterManager: this.shelterManager,
                    hazardManager: this.hazardManager,
                    dualTargetManager: this.dualTargetManager || null
                });

                const scoreResult = this.scoreManager.calculateFinalScore({
                    level: currentLevel,
                    timerManager: this.timerManager,
                    connectionManager: this.connectionManager,
                    hazardManager: this.hazardManager,
                    challengeManager: this.challengeManager
                });

                this.lastCompletionReward = this.progressionManager.recordLevelCompletion(currentLevel.id, {
                    remainingTime: this.timerManager.getRemainingTime(),
                    totalDuration: this.timerManager.totalDuration,
                    elapsedTime: currentLevel.elapsedTime,
                    connectionCount: this.connectionManager.getConnectionCount(),
                    requiredConnections: currentLevel.objectives ? currentLevel.objectives.requiredConnections : 1,
                    finalScore: scoreResult.finalScore,
                    stars: scoreResult.stars,
                    newlyUnlockedAchievements: scoreResult.newlyUnlockedAchievements,
                    scoreBreakdown: scoreResult
                });
                this.levelManager.syncUnlockedLevels(this.progressionManager.state.unlockedLevels);
            }

            if (result.hasNextLevel) {
                this.setState(this.states.LEVEL_COMPLETE);
            } else {
                this.setState(this.states.VICTORY);
            }
        }

        advanceToNextLevel() {
            if (!this.levelManager.hasNextLevel()) {
                this.setState(this.states.VICTORY);
                return false;
            }
            const nextId = this.levelManager.currentLevelId + 1;
            return this.startLevel(nextId, false);
        }

        resetProgression() {
            this.progressionManager.resetProgress();
            this.levelManager.syncUnlockedLevels(this.progressionManager.state.unlockedLevels);
            this.selectLevel(1);
        }

        triggerGameOver(reason = '') {
            if (this.state === this.states.PLAYING) {
                this.lastFailureReason = reason || 'SHELTER NETWORK INTEGRITY FAILED';
                this.timerManager.stopTimer();
                if (this.audioManager) {
                    this.audioManager.stopAmbience();
                    this.audioManager.playSound('game_over');
                    this.audioManager.playMusic('gameover');
                }
                this._emitHudUpdate();
                this.setState(this.states.GAME_OVER);
            }
        }

        returnToMenu() {
            this.timerManager.stopTimer();
            if (this.audioManager) {
                this.audioManager.stopAmbience();
                this.audioManager.playMusic('menu');
            }
            const reset = this.levelManager.resetLevel();
            this._loadLevelManagers(reset);
            this.pathManager.resetPaths();
            this.collisionManager.clearHighlights();
            this.setState(this.states.MENU);
        }

        start() {
            if (!this.isValid) return;
            if (this.isRunning || this.rafId !== null) return;

            this.isRunning = true;
            this.lastTimestamp = performance.now();
            this.rafId = window.requestAnimationFrame(this._boundTick);
        }

        _tick(timestamp) {
            if (!this.isRunning) return;

            const rawDt = (timestamp - this.lastTimestamp) / 1000;
            this.lastTimestamp = timestamp;
            this.deltaTime = Math.max(0, Math.min(this.config.MAX_DELTA_TIME, rawDt));

            // Update FPS counter every 0.5s
            this._frameCount += 1;
            this._fpsAccumulator += this.deltaTime;
            if (this._fpsAccumulator >= 0.5) {
                this.fps = Math.round(this._frameCount / this._fpsAccumulator);
                this._frameCount = 0;
                this._fpsAccumulator = 0;
            }

            this.update(this.deltaTime);
            this.render();
            this.inputManager.clearFrameState();

            this.rafId = window.requestAnimationFrame(this._boundTick);
        }

        stop() {
            this.isRunning = false;
            if (this.rafId !== null) {
                window.cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        }

        update(dt) {
            if (this.transitionAlpha > 0) {
                this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 1.8);
            }

            if (this.state === this.states.PAUSED) {
                return;
            }

            this.elapsedTime += dt;
            this._updateParticles(dt);

            if (this.state === this.states.LEVEL_INTRO) {
                this.introTimer += dt;
                if (this.introTimer >= this.introDuration) {
                    this.beginActiveGameplay();
                }
                return;
            }

            if (this.state === this.states.PLAYING) {
                this._updatePlayingState(dt);
            }
        }

        _updatePlayingState(dt) {
            const level = this.levelManager.getCurrentLevel();
            if (!level) return;

            this.timerManager.updateTimer(dt);
            this._emitHudUpdate();
            if (this.state !== this.states.PLAYING) {
                return;
            }

            level.elapsedTime += dt;
            const hazardMult = this.timerManager.getHazardSpeedMultiplier();
            const dangerLevel = this.timerManager.getDangerLevel();

            this.inputManager.update();
            this.shelterManager.updateShelters(dt, this.inputManager.getMousePosition());
            this.obstacleManager.updateObstacles(dt * hazardMult);
            this.hazardManager.updateHazards(dt, dangerLevel);
            level.hazards = this.hazardManager.getActiveHazards();
            this.connectionManager.update(dt);
            this.pathManager.update(dt);
            this.collisionManager.update(dt);
            this.scoreManager.update(dt);
            this.player.update(dt, this.inputManager, level, this.shelterManager, this.connectionManager, this.pathManager, this.collisionManager, this.challengeManager, this.scoreManager, this.audioManager);

            this.challengeManager.updateChallenges(dt, {
                level,
                timerManager: this.timerManager,
                connectionManager: this.connectionManager,
                shelterManager: this.shelterManager,
                hazardManager: this.hazardManager,
                dualTargetManager: this.dualTargetManager || null
            });

            if (this.hudManager) {
                this.hudManager.updateHUD(dt);
            }

            const chStatus = this.challengeManager.getChallengeStatus();
            if (chStatus.overallStatus === 'FAILED') {
                this.triggerGameOver(chStatus.feedbackMessage);
                return;
            }

            if (this.connectionManager.areObjectivesComplete(level)) {
                this.completeCurrentLevel();
                return;
            }

            // Revalidate active connections against dynamic obstacles & active hazards
            const dynamicObstacles = this.obstacleManager.getDynamicObstacles();
            const activeHazards = level.hazards;

            if (dynamicObstacles.length > 0 || activeHazards.length > 0) {
                const activeConns = this.connectionManager.getConnections();
                for (let i = activeConns.length - 1; i >= 0; i--) {
                    const conn = activeConns[i];
                    const hit = this.collisionManager.checkPathCollision(
                        conn.points,
                        dynamicObstacles,
                        activeHazards,
                        this.playfieldBounds
                    );
                    if (hit.collided) {
                        this.collisionManager.highlightCollision(hit.hitObject, hit.hitPoint);
                        this.connectionManager.removeConnection(conn.id);
                        this.connectionManager._setFeedback('LINK SEVERED BY MOVING HAZARD', 2.0);
                        this.scoreManager.recordConnectionPenalty('LINK SEVERED', `SEVERED-${conn.id}`);
                        if (this.audioManager) {
                            this.audioManager.playSound('hazard_warning');
                        }
                        if (this.hudManager) {
                            this.hudManager.showNotification('Link severed by moving hazard!', 'danger', 2.4);
                        }
                    }
                }
            }
        }

        _updateParticles(dt) {
            const w = this.config.LOGICAL_WIDTH;
            const h = this.config.LOGICAL_HEIGHT;

            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;

                if (p.y < -10) p.y = h + 10;
                if (p.x < -10) p.x = w + 10;
                if (p.x > w + 10) p.x = -10;
            }
        }

        render() {
            const ctx = this.ctx;
            if (!ctx) return;

            ctx.save();
            ctx.scale(this.dpr, this.dpr);

            this._renderBackground(ctx);

            if (this.state === this.states.MENU) {
                this._renderMenuBackdrop(ctx);
            } else {
                this._renderLevelEnvironment(ctx);
            }

            if (this.visualEffectsEnabled) {
                this._renderParticles(ctx);
                this._renderVignette(ctx);
            }

            if (this.state !== this.states.MENU) {
                this._renderSurvivalPressure(ctx);
                this._renderCanvasHUD(ctx);
            }

            if (this.transitionAlpha > 0) {
                ctx.fillStyle = `rgba(4, 8, 14, ${this.transitionAlpha})`;
                ctx.fillRect(0, 0, this.config.LOGICAL_WIDTH, this.config.LOGICAL_HEIGHT);
            }

            ctx.restore();
        }

        _renderBackground(ctx) {
            const w = this.config.LOGICAL_WIDTH;
            const h = this.config.LOGICAL_HEIGHT;
            const level = this.levelManager.getCurrentLevel();

            const bgColor = (this.state !== this.states.MENU && level && level.environment)
                ? level.environment.ambientColor
                : this.colors.BG_DEEP;

            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, w, h);

            const gridColor = (this.state !== this.states.MENU && level && level.environment)
                ? level.environment.gridTint
                : this.colors.GRID_LINE;

            ctx.strokeStyle = gridColor;
            ctx.lineWidth = 1;
            const gridSize = 48;

            ctx.beginPath();
            for (let x = 0; x <= w; x += gridSize) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
            }
            for (let y = 0; y <= h; y += gridSize) {
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
            }
            ctx.stroke();
        }

        _renderMenuBackdrop(ctx) {
            const level = this.levelManager.getCurrentLevel();
            if (!level) return;

            ctx.save();
            ctx.globalAlpha = 0.25;
            this._renderConnectionPaths(ctx, this.shelterManager.getAllShelters(), true);
            this.obstacleManager.renderObstacles(ctx);
            this.shelterManager.renderShelters(ctx);
            ctx.restore();
        }

        _renderLevelEnvironment(ctx) {
            const level = this.levelManager.getCurrentLevel();
            if (!level) return;

            // Playfield tactical border
            const pad = this.config.PLAYFIELD_PADDING;
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(pad, pad + 20, this.config.LOGICAL_WIDTH - pad * 2, this.config.LOGICAL_HEIGHT - pad * 2 - 20);
            ctx.restore();

            this.hazardManager.renderHazards(ctx);
            this.obstacleManager.renderObstacles(ctx);
            this.collisionManager.renderHighlights(ctx);
            this.connectionManager.render(
                ctx,
                this.pathManager.isDrawing ? null : this.inputManager.getMousePosition(),
                level
            );
            this.pathManager.renderPath(ctx);
            this.shelterManager.renderShelters(ctx);
            this.player.render(ctx);

            if (this.state === this.states.PLAYING) {
                this._drawPointerReticle(ctx);
            }
        }

        _drawObstacles(ctx, obstacles) {
            if (!Array.isArray(obstacles)) return;

            for (let i = 0; i < obstacles.length; i++) {
                const obs = obstacles[i];
                ctx.save();
                ctx.fillStyle = this.colors.OBSTACLE_FILL;
                ctx.strokeStyle = this.colors.OBSTACLE_STROKE;
                ctx.lineWidth = 2;

                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') {
                    ctx.roundRect(obs.x, obs.y, obs.width, obs.height, 8);
                } else {
                    ctx.rect(obs.x, obs.y, obs.width, obs.height);
                }
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
                ctx.fillRect(obs.x + 8, obs.y + 8, obs.width - 16, 6);
                ctx.restore();
            }
        }

        _drawHazards(ctx, hazards) {
            if (!Array.isArray(hazards) || hazards.length === 0) return;

            const pulse = 0.85 + Math.sin(this.elapsedTime * 2.5) * 0.15;
            for (let i = 0; i < hazards.length; i++) {
                const hz = hazards[i];
                ctx.save();
                const grad = ctx.createRadialGradient(hz.x, hz.y, 4, hz.x, hz.y, hz.radius * pulse);
                grad.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
                grad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(hz.x, hz.y, hz.radius * pulse, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
                ctx.setLineDash([6, 6]);
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }

        _renderConnectionPaths(ctx, shelters, dashed) {
            if (!Array.isArray(shelters) || shelters.length < 2) return;

            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.lineWidth = 2;
            if (dashed) {
                ctx.setLineDash([8, 8]);
                ctx.lineDashOffset = -this.elapsedTime * 20;
            }
            ctx.beginPath();
            ctx.moveTo(shelters[0].x, shelters[0].y);
            for (let i = 1; i < shelters.length; i++) {
                ctx.lineTo(shelters[i].x, shelters[i].y);
            }
            ctx.stroke();
            ctx.restore();
        }

        _drawShelters(ctx, shelters) {
            if (!Array.isArray(shelters)) return;

            const pulse = 1 + Math.sin(this.elapsedTime * 3) * 0.12;

            for (let i = 0; i < shelters.length; i++) {
                const shelter = shelters[i];
                const roleColor = shelter.role === 'source'
                    ? this.colors.ACCENT_PRIMARY
                    : shelter.role === 'target'
                        ? this.colors.ACCENT_SAFE
                        : this.colors.ACCENT_SIGNAL;

                ctx.save();

                ctx.strokeStyle = roleColor;
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(shelter.x, shelter.y, 26 * pulse, 0, Math.PI * 2);
                ctx.stroke();

                ctx.globalAlpha = 1;
                ctx.fillStyle = '#0f172a';
                ctx.strokeStyle = roleColor;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(shelter.x, shelter.y, 16, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = roleColor;
                ctx.beginPath();
                ctx.arc(shelter.x, shelter.y, 5, 0, Math.PI * 2);
                ctx.fill();

                ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
                ctx.fillStyle = this.colors.TEXT_PRIMARY;
                ctx.textAlign = 'center';
                ctx.fillText(shelter.label.toUpperCase(), shelter.x, shelter.y + 38);

                ctx.restore();
            }
        }

        _drawPointerReticle(ctx) {
            const pointer = this.inputManager.getPointer();
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(pointer.x, pointer.y, pointer.isDown ? 10 : 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        _renderCanvasHUD(ctx) {
            const w = this.config.LOGICAL_WIDTH;
            ctx.save();
            ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
            ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.textAlign = 'right';
            ctx.fillText(`FPS: ${this.fps}  |  ESC: PAUSE  |  R: RESTART`, w - 24, 62);
            ctx.restore();
        }

        _renderParticles(ctx) {
            ctx.save();
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                ctx.fillStyle = `rgba(226, 232, 240, ${p.alpha})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        _renderSurvivalPressure(ctx) {
            if (!this.timerManager) return;
            const alert = this.timerManager.getAlertState();
            if (alert === 'NORMAL') return;

            const w = this.config.LOGICAL_WIDTH;
            const h = this.config.LOGICAL_HEIGHT;
            const pulse = alert === 'CRITICAL'
                ? 0.08 + Math.abs(Math.sin(this.elapsedTime * 5)) * 0.14
                : 0.06;

            ctx.save();
            ctx.strokeStyle = alert === 'CRITICAL'
                ? `rgba(239, 68, 68, ${pulse * 2.5})`
                : `rgba(245, 158, 11, ${pulse * 2})`;
            ctx.lineWidth = 8;
            ctx.strokeRect(4, 4, w - 8, h - 8);
            ctx.restore();
        }

        _renderVignette(ctx) {
            const w = this.config.LOGICAL_WIDTH;
            const h = this.config.LOGICAL_HEIGHT;
            const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.72);
            grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
            grad.addColorStop(1, 'rgba(4, 8, 14, 0.55)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
        }

        destroy() {
            this.stop();
            window.removeEventListener('resize', this._onResize);
            if (this.inputManager) {
                this.inputManager.destroy();
            }
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
