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
        if (window.ludoEngine.isCurrentPlayerAI()) {
            checkLudoAITurn();
        }
    });

    // --------------------------------------------------------------------------
    // Carrom Mode Handlers & Controls Integration
    // --------------------------------------------------------------------------
    const carromCanvas = document.getElementById('carromCanvas');
    if (carromCanvas && typeof window.CarromEngine !== 'undefined') {
        window.carromEngine = new window.CarromEngine(carromCanvas, audio);
        window.carromEngine.onStateChange = (state) => updateCarromUI(state);
        window.carromEngine.onRoundComplete = (summary) => showCarromRoundSummaryModal(summary);
        window.carromEngine.isTurnLocked = () => (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== window.carromEngine.currentPlayer);
        let lastCarromPosSentAt = 0;
        let carromPosTrailingTimer = null;
        window.carromEngine.onLocalPosition = (x) => {
            if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
                const now = Date.now();
                if (now - lastCarromPosSentAt >= 65) {
                    lastCarromPosSentAt = now;
                    window.onlineManager.sendAction('carrom_pos', { x });
                } else {
                    if (carromPosTrailingTimer) clearTimeout(carromPosTrailingTimer);
                    carromPosTrailingTimer = setTimeout(() => {
                        lastCarromPosSentAt = Date.now();
                        if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch && window.carromEngine && !window.carromEngine.isMoving) {
                            window.onlineManager.sendAction('carrom_pos', { x: window.carromEngine.strikerX });
                        }
                    }, 75);
                }
            }
        };
        window.carromEngine.onLocalShoot = ({ strikerX, angle, power }) => {
            if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
                window.onlineManager.sendAction('carrom_shoot', { strikerX, angle, power });
            }
        };
        window.carromEngine.onShotSynced = (snap) => {
            if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
                window.onlineManager.sendAction('carrom_state_sync', snap);
            }
        };
        window.carromEngine.onShotFinished = () => {
            if (typeof updateOnlineTurnStatus === 'function') updateOnlineTurnStatus();
            if (typeof drainRemoteActionQueue === 'function') drainRemoteActionQueue();
        };
        window.carromEngine.onGameOver = (winner, state) => {
            const winnerName = winner === 1 ? 'Player 1' : (state.mode === 'ai' ? 'Computer AI' : 'Player 2');
            try { particles.triggerWinConfetti(); } catch (_) {}
            const msg = state.ruleVariant === 'color_lock'
                ? `${winnerName} cleared all their pawns and won Carrom! 🏆`
                : `${winnerName} won all 190 points and dominated Carrom! 🏆`;
            ui.showWinModal(winner, winnerName, msg);
        };
    }

    let isCarromSliderActive = false;

    function showCarromRoundSummaryModal(summary) {
        const modal = document.getElementById('carromRoundModal');
        const titleEl = document.getElementById('carromRoundModalTitle');
        const bodyEl = document.getElementById('carromRoundModalBody');
        const btn = document.getElementById('carromNextRoundBtn');
        const btnText = document.getElementById('carromNextRoundBtnText');

        if (titleEl) titleEl.textContent = `ROUND ${summary.completedRound} COMPLETE!`;
        if (bodyEl) {
            const finisherName = (window.carromEngine && window.carromEngine.mode === 'ai' && summary.lastFinisher === 2) 
                ? 'Computer AI' 
                : `Player ${summary.lastFinisher || 1}`;
            bodyEl.innerHTML = `
                <div class="round-summary-row"><span>Player 1 Pocketed:</span><strong>${summary.p1RoundScore} pts</strong></div>
                <div class="round-summary-row"><span>Player 2 Pocketed:</span><strong>${summary.p2RoundScore} pts</strong></div>
                <div class="round-summary-row highlight"><span>Match-the-Stack:</span><strong>${summary.matchedStakePerPlayer} pts each</strong></div>
                <div class="round-summary-row"><span>P1 Banked Safe:</span><strong style="color: #38bdf8;">${summary.p1Bank} pts</strong></div>
                <div class="round-summary-row"><span>P2 Banked Safe:</span><strong style="color: #fbbf24;">${summary.p2Bank} pts</strong></div>
                <div class="round-summary-row" style="margin-top: 0.5rem; border-top: 1px dashed rgba(255,215,0,0.4); padding-top: 0.4rem;">
                    <span>Next Round Board Stake:</span><strong style="color: #ffd700;">${summary.nextBoardStake} pts</strong>
                </div>
                <div class="round-summary-row" style="background: rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 6px 10px; margin-top: 0.4rem; border: 1px solid rgba(255, 215, 0, 0.4);">
                    <span style="color: #ffd700; font-weight: 700;">🎯 Striker (Break Shot):</span>
                    <strong style="color: #4ade80; font-weight: 800;">${finisherName} (Finished Board)</strong>
                </div>
            `;
        }
        if (btnText) btnText.textContent = `START ROUND ${summary.completedRound + 1} ▶`;

        if (modal) modal.classList.remove('hidden');

        if (btn) {
            btn.onclick = () => {
                audio.playClickSound();
                if (modal) modal.classList.add('hidden');
                if (window.carromEngine) {
                    window.carromEngine.startNextRound();
                    if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
                        window.onlineManager.sendAction('carrom_next_round', {});
                    }
                }
            };
        }
    }

    function syncCarromSliderDimensions() {
        const boardWrapper = document.getElementById('carromBoardWrapper');
        if (boardWrapper) {
            const rect = boardWrapper.getBoundingClientRect();
            if (rect.width > 0) {
                document.documentElement.style.setProperty('--carrom-board-size', `${rect.width}px`);
            }
        }
    }

    function updateCarromUI(state) {
        if (!state) return;
        syncCarromSliderDimensions();

        const roundPill = document.getElementById('carromRoundPill');
        const boardStakeEl = document.getElementById('carromBoardStake');
        const queenStatusEl = document.getElementById('carromQueenStatus');
        const turnTextEl = document.getElementById('carromTurnText');

        const p1ScoreEl = document.getElementById('carromP1Score');
        const p2ScoreEl = document.getElementById('carromP2Score');
        const p1BankEl = document.getElementById('carromP1Bank');
        const p2BankEl = document.getElementById('carromP2Bank');
        const p1NameEl = document.getElementById('carromP1Name');
        const p2NameEl = document.getElementById('carromP2Name');
        const p1Card = document.getElementById('carromP1Card');
        const p2Card = document.getElementById('carromP2Card');
        const p2AvatarIcon = document.getElementById('carromP2AvatarIcon');

        if (roundPill) roundPill.textContent = `ROUND ${state.round}`;
        if (boardStakeEl) {
            boardStakeEl.textContent = state.ruleVariant === 'color_lock'
                ? `⚪ ${state.remainingWhiteCount ?? 11} LEFT • ⚫ ${state.remainingBlackCount ?? 11} LEFT`
                : `STAKE: ${state.currentBoardStake} PTS`;
        }

        const ruleVariantPill = document.getElementById('carromRuleVariantPill');
        const p1ColorBadge = document.getElementById('carromP1ColorBadge');
        const p2ColorBadge = document.getElementById('carromP2ColorBadge');

        if (ruleVariantPill) {
            if (state.ruleVariant === 'color_lock') {
                if (state.p1Color) {
                    ruleVariantPill.textContent = '⚪⚫ ASSIGNED';
                } else {
                    ruleVariantPill.textContent = '⚪⚫ 1st POCKET LOCKS';
                }
            } else {
                ruleVariantPill.textContent = '🎯 ANY PAWN';
            }
        }

        if (p1ColorBadge && p2ColorBadge) {
            if (state.ruleVariant === 'color_lock') {
                p1ColorBadge.classList.remove('hidden');
                p2ColorBadge.classList.remove('hidden');
                if (state.p1Color) {
                    p1ColorBadge.className = `carrom-color-badge ${state.p1Color === 'white' ? 'white-badge' : 'black-badge'}`;
                    p1ColorBadge.textContent = state.p1Color === 'white' ? '⚪ WHITE' : '⚫ BLACK';

                    p2ColorBadge.className = `carrom-color-badge ${state.p2Color === 'white' ? 'white-badge' : 'black-badge'}`;
                    p2ColorBadge.textContent = state.p2Color === 'white' ? '⚪ WHITE' : '⚫ BLACK';
                } else {
                    p1ColorBadge.className = 'carrom-color-badge';
                    p1ColorBadge.style.background = 'rgba(255,255,255,0.08)';
                    p1ColorBadge.textContent = '⚪⚫';

                    p2ColorBadge.className = 'carrom-color-badge';
                    p2ColorBadge.style.background = 'rgba(255,255,255,0.08)';
                    p2ColorBadge.textContent = '⚪⚫';
                }
            } else {
                p1ColorBadge.classList.add('hidden');
                p2ColorBadge.classList.add('hidden');
            }
        }

        const hintEl = document.getElementById('carromSlingshotHint');
        if (hintEl) {
            if (state.ruleVariant === 'color_lock') {
                if (state.p1Color) {
                    const p1Txt = state.p1Color === 'white' ? '⚪ P1: White' : '⚫ P1: Black';
                    const p2Txt = state.p2Color === 'white' ? '⚪ P2: White' : '⚫ P2: Black';
                    hintEl.innerHTML = `<span>🎯 ${p1Txt} • ${p2Txt} • 1 Pawn = 1 Pt • Clear all your pawns to win!</span>`;
                } else {
                    hintEl.innerHTML = `<span>🎯 1st pocket locks color! 1 Pawn = 1 Pt • Pocket own pawn before Queen!</span>`;
                }
            } else {
                hintEl.innerHTML = `<span>🎯 ⚪ White=10 • ⚫ Black=5 • 👑 Queen=25 (Must Cover)</span>`;
            }
        }

        if (queenStatusEl) {
            const qPts = state.ruleVariant === 'color_lock' ? 3 : 25;
            if (state.queenPendingCoverBy) {
                const who = (state.mode === 'ai' && state.queenPendingCoverBy === 2) ? 'AI' : `P${state.queenPendingCoverBy}`;
                queenStatusEl.textContent = `👑 QUEEN (${qPts}): Must Cover (${who})!`;
                queenStatusEl.style.color = '#ffd166';
            } else if (state.queenCoveredThisRound) {
                queenStatusEl.textContent = `👑 QUEEN: Covered (+${qPts} pts)`;
                queenStatusEl.style.color = '#06d6a0';
            } else {
                queenStatusEl.textContent = `👑 QUEEN (${qPts}): ON BOARD`;
                queenStatusEl.style.color = '#ff6b6b';
            }
        }

        if (p1ScoreEl) p1ScoreEl.textContent = `${state.p1RoundScore} pts`;
        if (p2ScoreEl) p2ScoreEl.textContent = `${state.p2RoundScore} pts`;
        const p1BankPill = document.getElementById('carromP1BankPill');
        const p2BankPill = document.getElementById('carromP2BankPill');
        const showSafeBank = state.ruleVariant !== 'color_lock';
        if (p1BankPill) p1BankPill.classList.toggle('hidden', !showSafeBank);
        if (p2BankPill) p2BankPill.classList.toggle('hidden', !showSafeBank);
        if (p1BankEl) p1BankEl.textContent = `Safe: ${state.p1Bank}`;
        if (p2BankEl) p2BankEl.textContent = `Safe: ${state.p2Bank}`;

        if (p1NameEl) p1NameEl.textContent = 'YOU';
        if (p2NameEl) {
            p2NameEl.textContent = state.mode === 'ai' ? 'BOT' : 'P2';
        }
        if (p2AvatarIcon) p2AvatarIcon.textContent = state.mode === 'ai' ? '🤖' : '👤';

        // Active Player Turn Indicator Rings
        if (p1Card && p2Card) {
            if (state.currentPlayer === 1) {
                p1Card.classList.add('active');
                p2Card.classList.remove('active');
            } else {
                p1Card.classList.remove('active');
                p2Card.classList.add('active');
            }
        }

        if (turnTextEl) {
            turnTextEl.textContent = state.statusMessage;
        }

        const isControlsDisabled = state.isMoving || !!state.winner;
        const p1SliderSec = document.getElementById('carromP1SliderSection');
        const p2SliderSec = document.getElementById('carromP2SliderSection');
        const p1Slider = document.getElementById('carromPositionSlider');
        const p2Slider = document.getElementById('carromP2PositionSlider');

        if (state.currentPlayer === 1) {
            if (p1SliderSec) {
                p1SliderSec.classList.add('active');
                p1SliderSec.classList.remove('inactive');
            }
            if (p2SliderSec) {
                p2SliderSec.classList.remove('active');
                p2SliderSec.classList.add('inactive');
            }
            if (p1Slider) {
                const lockedOnlineP1 = gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== 1;
                p1Slider.disabled = isControlsDisabled || lockedOnlineP1;
                if (window.carromEngine && window.carromEngine.striker && !isCarromSliderActive) {
                    p1Slider.value = Math.round(window.carromEngine.striker.x);
                }
            }
            if (p2Slider) {
                p2Slider.disabled = true;
            }
        } else {
            // Player 2 / AI turn
            if (p1SliderSec) {
                p1SliderSec.classList.remove('active');
                p1SliderSec.classList.add('inactive');
            }
            if (p2SliderSec) {
                p2SliderSec.classList.add('active');
                p2SliderSec.classList.remove('inactive');
            }
            if (p2Slider) {
                const lockedOnlineP2 = gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== 2;
                p2Slider.disabled = isControlsDisabled || state.mode === 'ai' || lockedOnlineP2;
                if (window.carromEngine && window.carromEngine.striker && !isCarromSliderActive) {
                    p2Slider.value = Math.round(window.carromEngine.striker.x);
                }
            }
            if (p1Slider) {
                p1Slider.disabled = true;
            }
        }
        if (activeGame === 'carrom' && typeof updateOnlineTurnStatus === 'function') {
            updateOnlineTurnStatus();
        }
    }

    let pendingCarromMode = 'pvp';

    function openCarromModeSelect(mode) {
        pendingCarromMode = mode;
        const modal = document.getElementById('carromModeSelectModal');
        if (modal) {
            modal.classList.remove('hidden');
        } else {
            launchCarromGame(mode, 'freestyle');
        }
    }

    function launchCarromGame(mode, ruleVariant) {
        activeGame = 'carrom';
        gameMode = mode;
        ui.showCarromView(mode);
        ui.hideLandingScreen();
        if (window.carromEngine) {
            window.carromEngine.reset(mode, ruleVariant);
            requestAnimationFrame(() => {
                window.carromEngine.initCanvasDPI();
                window.carromEngine.render();
                updateCarromUI(window.carromEngine.getState());
            });
        }
    }

    const carromModeCloseBtn = document.getElementById('carromModeCloseBtn');
    if (carromModeCloseBtn) {
        carromModeCloseBtn.addEventListener('click', () => {
            const modal = document.getElementById('carromModeSelectModal');
            if (modal) modal.classList.add('hidden');
        });
    }

    const carromModeFreestyleBtn = document.getElementById('carromModeFreestyleBtn');
    if (carromModeFreestyleBtn) {
        carromModeFreestyleBtn.addEventListener('click', () => {
            audio.playClickSound();
            const modal = document.getElementById('carromModeSelectModal');
            if (modal) modal.classList.add('hidden');
            launchCarromGame(pendingCarromMode, 'freestyle');
        });
    }

    const carromModeColorLockBtn = document.getElementById('carromModeColorLockBtn');
    if (carromModeColorLockBtn) {
        carromModeColorLockBtn.addEventListener('click', () => {
            audio.playClickSound();
            const modal = document.getElementById('carromModeSelectModal');
            if (modal) modal.classList.add('hidden');
            launchCarromGame(pendingCarromMode, 'color_lock');
        });
    }

    bindMenuAction('startCarromPvP', () => {
        openCarromModeSelect('pvp');
    });

    bindMenuAction('startCarromAI', () => {
        openCarromModeSelect('ai');
    });

    // Dedicated Striker Baseline Positioning Sliders (Carrom Pool Style - Top & Bottom)
    const carromPositionSlider = document.getElementById('carromPositionSlider');
    if (carromPositionSlider) {
        carromPositionSlider.addEventListener('input', (e) => {
            isCarromSliderActive = true;
            if (window.carromEngine && window.carromEngine.currentPlayer === 1) {
                if (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== 1) return;
                window.carromEngine.setStrikerPosition(parseFloat(e.target.value));
            }
        });
        const releaseP1Slider = () => {
            isCarromSliderActive = false;
            if (window.carromEngine && window.carromEngine.striker) {
                carromPositionSlider.value = Math.round(window.carromEngine.striker.x);
            }
        };
        carromPositionSlider.addEventListener('change', releaseP1Slider);
        carromPositionSlider.addEventListener('touchend', releaseP1Slider);
        carromPositionSlider.addEventListener('mouseup', releaseP1Slider);
    }

    const carromP2PositionSlider = document.getElementById('carromP2PositionSlider');
    if (carromP2PositionSlider) {
        carromP2PositionSlider.addEventListener('input', (e) => {
            isCarromSliderActive = true;
            if (window.carromEngine && window.carromEngine.currentPlayer === 2) {
                if (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== 2) return;
                window.carromEngine.setStrikerPosition(parseFloat(e.target.value));
            }
        });
        const releaseP2Slider = () => {
            isCarromSliderActive = false;
            if (window.carromEngine && window.carromEngine.striker) {
                carromP2PositionSlider.value = Math.round(window.carromEngine.striker.x);
            }
        };
        carromP2PositionSlider.addEventListener('change', releaseP2Slider);
        carromP2PositionSlider.addEventListener('touchend', releaseP2Slider);
        carromP2PositionSlider.addEventListener('mouseup', releaseP2Slider);
    }

    // Re-render Carrom board on viewport resize/orientation change
    window.addEventListener('resize', () => {
        if (activeGame === 'carrom' && window.carromEngine) {
            syncCarromSliderDimensions();
            window.carromEngine.initCanvasDPI();
            window.carromEngine.render();
        }
    });

    let isLudoBusy = false;

    // Helper: Perform Physical 3D Dice Rolling Animation
    function animateLudoDiceRoll(pid, onRollComplete, forcedValue = null) {
        if (isLudoBusy) return;
        isLudoBusy = true;

        const engine = window.ludoEngine;
        if (!engine) { isLudoBusy = false; return; }

        const diceBtn = document.getElementById(`ludoDiceBtn_${pid}`);
        const diceVal = document.getElementById(`ludoDiceVal_${pid}`);
        const diceIcons = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

        // 1. Calculate true deterministic result FIRST
        const rollRes = engine.rollDice(forcedValue);
        if (!rollRes) { isLudoBusy = false; return; }
        const finalValue = engine.diceValue;

        if (forcedValue === null && gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch && window.onlineManager.localPlayerId === pid) {
            window.onlineManager.sendAction('ludo_roll', { pid, value: finalValue });
        }

        if (diceBtn) {
            diceBtn.classList.add('rolling-3d-dice');
            diceBtn.style.pointerEvents = 'none';
        }

        // 2. Play smooth tumbling rolling sound
        try { audio.playDiceRoll(); } catch (_) {}

        // Decelerating organic rolling sequence
        const diceFlickDelays = [40, 45, 50, 55, 65, 75, 90, 110, 135, 170];
        let stepIdx = 0;
        let lastFlickFace = -1;

        const runFlickStep = () => {
            if (stepIdx < diceFlickDelays.length) {
                let randomFace;
                do {
                    randomFace = Math.floor(Math.random() * 6) + 1;
                } while (randomFace === lastFlickFace);
                lastFlickFace = randomFace;

                if (diceVal) diceVal.textContent = diceIcons[randomFace];
                const delay = diceFlickDelays[stepIdx++];
                setTimeout(runFlickStep, delay);
            } else {
                // 3. Stop on actual result with landing bounce & sound
                if (diceBtn) diceBtn.classList.remove('rolling-3d-dice');
                if (diceVal) diceVal.textContent = diceIcons[finalValue] || finalValue;

                if (diceBtn) {
                    diceBtn.classList.add('dice-landed-bounce');
                    setTimeout(() => {
                        diceBtn.classList.remove('dice-landed-bounce');
                        diceBtn.style.pointerEvents = '';
                    }, 450);
                }
                try { audio.playDiceLanding(); } catch (_) {}

                ui.renderLudoBoard(engine, (p, tokenId) => handleLudoTokenClick(p, tokenId));

                const legal = rollRes.autoPass ? [] : engine.getLegalMoves();
                if (rollRes.autoPass) {
                    // 3 sixes already advanced turn inside rollDice(); just pause briefly and unlock
                    setTimeout(() => {
                        ui.renderLudoBoard(engine, (p, tokenId) => handleLudoTokenClick(p, tokenId));
                        isLudoBusy = false;
                        updateOnlineTurnStatus();
                        drainRemoteActionQueue();
                        checkLudoAITurn();
                    }, 900);
                } else if (legal.length === 0) {
                    // No legal moves -> Auto pass turn after 900ms
                    setTimeout(() => {
                        engine.nextTurn();
                        ui.renderLudoBoard(engine, (p, tokenId) => handleLudoTokenClick(p, tokenId));
                        isLudoBusy = false;
                        updateOnlineTurnStatus();
                        drainRemoteActionQueue();
                        checkLudoAITurn();
                    }, 900);
                } else {
                    isLudoBusy = false;
                    if (onRollComplete) onRollComplete(legal);
                    drainRemoteActionQueue();
                }
            }
        };

        setTimeout(runFlickStep, 40);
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
                    drainRemoteActionQueue();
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
                if (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== pid) return;

                animateLudoDiceRoll(pid, (legalMoves) => {
                    const movePid = engine.getActiveMovementPlayerId(pid);
                    const tokens = engine.tokens[movePid] || [];
                    const outsideTokens = tokens.filter(t => t.step > 0 && t.step < 57);

                    // If there is only one token outside on the board and only 1 legal move, auto-move on its own!
                    if (legalMoves.length === 1) {
                        setTimeout(() => {
                            handleLudoTokenClick(pid, legalMoves[0]);
                        }, 380);
                    } else if (outsideTokens.length === 1 && engine.diceValue !== 6 && legalMoves.length > 0) {
                        // Fallback safety: exactly one token outside on non-6 roll
                        setTimeout(() => {
                            handleLudoTokenClick(pid, outsideTokens[0].id);
                        }, 380);
                    } else if (engine.isCurrentPlayerAI()) {
                        checkLudoAITurn();
                    }
                });
            });
        }
    });

    function handleLudoTokenClick(pid, tokenId, isRemote = false) {
        if (activeGame !== 'ludo' || !window.ludoEngine || isLudoBusy) return;
        const engine = window.ludoEngine;
        const currPid = engine.getCurrentPlayerId();
        const movePid = engine.getActiveMovementPlayerId(currPid);
        if (pid !== currPid && pid !== movePid) return;
        if (!isRemote && gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== currPid) return;

        if (!isRemote && gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
            window.onlineManager.sendAction('ludo_move', { pid: currPid, tokenId });
        }

        animateLudoTokenMoveStepByStep(currPid, tokenId, () => {
            updateOnlineTurnStatus();
            checkLudoAITurn();
        });
    }

    function chooseBestLudoAIMove(currPid, legalMoves) {
        const engine = window.ludoEngine;
        if (!engine || !legalMoves || legalMoves.length === 0) return null;

        const movePid = engine.getActiveMovementPlayerId(currPid);
        const diceVal = engine.diceValue;

        let bestToken = legalMoves[0];
        let highestScore = -Infinity;

        // Count how many tokens movePid already has active on the board (step > 0 and step < 57)
        const tokensOnBoard = engine.tokens[movePid].filter(t => t.step > 0 && t.step < 57).length;

        for (const tId of legalMoves) {
            const token = engine.tokens[movePid][tId];
            const startStep = token.step;
            const targetStep = (startStep === 0) ? 1 : startStep + diceVal;
            const landTrackIndex = engine.getTokenTrackIndex(movePid, targetStep);
            const startTrackIndex = engine.getTokenTrackIndex(movePid, startStep);

            let score = 0;

            // 1. MILESTONE: Reaching Goal!
            if (targetStep === 57) {
                score += 10000;
            }

            // 2. CAPTURE / HIT OPPONENT: High tactical reward
            let hitsOpponent = false;
            if (landTrackIndex !== null && !engine.SAFE_TRACK_INDICES.includes(landTrackIndex)) {
                for (const oppId of engine.activePlayerIds) {
                    if (oppId === movePid) continue;
                    if (engine.isTeamMode && engine.teamMap[oppId] === engine.teamMap[movePid]) continue;

                    for (const oppToken of engine.tokens[oppId]) {
                        if (engine.getTokenTrackIndex(oppId, oppToken.step) === landTrackIndex) {
                            hitsOpponent = true;
                            score += 5000 + (oppToken.step * 25);
                        }
                    }
                }
            }

            // 3. ESCAPING IMMINENT DANGER: Token is currently in someone's strike zone!
            if (startStep > 0 && startTrackIndex !== null && !engine.SAFE_TRACK_INDICES.includes(startTrackIndex)) {
                let threatened = false;
                for (const oppId of engine.activePlayerIds) {
                    if (oppId === movePid) continue;
                    if (engine.isTeamMode && engine.teamMap[oppId] === engine.teamMap[movePid]) continue;

                    for (const oppToken of engine.tokens[oppId]) {
                        const oppTrackIdx = engine.getTokenTrackIndex(oppId, oppToken.step);
                        if (oppTrackIdx !== null && !engine.SAFE_TRACK_INDICES.includes(oppTrackIdx)) {
                            const dist = (startTrackIndex - oppTrackIdx + 52) % 52;
                            if (dist >= 1 && dist <= 6) {
                                threatened = true;
                                break;
                            }
                        }
                    }
                    if (threatened) break;
                }
                if (threatened) {
                    score += 3200; // Flee from danger!
                }
            }

            // 4. SANCTUARY / SAFE CELL: Landing on Safe Star or entering Home Stretch
            if (targetStep >= 52) {
                score += 2600; // Safe in Home Stretch, cannot be captured!
            } else if (landTrackIndex !== null && engine.SAFE_TRACK_INDICES.includes(landTrackIndex)) {
                score += 2200; // Landed on Safe Star!
            }

            // 5. EXIT BASE: Bring tokens onto the board
            if (startStep === 0 && diceVal === 6) {
                if (tokensOnBoard === 0) {
                    score += 4200; // First token out is critical
                } else if (tokensOnBoard < 3) {
                    score += 1800; // Having multiple tokens creates tactical flexibility
                } else {
                    score += 800;
                }
            }

            // 6. AVOID SUICIDE: Landing directly in front of an active opponent
            if (landTrackIndex !== null && !engine.SAFE_TRACK_INDICES.includes(landTrackIndex) && !hitsOpponent) {
                let landingThreatened = false;
                for (const oppId of engine.activePlayerIds) {
                    if (oppId === movePid) continue;
                    if (engine.isTeamMode && engine.teamMap[oppId] === engine.teamMap[movePid]) continue;

                    for (const oppToken of engine.tokens[oppId]) {
                        const oppTrackIdx = engine.getTokenTrackIndex(oppId, oppToken.step);
                        if (oppTrackIdx !== null && !engine.SAFE_TRACK_INDICES.includes(oppTrackIdx)) {
                            const dist = (landTrackIndex - oppTrackIdx + 52) % 52;
                            if (dist >= 1 && dist <= 6) {
                                landingThreatened = true;
                                break;
                            }
                        }
                    }
                    if (landingThreatened) break;
                }
                if (landingThreatened) {
                    score -= 2400; // Penalize moving into a trap!
                }
            }

            // 7. DISTANCE PROGRESS: Move closer to goal
            score += targetStep * 12;

            if (score > highestScore) {
                highestScore = score;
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

    window.openGamePauseModal = () => {
        ui.showExitModal('game');
    };
    bindMenuAction('homeBtn', () => window.openGamePauseModal());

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
    let isBottleneckDiceBusy = false;
    function handleBottleneckDiceRoll(pid, forcedRoll = null, isRemote = false) {
        if (activeGame !== 'bottleneck' || bottleneckGame.winner || bottleneckGame.diceRolledThisTurn || bottleneckGame.isLocked || isBottleneckDiceBusy) return;
        if (bottleneckGame.currentPlayer !== pid) return;
        if (!isRemote && gameMode === 'ai' && pid !== 1) return;
        if (!isRemote && gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== pid) return;

        closePawnMovementChoicePrompt();

        const activePlayer = bottleneckGame.currentPlayer;
        try { audio.playDiceRoll(); } catch (_) {}
        const rollResult = bottleneckGame.rollDice(forcedRoll);

        if (!rollResult) return;

        if (!isRemote && gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
            window.onlineManager.sendAction('bottleneck_roll', { pid, roll: rollResult.roll });
        }

        isBottleneckDiceBusy = true;
        ui.animateDiceRoll(rollResult.roll, () => {
            isBottleneckDiceBusy = false;
            currentValidBottleneckMoves = rollResult.validMoves;
            ui.renderBottleneckBoard(bottleneckGame.getState(), currentValidBottleneckMoves);

            if (!rollResult.hasValidMoves) {
                setTimeout(() => {
                    bottleneckGame.skipTurn();
                    currentValidBottleneckMoves = [];
                    ui.renderBottleneckBoard(bottleneckGame.getState(), []);
                    updateOnlineTurnStatus();
                    drainRemoteActionQueue();
                    checkBottleneckAITurn();
                }, 1500);
            } else if (!isRemote && rollResult.validMoves.length === 1 && (gameMode === 'pvp' || (gameMode === 'ai' && bottleneckGame.currentPlayer === 1) || (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId === bottleneckGame.currentPlayer))) {
                // Single legal move in Indian Ludo -> auto-move on its own!
                const onlyMove = rollResult.validMoves[0];
                setTimeout(() => {
                    executeBottleneckMove(onlyMove.tokenId, onlyMove.isPairMove);
                }, 380);
            } else if (gameMode === 'ai' && bottleneckGame.currentPlayer !== 1) {
                checkBottleneckAITurn();
            } else {
                drainRemoteActionQueue();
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

    // Indian Ludo Movement Choice Modal State (2 Pawns vs 1 Pawn)
    let pendingPairMove = null;
    let pendingSingleMove = null;

    function showPawnMovementChoicePrompt(pairMove, singleMove) {
        pendingPairMove = pairMove;
        pendingSingleMove = singleMove;

        const modal = document.getElementById('pawnChoiceModal');
        const descBoth = document.getElementById('choiceBothDesc');
        const descSingle = document.getElementById('choiceSingleDesc');

        if (descBoth && pairMove) {
            const steps = pairMove.advancementSteps || (pairMove.targetStep - pairMove.currentStep);
            if (pairMove.isJodiActivation) {
                descBoth.textContent = `Form Jodi & lock together (advance 1 step)`;
            } else {
                descBoth.textContent = `Move pair together (advance ${steps} step${steps > 1 ? 's' : ''})`;
            }
        }

        if (descSingle && singleMove) {
            const steps = singleMove.advancementSteps || (singleMove.targetStep - singleMove.currentStep);
            descSingle.textContent = `Move single pawn (advance ${steps} step${steps > 1 ? 's' : ''})`;
        }

        if (modal) {
            modal.classList.remove('hidden');
        }
    }

    function closePawnMovementChoicePrompt() {
        pendingPairMove = null;
        pendingSingleMove = null;
        const modal = document.getElementById('pawnChoiceModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    const choiceMoveBothBtn = document.getElementById('choiceMoveBothBtn');
    if (choiceMoveBothBtn) {
        choiceMoveBothBtn.addEventListener('click', () => {
            if (!pendingPairMove) return;
            const move = pendingPairMove;
            closePawnMovementChoicePrompt();
            executeBottleneckMove(move.tokenId, true);
        });
    }

    const choiceMoveSingleBtn = document.getElementById('choiceMoveSingleBtn');
    if (choiceMoveSingleBtn) {
        choiceMoveSingleBtn.addEventListener('click', () => {
            if (!pendingSingleMove) return;
            const move = pendingSingleMove;
            closePawnMovementChoicePrompt();
            executeBottleneckMove(move.tokenId, false);
        });
    }

    const pawnChoiceCloseBtn = document.getElementById('pawnChoiceCloseBtn');
    if (pawnChoiceCloseBtn) {
        pawnChoiceCloseBtn.addEventListener('click', () => {
            closePawnMovementChoicePrompt();
        });
    }

    const pawnChoiceModal = document.getElementById('pawnChoiceModal');
    if (pawnChoiceModal) {
        pawnChoiceModal.addEventListener('click', (e) => {
            if (e.target === pawnChoiceModal) {
                closePawnMovementChoicePrompt();
            }
        });
    }

    // Interactive Token Click Handler (Direct click on valid token pieces ONLY)
    const handleBottleneckBoardClick = (e) => {
        if (activeGame !== 'bottleneck' || !bottleneckGame.diceRolledThisTurn || bottleneckGame.winner || bottleneckGame.isLocked) return;
        if (gameMode === 'ai' && bottleneckGame.currentPlayer !== 1) return;
        if (gameMode === 'online' && window.onlineManager && window.onlineManager.localPlayerId !== bottleneckGame.currentPlayer) return;

        const tokenEl = e.target.closest('.token-piece');
        if (tokenEl) {
            const player = parseInt(tokenEl.getAttribute('data-player'), 10);
            const tokenId = parseInt(tokenEl.getAttribute('data-token-id'), 10);

            if (player === bottleneckGame.currentPlayer && !isNaN(tokenId)) {
                const validMoves = bottleneckGame.getValidMovesForPlayer(player, bottleneckGame.currentRoll);

                const pairMove = validMoves.find(m => m.isPairMove && (m.tokenId === tokenId || (m.tokenIds && m.tokenIds.includes(tokenId))));
                const singleMove = validMoves.find(m => !m.isPairMove && m.tokenId === tokenId);

                // In inside area where 2 pawns can sit, ask player to decide: move 2 pawns or 1 pawn
                if (pairMove && singleMove) {
                    showPawnMovementChoicePrompt(pairMove, singleMove);
                    return;
                }

                if (pairMove) {
                    executeBottleneckMove(pairMove.tokenId, true);
                } else if (singleMove) {
                    executeBottleneckMove(singleMove.tokenId, false);
                }
            }
        }
    };

    const btBoardWrapper = document.getElementById('bottleneckBoardWrapper');
    if (btBoardWrapper) {
        btBoardWrapper.addEventListener('click', handleBottleneckBoardClick);
    }

    function executeBottleneckMove(tokenId, isPairMove = false, isRemote = false) {
        if (bottleneckGame.isLocked) return;

        closePawnMovementChoicePrompt();

        const player = bottleneckGame.currentPlayer;
        const roll = bottleneckGame.currentRoll;

        const validMoves = bottleneckGame.getValidMovesForPlayer(player, roll);
        const moveInfo = validMoves.find(m => (m.tokenId === tokenId || (m.tokenIds && m.tokenIds.includes(tokenId))) && (!!m.isPairMove === !!isPairMove));

        if (!moveInfo) return;

        if (!isRemote && gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
            window.onlineManager.sendAction('bottleneck_move', { tokenId, isPairMove });
        }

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
                    updateOnlineTurnStatus();
                    drainRemoteActionQueue();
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
                try { audio.playDiceRoll(); } catch (_) {}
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
                                executeBottleneckMove(aiMove.tokenId, aiMove.isPairMove);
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
            if (activeGame === 'alignment') {
                alignmentGame.reset();
                ui.renderWinningRay(null);
                ui.render(alignmentGame.getState());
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
            } else if (activeGame === 'carrom') {
                if (window.carromEngine) {
                    window.carromEngine.reset(gameMode);
                    window.carromEngine.initCanvasDPI();
                    window.carromEngine.render();
                    updateCarromUI(window.carromEngine.getState());
                }
            }
        });
    }

    // Comprehensive Central Return to Main Menu Flow
    function returnToLandingScreen(skipInterstitial = false) {
        if (!skipInterstitial && window._matchEndedForAd && showTestInterstitialAd(() => returnToLandingScreen(true))) {
            return;
        }
        window._matchEndedForAd = false;
        closePawnMovementChoicePrompt();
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

        // 4. Cleanly Reset Carrom
        if (window.carromEngine) {
            window.carromEngine.isFlippedView = false;
            window.carromEngine.reset('pvp');
        }
        applyOnlinePerspective('ludo', 1);
        applyOnlinePerspective('bottleneck', 1);
        applyOnlinePerspective('carrom', 1);
        function applyOnlinePerspective(gameType, seatId = 1) {
        const sId = seatId || 1;

        if (gameType === 'carrom') {
            const flip = (gameMode === 'online' && sId === 2);
            if (window.carromEngine) {
                window.carromEngine.isFlippedView = flip;
            }
            const arena = document.querySelector('.carrom-arena-container');
            if (arena) arena.classList.toggle('carrom-arena-flipped', flip);
            return;
        }

        if (gameType === 'ludo') {
            const rotMap = { 1: 0, 2: -90, 3: 180, 4: 90 };
            const rot = rotMap[sId] || 0;
            const wrapper = document.getElementById('ludoBoardWrapper');
            if (wrapper) {
                wrapper.style.setProperty('--board-rot', `${rot}deg`);
                wrapper.classList.toggle('rotated-view', rot !== 0);
            }
            const cornerOrders = {
                1: { top: [2, 3], bottom: [1, 4] },
                2: { top: [3, 4], bottom: [2, 1] },
                3: { top: [4, 1], bottom: [3, 2] },
                4: { top: [1, 2], bottom: [4, 3] }
            };
            const layout = cornerOrders[sId] || cornerOrders[1];
            const topRow = document.querySelector('#ludoGameView .ludo-players-row.top-row');
            const bottomRow = document.querySelector('#ludoGameView .ludo-players-row.bottom-row');
            if (topRow && bottomRow) {
                layout.top.forEach((id) => {
                    const el = document.getElementById(`ludoCorner_${id}`);
                    if (el) topRow.appendChild(el);
                });
                layout.bottom.forEach((id) => {
                    const el = document.getElementById(`ludoCorner_${id}`);
                    if (el) bottomRow.appendChild(el);
                });
            }
            return;
        }

        if (gameType === 'bottleneck') {
            const rotMap = { 1: 0, 2: 90, 3: 180, 4: -90 };
            const rot = rotMap[sId] || 0;
            const wrapper = document.getElementById('bottleneckBoardWrapper');
            if (wrapper) {
                wrapper.style.setProperty('--board-rot', `${rot}deg`);
                wrapper.style.setProperty('--counter-rot', `${-rot}deg`);
                wrapper.classList.toggle('rotated-view', rot !== 0);
            }
            const cornerOrders = {
                1: { top: [4, 3], bottom: [1, 2] },
                2: { top: [1, 4], bottom: [2, 3] },
                3: { top: [2, 1], bottom: [3, 4] },
                4: { top: [3, 2], bottom: [4, 1] }
            };
            const layout = cornerOrders[sId] || cornerOrders[1];
            const topRow = document.querySelector('#bottleneckGameView .bottleneck-players-row.top-row');
            const bottomRow = document.querySelector('#bottleneckGameView .bottleneck-players-row.bottom-row');
            if (topRow && bottomRow) {
                layout.top.forEach((id) => {
                    const el = document.getElementById(`btCorner_${id}`);
                    if (el) topRow.appendChild(el);
                });
                layout.bottom.forEach((id) => {
                    const el = document.getElementById(`btCorner_${id}`);
                    if (el) bottomRow.appendChild(el);
                });
            }
        }
    }

    if (window.onlineManager) {
            if (gameMode === 'online' && window.onlineManager.inMatch) {
                const me = (window.onlineManager.lobbyState?.players || []).find(p => p.playerId === window.onlineManager.localPlayerId);
                const myName = (me && me.name) || (document.getElementById('playerNameInput')?.value || 'Opponent').trim() || 'Opponent';
                window.onlineManager.sendAction('player_exited', { playerId: window.onlineManager.localPlayerId, playerName: myName });
            }
            window.onlineManager.disconnect(true);
        }
        const oppExitModal = document.getElementById('opponentExitedModal');
        if (oppExitModal) oppExitModal.classList.add('hidden');
        const onlineBar = document.getElementById('onlineStatusBar');
        if (onlineBar) onlineBar.classList.add('hidden');

        // 5. Reveal Landing Hub
        ui.showLandingScreen();
        if (typeof updateArcadeActiveCard === 'function') {
            updateArcadeActiveCard(0);
        }
        if (arcadeSlider && arcadeCards[0]) {
            arcadeCards[0].scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
        }
    }

    // Comprehensive Play Again Flow for Active Game
    let lastPlayAgainTrigger = 0;
    function playAgainCurrentGame(skipInterstitial = false) {
        if (!skipInterstitial && window._matchEndedForAd && showTestInterstitialAd(() => playAgainCurrentGame(true))) {
            return;
        }
        window._matchEndedForAd = false;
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
            if (gameMode === 'ai' && window.ludoEngine.isCurrentPlayerAI()) {
                checkLudoAITurn();
            }
        } else if (activeGame === 'carrom') {
            if (window.carromEngine) {
                window.carromEngine.reset(gameMode);
                window.carromEngine.initCanvasDPI();
                window.carromEngine.render();
                updateCarromUI(window.carromEngine.getState());
            }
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
        if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
            const me = (window.onlineManager.lobbyState?.players || []).find(p => p.playerId === window.onlineManager.localPlayerId);
            const myName = (me && me.name) || (document.getElementById('playerNameInput')?.value || 'Opponent').trim() || 'Opponent';
            window.onlineManager.sendAction('player_exited', { playerId: window.onlineManager.localPlayerId, playerName: myName });
            window.onlineManager.disconnect(true);
        }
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
            if (e && e.preventDefault && e.cancelable) e.preventDefault();
            if (e && e.stopPropagation) e.stopPropagation();
            const now = Date.now();
            if (now - lastTrigger < 300) return;
            lastTrigger = now;

            try { audio.playClickSound(); } catch (_) {}
            callback(e);
        };

        el.addEventListener('click', executeAction);
        el.addEventListener('touchend', executeAction, { passive: false });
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
        const onlineModalEl = document.getElementById('onlineLobbyModal');
        if (onlineModalEl && !onlineModalEl.classList.contains('hidden')) {
            onlineModalEl.classList.add('hidden');
            return;
        }

        if (ui.landingScreen && !ui.landingScreen.classList.contains('hidden')) {
            ui.showExitModal('menu');
            return;
        }

        ui.showExitModal('game');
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

    // --------------------------------------------------------------------------
    // Online Multiplayer Lobby & Live Sync (Cloudflare Workers + Durable Objects)
    // --------------------------------------------------------------------------
    const onlineModal = document.getElementById('onlineLobbyModal');
    const onlineEntryPanel = document.getElementById('onlineEntryPanel');
    const onlineRoomPanel = document.getElementById('onlineRoomPanel');
    const onlineErrorBanner = document.getElementById('onlineErrorBanner');
    const onlineServerSettingsBox = document.getElementById('onlineServerSettingsBox');
    const onlineWorkerUrlInput = document.getElementById('onlineWorkerUrlInput');
    const onlineJoinRoomInput = document.getElementById('onlineJoinRoomInput');
    const onlineRoomCodeDisplay = document.getElementById('onlineRoomCodeDisplay');
    const onlineHostControls = document.getElementById('onlineHostControls');
    const onlineGuestGameNotice = document.getElementById('onlineGuestGameNotice');
    const onlineGuestGameText = document.getElementById('onlineGuestGameText');
    const onlineGameSelect = document.getElementById('onlineGameSelect');
    const onlinePlayerCountRow = document.getElementById('onlinePlayerCountRow');
    const onlinePlayerCountSelect = document.getElementById('onlinePlayerCountSelect');
    const onlineCarromRuleRow = document.getElementById('onlineCarromRuleRow');
    const onlineCarromRuleSelect = document.getElementById('onlineCarromRuleSelect');
    const onlinePlayersList = document.getElementById('onlinePlayersList');
    const onlineStartMatchBtn = document.getElementById('onlineStartMatchBtn');
    const onlineWaitingHostMsg = document.getElementById('onlineWaitingHostMsg');
    const onlineStatusBar = document.getElementById('onlineStatusBar');
    const onlineConnDot = document.getElementById('onlineConnDot');
    const onlineHudText = document.getElementById('onlineHudText');
    const onlineEmojiToast = document.getElementById('onlineEmojiToast');

    let preferredOnlineGame = 'ludo';
    let emojiToastTimer = null;

    function openOnlineModalForGame(gameType = 'ludo') {
        preferredOnlineGame = gameType || 'ludo';
        clearOnlineError();
        if (onlineEntryPanel) onlineEntryPanel.classList.remove('hidden');
        if (onlineRoomPanel) onlineRoomPanel.classList.add('hidden');
        if (onlineModal) onlineModal.classList.remove('hidden');
        if (window.onlineManager) window.onlineManager.warmUp();
    }

    function showOnlineError(msg) {
        if (!onlineErrorBanner) return;
        onlineErrorBanner.textContent = msg;
        onlineErrorBanner.classList.remove('hidden');
    }

    function clearOnlineError() {
        if (onlineErrorBanner) onlineErrorBanner.classList.add('hidden');
    }

    function formatOnlineGameLabel(gameType, playerCount, ruleVariant) {
        if (gameType === 'ludo') {
            return `Ludo Classic (${playerCount === '2v2' ? '2v2 Teams' : playerCount + ' Players'})`;
        }
        if (gameType === 'bottleneck') {
            return `Indian Ludo (${playerCount} Players)`;
        }
        return `Carrom (${ruleVariant === 'color_lock' ? 'Assigned Color' : 'Freestyle'})`;
    }

    function updateOnlineTurnStatus() {
        if (gameMode !== 'online' || !window.onlineManager || !onlineHudText) return;
        const om = window.onlineManager;
        let turnPid = 1;
        if (activeGame === 'ludo' && window.ludoEngine) {
            turnPid = window.ludoEngine.getCurrentPlayerId();
        } else if (activeGame === 'bottleneck') {
            turnPid = bottleneckGame.currentPlayer;
        } else if (activeGame === 'carrom' && window.carromEngine) {
            turnPid = window.carromEngine.currentPlayer;
        }
        const isMine = turnPid === om.localPlayerId;
        onlineHudText.textContent = `Room: ${om.roomId || '------'} • YOU: P${om.localPlayerId || '?'} • ${isMine ? 'YOUR TURN' : `P${turnPid}'S TURN`}`;
    }

    function showEmojiReactionToast(senderName, emoji) {
        if (!onlineEmojiToast) return;
        onlineEmojiToast.textContent = `${senderName}: ${emoji}`;
        onlineEmojiToast.classList.remove('hidden');
        if (emojiToastTimer) clearTimeout(emojiToastTimer);
        emojiToastTimer = setTimeout(() => {
            onlineEmojiToast.classList.add('hidden');
        }, 2200);
    }

    function renderOnlineLobby(lobby) {
        if (!lobby || !onlineEntryPanel || !onlineRoomPanel) return;
        clearOnlineError();
        onlineEntryPanel.classList.add('hidden');
        onlineRoomPanel.classList.remove('hidden');

        if (onlineRoomCodeDisplay) onlineRoomCodeDisplay.textContent = lobby.roomId;

        const isHost = window.onlineManager && window.onlineManager.isHost;
        if (onlineHostControls && onlineGuestGameNotice) {
            if (isHost) {
                onlineHostControls.classList.remove('hidden');
                onlineGuestGameNotice.classList.add('hidden');
                if (onlineGameSelect) onlineGameSelect.value = lobby.gameType;
                if (onlinePlayerCountRow && onlineCarromRuleRow) {
                    if (lobby.gameType === 'carrom') {
                        onlinePlayerCountRow.classList.add('hidden');
                        onlineCarromRuleRow.classList.remove('hidden');
                    } else {
                        onlinePlayerCountRow.classList.remove('hidden');
                        onlineCarromRuleRow.classList.add('hidden');
                        const opt2v2 = document.getElementById('online2v2Option');
                        if (opt2v2) {
                            const allowTeams = lobby.gameType === 'ludo';
                            opt2v2.hidden = !allowTeams;
                            opt2v2.disabled = !allowTeams;
                        }
                        if (onlinePlayerCountSelect) {
                            const valStr = (lobby.gameType === 'bottleneck' && lobby.playerCount === '2v2') ? '4' : String(lobby.playerCount);
                            onlinePlayerCountSelect.value = valStr;
                        }
                    }
                }
                if (onlineCarromRuleSelect) onlineCarromRuleSelect.value = lobby.ruleVariant || 'freestyle';
            } else {
                onlineHostControls.classList.add('hidden');
                onlineGuestGameNotice.classList.remove('hidden');
                if (onlineGuestGameText) {
                    onlineGuestGameText.textContent = formatOnlineGameLabel(lobby.gameType, lobby.playerCount, lobby.ruleVariant);
                }
            }
        }

        if (onlinePlayersList) {
            const seats = lobby.seats || [1, 2];
            const players = lobby.players || [];
            onlinePlayersList.innerHTML = seats.map((seatId) => {
                const p = players.find((pl) => pl.playerId === seatId);
                if (p) {
                    const isMe = window.onlineManager && p.playerId === window.onlineManager.localPlayerId;
                    const tags = `${p.isHost ? ' 👑' : ''}${isMe ? ' (You)' : ''}`;
                    const statusIcon = p.connected ? '🟢' : '🟡';
                    return `<div class="online-player-slot"><span>${statusIcon} P${seatId}: ${p.name}${tags}</span><span>Ready</span></div>`;
                }
                return `<div class="online-player-slot empty"><span>⏳ P${seatId}: Waiting for friend...</span><span>Empty</span></div>`;
            }).join('');
        }

        const connectedCount = (lobby.players || []).filter((p) => p.connected).length;
        if (onlineStartMatchBtn && onlineWaitingHostMsg) {
            if (isHost) {
                onlineStartMatchBtn.classList.remove('hidden');
                onlineWaitingHostMsg.classList.add('hidden');
                onlineStartMatchBtn.disabled = connectedCount < 2;
                onlineStartMatchBtn.style.opacity = connectedCount < 2 ? '0.5' : '1';
            } else {
                onlineStartMatchBtn.classList.add('hidden');
                onlineWaitingHostMsg.classList.remove('hidden');
            }
        }
    }

    function applyOnlinePerspective(gameType, seatId = 1) {
        const sId = seatId || 1;

        if (gameType === 'carrom') {
            const flip = (gameMode === 'online' && sId === 2);
            if (window.carromEngine) {
                window.carromEngine.isFlippedView = flip;
            }
            const arena = document.querySelector('.carrom-arena-container');
            if (arena) arena.classList.toggle('carrom-arena-flipped', flip);
            return;
        }

        if (gameType === 'ludo') {
            const rotMap = { 1: 0, 2: -90, 3: 180, 4: 90 };
            const rot = rotMap[sId] || 0;
            const wrapper = document.getElementById('ludoBoardWrapper');
            if (wrapper) {
                wrapper.style.setProperty('--board-rot', `${rot}deg`);
                wrapper.classList.toggle('rotated-view', rot !== 0);
            }
            const cornerOrders = {
                1: { top: [2, 3], bottom: [1, 4] },
                2: { top: [3, 4], bottom: [2, 1] },
                3: { top: [4, 1], bottom: [3, 2] },
                4: { top: [1, 2], bottom: [4, 3] }
            };
            const layout = cornerOrders[sId] || cornerOrders[1];
            const topRow = document.querySelector('#ludoGameView .ludo-players-row.top-row');
            const bottomRow = document.querySelector('#ludoGameView .ludo-players-row.bottom-row');
            if (topRow && bottomRow) {
                layout.top.forEach((id) => {
                    const el = document.getElementById(`ludoCorner_${id}`);
                    if (el) topRow.appendChild(el);
                });
                layout.bottom.forEach((id) => {
                    const el = document.getElementById(`ludoCorner_${id}`);
                    if (el) bottomRow.appendChild(el);
                });
            }
            return;
        }

        if (gameType === 'bottleneck') {
            const rotMap = { 1: 0, 2: 90, 3: 180, 4: -90 };
            const rot = rotMap[sId] || 0;
            const wrapper = document.getElementById('bottleneckBoardWrapper');
            if (wrapper) {
                wrapper.style.setProperty('--board-rot', `${rot}deg`);
                wrapper.style.setProperty('--counter-rot', `${-rot}deg`);
                wrapper.classList.toggle('rotated-view', rot !== 0);
            }
            const cornerOrders = {
                1: { top: [4, 3], bottom: [1, 2] },
                2: { top: [1, 4], bottom: [2, 3] },
                3: { top: [2, 1], bottom: [3, 4] },
                4: { top: [3, 2], bottom: [4, 1] }
            };
            const layout = cornerOrders[sId] || cornerOrders[1];
            const topRow = document.querySelector('#bottleneckGameView .bottleneck-players-row.top-row');
            const bottomRow = document.querySelector('#bottleneckGameView .bottleneck-players-row.bottom-row');
            if (topRow && bottomRow) {
                layout.top.forEach((id) => {
                    const el = document.getElementById(`btCorner_${id}`);
                    if (el) topRow.appendChild(el);
                });
                layout.bottom.forEach((id) => {
                    const el = document.getElementById(`btCorner_${id}`);
                    if (el) bottomRow.appendChild(el);
                });
            }
        }
    }

    if (window.onlineManager) {
        const om = window.onlineManager;
        if (onlineWorkerUrlInput) onlineWorkerUrlInput.value = om.getWorkerBaseUrl();

        let lastMatchPlayerCount = 0;
        const showOpponentExitedNotice = (oppName) => {
            const modal = document.getElementById('opponentExitedModal');
            const sub = document.getElementById('opponentExitedSub');
            if (sub) sub.textContent = `${oppName || 'Opponent'} exited the match.`;
            if (modal) modal.classList.remove('hidden');
            if (onlineHudText) onlineHudText.textContent = `🚪 ${oppName || 'Opponent'} exited`;
        };

        om.onLobbyUpdate = (lobby) => {
            renderOnlineLobby(lobby);
            if (gameMode === 'online' && om.inMatch && lobby && Array.isArray(lobby.players)) {
                const others = lobby.players.filter(p => p.playerId !== om.localPlayerId);
                const disconnected = others.find(p => p.connected === false);
                if (disconnected && onlineHudText) {
                    onlineHudText.textContent = `⚠️ ${disconnected.name || 'Opponent'} disconnected...`;
                } else if (lastMatchPlayerCount > 1 && lobby.players.length < lastMatchPlayerCount) {
                    showOpponentExitedNotice('Opponent');
                }
                lastMatchPlayerCount = lobby.players.length;
            }
        };
        om.onError = (errMsg) => showOnlineError(errMsg);
        om.onReconnectingChange = (reconnecting) => {
            if (onlineStatusBar) onlineStatusBar.classList.toggle('reconnecting', !!reconnecting);
            if (gameMode === 'online' && reconnecting && onlineHudText) {
                onlineHudText.textContent = `🔄 Reconnecting to Room ${om.roomId || ''}...`;
            }
        };
        om.onConnectionChange = (connected) => {
            if (onlineConnDot) {
                onlineConnDot.classList.toggle('connected', connected);
            }
            if (onlineStatusBar) {
                onlineStatusBar.classList.toggle('reconnecting', !connected && om.inMatch);
            }
            if (gameMode === 'online') {
                if (!connected && onlineHudText) {
                    onlineHudText.textContent = `🔄 Reconnecting to Room ${om.roomId || ''}...`;
                } else if (connected) {
                    updateOnlineTurnStatus();
                    if (om.inMatch) {
                        if (om.isHost) {
                            om.sendAction('full_state_sync', buildFullOnlineState());
                        } else {
                            om.sendAction('request_state_sync', { requesterId: om.localPlayerId });
                        }
                    }
                }
            }
        };

        om.onGameStart = (msg) => {
            if (onlineModal) onlineModal.classList.add('hidden');
            const oppExitModal = document.getElementById('opponentExitedModal');
            if (oppExitModal) oppExitModal.classList.add('hidden');
            lastMatchPlayerCount = (msg && Array.isArray(msg.players)) ? msg.players.length : 0;
            remoteActionQueue = [];
            gameMode = 'online';
            activeGame = msg.gameType;

            if (onlineStatusBar) onlineStatusBar.classList.remove('hidden');

            if (msg.gameType === 'ludo') {
                isLudoBusy = false;
                const countVal = msg.playerCount === '2v2' ? '2v2' : (parseInt(msg.playerCount, 10) || 4);
                window.ludoEngine.resetGame(countVal, false);
                applyOnlinePerspective('ludo', om.localPlayerId);
                ui.showLudoView('pvp');
                ui.hideLandingScreen();
                ui.renderLudoBoard(window.ludoEngine, (pid, tokenId) => handleLudoTokenClick(pid, tokenId));
            } else if (msg.gameType === 'bottleneck') {
                const numP = parseInt(msg.playerCount, 10) || 4;
                bottleneckGame.reset(numP);
                currentValidBottleneckMoves = [];
                applyOnlinePerspective('bottleneck', om.localPlayerId);
                ui.showBottleneckView('pvp');
                ui.hideLandingScreen();
                ui.renderBottleneckBoard(bottleneckGame.getState(), []);
            } else if (msg.gameType === 'carrom') {
                if (window.carromEngine) {
                    window.carromEngine.reset('pvp', msg.ruleVariant || 'freestyle');
                    applyOnlinePerspective('carrom', om.localPlayerId);
                    ui.showCarromView('pvp');
                    ui.hideLandingScreen();
                    syncCarromSliderDimensions();
                    window.carromEngine.initCanvasDPI();
                    window.carromEngine.render();
                    updateCarromUI(window.carromEngine.getState());
                }
            }
            updateOnlineTurnStatus();
        };

        om.onRemoteAction = (msg) => {
            if (!msg || !msg.action) return;
            const p = msg.payload || {};

            if (msg.action === 'chat_emoji') {
                showEmojiReactionToast(msg.senderName || `P${msg.senderId}`, p.emoji || '🎉');
                return;
            }

            if (msg.action === 'player_exited') {
                if (p.playerId !== om.localPlayerId) {
                    showOpponentExitedNotice(p.playerName || msg.senderName || 'Opponent');
                }
                return;
            }

            if (msg.action === 'request_state_sync') {
                if (om.isHost && om.inMatch) {
                    om.sendAction('full_state_sync', buildFullOnlineState());
                }
                return;
            }

            if (msg.action === 'full_state_sync') {
                applyFullOnlineState(p);
                return;
            }

            // carrom_state_sync is authoritative: apply immediately when idle, or queue if still animating
            if (msg.action === 'carrom_pos') {
                if (activeGame === 'carrom' && window.carromEngine && !window.carromEngine.isMoving) {
                    window.carromEngine.setStrikerPosition(p.x, true);
                }
                return;
            }

            if (msg.action === 'carrom_next_round') {
                const rModal = document.getElementById('carromRoundModal');
                if (rModal) rModal.classList.add('hidden');
                if (activeGame === 'carrom' && window.carromEngine) {
                    window.carromEngine.startNextRound();
                    updateOnlineTurnStatus();
                }
                return;
            }

            if (isLocalEngineBusy()) {
                remoteActionQueue.push(msg);
                return;
            }
            processRemoteAction(msg);
        };
    }

    let remoteActionQueue = [];

    function buildFullOnlineState() {
        if (activeGame === 'carrom' && window.carromEngine) {
            return { game: 'carrom', snapshot: window.carromEngine.exportNetworkSnapshot() };
        }
        if (activeGame === 'ludo' && window.ludoEngine) {
            const le = window.ludoEngine;
            return {
                game: 'ludo',
                snapshot: {
                    currentPlayerIndex: le.currentPlayerIndex,
                    currentPlayer: le.currentPlayer,
                    currentDiceValue: le.currentDiceValue,
                    diceRolledThisTurn: le.diceRolledThisTurn,
                    turnBonusGranted: le.turnBonusGranted,
                    consecutiveSixes: le.consecutiveSixes,
                    winner: le.winner,
                    tokens: JSON.parse(JSON.stringify(le.tokens))
                }
            };
        }
        if (activeGame === 'bottleneck' && bottleneckGame) {
            return {
                game: 'bottleneck',
                snapshot: {
                    currentPlayerIndex: bottleneckGame.currentPlayerIndex,
                    currentPlayer: bottleneckGame.currentPlayer,
                    currentRoll: bottleneckGame.currentRoll,
                    diceRolledThisTurn: bottleneckGame.diceRolledThisTurn,
                    consecutiveBonusRolls: bottleneckGame.consecutiveBonusRolls,
                    winner: bottleneckGame.winner,
                    winners: [...(bottleneckGame.winners || [])],
                    playerHasCaptured: { ...bottleneckGame.playerHasCaptured },
                    tokens: JSON.parse(JSON.stringify(bottleneckGame.tokens))
                }
            };
        }
        return {};
    }

    function applyFullOnlineState(data) {
        if (!data || !data.snapshot || data.game !== activeGame) return;
        const s = data.snapshot;
        if (activeGame === 'carrom' && window.carromEngine) {
            window.carromEngine.applyNetworkSnapshot(s);
            updateCarromUI(window.carromEngine.getState());
            updateOnlineTurnStatus();
            return;
        }
        if (activeGame === 'ludo' && window.ludoEngine) {
            const le = window.ludoEngine;
            isLudoBusy = false;
            le.currentPlayerIndex = s.currentPlayerIndex;
            le.currentPlayer = s.currentPlayer;
            le.currentDiceValue = s.currentDiceValue;
            le.diceRolledThisTurn = !!s.diceRolledThisTurn;
            le.turnBonusGranted = !!s.turnBonusGranted;
            le.consecutiveSixes = s.consecutiveSixes || 0;
            le.winner = s.winner || null;
            if (s.tokens) le.tokens = JSON.parse(JSON.stringify(s.tokens));
            const validMoves = (le.diceRolledThisTurn && typeof le.getValidMoves === 'function')
                ? le.getValidMoves(le.currentPlayer, le.currentDiceValue)
                : [];
            ui.renderLudoBoard(le, (pid, tokenId) => handleLudoTokenClick(pid, tokenId), validMoves);
            updateOnlineTurnStatus();
            return;
        }
        if (activeGame === 'bottleneck' && bottleneckGame) {
            isBottleneckDiceBusy = false;
            bottleneckGame.isLocked = false;
            bottleneckGame.currentPlayerIndex = s.currentPlayerIndex;
            bottleneckGame.currentPlayer = s.currentPlayer;
            bottleneckGame.currentRoll = s.currentRoll;
            bottleneckGame.diceRolledThisTurn = !!s.diceRolledThisTurn;
            bottleneckGame.consecutiveBonusRolls = s.consecutiveBonusRolls || 0;
            bottleneckGame.winner = s.winner || null;
            bottleneckGame.winners = Array.isArray(s.winners) ? [...s.winners] : [];
            if (s.playerHasCaptured) bottleneckGame.playerHasCaptured = { ...s.playerHasCaptured };
            if (s.tokens) bottleneckGame.tokens = JSON.parse(JSON.stringify(s.tokens));
            currentValidBottleneckMoves = (bottleneckGame.diceRolledThisTurn && typeof bottleneckGame.getValidMoves === 'function')
                ? bottleneckGame.getValidMoves(bottleneckGame.currentPlayer, bottleneckGame.currentRoll)
                : [];
            ui.renderBottleneckBoard(bottleneckGame.getState(), currentValidBottleneckMoves);
            updateOnlineTurnStatus();
        }
    }

    function isLocalEngineBusy() {
        if (activeGame === 'ludo') return isLudoBusy;
        if (activeGame === 'bottleneck') return isBottleneckDiceBusy || bottleneckGame.isLocked;
        if (activeGame === 'carrom') return !!(window.carromEngine && window.carromEngine.isMoving);
        return false;
    }

    function drainRemoteActionQueue() {
        if (remoteActionQueue.length === 0 || isLocalEngineBusy()) return;
        const nextMsg = remoteActionQueue.shift();
        processRemoteAction(nextMsg);
    }

    function processRemoteAction(msg) {
        if (!msg || !msg.action) return;
        const p = msg.payload || {};

        if (msg.action === 'ludo_roll' && activeGame === 'ludo' && window.ludoEngine) {
            animateLudoDiceRoll(p.pid, () => {
                updateOnlineTurnStatus();
            }, p.value);
            return;
        }

        if (msg.action === 'ludo_move' && activeGame === 'ludo' && window.ludoEngine) {
            handleLudoTokenClick(p.pid, p.tokenId, true);
            return;
        }

        if (msg.action === 'bottleneck_roll' && activeGame === 'bottleneck') {
            handleBottleneckDiceRoll(p.pid, p.roll, true);
            return;
        }

        if (msg.action === 'bottleneck_move' && activeGame === 'bottleneck') {
            executeBottleneckMove(p.tokenId, !!p.isPairMove, true);
            return;
        }

        if (msg.action === 'carrom_shoot' && activeGame === 'carrom' && window.carromEngine) {
            window.carromEngine.setStrikerPosition(p.strikerX, true);
            window.carromEngine.shoot(p.angle, p.power, true);
            updateOnlineTurnStatus();
            return;
        }

        if (msg.action === 'carrom_state_sync' && activeGame === 'carrom' && window.carromEngine) {
            window.carromEngine.applyNetworkSnapshot(p);
            updateOnlineTurnStatus();
        }
    }

    bindMenuAction('openOnlineModalBtn', () => openOnlineModalForGame('ludo'));
    bindMenuAction('startLudoOnline', () => openOnlineModalForGame('ludo'));
    bindMenuAction('startBottleneckOnline', () => openOnlineModalForGame('bottleneck'));
    bindMenuAction('startCarromOnline', () => openOnlineModalForGame('carrom'));

    bindModalAction('onlineCloseBtn', () => {
        if (onlineModal) onlineModal.classList.add('hidden');
        if (window.onlineManager && !window.onlineManager.inMatch) {
            window.onlineManager.disconnect(true);
        }
    });

    bindMenuAction('onlineServerToggleBtn', () => {
        if (onlineServerSettingsBox) onlineServerSettingsBox.classList.toggle('hidden');
    });

    bindMenuAction('onlineSaveUrlBtn', () => {
        if (window.onlineManager && onlineWorkerUrlInput) {
            const saved = window.onlineManager.setWorkerBaseUrl(onlineWorkerUrlInput.value);
            onlineWorkerUrlInput.value = saved;
            clearOnlineError();
        }
    });

    bindMenuAction('onlineHostCreateBtn', async () => {
        clearOnlineError();
        const hostBtn = document.getElementById('onlineHostCreateBtn');
        const btnTextEl = hostBtn?.querySelector('.btn-text');
        if (hostBtn) hostBtn.disabled = true;
        if (btnTextEl) btnTextEl.textContent = 'CONNECTING...';

        const pName = (document.getElementById('playerNameInput')?.value || 'Host').trim() || 'Host';
        try {
            const pCount = preferredOnlineGame === 'carrom' ? 2 : 4;
            await window.onlineManager.createRoom({
                gameType: preferredOnlineGame,
                playerCount: pCount,
                ruleVariant: 'freestyle',
                playerName: pName
            });
        } catch (err) {
            showOnlineError(err.message || 'Could not create room');
        } finally {
            if (hostBtn) hostBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = 'HOST NEW ROOM';
        }
    });

    bindMenuAction('onlineJoinRoomBtn', async () => {
        clearOnlineError();
        const joinBtn = document.getElementById('onlineJoinRoomBtn');
        const btnTextEl = joinBtn?.querySelector('.btn-text');
        if (joinBtn) joinBtn.disabled = true;
        if (btnTextEl) btnTextEl.textContent = '...';

        const code = (onlineJoinRoomInput?.value || '').trim().toUpperCase();
        const pName = (document.getElementById('playerNameInput')?.value || 'Player').trim() || 'Player';
        try {
            await window.onlineManager.joinRoom({ roomId: code, playerName: pName });
        } catch (err) {
            showOnlineError(err.message || 'Could not join room');
        } finally {
            if (joinBtn) joinBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = 'JOIN';
        }
    });

    bindMenuAction('onlineCopyCodeBtn', () => {
        const code = onlineRoomCodeDisplay?.textContent || '';
        if (code && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).catch(() => {});
        }
    });

    const pushHostSettings = () => {
        if (!window.onlineManager || !window.onlineManager.isHost) return;
        const gType = onlineGameSelect?.value || 'ludo';
        const rawCount = onlinePlayerCountSelect?.value || '4';
        const pCount = gType === 'carrom' ? 2 : (gType === 'ludo' && rawCount === '2v2' ? '2v2' : (parseInt(rawCount, 10) || 4));
        const rVar = onlineCarromRuleSelect?.value || 'freestyle';
        window.onlineManager.updateSettings({ gameType: gType, playerCount: pCount, ruleVariant: rVar });
    };

    if (onlineGameSelect) onlineGameSelect.addEventListener('change', pushHostSettings);
    if (onlinePlayerCountSelect) onlinePlayerCountSelect.addEventListener('change', pushHostSettings);
    if (onlineCarromRuleSelect) onlineCarromRuleSelect.addEventListener('change', pushHostSettings);

    bindMenuAction('onlineStartMatchBtn', () => {
        if (window.onlineManager && window.onlineManager.isHost) {
            window.onlineManager.startGame();
        }
    });

    bindMenuAction('onlineLeaveRoomBtn', () => {
        if (window.onlineManager) window.onlineManager.disconnect(true);
        if (onlineEntryPanel) onlineEntryPanel.classList.remove('hidden');
        if (onlineRoomPanel) onlineRoomPanel.classList.add('hidden');
    });

    document.querySelectorAll('.online-emoji-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const emoji = btn.getAttribute('data-emoji') || '🎉';
            if (gameMode === 'online' && window.onlineManager && window.onlineManager.inMatch) {
                window.onlineManager.sendAction('chat_emoji', { emoji });
                showEmojiReactionToast('You', emoji);
            }
        });
    });

    // Simulated Test Ads (Menu/Lobby Banner + Post-Match Interstitial)
    let interstitialTimerId = null;
    let interstitialPendingCallback = null;

    function showTestInterstitialAd(onAfterClose) {
        const modal = document.getElementById('testInterstitialModal');
        const closeBtn = document.getElementById('testInterstitialCloseBtn');
        const feedback = document.getElementById('testInterstitialFeedback');
        if (!modal || !closeBtn) return false;

        if (interstitialTimerId) {
            clearInterval(interstitialTimerId);
            interstitialTimerId = null;
        }
        window._matchEndedForAd = false;
        interstitialPendingCallback = typeof onAfterClose === 'function' ? onAfterClose : null;
        if (feedback) feedback.classList.add('hidden');

        let remaining = 3;
        closeBtn.disabled = true;
        closeBtn.textContent = `Wait ${remaining}s`;
        modal.classList.remove('hidden');

        interstitialTimerId = setInterval(() => {
            remaining -= 1;
            if (remaining > 0) {
                closeBtn.textContent = `Wait ${remaining}s`;
            } else {
                clearInterval(interstitialTimerId);
                interstitialTimerId = null;
                closeBtn.disabled = false;
                closeBtn.textContent = '✕ Close Ad';
            }
        }, 1000);
        return true;
    }

    const closeInterstitialBtn = document.getElementById('testInterstitialCloseBtn');
    if (closeInterstitialBtn) {
        closeInterstitialBtn.addEventListener('click', () => {
            if (closeInterstitialBtn.disabled) return;
            const modal = document.getElementById('testInterstitialModal');
            if (modal) modal.classList.add('hidden');
            const cb = interstitialPendingCallback;
            interstitialPendingCallback = null;
            if (cb) cb();
        });
    }

    const interstitialCtaBtn = document.getElementById('testInterstitialCtaBtn');
    if (interstitialCtaBtn) {
        interstitialCtaBtn.addEventListener('click', () => {
            const feedback = document.getElementById('testInterstitialFeedback');
            if (feedback) feedback.classList.remove('hidden');
        });
    }

    const bindTestBanner = (bannerId, tapId, closeId) => {
        const banner = document.getElementById(bannerId);
        const tapArea = document.getElementById(tapId);
        const closeBtn = document.getElementById(closeId);
        if (tapArea) {
            tapArea.addEventListener('click', () => {
                const sub = tapArea.querySelector('.test-ad-sub');
                if (sub) {
                    const prev = sub.textContent;
                    sub.textContent = '✓ Test banner click recorded';
                    setTimeout(() => { sub.textContent = prev; }, 1600);
                }
            });
        }
        if (closeBtn && banner) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                banner.classList.add('hidden');
            });
        }
    };
    bindTestBanner('menuTestAdBanner', 'menuTestAdTap', 'menuTestAdCloseBtn');
    bindTestBanner('lobbyTestAdBanner', 'lobbyTestAdTap', 'lobbyTestAdCloseBtn');
    bindTestBanner('gameTestAdBanner', 'gameTestAdTap', 'gameTestAdCloseBtn');

    bindModalAction('opponentExitHomeBtn', () => returnToLandingScreen());
    bindModalAction('opponentExitStayBtn', () => {
        const modal = document.getElementById('opponentExitedModal');
        if (modal) modal.classList.add('hidden');
    });

    // Start with Landing Hub
    ui.showLandingScreen();
});
