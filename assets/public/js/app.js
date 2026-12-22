/**
 * App - Main Controller & Event Listener Glue
 * Connects Alignment, Bottleneck Race, Sound Engine, Particles, and UI Manager.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Instantiate Core Modules
    const alignmentGame = new GameEngine();
    const bottleneckGame = new BottleneckRaceEngine(4);
    const ai = new AIEngine(alignmentGame);
    const audio = new SoundEngine();
    const particles = new ParticleEngine('confettiCanvas');
    const ui = new UIManager();

    // App State Variables
    let activeGame = 'alignment'; // 'alignment' or 'bottleneck'
    let gameMode = 'pvp';        // 'pvp' or 'ai'
    let aiDifficulty = 'medium'; // 'easy', 'medium', 'hard'
    let moveCounter = 0;
    let currentValidBottleneckMoves = [];
    let isAlignmentStarted = true;

    // --------------------------------------------------------------------------
    // Theme Switcher Sync Handler
    // --------------------------------------------------------------------------
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        const landingSelect = document.getElementById('landingThemeSelect');
        const headerSelect = document.getElementById('themeSelect');
        if (landingSelect) landingSelect.value = theme;
        if (headerSelect) headerSelect.value = theme;
        audio.playClickSound();

        if (activeGame === 'alignment') {
            ui.render(alignmentGame.getState(), true);
        } else {
            ui.renderBottleneckBoard(bottleneckGame.getState(), currentValidBottleneckMoves);
        }
    }

    const landingThemeSelect = document.getElementById('landingThemeSelect');
    if (landingThemeSelect) {
        landingThemeSelect.addEventListener('change', (e) => applyTheme(e.target.value));
    }

    const headerThemeSelect = document.getElementById('themeSelect');
    if (headerThemeSelect) {
        headerThemeSelect.addEventListener('change', (e) => applyTheme(e.target.value));
    }

    // Universal Fast Action Handler for Landing & Menu Buttons (Click & Touch)
    const bindMenuAction = (elementId, callback) => {
        const el = document.getElementById(elementId);
        if (!el) return;

        let lastTrigger = 0;
        el.addEventListener('click', (e) => {
            const now = Date.now();
            if (now - lastTrigger < 300) return;
            lastTrigger = now;
            try { audio.playClickSound(); } catch (_) {}
            callback(e);
        });
    };

    function startAlignmentMatch() {
        isAlignmentStarted = true;
        audio.playClickSound();
        ui.render(alignmentGame.getState(), true);
        if (gameMode === 'ai' && alignmentGame.currentPlayer === 2) {
            checkAlignmentAITurn();
        }
    }

    bindMenuAction('startPlayActionBtn', startAlignmentMatch);

    // Landing Screen Game Selection Cards Handlers
    // --------------------------------------------------------------------------
    bindMenuAction('startAlignmentPvP', () => {
        activeGame = 'alignment';
        gameMode = 'pvp';
        isAlignmentStarted = true;
        ui.showAlignmentView('pvp');
        ui.hideLandingScreen();
        alignmentGame.reset();
        ui.render(alignmentGame.getState(), true);
    });

    bindMenuAction('startAlignmentAI', () => {
        activeGame = 'alignment';
        gameMode = 'ai';
        isAlignmentStarted = true;
        ui.showAlignmentView('ai');
        ui.hideLandingScreen();
        alignmentGame.reset();
        ui.render(alignmentGame.getState(), true);
        if (alignmentGame.currentPlayer === 2) {
            checkAlignmentAITurn();
        }
    });

    bindMenuAction('startBottleneckPvP', () => {
        activeGame = 'bottleneck';
        gameMode = 'pvp';
        const numPlayers = parseInt(document.getElementById('bottleneckPlayerCount')?.value || '4', 10) || 4;
        bottleneckGame.reset(numPlayers);
        currentValidBottleneckMoves = [];
        ui.showBottleneckView('pvp');
        ui.hideLandingScreen();
        ui.renderBottleneckBoard(bottleneckGame.getState(), []);
    });

    bindMenuAction('startBottleneckAI', () => {
        activeGame = 'bottleneck';
        gameMode = 'ai';
        const numPlayers = parseInt(document.getElementById('bottleneckPlayerCount')?.value || '4', 10) || 4;
        bottleneckGame.reset(numPlayers);
        currentValidBottleneckMoves = [];
        ui.showBottleneckView('ai');
        ui.hideLandingScreen();
        ui.renderBottleneckBoard(bottleneckGame.getState(), []);
    });

    bindMenuAction('startLudoPvP', () => {
        activeGame = 'ludo';
        gameMode = 'pvp';
        isLudoBusy = false;
        const rawVal = document.getElementById('ludoPlayerCount')?.value || '4';
        const numPlayers = rawVal === '2v2' ? '2v2' : parseInt(rawVal, 10);
        window.ludoEngine.resetGame(numPlayers, false);
        ui.showLudoView('pvp');
        ui.hideLandingScreen();
        ui.renderLudoBoard(window.ludoEngine, (pid, tokenId) => handleLudoTokenClick(pid, tokenId));
    });

    bindMenuAction('startLudoAI', () => {
        activeGame = 'ludo';
        gameMode = 'ai';
        isLudoBusy = false;
        const rawVal = document.getElementById('ludoPlayerCount')?.value || '4';
        const numPlayers = rawVal === '2v2' ? '2v2' : parseInt(rawVal, 10);
        window.ludoEngine.resetGame(numPlayers, true);
        ui.showLudoView('ai');
        ui.hideLandingScreen();
        ui.renderLudoBoard(window.ludoEngine, (pid, tokenId) => handleLudoTokenClick(pid, tokenId));
    });

    let isLudoBusy = false;

    // Helper: Perform Physical 3D Dice Rolling Animation
    function animateLudoDiceRoll(pid, onRollComplete) {
        if (isLudoBusy) return;
        isLudoBusy = true;

        const engine = window.ludoEngine;
        if (!engine) { isLudoBusy = false; return; }

        const diceBtn = document.getElementById(`ludoDiceBtn_${pid}`);
        const diceVal = document.getElementById(`ludoDiceVal_${pid}`);
        const diceIcons = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

        // 1. Calculate true deterministic result FIRST
        const rollRes = engine.rollDice();
        const finalValue = engine.diceValue;

        if (diceBtn) {
            diceBtn.classList.add('rolling-3d-dice');
            diceBtn.style.pointerEvents = 'none';
        }

        // 2. Play smooth tumbling rolling sequence (600ms) with single start audio
        try { audio.playDiceRoll(); } catch (_) {}
        let rollCounter = 0;
        const rollInterval = setInterval(() => {
            rollCounter++;
            const randomFace = Math.floor(Math.random() * 6) + 1;
            if (diceVal) diceVal.textContent = diceIcons[randomFace];
        }, 75);

        setTimeout(() => {
            clearInterval(rollInterval);
            if (diceBtn) diceBtn.classList.remove('rolling-3d-dice');

            // 3. Stop on actual result with landing bounce & sound
            if (diceVal) diceVal.textContent = diceIcons[finalValue] || finalValue;
            if (diceBtn) {
                diceBtn.classList.add('dice-landed-bounce');
                setTimeout(() => diceBtn.classList.remove('dice-landed-bounce'), 300);
            }
            try { audio.playDiceLanding(); } catch (_) {}

            ui.renderLudoBoard(engine, (p, tokenId) => handleLudoTokenClick(p, tokenId));

            const legal = engine.getLegalMoves();
            if (legal.length === 0) {
                // No legal moves -> Auto pass turn after 900ms
                setTimeout(() => {
                    engine.nextTurn();
                    ui.renderLudoBoard(engine, (p, tokenId) => handleLudoTokenClick(p, tokenId));
                    isLudoBusy = false;
                    checkLudoAITurn();
                }, 900);
            } else {
                isLudoBusy = false;
                if (onRollComplete) onRollComplete(legal);
            }
        }, 750);
    }

    // Helper: Cell-by-Cell Token Movement Animation
    function animateLudoTokenMoveStepByStep(pid, tokenId, onMoveFinished) {
        if (isLudoBusy) return;
        isLudoBusy = true;

        const engine = window.ludoEngine;
        if (!engine || !engine.tokens[pid]) { isLudoBusy = false; return; }

        const token = engine.tokens[pid][tokenId];
        const diceVal = engine.diceValue;
        const startStep = token.step;

        // Play selection click & haptic
        try { audio.playClickSound(); } catch (_) {}

        // Case A: Token leaving Base (step 0 -> 1)
        if (startStep === 0 && diceVal === 6) {
            try { audio.playBaseExitSound(); } catch (_) {}
            const res = engine.moveToken(tokenId);
            ui.renderLudoBoard(engine, (p, tId) => handleLudoTokenClick(p, tId));
            
            setTimeout(() => {
                handleMovePostEffects(res);
                isLudoBusy = false;
                if (onMoveFinished) onMoveFinished();
            }, 300);
            return;
        }

        // Case B: Cell-by-cell step progression along track/home stretch
        let stepsToTake = diceVal;
        let currentStep = startStep;
        let stepCount = 0;

        const stepInterval = setInterval(() => {
            stepCount++;
            currentStep++;

            // Temporarily update token step position for visual cell-by-cell animation
            token.step = currentStep;
            ui.renderLudoBoard(engine, (p, tId) => handleLudoTokenClick(p, tId));
            try { audio.playStepSound(stepCount); } catch (_) {}

            if (stepCount >= stepsToTake || currentStep >= 57) {
                clearInterval(stepInterval);

                // Restore original step before engine execution
                token.step = startStep;
                const res = engine.moveToken(tokenId);
                ui.renderLudoBoard(engine, (p, tId) => handleLudoTokenClick(p, tId));

                setTimeout(() => {
                    handleMovePostEffects(res, currentStep);
                    isLudoBusy = false;
                    if (onMoveFinished) onMoveFinished();
                }, 180);
            }
        }, 250); // 250ms per cell hop (relaxed, clear, smooth token movement speed)
    }

    function handleMovePostEffects(res, targetStep) {
        if (!res) return;
        const engine = window.ludoEngine;

        if (res.capturedToken) {
            try { audio.playCaptureSound(); } catch (_) {}
        } else if (res.targetStep === 57) {
            try { audio.playGoalSound(); } catch (_) {}
        } else if (engine && engine.SAFE_TRACK_INDICES.includes(engine.getTokenTrackIndex(res.pid, res.targetStep))) {
            try { audio.playSafeCellSound(); } catch (_) {}
        }

        if (res.winner) {
            try { audio.playVictorySound(); } catch (_) {}
            try { particles.triggerWinConfetti(); } catch (_) {}
            const winnerText = typeof res.winner === 'string' ? res.winner : `Player ${res.winner}`;
            ui.showWinModal(res.winner, winnerText);
        }
    }

    // Bind 4 corner dice buttons for Ludo
    [1, 2, 3, 4].forEach(pid => {
        const diceBtn = document.getElementById(`ludoDiceBtn_${pid}`);
        if (diceBtn) {
            diceBtn.addEventListener('click', () => {
                if (activeGame !== 'ludo' || !window.ludoEngine || isLudoBusy) return;
                const engine = window.ludoEngine;
                if (engine.getCurrentPlayerId() !== pid) return;
                if (engine.diceRolled || engine.isMoving || engine.winner || engine.isCurrentPlayerAI()) return;

                animateLudoDiceRoll(pid, (legalMoves) => {
                    if (legalMoves.length === 1 && engine.isCurrentPlayerAI()) {
                        setTimeout(() => {
                            handleLudoTokenClick(pid, legalMoves[0]);
                        }, 500);
                    } else {
                        checkLudoAITurn();
                    }
                });
            });
        }
    });

    function handleLudoTokenClick(pid, tokenId) {
        if (activeGame !== 'ludo' || !window.ludoEngine || isLudoBusy) return;
        const engine = window.ludoEngine;
        const currPid = engine.getCurrentPlayerId();
        const movePid = engine.getActiveMovementPlayerId(currPid);
        if (pid !== currPid && pid !== movePid) return;

        animateLudoTokenMoveStepByStep(currPid, tokenId, () => {
            checkLudoAITurn();
        });
    }

    function chooseBestLudoAIMove(currPid, legalMoves) {
        const engine = window.ludoEngine;
        if (!engine || !legalMoves || legalMoves.length === 0) return null;

        const movePid = engine.getActiveMovementPlayerId(currPid);
        const diceVal = engine.diceValue;

        // Priority 1: CAPTURE/HIT OPPONENT (MUST HIT OPPONENT IF POSSIBLE)
        for (const tId of legalMoves) {
            const token = engine.tokens[movePid][tId];
            const targetStep = (token.step === 0) ? 1 : token.step + diceVal;
            const landTrackIndex = engine.getTokenTrackIndex(movePid, targetStep);

            if (landTrackIndex !== null && !engine.SAFE_TRACK_INDICES.includes(landTrackIndex)) {
                for (const oppId of engine.activePlayerIds) {
                    if (oppId === movePid) continue;
                    if (engine.isTeamMode && engine.teamMap[oppId] === engine.teamMap[movePid]) continue;

                    for (const oppToken of engine.tokens[oppId]) {
                        if (engine.getTokenTrackIndex(oppId, oppToken.step) === landTrackIndex) {
                            return tId; // Hit opponent!
                        }
                    }
                }
            }
        }

        // Priority 2: REACH GOAL
        for (const tId of legalMoves) {
            const token = engine.tokens[movePid][tId];
            if (token.step + diceVal === 57) {
                return tId;
            }
        }

        // Priority 3: EXIT BASE (on 6)
        if (diceVal === 6) {
            const baseToken = legalMoves.find(tId => engine.tokens[movePid][tId].step === 0);
            if (baseToken !== undefined) return baseToken;
        }

        // Priority 4: ADVANCE FURTHEST TOKEN
        let bestToken = legalMoves[0];
        let maxStep = -1;
        for (const tId of legalMoves) {
            const token = engine.tokens[movePid][tId];
            if (token.step > maxStep) {
                maxStep = token.step;
                bestToken = tId;
            }
        }
        return bestToken;
    }

    function checkLudoAITurn() {
        if (activeGame !== 'ludo' || !window.ludoEngine || isLudoBusy) return;
        const engine = window.ludoEngine;
        if (engine.winner || !engine.isCurrentPlayerAI()) return;

        setTimeout(() => {
            if (isLudoBusy || !engine.isCurrentPlayerAI()) return;
            const currPid = engine.getCurrentPlayerId();

            if (!engine.diceRolled) {
                animateLudoDiceRoll(currPid, (legalMoves) => {
                    if (legalMoves.length > 0) {
                        setTimeout(() => {
                            const chosenToken = chooseBestLudoAIMove(currPid, legalMoves);
                            if (chosenToken !== null) {
                                handleLudoTokenClick(currPid, chosenToken);
                            }
                        }, 500);
                    }
                });
            }
        }, 600);
    }

    bindMenuAction('landingRulesBtn', () => ui.showRulesModal());

    // --------------------------------------------------------------------------
    // V-Arcade Player Name Save Handler & Local Storage
    // --------------------------------------------------------------------------
    const playerNameInput = document.getElementById('playerNameInput');
    const saveNameBtn = document.getElementById('saveNameBtn');

    function applyPlayerName(name) {
        const trimmed = (name || '').trim() || 'Vivek';
        const p1NameEl = document.getElementById('p1Name');
        if (p1NameEl) p1NameEl.textContent = trimmed;
        if (playerNameInput) playerNameInput.value = trimmed;
        try { localStorage.setItem('savedPlayerName', trimmed); } catch (_) {}
    }

    const savedName = (function() {
        try { return localStorage.getItem('savedPlayerName'); } catch (_) { return null; }
    })() || 'Vivek';
    applyPlayerName(savedName);

    if (saveNameBtn) {
        saveNameBtn.addEventListener('click', () => {
            const newName = playerNameInput ? playerNameInput.value : 'Vivek';
            applyPlayerName(newName);
            try { audio.playClickSound(); } catch (_) {}
            if (saveNameBtn) {
                saveNameBtn.textContent = 'SAVED!';
                setTimeout(() => { saveNameBtn.textContent = 'SAVE'; }, 1500);
            }
        });
    }

    // --------------------------------------------------------------------------
    // V-Arcade Horizontal Peeking Slider Controller
    // --------------------------------------------------------------------------
    const arcadeSlider = document.getElementById('arcadeSlider');
    const arcadeCards = document.querySelectorAll('.arcade-card');
    const sliderDots = document.querySelectorAll('.slider-dot');
    let currentArcadeIndex = 0;

    function updateArcadeActiveCard(index) {
        currentArcadeIndex = index;
        arcadeCards.forEach((card, i) => {
            card.classList.toggle('active', i === index);
        });
        sliderDots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    }

    if (arcadeSlider) {
        arcadeSlider.addEventListener('scroll', () => {
            const sliderCenter = arcadeSlider.scrollLeft + arcadeSlider.clientWidth / 2;
            let closestIndex = 0;
            let minDistance = Infinity;

            arcadeCards.forEach((card, i) => {
                const cardCenter = card.offsetLeft + card.clientWidth / 2;
                const distance = Math.abs(sliderCenter - cardCenter);
                if (distance < minDistance) {
                    minDistance = distance;
                    closestIndex = i;
                }
            });

            if (closestIndex !== currentArcadeIndex) {
                updateArcadeActiveCard(closestIndex);
            }
        }, { passive: true });
    }

    // Connect interactive carousel dots
    sliderDots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            if (arcadeCards[i] && arcadeSlider) {
                arcadeCards[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                updateArcadeActiveCard(i);
            }
        });
    });

    // Clicking an inactive card centers it smoothly
    arcadeCards.forEach((card, i) => {
        card.addEventListener('click', (e) => {
            if (!card.classList.contains('active') && !e.target.closest('button, select, input')) {
                card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                updateArcadeActiveCard(i);
            }
        });
    });

    bindMenuAction('homeBtn', () => returnToLandingScreen());

    const soundBtn = document.getElementById('soundBtn');
    if (soundBtn) {
        soundBtn.addEventListener('click', () => {
            const isMuted = audio.toggleMute();
            const iconSpan = soundBtn.querySelector('.icon');
            if (iconSpan) iconSpan.textContent = isMuted ? '🔇' : '🔊';
            soundBtn.setAttribute('title', isMuted ? 'Unmute Sound' : 'Mute Sound');
        });
    }

    // --------------------------------------------------------------------------
    // Alignment Board Interaction (Click & Touch Drag Sliding)
    // --------------------------------------------------------------------------
    let dragTokenEl = null;
    let dragStartNode = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let isPointerDragging = false;

    function getBoardNodeCoords() {
        const boardNodes = document.querySelectorAll('#alignmentGameView .board-node');
        const coords = {};
        const wrapperRect = ui.boardWrapper.getBoundingClientRect();
        boardNodes.forEach(nodeEl => {
            const index = parseInt(nodeEl.getAttribute('data-index'), 10);
            const rect = nodeEl.getBoundingClientRect();
            coords[index] = {
                index,
                x: rect.left + rect.width / 2 - wrapperRect.left,
                y: rect.top + rect.height / 2 - wrapperRect.top
            };
        });
        return { coords, wrapperRect };
    }

    // Pointer down to initiate tap selection or drag sliding
    ui.boardWrapper.addEventListener('pointerdown', (e) => {
        if (activeGame !== 'alignment' || !isAlignmentStarted || alignmentGame.isLocked || alignmentGame.winner) return;
        if (gameMode === 'ai' && alignmentGame.currentPlayer === 2) return;

        const tokenEl = e.target.closest('.token-piece');
        if (!tokenEl) return;

        const nodeAttr = tokenEl.getAttribute('data-node');
        const playerAttr = parseInt(tokenEl.getAttribute('data-player'), 10);
        const nodeIndex = parseInt(nodeAttr, 10);

        if (isNaN(nodeIndex) || playerAttr !== alignmentGame.currentPlayer) return;

        if (alignmentGame.phase === 'movement') {
            dragTokenEl = tokenEl;
            dragStartNode = nodeIndex;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            isPointerDragging = false;

            alignmentGame.selectedNode = nodeIndex;
            ui.render(alignmentGame.getState());
        }
    });

    ui.boardWrapper.addEventListener('pointermove', (e) => {
        if (!dragTokenEl || dragStartNode === null) return;

        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;

        if (Math.hypot(dx, dy) > 6) {
            isPointerDragging = true;
            dragTokenEl.classList.add('dragging');
            dragTokenEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.25)`;
        }
    });

    ui.boardWrapper.addEventListener('pointerup', (e) => {
        if (!dragTokenEl) return;

        const fromNode = dragStartNode;
        const wasDragging = isPointerDragging;
        const tokenEl = dragTokenEl;

        dragTokenEl = null;
        dragStartNode = null;
        isPointerDragging = false;

        tokenEl.classList.remove('dragging');
        tokenEl.style.transform = '';

        if (wasDragging) {
            const wrapperRect = ui.boardWrapper.getBoundingClientRect();
            const dropX = e.clientX - wrapperRect.left;
            const dropY = e.clientY - wrapperRect.top;

            const { coords } = getBoardNodeCoords();
            let closestNode = null;
            let minDistance = 75; // 75px radius threshold

            Object.values(coords).forEach(n => {
                const dist = Math.hypot(dropX - n.x, dropY - n.y);
                if (dist < minDistance) {
                    minDistance = dist;
                    closestNode = n.index;
                }
            });

            if (closestNode !== null && closestNode !== fromNode) {
                const validMoves = alignmentGame.getValidMoves(fromNode);
                if (validMoves.includes(closestNode)) {
                    const res = alignmentGame.moveToken(fromNode, closestNode);
                    alignmentGame.selectedNode = null;
                    if (res) processAlignmentResult(res);
                    return;
                }
            }
        }
    });

    ui.boardWrapper.addEventListener('pointercancel', () => {
        if (dragTokenEl) {
            dragTokenEl.classList.remove('dragging');
            dragTokenEl.style.transform = '';
            dragTokenEl = null;
            dragStartNode = null;
            isPointerDragging = false;
        }
    });

    // Tap/Click handler for Placement phase and tap-to-move in Movement phase
    if (ui.boardWrapper) {
        ui.boardWrapper.addEventListener('click', (e) => {
            if (activeGame !== 'alignment' || isPointerDragging) return;

            const targetEl = e.target.closest('[data-index], [data-node]');
            if (!targetEl) return;

            const indexAttr = targetEl.getAttribute('data-index') || targetEl.getAttribute('data-node');
            const nodeIndex = parseInt(indexAttr, 10);

            if (!isNaN(nodeIndex)) {
                handleUserNodeAction(nodeIndex);
            }
        });
    }

    function handleUserNodeAction(nodeIndex) {
        if (!isAlignmentStarted || alignmentGame.isLocked || alignmentGame.winner) return;
        if (gameMode === 'ai' && alignmentGame.currentPlayer === 2) return;

        const result = alignmentGame.handleNodeClick(nodeIndex);
        if (!result) return;

        processAlignmentResult(result);
    }

    function processAlignmentResult(result) {
        moveCounter++;

        if (result.action === 'placed') {
            audio.playPlaceSound(result.player);
            ui.render(alignmentGame.getState(), isAlignmentStarted);
            checkAlignmentAITurn();
        } else if (result.action === 'select') {
            if (result.selectedNode !== null) audio.playSelectSound();
            ui.render(alignmentGame.getState(), isAlignmentStarted);
        } else if (result.action === 'moved') {
            audio.playSlideSound();
            ui.render(alignmentGame.getState(), isAlignmentStarted);
            checkAlignmentAITurn();
        } else if (result.action === 'win') {
            handleAlignmentWin(result);
        }
    }

    let alignmentP1Wins = 0;
    let alignmentP2Wins = 0;

    function handleAlignmentWin(winResult) {
        const winner = winResult.player;
        const winnerName = (gameMode === 'ai' && winner === 2) ? 'AI Opponent' : `Player ${winner}`;

        if (winner === 1) {
            alignmentP1Wins++;
        } else if (winner === 2) {
            alignmentP2Wins++;
        }
        ui.updateAlignmentWinScores(alignmentP1Wins, alignmentP2Wins);

        ui.render(alignmentGame.getState(), isAlignmentStarted);
        if (winResult.line) {
            ui.renderWinningRay(winResult.line);
        }

        setTimeout(() => {
            audio.playWinSound();
            particles.triggerWinConfetti();
            const subMsg = winResult.reason === 'trapped' ? `${winnerName} wins! Opponent has no valid moves left!` : 'Congratulations on winning!';
            ui.showWinModal(winner, winnerName, subMsg);
        }, 300);
    }

    function checkAlignmentAITurn() {
        if (gameMode !== 'ai' || alignmentGame.winner || alignmentGame.currentPlayer !== 2) return;

        alignmentGame.isLocked = true;
        setTimeout(() => {
            const aiDecision = ai.getBestMove(aiDifficulty);
            if (!aiDecision) {
                alignmentGame.isLocked = false;
                return;
            }

            if (aiDecision.action === 'place') {
                const res = alignmentGame.placeToken(aiDecision.node);
                if (res) processAlignmentResult(res);
            } else if (aiDecision.action === 'move') {
                const res = alignmentGame.moveToken(aiDecision.from, aiDecision.to);
                if (res) processAlignmentResult(res);
            }

            alignmentGame.isLocked = false;
        }, 500);
    }

    // --------------------------------------------------------------------------
    // Bottleneck Race Event Listeners & Game Loop (4 Corner Player Dice Buttons)
    // --------------------------------------------------------------------------
    function handleBottleneckDiceRoll(pid) {
        if (activeGame !== 'bottleneck' || bottleneckGame.winner || bottleneckGame.diceRolledThisTurn || bottleneckGame.isLocked) return;
        if (bottleneckGame.currentPlayer !== pid) return;
        if (gameMode === 'ai' && pid !== 1) return;

        const activePlayer = bottleneckGame.currentPlayer;
        audio.playClickSound();
        const rollResult = bottleneckGame.rollDice();

        if (!rollResult) return;

        ui.animateDiceRoll(rollResult.roll, () => {
            currentValidBottleneckMoves = rollResult.validMoves;
            ui.renderBottleneckBoard(bottleneckGame.getState(), currentValidBottleneckMoves);

            if (!rollResult.hasValidMoves) {
                setTimeout(() => {
                    bottleneckGame.skipTurn();
                    currentValidBottleneckMoves = [];
                    ui.renderBottleneckBoard(bottleneckGame.getState(), []);
                    checkBottleneckAITurn();
                }, 1500);
            } else if (gameMode === 'ai' && bottleneckGame.currentPlayer !== 1) {
                checkBottleneckAITurn();
            }
        }, activePlayer);
    }

    bindMenuAction('rollDiceBtn', () => {
        if (activeGame !== 'bottleneck') return;
        handleBottleneckDiceRoll(bottleneckGame.currentPlayer);
    });

    [1, 2, 3, 4].forEach(pid => {
        bindMenuAction(`btDiceBtn_${pid}`, () => handleBottleneckDiceRoll(pid));
    });

    // Interactive Token Click Handler (Direct click on valid token pieces ONLY)
    const handleBottleneckBoardClick = (e) => {
        if (activeGame !== 'bottleneck' || !bottleneckGame.diceRolledThisTurn || bottleneckGame.winner || bottleneckGame.isLocked) return;
        if (gameMode === 'ai' && bottleneckGame.currentPlayer !== 1) return;

        const tokenEl = e.target.closest('.token-piece');
        if (tokenEl) {
            const player = parseInt(tokenEl.getAttribute('data-player'), 10);
            const tokenId = parseInt(tokenEl.getAttribute('data-token-id'), 10);

            if (player === bottleneckGame.currentPlayer && !isNaN(tokenId)) {
                const validMoves = bottleneckGame.getValidMovesForPlayer(player, bottleneckGame.currentRoll);
                const matchingMove = validMoves.find(m => m.tokenId === tokenId || (m.tokenIds && m.tokenIds.includes(tokenId)));

                if (matchingMove) {
                    executeBottleneckMove(matchingMove.tokenId, matchingMove.isPairMove);
                }
            }
        }
    };

    const btBoardWrapper = document.getElementById('bottleneckBoardWrapper');
    if (btBoardWrapper) {
        btBoardWrapper.addEventListener('click', handleBottleneckBoardClick);
    }

    function executeBottleneckMove(tokenId, isPairMove = false) {
        if (bottleneckGame.isLocked) return;

        const player = bottleneckGame.currentPlayer;
        const roll = bottleneckGame.currentRoll;

        const validMoves = bottleneckGame.getValidMovesForPlayer(player, roll);
        const moveInfo = validMoves.find(m => m.tokenId === tokenId && (!!m.isPairMove === !!isPairMove));

        if (!moveInfo) return;

        const fromStep = moveInfo.currentStep;

        bottleneckGame.isLocked = true;
        currentValidBottleneckMoves = [];
        ui.renderBottleneckBoard(bottleneckGame.getState(), []);

        ui.animateBottleneckStepByStepMove(
            player,
            tokenId,
            fromStep,
            roll,
            moveInfo,
            bottleneckGame.getState(),
            (stepIdx) => {
                audio.playStepSound(stepIdx);
            },
            () => {
                const result = bottleneckGame.moveToken(tokenId, isPairMove);
                bottleneckGame.isLocked = false;

                if (!result) return;

                if (result.justFinishedRank) {
                    audio.playWinSound();
                    particles.triggerWinConfetti();
                } else if (result.captured) {
                    audio.playWinSound();
                } else {
                    audio.playPlaceSound(player);
                }

                ui.renderBottleneckBoard(bottleneckGame.getState(), []);

                if (result.isGameOver) {
                    setTimeout(() => {
                        audio.playWinSound();
                        particles.triggerWinConfetti();
                        ui.showBottleneckLeaderboardModal(result.winners);
                    }, 500);
                } else {
                    checkBottleneckAITurn();
                }
            }
        );
    }

    function checkBottleneckAITurn() {
        if (gameMode !== 'ai' || bottleneckGame.winner || bottleneckGame.currentPlayer === 1) return;

        setTimeout(() => {
            if (bottleneckGame.isLocked) {
                checkBottleneckAITurn();
                return;
            }
            if (!bottleneckGame.diceRolledThisTurn) {
                const rollResult = bottleneckGame.rollDice();
                if (!rollResult) {
                    checkBottleneckAITurn();
                    return;
                }

                ui.animateDiceRoll(rollResult.roll, () => {
                    currentValidBottleneckMoves = rollResult.validMoves;
                    ui.renderBottleneckBoard(bottleneckGame.getState(), currentValidBottleneckMoves);

                    if (!rollResult.hasValidMoves) {
                        setTimeout(() => {
                            bottleneckGame.skipTurn();
                            currentValidBottleneckMoves = [];
                            ui.renderBottleneckBoard(bottleneckGame.getState(), []);
                            checkBottleneckAITurn();
                        }, 1200);
                    } else {
                        const aiMove = bottleneckGame.getAIBestMove(rollResult.validMoves);
                        if (aiMove) {
                            setTimeout(() => {
                                executeBottleneckMove(aiMove.tokenId);
                            }, 800);
                        }
                    }
                }, bottleneckGame.currentPlayer);
            }
        }, 600);
    }

    // --------------------------------------------------------------------------
    // Reset & Header Buttons
    // --------------------------------------------------------------------------
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            audio.playClickSound();
            alignmentGame.reset();
            ui.renderWinningRay(null);
            ui.render(alignmentGame.getState());
        });
    }

    // Comprehensive Central Return to Main Menu Flow
    function returnToLandingScreen() {
        ui.hideWinModal();
        ui.hideExitModal();
        ui.hideRulesModal();
        try { if (particles && particles.clear) particles.clear(); } catch (_) {}

        // 1. Cleanly Reset Alignment
        isAlignmentStarted = false;
        isPointerDragging = false;
        dragTokenEl = null;
        dragStartNode = null;
        if (alignmentGame) {
            alignmentGame.reset();
            ui.renderWinningRay(null);
        }

        // 2. Cleanly Reset Bottleneck
        currentValidBottleneckMoves = [];
        if (bottleneckGame) {
            const numPlayers = parseInt(document.getElementById('bottleneckPlayerCount')?.value || '4', 10) || bottleneckGame.numPlayers || 4;
            bottleneckGame.reset(numPlayers);
        }

        // 3. Cleanly Reset Ludo
        isLudoBusy = false;
        if (window.ludoEngine) {
            const rawVal = document.getElementById('ludoPlayerCount')?.value || '4';
            const numPlayers = rawVal === '2v2' ? '2v2' : parseInt(rawVal, 10);
            window.ludoEngine.resetGame(numPlayers, gameMode === 'ai');
        }

        // 4. Reveal Landing Hub
        ui.showLandingScreen();
    }

    // Comprehensive Play Again Flow for Active Game
    let lastPlayAgainTrigger = 0;
    function playAgainCurrentGame() {
        const now = Date.now();
        if (now - lastPlayAgainTrigger < 300) return;
        lastPlayAgainTrigger = now;

        ui.hideWinModal();
        ui.hideExitModal();
        try { if (particles && particles.clear) particles.clear(); } catch (_) {}

        isPointerDragging = false;
        dragTokenEl = null;
        dragStartNode = null;

        if (activeGame === 'alignment') {
            isAlignmentStarted = true;
            alignmentGame.reset();
            ui.renderWinningRay(null);
            ui.render(alignmentGame.getState(), true);
            if (gameMode === 'ai' && alignmentGame.currentPlayer === 2) {
                checkAlignmentAITurn();
            }
        } else if (activeGame === 'bottleneck') {
            const numPlayers = parseInt(document.getElementById('bottleneckPlayerCount')?.value || '4', 10) || bottleneckGame.numPlayers || 4;
            bottleneckGame.reset(numPlayers);
            currentValidBottleneckMoves = [];
            ui.renderBottleneckBoard(bottleneckGame.getState(), []);
        } else if (activeGame === 'ludo') {
            isLudoBusy = false;
            const rawVal = document.getElementById('ludoPlayerCount')?.value || '4';
            const numPlayers = rawVal === '2v2' ? '2v2' : parseInt(rawVal, 10);
            window.ludoEngine.resetGame(numPlayers, gameMode === 'ai');
            ui.renderLudoBoard(window.ludoEngine, (pid, tokenId) => handleLudoTokenClick(pid, tokenId));
        }
    }

    // Expose fail-safe global functions on window for inline HTML handlers and direct calls
    window.playAgainCurrentGame = playAgainCurrentGame;
    window.returnToLandingScreen = returnToLandingScreen;
    window.closeWinModal = () => {
        ui.hideWinModal();
        try { if (particles && particles.clear) particles.clear(); } catch (_) {}
    };
    window.closeRulesModal = () => {
        ui.hideRulesModal();
    };
    window.cancelExitApp = () => {
        ui.hideExitModal();
    };
    window.confirmExitApp = () => {
        ui.hideExitModal();
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
            try { window.Capacitor.Plugins.App.exitApp(); } catch (_) {}
        } else if (navigator.app && navigator.app.exitApp) {
            try { navigator.app.exitApp(); } catch (_) {}
        } else {
            ui.showLandingScreen();
        }
    };

    // Universal Fail-Safe Modal Action & Dismiss Handler
    const bindModalAction = (elementId, callback) => {
        const el = document.getElementById(elementId);
        if (!el) return;

        let lastTrigger = 0;
        const executeAction = (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            const now = Date.now();
            if (now - lastTrigger < 300) return;
            lastTrigger = now;

            try { audio.playClickSound(); } catch (_) {}
            callback(e);
        };

        el.addEventListener('click', executeAction);
        el.addEventListener('touchend', executeAction, { passive: true });
        el.addEventListener('pointerup', executeAction);
    };

    bindModalAction('modalPlayAgainBtn', () => playAgainCurrentGame());
    bindModalAction('modalHomeBtn', () => returnToLandingScreen());
    bindModalAction('modalCloseBtn', () => {
        ui.hideWinModal();
        try { if (particles && particles.clear) particles.clear(); } catch (_) {}
    });
    bindModalAction('rulesBtn', () => ui.showRulesModal(activeGame));
    bindModalAction('rulesCloseBtn', () => ui.hideRulesModal());
    bindModalAction('rulesGotItBtn', () => ui.hideRulesModal());

    // Dismiss modals when clicking on background backdrop
    [ui.winModal, ui.rulesModal, ui.exitModal].forEach(modal => {
        if (modal) {
            let lastModalClick = 0;
            const backdropHandler = (e) => {
                if (e.target === modal) {
                    const now = Date.now();
                    if (now - lastModalClick < 300) return;
                    lastModalClick = now;
                    try { audio.playClickSound(); } catch (_) {}
                    modal.classList.add('hidden');
                }
            };
            modal.addEventListener('click', backdropHandler);
        }
    });

    // --------------------------------------------------------------------------
    // Hardware Back Button & Exit Confirmation Modal Handler
    // --------------------------------------------------------------------------
    let lastBackPressTime = 0;
    function handleBackButton() {
        const now = Date.now();
        if (now - lastBackPressTime < 400) return;
        lastBackPressTime = now;

        if (ui.isRulesModalVisible()) {
            ui.hideRulesModal();
            return;
        }
        if (ui.isWinModalVisible()) {
            ui.hideWinModal();
            return;
        }
        if (ui.isExitModalVisible()) {
            ui.hideExitModal();
            return;
        }

        if (ui.landingScreen && !ui.landingScreen.classList.contains('hidden')) {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
                try { window.Capacitor.Plugins.App.exitApp(); } catch (_) {}
            } else if (navigator.app && navigator.app.exitApp) {
                try { navigator.app.exitApp(); } catch (_) {}
            }
            return;
        }

        ui.showExitModal();
    }

    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        try {
            window.Capacitor.Plugins.App.addListener('backButton', () => handleBackButton());
        } catch (_) {}
    }

    document.addEventListener('backbutton', (e) => {
        if (e && e.preventDefault) e.preventDefault();
        handleBackButton();
    }, false);

    bindModalAction('exitHomeBtn', () => returnToLandingScreen());
    bindModalAction('exitConfirmBtn', () => window.confirmExitApp());
    bindModalAction('exitCancelBtn', () => window.cancelExitApp());

    // Start with Landing Hub
    ui.showLandingScreen();
});
