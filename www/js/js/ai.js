/**
 * AIEngine - Minimax Decision Maker with Alpha-Beta Pruning
 * Handles single player VS AI gameplay with Easy, Medium, and Hard difficulty options.
 */

class AIEngine {
    constructor(gameEngine) {
        this.game = gameEngine;
        this.aiPlayer = 2; // AI default as Player 2
    }

    /**
     * Compute best move based on game phase and difficulty
     */
    getBestMove(difficulty = 'medium') {
        const state = this.game.getState();
        const board = [...state.board];

        if (state.phase === 'placement') {
            return this.getBestPlacement(board, difficulty);
        } else {
            return this.getBestMovement(board, difficulty);
        }
    }

    /**
     * Placement Phase Decision
     */
    getBestPlacement(board, difficulty) {
        const emptyNodes = [];
        for (let i = 0; i < 9; i++) {
            if (board[i] === null) emptyNodes.push(i);
        }

        if (emptyNodes.length === 0) return null;

        // Easy: Random choice 50% of time
        if (difficulty === 'easy' && Math.random() < 0.5) {
            const randomIndex = Math.floor(Math.random() * emptyNodes.length);
            return { action: 'place', node: emptyNodes[randomIndex] };
        }

        // 1. Instant win check for AI
        for (const node of emptyNodes) {
            const testBoard = [...board];
            testBoard[node] = this.aiPlayer;
            if (this.game.checkWin(testBoard, this.aiPlayer)) {
                return { action: 'place', node: node };
            }
        }

        // 2. Block instant win for Human (Player 1)
        const humanPlayer = this.aiPlayer === 1 ? 2 : 1;
        for (const node of emptyNodes) {
            const testBoard = [...board];
            testBoard[node] = humanPlayer;
            if (this.game.checkWin(testBoard, humanPlayer)) {
                return { action: 'place', node: node };
            }
        }

        // 3. Center control (Node 4) is high strategic value
        if (emptyNodes.includes(4)) {
            return { action: 'place', node: 4 };
        }

        // 4. Minimax / Heuristic scoring for remaining positions
        let bestScore = -Infinity;
        let bestNode = emptyNodes[0];

        for (const node of emptyNodes) {
            const testBoard = [...board];
            testBoard[node] = this.aiPlayer;
            
            const depth = difficulty === 'hard' ? 4 : 2;
            const score = this.minimaxPlacement(testBoard, depth, false, -Infinity, Infinity);

            if (score > bestScore) {
                bestScore = score;
                bestNode = node;
            }
        }

        return { action: 'place', node: bestNode };
    }

    /**
     * Movement Phase Decision
     */
    getBestMovement(board, difficulty) {
        const aiTokens = this.game.getSelectableTokens(this.aiPlayer, board);
        const validMovesList = [];

        for (const fromNode of aiTokens) {
            const dests = this.game.getValidMoves(fromNode, board);
            for (const toNode of dests) {
                validMovesList.push({ from: fromNode, to: toNode });
            }
        }

        if (validMovesList.length === 0) return null; // No moves available

        // Easy difficulty: random move 40% of time
        if (difficulty === 'easy' && Math.random() < 0.4) {
            const randMove = validMovesList[Math.floor(Math.random() * validMovesList.length)];
            return { action: 'move', from: randMove.from, to: randMove.to };
        }

        // 1. Instant win move
        for (const move of validMovesList) {
            const testBoard = [...board];
            testBoard[move.from] = null;
            testBoard[move.to] = this.aiPlayer;
            if (this.game.checkWin(testBoard, this.aiPlayer)) {
                return { action: 'move', from: move.from, to: move.to };
            }
        }

        // 2. Block Human instant win on next turn if human can move there
        const humanPlayer = this.aiPlayer === 1 ? 2 : 1;
        const humanTokens = this.game.getSelectableTokens(humanPlayer, board);

        for (const hFrom of humanTokens) {
            const hDests = this.game.getValidMoves(hFrom, board);
            for (const hTo of hDests) {
                const testBoard = [...board];
                testBoard[hFrom] = null;
                testBoard[hTo] = humanPlayer;
                if (this.game.checkWin(testBoard, humanPlayer)) {
                    // Human has a winning move! Check if AI can move to block hTo
                    for (const aiMove of validMovesList) {
                        if (aiMove.to === hTo) {
                            return { action: 'move', from: aiMove.from, to: aiMove.to };
                        }
                    }
                }
            }
        }

        // 3. Minimax Evaluation
        let bestScore = -Infinity;
        let bestMove = validMovesList[0];
        const searchDepth = difficulty === 'hard' ? 5 : 3;

        for (const move of validMovesList) {
            const testBoard = [...board];
            testBoard[move.from] = null;
            testBoard[move.to] = this.aiPlayer;

            const score = this.minimaxMovement(testBoard, searchDepth, false, -Infinity, Infinity);
            if (score > bestScore) {
                bestScore = score;
                bestMove = move;
            }
        }

        return { action: 'move', from: bestMove.from, to: bestMove.to };
    }

    /**
     * Minimax for Placement Phase
     */
    minimaxPlacement(board, depth, isMaximizing, alpha, beta) {
        const aiWin = this.game.checkWin(board, this.aiPlayer);
        const humanPlayer = this.aiPlayer === 1 ? 2 : 1;
        const humanWin = this.game.checkWin(board, humanPlayer);

        if (aiWin) return 1000 + depth;
        if (humanWin) return -1000 - depth;
        if (depth === 0) return this.evaluateBoard(board);

        const emptyNodes = [];
        for (let i = 0; i < 9; i++) if (board[i] === null) emptyNodes.push(i);
        if (emptyNodes.length === 0) return this.evaluateBoard(board);

        if (isMaximizing) {
            let maxEval = -Infinity;
            for (const node of emptyNodes) {
                const nextBoard = [...board];
                nextBoard[node] = this.aiPlayer;
                const score = this.minimaxPlacement(nextBoard, depth - 1, false, alpha, beta);
                maxEval = Math.max(maxEval, score);
                alpha = Math.max(alpha, score);
                if (beta <= alpha) break;
            }
            return maxEval;
        } else {
            let minEval = Infinity;
            for (const node of emptyNodes) {
                const nextBoard = [...board];
                nextBoard[node] = humanPlayer;
                const score = this.minimaxPlacement(nextBoard, depth - 1, true, alpha, beta);
                minEval = Math.min(minEval, score);
                beta = Math.min(beta, score);
                if (beta <= alpha) break;
            }
            return minEval;
        }
    }

    /**
     * Minimax for Movement Phase
     */
    minimaxMovement(board, depth, isMaximizing, alpha, beta) {
        const humanPlayer = this.aiPlayer === 1 ? 2 : 1;
        const aiWin = this.game.checkWin(board, this.aiPlayer);
        const humanWin = this.game.checkWin(board, humanPlayer);

        if (aiWin) return 10000 + depth;
        if (humanWin) return -10000 - depth;
        if (depth === 0) return this.evaluateBoard(board);

        const playerToMove = isMaximizing ? this.aiPlayer : humanPlayer;
        const tokens = this.game.getSelectableTokens(playerToMove, board);

        const moves = [];
        for (const from of tokens) {
            const dests = this.game.getValidMoves(from, board);
            for (const to of dests) {
                moves.push({ from, to });
            }
        }

        if (moves.length === 0) return this.evaluateBoard(board);

        if (isMaximizing) {
            let maxEval = -Infinity;
            for (const m of moves) {
                const nextBoard = [...board];
                nextBoard[m.from] = null;
                nextBoard[m.to] = this.aiPlayer;
                const score = this.minimaxMovement(nextBoard, depth - 1, false, alpha, beta);
                maxEval = Math.max(maxEval, score);
                alpha = Math.max(alpha, score);
                if (beta <= alpha) break;
            }
            return maxEval;
        } else {
            let minEval = Infinity;
            for (const m of moves) {
                const nextBoard = [...board];
                nextBoard[m.from] = null;
                nextBoard[m.to] = humanPlayer;
                const score = this.minimaxMovement(nextBoard, depth - 1, true, alpha, beta);
                minEval = Math.min(minEval, score);
                beta = Math.min(beta, score);
                if (beta <= alpha) break;
            }
            return minEval;
        }
    }

    /**
     * Heuristic Board Evaluator
     */
    evaluateBoard(board) {
        const humanPlayer = this.aiPlayer === 1 ? 2 : 1;
        let score = 0;

        // Center control evaluation
        if (board[4] === this.aiPlayer) score += 300;
        else if (board[4] === humanPlayer) score -= 300;

        // Lines threat score
        for (const line of this.game.WINNING_LINES) {
            const [a, b, c] = line;
            const values = [board[a], board[b], board[c]];
            
            const aiCount = values.filter(v => v === this.aiPlayer).length;
            const humanCount = values.filter(v => v === humanPlayer).length;

            if (aiCount === 2 && humanCount === 0) score += 200; // AI 2-in-a-row threat
            if (humanCount === 2 && aiCount === 0) score -= 350; // Human 2-in-a-row threat (higher weight to block)
            if (aiCount === 1 && humanCount === 0) score += 30;
            if (humanCount === 1 && aiCount === 0) score -= 30;
        }

        // Mobility (number of valid moves available)
        const aiMobility = this.game.getSelectableTokens(this.aiPlayer, board)
            .reduce((sum, node) => sum + this.game.getValidMoves(node, board).length, 0);
        const humanMobility = this.game.getSelectableTokens(humanPlayer, board)
            .reduce((sum, node) => sum + this.game.getValidMoves(node, board).length, 0);

        score += aiMobility * 20;
        score -= humanMobility * 20;

        return score;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AIEngine;
} else {
    window.AIEngine = AIEngine;
}
