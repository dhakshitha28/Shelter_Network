/**
 * G0668 - SHELTER NETWORK
 * Phase 3: Reusable InputManager (Keyboard, Mouse & Frame State Tracking)
 */

(function (global) {
    'use strict';

    const PREVENT_SCROLL_KEYS = new Set([
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space'
    ]);

    class InputManager {
        /**
         * @param {HTMLCanvasElement} canvas
         * @param {{ logicalWidth: number, logicalHeight: number }} options
         */
        constructor(canvas, options = {}) {
            this.canvas = canvas;
            this.logicalWidth = options.logicalWidth || 1280;
            this.logicalHeight = options.logicalHeight || 720;

            this.pointer = {
                x: this.logicalWidth / 2,
                y: this.logicalHeight / 2,
                isDown: false,
                justPressed: false,
                justReleased: false
            };

            this._mousePos = { x: this.pointer.x, y: this.pointer.y };
            this.keysDown = new Set();
            this.keysJustPressed = new Set();
            this.listeners = {
                pointerdown: new Set(),
                pointermove: new Set(),
                pointerup: new Set(),
                keydown: new Set(),
                keyup: new Set()
            };

            this.isInitialized = false;

            this._onPointerDown = this._handlePointerDown.bind(this);
            this._onPointerMove = this._handlePointerMove.bind(this);
            this._onPointerUp = this._handlePointerUp.bind(this);
            this._onKeyDown = this._handleKeyDown.bind(this);
            this._onKeyUp = this._handleKeyUp.bind(this);
            this._onBlur = this.clearInput.bind(this);

            this.initialize();
        }

        initialize() {
            if (this.isInitialized || !this.canvas) return;

            this.canvas.addEventListener('pointerdown', this._onPointerDown);
            window.addEventListener('pointermove', this._onPointerMove);
            window.addEventListener('pointerup', this._onPointerUp);
            window.addEventListener('pointercancel', this._onPointerUp);
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('blur', this._onBlur);

            this.isInitialized = true;
        }

        update() {
            this._mousePos.x = this.pointer.x;
            this._mousePos.y = this.pointer.y;
        }

        _toLogicalCoords(clientX, clientY) {
            const rect = this.canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) {
                return { x: 0, y: 0 };
            }

            const scaleX = this.logicalWidth / rect.width;
            const scaleY = this.logicalHeight / rect.height;

            return {
                x: Math.max(0, Math.min(this.logicalWidth, (clientX - rect.left) * scaleX)),
                y: Math.max(0, Math.min(this.logicalHeight, (clientY - rect.top) * scaleY))
            };
        }

        _handlePointerDown(event) {
            const coords = this._toLogicalCoords(event.clientX, event.clientY);
            this.pointer.x = coords.x;
            this.pointer.y = coords.y;
            this.pointer.isDown = true;
            this.pointer.justPressed = true;
            this._emit('pointerdown', { ...this.pointer, button: event.button });
        }

        _handlePointerMove(event) {
            const coords = this._toLogicalCoords(event.clientX, event.clientY);
            this.pointer.x = coords.x;
            this.pointer.y = coords.y;
            this._emit('pointermove', { ...this.pointer });
        }

        _handlePointerUp(event) {
            if (!this.pointer.isDown) return;
            const coords = this._toLogicalCoords(event.clientX, event.clientY);
            this.pointer.x = coords.x;
            this.pointer.y = coords.y;
            this.pointer.isDown = false;
            this.pointer.justReleased = true;
            this._emit('pointerup', { ...this.pointer, button: event.button });
        }

        _handleKeyDown(event) {
            if (PREVENT_SCROLL_KEYS.has(event.code)) {
                event.preventDefault();
            }

            if (!this.keysDown.has(event.code)) {
                this.keysJustPressed.add(event.code);
            }
            this.keysDown.add(event.code);
            this._emit('keydown', { code: event.code, key: event.key, repeat: event.repeat });
        }

        _handleKeyUp(event) {
            this.keysDown.delete(event.code);
            this._emit('keyup', { code: event.code, key: event.key });
        }

        _emit(eventName, payload) {
            const handlers = this.listeners[eventName];
            if (!handlers) return;
            handlers.forEach((handler) => handler(payload));
        }

        on(eventName, handler) {
            if (this.listeners[eventName] && typeof handler === 'function') {
                this.listeners[eventName].add(handler);
            }
            return () => this.off(eventName, handler);
        }

        off(eventName, handler) {
            if (this.listeners[eventName]) {
                this.listeners[eventName].delete(handler);
            }
        }

        isKeyPressed(code) {
            return this.keysDown.has(code);
        }

        isKeyDown(code) {
            return this.isKeyPressed(code);
        }

        wasKeyJustPressed(code) {
            return this.keysJustPressed.has(code);
        }

        isMousePressed() {
            return this.pointer.isDown;
        }

        getMousePosition() {
            this._mousePos.x = this.pointer.x;
            this._mousePos.y = this.pointer.y;
            return this._mousePos;
        }

        getPointer() {
            return this.pointer;
        }

        clearFrameState() {
            this.pointer.justPressed = false;
            this.pointer.justReleased = false;
            this.keysJustPressed.clear();
        }

        clearInput() {
            this.keysDown.clear();
            this.keysJustPressed.clear();
            this.pointer.isDown = false;
            this.pointer.justPressed = false;
            this.pointer.justReleased = false;
        }

        destroy() {
            if (!this.isInitialized) return;

            if (this.canvas) {
                this.canvas.removeEventListener('pointerdown', this._onPointerDown);
            }
            window.removeEventListener('pointermove', this._onPointerMove);
            window.removeEventListener('pointerup', this._onPointerUp);
            window.removeEventListener('pointercancel', this._onPointerUp);
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('blur', this._onBlur);

            Object.values(this.listeners).forEach((set) => set.clear());
            this.clearInput();
            this.isInitialized = false;
        }
    }

    global.ShelterNetwork = global.ShelterNetwork || {};
    global.ShelterNetwork.InputManager = InputManager;
})(typeof window !== 'undefined' ? window : globalThis);
