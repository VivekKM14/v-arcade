/**
 * CarromEngine - Authentic Indian Carrom Tabletop Board Game Physics & Rules
 * Features:
 * - 60 FPS 2D rigid-body circle physics (elastic collision, friction, boundary bounce, pocket capture)
 * - Authentic 19 coins (1 Red Queen, 9 White, 9 Black) + 1 Striker
 * - Full Carrom tournament rules: Queen cover, bonus shots, fouls (due penalty)
 * - Pass & Play (2 Players) and Smart AI vs Computer mode
 * - Canvas 2D renderer with wood grain board, corner pockets, aiming guide, and power meter
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.CarromEngine = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {

    class CarromEngine {
        constructor(canvas = null, audio = null) {
            this.canvas = canvas;
            this.ctx = canvas ? canvas.getContext('2d') : null;
            this.audio = audio || (typeof window !== 'undefined' ? window.audio : null);

            // Board virtual dimensions (600x600 coordinate system)
            this.BOARD_SIZE = 600;
            this.BORDER_WIDTH = 44;
            this.PLAY_MIN = this.BORDER_WIDTH;
            this.PLAY_MAX = this.BOARD_SIZE - this.BORDER_WIDTH;

            // Pocket locations and dimensions
            this.POCKET_RADIUS = 28;
            this.POCKET_CAPTURE_RADIUS = 26;
            this.pockets = [
                { x: 54, y: 54, r: this.POCKET_RADIUS },
                { x: 546, y: 54, r: this.POCKET_RADIUS },
                { x: 54, y: 546, r: this.POCKET_RADIUS },
                { x: 546, y: 546, r: this.POCKET_RADIUS }
            ];

            // Baselines (where striker must be positioned)
            // P1 (Bottom, White): y = 472, minX = 145, maxX = 455
            // P2 (Top, Black): y = 128, minX = 145, maxX = 455
            this.BASELINE_P1_Y = 472;
            this.BASELINE_P2_Y = 128;
            this.BASELINE_MIN_X = 145;
            this.BASELINE_MAX_X = 455;

            // Radii & Mass specs
            this.COIN_RADIUS = 14.5;
            this.STRIKER_RADIUS = 19.5;
            this.COIN_MASS = 1.0;
            this.STRIKER_MASS = 3.2;

            // Physics tuning parameters
            this.FRICTION = 0.985;
            this.WALL_RESTITUTION = 0.88;
            this.COIN_RESTITUTION = 0.92;
            this.MIN_VELOCITY = 0.06;

            // Game State
            this.currentPlayer = 1; // 1 = White, 2 = Black
            this.mode = 'pvp'; // 'pvp' or 'ai'
            this.coins = [];
            this.striker = null;

            this.p1Score = 0; // Pocketed white coins count
            this.p2Score = 0; // Pocketed black coins count
            this.queenState = 'board'; // 'board', 'pending_cover_p1', 'pending_cover_p2', 'covered_p1', 'covered_p2'
            this.queenCoverer = null;

            this.winner = null;
            this.isMoving = false;
            this.turnPhase = 'position'; // 'position', 'aim', 'moving'
            this.strikerX = 300;

            // Aiming & Slingshot state
            this.aimAngle = -Math.PI / 2;
            this.aimPower = 0.5; // 0 to 1
            this.isSlingshotActive = false;
            this.slingshotStartX = 0;
            this.slingshotStartY = 0;
            this.currentDragX = 0;
            this.currentDragY = 0;
            this.dragDist = 0;

            // Turn evaluation trackers
            this.pocketedThisTurn = [];
            this.strikerPocketedThisTurn = false;
            this.statusMessage = "PLAYER 1'S TURN (WHITE) - SLIDE & AIM";

            // Event callbacks
            this.onStateChange = null;
            this.onGameOver = null;

            // Animation frame tracking
            this.animFrameId = null;
            this.lastFrameTime = 0;

            if (canvas) {
                this.initCanvasDPI();
                this.setupInputListeners();
            }

            this.reset();
        }

        initCanvasDPI() {
            if (!this.canvas) return;
            const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
            const rect = this.canvas.getBoundingClientRect();
            const displaySize = Math.min(rect.width || 560, rect.height || 560, 580);

            this.canvas.width = this.BOARD_SIZE * dpr;
            this.canvas.height = this.BOARD_SIZE * dpr;
            if (this.ctx) {
                this.ctx.resetTransform && this.ctx.resetTransform();
                this.ctx.scale(dpr, dpr);
            }
        }

        reset(mode = 'pvp') {
            this.mode = mode;
            this.currentPlayer = 1;
            this.winner = null;
            this.isMoving = false;
            this.turnPhase = 'position';
            this.queenState = 'board';
            this.queenCoverer = null;
            this.p1Score = 0;
            this.p2Score = 0;
            this.strikerX = 300;
            this.aimAngle = -Math.PI / 2;
            this.aimPower = 0.5;
            this.isAimDragging = false;
            this.statusMessage = "PLAYER 1'S TURN (WHITE) - SLIDE & AIM";

            this.initCoins();
            this.resetStriker();

            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        initCoins() {
            this.coins = [];
            const cx = 300;
            const cy = 300;

            // 1. Red Queen at dead center
            this.coins.push({
                id: 'queen',
                type: 'queen',
                x: cx,
                y: cy,
                vx: 0,
                vy: 0,
                r: this.COIN_RADIUS,
                mass: this.COIN_MASS,
                inPocket: false,
                scale: 1.0
            });

            // 2. Inner Ring: 6 coins (alternating White and Black)
            // Touching Queen (center distance ~ 2 * radius = 29)
            const r1 = this.COIN_RADIUS * 2.05;
            const innerOrder = ['white', 'black', 'white', 'black', 'white', 'black'];
            for (let i = 0; i < 6; i++) {
                const angle = (i * 60) * (Math.PI / 180);
                this.coins.push({
                    id: `inner_${i}`,
                    type: innerOrder[i],
                    x: cx + Math.cos(angle) * r1,
                    y: cy + Math.sin(angle) * r1,
                    vx: 0,
                    vy: 0,
                    r: this.COIN_RADIUS,
                    mass: this.COIN_MASS,
                    inPocket: false,
                    scale: 1.0
                });
            }

            // 3. Outer Ring: 12 coins (alternating pattern)
            // Distance ~ r1 + 2 * radius = ~58
            const r2 = this.COIN_RADIUS * 4.08;
            // Pattern ensures balanced 9 White and 9 Black coins total (3 inner + 6 outer each)
            const outerOrder = [
                'black', 'white', 'white',
                'black', 'white', 'black',
                'white', 'black', 'black',
                'white', 'black', 'white'
            ];
            for (let i = 0; i < 12; i++) {
                const angle = (i * 30 + 15) * (Math.PI / 180);
                this.coins.push({
                    id: `outer_${i}`,
                    type: outerOrder[i],
                    x: cx + Math.cos(angle) * r2,
                    y: cy + Math.sin(angle) * r2,
                    vx: 0,
                    vy: 0,
                    r: this.COIN_RADIUS,
                    mass: this.COIN_MASS,
                    inPocket: false,
                    scale: 1.0
                });
            }
        }

        resetStriker() {
            const baselineY = this.currentPlayer === 1 ? this.BASELINE_P1_Y : this.BASELINE_P2_Y;
            this.strikerX = Math.max(this.BASELINE_MIN_X, Math.min(this.BASELINE_MAX_X, this.strikerX));
            
            // Adjust to ensure striker does not start overlapping an existing coin
            let safeX = this.strikerX;
            for (let offset = 0; offset <= 160; offset += 10) {
                const testX1 = Math.min(this.BASELINE_MAX_X, this.strikerX + offset);
                const testX2 = Math.max(this.BASELINE_MIN_X, this.strikerX - offset);

                if (!this.checkCoinOverlap(testX1, baselineY, this.STRIKER_RADIUS)) {
                    safeX = testX1;
                    break;
                }
                if (!this.checkCoinOverlap(testX2, baselineY, this.STRIKER_RADIUS)) {
                    safeX = testX2;
                    break;
                }
            }
            this.strikerX = safeX;

            this.striker = {
                id: 'striker',
                type: 'striker',
                x: this.strikerX,
                y: baselineY,
                vx: 0,
                vy: 0,
                r: this.STRIKER_RADIUS,
                mass: this.STRIKER_MASS,
                inPocket: false,
                active: true,
                scale: 1.0
            };

            this.turnPhase = 'aim';
            this.aimAngle = this.currentPlayer === 1 ? -Math.PI / 2 : Math.PI / 2;
        }

        checkCoinOverlap(x, y, radius) {
            for (const c of this.coins) {
                if (c.inPocket) continue;
                const d = Math.hypot(c.x - x, c.y - y);
                if (d < c.r + radius + 1) return true;
            }
            return false;
        }

        setStrikerPosition(x) {
            if (this.isMoving || this.winner) return;
            const clamped = Math.max(this.BASELINE_MIN_X, Math.min(this.BASELINE_MAX_X, x));
            this.strikerX = clamped;
            if (this.striker) {
                this.striker.x = clamped;
            }
            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        setAim(angle, power) {
            if (this.isMoving || this.winner) return;
            this.aimAngle = angle;
            this.aimPower = Math.max(0.1, Math.min(1.0, power));
            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        shoot(angle = null, power = null) {
            if (this.isMoving || this.winner || !this.striker) return;

            const finalAngle = angle !== null ? angle : this.aimAngle;
            const finalPower = power !== null ? Math.max(0.1, Math.min(1.0, power)) : this.aimPower;

            // Speed range: 4px/frame to 22px/frame
            const speed = 5.0 + finalPower * 18.0;
            this.striker.vx = Math.cos(finalAngle) * speed;
            this.striker.vy = Math.sin(finalAngle) * speed;

            this.isMoving = true;
            this.turnPhase = 'moving';
            this.pocketedThisTurn = [];
            this.strikerPocketedThisTurn = false;
            if (this.onStateChange) this.onStateChange(this.getState());

            if (this.audio && this.audio.playCarromStrikeSound) {
                this.audio.playCarromStrikeSound(finalPower);
            }

            this.startPhysicsLoop();
        }

        startPhysicsLoop() {
            const reqAnim = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : (cb) => setTimeout(cb, 16);
            const cancelAnim = typeof cancelAnimationFrame !== 'undefined' ? cancelAnimationFrame : (id) => clearTimeout(id);

            if (this.animFrameId) {
                cancelAnim(this.animFrameId);
            }

            const step = () => {
                const stillMoving = this.updatePhysics();
                this.render();

                if (stillMoving) {
                    this.animFrameId = reqAnim(step);
                } else {
                    this.animFrameId = null;
                    this.onShotComplete();
                }
            };
            this.animFrameId = reqAnim(step);
        }

        updatePhysics() {
            const allPieces = [...this.coins, this.striker].filter(p => p && !p.inPocket);
            let anyMoving = false;

            // 1. Advance Positions & Apply Friction
            for (const p of allPieces) {
                if (Math.abs(p.vx) > 0.001 || Math.abs(p.vy) > 0.001) {
                    p.x += p.vx;
                    p.y += p.vy;

                    p.vx *= this.FRICTION;
                    p.vy *= this.FRICTION;

                    if (Math.hypot(p.vx, p.vy) < this.MIN_VELOCITY) {
                        p.vx = 0;
                        p.vy = 0;
                    } else {
                        anyMoving = true;
                    }
                }
            }

            // 2. Cushion / Boundary Collisions
            for (const p of allPieces) {
                if (p.x - p.r < this.PLAY_MIN) {
                    p.x = this.PLAY_MIN + p.r;
                    p.vx = -p.vx * this.WALL_RESTITUTION;
                    if (this.audio && Math.abs(p.vx) > 1.2) this.audio.playCarromHitSound(0.4);
                } else if (p.x + p.r > this.PLAY_MAX) {
                    p.x = this.PLAY_MAX - p.r;
                    p.vx = -p.vx * this.WALL_RESTITUTION;
                    if (this.audio && Math.abs(p.vx) > 1.2) this.audio.playCarromHitSound(0.4);
                }

                if (p.y - p.r < this.PLAY_MIN) {
                    p.y = this.PLAY_MIN + p.r;
                    p.vy = -p.vy * this.WALL_RESTITUTION;
                    if (this.audio && Math.abs(p.vy) > 1.2) this.audio.playCarromHitSound(0.4);
                } else if (p.y + p.r > this.PLAY_MAX) {
                    p.y = this.PLAY_MAX - p.r;
                    p.vy = -p.vy * this.WALL_RESTITUTION;
                    if (this.audio && Math.abs(p.vy) > 1.2) this.audio.playCarromHitSound(0.4);
                }
            }

            // 3. Piece-to-Piece Elastic Collisions
            const n = allPieces.length;
            for (let i = 0; i < n; i++) {
                const p1 = allPieces[i];
                for (let j = i + 1; j < n; j++) {
                    const p2 = allPieces[j];

                    const dx = p2.x - p1.x;
                    const dy = p2.y - p1.y;
                    const dist = Math.hypot(dx, dy);
                    const minDist = p1.r + p2.r;

                    if (dist < minDist && dist > 0.001) {
                        // Collision Normal
                        const nx = dx / dist;
                        const ny = dy / dist;

                        // Positional overlap resolution (separation)
                        const overlap = 0.5 * (minDist - dist);
                        p1.x -= nx * overlap;
                        p1.y -= ny * overlap;
                        p2.x += nx * overlap;
                        p2.y += ny * overlap;

                        // Relative velocity
                        const rvx = p2.vx - p1.vx;
                        const rvy = p2.vy - p1.vy;
                        const velAlongNormal = rvx * nx + rvy * ny;

                        // Only collide if moving toward each other
                        if (velAlongNormal < 0) {
                            const e = this.COIN_RESTITUTION;
                            const impulseMag = -(1 + e) * velAlongNormal / (1 / p1.mass + 1 / p2.mass);

                            p1.vx -= (impulseMag / p1.mass) * nx;
                            p1.vy -= (impulseMag / p1.mass) * ny;
                            p2.vx += (impulseMag / p2.mass) * nx;
                            p2.vy += (impulseMag / p2.mass) * ny;

                            const impactPower = Math.min(1.0, Math.abs(velAlongNormal) / 12.0);
                            if (this.audio && impactPower > 0.08) {
                                this.audio.playCarromHitSound(impactPower);
                            }
                            anyMoving = true;
                        }
                    }
                }
            }

            // 4. Pocket Detection & Suction
            for (const p of allPieces) {
                for (const pocket of this.pockets) {
                    const distToPocket = Math.hypot(p.x - pocket.x, p.y - pocket.y);
                    if (distToPocket < pocket.r + p.r * 0.5) {
                        // Pocket suction gravitational pull toward hole center
                        const pullFactor = 0.35;
                        p.vx += (pocket.x - p.x) * pullFactor;
                        p.vy += (pocket.y - p.y) * pullFactor;

                        if (distToPocket < this.POCKET_CAPTURE_RADIUS) {
                            p.inPocket = true;
                            p.vx = 0;
                            p.vy = 0;

                            if (p.type === 'striker') {
                                this.strikerPocketedThisTurn = true;
                                if (this.audio && this.audio.playCarromFoulSound) {
                                    this.audio.playCarromFoulSound();
                                }
                            } else {
                                this.pocketedThisTurn.push(p);
                                if (this.audio && this.audio.playCarromPocketSound) {
                                    this.audio.playCarromPocketSound(p.type === 'queen');
                                }
                            }
                        }
                    }
                }
            }

            return anyMoving;
        }

        onShotComplete() {
            this.isMoving = false;

            const playerType = this.currentPlayer === 1 ? 'white' : 'black';
            const opponentType = this.currentPlayer === 1 ? 'black' : 'white';

            let grantBonusTurn = false;
            let statusText = '';

            const ownPocketed = this.pocketedThisTurn.filter(c => c.type === playerType);
            const oppPocketed = this.pocketedThisTurn.filter(c => c.type === opponentType);
            const queenPocketed = this.pocketedThisTurn.find(c => c.type === 'queen');

            // 1. Process Queen Logic
            if (queenPocketed) {
                if (ownPocketed.length > 0) {
                    // Queen pocketed and covered simultaneously in the same strike!
                    this.queenState = this.currentPlayer === 1 ? 'covered_p1' : 'covered_p2';
                    this.queenCoverer = this.currentPlayer;
                    statusText = `PLAYER ${this.currentPlayer} SUNK & COVERED THE QUEEN! 👑🎉`;
                    grantBonusTurn = true;
                } else {
                    // Queen sunk without cover, now pending cover on next shot
                    this.queenState = this.currentPlayer === 1 ? 'pending_cover_p1' : 'pending_cover_p2';
                    this.queenCoverer = this.currentPlayer;
                    statusText = `PLAYER ${this.currentPlayer} SUNK THE QUEEN! MUST COVER IT NEXT! 👑`;
                    grantBonusTurn = true;
                }
            } else if (this.queenState === `pending_cover_p${this.currentPlayer}`) {
                // Was pending cover from previous turn
                if (ownPocketed.length > 0) {
                    // Successfully covered Queen!
                    this.queenState = this.currentPlayer === 1 ? 'covered_p1' : 'covered_p2';
                    statusText = `QUEEN COVERED BY PLAYER ${this.currentPlayer}! 👑`;
                    grantBonusTurn = true;
                } else {
                    // Failed to cover Queen -> Queen returns to center!
                    this.queenState = 'board';
                    this.queenCoverer = null;
                    const queenCoin = this.coins.find(c => c.type === 'queen');
                    if (queenCoin) {
                        queenCoin.inPocket = false;
                        queenCoin.x = 300;
                        queenCoin.y = 300;
                        queenCoin.vx = 0;
                        queenCoin.vy = 0;
                    }
                    statusText = `FAILED TO COVER QUEEN! RETURNED TO CENTER ↩️`;
                }
            }

            // 2. Process Normal Coins Pocketed
            if (ownPocketed.length > 0) {
                grantBonusTurn = true;
                if (!statusText) {
                    statusText = `PLAYER ${this.currentPlayer} SUNK ${ownPocketed.length} ${playerType.toUpperCase()} COIN(S)! BONUS TURN! ⚡`;
                }
            }

            // 3. Process Foul (Striker Sunk)
            if (this.strikerPocketedThisTurn) {
                grantBonusTurn = false;
                statusText = `FOUL! STRIKER SUNK! PENALTY GIVEN ❌`;
                this.applyFoulPenalty();
            }

            // 4. Update Score Counts
            this.p1Score = this.coins.filter(c => c.type === 'white' && c.inPocket).length;
            this.p2Score = this.coins.filter(c => c.type === 'black' && c.inPocket).length;

            // 5. Check Win Condition
            const remainingWhite = this.coins.filter(c => c.type === 'white' && !c.inPocket).length;
            const remainingBlack = this.coins.filter(c => c.type === 'black' && !c.inPocket).length;

            if (remainingWhite === 0) {
                this.winner = 1;
                statusText = 'VICTORY! PLAYER 1 (WHITE) CLEARED ALL COINS! 🏆';
            } else if (remainingBlack === 0) {
                this.winner = 2;
                statusText = this.mode === 'ai' ? 'GAME OVER! COMPUTER WINS! 🤖' : 'VICTORY! PLAYER 2 (BLACK) CLEARED ALL COINS! 🏆';
            }

            if (this.winner) {
                this.statusMessage = statusText;
                if (this.audio && this.audio.playWinSound) {
                    this.audio.playWinSound();
                }
                if (this.onGameOver) this.onGameOver(this.winner, this.getState());
                this.render();
                return;
            }

            // 6. Switch Turn if No Bonus
            if (!grantBonusTurn) {
                this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
                if (!statusText) {
                    const nextName = (this.mode === 'ai' && this.currentPlayer === 2) ? 'COMPUTER' : `PLAYER ${this.currentPlayer}`;
                    const nextColor = this.currentPlayer === 1 ? 'WHITE' : 'BLACK';
                    statusText = `${nextName}'S TURN (${nextColor}) - AIM & STRIKE`;
                }
            }

            this.statusMessage = statusText;
            this.resetStriker();

            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();

            // Trigger AI shot if AI turn
            if (this.mode === 'ai' && this.currentPlayer === 2 && !this.winner) {
                this.scheduleAIShot();
            }
        }

        applyFoulPenalty() {
            const playerType = this.currentPlayer === 1 ? 'white' : 'black';
            const pocketedOwn = this.coins.filter(c => c.type === playerType && c.inPocket);
            if (pocketedOwn.length > 0) {
                // Return 1 pocketed coin back to the center of the board
                const returnCoin = pocketedOwn[0];
                returnCoin.inPocket = false;
                returnCoin.x = 300 + (Math.random() - 0.5) * 20;
                returnCoin.y = 300 + (Math.random() - 0.5) * 20;
                returnCoin.vx = 0;
                returnCoin.vy = 0;
            }
        }

        scheduleAIShot() {
            setTimeout(() => {
                if (this.winner || this.currentPlayer !== 2 || this.mode !== 'ai' || this.isMoving) return;

                const aiMove = this.calculateAIBestShot();
                this.setStrikerPosition(aiMove.x);

                setTimeout(() => {
                    this.setAim(aiMove.angle, aiMove.power);
                    setTimeout(() => {
                        this.shoot(aiMove.angle, aiMove.power);
                    }, 400);
                }, 450);
            }, 650);
        }

        calculateAIBestShot() {
            // Find active target coins for AI (Black coins, or Queen if eligible)
            const targetCoins = this.coins.filter(c => !c.inPocket && (c.type === 'black' || (c.type === 'queen' && this.queenState !== 'covered_p1' && this.queenState !== 'covered_p2')));

            let bestShot = {
                x: 300,
                angle: Math.PI / 2,
                power: 0.65,
                score: -Infinity
            };

            if (targetCoins.length === 0) return bestShot;

            // Sample striker baseline positions (Player 2 top baseline: y = 128)
            const strikerY = this.BASELINE_P2_Y;
            const sampleXPositions = [160, 200, 240, 280, 300, 320, 360, 400, 440];

            for (const testX of sampleXPositions) {
                for (const coin of targetCoins) {
                    for (const pocket of this.pockets) {
                        // Vector from coin to pocket
                        const c2pX = pocket.x - coin.x;
                        const c2pY = pocket.y - coin.y;
                        const distToPocket = Math.hypot(c2pX, c2pY);
                        if (distToPocket < 10) continue;

                        const pocketDirX = c2pX / distToPocket;
                        const pocketDirY = c2pY / distToPocket;

                        // Ghost striker impact point behind coin
                        const impactX = coin.x - pocketDirX * (this.COIN_RADIUS + this.STRIKER_RADIUS);
                        const impactY = coin.y - pocketDirY * (this.COIN_RADIUS + this.STRIKER_RADIUS);

                        // Striker aim vector from testX to impact
                        const s2iX = impactX - testX;
                        const s2iY = impactY - strikerY;
                        const distStrikerToImpact = Math.hypot(s2iX, s2iY);
                        if (distStrikerToImpact < 10) continue;

                        const strikerDirX = s2iX / distStrikerToImpact;
                        const strikerDirY = s2iY / distStrikerToImpact;

                        // Alignment check: Dot product between striker direction and coin-to-pocket direction
                        const alignment = strikerDirX * pocketDirX + strikerDirY * pocketDirY;
                        if (alignment < 0.25) continue; // Cut angle too sharp

                        // Shot quality evaluation
                        let score = alignment * 100 - (distToPocket / 5.0) - (distStrikerToImpact / 8.0);
                        if (coin.type === 'queen') score += 25; // Prioritize Queen

                        // AI must shoot downwards from top baseline
                        if (strikerDirY <= 0.1) continue;

                        if (score > bestShot.score) {
                            const angle = Math.atan2(s2iY, s2iX);
                            const power = Math.min(0.95, Math.max(0.45, (distStrikerToImpact + distToPocket) / 600.0 + 0.3));
                            bestShot = { x: testX, angle, power, score };
                        }
                    }
                }
            }

            // Fallback: aim directly at closest target coin if no clean pocket line found
            if (bestShot.score === -Infinity && targetCoins.length > 0) {
                const target = targetCoins[0];
                const angle = Math.atan2(target.y - strikerY, target.x - 300);
                bestShot = { x: 300, angle, power: 0.7, score: 0 };
            }

            return bestShot;
        }

        setupInputListeners() {
            if (!this.canvas) return;

            const getCanvasPos = (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const scaleX = this.BOARD_SIZE / rect.width;
                const scaleY = this.BOARD_SIZE / rect.height;
                const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;
                return {
                    x: (clientX - rect.left) * scaleX,
                    y: (clientY - rect.top) * scaleY
                };
            };

            const onPointerDown = (e) => {
                if (this.isMoving || this.winner || !this.striker) return;
                if (this.mode === 'ai' && this.currentPlayer === 2) return;

                const pos = getCanvasPos(e);
                const distToStriker = Math.hypot(pos.x - this.striker.x, pos.y - this.striker.y);

                // Touch on or near the striker to start pulling
                if (distToStriker < this.STRIKER_RADIUS + 38) {
                    this.isSlingshotActive = true;
                    this.slingshotStartX = this.striker.x;
                    this.slingshotStartY = this.striker.y;
                    this.currentDragX = pos.x;
                    this.currentDragY = pos.y;
                    this.dragDist = 0;
                    this.turnPhase = 'aim';
                    this.render();
                }
            };

            const onPointerMove = (e) => {
                if (!this.isSlingshotActive || this.isMoving || this.winner || !this.striker) return;

                const pos = getCanvasPos(e);
                this.currentDragX = pos.x;
                this.currentDragY = pos.y;

                // Slingshot pull vector: from finger position towards striker center
                const pullDx = this.slingshotStartX - pos.x;
                const pullDy = this.slingshotStartY - pos.y;
                const dist = Math.hypot(pullDx, pullDy);
                this.dragDist = dist;

                if (dist > 8) {
                    let angle = Math.atan2(pullDy, pullDx);

                    // Clamp to forward board half
                    if (this.currentPlayer === 1) {
                        angle = Math.max(-Math.PI + 0.05, Math.min(-0.05, angle));
                    } else {
                        angle = Math.max(0.05, Math.min(Math.PI - 0.05, angle));
                    }

                    this.aimAngle = angle;
                    // Power scaling: 10px = 15% power, 130px+ = 100% max power
                    this.aimPower = Math.min(1.0, Math.max(0.15, (dist - 8) / 120.0));
                }

                if (this.onStateChange) this.onStateChange(this.getState());
                this.render();
            };

            const onPointerUp = () => {
                if (!this.isSlingshotActive) return;
                this.isSlingshotActive = false;

                // When finger is released, if pulled back enough, SHOOT!
                if (this.dragDist >= 18 && !this.isMoving && !this.winner && this.striker) {
                    this.shoot(this.aimAngle, this.aimPower);
                }

                this.dragDist = 0;
                this.render();
            };

            this.canvas.addEventListener('mousedown', onPointerDown);
            window.addEventListener('mousemove', onPointerMove);
            window.addEventListener('mouseup', onPointerUp);

            this.canvas.addEventListener('touchstart', onPointerDown, { passive: true });
            window.addEventListener('touchmove', onPointerMove, { passive: true });
            window.addEventListener('touchend', onPointerUp, { passive: true });
            window.addEventListener('touchcancel', onPointerUp, { passive: true });
        }

        setAimTowards(targetX, targetY) {
            if (!this.striker || this.isMoving || this.winner) return;

            let dx = targetX - this.striker.x;
            let dy = targetY - this.striker.y;

            // Enforce forward shooting direction on the board
            if (this.currentPlayer === 1) {
                if (dy > -10) dy = -10; // Must shoot upward onto the board
            } else {
                if (dy < 10) dy = 10;   // Must shoot downward onto the board
            }

            if (Math.hypot(dx, dy) > 6) {
                this.aimAngle = Math.atan2(dy, dx);
                if (this.onStateChange) this.onStateChange(this.getState());
                this.render();
            }
        }

        nudgeAim(deltaDegrees) {
            if (!this.striker || this.isMoving || this.winner) return;
            const rad = (deltaDegrees * Math.PI) / 180;
            let newAngle = this.aimAngle + rad;

            // Keep forward direction
            if (this.currentPlayer === 1) {
                newAngle = Math.max(-Math.PI + 0.05, Math.min(-0.05, newAngle));
            } else {
                newAngle = Math.max(0.05, Math.min(Math.PI - 0.05, newAngle));
            }

            this.aimAngle = newAngle;
            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        getState() {
            return {
                currentPlayer: this.currentPlayer,
                mode: this.mode,
                p1Score: this.p1Score,
                p2Score: this.p2Score,
                queenState: this.queenState,
                winner: this.winner,
                isMoving: this.isMoving,
                turnPhase: this.turnPhase,
                statusMessage: this.statusMessage,
                aimPower: this.aimPower,
                aimAngle: this.aimAngle
            };
        }

        // ======================================================================
        // Canvas Rendering (Photorealistic Polished Wood & Royal Carrom Table)
        // ======================================================================
        render() {
            if (!this.ctx) return;
            const ctx = this.ctx;
            const S = this.BOARD_SIZE;

            ctx.clearRect(0, 0, S, S);

            // 1. Outer Dark Mahogany Beveled Cushion Frame
            ctx.fillStyle = '#220b12';
            ctx.fillRect(0, 0, S, S);

            // Outer Frame Inlay Border
            ctx.strokeStyle = '#cda243';
            ctx.lineWidth = 3;
            ctx.strokeRect(10, 10, S - 20, S - 20);

            // 2. Playing Surface (Polished Natural Golden Birchwood)
            const playMin = this.PLAY_MIN;
            const playSize = this.PLAY_MAX - this.PLAY_MIN;
            const woodGrad = ctx.createRadialGradient(300, 300, 40, 300, 300, 360);
            woodGrad.addColorStop(0, '#fce0ad');
            woodGrad.addColorStop(0.5, '#eed098');
            woodGrad.addColorStop(0.85, '#dfbe82');
            woodGrad.addColorStop(1, '#caa468');
            ctx.fillStyle = woodGrad;
            ctx.fillRect(playMin, playMin, playSize, playSize);

            // Inner Cushion Shadows
            ctx.strokeStyle = 'rgba(40, 12, 5, 0.45)';
            ctx.lineWidth = 4;
            ctx.strokeRect(playMin, playMin, playSize, playSize);

            // 3. Baselines & End Circles
            this.drawBaselines(ctx);

            // 4. Center Circle Mandala & Outer Arrows
            this.drawCenterCircle(ctx);

            // 5. Corner Pockets (Shadowed Net Holes)
            for (const p of this.pockets) {
                // Pocket outer brass rim
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2);
                ctx.fillStyle = '#caa035';
                ctx.fill();

                // Pocket dark cavity hole
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = '#110507';
                ctx.fill();

                // Pocket depth mesh ring
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
                ctx.fillStyle = '#060102';
                ctx.fill();
            }

            // 6. Draw Carrom Coins
            for (const c of this.coins) {
                if (c.inPocket) continue;
                this.drawCoin(ctx, c);
            }

            // 7. Draw Striker
            if (this.striker && !this.striker.inPocket) {
                this.drawStriker(ctx, this.striker);
            }

            // 8. Draw Aiming Line & Trajectory Guide
            if (!this.isMoving && !this.winner && this.striker) {
                this.drawAimGuide(ctx);
            }
        }

        drawBaselines(ctx) {
            const baselines = [
                { y1: 460, y2: 484, player: 1, color: '#932020' }, // Bottom P1
                { y1: 116, y2: 140, player: 2, color: '#932020' }, // Top P2
                { x1: 116, x2: 140, player: 0, color: '#932020' }, // Left
                { x1: 460, x2: 484, player: 0, color: '#932020' }  // Right
            ];

            ctx.lineWidth = 1.6;
            ctx.strokeStyle = '#932020';

            // Top and Bottom Horizontal Baselines
            [460, 484].forEach(y => {
                ctx.beginPath();
                ctx.moveTo(this.BASELINE_MIN_X, y);
                ctx.lineTo(this.BASELINE_MAX_X, y);
                ctx.stroke();
            });
            [116, 140].forEach(y => {
                ctx.beginPath();
                ctx.moveTo(this.BASELINE_MIN_X, y);
                ctx.lineTo(this.BASELINE_MAX_X, y);
                ctx.stroke();
            });

            // Left and Right Vertical Baselines
            [116, 140].forEach(x => {
                ctx.beginPath();
                ctx.moveTo(x, this.BASELINE_MIN_X);
                ctx.lineTo(x, this.BASELINE_MAX_X);
                ctx.stroke();
            });
            [460, 484].forEach(x => {
                ctx.beginPath();
                ctx.moveTo(x, this.BASELINE_MIN_X);
                ctx.lineTo(x, this.BASELINE_MAX_X);
                ctx.stroke();
            });

            // Baseline Red End Circles
            const endPoints = [
                { x: this.BASELINE_MIN_X, y: 472 },
                { x: this.BASELINE_MAX_X, y: 472 },
                { x: this.BASELINE_MIN_X, y: 128 },
                { x: this.BASELINE_MAX_X, y: 128 },
                { x: 128, y: this.BASELINE_MIN_X },
                { x: 128, y: this.BASELINE_MAX_X },
                { x: 472, y: this.BASELINE_MIN_X },
                { x: 472, y: this.BASELINE_MAX_X }
            ];

            for (const ep of endPoints) {
                ctx.beginPath();
                ctx.arc(ep.x, ep.y, 13, 0, Math.PI * 2);
                ctx.strokeStyle = '#932020';
                ctx.lineWidth = 1.5;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(ep.x, ep.y, 7.5, 0, Math.PI * 2);
                ctx.fillStyle = '#b91c1c';
                ctx.fill();
            }

            // Diagonal Corner Arrow Lines pointing toward pockets
            const cornerArrows = [
                { sx: 116, sy: 116, ex: 68, ey: 68 },
                { sx: 484, sy: 116, ex: 532, ey: 68 },
                { sx: 116, sy: 484, ex: 68, ey: 532 },
                { sx: 484, sy: 484, ex: 532, ey: 532 }
            ];
            ctx.strokeStyle = '#932020';
            ctx.lineWidth = 1.8;
            for (const ca of cornerArrows) {
                ctx.beginPath();
                ctx.moveTo(ca.sx, ca.sy);
                ctx.lineTo(ca.ex, ca.ey);
                ctx.stroke();
            }
        }

        drawCenterCircle(ctx) {
            const cx = 300;
            const cy = 300;

            // Center Outer Red Circle
            ctx.beginPath();
            ctx.arc(cx, cy, 46, 0, Math.PI * 2);
            ctx.strokeStyle = '#932020';
            ctx.lineWidth = 2.2;
            ctx.stroke();

            // Center Inner Circle
            ctx.beginPath();
            ctx.arc(cx, cy, 15, 0, Math.PI * 2);
            ctx.fillStyle = '#b91c1c';
            ctx.fill();
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }

        drawCoin(ctx, coin) {
            ctx.save();
            ctx.translate(coin.x, coin.y);

            // Drop shadow
            ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 3;

            const r = coin.r;

            if (coin.type === 'queen') {
                // Red Queen: Royal ruby gradient with gold mandala star
                const grad = ctx.createRadialGradient(-2, -3, 2, 0, 0, r);
                grad.addColorStop(0, '#ff4d6d');
                grad.addColorStop(0.65, '#dc2626');
                grad.addColorStop(1, '#7f1d1d');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#ffd700';
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
                ctx.fill();

            } else if (coin.type === 'white') {
                // White Coin: Ivory pearl gradient with subtle gold rim
                const grad = ctx.createRadialGradient(-2, -3, 2, 0, 0, r);
                grad.addColorStop(0, '#ffffff');
                grad.addColorStop(0.7, '#f1f5f9');
                grad.addColorStop(1, '#cbd5e1');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#caa035';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#94a3b8';
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                ctx.fill();

            } else {
                // Black Coin: Deep ebony gradient with silver ring
                const grad = ctx.createRadialGradient(-2, -3, 2, 0, 0, r);
                grad.addColorStop(0, '#334155');
                grad.addColorStop(0.7, '#1e293b');
                grad.addColorStop(1, '#090d16');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }

        drawStriker(ctx, striker) {
            ctx.save();
            ctx.translate(striker.x, striker.y);

            // Striker drop shadow
            ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetX = 3;
            ctx.shadowOffsetY = 4;

            const r = striker.r;

            // Lustrous polished acrylic/ivory disc
            const isP1 = this.currentPlayer === 1;
            const grad = ctx.createRadialGradient(-3, -4, 3, 0, 0, r);
            if (isP1) {
                grad.addColorStop(0, '#e0f2fe');
                grad.addColorStop(0.5, '#bae6fd');
                grad.addColorStop(1, '#0284c7');
            } else {
                grad.addColorStop(0, '#fef08a');
                grad.addColorStop(0.5, '#fde047');
                grad.addColorStop(1, '#ca8a04');
            }

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowColor = 'transparent';

            // Outer metallic rim
            ctx.strokeStyle = isP1 ? '#0369a1' : '#a16207';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
            ctx.stroke();

            // Inner aiming star ring
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
            ctx.stroke();

            // Center jewel stud
            ctx.fillStyle = isP1 ? '#0284c7' : '#ca8a04';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        drawArrowhead(ctx, x, y, angle, size, color) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - size * Math.cos(angle - Math.PI / 6), y - size * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(x - size * Math.cos(angle + Math.PI / 6), y - size * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fill();
        }

        drawAimGuide(ctx) {
            if (!this.striker || this.isMoving || this.winner) return;
            const sx = this.striker.x;
            const sy = this.striker.y;
            const angle = this.aimAngle;
            const isP1 = this.currentPlayer === 1;
            const themeColor = isP1 ? '#00f2fe' : '#ffd700';

            // When idle (not dragging), draw a subtle guide ring and small indicator on striker
            if (!this.isSlingshotActive || this.dragDist <= 8) {
                ctx.save();
                ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.arc(sx, sy, this.STRIKER_RADIUS + 8, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);

                // Small forward aim tip
                const tipX = sx + Math.cos(angle) * (this.STRIKER_RADIUS + 16);
                const tipY = sy + Math.sin(angle) * (this.STRIKER_RADIUS + 16);
                this.drawArrowhead(ctx, tipX, tipY, angle, 8, themeColor);
                ctx.restore();
                return;
            }

            // WHEN SLINGSHOT DRAG IS ACTIVE:
            const power = this.aimPower;
            const powerPct = Math.round(power * 100);
            const bandColor = powerPct < 45 ? '#10b981' : (powerPct < 75 ? '#ffd700' : '#ff3b30');
            const dirX = Math.cos(angle);
            const dirY = Math.sin(angle);

            ctx.save();

            // 1. Draw Elastic Slingshot Pull Cord
            ctx.strokeStyle = bandColor;
            ctx.lineWidth = Math.min(6, 2.5 + power * 3.5);
            ctx.shadowColor = bandColor;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(this.currentDragX, this.currentDragY);
            ctx.stroke();
            ctx.shadowBlur = 0;

            // 2. Tactile Pull Puck at User's Finger
            ctx.fillStyle = bandColor;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(this.currentDragX, this.currentDragY, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 3. Floating Power Readout Badge
            const pillOffsetY = isP1 ? 30 : -30;
            const pillX = this.currentDragX;
            const pillY = this.currentDragY + pillOffsetY;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.strokeStyle = bandColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (ctx.roundRect) {
                ctx.roundRect(pillX - 36, pillY - 11, 72, 22, 11);
            } else {
                ctx.rect(pillX - 36, pillY - 11, 72, 22);
            }
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`⚡ ${powerPct}%`, pillX, pillY);

            // 4. Raycast to find closest coin collision
            let closestCoin = null;
            let minT = Infinity;
            const totalR = this.STRIKER_RADIUS + this.COIN_RADIUS;

            for (const c of this.coins) {
                if (c.inPocket) continue;
                const vx = c.x - sx;
                const vy = c.y - sy;
                const proj = vx * dirX + vy * dirY;
                if (proj <= 0) continue;

                const perpSq = (vx * vx + vy * vy) - proj * proj;
                if (perpSq <= totalR * totalR) {
                    const t = proj - Math.sqrt(Math.max(0, totalR * totalR - perpSq));
                    if (t > 0 && t < minT) {
                        minT = t;
                        closestCoin = c;
                    }
                }
            }

            // 5. Raycast against wooden cushions
            let wallT = Infinity;
            let hitWallType = null;
            const minBound = this.PLAY_MIN + this.STRIKER_RADIUS;
            const maxBound = this.PLAY_MAX - this.STRIKER_RADIUS;

            if (dirX < -0.001) {
                const t = (minBound - sx) / dirX;
                if (t > 0 && t < wallT) { wallT = t; hitWallType = 'vert'; }
            } else if (dirX > 0.001) {
                const t = (maxBound - sx) / dirX;
                if (t > 0 && t < wallT) { wallT = t; hitWallType = 'vert'; }
            }
            if (dirY < -0.001) {
                const t = (minBound - sy) / dirY;
                if (t > 0 && t < wallT) { wallT = t; hitWallType = 'horiz'; }
            } else if (dirY > 0.001) {
                const t = (maxBound - sy) / dirY;
                if (t > 0 && t < wallT) { wallT = t; hitWallType = 'horiz'; }
            }

            // 6. Render Laser Forward Trajectory Line
            const targetT = (closestCoin && minT < wallT) ? minT : (wallT < Infinity ? wallT : 200);
            const impactX = sx + dirX * targetT;
            const impactY = sy + dirY * targetT;

            ctx.strokeStyle = themeColor;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(impactX, impactY);
            ctx.stroke();
            ctx.setLineDash([]);

            // 7. Ghost Striker Ring at Collision Position
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(impactX, impactY, this.STRIKER_RADIUS, 0, Math.PI * 2);
            ctx.stroke();

            // 8. If Coin Impact: Draw Coin Heading & Striker Deflection
            if (closestCoin && minT < wallT) {
                const normDist = Math.hypot(closestCoin.x - impactX, closestCoin.y - impactY) || totalR;
                const normX = (closestCoin.x - impactX) / normDist;
                const normY = (closestCoin.y - impactY) / normDist;

                const coinArrowLen = 70;
                const coinTargetX = closestCoin.x + normX * coinArrowLen;
                const coinTargetY = closestCoin.y + normY * coinArrowLen;

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(closestCoin.x, closestCoin.y);
                ctx.lineTo(coinTargetX, coinTargetY);
                ctx.stroke();
                ctx.setLineDash([]);

                this.drawArrowhead(ctx, coinTargetX, coinTargetY, Math.atan2(normY, normX), 12, '#ffffff');

                // Striker deflection trajectory
                const dot = dirX * normX + dirY * normY;
                const deflX = dirX - dot * normX;
                const deflY = dirY - dot * normY;
                const deflLen = Math.hypot(deflX, deflY);

                if (deflLen > 0.15) {
                    const deflNormX = deflX / deflLen;
                    const deflNormY = deflY / deflLen;
                    const deflTargetX = impactX + deflNormX * 45;
                    const deflTargetY = impactY + deflNormY * 45;

                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                    ctx.lineWidth = 2;
                    ctx.setLineDash([4, 4]);
                    ctx.beginPath();
                    ctx.moveTo(impactX, impactY);
                    ctx.lineTo(deflTargetX, deflTargetY);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            } else if (wallT < Infinity) {
                // Cushion Rebound Line
                const bounceDirX = hitWallType === 'vert' ? -dirX : dirX;
                const bounceDirY = hitWallType === 'horiz' ? -dirY : dirY;
                const bounceTargetX = impactX + bounceDirX * 70;
                const bounceTargetY = impactY + bounceDirY * 70;

                ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(impactX, impactY);
                ctx.lineTo(bounceTargetX, bounceTargetY);
                ctx.stroke();
                ctx.setLineDash([]);
                this.drawArrowhead(ctx, bounceTargetX, bounceTargetY, Math.atan2(bounceDirY, bounceDirX), 10, 'rgba(255, 215, 0, 0.8)');
            }

            ctx.restore();
        }
    }

    return CarromEngine;
}));
