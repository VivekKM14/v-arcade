/**
 * PaperCarromEngine - Authentic Indian Paper Carrom (Match-the-Stack Rules)
 * Rules:
 * 1. Pieces & Values (190 Total): 23 pawns total — 1 Red Queen worth 25, 11 White pawns worth 10 each,
 *    and 11 Black pawns worth 5 each — plus 1 Striker.
 * 2. Setup: Played on a square board drawn on paper with 4 corner pocket circles, 4 baselines, and a center circle.
 *    All 23 pawns are arranged tightly in the center circle with the Red Queen in the middle.
 * 3. Open Gameplay: Any player can hit and pocket any pawn (Red, White, or Black). Pocketing a pawn
 *    grants an immediate extra turn. Pawns sliding off the paper return to the center circle without penalty.
 * 4. Red Queen Rule: Can be pocketed anytime, but must be covered by pocketing any White or Black pawn
 *    on the same shot or the very next shot, or it returns to the center.
 * 5. Fouls: Pocketing the striker ends the turn and returns 1 pocketed pawn to the center.
 *    Striker sliding off the paper ends the turn with no penalty.
 * 6. Match-the-Stack Continuation: After each round, both players total their pocketed pawn values (e.g. 100 vs. 90).
 *    For the next round, the trailing player puts 100% of their pawns on the board (all 90), and the leading player
 *    matches that exact value (90) on the board while keeping extra pawns safe in their bank.
 * 7. Winning: Continue playing rounds until one player loses all 190 points worth of pawns!
 * 8. Forward Striking & Striker Possession: Strikers can only shoot forward within a 150° arc (180° with -15°
 *    safety margin from left and right baseline edges). Backward shots behind the baseline are strictly forbidden.
 *    Whichever player finishes the round by pocketing the final pawn earns the striker in the subsequent round.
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

            // Board coordinate dimensions (600x600 virtual units)
            this.BOARD_SIZE = 600;
            this.BORDER_WIDTH = 44;
            this.PLAY_MIN = this.BORDER_WIDTH;
            this.PLAY_MAX = this.BOARD_SIZE - this.BORDER_WIDTH;

            // Corner Pockets
            this.POCKET_RADIUS = 28;
            this.POCKET_CAPTURE_RADIUS = 26;
            this.pockets = [
                { x: 54, y: 54, r: this.POCKET_RADIUS },
                { x: 546, y: 54, r: this.POCKET_RADIUS },
                { x: 54, y: 546, r: this.POCKET_RADIUS },
                { x: 546, y: 546, r: this.POCKET_RADIUS }
            ];

            // Baselines (where striker must be positioned - separated with corner gaps as in Carrom Pool)
            this.BASELINE_P1_Y = 482; // Shifted 10px back toward bottom edge
            this.BASELINE_P2_Y = 118; // Shifted 10px back toward top edge
            this.BOARD_BASELINE_MIN = 150; // Increased striker zone with clean detached corner rings
            this.BOARD_BASELINE_MAX = 450;
            this.BASELINE_MIN_X = 150;
            this.BASELINE_MAX_X = 450;
            this.ANGLE_MARGIN_DEG = 15; // -15 degrees safety buffer from baseline edges
            this.ANGLE_MARGIN_RAD = (15 * Math.PI) / 180; // ~0.2618 rad (150° forward cone)

            // Radii & Mass
            this.COIN_RADIUS = 14.0;
            this.STRIKER_RADIUS = 19.5;
            this.COIN_MASS = 1.0;
            this.STRIKER_MASS = 3.2;

            // Physics parameters
            this.FRICTION = 0.985;
            this.WALL_RESTITUTION = 0.88;
            this.COIN_RESTITUTION = 0.92;
            this.MIN_VELOCITY = 0.06;

            // Match Tracking across Rounds (Match-the-Stack)
            this.mode = 'pvp'; // 'pvp' or 'ai'
            this.ruleVariant = 'freestyle'; // 'freestyle' (any pawn) or 'color_lock' (assigned color)
            this.p1Color = null; // 'white' or 'black' (assigned upon first pocket)
            this.p2Color = null;
            this.round = 1;
            this.p1Bank = 0; // Banked safe points
            this.p2Bank = 0;
            this.p1RoundScore = 0; // Points accumulated in current round
            this.p2RoundScore = 0;
            this.p1PocketedCoins = []; // List of pocketed coins this round
            this.p2PocketedCoins = [];
            this.currentBoardStake = 190; // Total pawn points on board for this round
            this.currentPlayer = 1; // 1 = P1, 2 = P2 (or AI)
            this.lastFinisher = 1; // Whichever player pocketed the last pawn to clear the board
            this.winner = null;

            // Queen state
            this.queenPendingCoverBy = null; // null, 1, or 2
            this.queenCoveredThisRound = false;

            // Pieces on board
            this.coins = [];
            this.striker = null;

            // Striker Aiming & Slingshot State
            this.isMoving = false;
            this.turnPhase = 'position'; // 'position', 'aim', 'moving'
            this.strikerX = 300;
            this.aimAngle = -Math.PI / 2;
            this.aimPower = 0.5; // 0.1 to 1.0
            this.isSlingshotActive = false;
            this.slingshotStartX = 0;
            this.slingshotStartY = 0;
            this.currentDragX = 0;
            this.currentDragY = 0;
            this.dragDist = 0;

            // Turn evaluation trackers
            this.pocketedThisTurn = [];
            this.strikerPocketedThisTurn = false;
            this.statusMessage = "ROUND 1 • BREAK SHOT: ⚪=10, ⚫=5, 👑=25 (COVER)";

            // Callbacks
            this.onStateChange = null;
            this.onRoundComplete = null;
            this.onGameOver = null;

            // Animation
            this.animFrameId = null;

            if (canvas) {
                this.initCanvasDPI();
                this.setupInputListeners();
            }

            this.reset();
        }

        initCanvasDPI() {
            if (!this.canvas) return;
            const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
            this.canvas.width = this.BOARD_SIZE * dpr;
            this.canvas.height = this.BOARD_SIZE * dpr;
            if (this.ctx) {
                this.ctx.resetTransform && this.ctx.resetTransform();
                this.ctx.scale(dpr, dpr);
            }
        }

        reset(mode = 'pvp', ruleVariant = 'freestyle') {
            this.mode = mode;
            this.ruleVariant = ruleVariant;
            this.p1Color = null;
            this.p2Color = null;
            this.round = 1;
            this.p1Bank = 0;
            this.p2Bank = 0;
            this.p1RoundScore = 0;
            this.p2RoundScore = 0;
            this.p1PocketedCoins = [];
            this.p2PocketedCoins = [];
            this.currentBoardStake = 190;
            this.currentPlayer = 1;
            this.lastFinisher = 1;
            this.winner = null;
            this.isMoving = false;
            this.turnPhase = 'position';
            this.queenPendingCoverBy = null;
            this.queenCoveredThisRound = false;
            this.strikerX = 300;
            this.aimAngle = -Math.PI / 2;
            this.aimPower = 0.5;
            this.statusMessage = this.ruleVariant === 'color_lock'
                ? "⚪⚫ 1st POCKET LOCKS COLOR! 1 PAWN = 1 PT • BREAK SHOT!"
                : "ROUND 1 • BREAK SHOT: ⚪=10, ⚫=5, 👑=25 (COVER)";

            this.initCoins(190);
            this.resetStriker();

            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        initCoins(stake = 190) {
            this.coins = [];
            const cx = 300;
            const cy = 300;

            const isColorLock = this.ruleVariant === 'color_lock';
            const pawnVal = (t) => isColorLock ? 1 : (t === 'white' ? 10 : 5);
            const queenVal = isColorLock ? 3 : 25;

            if (stake >= 190) {
                // Round 1 Setup: Exactly 23 Pawns (1 Queen, 11 White, 11 Black)
                // 1. Red Queen in dead center
                this.coins.push({
                    id: 'queen',
                    type: 'queen',
                    val: queenVal,
                    x: cx,
                    y: cy,
                    vx: 0,
                    vy: 0,
                    r: this.COIN_RADIUS,
                    mass: this.COIN_MASS,
                    inPocket: false,
                    scale: 1.0
                });

                // 2. Inner Ring: 6 pawns (alternating 3 White, 3 Black)
                const r1 = this.COIN_RADIUS * 2.05;
                const innerTypes = ['white', 'black', 'white', 'black', 'white', 'black'];
                for (let i = 0; i < 6; i++) {
                    const ang = (i * 60) * (Math.PI / 180);
                    const t = innerTypes[i];
                    this.coins.push({
                        id: `in_${i}`,
                        type: t,
                        val: pawnVal(t),
                        x: cx + Math.cos(ang) * r1,
                        y: cy + Math.sin(ang) * r1,
                        vx: 0,
                        vy: 0,
                        r: this.COIN_RADIUS,
                        mass: this.COIN_MASS,
                        inPocket: false,
                        scale: 1.0
                    });
                }

                // 3. Middle Ring: 12 pawns (alternating 6 White, 6 Black)
                const r2 = this.COIN_RADIUS * 4.08;
                for (let i = 0; i < 12; i++) {
                    const ang = (i * 30 + 15) * (Math.PI / 180);
                    const t = i % 2 === 0 ? 'white' : 'black';
                    this.coins.push({
                        id: `mid_${i}`,
                        type: t,
                        val: pawnVal(t),
                        x: cx + Math.cos(ang) * r2,
                        y: cy + Math.sin(ang) * r2,
                        vx: 0,
                        vy: 0,
                        r: this.COIN_RADIUS,
                        mass: this.COIN_MASS,
                        inPocket: false,
                        scale: 1.0
                    });
                }

                // 4. Outer Ring: 4 pawns (2 White, 2 Black at cardinal points)
                const r3 = this.COIN_RADIUS * 6.0;
                const outerAngles = [0, 90, 180, 270];
                const outerTypes = ['white', 'black', 'white', 'black'];
                for (let i = 0; i < 4; i++) {
                    const ang = outerAngles[i] * (Math.PI / 180);
                    const t = outerTypes[i];
                    this.coins.push({
                        id: `out_${i}`,
                        type: t,
                        val: pawnVal(t),
                        x: cx + Math.cos(ang) * r3,
                        y: cy + Math.sin(ang) * r3,
                        vx: 0,
                        vy: 0,
                        r: this.COIN_RADIUS,
                        mass: this.COIN_MASS,
                        inPocket: false,
                        scale: 1.0
                    });
                }
            } else {
                // Match-the-Stack subsequent round pawns:
                // Place Red (Queen, 25) only when per-player stake >= 25 (total board stake >= 50).
                // When per-player stake < 25 (stake < 50), place only White (10) and Black (5) coins.
                let remaining = stake;
                const pawnList = [];

                if (stake >= 50) {
                    pawnList.push({ type: 'queen', val: 25 });
                    remaining -= 25;
                    if (remaining >= 5) {
                        pawnList.push({ type: 'black', val: 5 });
                        remaining -= 5;
                    }
                }

                while (remaining >= 15) {
                    pawnList.push({ type: 'white', val: 10 });
                    pawnList.push({ type: 'black', val: 5 });
                    remaining -= 15;
                }
                while (remaining >= 10) {
                    pawnList.push({ type: 'white', val: 10 });
                    remaining -= 10;
                }
                while (remaining >= 5) {
                    pawnList.push({ type: 'black', val: 5 });
                    remaining -= 5;
                }

                if (pawnList[0] && pawnList[0].type === 'queen') {
                    pawnList.shift();
                    this.coins.push({
                        id: 'queen',
                        type: 'queen',
                        val: 25,
                        x: cx,
                        y: cy,
                        vx: 0,
                        vy: 0,
                        r: this.COIN_RADIUS,
                        mass: this.COIN_MASS,
                        inPocket: false,
                        scale: 1.0
                    });
                }

                const n = pawnList.length;
                if (n <= 6) {
                    const r1 = this.COIN_RADIUS * 2.05;
                    pawnList.forEach((p, i) => {
                        const ang = (i * (360 / Math.max(1, n))) * (Math.PI / 180);
                        this.coins.push({
                            id: `p_${i}`,
                            type: p.type,
                            val: p.val,
                            x: cx + Math.cos(ang) * r1,
                            y: cy + Math.sin(ang) * r1,
                            vx: 0,
                            vy: 0,
                            r: this.COIN_RADIUS,
                            mass: this.COIN_MASS,
                            inPocket: false,
                            scale: 1.0
                        });
                    });
                } else {
                    const innerCount = 6;
                    const outerCount = n - 6;
                    const r1 = this.COIN_RADIUS * 2.05;
                    const r2 = this.COIN_RADIUS * 4.08;
                    for (let i = 0; i < innerCount; i++) {
                        const ang = (i * 60) * (Math.PI / 180);
                        const p = pawnList[i];
                        this.coins.push({
                            id: `in_${i}`,
                            type: p.type,
                            val: p.val,
                            x: cx + Math.cos(ang) * r1,
                            y: cy + Math.sin(ang) * r1,
                            vx: 0,
                            vy: 0,
                            r: this.COIN_RADIUS,
                            mass: this.COIN_MASS,
                            inPocket: false,
                            scale: 1.0
                        });
                    }
                    for (let i = 0; i < outerCount; i++) {
                        const ang = (i * (360 / outerCount)) * (Math.PI / 180);
                        const p = pawnList[innerCount + i];
                        this.coins.push({
                            id: `out_${i}`,
                            type: p.type,
                            val: p.val,
                            x: cx + Math.cos(ang) * r2,
                            y: cy + Math.sin(ang) * r2,
                            vx: 0,
                            vy: 0,
                            r: this.COIN_RADIUS,
                            mass: this.COIN_MASS,
                            inPocket: false,
                            scale: 1.0
                        });
                    }
                }
            }
        }

        startNextRound() {
            this.round++;
            this.p1RoundScore = 0;
            this.p2RoundScore = 0;
            this.p1PocketedCoins = [];
            this.p2PocketedCoins = [];
            this.p1Color = null;
            this.p2Color = null;
            this.queenPendingCoverBy = null;
            this.queenCoveredThisRound = false;
            this.winner = null;
            this.isMoving = false;
            this.turnPhase = 'position';
            this.currentPlayer = this.lastFinisher || 1;
            const starterName = (this.mode === 'ai' && this.currentPlayer === 2) ? 'COMPUTER' : `PLAYER ${this.currentPlayer}`;
            this.statusMessage = this.ruleVariant === 'color_lock'
                ? `ROUND ${this.round}: STAKE ${this.currentBoardStake} PTS • ${starterName}'S BREAK (1st POCKET LOCKS)!`
                : `ROUND ${this.round}: STAKE ${this.currentBoardStake} PTS • ${starterName}'S BREAK SHOT!`;

            this.initCoins(this.currentBoardStake);
            this.resetStriker();

            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();

            if (this.mode === 'ai' && this.currentPlayer === 2 && !this.winner) {
                this.scheduleAIShot();
            }
        }

        resetStriker() {
            const baselineY = this.currentPlayer === 1 ? this.BASELINE_P1_Y : this.BASELINE_P2_Y;
            this.strikerX = this.getNearestValidStrikerX(this.strikerX, baselineY);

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
            this.aimPower = 0.55;
        }

        checkCoinOverlap(x, y, radius = this.STRIKER_RADIUS) {
            for (const c of this.coins) {
                if (c.inPocket) continue;
                const dist = Math.hypot(c.x - x, c.y - y);
                if (dist < c.r + radius + 1) return true;
            }
            return false;
        }

        isStrikerBlocked() {
            if (!this.striker) return false;
            return this.checkCoinOverlap(this.striker.x, this.striker.y, this.STRIKER_RADIUS);
        }

        getNearestValidStrikerX(targetX, baselineY = (this.currentPlayer === 1 ? this.BASELINE_P1_Y : this.BASELINE_P2_Y)) {
            const minX = this.BASELINE_MIN_X;
            const maxX = this.BASELINE_MAX_X;
            const clampedTarget = Math.max(minX, Math.min(maxX, targetX));

            if (!this.checkCoinOverlap(clampedTarget, baselineY, this.STRIKER_RADIUS)) {
                return clampedTarget;
            }

            const searchRange = maxX - minX;
            for (let offset = 1; offset <= searchRange; offset += 1) {
                const leftX = clampedTarget - offset;
                const rightX = clampedTarget + offset;

                const leftValid = leftX >= minX && !this.checkCoinOverlap(leftX, baselineY, this.STRIKER_RADIUS);
                const rightValid = rightX <= maxX && !this.checkCoinOverlap(rightX, baselineY, this.STRIKER_RADIUS);

                if (leftValid && rightValid) {
                    return leftX;
                }
                if (leftValid) return leftX;
                if (rightValid) return rightX;
            }

            return clampedTarget;
        }

        setStrikerPosition(x, isRemote = false) {
            if (this.isMoving || this.winner) return;
            if (!isRemote && this.isTurnLocked && this.isTurnLocked()) return;
            const baselineY = this.currentPlayer === 1 ? this.BASELINE_P1_Y : this.BASELINE_P2_Y;
            const clamped = Math.max(this.BASELINE_MIN_X, Math.min(this.BASELINE_MAX_X, x));
            const validX = this.getNearestValidStrikerX(clamped, baselineY);

            this.strikerX = validX;
            if (this.striker) {
                this.striker.x = validX;
                this.striker.y = baselineY;
            }
            if (!isRemote && this.onLocalPosition) {
                this.onLocalPosition(validX);
            }
            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        clampAimAngle(angle, playerNum = this.currentPlayer) {
            const margin = this.ANGLE_MARGIN_RAD; // 5 deg margin (~0.08726 rad)
            if (playerNum === 1) {
                // Player 1 (Bottom baseline): Forward is UP (negative Y: [-175°, -5°])
                // Strictly disallow back shots into lower half (angle > 0)
                if (angle > 0) {
                    return (angle < Math.PI / 2) ? -margin : (-Math.PI + margin);
                }
                return Math.max(-Math.PI + margin, Math.min(-margin, angle));
            } else {
                // Player 2 / AI (Top baseline): Forward is DOWN (positive Y: [+5°, +175°])
                // Strictly disallow back shots into upper half (angle < 0)
                if (angle < 0) {
                    return (angle > -Math.PI / 2) ? margin : (Math.PI - margin);
                }
                return Math.max(margin, Math.min(Math.PI - margin, angle));
            }
        }

        setAim(angle, power) {
            if (this.isMoving || this.winner) return;
            this.aimAngle = this.clampAimAngle(angle, this.currentPlayer);
            this.aimPower = Math.max(0.1, Math.min(1.0, power));
            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();
        }

        shoot(angle = null, power = null, isRemote = false) {
            if (this.isMoving || this.winner || !this.striker) return;
            if (!isRemote && this.isTurnLocked && this.isTurnLocked()) return;
            if (this.isStrikerBlocked()) {
                this.statusMessage = "⚠️ CANNOT STRIKE! STRIKER TOUCHES A PAWN ON BASELINE.";
                if (this.onStateChange) this.onStateChange(this.getState());
                this.render();
                return;
            }

            let finalAngle = angle !== null ? angle : this.aimAngle;
            finalAngle = this.clampAimAngle(finalAngle, this.currentPlayer);
            const finalPower = power !== null ? Math.max(0.1, Math.min(1.0, power)) : this.aimPower;

            this.lastShotWasRemote = !!isRemote;

            if (!isRemote && this.onLocalShoot) {
                this.onLocalShoot({ strikerX: this.striker.x, angle: finalAngle, power: finalPower });
            }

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
            if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
            const reqAnim = typeof window !== 'undefined' && window.requestAnimationFrame
                ? window.requestAnimationFrame.bind(window)
                : ((cb) => setTimeout(() => cb(performance.now()), 16));

            const FIXED_DT = 1000 / 60;
            let lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
            let accumulator = 0;

            const step = (now) => {
                const currentTime = typeof now === 'number' ? now : (typeof performance !== 'undefined' ? performance.now() : Date.now());
                const dt = Math.min(50, Math.max(0, currentTime - lastTime));
                lastTime = currentTime;
                accumulator += dt;

                let stillMoving = true;
                let subSteps = 0;
                while (accumulator >= FIXED_DT && subSteps < 3) {
                    stillMoving = this.updatePhysics();
                    accumulator -= FIXED_DT;
                    subSteps++;
                    if (!stillMoving) break;
                }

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
                        const nx = dx / dist;
                        const ny = dy / dist;

                        const overlap = 0.5 * (minDist - dist);
                        p1.x -= nx * overlap;
                        p1.y -= ny * overlap;
                        p2.x += nx * overlap;
                        p2.y += ny * overlap;

                        const rvx = p2.vx - p1.vx;
                        const rvy = p2.vy - p1.vy;
                        const velAlongNormal = rvx * nx + rvy * ny;

                        if (velAlongNormal < 0) {
                            const e = this.COIN_RESTITUTION;
                            const impulseMag = -(1 + e) * velAlongNormal / (1 / p1.mass + 1 / p2.mass);

                            p1.vx -= (impulseMag / p1.mass) * nx;
                            p1.vy -= (impulseMag / p1.mass) * ny;
                            p2.vx += (impulseMag / p2.mass) * nx;
                            p2.vy += (impulseMag / p2.mass) * ny;

                            if (this.audio && Math.abs(impulseMag) > 0.5) {
                                this.audio.playCarromHitSound(Math.min(1.0, Math.abs(impulseMag) / 8.0));
                            }
                        }
                    }
                }
            }

            // 4. Corner Pocket Capture Check
            for (const p of allPieces) {
                if (p.inPocket) continue;
                for (const pocket of this.pockets) {
                    const dist = Math.hypot(p.x - pocket.x, p.y - pocket.y);
                    if (dist < this.POCKET_CAPTURE_RADIUS) {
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
                                this.audio.playCarromPocketSound();
                            }
                        }
                        break;
                    }
                }
            }

            // 5. Rule 3: Pawns sliding off paper safely return to center
            for (const c of this.coins) {
                if (!c.inPocket && (c.x < this.PLAY_MIN - 6 || c.x > this.PLAY_MAX + 6 || c.y < this.PLAY_MIN - 6 || c.y > this.PLAY_MAX + 6)) {
                    c.x = 300 + (Math.random() - 0.5) * 20;
                    c.y = 300 + (Math.random() - 0.5) * 20;
                    c.vx = 0;
                    c.vy = 0;
                }
            }

            // Rule 5: Striker sliding off paper stops without foul penalty
            if (this.striker && !this.striker.inPocket) {
                if (this.striker.x < this.PLAY_MIN - 6 || this.striker.x > this.PLAY_MAX + 6 || this.striker.y < this.PLAY_MIN - 6 || this.striker.y > this.PLAY_MAX + 6) {
                    this.striker.vx = 0;
                    this.striker.vy = 0;
                }
            }

            return anyMoving;
        }

        onShotComplete() {
            this.isMoving = false;

            let grantBonusTurn = false;
            let statusText = '';
            const playerNum = this.currentPlayer;
            const opponentNum = playerNum === 1 ? 2 : 1;
            const playerName = (this.mode === 'ai' && playerNum === 2) ? 'COMPUTER' : `PLAYER ${playerNum}`;
            const oppName = (this.mode === 'ai' && opponentNum === 2) ? 'COMPUTER' : `PLAYER ${opponentNum}`;

            const queenPocketedNow = this.pocketedThisTurn.find(c => c.type === 'queen');
            const regularPocketedNow = this.pocketedThisTurn.filter(c => c.type === 'white' || c.type === 'black');
            const hadOwnPawnBeforeShot = this.hasOwnPawnPocketed(playerNum);

            // --- COLOR LOCK ASSIGNMENT (Choice B: First Pocket Decides) ---
            let colorLockedJustNow = false;
            if (this.ruleVariant === 'color_lock' && !this.p1Color && regularPocketedNow.length > 0) {
                const firstPocketed = regularPocketedNow[0];
                if (playerNum === 1) {
                    this.p1Color = firstPocketed.type;
                    this.p2Color = firstPocketed.type === 'white' ? 'black' : 'white';
                } else {
                    this.p2Color = firstPocketed.type;
                    this.p1Color = firstPocketed.type === 'white' ? 'black' : 'white';
                }
                colorLockedJustNow = true;
            }

            const myColor = (playerNum === 1) ? this.p1Color : this.p2Color;
            const oppColor = (playerNum === 1) ? this.p2Color : this.p1Color;

            // Split pocketed pawns into player's own vs opponent's
            let myPawns = [];
            let oppPawns = [];

            if (this.ruleVariant === 'color_lock' && myColor) {
                myPawns = regularPocketedNow.filter(c => c.type === myColor);
                oppPawns = regularPocketedNow.filter(c => c.type === oppColor);
            } else {
                myPawns = regularPocketedNow;
                oppPawns = [];
            }

            // Award opponent pawns to opponent ("pawns given to opposie person and he gets the pointd")
            let oppEarnedPts = 0;
            for (const op of oppPawns) {
                this.awardPoints(opponentNum, op.val, op.type);
                oppEarnedPts += op.val;
            }

            const queenVal = this.ruleVariant === 'color_lock' ? 3 : 25;

            // 1. Process Queen Cover Logic (Rule 4)
            let queenReturnedOnFoul = false;
            if (this.strikerPocketedThisTurn && (this.queenPendingCoverBy === playerNum || queenPocketedNow)) {
                // Striker foul on Queen shot or cover shot: return Queen to center, no cover/points awarded
                this.queenPendingCoverBy = null;
                this.returnQueenToCenter();
                queenReturnedOnFoul = true;
                for (const mp of myPawns) {
                    this.awardPoints(playerNum, mp.val, mp.type);
                }
            } else if (this.queenPendingCoverBy === playerNum) {
                if (myPawns.length > 0) {
                    this.queenPendingCoverBy = null;
                    this.queenCoveredThisRound = true;
                    this.awardPoints(playerNum, queenVal, 'queen');
                    for (const mp of myPawns) {
                        this.awardPoints(playerNum, mp.val, mp.type);
                    }
                    grantBonusTurn = true;
                    const oppMsg = oppEarnedPts > 0 ? ` (+${oppEarnedPts} PT TO ${oppName})` : '';
                    statusText = `${playerName} COVERED QUEEN WITH ${myPawns[0].type.toUpperCase()} (+${queenVal} PTS)!${oppMsg} BONUS TURN! 👑`;
                } else {
                    this.queenPendingCoverBy = null;
                    this.returnQueenToCenter();
                    const oppMsg = oppEarnedPts > 0 ? ` (${oppName} GOT +${oppEarnedPts} PT!)` : '';
                    statusText = `${playerName} FAILED TO COVER QUEEN! RETURNED TO CENTER ↩️${oppMsg}`;
                }
            } else if (queenPocketedNow) {
                if (!hadOwnPawnBeforeShot) {
                    // Must pocket at least 1 regular pawn before claiming the Queen (both Freestyle & Assigned Color)
                    this.returnQueenToCenter();
                    if (myPawns.length > 0) {
                        let myEarnedPts = 0;
                        for (const mp of myPawns) {
                            this.awardPoints(playerNum, mp.val, mp.type);
                            myEarnedPts += mp.val;
                        }
                        grantBonusTurn = true;
                        const lockInfo = colorLockedJustNow ? `LOCKED ${myColor.toUpperCase()} ` : '';
                        statusText = `${playerName} ${lockInfo}(+${myEarnedPts} PT)! QUEEN RETURNED (POCKET A PAWN FIRST) ↩️`;
                    } else {
                        grantBonusTurn = false;
                        const oppMsg = oppEarnedPts > 0 ? ` • ${oppName} GOT +${oppEarnedPts} PT` : '';
                        statusText = `QUEEN RETURNED TO CENTER! MUST POCKET A PAWN FIRST ↩️${oppMsg}`;
                    }
                } else if (myPawns.length > 0) {
                    this.queenPendingCoverBy = null;
                    this.queenCoveredThisRound = true;
                    this.awardPoints(playerNum, queenVal, 'queen');
                    for (const mp of myPawns) {
                        this.awardPoints(playerNum, mp.val, mp.type);
                    }
                    grantBonusTurn = true;
                    const oppMsg = oppEarnedPts > 0 ? ` (+${oppEarnedPts} PT TO ${oppName})` : '';
                    statusText = `${playerName} SUNK & COVERED QUEEN (+${queenVal} PTS)!${oppMsg} 👑`;
                } else {
                    // Player gets 1 immediate cover shot to pocket a valid pawn (bonus turn continues if covered)
                    this.queenPendingCoverBy = playerNum;
                    grantBonusTurn = true;
                    const oppMsg = oppEarnedPts > 0 ? ` (${oppName} EARNED +${oppEarnedPts} PT)` : '';
                    statusText = `${playerName} SUNK THE QUEEN! HIT ONE MORE PAWN NOW TO COVER! 👑${oppMsg}`;
                }
            } else if (myPawns.length > 0) {
                let myEarnedPts = 0;
                for (const mp of myPawns) {
                    this.awardPoints(playerNum, mp.val, mp.type);
                    myEarnedPts += mp.val;
                }
                grantBonusTurn = true;
                if (colorLockedJustNow) {
                    const myLabel = myColor.toUpperCase();
                    const oppLabel = oppColor.toUpperCase();
                    statusText = `${playerName} POCKETED FIRST PAWN! LOCKED TO ${myLabel} (${myEarnedPts} PT)! ${oppName} IS ${oppLabel}! ⚡`;
                } else {
                    const oppMsg = oppEarnedPts > 0 ? ` • ${oppName} GOT +${oppEarnedPts} PT` : '';
                    statusText = `${playerName} POCKETED ${myEarnedPts} PT${myEarnedPts > 1 ? 'S' : ''}! BONUS TURN! ⚡${oppMsg}`;
                }
            } else if (oppPawns.length > 0) {
                statusText = `${playerName} SUNK OPPONENT'S PAWN! ${oppName} EARNED +${oppEarnedPts} PT!`;
            }

            // 2. Foul Penalty: Sinking Striker (Rule 5)
            if (this.strikerPocketedThisTurn) {
                grantBonusTurn = false;
                statusText = queenReturnedOnFoul
                    ? `FOUL! STRIKER SUNK! QUEEN & PENALTY PAWN RETURNED ❌`
                    : `FOUL! STRIKER SUNK! PENALTY PAWN RETURNED ❌`;
                this.applyFoulPenalty(playerNum);
            }

            // 2b. Assigned Color Win Check: Red (Queen) must be pocketed before finishing all own-color pawns!
            if (this.ruleVariant === 'color_lock' && this.p1Color && this.p2Color) {
                const queenOnBoard = this.coins.some(c => !c.inPocket && c.type === 'queen');
                let remWhite = this.coins.filter(c => !c.inPocket && c.type === 'white').length;
                let remBlack = this.coins.filter(c => !c.inPocket && c.type === 'black').length;

                if (queenOnBoard) {
                    if (remWhite === 0) {
                        const lastW = regularPocketedNow.slice().reverse().find(c => c.type === 'white');
                        if (lastW) {
                            lastW.inPocket = false;
                            lastW.x = 300;
                            lastW.y = 300;
                            lastW.vx = 0;
                            lastW.vy = 0;
                            const ownerNum = this.p1Color === 'white' ? 1 : 2;
                            this.deductPoints(ownerNum, lastW.val, lastW.type);
                            remWhite = 1;
                            grantBonusTurn = false;
                            statusText = `QUEEN MUST BE POCKETED BEFORE FINISHING LAST WHITE PAWN! RETURNED ↩️`;
                        }
                    }
                    if (remBlack === 0) {
                        const lastB = regularPocketedNow.slice().reverse().find(c => c.type === 'black');
                        if (lastB) {
                            lastB.inPocket = false;
                            lastB.x = 300;
                            lastB.y = 300;
                            lastB.vx = 0;
                            lastB.vy = 0;
                            const ownerNum = this.p1Color === 'black' ? 1 : 2;
                            this.deductPoints(ownerNum, lastB.val, lastB.type);
                            remBlack = 1;
                            grantBonusTurn = false;
                            statusText = `QUEEN MUST BE POCKETED BEFORE FINISHING LAST BLACK PAWN! RETURNED ↩️`;
                        }
                    }
                }

                const p1Rem = this.p1Color === 'white' ? remWhite : remBlack;
                const p2Rem = this.p2Color === 'white' ? remWhite : remBlack;

                if (!queenOnBoard && (p1Rem === 0 || p2Rem === 0)) {
                    const colorWinner = p1Rem === 0 ? 1 : 2;
                    const winName = colorWinner === 1 ? 'PLAYER 1' : (this.mode === 'ai' ? 'COMPUTER' : 'PLAYER 2');
                    const winColor = (colorWinner === 1 ? this.p1Color : this.p2Color).toUpperCase();
                    this.winner = colorWinner;
                    this.statusMessage = `MATCH WON! ${winName} CLEARED ALL ${winColor} PAWNS! 🏆`;
                    if (this.audio && this.audio.playWinSound) this.audio.playWinSound();
                    if (!this.lastShotWasRemote && this.onShotSynced) {
                        this.onShotSynced(this.exportNetworkSnapshot());
                    }
                    if (this.onShotFinished) this.onShotFinished();
                    if (this.onStateChange) this.onStateChange(this.getState());
                    if (this.onGameOver) this.onGameOver(colorWinner, this.getState());
                    this.render();
                    return;
                }
            }

            // 2c. Freestyle Rule: Red (Queen) must be pocketed before finishing the final regular pawns
            if (this.ruleVariant !== 'color_lock') {
                const queenOnBoard = this.coins.some(c => !c.inPocket && c.type === 'queen');
                const regularRemaining = this.coins.filter(c => !c.inPocket && (c.type === 'white' || c.type === 'black')).length;
                if (queenOnBoard && regularRemaining === 0 && regularPocketedNow.length > 0) {
                    const lastReg = regularPocketedNow[regularPocketedNow.length - 1];
                    lastReg.inPocket = false;
                    lastReg.x = 300;
                    lastReg.y = 300;
                    lastReg.vx = 0;
                    lastReg.vy = 0;
                    this.deductPoints(playerNum, lastReg.val, lastReg.type);
                    grantBonusTurn = false;
                    statusText = `QUEEN MUST BE POCKETED BEFORE FINISHING LAST PAWN! PAWN RETURNED ↩️`;
                }
            }

            // 3. Check if all pawns on board have been pocketed (Round End)
            let remainingPawns = this.coins.filter(c => !c.inPocket).length;

            if (remainingPawns === 0) {
                if (this.queenPendingCoverBy) {
                    this.queenPendingCoverBy = null;
                    const queenCoin = this.coins.find(c => c.type === 'queen');
                    if (queenCoin) {
                        queenCoin.inPocket = false;
                        queenCoin.x = 300;
                        queenCoin.y = 300;
                        queenCoin.vx = 0;
                        queenCoin.vy = 0;
                        statusText = `${playerName} SUNK QUEEN BUT NO PAWNS LEFT TO COVER! RETURNED TO CENTER ↩️`;
                        remainingPawns = 1;
                    }
                }
            }

            if (remainingPawns === 0) {
                // Rule 8: Whoever finishes the board by pocketing the final pawn gets the striker next round!
                this.lastFinisher = playerNum;
                this.handleRoundComplete();
                return;
            }

            // 4. Switch Turns if no bonus
            if (!grantBonusTurn) {
                this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
                if (!statusText) {
                    const nextName = (this.mode === 'ai' && this.currentPlayer === 2) ? 'COMPUTER' : `PLAYER ${this.currentPlayer}`;
                    statusText = `${nextName}'S TURN • AIM & STRIKE`;
                }
            }

            this.statusMessage = statusText;
            this.resetStriker();

            if (!this.lastShotWasRemote && this.onShotSynced) {
                this.onShotSynced(this.exportNetworkSnapshot());
            }
            if (this.onShotFinished) {
                this.onShotFinished();
            }

            if (this.onStateChange) this.onStateChange(this.getState());
            this.render();

            if (this.mode === 'ai' && this.currentPlayer === 2 && !this.winner) {
                this.scheduleAIShot();
            }
        }

        exportNetworkSnapshot() {
            return {
                round: this.round,
                ruleVariant: this.ruleVariant,
                p1Color: this.p1Color,
                p2Color: this.p2Color,
                currentPlayer: this.currentPlayer,
                lastFinisher: this.lastFinisher || 1,
                p1RoundScore: this.p1RoundScore,
                p2RoundScore: this.p2RoundScore,
                p1Bank: this.p1Bank,
                p2Bank: this.p2Bank,
                p1PocketedCoins: this.p1PocketedCoins,
                p2PocketedCoins: this.p2PocketedCoins,
                currentBoardStake: this.currentBoardStake,
                queenPendingCoverBy: this.queenPendingCoverBy,
                queenCoveredThisRound: this.queenCoveredThisRound,
                winner: this.winner,
                statusMessage: this.statusMessage,
                strikerX: this.strikerX,
                coins: this.coins.map((c) => ({
                    id: c.id,
                    x: Math.round(c.x * 100) / 100,
                    y: Math.round(c.y * 100) / 100,
                    inPocket: !!c.inPocket
                }))
            };
        }

        applyNetworkSnapshot(snap) {
            if (!snap) return;
            if (this.animFrameId) {
                cancelAnimationFrame(this.animFrameId);
                this.animFrameId = null;
            }
            this.isMoving = false;
            this.round = snap.round;
            this.ruleVariant = snap.ruleVariant;
            this.p1Color = snap.p1Color;
            this.p2Color = snap.p2Color;
            this.currentPlayer = snap.currentPlayer;
            this.lastFinisher = snap.lastFinisher || 1;
            this.p1RoundScore = snap.p1RoundScore;
            this.p2RoundScore = snap.p2RoundScore;
            this.p1Bank = snap.p1Bank;
            this.p2Bank = snap.p2Bank;
            this.p1PocketedCoins = snap.p1PocketedCoins || [];
            this.p2PocketedCoins = snap.p2PocketedCoins || [];
            this.currentBoardStake = snap.currentBoardStake;
            this.queenPendingCoverBy = snap.queenPendingCoverBy;
            this.queenCoveredThisRound = snap.queenCoveredThisRound;
            this.winner = snap.winner;
            this.statusMessage = snap.statusMessage;
            this.strikerX = snap.strikerX || 300;

            if (Array.isArray(snap.coins)) {
                for (const sc of snap.coins) {
                    const localCoin = this.coins.find((c) => c.id === sc.id);
                    if (localCoin) {
                        localCoin.x = sc.x;
                        localCoin.y = sc.y;
                        localCoin.vx = 0;
                        localCoin.vy = 0;
                        localCoin.inPocket = !!sc.inPocket;
                    }
                }
            }

            this.resetStriker();
            if (this.onStateChange) this.onStateChange(this.getState());
            if (this.winner && this.onGameOver) {
                this.onGameOver(this.winner, this.getState());
            }
            this.render();
        }

        hasOwnPawnPocketed(playerNum) {
            const list = playerNum === 1 ? this.p1PocketedCoins : this.p2PocketedCoins;
            if (this.ruleVariant === 'color_lock') {
                const myColor = playerNum === 1 ? this.p1Color : this.p2Color;
                if (!myColor) return false;
                return list.some(c => c.type === myColor);
            }
            return list.some(c => c.type === 'white' || c.type === 'black');
        }

        deductPoints(playerNum, pts, type) {
            const list = playerNum === 1 ? this.p1PocketedCoins : this.p2PocketedCoins;
            const idx = list.findIndex(c => c.type === type && c.val === pts);
            if (idx !== -1) list.splice(idx, 1);
            if (playerNum === 1) {
                this.p1RoundScore = Math.max(0, this.p1RoundScore - pts);
            } else {
                this.p2RoundScore = Math.max(0, this.p2RoundScore - pts);
            }
        }

        returnQueenToCenter() {
            const queenCoin = this.coins.find(c => c.type === 'queen');
            if (queenCoin) {
                queenCoin.inPocket = false;
                queenCoin.x = 300;
                queenCoin.y = 300;
                queenCoin.vx = 0;
                queenCoin.vy = 0;
            }
        }

        awardPoints(playerNum, pts, type) {
            if (playerNum === 1) {
                this.p1RoundScore += pts;
                this.p1PocketedCoins.push({ type, val: pts });
            } else {
                this.p2RoundScore += pts;
                this.p2PocketedCoins.push({ type, val: pts });
            }
        }

        applyFoulPenalty(playerNum) {
            const list = playerNum === 1 ? this.p1PocketedCoins : this.p2PocketedCoins;
            if (list.length > 0) {
                list.sort((a, b) => a.val - b.val);
                const penaltyPawn = list.shift();

                if (playerNum === 1) {
                    this.p1RoundScore = Math.max(0, this.p1RoundScore - penaltyPawn.val);
                } else {
                    this.p2RoundScore = Math.max(0, this.p2RoundScore - penaltyPawn.val);
                }

                const coinToReturn = this.coins.find(c => c.inPocket && c.type === penaltyPawn.type);
                if (coinToReturn) {
                    coinToReturn.inPocket = false;
                    coinToReturn.x = 300 + (Math.random() - 0.5) * 20;
                    coinToReturn.y = 300 + (Math.random() - 0.5) * 20;
                    coinToReturn.vx = 0;
                    coinToReturn.vy = 0;
                }
            }
        }

        handleRoundComplete() {
            const p1Total = this.p1Bank + this.p1RoundScore;
            const p2Total = this.p2Bank + this.p2RoundScore;

            // Rule 7: Win check — continue until one player loses all 190 points
            if (p2Total <= 0 || p1Total >= 190) {
                this.winner = 1;
                this.statusMessage = "MATCH WON! PLAYER 1 WON ALL 190 POINTS! 🏆";
                if (this.audio && this.audio.playWinSound) this.audio.playWinSound();
                if (this.onGameOver) this.onGameOver(1, this.getState());
                this.render();
                return;
            } else if (p1Total <= 0 || p2Total >= 190) {
                this.winner = 2;
                const name = this.mode === 'ai' ? 'COMPUTER' : 'PLAYER 2';
                this.statusMessage = `MATCH WON! ${name} WON ALL 190 POINTS! 🏆`;
                if (this.audio && this.audio.playWinSound) this.audio.playWinSound();
                if (this.onGameOver) this.onGameOver(2, this.getState());
                this.render();
                return;
            }

            // Rule 6: Match-the-Stack Continuation
            const minTotal = Math.min(p1Total, p2Total);
            const nextStake = minTotal * 2;

            if (p1Total > p2Total) {
                this.p1Bank = p1Total - minTotal;
                this.p2Bank = 0;
            } else if (p2Total > p1Total) {
                this.p2Bank = p2Total - minTotal;
                this.p1Bank = 0;
            } else {
                this.p1Bank = 0;
                this.p2Bank = 0;
            }

            this.currentBoardStake = nextStake;

            const roundSummary = {
                completedRound: this.round,
                ruleVariant: this.ruleVariant,
                p1Color: this.p1Color,
                p2Color: this.p2Color,
                p1RoundScore: this.p1RoundScore,
                p2RoundScore: this.p2RoundScore,
                p1Total,
                p2Total,
                matchedStakePerPlayer: minTotal,
                nextBoardStake: nextStake,
                p1Bank: this.p1Bank,
                p2Bank: this.p2Bank,
                lastFinisher: this.lastFinisher || 1
            };

            this.statusMessage = `ROUND ${this.round} COMPLETE! Matched ${minTotal} pts each (${nextStake} total)`;

            if (this.onRoundComplete) {
                this.onRoundComplete(roundSummary);
            }
            if (this.onStateChange) {
                this.onStateChange(this.getState());
            }
            this.render();
        }

        scheduleAIShot() {
            setTimeout(() => {
                if (this.isMoving || this.winner || this.currentPlayer !== 2) return;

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
            let targetCoins = this.coins.filter(c => !c.inPocket);
            const strikerY = this.BASELINE_P2_Y;
            const fallbackX = this.getNearestValidStrikerX(300, strikerY);
            let bestShot = {
                x: fallbackX,
                angle: Math.PI / 2,
                power: 0.65,
                score: -Infinity
            };

            if (targetCoins.length === 0) return bestShot;

            if (this.ruleVariant === 'color_lock' && this.p2Color) {
                const queenStillOnBoard = targetCoins.some(c => c.type === 'queen');
                const myRegularTargets = targetCoins.filter(c => c.type === this.p2Color);
                if (this.queenPendingCoverBy === 2) {
                    if (myRegularTargets.length > 0) targetCoins = myRegularTargets;
                } else if (!this.hasOwnPawnPocketed(2)) {
                    if (myRegularTargets.length > 0) targetCoins = myRegularTargets;
                } else if (queenStillOnBoard && myRegularTargets.length <= 2) {
                    targetCoins = targetCoins.filter(c => c.type === 'queen');
                } else {
                    const myTargets = targetCoins.filter(c => c.type === this.p2Color || c.type === 'queen');
                    if (myTargets.length > 0) targetCoins = myTargets;
                }
            } else if (this.ruleVariant !== 'color_lock') {
                const queenStillOnBoard = targetCoins.some(c => c.type === 'queen');
                const regularTargets = targetCoins.filter(c => c.type === 'white' || c.type === 'black');
                if (!this.hasOwnPawnPocketed(2) && regularTargets.length > 0) {
                    targetCoins = regularTargets;
                } else if (queenStillOnBoard && regularTargets.length <= 2) {
                    targetCoins = targetCoins.filter(c => c.type === 'queen');
                }
            }

            const sampleXPositions = [160, 195, 230, 265, 300, 335, 370, 405, 440];

            for (const rawX of sampleXPositions) {
                const testX = this.getNearestValidStrikerX(rawX, strikerY);
                if (this.checkCoinOverlap(testX, strikerY, this.STRIKER_RADIUS)) continue;
                for (const coin of targetCoins) {
                    for (const pocket of this.pockets) {
                        const c2pX = pocket.x - coin.x;
                        const c2pY = pocket.y - coin.y;
                        const distToPocket = Math.hypot(c2pX, c2pY);
                        if (distToPocket < 10) continue;

                        const pocketDirX = c2pX / distToPocket;
                        const pocketDirY = c2pY / distToPocket;

                        const impactX = coin.x - pocketDirX * (this.COIN_RADIUS + this.STRIKER_RADIUS);
                        const impactY = coin.y - pocketDirY * (this.COIN_RADIUS + this.STRIKER_RADIUS);

                        const s2iX = impactX - testX;
                        const s2iY = impactY - strikerY;
                        const distStrikerToImpact = Math.hypot(s2iX, s2iY);
                        if (distStrikerToImpact < 10) continue;

                        const strikerDirX = s2iX / distStrikerToImpact;
                        const strikerDirY = s2iY / distStrikerToImpact;

                        const alignment = strikerDirX * pocketDirX + strikerDirY * pocketDirY;
                        if (alignment < 0.2) continue;

                        const valWeight = coin.type === 'queen' ? 3.5 : (coin.val >= 10 ? 2.0 : 1.0);
                        const shotScore = alignment * 120.0 * valWeight - (distToPocket * 0.12) - (distStrikerToImpact * 0.08);

                        if (shotScore > bestShot.score) {
                            const rawAngle = Math.atan2(s2iY, s2iX);
                            const clampedAngle = this.clampAimAngle(rawAngle, 2);
                            if (Math.abs(rawAngle - clampedAngle) < 0.25) {
                                const power = Math.min(1.0, Math.max(0.35, (distStrikerToImpact + distToPocket) / 520.0));
                                bestShot = { x: testX, angle: clampedAngle, power, score: shotScore };
                            }
                        }
                    }
                }
            }

            return bestShot;
        }

        setupInputListeners() {
            if (!this.canvas) return;

            const getCanvasPos = (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const scaleX = this.BOARD_SIZE / rect.width;
                const scaleY = this.BOARD_SIZE / rect.height;
                const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                let x = (clientX - rect.left) * scaleX;
                let y = (clientY - rect.top) * scaleY;
                if (this.isFlippedView) {
                    x = this.BOARD_SIZE - x;
                    y = this.BOARD_SIZE - y;
                }
                return { x, y };
            };

            const onPointerDown = (e) => {
                if (this.isMoving || this.winner || !this.striker) return;
                if (this.mode === 'ai' && this.currentPlayer === 2) return;
                if (this.isTurnLocked && this.isTurnLocked()) return;

                const pos = getCanvasPos(e);
                const distToStriker = Math.hypot(pos.x - this.striker.x, pos.y - this.striker.y);

                if (distToStriker < this.STRIKER_RADIUS + 38) {
                    if (this.isStrikerBlocked()) {
                        this.statusMessage = "⚠️ CANNOT PLACE STRIKER ON PAWNS! MOVE SLIDER TO A CLEAR SPOT.";
                        if (this.onStateChange) this.onStateChange(this.getState());
                        this.render();
                        return;
                    }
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

                const pullDx = this.slingshotStartX - pos.x;
                const pullDy = this.slingshotStartY - pos.y;
                const dist = Math.hypot(pullDx, pullDy);
                this.dragDist = dist;

                if (dist > 8) {
                    const rawAngle = Math.atan2(pullDy, pullDx);
                    this.aimAngle = this.clampAimAngle(rawAngle, this.currentPlayer);
                    this.aimPower = Math.min(1.0, Math.max(0.15, (dist - 8) / 120.0));
                }

                if (this.onStateChange) this.onStateChange(this.getState());
                this.render();
            };

            const onPointerUp = () => {
                if (!this.isSlingshotActive) return;
                this.isSlingshotActive = false;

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

        getState() {
            return {
                round: this.round,
                ruleVariant: this.ruleVariant,
                p1Color: this.p1Color,
                p2Color: this.p2Color,
                currentPlayer: this.currentPlayer,
                mode: this.mode,
                p1RoundScore: this.p1RoundScore,
                p2RoundScore: this.p2RoundScore,
                p1Bank: this.p1Bank,
                p2Bank: this.p2Bank,
                p1TotalWealth: this.p1Bank + this.p1RoundScore,
                p2TotalWealth: this.p2Bank + this.p2RoundScore,
                currentBoardStake: this.currentBoardStake,
                lastFinisher: this.lastFinisher || 1,
                queenPendingCoverBy: this.queenPendingCoverBy,
                queenCoveredThisRound: this.queenCoveredThisRound,
                remainingPawnsCount: this.coins.filter(c => !c.inPocket).length,
                remainingWhiteCount: this.coins.filter(c => !c.inPocket && c.type === 'white').length,
                remainingBlackCount: this.coins.filter(c => !c.inPocket && c.type === 'black').length,
                winner: this.winner,
                isMoving: this.isMoving,
                turnPhase: this.turnPhase,
                statusMessage: this.statusMessage,
                aimPower: this.aimPower,
                aimAngle: this.aimAngle
            };
        }

        // ======================================================================
        // Canvas Rendering (Drawn on Square Paper Board with Authentic Inked Markings)
        // ======================================================================
        render() {
            if (!this.ctx) return;
            const ctx = this.ctx;
            const S = this.BOARD_SIZE;

            ctx.clearRect(0, 0, S, S);

            ctx.save();
            if (this.isFlippedView) {
                ctx.translate(S / 2, S / 2);
                ctx.rotate(Math.PI);
                ctx.translate(-S / 2, -S / 2);
            }

            // 1. Outer Frame
            ctx.fillStyle = '#220b12';
            ctx.fillRect(0, 0, S, S);

            ctx.strokeStyle = '#cda243';
            ctx.lineWidth = 3;
            ctx.strokeRect(10, 10, S - 20, S - 20);

            // 2. Playing Surface: Soft Natural Parchment Paper
            const playMin = this.PLAY_MIN;
            const playSize = this.PLAY_MAX - this.PLAY_MIN;

            const paperGrad = ctx.createLinearGradient(playMin, playMin, playMin + playSize, playMin + playSize);
            paperGrad.addColorStop(0, '#fbf6ea');
            paperGrad.addColorStop(0.5, '#f6eedc');
            paperGrad.addColorStop(1, '#eee2c8');
            ctx.fillStyle = paperGrad;
            ctx.fillRect(playMin, playMin, playSize, playSize);

            // Subtle paper grid watermark
            ctx.save();
            ctx.strokeStyle = 'rgba(165, 125, 80, 0.08)';
            ctx.lineWidth = 1;
            for (let g = playMin + 20; g < playMin + playSize; g += 20) {
                ctx.beginPath();
                ctx.moveTo(g, playMin);
                ctx.lineTo(g, playMin + playSize);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(playMin, g);
                ctx.lineTo(playMin + playSize, g);
                ctx.stroke();
            }
            ctx.restore();

            // Inner Edge Shadow
            ctx.strokeStyle = 'rgba(40, 12, 5, 0.4)';
            ctx.lineWidth = 4;
            ctx.strokeRect(playMin, playMin, playSize, playSize);

            // 3. Baselines & End Circles
            this.drawBaselines(ctx);

            // 4. Center Circle Mandala & Outer Arrows
            this.drawCenterCircle(ctx);

            // 5. Corner Pockets (Hatched Pocket Net Holes)
            for (const p of this.pockets) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2);
                ctx.fillStyle = '#caa035';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = '#110507';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
                ctx.fillStyle = '#060102';
                ctx.fill();
            }

            // 6. Draw Pawns (with clearly stamped 25, 10, 5 point values)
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

            ctx.restore();
        }

        drawBaselines(ctx) {
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.75)'; // Warm chestnut/amber line

            const bMin = this.BOARD_BASELINE_MIN; // 160
            const bMax = this.BOARD_BASELINE_MAX; // 440

            // Horizontal baselines (Bottom center: 482, Top center: 118)
            [470, 494].forEach(y => {
                ctx.beginPath();
                ctx.moveTo(bMin, y);
                ctx.lineTo(bMax, y);
                ctx.stroke();
            });
            [106, 130].forEach(y => {
                ctx.beginPath();
                ctx.moveTo(bMin, y);
                ctx.lineTo(bMax, y);
                ctx.stroke();
            });

            // Vertical baselines (Left center: 118, Right center: 482)
            [106, 130].forEach(x => {
                ctx.beginPath();
                ctx.moveTo(x, bMin);
                ctx.lineTo(x, bMax);
                ctx.stroke();
            });
            [470, 494].forEach(x => {
                ctx.beginPath();
                ctx.moveTo(x, bMin);
                ctx.lineTo(x, bMax);
                ctx.stroke();
            });

            // 8 Amber/Orange End Circles with distinct gaps at all 4 corners (As in screenshot)
            const endPoints = [
                { x: bMin, y: 482 },
                { x: bMax, y: 482 },
                { x: bMin, y: 118 },
                { x: bMax, y: 118 },
                { x: 118, y: bMin },
                { x: 118, y: bMax },
                { x: 482, y: bMin },
                { x: 482, y: bMax }
            ];

            for (const ep of endPoints) {
                ctx.save();
                // Outer circle border matching corridor width
                ctx.beginPath();
                ctx.arc(ep.x, ep.y, 12, 0, Math.PI * 2);
                ctx.fillStyle = '#d97706'; // Vibrant amber/orange fill
                ctx.fill();
                ctx.strokeStyle = '#78350f'; // Dark amber border
                ctx.lineWidth = 1.8;
                ctx.stroke();

                // Inner embossed circle
                ctx.beginPath();
                ctx.arc(ep.x, ep.y, 7.5, 0, Math.PI * 2);
                ctx.fillStyle = '#b45309';
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                ctx.lineWidth = 1.0;
                ctx.stroke();
                ctx.restore();
            }
        }

        drawCenterCircle(ctx) {
            const cx = 300;
            const cy = 300;

            ctx.beginPath();
            ctx.arc(cx, cy, 46, 0, Math.PI * 2);
            ctx.strokeStyle = '#932020';
            ctx.lineWidth = 2.2;
            ctx.stroke();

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

            ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetX = 1.5;
            ctx.shadowOffsetY = 2.5;

            const r = coin.r;

            if (coin.type === 'queen') {
                // Red Queen (25 pts): Royal ruby gradient with gold mandala rim + stamped "25"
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
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#ffd700';
                ctx.font = '900 11px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('25', 0, 0.5);

            } else if (coin.type === 'white') {
                // White Pawn (10 pts): Ivory pearl disc with gold trim + stamped "10"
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
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#1e293b';
                ctx.font = '900 10.5px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('10', 0, 0.5);

            } else if (coin.type === 'black') {
                // Black Pawn (5 pts): Obsidian disc with silver trim + stamped "5"
                const grad = ctx.createRadialGradient(-2, -3, 2, 0, 0, r);
                grad.addColorStop(0, '#475569');
                grad.addColorStop(0.6, '#1e293b');
                grad.addColorStop(1, '#090d16');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#f8fafc';
                ctx.font = '900 11px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('5', 0, 0.5);
            }

            ctx.restore();
        }

        drawStriker(ctx, striker) {
            ctx.save();
            ctx.translate(striker.x, striker.y);

            const isBlocked = this.isStrikerBlocked();
            const r = striker.r;
            const isP1 = this.currentPlayer === 1;

            if (isBlocked) {
                // Pulsing red glow when striker is touching a pawn on baseline
                ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
                ctx.shadowBlur = 14;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;

                const grad = ctx.createRadialGradient(-3, -4, 3, 0, 0, r);
                grad.addColorStop(0, '#f87171');
                grad.addColorStop(0.6, '#dc2626');
                grad.addColorStop(1, '#7f1d1d');

                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();

                // Warning symbol
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 15px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⛔', 0, 0.5);

                ctx.restore();
                return;
            }

            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 4;

            const grad = ctx.createRadialGradient(-3, -4, 3, 0, 0, r);
            if (isP1) {
                grad.addColorStop(0, '#38bdf8');
                grad.addColorStop(0.6, '#0284c7');
                grad.addColorStop(1, '#082f49');
            } else {
                grad.addColorStop(0, '#fbbf24');
                grad.addColorStop(0.6, '#d97706');
                grad.addColorStop(1, '#451a03');
            }

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
            ctx.stroke();

            // Inner lightning insignia (⚡)
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 15px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', 0, 0.5);

            ctx.restore();
        }

        drawAimGuide(ctx) {
            if (!this.striker || this.isMoving || this.winner || this.isStrikerBlocked()) return;
            const sx = this.striker.x;
            const sy = this.striker.y;
            const angle = this.aimAngle;
            const dirX = Math.cos(angle);
            const dirY = Math.sin(angle);
            const isP1 = this.currentPlayer === 1;

            // 1. Forward 170° Legal Shooting Arc Guide
            const margin = this.ANGLE_MARGIN_RAD;
            const arcRadius = this.STRIKER_RADIUS + 10;
            const startArc = isP1 ? (-Math.PI + margin) : margin;
            const endArc = isP1 ? (-margin) : (Math.PI - margin);

            ctx.save();
            ctx.strokeStyle = this.isSlingshotActive ? 'rgba(255, 215, 0, 0.75)' : 'rgba(255, 215, 0, 0.4)';
            ctx.lineWidth = this.isSlingshotActive ? 2.0 : 1.4;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.arc(sx, sy, arcRadius, startArc, endArc, false);
            ctx.stroke();
            ctx.setLineDash([]);

            // 5° Red boundary limit ticks
            const tickLen = 7;
            [startArc, endArc].forEach(boundAng => {
                const bx1 = sx + Math.cos(boundAng) * (arcRadius - 3);
                const by1 = sy + Math.sin(boundAng) * (arcRadius - 3);
                const bx2 = sx + Math.cos(boundAng) * (arcRadius + tickLen);
                const by2 = sy + Math.sin(boundAng) * (arcRadius + tickLen);
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 2.0;
                ctx.beginPath();
                ctx.moveTo(bx1, by1);
                ctx.lineTo(bx2, by2);
                ctx.stroke();
            });
            ctx.restore();

            // 2. Translucent Radial Touch Disc around striker (As in screenshot)
            if (this.isSlingshotActive) {
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
                ctx.beginPath();
                ctx.arc(sx, sy, 78, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // 3. Yellow Dotted Pullback Trail behind striker (As in screenshot)
            if (this.isSlingshotActive && this.dragDist > 8) {
                const pullDx = this.currentDragX - sx;
                const pullDy = this.currentDragY - sy;
                const pullDist = Math.hypot(pullDx, pullDy);
                if (pullDist > 10) {
                    const dotSpacing = 11;
                    const dotCount = Math.floor(pullDist / dotSpacing);
                    const uX = pullDx / pullDist;
                    const uY = pullDy / pullDist;
                    ctx.save();
                    ctx.fillStyle = '#facc15';
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
                    ctx.shadowBlur = 3;
                    for (let i = 1; i <= dotCount; i++) {
                        const dotX = sx + uX * (i * dotSpacing);
                        const dotY = sy + uY * (i * dotSpacing);
                        ctx.beginPath();
                        ctx.arc(dotX, dotY, 2.3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                }
            }

            // Arrow starting point at edge of striker
            const arrowBaseX = sx + dirX * (this.STRIKER_RADIUS + 2);
            const arrowBaseY = sy + dirY * (this.STRIKER_RADIUS + 2);

            // Arrow length scales with pull power (longer on stronger pull!)
            const arrowLen = this.isSlingshotActive 
                ? (32 + this.aimPower * 68) 
                : 34;

            // 4. Draw Bold Gradient Red-to-Orange Arrow Mark (As in screenshot)
            this.drawGradientArrow(ctx, arrowBaseX, arrowBaseY, dirX, dirY, arrowLen);

            // If not dragging, just showing the clean forward arrow is enough
            if (!this.isSlingshotActive || this.dragDist <= 8) {
                return;
            }

            // 5. Trajectory Raycast to Coin / Cushion Wall
            const maxRayDist = 480;
            let closestCoin = null;
            let minT = Infinity;
            const totalR = this.STRIKER_RADIUS + this.COIN_RADIUS;

            for (const c of this.coins) {
                if (c.inPocket) continue;
                const vx = c.x - sx;
                const vy = c.y - sy;
                const proj = vx * dirX + vy * dirY;
                if (proj <= 0) continue;

                const perpSq = (vx * vx + vy * vy) - (proj * proj);
                if (perpSq < totalR * totalR && perpSq >= 0) {
                    const d = Math.sqrt(totalR * totalR - perpSq);
                    const t = proj - d;
                    if (t > 0 && t < minT) {
                        minT = t;
                        closestCoin = c;
                    }
                }
            }

            let wallT = Infinity;
            const minBound = this.PLAY_MIN + this.STRIKER_RADIUS;
            const maxBound = this.PLAY_MAX - this.STRIKER_RADIUS;

            if (dirX < -0.001) {
                const t = (minBound - sx) / dirX;
                if (t > 0 && t < wallT) wallT = t;
            } else if (dirX > 0.001) {
                const t = (maxBound - sx) / dirX;
                if (t > 0 && t < wallT) wallT = t;
            }
            if (dirY < -0.001) {
                const t = (minBound - sy) / dirY;
                if (t > 0 && t < wallT) wallT = t;
            } else if (dirY > 0.001) {
                const t = (maxBound - sy) / dirY;
                if (t > 0 && t < wallT) wallT = t;
            }

            const hitDist = Math.min(maxRayDist, minT, wallT);
            const impactX = sx + dirX * hitDist;
            const impactY = sy + dirY * hitDist;

            // 6. White Dotted Forward Trajectory Line (Starting from tip of arrow, as in screenshot)
            const arrowEndDist = (this.STRIKER_RADIUS + 2) + arrowLen;
            const totalDotDist = hitDist - arrowEndDist;
            if (totalDotDist > 6) {
                const dotSpacing = 11;
                const dotCount = Math.floor(totalDotDist / dotSpacing);
                ctx.save();
                ctx.fillStyle = '#ffffff';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
                ctx.shadowBlur = 3;
                for (let i = 1; i <= dotCount; i++) {
                    const d = arrowEndDist + i * dotSpacing;
                    const dotX = sx + dirX * d;
                    const dotY = sy + dirY * d;
                    ctx.beginPath();
                    ctx.arc(dotX, dotY, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            // 7. Ghost Striker Ring at Impact Position
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(impactX, impactY, this.STRIKER_RADIUS, 0, Math.PI * 2);
            ctx.stroke();

            // 8. Coin Deflection Line if hitting a pawn
            if (closestCoin && minT < wallT) {
                const normDist = Math.hypot(closestCoin.x - impactX, closestCoin.y - impactY) || totalR;
                const normX = (closestCoin.x - impactX) / normDist;
                const normY = (closestCoin.y - impactY) / normDist;

                const coinTargetX = closestCoin.x + normX * 75;
                const coinTargetY = closestCoin.y + normY * 75;

                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2.2;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(closestCoin.x, closestCoin.y);
                ctx.lineTo(coinTargetX, coinTargetY);
                ctx.stroke();
                ctx.setLineDash([]);
                this.drawArrowhead(ctx, coinTargetX, coinTargetY, Math.atan2(normY, normX), 11, '#ffd700');
            }
            ctx.restore();
        }

        drawGradientArrow(ctx, startX, startY, dirX, dirY, totalLen) {
            const perpX = -dirY;
            const perpY = dirX;

            const headLen = Math.min(18, Math.max(12, totalLen * 0.3));
            const shaftLen = Math.max(8, totalLen - headLen);
            const shaftW = 6.5;
            const headW = 14.5;

            const tipX = startX + dirX * totalLen;
            const tipY = startY + dirY * totalLen;

            // Vibrant Linear Gradient: Golden Yellow -> Fiery Orange -> Crimson Red
            const grad = ctx.createLinearGradient(startX, startY, tipX, tipY);
            grad.addColorStop(0.0, '#facc15');
            grad.addColorStop(0.35, '#fb923c');
            grad.addColorStop(0.7, '#ea580c');
            grad.addColorStop(1.0, '#dc2626');

            ctx.save();
            ctx.beginPath();
            // Base left
            ctx.moveTo(startX + perpX * (shaftW / 2), startY + perpY * (shaftW / 2));
            // Neck left
            ctx.lineTo(startX + dirX * shaftLen + perpX * (shaftW / 2), startY + dirY * shaftLen + perpY * (shaftW / 2));
            // Barb left
            ctx.lineTo(startX + dirX * shaftLen + perpX * (headW / 2), startY + dirY * shaftLen + perpY * (headW / 2));
            // Tip
            ctx.lineTo(tipX, tipY);
            // Barb right
            ctx.lineTo(startX + dirX * shaftLen - perpX * (headW / 2), startY + dirY * shaftLen - perpY * (headW / 2));
            // Neck right
            ctx.lineTo(startX + dirX * shaftLen - perpX * (shaftW / 2), startY + dirY * shaftLen - perpY * (shaftW / 2));
            // Base right
            ctx.lineTo(startX - perpX * (shaftW / 2), startY - perpY * (shaftW / 2));
            ctx.closePath();

            ctx.fillStyle = grad;
            ctx.shadowColor = 'rgba(220, 38, 38, 0.45)';
            ctx.shadowBlur = 8;
            ctx.fill();

            // Crisp dark outline
            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = '#450a0a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();

            return { tipX, tipY };
        }

        drawArrowhead(ctx, x, y, angle, size, color) {
            ctx.save();
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - size * Math.cos(angle - Math.PI / 6), y - size * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(x - size * Math.cos(angle + Math.PI / 6), y - size * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    return CarromEngine;
}));
