/**
 * SoundEngine - Web Audio API Synthesizer & Audio Asset Player
 */

const DICE_ROLL_AUDIO_DATA_URI = "data:audio/mp3;base64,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HUawVWGvlVAyCruIngqCwNHvER5lQd4i4aWCvrBUFeWgr5bBpUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7kmTvjPPqZkKDKUDgP+AoJRRAAA7tXQRMmE/I+ADfADEAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU0wAlRWgy8GIAoS1iFYXBDSFExMwv5oIWlFpRJ1FJlSK9kcxg0kJAhZAmgtIicWZaC5k40o+LzaNOLMuNyaNKLi42pp2uNz9/uVLM7XGzUyzxuVNHFlXG5UyUXF5U0cacWYeBiEtNlUtNMrvp//7TT+QNVVTDVJV0iVaqYapKukSiqABVxYWb//6xUVFhYWFhdn/8VFRUUFhYWFhUVFRUUb/1ioqLCwsLC4qKioqLC3+KioqKCwsLCwqKiojFBYWFhYVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+5Jkog/0EEIkgw8x0kCAFBIAIwAAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.diceAudio = null;
        this.diceAudioBuffer = null;
        this.isDecodingDice = false;

        try {
            if (typeof Audio !== 'undefined') {
                this.diceAudio = new Audio('audio/dice-roll.mp3');
                this.diceAudio.preload = 'auto';
                this.diceAudio.addEventListener('error', () => {
                    try {
                        this.diceAudio = new Audio(DICE_ROLL_AUDIO_DATA_URI);
                    } catch (_) {}
                });
            }
        } catch (_) {
            try {
                if (typeof Audio !== 'undefined') {
                    this.diceAudio = new Audio(DICE_ROLL_AUDIO_DATA_URI);
                }
            } catch (_) {}
        }
    }

    init() {
        try {
            if (!this.ctx) {
                const AudioContext = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext));
                if (AudioContext) {
                    this.ctx = new AudioContext();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            if (this.ctx && !this.diceAudioBuffer && !this.isDecodingDice) {
                this.loadDiceAudioBuffer();
            }
        } catch (_) {}
    }

    loadDiceAudioBuffer() {
        if (!this.ctx || this.diceAudioBuffer || this.isDecodingDice) return;
        this.isDecodingDice = true;
        try {
            const rawB64 = DICE_ROLL_AUDIO_DATA_URI.split(',')[1];
            const binaryStr = typeof atob === 'function' ? atob(rawB64) : Buffer.from(rawB64, 'base64').toString('binary');
            const len = binaryStr.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
            }
            this.ctx.decodeAudioData(bytes.buffer, (buffer) => {
                this.diceAudioBuffer = buffer;
                this.isDecodingDice = false;
            }, () => {
                this.isDecodingDice = false;
            });
        } catch (_) {
            this.isDecodingDice = false;
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playPlaceSound(player = 1) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            const freq = player === 1 ? 523.25 : 659.25;

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.08);

            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.12);
        } catch (_) {}
    }

    playSelectSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.08);
        } catch (_) {}
    }

    playSlideSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const now = this.ctx.currentTime;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);

            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.18);
        } catch (_) {}
    }

    playWinSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime + idx * 0.12;

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now);

                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

                osc.connect(gain);
                gain.connect(this.ctx.destination);

                osc.start(now);
                osc.stop(now + 0.35);
            });
        } catch (_) {}
    }

    playErrorSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(100, now + 0.12);

            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.15);
        } catch (_) {}
    }

    // --------------------------------------------------------------------------
    // Carrom Acoustic Sound Effects (Strike, Hit, Pocket, Foul)
    // --------------------------------------------------------------------------
    playCarromStrikeSound(power = 1) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(650, now);
            osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);

            const vol = Math.min(0.4, 0.15 + power * 0.25);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.08);
            this.vibrate(Math.round(15 + power * 20));
        } catch (_) {}
    }

    playCarromHitSound(strength = 1) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            const baseFreq = 950 + Math.random() * 300;
            osc.frequency.setValueAtTime(baseFreq, now);
            osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);

            const vol = Math.min(0.35, 0.05 + strength * 0.25);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } catch (_) {}
    }

    playCarromPocketSound(isQueen = false) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const freqs = isQueen ? [523.25, 659.25, 783.99, 1046.50] : [261.63, 392.00, 523.25];
            freqs.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const noteTime = now + idx * 0.06;
                osc.type = isQueen ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(freq, noteTime);
                gain.gain.setValueAtTime(0.25, noteTime);
                gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.2);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(noteTime);
                osc.stop(noteTime + 0.2);
            });
            this.vibrate([20, 20, 30]);
        } catch (_) {}
    }

    playCarromFoulSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(110, now + 0.25);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
            this.vibrate([40, 30, 40]);
        } catch (_) {}
    }

    playClickSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);

            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.04);
        } catch (_) {}
    }

    vibrate(pattern = 15) {
        try {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(pattern);
            }
        } catch (_) {}
    }

    playDiceRoll() {
        if (this.muted) return;
        try {
            this.init();
            // 1. High-fidelity Web Audio API playback (Zero latency & overlapping safe)
            if (this.ctx && this.diceAudioBuffer) {
                const source = this.ctx.createBufferSource();
                const gain = this.ctx.createGain();
                source.buffer = this.diceAudioBuffer;
                gain.gain.setValueAtTime(0.85, this.ctx.currentTime);
                source.connect(gain);
                gain.connect(this.ctx.destination);
                source.start(0);
                this.vibrate(25);
                return;
            }

            // 2. HTML5 Audio element fallback
            if (this.diceAudio) {
                this.diceAudio.currentTime = 0;
                const p = this.diceAudio.play();
                if (p !== undefined) {
                    p.then(() => this.vibrate(25)).catch(() => {
                        this.playSyntheticDiceRoll();
                    });
                    return;
                }
            }
        } catch (_) {}

        // 3. Synthetic procedural fallback
        this.playSyntheticDiceRoll();
    }

    playSyntheticDiceRoll() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(180 + Math.random() * 200, now);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.04);
        } catch (_) {}
    }

    playDiceLanding() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(120, now);
            osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
            gain.gain.setValueAtTime(0.35, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
            this.vibrate(25);
        } catch (_) {}
    }

    playBaseExitSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(700, now + 0.15);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.16);
            this.vibrate([15, 30, 15]);
        } catch (_) {}
    }

    playCaptureSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.2);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.22);
            this.vibrate([30, 30, 40]);
        } catch (_) {}
    }

    playSafeCellSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const notes = [659.25, 880.00];
            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime + idx * 0.08;
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.15);
            });
            this.vibrate(15);
        } catch (_) {}
    }

    playGoalSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime + idx * 0.08;
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.25);
            });
            this.vibrate([20, 20, 30]);
        } catch (_) {}
    }

    playWinSound() {
        this.playVictorySound();
    }

    playVictorySound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime + idx * 0.12;

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now);

                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

                osc.connect(gain);
                gain.connect(this.ctx.destination);

                osc.start(now);
                osc.stop(now + 0.4);
            });
            this.vibrate([50, 50, 100, 50, 100]);
        } catch (_) {}
    }

    playErrorSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(100, now + 0.12);

            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.15);
        } catch (_) {}
    }

    // --------------------------------------------------------------------------
    // Carrom Acoustic Sound Effects (Strike, Hit, Pocket, Foul)
    // --------------------------------------------------------------------------
    playCarromStrikeSound(power = 1) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(650, now);
            osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);

            const vol = Math.min(0.4, 0.15 + power * 0.25);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.08);
            this.vibrate(Math.round(15 + power * 20));
        } catch (_) {}
    }

    playCarromHitSound(strength = 1) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            const baseFreq = 950 + Math.random() * 300;
            osc.frequency.setValueAtTime(baseFreq, now);
            osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);

            const vol = Math.min(0.35, 0.05 + strength * 0.25);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } catch (_) {}
    }

    playCarromPocketSound(isQueen = false) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const freqs = isQueen ? [523.25, 659.25, 783.99, 1046.50] : [261.63, 392.00, 523.25];
            freqs.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const noteTime = now + idx * 0.06;
                osc.type = isQueen ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(freq, noteTime);
                gain.gain.setValueAtTime(0.25, noteTime);
                gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.2);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(noteTime);
                osc.stop(noteTime + 0.2);
            });
            this.vibrate([20, 20, 30]);
        } catch (_) {}
    }

    playCarromFoulSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(110, now + 0.25);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
            this.vibrate([40, 30, 40]);
        } catch (_) {}
    }

    playClickSound() {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);

            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.04);
            this.vibrate(10);
        } catch (_) {}
    }

    playStepSound(stepIndex = 0) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            const now = this.ctx.currentTime;
            const baseFreq = 520 + ((stepIndex % 6) * 40);

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseFreq, now);
            osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.2, now + 0.05);

            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.06);
            this.vibrate(12);
        } catch (_) {}
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SoundEngine;
} else {
    window.SoundEngine = SoundEngine;
}
