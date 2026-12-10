/**
 * G0668 - SHELTER NETWORK
 * Phase 1: Core Configuration & Five-Level Foundation
 */

(function (global) {
    'use strict';

    const GAME_STATES = Object.freeze({
        MENU: 'MENU',
        LEVEL_INTRO: 'LEVEL_INTRO',
        PLAYING: 'PLAYING',
        PAUSED: 'PAUSED',
        LEVEL_COMPLETE: 'LEVEL_COMPLETE',
        GAME_OVER: 'GAME_OVER',
        VICTORY: 'VICTORY'
    });

    const GAME_CONFIG = Object.freeze({
        GAME_ID: 'G0668',
        TITLE: 'SHELTER NETWORK',
        SUBTITLE: '2D SURVIVAL CONNECTION SYSTEM',
        VERSION: '0.17.0-phase17',
        LOGICAL_WIDTH: 1280,
        LOGICAL_HEIGHT: 720,
        PLAYFIELD_PADDING: 56,
        MAX_DPR: 2,
        TARGET_FPS: 60,
        MAX_DELTA_TIME: 0.05
    });

    const COLORS = Object.freeze({
        BG_DEEP: '#0b1016',
        BG_SURFACE: '#121a24',
        GRID_LINE: 'rgba(72, 118, 148, 0.12)',
        ACCENT_PRIMARY: '#38bdf8',
        ACCENT_SIGNAL: '#f59e0b',
        ACCENT_DANGER: '#ef4444',
        ACCENT_SAFE: '#22c55e',
        TEXT_PRIMARY: '#e2e8f0',
        TEXT_MUTED: '#94a3b8',
        OBSTACLE_FILL: '#1e293b',
        OBSTACLE_STROKE: '#475569'
    });

    /**
     * Initial configurations for all five playable levels.
     * Coordinates are defined in logical 1280x720 space for responsive scaling.
     */
    const LEVEL_CONFIGS = Object.freeze([
        {
            id: 1,
            code: 'LVL 01',
            name: 'FIRST CONNECTION',
            difficulty: 'Easy',
            description: 'Establish your first lifeline between two isolated shelters across calm terrain.',
            environment: {
                theme: 'twilight-outpost',
                ambientColor: '#0e1722',
                gridTint: 'rgba(56, 189, 248, 0.10)',
                particleDensity: 28,
                survivalCondition: { type: 'calm', label: 'CALM NIGHT', hazardScale: 1.0 }
            },
            objectives: {
                requiredConnections: 1,
                simultaneousTargets: 1,
                timeLimitSeconds: 120,
                summary: '2 Shelters • Static Obstacles • 120s Survival'
            },
            shelters: [
                { id: 'S1-A', label: 'Alpha', x: 250, y: 360, type: 'cabin', role: 'source' },
                { id: 'S1-B', label: 'Bravo', x: 1030, y: 360, type: 'safe-zone', role: 'target' }
            ],
            obstacles: [
                { id: 'O1-1', type: 'rock', x: 560, y: 210, width: 160, height: 110 },
                { id: 'O1-2', type: 'rock', x: 580, y: 420, width: 130, height: 120 }
            ],
            hazardSettings: { baseIntensity: 0.8, debrisInterval: 0 },
            hazards: [
                { id: 'H1-1', type: 'storm-zone', x: 980, y: 150, radius: 36, vx: 0, vy: 0 }
            ],
            challengeSettings: { maxAttempts: null },
            challenges: [
                { id: 'C1-1', type: 'network-stability', title: 'Link Alpha to Bravo', description: 'Connect Alpha to Bravo shelter.' },
                { id: 'C1-2', type: 'time-pressure', title: 'Beat the Clock', description: 'Complete link before 120s expires.' }
            ],
            rewardConfig: {
                baseCompletion: 400,
                connectionPoints: 150,
                invalidPenalty: 25,
                timeMultiplier: 10,
                survivalPoints: 100,
                challengeBonusPerObjective: 100,
                starThresholds: [400, 1200, 1700]
            },
            audioConfig: { musicTrack: 'exploration', ambienceTrack: 'light_rain', intensity: 0.4 }
        },
        {
            id: 2,
            code: 'LVL 02',
            name: 'DANGEROUS ROUTES',
            difficulty: 'Moderate',
            description: 'Navigate dense structural debris to link multiple regional shelters.',
            environment: {
                theme: 'ash-sector',
                ambientColor: '#11161d',
                gridTint: 'rgba(245, 158, 11, 0.09)',
                particleDensity: 38,
                survivalCondition: { type: 'rising-flood', label: 'RISING FLOODWATERS', hazardScale: 1.15 }
            },
            objectives: {
                requiredConnections: 2,
                simultaneousTargets: 1,
                timeLimitSeconds: 150,
                summary: '4 Shelters • Dense Obstacles • 150s Survival'
            },
            shelters: [
                { id: 'S2-A', label: 'Alpha', x: 190, y: 210, type: 'cabin', role: 'source' },
                { id: 'S2-B', label: 'Bravo', x: 520, y: 530, type: 'emergency', role: 'relay' },
                { id: 'S2-C', label: 'Charlie', x: 760, y: 190, type: 'emergency', role: 'relay' },
                { id: 'S2-D', label: 'Delta', x: 1080, y: 490, type: 'safe-zone', role: 'target' }
            ],
            obstacles: [
                { id: 'O2-1', type: 'ruin', x: 380, y: 150, width: 120, height: 220 },
                { id: 'O2-2', type: 'fallen-tree', x: 560, y: 290, width: 170, height: 95 },
                { id: 'O2-3', type: 'broken-bridge', x: 810, y: 180, width: 110, height: 250 },
                { id: 'O2-4', type: 'rock', x: 280, y: 430, width: 120, height: 90 }
            ],
            hazardSettings: { baseIntensity: 1.0, debrisInterval: 0 },
            hazards: [
                { id: 'H2-1', type: 'water-current', x: 540, y: 180, radius: 42, vx: 45, vy: 0, moveBounds: { minX: 430, maxX: 730, minY: 120, maxY: 260 } },
                { id: 'H2-2', type: 'storm-zone', x: 960, y: 210, radius: 40, vx: 0, vy: 0 }
            ],
            challengeSettings: { maxAttempts: 5 },
            challenges: [
                { id: 'C2-1', type: 'network-stability', title: 'Regional Network', description: 'Connect regional shelters to Delta.' },
                { id: 'C2-2', type: 'limited-connection', title: 'Limited Attempts (5)', description: 'Complete within 5 connection attempts.' },
                { id: 'C2-3', type: 'hazard-survival', title: 'Avoid Currents', description: 'Route safely around water currents.' }
            ],
            rewardConfig: {
                baseCompletion: 650,
                connectionPoints: 180,
                invalidPenalty: 40,
                timeMultiplier: 12,
                survivalPoints: 200,
                challengeBonusPerObjective: 125,
                starThresholds: [650, 1800, 2600]
            },
            audioConfig: { musicTrack: 'tense', ambienceTrack: 'moderate_rain', intensity: 0.6 }
        },
        {
            id: 3,
            code: 'LVL 03',
            name: 'DOUBLE RESCUE',
            difficulty: 'Challenging',
            description: 'Maintain two simultaneous rescue links before emergency reserves expire.',
            environment: {
                theme: 'frost-alert',
                ambientColor: '#0c1624',
                gridTint: 'rgba(56, 189, 248, 0.13)',
                particleDensity: 46,
                survivalCondition: { type: 'frost-surge', label: 'RESERVE DRAIN', hazardScale: 1.25 }
            },
            objectives: {
                requiredConnections: 2,
                simultaneousTargets: 2,
                timeLimitSeconds: 120,
                summary: '2 Simultaneous Targets • 5 Shelters • 120s Timed'
            },
            shelters: [
                { id: 'S3-A', label: 'Command', x: 200, y: 360, type: 'safe-zone', role: 'source' },
                { id: 'S3-B', label: 'North', x: 600, y: 160, type: 'cabin', role: 'relay' },
                { id: 'S3-C', label: 'South', x: 620, y: 540, type: 'emergency', role: 'relay' },
                { id: 'S3-D', label: 'East-1', x: 1060, y: 200, type: 'emergency', role: 'target' },
                { id: 'S3-E', label: 'East-2', x: 1060, y: 520, type: 'safe-zone', role: 'target' }
            ],
            obstacles: [
                { id: 'O3-1', type: 'rock', x: 390, y: 300, width: 110, height: 120 },
                { id: 'O3-2', type: 'flooded-area', x: 370, y: 520, width: 130, height: 90 },
                { id: 'O3-3', type: 'fallen-tree', x: 790, y: 300, width: 130, height: 120 }
            ],
            hazardSettings: { baseIntensity: 1.15, debrisInterval: 9, debrisWarning: 2.0, debrisDuration: 2.2, debrisRadius: 34 },
            hazards: [
                { id: 'H3-1', type: 'water-current', x: 740, y: 200, radius: 44, vx: 0, vy: 50, moveBounds: { minX: 660, maxX: 860, minY: 110, maxY: 320 } },
                { id: 'H3-2', type: 'storm-zone', x: 740, y: 500, radius: 42, vx: 40, vy: 0, moveBounds: { minX: 650, maxX: 900, minY: 420, maxY: 600 } }
            ],
            challengeSettings: { maxAttempts: 6 },
            challenges: [
                { id: 'C3-1', type: 'network-stability', title: 'Double Rescue Grid', description: 'Connect East-1 and East-2 targets.' },
                { id: 'C3-2', type: 'emergency-rescue', title: 'Priority Rescue: East-1', description: 'Connect East-1 within 75s.', params: { targetShelterIds: ['S3-D'], timeLimitSeconds: 75 } },
                { id: 'C3-3', type: 'limited-connection', title: 'Limited Attempts (6)', description: 'Complete within 6 connection attempts.' }
            ],
            rewardConfig: {
                baseCompletion: 900,
                connectionPoints: 200,
                invalidPenalty: 50,
                timeMultiplier: 15,
                survivalPoints: 300,
                challengeBonusPerObjective: 150,
                starThresholds: [900, 2300, 3200]
            },
            audioConfig: { musicTrack: 'rescue', ambienceTrack: 'water_current', intensity: 0.75 }
        },
        {
            id: 4,
            code: 'LVL 04',
            name: 'HAZARD STORM',
            difficulty: 'Hard',
            description: 'Route power lines past sweeping environmental storms and unstable corridors.',
            environment: {
                theme: 'storm-front',
                ambientColor: '#16111a',
                gridTint: 'rgba(239, 68, 68, 0.10)',
                particleDensity: 60,
                survivalCondition: { type: 'storm-front', label: 'INTENSIFYING STORM', hazardScale: 1.45 }
            },
            objectives: {
                requiredConnections: 3,
                simultaneousTargets: 2,
                timeLimitSeconds: 100,
                summary: 'Moving Hazards • Water Zones • 100s Survival'
            },
            shelters: [
                { id: 'S4-A', label: 'Alpha', x: 170, y: 520, type: 'cabin', role: 'source' },
                { id: 'S4-B', label: 'Bravo', x: 480, y: 170, type: 'emergency', role: 'relay' },
                { id: 'S4-C', label: 'Charlie', x: 560, y: 540, type: 'cabin', role: 'relay' },
                { id: 'S4-D', label: 'Delta', x: 840, y: 420, type: 'emergency', role: 'relay' },
                { id: 'S4-E', label: 'Echo', x: 1100, y: 200, type: 'safe-zone', role: 'target' }
            ],
            obstacles: [
                { id: 'O4-1', type: 'water-zone', x: 330, y: 260, width: 110, height: 170 },
                { id: 'O4-2', type: 'moving-barrier', x: 610, y: 280, width: 120, height: 48, vx: 0, vy: 75, moveBounds: { minX: 590, maxX: 760, minY: 160, maxY: 460 } },
                { id: 'O4-3', type: 'ruin', x: 930, y: 390, width: 100, height: 150 }
            ],
            hazardSettings: { baseIntensity: 1.3, debrisInterval: 7, debrisWarning: 1.8, debrisDuration: 2.4, debrisRadius: 36 },
            hazards: [
                { id: 'H4-1', type: 'storm-zone', x: 470, y: 380, radius: 48, vx: 0, vy: 85 },
                { id: 'H4-2', type: 'water-current', x: 820, y: 220, radius: 50, vx: 70, vy: 55 },
                { id: 'H4-3', type: 'rising-flood', initialHeight: 18, maxHeight: 90, riseRate: 1.4 }
            ],
            challengeSettings: { maxAttempts: 7 },
            challenges: [
                { id: 'C4-1', type: 'network-stability', title: 'Storm Grid Stability', description: 'Stabilize 3-link route to Echo.' },
                { id: 'C4-2', type: 'hazard-survival', title: 'Storm & Flood Survival', description: 'Endure rising flood and storms.' },
                { id: 'C4-3', type: 'limited-connection', title: 'Limited Attempts (7)', description: 'Complete within 7 connection attempts.' },
                { id: 'C4-4', type: 'time-pressure', title: 'Beat Storm Clock', description: 'Complete before 100s expires.' }
            ],
            rewardConfig: {
                baseCompletion: 1200,
                connectionPoints: 220,
                invalidPenalty: 65,
                timeMultiplier: 18,
                survivalPoints: 450,
                challengeBonusPerObjective: 175,
                starThresholds: [1200, 2800, 3800]
            },
            audioConfig: { musicTrack: 'storm', ambienceTrack: 'heavy_storm', intensity: 0.9 }
        },
        {
            id: 5,
            code: 'LVL 05',
            name: 'ULTIMATE SURVIVAL',
            difficulty: 'Extreme',
            description: 'Unite the entire shelter network under converging storms and tight corridors.',
            environment: {
                theme: 'cataclysm',
                ambientColor: '#190f14',
                gridTint: 'rgba(239, 68, 68, 0.14)',
                particleDensity: 75,
                survivalCondition: { type: 'cataclysm', label: 'CRITICAL COLLAPSE', hazardScale: 1.7 }
            },
            objectives: {
                requiredConnections: 4,
                simultaneousTargets: 3,
                timeLimitSeconds: 90,
                summary: 'All Shelters • Combined Hazards • 90s Extreme'
            },
            shelters: [
                { id: 'S5-A', label: 'Core', x: 160, y: 360, type: 'safe-zone', role: 'source' },
                { id: 'S5-B', label: 'North', x: 480, y: 150, type: 'cabin', role: 'relay' },
                { id: 'S5-C', label: 'South', x: 490, y: 570, type: 'emergency', role: 'relay' },
                { id: 'S5-D', label: 'Outpost', x: 640, y: 360, type: 'cabin', role: 'relay', isDamaged: true },
                { id: 'S5-E', label: 'Ridge', x: 870, y: 360, type: 'emergency', role: 'relay' },
                { id: 'S5-F', label: 'Citadel', x: 1120, y: 180, type: 'safe-zone', role: 'target' },
                { id: 'S5-G', label: 'Bunker', x: 1120, y: 540, type: 'safe-zone', role: 'target' }
            ],
            obstacles: [
                { id: 'O5-1', type: 'flooded-area', x: 310, y: 310, width: 100, height: 100 },
                { id: 'O5-2', type: 'broken-bridge', x: 520, y: 300, width: 90, height: 120 },
                { id: 'O5-3', type: 'fallen-tree', x: 660, y: 220, width: 110, height: 90 },
                { id: 'O5-4', type: 'water-zone', x: 660, y: 410, width: 110, height: 100 },
                { id: 'O5-5', type: 'moving-barrier', x: 960, y: 290, width: 85, height: 50, vx: 0, vy: 85, moveBounds: { minX: 930, maxX: 1070, minY: 220, maxY: 500 } }
            ],
            hazardSettings: { baseIntensity: 1.5, debrisInterval: 5.5, debrisWarning: 1.6, debrisDuration: 2.6, debrisRadius: 38 },
            hazards: [
                { id: 'H5-1', type: 'storm-zone', x: 460, y: 360, radius: 50, vx: 65, vy: -75 },
                { id: 'H5-2', type: 'water-current', x: 780, y: 180, radius: 46, vx: -55, vy: 90 },
                { id: 'H5-3', type: 'storm-zone', x: 840, y: 520, radius: 54, vx: 50, vy: 45 },
                { id: 'H5-4', type: 'rising-flood', initialHeight: 20, maxHeight: 98, riseRate: 1.8 }
            ],
            challengeSettings: { maxAttempts: 8 },
            challenges: [
                { id: 'C5-1', type: 'network-stability', title: 'Unite Final Network', description: 'Connect Citadel and Bunker.' },
                { id: 'C5-2', type: 'emergency-rescue', title: 'Priority Rescue: Citadel', description: 'Connect Citadel within 60s.', params: { targetShelterIds: ['S5-F'], timeLimitSeconds: 60 } },
                { id: 'C5-3', type: 'hazard-survival', title: 'Cataclysm Survival', description: 'Survive combined extreme hazards.' },
                { id: 'C5-4', type: 'limited-connection', title: 'Limited Attempts (8)', description: 'Complete within 8 connection attempts.' },
                { id: 'C5-5', type: 'time-pressure', title: 'Ultimate Countdown', description: 'Complete before 90s expires.' }
            ],
            rewardConfig: {
                baseCompletion: 1600,
                connectionPoints: 250,
                invalidPenalty: 80,
                timeMultiplier: 22,
                survivalPoints: 650,
                challengeBonusPerObjective: 220,
                starThresholds: [1600, 3500, 4800]
            },
            audioConfig: { musicTrack: 'ultimate', ambienceTrack: 'cataclysm', intensity: 1.0 }
        }
    ]);

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.GAME_STATES = GAME_STATES;
    global.ShelterNetwork.GAME_CONFIG = GAME_CONFIG;
    global.ShelterNetwork.COLORS = COLORS;
    global.ShelterNetwork.LEVEL_CONFIGS = LEVEL_CONFIGS;
})(typeof window !== 'undefined' ? window : globalThis);
