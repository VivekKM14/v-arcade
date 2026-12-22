/**
 * LUDO CLASSIC GAME ENGINE
 * Standard 4-Player Ludo Board Game with Safe Star Cells, Captures, Extra Roll on 6 & vs AI support.
 */

class LudoGameEngine {
    constructor() {
        // Player configurations
        // P1: Blue (Bottom-Left Yard)
        // P2: Red (Top-Left Yard)
        // P3: Green (Top-Right Yard)
        // P4: Yellow (Bottom-Right Yard)
        this.PLAYERS = {
            1: { id: 1, color: 'blue', name: 'Player 1', icon: '🔵', startTrackIndex: 39, homeEntryIndex: 38 },
            2: { id: 2, color: 'red', name: 'Player 2', icon: '🔴', startTrackIndex: 0, homeEntryIndex: 50 },
            3: { id: 3, color: 'green', name: 'Player 3', icon: '🟢', startTrackIndex: 13, homeEntryIndex: 12 },
            4: { id: 4, color: 'yellow', name: 'Player 4', icon: '🟡', startTrackIndex: 26, homeEntryIndex: 25 }
        };

        // 52-cell Outer Track coordinates on a 15x15 Ludo Grid (x: 0..14, y: 0..14)
        // Red starts at 0 (1, 6), Green starts at 13 (8, 1), Yellow at 26 (13, 8), Blue at 39 (6, 13)
        this.OUTER_TRACK_COORDS = [
            {x:1, y:6}, {x:2, y:6}, {x:3, y:6}, {x:4, y:6}, {x:5, y:6}, // 0..4 (Red Start: 0)
            {x:6, y:5}, {x:6, y:4}, {x:6, y:3}, {x:6, y:2}, {x:6, y:1}, {x:6, y:0}, // 5..10 (Star at 8)
            {x:7, y:0}, {x:8, y:0}, // 11, 12
            {x:8, y:1}, {x:8, y:2}, {x:8, y:3}, {x:8, y:4}, {x:8, y:5}, // 13..17 (Green Start: 13)
            {x:9, y:6}, {x:10, y:6}, {x:11, y:6}, {x:12, y:6}, {x:13, y:6}, {x:14, y:6}, // 18..23 (Star at 21)
            {x:14, y:7}, {x:14, y:8}, // 24, 25
            {x:13, y:8}, {x:12, y:8}, {x:11, y:8}, {x:10, y:8}, {x:9, y:8}, // 26..30 (Yellow Start: 26)
            {x:8, y:9}, {x:8, y:10}, {x:8, y:11}, {x:8, y:12}, {x:8, y:13}, {x:8, y:14}, // 31..36 (Star at 34)
            {x:7, y:14}, {x:6, y:14}, // 37, 38
            {x:6, y:13}, {x:6, y:12}, {x:6, y:11}, {x:6, y:10}, {x:6, y:9}, // 39..43 (Blue Start: 39)
            {x:5, y:8}, {x:4, y:8}, {x:3, y:8}, {x:2, y:8}, {x:1, y:8}, {x:0, y:8}, // 44..49 (Star at 47)
            {x:0, y:7}, {x:0, y:6}  // 50, 51
        ];

        // Safe Star Cell Indices on the 52 Outer Track (0-based)
        // Starting cells: 0 (Red), 13 (Green), 26 (Yellow), 39 (Blue)
        // Extra star cells: 8, 21, 34, 47
        this.SAFE_TRACK_INDICES = [0, 8, 13, 21, 26, 34, 39, 47];

        // Home Stretch Coordinates for each player (5 steps leading to Center Goal)
        this.HOME_STRETCH_COORDS = {
            1: [{x:7, y:13}, {x:7, y:12}, {x:7, y:11}, {x:7, y:10}, {x:7, y:9}], // P1 Blue home stretch (Bottom arm)
            2: [{x:1, y:7}, {x:2, y:7}, {x:3, y:7}, {x:4, y:7}, {x:5, y:7}],    // P2 Red home stretch (Left arm)
            3: [{x:7, y:1}, {x:7, y:2}, {x:7, y:3}, {x:7, y:4}, {x:7, y:5}],    // P3 Green home stretch (Top arm)
            4: [{x:13, y:7}, {x:12, y:7}, {x:11, y:7}, {x:10, y:7}, {x:9, y:7}]  // P4 Yellow home stretch (Right arm)
        };

        // Center Goal Coordinate (fallback)
        this.GOAL_COORD = {x:7, y:7};

        // Center Goal Coordinates per Player (Centered inside respective colored winning triangles)
        // 15x15 board (0..14), Center 3x3 spans x: 6..8, y: 6..8. Triangles meet at (7, 7) = (300, 300)px
        this.GOAL_COORDS = {
            1: { x: 7, y: 7.75 },   // P1 Blue: Bottom Triangle (Center: 300px, 330px)
            2: { x: 6.25, y: 7 },   // P2 Red: Left Triangle (Center: 270px, 300px)
            3: { x: 7, y: 6.25 },   // P3 Green: Top Triangle (Center: 300px, 270px)
            4: { x: 7.75, y: 7 }    // P4 Yellow: Right Triangle (Center: 330px, 300px)
        };

        // Base Base Coordinates for 4 tokens per player (Exact Golden Pedestal Centers)
        this.BASE_COORDS = {
            1: [{x:1.5, y:10.5}, {x:3.5, y:10.5}, {x:1.5, y:12.5}, {x:3.5, y:12.5}], // P1 Blue base (Bottom-Left)
            2: [{x:1.5, y:1.5}, {x:3.5, y:1.5}, {x:1.5, y:3.5}, {x:3.5, y:3.5}],     // P2 Red base (Top-Left)
            3: [{x:10.5, y:1.5}, {x:12.5, y:1.5}, {x:10.5, y:3.5}, {x:12.5, y:3.5}], // P3 Green base (Top-Right)
            4: [{x:10.5, y:10.5}, {x:12.5, y:10.5}, {x:10.5, y:12.5}, {x:12.5, y:12.5}] // P4 Yellow base (Bottom-Right)
        };

        this.resetGame();
    }

    resetGame(playerCount = 4, vsAI = false) {
        this.playerCount = playerCount; // 2, 3, 4, or '2v2'
        this.vsAI = vsAI;
        
        // Active Players & Team Mode Setup
        if (playerCount === 2) {
            this.activePlayerIds = [1, 3]; // Red vs Yellow (Opposing corners)
            this.isTeamMode = false;
        } else if (playerCount === 3) {
            this.activePlayerIds = [1, 2, 3]; // Red, Green, Yellow
            this.isTeamMode = false;
        } else if (playerCount === '2v2') {
            this.activePlayerIds = [1, 2, 3, 4];
            this.isTeamMode = true;
            this.teamMap = { 1: 'A', 3: 'A', 2: 'B', 4: 'B' }; // Team A (Red+Yellow) vs Team B (Green+Blue)
        } else {
            this.activePlayerIds = [1, 2, 3, 4];
            this.isTeamMode = false;
        }

        // Start from Player 1 (P1) only
        this.currentPlayerIndex = 0;
        this.diceValue = null;
        this.diceRolled = false;
        this.isMoving = false;
        this.consecutiveSixes = 0;
        this.winner = null;
        this.gameLog = [];

        // Anti-lockout: track consecutive rounds without rolling a 6 while all tokens in base
        this.turnsWithoutSix = {};
        for (const pid of this.activePlayerIds) {
            this.turnsWithoutSix[pid] = 0;
        }

        // Balanced Fair & Square entropy bag per player
        this.diceBags = {};
        for (const pid of this.activePlayerIds) {
            this.diceBags[pid] = this.generateFreshDiceBag();
        }

        // Initialize Tokens for active players
        // Token step 0 = In Base, 1..51 = Outer Track, 52..56 = Home Stretch, 57 = Goal
        this.tokens = {};
        for (const pid of this.activePlayerIds) {
            this.tokens[pid] = [
                { id: 0, player: pid, step: 0 },
                { id: 1, player: pid, step: 0 },
                { id: 2, player: pid, step: 0 },
                { id: 3, player: pid, step: 0 }
            ];
        }
    }

    generateFreshDiceBag() {
        const bag = [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6];
        for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        return bag;
    }

    getCurrentPlayerId() {
        return this.activePlayerIds[this.currentPlayerIndex];
    }

    isCurrentPlayerAI() {
        // If vsAI, Player 1 (Blue) is Human, Players 2, 3, 4 are AI
        return this.vsAI && this.getCurrentPlayerId() !== 1;
    }

    rollDice(forcedValue = null) {
        if (this.diceRolled || this.isMoving || this.winner) return null;

        const currPid = this.getCurrentPlayerId();
        const movePid = this.getActiveMovementPlayerId(currPid);
        const tokens = this.tokens[movePid] || [];
        const allInBase = tokens.length > 0 && tokens.every(t => t.step === 0);

        let val;

        if (forcedValue !== null && forcedValue >= 1 && forcedValue <= 6) {
            val = forcedValue;
        } else if (allInBase && (this.turnsWithoutSix[currPid] || 0) >= 4) {
            // PITY RULE: If a player is completely locked in base and has had 4 failed attempts, guarantee 6 on turn 5!
            val = 6;
            this.turnsWithoutSix[currPid] = 0;
        } else {
            // Draw from balanced bag with natural entropy
            if (!this.diceBags[currPid] || this.diceBags[currPid].length === 0) {
                this.diceBags[currPid] = this.generateFreshDiceBag();
            }

            if (Math.random() < 0.15) {
                val = Math.floor(Math.random() * 6) + 1;
            } else {
                val = this.diceBags[currPid].pop();
            }

            if (allInBase) {
                if (val === 6) {
                    this.turnsWithoutSix[currPid] = 0;
                } else {
                    this.turnsWithoutSix[currPid] = (this.turnsWithoutSix[currPid] || 0) + 1;
                }
            } else {
                this.turnsWithoutSix[currPid] = 0;
            }
        }

        this.diceValue = val;
        this.diceRolled = true;

        if (val === 6) {
            this.consecutiveSixes++;
            if (this.consecutiveSixes === 3) {
                // 3 Sixes in a row loses turn
                this.addLog(`Player ${currPid} rolled 3 sixes! Turn passed.`);
                this.diceRolled = false;
                this.diceValue = null;
                this.consecutiveSixes = 0;
                this.nextTurn();
                return { value: val, autoPass: true };
            }
        } else {
            this.consecutiveSixes = 0;
        }

        return { value: val, autoPass: false };
    }

    getTeammateId(pid) {
        if (!this.isTeamMode || !this.teamMap) return null;
        const team = this.teamMap[pid];
        for (const idStr in this.teamMap) {
            const id = parseInt(idStr, 10);
            if (id !== pid && this.teamMap[id] === team) {
                return id;
            }
        }
        return null;
    }

    isPlayerFinished(pid) {
        return this.tokens[pid] && this.tokens[pid].every(t => t.step === 57);
    }

    getActiveMovementPlayerId(pid = this.getCurrentPlayerId()) {
        if (this.isTeamMode && this.isPlayerFinished(pid)) {
            const partnerId = this.getTeammateId(pid);
            if (partnerId && !this.isPlayerFinished(partnerId)) {
                return partnerId;
            }
        }
        return pid;
    }

    getLegalMoves(pid = this.getCurrentPlayerId(), diceVal = this.diceValue) {
        if (!diceVal) return [];
        const movePid = this.getActiveMovementPlayerId(pid);
        if (!this.tokens[movePid]) return [];

        const legal = [];
        const pTokens = this.tokens[movePid];

        for (const t of pTokens) {
            if (t.step === 57) continue; // Already at goal

            if (t.step === 0) {
                // At base, requires a 6 to enter track
                if (diceVal === 6) {
                    legal.push(t.id);
                }
            } else if (t.step + diceVal <= 57) {
                // On track or home stretch, must not overshoot goal (step 57)
                legal.push(t.id);
            }
        }

        return legal;
    }

    // Convert token step to absolute Grid (x, y) coordinate
    getTokenGridCoords(pid, step, tokenId = 0) {
        if (step === 0) {
            // In Base - fallback to unassigned slot
            if (this.BASE_COORDS[pid] && this.BASE_COORDS[pid][tokenId]) {
                return this.BASE_COORDS[pid][tokenId];
            }
            return this.BASE_COORDS[pid][0];
        }
        if (step === 57) {
            // Tokens sit in their player's respected colored winning triangle
            if (this.GOAL_COORDS && this.GOAL_COORDS[pid]) {
                return this.GOAL_COORDS[pid];
            }
            return this.GOAL_COORD;
        }
        if (step >= 52 && step <= 56) {
            // Home stretch
            const stretchIndex = step - 52;
            return this.HOME_STRETCH_COORDS[pid][stretchIndex];
        }

        // Outer Track: calculate track index
        // Player's start track index
        const startIndex = this.PLAYERS[pid].startTrackIndex;
        const trackIndex = (startIndex + (step - 1)) % 52;
        return this.OUTER_TRACK_COORDS[trackIndex];
    }

    // Get track index (0..51) for a token if it's on outer track, else null
    getTokenTrackIndex(pid, step) {
        if (step >= 1 && step <= 51) {
            const startIndex = this.PLAYERS[pid].startTrackIndex;
            return (startIndex + (step - 1)) % 52;
        }
        return null;
    }

    moveToken(tokenId) {
        const currPid = this.getCurrentPlayerId();
        const movePid = this.getActiveMovementPlayerId(currPid);
        if (!this.diceRolled || !this.diceValue || this.isMoving) return null;

        const legalMoves = this.getLegalMoves(currPid, this.diceValue);
        if (!legalMoves.includes(tokenId)) return null;

        this.isMoving = true;
        const token = this.tokens[movePid][tokenId];
        const diceVal = this.diceValue;

        let stepsToMove = 0;
        if (token.step === 0 && diceVal === 6) {
            stepsToMove = 1;
        } else {
            stepsToMove = diceVal;
        }

        const startStep = token.step;
        const targetStep = (startStep === 0) ? 1 : startStep + stepsToMove;

        token.step = targetStep;

        // Check outcomes after movement
        let capturedToken = null;
        let grantBonusRoll = (diceVal === 6);

        // Check if token landed on outer track
        const landTrackIndex = this.getTokenTrackIndex(movePid, targetStep);
        if (landTrackIndex !== null && !this.SAFE_TRACK_INDICES.includes(landTrackIndex)) {
            // Check if land cell has opponent tokens
            for (const oppId of this.activePlayerIds) {
                if (oppId === movePid) continue;
                // In Team Mode, teammates cannot capture each other
                if (this.isTeamMode && this.teamMap[oppId] === this.teamMap[movePid]) continue;

                for (const oppToken of this.tokens[oppId]) {
                    if (this.getTokenTrackIndex(oppId, oppToken.step) === landTrackIndex) {
                        // Capture opponent token! Send back to base (step 0)
                        oppToken.step = 0;
                        capturedToken = oppToken;
                        grantBonusRoll = true; // Capturing grants bonus roll
                        this.addLog(`Player ${movePid} captured Player ${oppId}'s token!`);
                        break;
                    }
                }
                if (capturedToken) break;
            }
        }

        // Check if token reached Goal (step 57)
        let reachedGoal = false;
        if (targetStep === 57) {
            reachedGoal = true;
            grantBonusRoll = true; // Reaching goal grants bonus roll
            this.addLog(`Player ${movePid}'s token reached the Goal!`);
        }

        // Check win condition for player / team
        if (this.isTeamMode) {
            const teamAWin = [...this.tokens[1], ...this.tokens[3]].every(t => t.step === 57);
            const teamBWin = [...this.tokens[2], ...this.tokens[4]].every(t => t.step === 57);
            if (teamAWin) {
                this.winner = 'Team A (P1 & P3)';
                this.addLog(`🎉 TEAM A (P1 & P3) WINS THE MATCH!`);
            } else if (teamBWin) {
                this.winner = 'Team B (P2 & P4)';
                this.addLog(`🎉 TEAM B (P2 & P4) WINS THE MATCH!`);
            }
        } else {
            const allAtGoal = this.tokens[currPid].every(t => t.step === 57);
            if (allAtGoal) {
                this.winner = currPid;
                this.addLog(`🎉 Player ${currPid} (${this.PLAYERS[currPid].name}) WINS THE GAME!`);
            }
        }

        const moveResult = {
            pid: movePid,
            actorPid: currPid,
            tokenId,
            startStep,
            targetStep,
            capturedToken,
            grantBonusRoll,
            winner: this.winner
        };

        // Reset move/dice state
        this.isMoving = false;
        this.diceRolled = false;
        this.diceValue = null;

        if (!this.winner) {
            if (grantBonusRoll) {
                // Keep turn for bonus roll
                this.addLog(`Player ${currPid} gets a bonus roll!`);
            } else {
                this.nextTurn();
            }
        }

        return moveResult;
    }

    nextTurn() {
        let nextIndex = (this.currentPlayerIndex + 1) % this.activePlayerIds.length;
        let attempts = 0;
        while (attempts < this.activePlayerIds.length) {
            const candidatePid = this.activePlayerIds[nextIndex];
            const movePid = this.getActiveMovementPlayerId(candidatePid);
            if (!this.isPlayerFinished(movePid)) {
                this.currentPlayerIndex = nextIndex;
                break;
            }
            nextIndex = (nextIndex + 1) % this.activePlayerIds.length;
            attempts++;
        }
        this.diceRolled = false;
        this.diceValue = null;
        this.consecutiveSixes = 0;
    }

    addLog(msg) {
        this.gameLog.push(msg);
        if (this.gameLog.length > 50) this.gameLog.shift();
    }
}

// Global instance & module export
if (typeof window !== 'undefined') {
    window.ludoEngine = new LudoGameEngine();
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LudoGameEngine;
}
