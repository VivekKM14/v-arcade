/**
 * Ashta Chamma (Chowka Bara / Indian Ludo) - 5x5 Grid Board Engine
 * 4-Player Strategy Board Game with 4 pawns per player.
 *
 * Rules:
 * 1. Objective & Turn Mechanics:
 *    - 4 pawns per player start on outer "X" home square and race to central "WIN X" goal square.
 *    - 4 cowrie shells simulate move values of 1, 2, 3, 4, or 8.
 *    - Rolling a 4, rolling an 8, or capturing an opponent's pawn grants an immediate bonus roll.
 * 2. Movement Path & Inner Ring Unlock:
 *    - Outer Ring (Anti-Clockwise): Pawns exit home "X" and travel anti-clockwise around 16-square outer ring.
 *    - Unlock Condition ("WAIT" Gate): Player cannot enter inner 3x3 ring until they have captured at least one opponent pawn on the outer ring.
 *      Until a capture is made, pawns completing the outer loop must continue circling the outer ring.
 *    - Inner Ring (Clockwise): Once unlocked, pawns completing the outer loop turn inward at their home entry gate and travel clockwise through the 8-square inner ring toward central "WIN X".
 * 3. Outer Ring Safety & Stacking Restrictions:
 *    - Safe Zones: ONLY the 4 starting "X" home squares (and center "WIN X") are safe zones. Multiple pawns from any player coexist safely.
 *    - Vulnerable Outer Squares: The 12 remaining outer squares offer zero protection. Any single pawn is captured if landed on.
 *    - No Outer Pairs: Two pawns belonging to the same player CANNOT occupy the same regular outer square.
 * 4. Inner Ring Jodi (Pair) Activation & Movement:
 *    - Step 1 (Stacking on Same Inner Square): Inside 3x3 inner ring, a player may land a second pawn onto a square already occupied by one of their own pawns.
 *    - Step 2 (Jodi Activation on Rolling "2"): While two pawns share the same inner square, they form an active "Jodi" on a subsequent turn when the player rolls a "2" (moving both pawns 1 step forward together).
 *    - Step 3 (Moving an Active Jodi): Once formed, pair can move together on even rolls (2, 4, 8), advancing half the rolled value (2 moves 1 step; 4 moves 2 steps; 8 moves 4 steps).
 *    - Splitting a Jodi: Rolling an odd number (1 or 3), or choosing to move only one pawn instead of the pair, breaks the Jodi and pawns move individually.
 *    - Jodi Combat: Active Jodi CANNOT be captured by a single opponent pawn. Moving Jodi can capture single opponent pawns and opposing Jodis (sending both back to home base).
 * 5. Winning Condition (Exact Count):
 *    - Single Pawns: Must roll exact number of steps remaining to land inside central "WIN X" (overshooting cannot move).
 *    - Active Jodi: Must roll exact even number equal to double the remaining steps to land inside central "WIN X" together (1 step away requires 2; 2 steps away requires 4; 4 steps away requires 8. 3 steps away cannot enter together).
 */

class BottleneckRaceEngine {
    constructor(numPlayers = 4) {
        this.numPlayers = numPlayers; // 2, 3, or 4
        // 16-outcome cowrie shell distribution:
        // - 1 (Chamma): 3/16 (18.75%)
        // - 2 (Duggi):  5/16 (31.25% - frequent for Jodi activation & steady movement)
        // - 3 (Tiggi):  4/16 (25.00% - common multi-step movement)
        // - 4 (Chauka): 2/16 (12.50% - balanced bonus roll)
        // - 8 (Ashta):  2/16 (12.50% - balanced bonus roll)
        this.COWRIE_OUTCOMES = [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 8, 8];
        this.DICE_FACES = [1, 2, 3, 4, 8];
        this.FULL_PATHS = BottleneckRaceEngine.FULL_PATHS;

        // Safe Boxes (x, y) where tokens CANNOT be captured
        this.SAFE_BOXES = [
            { x: 2, y: 0 }, // Top X (P3 Base)
            { x: 4, y: 2 }, // Right X (P2 Base)
            { x: 2, y: 4 }, // Bottom X (P1 Base)
            { x: 0, y: 2 }, // Left X (P4 Base)
            { x: 2, y: 2 }  // Center X (Win Goal)
        ];

        this.MAX_STEP = 24;  // Step 24 = Center WIN X Goal
        this.WAIT_STEP = 15; // Step 15 = Outer Entry Gate (Wait Box)

        this.reset(numPlayers);
    }

    reset(numPlayers = this.numPlayers) {
        this.numPlayers = Math.max(2, Math.min(4, numPlayers));
        this.activePlayers = this.numPlayers === 2 ? [1, 3] : (this.numPlayers === 3 ? [1, 2, 3] : [1, 2, 3, 4]);
        this.currentPlayerIndex = 0;
        this.currentPlayer = this.activePlayers[this.currentPlayerIndex];
        this.currentRoll = null;
        this.winner = null;
        this.winners = []; // Finished player IDs in order [1st place, 2nd place, 3rd place]
        this.isLocked = false;
        this.diceRolledThisTurn = false;
        this.consecutiveBonusRolls = 0;

        // Tracks whether each player has captured at least one opponent token on outer ring
        this.playerHasCaptured = { 1: false, 2: false, 3: false, 4: false };

        // Fair Entropy Cowrie Bags (shuffled 16-outcome deck per player)
        this.diceBags = {};
        for (const p of this.activePlayers) {
            this.diceBags[p] = this.generateFreshCowrieBag();
        }

        this.tokens = {};
        for (let p = 1; p <= 4; p++) {
            this.tokens[p] = [
                { id: 0, player: p, step: 0, hasStarted: false, isJodi: false, jodiPartnerId: null },
                { id: 1, player: p, step: 0, hasStarted: false, isJodi: false, jodiPartnerId: null },
                { id: 2, player: p, step: 0, hasStarted: false, isJodi: false, jodiPartnerId: null },
                { id: 3, player: p, step: 0, hasStarted: false, isJodi: false, jodiPartnerId: null }
            ];
        }

        this.moveHistory = [];
    }

    generateFreshCowrieBag() {
        // Balanced 16-outcome Ashta Chamma cowrie shell distribution:
        // - 1 (Chamma): 3/16 (18.75%)
        // - 2 (Duggi):  5/16 (31.25%)
        // - 3 (Tiggi):  4/16 (25.00%)
        // - 4 (Chauka): 2/16 (12.50% - balanced bonus roll)
        // - 8 (Ashta):  2/16 (12.50% - balanced bonus roll)
        const bag = [...this.COWRIE_OUTCOMES];
        for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        return bag;
    }

    isSafeBox(coord) {
        return this.SAFE_BOXES.some(b => b.x === coord.x && b.y === coord.y);
    }

    getGridCoord(player, step) {
        const path = this.FULL_PATHS[player];
        if (!path) return { x: 2, y: 2 };
        if (step < 0) return path[0];
        if (step >= path.length) return path[path.length - 1];
        return path[step];
    }

    rollDice(forcedRoll = null) {
        if (this.winner || this.isLocked || this.diceRolledThisTurn) return null;

        let roll;
        if (forcedRoll !== null) {
            roll = forcedRoll;
        } else {
            if (!this.diceBags[this.currentPlayer] || this.diceBags[this.currentPlayer].length === 0) {
                this.diceBags[this.currentPlayer] = this.generateFreshCowrieBag();
            }
            roll = this.diceBags[this.currentPlayer].pop();
        }
        this.currentRoll = roll;
        this.diceRolledThisTurn = true;

        if (roll === 4 || roll === 8) {
            this.consecutiveBonusRolls = (this.consecutiveBonusRolls || 0) + 1;
        }

        const validMoves = this.getValidMovesForPlayer(this.currentPlayer, this.currentRoll);

        if (validMoves.length === 0) {
            // If pawns are not movable, forfeit any bonus roll streak; turn goes to opposite player
            this.consecutiveBonusRolls = 0;
        }

        return {
            roll: this.currentRoll,
            player: this.currentPlayer,
            validMoves: validMoves,
            hasValidMoves: validMoves.length > 0
        };
    }

    /**
     * Returns all active opponent tokens at given grid coordinate (excluding goal)
     */
    getOpponentTokensAtCoord(player, coord) {
        if (this.isSafeBox(coord)) return []; // Safe Boxes cannot be hit!

        const opponents = [];
        for (const p of this.activePlayers) {
            if (p === player) continue;
            const matching = this.tokens[p].filter(t => {
                if (!t.hasStarted || t.step === this.MAX_STEP) return false;
                const c = this.getGridCoord(p, t.step);
                return c.x === coord.x && c.y === coord.y;
            });
            if (matching.length > 0) {
                opponents.push(...matching);
            }
        }
        return opponents;
    }

    /**
     * Checks if there is an active opponent Jodi at given grid coordinate
     */
    getOpponentActiveJodiAtCoord(player, coord) {
        if (this.isSafeBox(coord)) return null;

        for (const p of this.activePlayers) {
            if (p === player) continue;
            const jodiTokens = this.tokens[p].filter(t => {
                if (!t.hasStarted || t.step === this.MAX_STEP || !t.isJodi) return false;
                const c = this.getGridCoord(p, t.step);
                return c.x === coord.x && c.y === coord.y;
            });
            if (jodiTokens.length >= 2) {
                return jodiTokens;
            }
        }
        return null;
    }

    getValidMovesForPlayer(player, roll) {
        if (!roll || this.winner) return [];

        const valid = [];
        const playerTokens = this.tokens[player];
        const hasQualified = !!this.playerHasCaptured[player];
        const playerPath = this.FULL_PATHS[player];

        // -------------------------------------------------------------
        // 1. ACTIVE JODI MOVES (Pair moves together on even rolls 2, 4, 8)
        // -------------------------------------------------------------
        const processedJodis = new Set();
        if (roll % 2 === 0) {
            const jodiAdvancement = roll / 2; // 2 -> 1 step, 4 -> 2 steps, 8 -> 4 steps

            for (let i = 0; i < playerTokens.length; i++) {
                const t1 = playerTokens[i];
                if (!t1.isJodi || t1.step < 16 || t1.step === this.MAX_STEP) continue;

                for (let j = i + 1; j < playerTokens.length; j++) {
                    const t2 = playerTokens[j];
                    if (!t2.isJodi || t2.step !== t1.step || t1.jodiPartnerId !== t2.id) continue;

                    const jodiKey = `${Math.min(t1.id, t2.id)}-${Math.max(t1.id, t2.id)}`;
                    if (processedJodis.has(jodiKey)) continue;
                    processedJodis.add(jodiKey);

                    const targetStep = t1.step + jodiAdvancement;
                    // Exact count rule into Goal (Step 24): must not overshoot!
                    if (targetStep > this.MAX_STEP) continue;

                    const targetCoord = playerPath[targetStep];

                    // Stacking check on target (if not goal): max 2 own tokens on inner cell
                    if (targetStep < this.MAX_STEP) {
                        const ownAtTarget = playerTokens.filter(t => {
                            if (t.id === t1.id || t.id === t2.id) return false;
                            if (!t.hasStarted || t.step === this.MAX_STEP) return false;
                            const c = this.getGridCoord(player, t.step);
                            return c.x === targetCoord.x && c.y === targetCoord.y;
                        });
                        if (ownAtTarget.length > 0) {
                            // Target cell already occupied by another own token, cannot land Jodi there
                            continue;
                        }
                    }

                    // Combat check: Moving Jodi can capture both single pawns and opposing Jodis!
                    const oppTokens = this.getOpponentTokensAtCoord(player, targetCoord);
                    const capturesOpponent = oppTokens.length > 0;

                    // Build path coordinates for step-by-step animation
                    const pathCoords = [];
                    for (let s = t1.step + 1; s <= targetStep; s++) {
                        pathCoords.push(playerPath[s]);
                    }

                    valid.push({
                        tokenId: t1.id,
                        isPairMove: true,
                        isJodiActivation: false,
                        pairPartnerId: t2.id,
                        tokenIds: [t1.id, t2.id],
                        roll: roll,
                        advancementSteps: jodiAdvancement,
                        currentStep: t1.step,
                        hasStarted: true,
                        targetStep: targetStep,
                        targetCoord: targetCoord,
                        pathCoords: pathCoords,
                        capturesOpponent: capturesOpponent,
                        willTurnInner: true
                    });
                }
            }
        }

        // -------------------------------------------------------------
        // 2. JODI ACTIVATION ON ROLLING "2" (Move both 1 step together)
        // -------------------------------------------------------------
        if (roll === 2) {
            const processedActivations = new Set();
            for (let i = 0; i < playerTokens.length; i++) {
                const t1 = playerTokens[i];
                // Must be on inner ring (steps 16..23), not yet an active Jodi
                if (t1.step < 16 || t1.step >= this.MAX_STEP || t1.isJodi) continue;

                for (let j = i + 1; j < playerTokens.length; j++) {
                    const t2 = playerTokens[j];
                    if (t2.step !== t1.step || t2.isJodi) continue;

                    const actKey = `${Math.min(t1.id, t2.id)}-${Math.max(t1.id, t2.id)}`;
                    if (processedActivations.has(actKey)) continue;
                    processedActivations.add(actKey);

                    // Activation moves both pawns 1 step forward together
                    const targetStep = t1.step + 1;
                    if (targetStep > this.MAX_STEP) continue;

                    const targetCoord = playerPath[targetStep];

                    // Check other own tokens at target
                    if (targetStep < this.MAX_STEP) {
                        const ownAtTarget = playerTokens.filter(t => {
                            if (t.id === t1.id || t.id === t2.id) return false;
                            if (!t.hasStarted || t.step === this.MAX_STEP) return false;
                            const c = this.getGridCoord(player, t.step);
                            return c.x === targetCoord.x && c.y === targetCoord.y;
                        });
                        if (ownAtTarget.length > 0) continue;
                    }

                    // Newly formed Jodi can capture single or opposing Jodis
                    const oppTokens = this.getOpponentTokensAtCoord(player, targetCoord);
                    const capturesOpponent = oppTokens.length > 0;

                    valid.push({
                        tokenId: t1.id,
                        isPairMove: true,
                        isJodiActivation: true,
                        pairPartnerId: t2.id,
                        tokenIds: [t1.id, t2.id],
                        roll: roll,
                        advancementSteps: 1,
                        currentStep: t1.step,
                        hasStarted: true,
                        targetStep: targetStep,
                        targetCoord: targetCoord,
                        pathCoords: [targetCoord],
                        capturesOpponent: capturesOpponent,
                        willTurnInner: true
                    });
                }
            }
        }

        // -------------------------------------------------------------
        // 3. SINGLE PAWN MOVES (Advances by full roll amount)
        // -------------------------------------------------------------
        playerTokens.forEach(token => {
            if (token.step === this.MAX_STEP) return; // In Goal, cannot move
            // Rule: Once a Jodi is formed inside, they CANNOT separate!
            // They can never move individually, cannot move on odd rolls (1, 3),
            // and must reach WIN X together as a Jodi or be hit by an opponent Jodi.
            if (token.isJodi) return;

            const currentStep = token.step;
            const hasStarted = !!token.hasStarted;

            let targetStep;
            let targetCoord;
            let willTurnInner = false;
            const pathCoords = [];

            if (!hasStarted) {
                // Moving out of Base X for the first time
                targetStep = roll;
                targetCoord = playerPath[targetStep];
                willTurnInner = false;
                for (let s = 1; s <= targetStep; s++) {
                    pathCoords.push(playerPath[s]);
                }
            } else if (currentStep >= 16) {
                // Inside track (steps 16..23) moving toward Center WIN X (24)
                willTurnInner = true;
                const rawTarget = currentStep + roll;
                // Rule 5: Exact count into Goal, overshooting rolls cannot move
                if (rawTarget > this.MAX_STEP) {
                    return;
                }
                targetStep = rawTarget;
                targetCoord = playerPath[targetStep];
                for (let s = currentStep + 1; s <= targetStep; s++) {
                    pathCoords.push(playerPath[s]);
                }
            } else {
                // Outer track (steps 0..15)
                if (hasQualified) {
                    // Qualified: can turn into inner ring (16..24) when crossing Wait Box (15)
                    const rawTarget = currentStep + roll;
                    if (rawTarget > this.MAX_STEP) {
                        return; // Overshoots goal
                    }
                    targetStep = rawTarget;
                    targetCoord = playerPath[targetStep];
                    willTurnInner = targetStep >= 16;
                    for (let s = currentStep + 1; s <= targetStep; s++) {
                        pathCoords.push(playerPath[s]);
                    }
                } else {
                    // Rule 2: Until a capture is made, pawns CANNOT circle outer area continuously.
                    // Must stop and sit in respected WAIT Box (Step 15) until an opponent is captured.
                    if (currentStep >= this.WAIT_STEP) {
                        // Already sitting in WAIT Box; gate is locked, cannot move!
                        return;
                    }
                    const rawTarget = currentStep + roll;
                    if (rawTarget > this.WAIT_STEP) {
                        // Cannot overshoot the WAIT Box! Must land on Step 15 or less.
                        return;
                    }
                    targetStep = rawTarget;
                    targetCoord = playerPath[targetStep];
                    willTurnInner = false;
                    for (let s = currentStep + 1; s <= targetStep; s++) {
                        pathCoords.push(playerPath[s]);
                    }
                }
            }

            // Stacking restrictions on target
            if (targetStep !== this.MAX_STEP) {
                const ownAtTarget = playerTokens.filter(t => {
                    if (t.id === token.id) return false;
                    if (!t.hasStarted || t.step === this.MAX_STEP) return false;
                    const c = this.getGridCoord(player, t.step);
                    return c.x === targetCoord.x && c.y === targetCoord.y;
                });

                if (targetStep <= 15) {
                    // Outer ring:
                    // Rule 3: Only safe "X" home squares allow multiple pawns.
                    // No Outer Pairs: Two pawns of same player CANNOT occupy same regular outer square!
                    if (!this.isSafeBox(targetCoord) && ownAtTarget.length > 0) {
                        return; // Stacking strictly forbidden on non-X outer squares!
                    }
                } else {
                    // Inner ring:
                    // Rule 4: May land a second pawn onto a square already occupied by one own pawn (max 1 other own pawn).
                    if (ownAtTarget.length >= 2) {
                        return; // Cannot have 3 own pawns on inner square!
                    }
                }
            }

            // Combat restrictions for single pawn:
            // Rule 4: An active Jodi CANNOT be captured by a single opponent pawn.
            const enemyActiveJodi = this.getOpponentActiveJodiAtCoord(player, targetCoord);
            if (enemyActiveJodi) {
                // Target contains an active enemy Jodi; single pawn cannot capture or enter!
                return;
            }

            const oppTokens = this.getOpponentTokensAtCoord(player, targetCoord);
            const capturesOpponent = oppTokens.length > 0;

            valid.push({
                tokenId: token.id,
                isPairMove: false,
                isJodiActivation: false,
                pairPartnerId: null,
                tokenIds: [token.id],
                roll: roll,
                advancementSteps: roll,
                currentStep: currentStep,
                hasStarted: hasStarted,
                targetStep: targetStep,
                targetCoord: targetCoord,
                pathCoords: pathCoords,
                capturesOpponent: capturesOpponent,
                willTurnInner: willTurnInner,
                isSplittingJodi: !!token.isJodi
            });
        });

        return valid;
    }

    moveToken(tokenId, isPairMove = false) {
        if (!this.diceRolledThisTurn || !this.currentRoll || this.winner) return null;

        const validMoves = this.getValidMovesForPlayer(this.currentPlayer, this.currentRoll);
        const move = validMoves.find(m => m.tokenId === tokenId && (!!m.isPairMove === !!isPairMove));

        if (!move) return null;

        const movingTokenIds = move.tokenIds || [tokenId];
        const fromStep = move.currentStep;
        const toStep = move.targetStep;
        const targetCoord = move.targetCoord;
        const lastRoll = this.currentRoll;
        const playerTokens = this.tokens[this.currentPlayer];

        // 1. Check for opponent capture at targetCoord
        let capturedTokenInfo = null;
        if (!this.isSafeBox(targetCoord)) {
            const oppTokens = this.getOpponentTokensAtCoord(this.currentPlayer, targetCoord);
            if (oppTokens.length > 0) {
                oppTokens.forEach(t => {
                    // If captured token was in a Jodi, break partner's Jodi too
                    if (t.isJodi && t.jodiPartnerId !== null) {
                        const partner = this.tokens[t.player].find(tk => tk.id === t.jodiPartnerId);
                        if (partner) {
                            partner.isJodi = false;
                            partner.jodiPartnerId = null;
                        }
                    }
                    // Send captured pawn back to Outside X Base
                    t.step = 0;
                    t.hasStarted = false;
                    t.isJodi = false;
                    t.jodiPartnerId = null;
                });

                // Rule 2: Capturing an opponent unlocks the inner ring gate!
                this.playerHasCaptured[this.currentPlayer] = true;
                capturedTokenInfo = {
                    player: oppTokens[0].player,
                    tokenIds: oppTokens.map(t => t.id),
                    count: oppTokens.length
                };
            }
        }

        // Rule 1: Bonus turns for rolling 4, 8, or capturing an opponent!
        // Cap consecutive 4/8 bonus streaks at 3 to keep gameplay balanced and competitive
        const hasHitMaxBonusStreak = (this.consecutiveBonusRolls >= 3);
        let grantExtraTurn = (lastRoll === 4 || lastRoll === 8 || !!capturedTokenInfo);
        if (hasHitMaxBonusStreak && (lastRoll === 4 || lastRoll === 8) && !capturedTokenInfo) {
            grantExtraTurn = false;
            this.consecutiveBonusRolls = 0;
        }

        // 2. Update Token States
        if (move.isPairMove) {
            // Both tokens move together as a Jodi
            const [t1Id, t2Id] = movingTokenIds;
            const t1 = playerTokens.find(t => t.id === t1Id);
            const t2 = playerTokens.find(t => t.id === t2Id);

            if (t1 && t2) {
                t1.step = toStep;
                t1.hasStarted = true;
                t2.step = toStep;
                t2.hasStarted = true;

                if (toStep === this.MAX_STEP) {
                    // Both reached Center WIN X Goal!
                    t1.isJodi = false;
                    t1.jodiPartnerId = null;
                    t2.isJodi = false;
                    t2.jodiPartnerId = null;
                } else {
                    // Active Jodi state locked in
                    t1.isJodi = true;
                    t1.jodiPartnerId = t2.id;
                    t2.isJodi = true;
                    t2.jodiPartnerId = t1.id;
                }
            }
        } else {
            // Single token move
            const t = playerTokens.find(tk => tk.id === tokenId);
            if (t) {
                // Rule 4: If token was in an active Jodi, moving it individually breaks the Jodi!
                if (t.isJodi && t.jodiPartnerId !== null) {
                    const partner = playerTokens.find(tk => tk.id === t.jodiPartnerId);
                    if (partner) {
                        partner.isJodi = false;
                        partner.jodiPartnerId = null;
                    }
                    t.isJodi = false;
                    t.jodiPartnerId = null;
                }

                t.step = toStep;
                t.hasStarted = true;
            }
        }

        // 3. Winning condition check
        const allTokensInGoal = playerTokens.every(t => t.step === this.MAX_STEP);
        let justFinishedRank = null;
        if (allTokensInGoal && !this.winners.includes(this.currentPlayer)) {
            this.winners.push(this.currentPlayer);
            justFinishedRank = this.winners.length;
        }

        const maxWinners = Math.min(3, this.activePlayers.length - 1);
        const isGameOver = this.winners.length >= maxWinners;

        if (isGameOver && !this.winner) {
            this.winner = this.winners[0];
        }

        const result = {
            player: this.currentPlayer,
            tokenId: tokenId,
            tokenIds: movingTokenIds,
            isPairMove: move.isPairMove,
            isJodiActivation: move.isJodiActivation,
            fromStep: fromStep,
            toStep: toStep,
            targetCoord: targetCoord,
            pathCoords: move.pathCoords,
            captured: capturedTokenInfo,
            roll: lastRoll,
            extraTurn: grantExtraTurn,
            justFinishedRank: justFinishedRank,
            winners: [...this.winners],
            isGameOver: isGameOver
        };

        this.moveHistory.push(result);

        this.currentRoll = null;
        this.diceRolledThisTurn = false;

        if (!isGameOver) {
            if (!grantExtraTurn || justFinishedRank) {
                this.nextTurn();
            }
        }

        return result;
    }

    skipTurn() {
        this.currentRoll = null;
        this.diceRolledThisTurn = false;
        this.consecutiveBonusRolls = 0;

        if (!this.winner) {
            this.nextTurn();
        }

        return { extraTurn: false };
    }

    nextTurn() {
        this.consecutiveBonusRolls = 0;
        const maxWinners = Math.min(3, this.activePlayers.length - 1);
        if (this.winners.length >= maxWinners) return;

        let attempts = 0;
        do {
            this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.activePlayers.length;
            this.currentPlayer = this.activePlayers[this.currentPlayerIndex];
            attempts++;
        } while (this.winners.includes(this.currentPlayer) && attempts < this.activePlayers.length);

        this.currentRoll = null;
        this.diceRolledThisTurn = false;
    }

    getAIBestMove(validMoves) {
        if (!validMoves || validMoves.length === 0) return null;

        // 1. Move into Goal (Step 24)
        const winMove = validMoves.find(m => m.targetStep === this.MAX_STEP);
        if (winMove) return winMove;

        // 2. Capture an opponent (especially opposing Jodi or pawn)
        const captureMove = validMoves.find(m => m.capturesOpponent);
        if (captureMove) return captureMove;

        // 3. Jodi Activation (moving 2 stacked pawns forward 1 step on roll 2)
        const jodiActivationMove = validMoves.find(m => m.isJodiActivation);
        if (jodiActivationMove) return jodiActivationMove;

        // 4. Moving an active Jodi forward
        const jodiMove = validMoves.find(m => m.isPairMove);
        if (jodiMove) return jodiMove;

        // 5. Move a pawn that is vulnerable on a regular outer square to safety or inner track
        const escapeMove = validMoves.find(m => m.currentStep > 0 && m.currentStep <= 15 && !this.isSafeBox(this.getGridCoord(this.currentPlayer, m.currentStep)));
        if (escapeMove) return escapeMove;

        // 6. Move new pawn out of Base
        const baseMove = validMoves.find(m => m.currentStep === 0 && !m.hasStarted);
        if (baseMove) return baseMove;

        // 7. Otherwise, advance furthest pawn
        validMoves.sort((a, b) => b.targetStep - a.targetStep);
        return validMoves[0];
    }

    getState() {
        return {
            numPlayers: this.numPlayers,
            activePlayers: [...this.activePlayers],
            currentPlayer: this.currentPlayer,
            currentRoll: this.currentRoll,
            diceRolledThisTurn: this.diceRolledThisTurn,
            tokens: this.tokens,
            playerHasCaptured: this.playerHasCaptured,
            winners: [...this.winners],
            winner: this.winner,
            isLocked: this.isLocked
        };
    }
}

/**
 * 25-step paths for 5x5 Ashta Chamma Board:
 * - Step 0: Starting Base X
 * - Steps 1..15: 16 Outer Perimeter squares (anti-clockwise)
 * - Steps 16..23: 8 Inner Ring squares (clockwise)
 * - Step 24: Center WIN X Goal
 */
BottleneckRaceEngine.FULL_PATHS = {
    1: [
        { x: 2, y: 4 }, // Step 0: Base P1 Bottom X
        { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 3 }, { x: 4, y: 2 },
        { x: 4, y: 1 }, { x: 4, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 0 },
        { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 },
        { x: 0, y: 3 }, { x: 0, y: 4 },
        { x: 1, y: 4 }, // Step 15: P1 WAIT Box (Entry Gate)
        { x: 1, y: 3 }, // Step 16: P1 ENTRY Turn (Inner ring - clockwise)
        { x: 1, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
        { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 },
        { x: 2, y: 2 }  // Step 24: WIN CENTER X (Goal)
    ],
    2: [
        { x: 4, y: 2 }, // Step 0: Base P2 Right X
        { x: 4, y: 1 }, { x: 4, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 0 },
        { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 },
        { x: 0, y: 3 }, { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 },
        { x: 3, y: 4 }, { x: 4, y: 4 },
        { x: 4, y: 3 }, // Step 15: P2 WAIT Box (Entry Gate)
        { x: 3, y: 3 }, // Step 16: P2 ENTRY Turn (Inner ring - clockwise)
        { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }, { x: 1, y: 1 },
        { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 },
        { x: 2, y: 2 }  // Step 24: WIN CENTER X (Goal)
    ],
    3: [
        { x: 2, y: 0 }, // Step 0: Base P3 Top X
        { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 },
        { x: 0, y: 3 }, { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 },
        { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 3 }, { x: 4, y: 2 },
        { x: 4, y: 1 }, { x: 4, y: 0 },
        { x: 3, y: 0 }, // Step 15: P3 WAIT Box (Entry Gate)
        { x: 3, y: 1 }, // Step 16: P3 ENTRY Turn (Inner ring - clockwise)
        { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 },
        { x: 1, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 },
        { x: 2, y: 2 }  // Step 24: WIN CENTER X (Goal)
    ],
    4: [
        { x: 0, y: 2 }, // Step 0: Base P4 Left X
        { x: 0, y: 3 }, { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 },
        { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 3 }, { x: 4, y: 2 },
        { x: 4, y: 1 }, { x: 4, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 0 },
        { x: 1, y: 0 }, { x: 0, y: 0 },
        { x: 0, y: 1 }, // Step 15: P4 WAIT Box (Entry Gate)
        { x: 1, y: 1 }, // Step 16: P4 ENTRY Turn (Inner ring - clockwise)
        { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 },
        { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 },
        { x: 2, y: 2 }  // Step 24: WIN CENTER X (Goal)
    ]
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = BottleneckRaceEngine;
} else {
    window.BottleneckRaceEngine = BottleneckRaceEngine;
}
