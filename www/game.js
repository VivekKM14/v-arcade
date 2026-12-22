/**
 * GameLogic - Core State & Mechanics Engine
 * Abstract 3-in-a-row Strategy Game (Tapatan / 3-Men's Morris topology)
 */

class GameEngine {
    constructor() {
        // Board layout nodes (0 to 8)
        // 0: TL, 1: TC, 2: TR
        // 3: ML, 4: C,  5: MR
        // 6: BL, 7: BC, 8: BR
        
        this.WINNING_LINES = [
            [0, 1, 2], // Top row
            [3, 4, 5], // Middle row
            [6, 7, 8], // Bottom row
            [0, 3, 6], // Left column
            [1, 4, 7], // Middle column
            [2, 5, 8], // Right column
            [0, 4, 8], // Top-Left to Bottom-Right diagonal
            [2, 4, 6]  // Top-Right to Bottom-Left diagonal
        ];

        // Adjacency graph defining valid 1-step line moves
        this.ADJACENCY = {
            0: [1, 3, 4],       // TL -> TC, ML, Center
            1: [0, 2, 4],       // TC -> TL, TR, Center
            2: [1, 5, 4],       // TR -> TC, MR, Center
            3: [0, 6, 4],       // ML -> TL, BL, Center
            4: [0, 1, 2, 3, 5, 6, 7, 8], // Center -> All 8 surrounding nodes
            5: [2, 8, 4],       // MR -> TR, BR, Center
            6: [3, 7, 4],       // BL -> ML, BC, Center
            7: [6, 8, 4],       // BC -> BL, BR, Center
            8: [5, 7, 4]        // BR -> MR, BC, Center
        };

        this.reset();
    }

    reset() {
        this.board = Array(9).fill(null); // null, 1 (P1), or 2 (P2)
        this.currentPlayer = 1;           // 1 or 2
        this.phase = 'placement';        // 'placement' or 'movement'
        this.tokensPlaced = { 1: 0, 2: 0 };
        this.maxTokensPerPlayer = 3;
        this.selectedNode = null;
        this.winner = null;
        this.winningLine = null;
        this.moveHistory = [];
        this.isLocked = false;             // Lock board during animations/AI thinking
    }

    /**
     * Get snapshot of current state
     */
    getState() {
        return {
            board: [...this.board],
            currentPlayer: this.currentPlayer,
            phase: this.phase,
            tokensPlaced: { ...this.tokensPlaced },
            p1Unplaced: this.maxTokensPerPlayer - (this.tokensPlaced[1] || 0),
            p2Unplaced: this.maxTokensPerPlayer - (this.tokensPlaced[2] || 0),
            selectedNode: this.selectedNode,
            winner: this.winner,
            winningLine: this.winningLine ? [...this.winningLine] : null,
            selectableTokens: this.getSelectableTokens(),
            validMoves: this.selectedNode !== null ? this.getValidMoves(this.selectedNode) : [],
            validDestinations: this.selectedNode !== null ? this.getValidMoves(this.selectedNode) : [],
            historyCount: this.moveHistory.length
        };
    }

    /**
     * Check if a placement/move action can be performed on targetNode
     */
    handleNodeClick(nodeIndex) {
        if (this.winner || this.isLocked) return null;

        if (this.phase === 'placement') {
            return this.placeToken(nodeIndex);
        } else if (this.phase === 'movement') {
            // If clicking on player's own token -> select/switch token
            if (this.board[nodeIndex] === this.currentPlayer) {
                this.selectedNode = (this.selectedNode === nodeIndex) ? null : nodeIndex;
                return { action: 'select', selectedNode: this.selectedNode };
            } 
            // If a token is currently selected and clicking an empty valid destination
            else if (this.selectedNode !== null && this.board[nodeIndex] === null) {
                const validMoves = this.getValidMoves(this.selectedNode);
                if (validMoves.includes(nodeIndex)) {
                    const fromNode = this.selectedNode;
                    const result = this.moveToken(fromNode, nodeIndex);
                    this.selectedNode = null;
                    return result;
                }
            }
        }
        return null;
    }

    /**
     * Place token during Placement Phase
     */
    placeToken(nodeIndex) {
        if (this.board[nodeIndex] !== null) return null; // Node occupied
        if (this.tokensPlaced[this.currentPlayer] >= this.maxTokensPerPlayer) return null;

        // Save history state before mutation
        this.saveHistory({
            type: 'placement',
            player: this.currentPlayer,
            node: nodeIndex
        });

        // Place token
        this.board[nodeIndex] = this.currentPlayer;
        this.tokensPlaced[this.currentPlayer]++;

        const lastPlayer = this.currentPlayer;
        const lastNode = nodeIndex;

        // Check Instant Win
        const winInfo = this.checkWin(this.board, lastPlayer);
        if (winInfo) {
            this.winner = lastPlayer;
            this.winningLine = winInfo.line;
            return {
                action: 'win',
                player: lastPlayer,
                line: winInfo.line,
                phase: this.phase,
                node: nodeIndex
            };
        }

        // Check phase transition
        const totalPlaced = this.tokensPlaced[1] + this.tokensPlaced[2];
        if (totalPlaced === 6) {
            this.phase = 'movement';
        }

        // Switch turn
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;

        // Check if next player is trapped with no valid moves in Movement Phase
        if (this.phase === 'movement' && !this.hasAnyValidMoves(this.currentPlayer)) {
            const winner = lastPlayer;
            this.winner = winner;
            this.winningLine = null;
            return {
                action: 'win',
                player: winner,
                line: null,
                reason: 'trapped',
                phase: this.phase,
                node: nodeIndex
            };
        }

        return {
            action: 'placed',
            player: lastPlayer,
            node: lastNode,
            nextPlayer: this.currentPlayer,
            phase: this.phase
        };
    }

    /**
     * Move token during Movement Phase
     */
    moveToken(fromIndex, toIndex) {
        if (this.board[fromIndex] !== this.currentPlayer) return null;
        if (this.board[toIndex] !== null) return null;
        
        const validMoves = this.getValidMoves(fromIndex);
        if (!validMoves.includes(toIndex)) return null;

        // Save history state before move
        this.saveHistory({
            type: 'movement',
            player: this.currentPlayer,
            from: fromIndex,
            to: toIndex
        });

        // Update board
        this.board[fromIndex] = null;
        this.board[toIndex] = this.currentPlayer;

        const movingPlayer = this.currentPlayer;

        // Check Win by 3-in-a-row
        const winInfo = this.checkWin(this.board, movingPlayer);
        if (winInfo) {
            this.winner = movingPlayer;
            this.winningLine = winInfo.line;
            return {
                action: 'win',
                player: movingPlayer,
                line: winInfo.line,
                from: fromIndex,
                to: toIndex
            };
        }

        // Switch turn
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;

        // Check if next player is trapped with no valid moves
        if (!this.hasAnyValidMoves(this.currentPlayer)) {
            this.winner = movingPlayer;
            this.winningLine = null;
            return {
                action: 'win',
                player: movingPlayer,
                line: null,
                reason: 'trapped',
                from: fromIndex,
                to: toIndex
            };
        }

        return {
            action: 'moved',
            player: movingPlayer,
            from: fromIndex,
            to: toIndex,
            nextPlayer: this.currentPlayer
        };
    }

    /**
     * Get valid movement destinations for a node
     */
    getValidMoves(nodeIndex, boardState = this.board) {
        if (nodeIndex === null || nodeIndex === undefined) return [];
        const neighbors = this.ADJACENCY[nodeIndex] || [];
        return neighbors.filter(adj => boardState[adj] === null);
    }

    /**
     * Get nodes owned by current player that can actually move (or all owned nodes)
     */
    getSelectableTokens(player = this.currentPlayer, boardState = this.board) {
        if (this.phase !== 'movement') return [];
        const tokens = [];
        for (let i = 0; i < 9; i++) {
            if (boardState[i] === player) {
                tokens.push(i);
            }
        }
        return tokens;
    }

    /**
     * Check if board has 3-in-a-row for player
     */
    checkWin(boardState = this.board, player = null) {
        for (const line of this.WINNING_LINES) {
            const [a, b, c] = line;
            if (boardState[a] !== null &&
                boardState[a] === boardState[b] &&
                boardState[a] === boardState[c]) {
                if (player === null || boardState[a] === player) {
                    return { winner: boardState[a], line: line };
                }
            }
        }
        return null;
    }

    /**
     * Check if a player has any valid moves left in Movement phase (stalemate prevention)
     */
    hasAnyValidMoves(player, boardState = this.board) {
        for (let i = 0; i < 9; i++) {
            if (boardState[i] === player) {
                const moves = this.getValidMoves(i, boardState);
                if (moves.length > 0) return true;
            }
        }
        return false;
    }

    /**
     * Undo last action
     */
    undo() {
        if (this.moveHistory.length === 0 || this.isLocked) return null;
        
        const lastSnapshot = this.moveHistory.pop();
        this.board = [...lastSnapshot.boardState];
        this.currentPlayer = lastSnapshot.currentPlayer;
        this.phase = lastSnapshot.phase;
        this.tokensPlaced = { ...lastSnapshot.tokensPlaced };
        this.selectedNode = null;
        this.winner = null;
        this.winningLine = null;

        return {
            undoneAction: lastSnapshot.action,
            newState: this.getState()
        };
    }

    saveHistory(actionDetails) {
        this.moveHistory.push({
            boardState: [...this.board],
            currentPlayer: this.currentPlayer,
            phase: this.phase,
            tokensPlaced: { ...this.tokensPlaced },
            action: actionDetails
        });
    }
}

// Export for ES modules / window global scope
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameEngine;
} else {
    window.GameEngine = GameEngine;
}
