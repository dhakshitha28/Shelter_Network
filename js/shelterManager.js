/**
 * G0668 - SHELTER NETWORK
 * Phase 4: Reusable ShelterManager
 */

(function (global) {
    'use strict';

    class ShelterManager {
        /**
         * @param {{ minX: number, maxX: number, minY: number, maxY: number }} bounds
         */
        constructor(bounds) {
            this.bounds = bounds || { minX: 56, maxX: 1224, minY: 76, maxY: 664 };
            this.shelters = [];
            this.shelterMap = new Map();
            this.lastLevelConfig = null;
        }

        _clampShelterPosition(shelter) {
            const halfW = shelter.width / 2;
            const halfH = shelter.height / 2;
            const minX = this.bounds.minX + halfW;
            const maxX = this.bounds.maxX - halfW;
            const minY = this.bounds.minY + halfH;
            const maxY = this.bounds.maxY - halfH;

            shelter.x = Math.max(minX, Math.min(maxX, shelter.x));
            shelter.y = Math.max(minY, Math.min(maxY, shelter.y));
            shelter.getBounds();
        }

        createShelter(config) {
            if (!config || !config.id) {
                console.warn('ShelterManager: Cannot create shelter without a valid id.');
                return null;
            }

            const id = String(config.id);
            if (this.shelterMap.has(id)) {
                console.warn(`ShelterManager: Duplicate shelter ID "${id}" ignored.`);
                return null;
            }

            const { Shelter } = global.ShelterNetwork;
            const shelter = new Shelter(config);
            this._clampShelterPosition(shelter);

            this.shelters.push(shelter);
            this.shelterMap.set(id, shelter);
            return shelter;
        }

        removeShelter(id) {
            const key = String(id);
            if (!this.shelterMap.has(key)) return false;

            this.shelterMap.delete(key);
            const idx = this.shelters.findIndex((s) => s.id === key);
            if (idx !== -1) {
                this.shelters.splice(idx, 1);
            }
            return true;
        }

        getShelterById(id) {
            return this.shelterMap.get(String(id)) || null;
        }

        getAllShelters() {
            return this.shelters;
        }

        selectShelter(id) {
            const shelter = this.getShelterById(id);
            if (!shelter || !shelter.canSelect()) {
                return false;
            }
            shelter.isSelected = true;
            return true;
        }

        deselectShelter(id) {
            const shelter = this.getShelterById(id);
            if (!shelter) return false;
            shelter.isSelected = false;
            return true;
        }

        toggleShelterSelection(id) {
            const shelter = this.getShelterById(id);
            if (!shelter || !shelter.canSelect()) return false;
            shelter.isSelected = !shelter.isSelected;
            return true;
        }

        getSelectedShelters() {
            return this.shelters.filter((s) => s.isSelected);
        }

        getSelectedCount() {
            let count = 0;
            for (let i = 0; i < this.shelters.length; i++) {
                if (this.shelters[i].isSelected) count += 1;
            }
            return count;
        }

        findShelterAt(x, y) {
            for (let i = 0; i < this.shelters.length; i++) {
                if (this.shelters[i].containsPoint(x, y)) {
                    return this.shelters[i];
                }
            }
            return null;
        }

        loadFromLevel(levelConfig) {
            this.shelters.length = 0;
            this.shelterMap.clear();
            this.lastLevelConfig = levelConfig || null;

            if (!levelConfig || !Array.isArray(levelConfig.shelters)) {
                return;
            }

            for (let i = 0; i < levelConfig.shelters.length; i++) {
                this.createShelter(levelConfig.shelters[i]);
            }
        }

        resetShelters(levelConfig) {
            if (levelConfig) {
                this.loadFromLevel(levelConfig);
                return;
            }
            for (let i = 0; i < this.shelters.length; i++) {
                this.shelters[i].resetState();
            }
        }

        updateShelters(dt, pointerPos) {
            for (let i = 0; i < this.shelters.length; i++) {
                const shelter = this.shelters[i];
                shelter.isHovered = pointerPos
                    ? shelter.containsPoint(pointerPos.x, pointerPos.y)
                    : false;
                shelter.update(dt);
            }
        }

        renderShelters(ctx) {
            for (let i = 0; i < this.shelters.length; i++) {
                this.shelters[i].render(ctx);
            }
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.ShelterManager = ShelterManager;
})(typeof window !== 'undefined' ? window : globalThis);
