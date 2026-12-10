/**
 * G0668 - SHELTER NETWORK
 * Phase 17: Main Menu, Level Selection, Settings, Achievements & How To Play Manager
 */

(function (global) {
    'use strict';

    const MENU_SCREENS = Object.freeze({
        MAIN: 'MAIN',
        LEVEL_SELECT: 'LEVEL_SELECT',
        SETTINGS: 'SETTINGS',
        ACHIEVEMENTS: 'ACHIEVEMENTS',
        HOW_TO_PLAY: 'HOW_TO_PLAY'
    });

    const SETTINGS_STORAGE_KEY = 'g0668_shelter_network_settings_v1';

    class MenuManager {
        constructor(options = {}) {
            this.storageKey = options.storageKey || SETTINGS_STORAGE_KEY;
            this.storage = options.storage !== undefined ? options.storage : this._getSafeStorage();

            this.game = null;
            this.dom = {};
            this.activeScreen = MENU_SCREENS.MAIN;
            this.returnToPause = false;
            this.isInitialized = false;
            this.animTime = 0;

            this.settings = {
                visualEffects: true,
                graphicsQuality: 'high'
            };

            this._loadSettings();
        }

        _getSafeStorage() {
            try {
                if (typeof global.localStorage !== 'undefined') {
                    return global.localStorage;
                }
            } catch (_err) {
                return null;
            }
            return null;
        }

        _loadSettings() {
            if (!this.storage) return;
            try {
                const raw = this.storage.getItem(this.storageKey);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') return;

                if (typeof parsed.visualEffects === 'boolean') {
                    this.settings.visualEffects = parsed.visualEffects;
                }
                if (parsed.graphicsQuality === 'high' || parsed.graphicsQuality === 'standard') {
                    this.settings.graphicsQuality = parsed.graphicsQuality;
                }
            } catch (_err) {
                // Keep defaults on corrupted settings
            }
        }

        _saveSettings() {
            if (!this.storage) return;
            try {
                this.storage.setItem(this.storageKey, JSON.stringify(this.settings));
            } catch (_err) {
                // Ignore storage quota errors
            }
        }

        initializeMenu(game, domRefs = {}) {
            this.game = game;
            this.dom = domRefs;

            if (this.game && typeof this.game.applySettings === 'function') {
                this.game.applySettings(this.settings);
            }

            if (!this.isInitialized) {
                this._bindDomEvents();
                this.isInitialized = true;
            }

            this.showMainMenu();
        }

        _bindDomEvents() {
            const d = this.dom;
            const clickSound = () => {
                if (this.game && this.game.audioManager) {
                    this.game.audioManager.unlockAudio();
                    this.game.audioManager.playSound('ui_click');
                }
            };

            if (d.btnPlayGame) {
                d.btnPlayGame.addEventListener('click', () => {
                    clickSound();
                    this.startNewGame();
                });
            }
            if (d.btnContinue) {
                d.btnContinue.addEventListener('click', () => {
                    clickSound();
                    this.continueGame();
                });
            }
            if (d.btnLevelSelect) {
                d.btnLevelSelect.addEventListener('click', () => {
                    clickSound();
                    this.showLevelSelection();
                });
            }
            if (d.btnSettings) {
                d.btnSettings.addEventListener('click', () => {
                    clickSound();
                    this.returnToPause = false;
                    this.showSettings();
                });
            }
            if (d.btnAchievements) {
                d.btnAchievements.addEventListener('click', () => {
                    clickSound();
                    this.showAchievements();
                });
            }
            if (d.btnHowToPlay) {
                d.btnHowToPlay.addEventListener('click', () => {
                    clickSound();
                    this.showHowToPlay();
                });
            }
            if (d.backButtons && typeof d.backButtons.forEach === 'function') {
                d.backButtons.forEach((btn) => {
                    btn.addEventListener('click', () => {
                        clickSound();
                        if (this.returnToPause && this.activeScreen === MENU_SCREENS.SETTINGS) {
                            this.returnToPause = false;
                            if (d.settingsScreen) d.settingsScreen.classList.add('hidden');
                            if (d.stateModal) d.stateModal.classList.remove('hidden');
                            return;
                        }
                        this.showMainMenu();
                    });
                });
            }
        }

        _setScreen(screenName) {
            this.activeScreen = screenName;
            this.renderMenu();
        }

        showMainMenu() {
            this.returnToPause = false;
            this._setScreen(MENU_SCREENS.MAIN);
        }

        showLevelSelection() {
            this._setScreen(MENU_SCREENS.LEVEL_SELECT);
        }

        showSettings(fromPause = false) {
            this.returnToPause = Boolean(fromPause);
            this._syncSettingsControls();
            this._setScreen(MENU_SCREENS.SETTINGS);
        }

        showAchievements() {
            this._renderAchievementsList();
            this._setScreen(MENU_SCREENS.ACHIEVEMENTS);
        }

        showHowToPlay() {
            this._setScreen(MENU_SCREENS.HOW_TO_PLAY);
        }

        startNewGame() {
            if (!this.game) return false;
            return this.game.startLevel(1);
        }

        continueGame() {
            if (!this.game || !this.game.progressionManager) return false;
            const targetId = this.game.progressionManager.state.currentLevelId || 1;
            const safeId = this.game.progressionManager.canStartLevel(targetId) ? targetId : 1;
            return this.game.startLevel(safeId);
        }

        returnToMainMenu() {
            this.returnToPause = false;
            if (this.game) {
                this.game.returnToMenu();
            }
            this.showMainMenu();
        }

        handleMenuInput(event) {
            if (!event) return;
            if (event.code === 'Escape' && this.activeScreen !== MENU_SCREENS.MAIN) {
                if (this.returnToPause && this.activeScreen === MENU_SCREENS.SETTINGS) {
                    this.returnToPause = false;
                    if (this.dom.settingsScreen) this.dom.settingsScreen.classList.add('hidden');
                    if (this.dom.stateModal) this.dom.stateModal.classList.remove('hidden');
                    return;
                }
                this.showMainMenu();
            }
        }

        updateMenu(deltaTime) {
            this.animTime += deltaTime;
        }

        renderMenu() {
            const d = this.dom;
            const s = this.activeScreen;

            if (d.mainPanel) d.mainPanel.classList.toggle('hidden', s !== MENU_SCREENS.MAIN);
            if (d.levelSelectPanel) d.levelSelectPanel.classList.toggle('hidden', s !== MENU_SCREENS.LEVEL_SELECT);
            if (d.settingsScreen) d.settingsScreen.classList.toggle('hidden', s !== MENU_SCREENS.SETTINGS);
            if (d.achievementsPanel) d.achievementsPanel.classList.toggle('hidden', s !== MENU_SCREENS.ACHIEVEMENTS);
            if (d.howToPlayPanel) d.howToPlayPanel.classList.toggle('hidden', s !== MENU_SCREENS.HOW_TO_PLAY);

            this.renderMenuButtons();
        }

        renderMenuButtons() {
            const d = this.dom;
            if (!d.btnContinue || !this.game || !this.game.progressionManager) return;

            const prog = this.game.progressionManager;
            const curId = prog.state.currentLevelId || 1;
            const hasProgress = prog.state.completedLevels.length > 0 || curId > 1;

            d.btnContinue.disabled = !hasProgress;
            d.btnContinue.textContent = hasProgress ? `CONTINUE (LVL 0${curId})` : 'CONTINUE';
        }

        _syncSettingsControls() {
            const d = this.dom;
            const audio = this.game ? this.game.audioManager : null;

            if (audio) {
                if (d.masterVol) d.masterVol.value = String(audio.settings.masterVolume);
                if (d.musicVol) d.musicVol.value = String(audio.settings.musicVolume);
                if (d.sfxVol) d.sfxVol.value = String(audio.settings.sfxVolume);
                if (d.masterVolVal) d.masterVolVal.textContent = `${audio.settings.masterVolume}%`;
                if (d.musicVolVal) d.musicVolVal.textContent = `${audio.settings.musicVolume}%`;
                if (d.sfxVolVal) d.sfxVolVal.textContent = `${audio.settings.sfxVolume}%`;
                if (d.muteToggle) d.muteToggle.checked = Boolean(audio.settings.muted);
            }

            if (d.visualEffectsToggle) {
                d.visualEffectsToggle.checked = Boolean(this.settings.visualEffects);
            }
            if (d.graphicsQualitySelect) {
                d.graphicsQualitySelect.value = this.settings.graphicsQuality;
            }
        }

        updateSetting(key, value) {
            if (key === 'visualEffects') {
                this.settings.visualEffects = Boolean(value);
            } else if (key === 'graphicsQuality') {
                this.settings.graphicsQuality = value === 'standard' ? 'standard' : 'high';
            }
            this._saveSettings();
            if (this.game && typeof this.game.applySettings === 'function') {
                this.game.applySettings(this.settings);
            }
        }

        _renderAchievementsList() {
            const d = this.dom;
            if (!d.achievementsList || !this.game || !this.game.progressionManager) return;

            const { ACHIEVEMENTS } = global.ShelterNetwork;
            const prog = this.game.progressionManager;
            const all = Object.values(ACHIEVEMENTS);
            let unlockedCount = 0;

            d.achievementsList.innerHTML = '';
            all.forEach((ach) => {
                const unlocked = prog.hasAchievement(ach.id);
                if (unlocked) unlockedCount += 1;

                const item = document.createElement('div');
                item.className = `ach-card${unlocked ? ' unlocked' : ' locked'}`;
                item.innerHTML = `
                    <div class="ach-icon">${unlocked ? '★' : '🔒'}</div>
                    <div class="ach-info">
                        <div class="ach-title">${ach.title}</div>
                        <div class="ach-desc">${ach.description}</div>
                    </div>
                    <div class="ach-badge">${unlocked ? 'UNLOCKED' : 'LOCKED'}</div>
                `;
                d.achievementsList.appendChild(item);
            });

            if (d.achievementsSummary) {
                d.achievementsSummary.textContent = `${unlockedCount} / ${all.length} ACHIEVEMENTS UNLOCKED`;
            }
        }

        resetMenu() {
            this.returnToPause = false;
            this.showMainMenu();
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.MENU_SCREENS = MENU_SCREENS;
    global.ShelterNetwork.MenuManager = MenuManager;
})(typeof window !== 'undefined' ? window : globalThis);
