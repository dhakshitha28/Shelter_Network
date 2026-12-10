/**
 * G0668 - SHELTER NETWORK
 * Phase 17: Main Entry Point, MenuManager, Settings & Pause Integration
 */

(function (global) {
    'use strict';

    function initApp() {
        const { Game, MenuManager, GAME_STATES } = global.ShelterNetwork;

        const canvas = document.getElementById('game-canvas');
        const menuScreen = document.getElementById('menu-screen');
        const hudOverlay = document.getElementById('hud-overlay');
        const mainMenuPanel = document.getElementById('main-menu-panel');
        const levelSelectPanel = document.getElementById('level-select-panel');
        const achievementsPanel = document.getElementById('achievements-panel');
        const howToPlayPanel = document.getElementById('how-to-play-panel');
        const settingsScreen = document.getElementById('settings-screen');

        const btnPlayGame = document.getElementById('btn-play-game');
        const btnContinue = document.getElementById('btn-continue');
        const btnLevelSelect = document.getElementById('btn-level-select');
        const btnSettings = document.getElementById('btn-settings');
        const btnAchievements = document.getElementById('btn-achievements');
        const btnHowToPlay = document.getElementById('btn-how-to-play');
        const backButtons = document.querySelectorAll('.menu-back-btn');

        const levelCardsContainer = document.getElementById('level-cards');
        const campaignProgressText = document.getElementById('campaign-progress-text');
        const campaignProgressFill = document.getElementById('campaign-progress-fill');
        const selectedLevelInfo = document.getElementById('selected-level-info');
        const playBtn = document.getElementById('play-btn');
        const resetProgressBtn = document.getElementById('reset-progress-btn');

        const achievementsList = document.getElementById('achievements-list');
        const achievementsSummary = document.getElementById('achievements-summary');

        const masterVol = document.getElementById('setting-master-vol');
        const musicVol = document.getElementById('setting-music-vol');
        const sfxVol = document.getElementById('setting-sfx-vol');
        const masterVolVal = document.getElementById('setting-master-val');
        const musicVolVal = document.getElementById('setting-music-val');
        const sfxVolVal = document.getElementById('setting-sfx-val');
        const muteToggle = document.getElementById('setting-mute');
        const visualEffectsToggle = document.getElementById('setting-vfx');
        const graphicsQualitySelect = document.getElementById('setting-quality');
        const fullscreenBtn = document.getElementById('setting-fullscreen-btn');

        const muteBtn = document.getElementById('mute-btn');
        const restartBtn = document.getElementById('restart-btn');
        const pauseBtn = document.getElementById('pause-btn');
        const menuBtn = document.getElementById('menu-btn');
        const hudLevelCode = document.getElementById('hud-level-code');
        const hudLevelName = document.getElementById('hud-level-name');
        const hudScoreValue = document.getElementById('hud-score-value');
        const hudScoreDelta = document.getElementById('hud-score-delta');
        const hudTimer = document.getElementById('hud-timer');
        const hudSurvivalBadge = document.getElementById('hud-survival-badge');
        const hudTimerValue = document.getElementById('hud-timer-value');
        const hudTimerBar = document.getElementById('hud-timer-bar');
        const hudShelterStatus = document.getElementById('hud-shelter-status');
        const hudConnectionStatus = document.getElementById('hud-connection-status');
        const hudHazardPanel = document.getElementById('hud-hazard-panel');
        const hudHazardStatus = document.getElementById('hud-hazard-status');
        const hudLevelProgress = document.getElementById('hud-level-progress');
        const hudChallengeStatus = document.getElementById('hud-challenge-status');
        const hudNotifications = document.getElementById('hud-notifications');

        const introOverlay = document.getElementById('intro-overlay');
        const introCode = document.getElementById('intro-code');
        const introTitle = document.getElementById('intro-title');
        const introDesc = document.getElementById('intro-desc');
        const introObjectives = document.getElementById('intro-objectives');
        const introSkipBtn = document.getElementById('intro-skip-btn');

        const stateModal = document.getElementById('state-modal');
        const modalBadge = document.getElementById('modal-badge');
        const modalTitle = document.getElementById('modal-title');
        const modalMessage = document.getElementById('modal-message');
        const modalRewards = document.getElementById('modal-rewards');
        const modalPrimaryBtn = document.getElementById('modal-primary-btn');
        const modalRestartBtn = document.getElementById('modal-restart-btn');
        const modalSettingsBtn = document.getElementById('modal-settings-btn');
        const modalMenuBtn = document.getElementById('modal-menu-btn');

        if (!canvas) {
            console.error('Shelter Network: Canvas element #game-canvas not found.');
            return;
        }

        const MODAL_COPY = {
            [GAME_STATES.PAUSED]: {
                badge: 'SYSTEM PAUSED',
                title: 'SECTOR PAUSED',
                message: 'Simulation suspended. Resume operations, adjust settings, or restart the current sector.',
                primaryLabel: 'RESUME'
            },
            [GAME_STATES.LEVEL_COMPLETE]: {
                badge: 'SECTOR SECURED',
                title: 'LEVEL COMPLETE',
                message: 'All required shelter connections stabilized. Proceed to the next sector.',
                primaryLabel: 'NEXT LEVEL'
            },
            [GAME_STATES.GAME_OVER]: {
                badge: 'SIGNAL LOST',
                title: 'GAME OVER',
                message: 'Shelter network integrity failed. Restart the sector to try again.',
                primaryLabel: 'RETRY SECTOR'
            },
            [GAME_STATES.VICTORY]: {
                badge: 'CAMPAIGN COMPLETE',
                title: 'VICTORY',
                message: 'All five sectors of the Shelter Network have been successfully united.',
                primaryLabel: 'PLAY AGAIN'
            }
        };

        const renderRewardSummary = (reward) => {
            if (!modalRewards) return;
            if (!reward) {
                modalRewards.classList.add('hidden');
                modalRewards.innerHTML = '';
                return;
            }

            const starsCount = reward.stars || 1;
            const starsStr = '★'.repeat(starsCount) + '☆'.repeat(3 - starsCount);
            const sb = reward.scoreBreakdown;
            const breakdownHtml = sb
                ? `<div style="font-size:0.75rem;color:#94a3b8;">Base: +${sb.levelBase} • Links: +${sb.connectionPoints + sb.connectionBonus} • Time: +${sb.timeBonus} • Survival: +${sb.survivalBonus} • Challenges: +${sb.challengeBonus}${sb.penalties ? ` • Penalties: -${sb.penalties}` : ''}</div>`
                : '';

            const achList = Array.isArray(reward.newlyUnlockedAchievements) && reward.newlyUnlockedAchievements.length > 0
                ? reward.newlyUnlockedAchievements
                : (reward.earnedBadges || []);

            const badgesHtml = achList
                .map((b) => `<span class="reward-badge">${b.replace(/_/g, ' ')}</span>`)
                .join('');

            modalRewards.innerHTML = `
                <div style="font-size:1.25rem;color:#f59e0b;letter-spacing:0.2em;">${starsStr}</div>
                <div>Sector Score: <strong>${reward.score.toLocaleString()}</strong> • Best: <strong>${reward.bestScore.toLocaleString()}</strong></div>
                ${breakdownHtml}
                <div>Campaign: <strong>${reward.completionPercentage}%</strong></div>
                <div class="reward-badges">${badgesHtml}</div>
            `;
            modalRewards.classList.remove('hidden');
        };

        const menuManager = new MenuManager();

        const syncOverlayState = (state, _prevState, currentLevel, reward, failureReason) => {
            const isMenu = state === GAME_STATES.MENU;
            const isIntro = state === GAME_STATES.LEVEL_INTRO;

            menuScreen.classList.toggle('hidden', !isMenu);
            hudOverlay.classList.toggle('hidden', isMenu || isIntro);
            introOverlay.classList.toggle('hidden', !isIntro);

            if (isIntro && currentLevel) {
                introCode.textContent = currentLevel.code;
                introTitle.textContent = currentLevel.name;
                introDesc.textContent = currentLevel.description;
                introObjectives.textContent = currentLevel.objectives.summary;

                const bar = introOverlay.querySelector('.intro-loading-bar');
                if (bar) {
                    bar.style.animation = 'none';
                    void bar.offsetWidth;
                    bar.style.animation = '';
                }
            }

            if (!isMenu && currentLevel) {
                hudLevelCode.textContent = currentLevel.code;
                hudLevelName.textContent = currentLevel.name;
            }

            const modalSpec = MODAL_COPY[state];
            if (modalSpec) {
                modalBadge.textContent = modalSpec.badge;
                modalTitle.textContent = modalSpec.title;
                modalMessage.textContent = (state === GAME_STATES.GAME_OVER && failureReason)
                    ? failureReason
                    : modalSpec.message;
                modalPrimaryBtn.textContent = modalSpec.primaryLabel;
                if (modalSettingsBtn) {
                    modalSettingsBtn.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
                }
                renderRewardSummary(
                    (state === GAME_STATES.LEVEL_COMPLETE || state === GAME_STATES.VICTORY) ? reward : null
                );
                stateModal.classList.remove('hidden');
            } else {
                stateModal.classList.add('hidden');
            }

            if (isMenu) {
                renderLevelCards();
                updateSelectedDisplay(currentLevel);
                menuManager.renderMenuButtons();
            }
        };

        const game = new Game(canvas, {
            onStateChange: syncOverlayState
        });

        if (!game.isValid) {
            return;
        }

        game.attachHUD({
            levelCode: hudLevelCode,
            levelName: hudLevelName,
            scoreValue: hudScoreValue,
            scoreDelta: hudScoreDelta,
            timerBox: hudTimer,
            timerValue: hudTimerValue,
            timerBar: hudTimerBar,
            survivalBadge: hudSurvivalBadge,
            shelterStatus: hudShelterStatus,
            connectionStatus: hudConnectionStatus,
            hazardPanel: hudHazardPanel,
            hazardStatus: hudHazardStatus,
            levelProgress: hudLevelProgress,
            challengeStatus: hudChallengeStatus,
            notifications: hudNotifications
        });

        const updateSelectedDisplay = (level) => {
            if (!level || !selectedLevelInfo) return;
            const prog = game.progressionManager.getLevelProgress(level.id);
            playBtn.textContent = prog.completed ? 'REPLAY SECTOR' : 'PLAY SECTOR';
            selectedLevelInfo.innerHTML = `Selected: <strong>${level.code} – ${level.name}</strong>`;
        };

        const renderLevelCards = () => {
            const levels = game.levelManager.getAllLevels();
            const activeLevel = game.levelManager.getCurrentLevel();
            const pct = game.progressionManager.getCompletionPercentage();
            const totalScore = game.progressionManager.getTotalScore();

            if (campaignProgressText) {
                campaignProgressText.textContent = `CAMPAIGN PROGRESS: ${pct}% • TOTAL SCORE: ${totalScore.toLocaleString()}`;
            }
            if (campaignProgressFill) {
                campaignProgressFill.style.width = `${pct}%`;
            }

            levelCardsContainer.innerHTML = '';

            levels.forEach((level) => {
                const prog = game.progressionManager.getLevelProgress(level.id);
                const isSelected = activeLevel && activeLevel.id === level.id;

                const card = document.createElement('button');
                card.type = 'button';
                card.className = [
                    'level-card',
                    isSelected ? 'selected' : '',
                    !prog.unlocked ? 'locked' : '',
                    prog.completed ? 'completed' : ''
                ].filter(Boolean).join(' ');
                card.dataset.levelId = String(level.id);
                card.disabled = !prog.unlocked;

                const diffClass = level.difficulty.toLowerCase();
                const statusHtml = !prog.unlocked
                    ? `<span class="status-locked">🔒 Complete LVL 0${level.id - 1}</span>`
                    : prog.completed
                        ? `<span class="status-completed">✓ COMPLETED</span>`
                        : `<span class="status-unlocked">● UNLOCKED</span>`;

                const scoreHtml = prog.bestScore > 0
                    ? `<span class="level-best-score">${'★'.repeat(prog.bestStars || 1)} ${prog.bestScore.toLocaleString()}</span>`
                    : '';

                card.innerHTML = `
                    <div class="level-card-top">
                        <span class="level-code">${level.code}</span>
                        <span class="difficulty-pill ${diffClass}">${level.difficulty}</span>
                    </div>
                    <div class="level-name">${level.name}</div>
                    <div class="level-desc">${level.objectives.summary}</div>
                    <div class="level-status-row">
                        ${statusHtml}
                        ${scoreHtml}
                    </div>
                `;

                if (prog.unlocked) {
                    card.addEventListener('click', () => {
                        game.selectLevel(level.id);
                        updateSelectedDisplay(level);
                        renderLevelCards();
                    });

                    card.addEventListener('dblclick', () => {
                        game.startLevel(level.id);
                    });
                }

                levelCardsContainer.appendChild(card);
            });
        };

        menuManager.initializeMenu(game, {
            mainPanel: mainMenuPanel,
            levelSelectPanel: levelSelectPanel,
            settingsScreen: settingsScreen,
            achievementsPanel: achievementsPanel,
            howToPlayPanel: howToPlayPanel,
            stateModal: stateModal,
            btnPlayGame: btnPlayGame,
            btnContinue: btnContinue,
            btnLevelSelect: btnLevelSelect,
            btnSettings: btnSettings,
            btnAchievements: btnAchievements,
            btnHowToPlay: btnHowToPlay,
            backButtons: backButtons,
            achievementsList: achievementsList,
            achievementsSummary: achievementsSummary,
            masterVol: masterVol,
            musicVol: musicVol,
            sfxVol: sfxVol,
            masterVolVal: masterVolVal,
            musicVolVal: musicVolVal,
            sfxVolVal: sfxVolVal,
            muteToggle: muteToggle,
            visualEffectsToggle: visualEffectsToggle,
            graphicsQualitySelect: graphicsQualitySelect
        });

        const syncMuteLabel = () => {
            if (!muteBtn || !game.audioManager) return;
            muteBtn.textContent = game.audioManager.settings.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
            if (muteToggle) muteToggle.checked = game.audioManager.settings.muted;
        };
        game.onMuteChange = syncMuteLabel;
        syncMuteLabel();

        if (masterVol) {
            masterVol.addEventListener('input', (e) => {
                game.audioManager.setMasterVolume(e.target.value);
                if (masterVolVal) masterVolVal.textContent = `${game.audioManager.settings.masterVolume}%`;
            });
        }
        if (musicVol) {
            musicVol.addEventListener('input', (e) => {
                game.audioManager.setMusicVolume(e.target.value);
                if (musicVolVal) musicVolVal.textContent = `${game.audioManager.settings.musicVolume}%`;
            });
        }
        if (sfxVol) {
            sfxVol.addEventListener('input', (e) => {
                game.audioManager.setSFXVolume(e.target.value);
                if (sfxVolVal) sfxVolVal.textContent = `${game.audioManager.settings.sfxVolume}%`;
            });
        }
        if (muteToggle) {
            muteToggle.addEventListener('change', (e) => {
                if (e.target.checked) game.audioManager.muteAudio();
                else game.audioManager.unmuteAudio();
                syncMuteLabel();
            });
        }
        if (visualEffectsToggle) {
            visualEffectsToggle.addEventListener('change', (e) => {
                menuManager.updateSetting('visualEffects', e.target.checked);
            });
        }
        if (graphicsQualitySelect) {
            graphicsQualitySelect.addEventListener('change', (e) => {
                menuManager.updateSetting('graphicsQuality', e.target.value);
            });
        }
        if (fullscreenBtn) {
            fullscreenBtn.addEventListener('click', () => {
                try {
                    if (!document.fullscreenElement) {
                        document.documentElement.requestFullscreen().catch(() => {});
                    } else {
                        document.exitFullscreen().catch(() => {});
                    }
                } catch (_err) {
                    // Ignore fullscreen errors if unsupported
                }
            });
        }

        if (muteBtn) {
            muteBtn.addEventListener('click', () => {
                game.audioManager.unlockAudio();
                game.audioManager.toggleMute();
                syncMuteLabel();
            });
        }

        playBtn.addEventListener('click', () => {
            game.audioManager.unlockAudio();
            game.audioManager.playSound('ui_click');
            const current = game.levelManager.getCurrentLevel();
            game.startLevel(current ? current.id : 1);
        });

        resetProgressBtn.addEventListener('click', () => {
            game.resetProgression();
            renderLevelCards();
            updateSelectedDisplay(game.levelManager.getCurrentLevel());
            menuManager.renderMenuButtons();
        });

        introSkipBtn.addEventListener('click', () => {
            game.beginActiveGameplay();
        });

        restartBtn.addEventListener('click', () => {
            game.restartLevel();
        });

        pauseBtn.addEventListener('click', () => {
            game.togglePause();
        });

        menuBtn.addEventListener('click', () => {
            menuManager.returnToMainMenu();
        });

        if (modalSettingsBtn) {
            modalSettingsBtn.addEventListener('click', () => {
                stateModal.classList.add('hidden');
                menuManager.showSettings(true);
            });
        }

        modalPrimaryBtn.addEventListener('click', () => {
            if (game.state === GAME_STATES.PAUSED) {
                game.resume();
            } else if (game.state === GAME_STATES.LEVEL_COMPLETE) {
                game.advanceToNextLevel();
            } else if (game.state === GAME_STATES.GAME_OVER) {
                game.restartLevel();
            } else if (game.state === GAME_STATES.VICTORY) {
                game.startLevel(1);
            }
        });

        modalRestartBtn.addEventListener('click', () => {
            game.restartLevel();
        });

        modalMenuBtn.addEventListener('click', () => {
            menuManager.returnToMainMenu();
        });

        window.addEventListener('keydown', (e) => {
            if (game.state === GAME_STATES.MENU || !settingsScreen.classList.contains('hidden')) {
                menuManager.handleMenuInput(e);
            }
        });

        renderLevelCards();
        updateSelectedDisplay(game.levelManager.getCurrentLevel());
        syncOverlayState(game.state, null, game.levelManager.getCurrentLevel(), null, '');
        game.start();

        global.ShelterNetwork.instance = game;
        global.ShelterNetwork.menuManager = menuManager;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
})(window);
