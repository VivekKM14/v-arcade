/**
 * App - Main Controller & Event Listener Glue
 * Connects GameEngine, AIEngine, SoundEngine, ParticleEngine, and UIManager.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Instantiate Core Modules
    const game = new GameEngine();
    const ai = new AIEngine(game);
    const audio = new SoundEngine();
    const particles = new ParticleEngine('confettiCanvas');
    const ui = new UIManager();

    // App State Variables
    let gameMode = 'pvp';        // 'pvp' or 'ai'
    let aiDifficulty = 'medium'; // 'easy', 'medium', 'hard'
    let aiPlayer = 2;            // AI plays as Player 2
    let stats = {
        totalGames: 0,
        p1Wins: 0,
        p2Wins: 0
    };
    let moveCounter = 0;

    const NODE_NAMES = [
        'Top-Left', 'Top-Center', 'Top-Right',
        'Middle-Left', 'Center', 'Middle-Right',
        'Bottom-Left', 'Bottom-Center', 'Bottom-Right'
    ];

    // Pointer Drag-and-Drop Variables
    let dragTokenEl = null;
    let dragStartNode = null;
    let isPointerDragging = false;

    // --------------------------------------------------------------------------
    // Landing Screen Main Menu Events
    // --------------------------------------------------------------------------
    document.getElementById('startPvPBtn').addEventListener('click', () => {
        audio.playClickSound();
        setGameMode('pvp');
        ui.hideLandingScreen();
    });

    document.getElementById('startAIBtn').addEventListener('click', () => {
        audio.playClickSound();
        setGameMode('ai');
        ui.hideLandingScreen();
    });

    document.getElementById('landingRulesBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.showRulesModal();
    });

    document.getElementById('landingThemeSelect').addEventListener('change', (e) => {
        const theme = e.target.value;
        document.documentElement.setAttribute('data-theme', theme);
        document.getElementById('themeSelect').value = theme;
        audio.playClickSound();
    });

    document.getElementById('homeBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.showLandingScreen();
    });

    // --------------------------------------------------------------------------
    // Board Interaction & Event Delegation (Click-to-Move + Drag-and-Drop)
    // --------------------------------------------------------------------------

    ui.boardWrapper.addEventListener('click', (e) => {
        if (isPointerDragging) return;

        const targetEl = e.target.closest('[data-index], [data-node]');
        if (!targetEl) return;

        const indexAttr = targetEl.getAttribute('data-index') || targetEl.getAttribute('data-node');
        const nodeIndex = parseInt(indexAttr, 10);

        if (!isNaN(nodeIndex)) {
            handleUserNodeAction(nodeIndex);
        }
    });

    ui.boardWrapper.addEventListener('pointerdown', (e) => {
        const tokenEl = e.target.closest('.token-piece');
        if (!tokenEl || game.isLocked || game.winner) return;

        const nodeIndex = parseInt(tokenEl.getAttribute('data-node'), 10);
        const player = parseInt(tokenEl.getAttribute('data-player'), 10);

        if (game.phase === 'movement' && player === game.currentPlayer) {
            if (gameMode === 'ai' && game.currentPlayer === aiPlayer) return;

            dragTokenEl = tokenEl;
            dragStartNode = nodeIndex;
            isPointerDragging = false;

            dragTokenEl.classList.add('dragging');

            if (game.selectedNode !== nodeIndex) {
                game.handleNodeClick(nodeIndex);
                ui.render(game.getState());
            }

            try {
                tokenEl.setPointerCapture(e.pointerId);
            } catch (err) {}
        }
    });

    ui.boardWrapper.addEventListener('pointermove', (e) => {
        if (!dragTokenEl) return;

        isPointerDragging = true;
        const rect = ui.boardWrapper.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        dragTokenEl.style.left = `${x}px`;
        dragTokenEl.style.top = `${y}px`;
    });

    ui.boardWrapper.addEventListener('pointerup', (e) => {
        if (!dragTokenEl) return;

        dragTokenEl.classList.remove('dragging');

        if (isPointerDragging) {
            const targetNode = ui.getNearestNodeFromPixel(e.clientX, e.clientY);

            if (targetNode !== null && targetNode !== dragStartNode) {
                handleUserNodeAction(targetNode);
            } else {
                ui.render(game.getState());
            }
        }

        setTimeout(() => {
            isPointerDragging = false;
        }, 50);

        dragTokenEl = null;
        dragStartNode = null;
    });

    /**
     * User Node Action Handler
     */
    function handleUserNodeAction(nodeIndex) {
        if (game.isLocked || game.winner) return;
        if (gameMode === 'ai' && game.currentPlayer === aiPlayer) return;

        const result = game.handleNodeClick(nodeIndex);
        if (!result) return;

        processActionResult(result);
    }

    /**
     * Process Result Object returned from Game Engine
     */
    function processActionResult(result) {
        moveCounter++;

        if (result.action === 'placed') {
            audio.playPlaceSound(result.player);
            ui.addLogEntry(`P${result.player} placed token at ${NODE_NAMES[result.node]}`, result.player, moveCounter);
            ui.render(game.getState());
            checkAITurn();
        } 
        else if (result.action === 'select') {
            if (result.selectedNode !== null) {
                audio.playSelectSound();
            }
            ui.render(game.getState());
        } 
        else if (result.action === 'moved') {
            audio.playSlideSound();
            ui.addLogEntry(`P${result.player} moved token from ${NODE_NAMES[result.from]} to ${NODE_NAMES[result.to]}`, result.player, moveCounter);
            ui.render(game.getState());
            checkAITurn();
        } 
        else if (result.action === 'win') {
            handleWinSequence(result);
        }
    }

    /**
     * Handle Win Sequence (Visual FX, Audio Fanfare, Stats Update, Win Modal)
     */
    function handleWinSequence(winResult) {
        const winner = winResult.player;
        const winnerName = (gameMode === 'ai' && winner === aiPlayer) ? 'AI Opponent' : `Player ${winner}`;

        if (winResult.from !== undefined) {
            audio.playSlideSound();
            ui.addLogEntry(`P${winner} moved to ${NODE_NAMES[winResult.to]} and ALIGNED 3 IN A ROW!`, winner, moveCounter);
        } else {
            audio.playPlaceSound(winner);
            ui.addLogEntry(`P${winner} placed at ${NODE_NAMES[winResult.node]} and ALIGNED 3 IN A ROW!`, winner, moveCounter);
        }

        ui.render(game.getState());
        ui.renderWinningRay(winResult.line);

        stats.totalGames++;
        if (winner === 1) stats.p1Wins++;
        else stats.p2Wins++;
        ui.updateStats(stats.totalGames, stats.p1Wins, stats.p2Wins);

        setTimeout(() => {
            audio.playWinSound();
            particles.triggerWinConfetti();
            ui.showWinModal(winner, winnerName);
        }, 300);
    }

    /**
     * Trigger AI Turn if in vs AI mode
     */
    function checkAITurn() {
        if (gameMode !== 'ai' || game.winner || game.currentPlayer !== aiPlayer) return;

        game.isLocked = true;

        setTimeout(() => {
            const aiDecision = ai.getBestMove(aiDifficulty);

            if (!aiDecision) {
                game.isLocked = false;
                return;
            }

            if (aiDecision.action === 'place') {
                const res = game.placeToken(aiDecision.node);
                if (res) {
                    processActionResult(res);
                }
            } else if (aiDecision.action === 'move') {
                const res = game.moveToken(aiDecision.from, aiDecision.to);
                if (res) {
                    processActionResult(res);
                }
            }

            game.isLocked = false;
        }, 500);
    }

    // --------------------------------------------------------------------------
    // Control Toolbar Event Listeners
    // --------------------------------------------------------------------------

    document.getElementById('modePvP').addEventListener('click', () => {
        setGameMode('pvp');
    });

    document.getElementById('modeAI').addEventListener('click', () => {
        setGameMode('ai');
    });

    function setGameMode(mode) {
        audio.playClickSound();
        gameMode = mode;

        document.getElementById('modePvP').classList.toggle('active', mode === 'pvp');
        document.getElementById('modeAI').classList.toggle('active', mode === 'ai');
        document.getElementById('aiDifficultyGroup').classList.toggle('hidden', mode !== 'ai');

        document.getElementById('p2Name').textContent = mode === 'ai' ? 'AI Opponent' : 'Player 2';
        resetGame();
    }

    document.getElementById('difficultySelect').addEventListener('change', (e) => {
        aiDifficulty = e.target.value;
        audio.playClickSound();
    });

    document.getElementById('themeSelect').addEventListener('change', (e) => {
        const theme = e.target.value;
        document.documentElement.setAttribute('data-theme', theme);
        document.getElementById('landingThemeSelect').value = theme;
        audio.playClickSound();
    });

    document.getElementById('soundBtn').addEventListener('click', () => {
        const isMuted = audio.toggleMute();
        document.getElementById('soundBtn').querySelector('.icon').textContent = isMuted ? '🔇' : '🔊';
    });

    document.getElementById('undoBtn').addEventListener('click', () => {
        if (game.isLocked || game.winner) return;

        audio.playClickSound();

        if (gameMode === 'ai') {
            game.undo();
            game.undo();
        } else {
            game.undo();
        }

        ui.renderWinningRay(null);
        ui.render(game.getState());
        ui.addLogEntry('Move undone', game.currentPlayer, moveCounter);
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        audio.playClickSound();
        resetGame();
    });

    function resetGame() {
        game.reset();
        moveCounter = 0;
        ui.renderWinningRay(null);
        ui.clearLog();
        ui.render(game.getState());
        ui.hideWinModal();
    }

    // Modal Events
    document.getElementById('modalPlayAgainBtn').addEventListener('click', () => {
        audio.playClickSound();
        resetGame();
    });

    document.getElementById('modalCloseBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.hideWinModal();
    });

    document.getElementById('rulesBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.showRulesModal();
    });

    document.getElementById('rulesCloseBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.hideRulesModal();
    });

    document.getElementById('rulesGotItBtn').addEventListener('click', () => {
        audio.playClickSound();
        ui.hideRulesModal();
    });

    // Initial load: Show Landing Screen
    ui.showLandingScreen();
    ui.render(game.getState());
});
