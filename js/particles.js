/**
 * ParticleEngine - HTML5 Canvas Confetti & FX
 */

class ParticleEngine {
    constructor(canvasId) {
        this.canvasId = canvasId;
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.particles = [];
        this.animating = false;
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        if (!this.canvas) {
            this.canvas = document.getElementById(this.canvasId || 'confettiCanvas');
            this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        }
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    triggerWinConfetti(colorScheme = ['#00F2FE', '#4FACFE', '#FF0844', '#FFB199', '#FFD700', '#FFFFFF']) {
        this.resize();
        if (!this.canvas || !this.ctx) return;

        this.particles = [];
        const count = 120;

        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: this.canvas.width / 2 + (Math.random() * 200 - 100),
                y: this.canvas.height / 2 - 50,
                vx: (Math.random() - 0.5) * 14,
                vy: (Math.random() - 0.8) * 16,
                size: Math.random() * 8 + 4,
                color: colorScheme[Math.floor(Math.random() * colorScheme.length)],
                rotation: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.2,
                opacity: 1,
                shape: Math.random() > 0.5 ? 'circle' : 'rect'
            });
        }

        if (!this.animating) {
            this.animating = true;
            this.loop();
        }
    }

    loop() {
        if (!this.ctx) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        let activeCount = 0;

        for (let p of this.particles) {
            if (p.opacity <= 0.01) continue;
            activeCount++;

            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.35; // Gravity
            p.vx *= 0.98; // Air resistance
            p.rotation += p.vRot;
            p.opacity -= 0.008;

            this.ctx.save();
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate(p.rotation);
            this.ctx.globalAlpha = Math.max(0, p.opacity);
            this.ctx.fillStyle = p.color;

            if (p.shape === 'rect') {
                this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.4);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
                this.ctx.fill();
            }

            this.ctx.restore();
        }

        if (activeCount > 0) {
            requestAnimationFrame(() => this.loop());
        } else {
            this.animating = false;
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    clear() {
        this.particles = [];
        this.animating = false;
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ParticleEngine;
} else {
    window.ParticleEngine = ParticleEngine;
}
