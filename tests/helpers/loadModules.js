'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

const MODULE_ORDER = [
    'js/config.js',
    'js/inputManager.js',
    'js/levelManager.js',
    'js/levelProgressionManager.js',
    'js/scoreManager.js',
    'js/audioManager.js',
    'js/hudManager.js',
    'js/menuManager.js',
    'js/shelter.js',
    'js/shelterManager.js',
    'js/obstacle.js',
    'js/obstacleManager.js',
    'js/hazardManager.js',
    'js/challengeManager.js',
    'js/collisionManager.js',
    'js/connectionManager.js',
    'js/pathManager.js',
    'js/timerManager.js',
    'js/player.js',
    'js/game.js'
];

function createMemoryStorage() {
    const store = new Map();
    return {
        getItem(key) {
            return store.has(key) ? store.get(key) : null;
        },
        setItem(key, value) {
            store.set(String(key), String(value));
        },
        removeItem(key) {
            store.delete(key);
        },
        clear() {
            store.clear();
        }
    };
}

function createMockContext2D() {
    const gradient = { addColorStop() {} };
    return {
        save() {},
        restore() {},
        scale() {},
        translate() {},
        rotate() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        rect() {},
        roundRect() {},
        fillRect() {},
        strokeRect() {},
        fill() {},
        stroke() {},
        fillText() {},
        setLineDash() {},
        createRadialGradient() { return gradient; },
        createLinearGradient() { return gradient; },
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        globalAlpha: 1,
        lineDashOffset: 0,
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic'
    };
}

function createMockCanvas(width = 1280, height = 720) {
    const ctx = createMockContext2D();
    const listeners = new Map();
    return {
        width,
        height,
        style: {},
        parentElement: { clientWidth: width, clientHeight: height },
        getContext(type) {
            return type === '2d' ? ctx : null;
        },
        getBoundingClientRect() {
            return { left: 0, top: 0, width, height };
        },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            if (listeners.has(type)) listeners.get(type).delete(fn);
        }
    };
}

function loadShelterNetwork() {
    const listeners = new Map();
    const storage = createMemoryStorage();
    const sandbox = {
        console,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        Date,
        JSON,
        Promise,
        performance: { now: () => Date.now() },
        localStorage: storage,
        devicePixelRatio: 1,
        innerWidth: 1280,
        innerHeight: 720,
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {},
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            if (listeners.has(type)) listeners.get(type).delete(fn);
        },
        dispatchMockEvent(type, payload) {
            const set = listeners.get(type);
            if (!set) return;
            set.forEach((fn) => fn(payload));
        }
    };

    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);

    for (const relPath of MODULE_ORDER) {
        const absPath = path.join(ROOT_DIR, relPath);
        const code = fs.readFileSync(absPath, 'utf8');
        vm.runInContext(code, context, { filename: relPath });
    }

    return {
        ShelterNetwork: context.ShelterNetwork,
        storage,
        window: context,
        createMockCanvas,
        createMemoryStorage
    };
}

module.exports = {
    ROOT_DIR,
    MODULE_ORDER,
    loadShelterNetwork,
    createMockCanvas,
    createMemoryStorage
};
