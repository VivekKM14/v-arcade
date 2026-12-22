/**
 * UIManager - Visual View Controller
 * Handles DOM rendering, SVG ray overlays, token placement, animations, and modal windows.
 */

class UIManager {
    constructor() {
        this.NODE_POSITIONS = {
            0: { left: '14%', top: '14%' },
            1: { left: '50%', top: '14%' },
            2: { left: '86%', top: '14%' },
            3: { left: '14%', top: '50%' },
            4: { left: '50%', top: '50%' },
            5: { left: '86%', top: '50%' },
            6: { left: '14%', top: '86%' },
            7: { left: '50%', top: '86%' },
            8: { left: '86%', top: '86%' }
        };

        this.SVG_COORDS = {
            0: { x: 70, y: 70 },
            1: { x: 250, y: 70 },
            2: { x: 430, y: 70 },
            3: { x: 70, y: 250 },
            4: { x: 250, y: 250 },
            5: { x: 430, y: 250 },
            6: { x: 70, y: 430 },
            7: { x: 250, y: 430 },
            8: { x: 430, y: 430 }
        };

        this.cacheElements();
    }

    cacheElements() {
        this.landingScreen = document.getElementById('landingScreen');
        this.mainAppContainer = document.getElementById('mainAppContainer');
        this.activeGameTitle = document.getElementById('activeGameTitle');
        this.alignmentGameView = document.getElementById('alignmentGameView');
        this.bottleneckGameView = document.getElementById('bottleneckGameView');
        this.carromGameView = document.getElementById('carromGameView');

        // Alignment Elements
        this.boardWrapper = document.getElementById('boardWrapper');
        this.boardNodes = document.querySelectorAll('#alignmentGameView .board-node');
        this.tokensContainer = document.getElementById('tokensContainer');
        this.svgMoveRays = document.getElementById('svgMoveRays');
        this.winRay = document.getElementById('winRay');
        
        this.turnBanner = document.getElementById('turnBanner');
        this.turnText = document.getElementById('turnText');

        this.playerCard1 = document.getElementById('playerCard1');
        this.playerCard2 = document.getElementById('playerCard2');
        this.p1Score = document.getElementById('p1Score');
        this.p2Score = document.getElementById('p2Score');
        this.p1TokensDots = document.getElementById('p1TokensDots');
        this.p2TokensDots = document.getElementById('p2TokensDots');
        this.startPlayActionBtn = document.getElementById('startPlayActionBtn');
        this.resetBtn = document.getElementById('resetBtn');

        // Bottleneck Elements
        this.bottleneckTurnBanner = document.getElementById('bottleneckTurnBanner');
        this.bottleneckTurnText = document.getElementById('bottleneckTurnText');
        this.rollDiceBtn = document.getElementById('rollDiceBtn');
        this.diceDisplay = document.getElementById('diceDisplay');
        this.diceValue = document.getElementById('diceValue');
        this.bottleneckTokensLayer = document.getElementById('bottleneckTokensLayer');

        // Modals
        this.winModal = document.getElementById('winModal');
        this.winModalTitle = document.getElementById('winModalTitle');
        this.winModalSub = document.getElementById('winModalSub');

        this.rulesModal = document.getElementById('rulesModal');
        this.exitModal = document.getElementById('exitModal');
        this.pawnChoiceModal = document.getElementById('pawnChoiceModal');
    }

    showLandingScreen() {
        this.hideWinModal();
        this.hideRulesModal();
        this.hideExitModal();
        this.hidePawnChoiceModal();
        const landing = this.landingScreen || document.getElementById('landingScreen');
        const main = this.mainAppContainer || document.getElementById('mainAppContainer');
        if (landing) {
            landing.classList.remove('hidden');
            // Prevent delayed mobile ghost clicks from hitting buttons/selects underneath a just-closed modal
            landing.style.pointerEvents = 'none';
            if (this._landingUnlockTimer) clearTimeout(this._landingUnlockTimer);
            this._landingUnlockTimer = setTimeout(() => {
                landing.style.pointerEvents = '';
                this._landingUnlockTimer = null;
            }, 380);
        }
        if (main) main.classList.add('hidden');
    }

    hideLandingScreen() {
        const landing = this.landingScreen || document.getElementById('landingScreen');
        const main = this.mainAppContainer || document.getElementById('mainAppContainer');
        if (landing) landing.classList.add('hidden');
        if (main) main.classList.remove('hidden');
    }

    showAlignmentView(mode = 'pvp') {
        this.hideWinModal();
        this.hideRulesModal();
        this.hideExitModal();
        this.hidePawnChoiceModal();
        const title = this.activeGameTitle || document.getElementById('activeGameTitle');
        if (title) {
            title.textContent = mode === 'ai' ? 'ALIGNMENT (vs AI)' : 'ALIGNMENT (Pass & Play)';
        }
        const alignView = this.alignmentGameView || document.getElementById('alignmentGameView');
        const bottleView = this.bottleneckGameView || document.getElementById('bottleneckGameView');
        const ludoView = document.getElementById('ludoGameView');
        const carromView = this.carromGameView || document.getElementById('carromGameView');

        if (alignView) alignView.classList.remove('hidden');
        if (bottleView) bottleView.classList.add('hidden');
        if (ludoView) ludoView.classList.add('hidden');
        if (carromView) carromView.classList.add('hidden');
    }

    showBottleneckView(mode = 'pvp') {
        this.hideWinModal();
        this.hideRulesModal();
        this.hideExitModal();
        this.hidePawnChoiceModal();
        const title = this.activeGameTitle || document.getElementById('activeGameTitle');
        if (title) {
            title.textContent = mode === 'ai' ? 'INDIAN LUDO (vs AI)' : 'INDIAN LUDO (Pass & Play)';
        }
        const alignView = this.alignmentGameView || document.getElementById('alignmentGameView');
        const bottleView = this.bottleneckGameView || document.getElementById('bottleneckGameView');
        const ludoView = document.getElementById('ludoGameView');
        const carromView = this.carromGameView || document.getElementById('carromGameView');

        if (alignView) alignView.classList.add('hidden');
        if (bottleView) bottleView.classList.remove('hidden');
        if (ludoView) ludoView.classList.add('hidden');
        if (carromView) carromView.classList.add('hidden');
    }

    render(gameState, isStarted = true) {
        this.renderTokens(gameState);
        this.updateHUD(gameState, isStarted);
        if (isStarted) {
            this.renderMoveRays(gameState);
            this.updateNodeHighlights(gameState);
        } else {
            if (this.svgMoveRays) this.svgMoveRays.innerHTML = '';
            if (this.boardNodes) {
                this.boardNodes.forEach(nodeEl => {
                    nodeEl.classList.remove('selected', 'valid-dest', 'valid-target');
                });
            }
        }
    }

    createAlignmentDiscSVG(player) {
        const gradId = `alignDiscGrad_${player}`;
        const mainColor = `var(--p${player}-color, ${player === 1 ? '#00f2fe' : '#ff4d6d'})`;
        const midColor = `var(--p${player}-mid, ${player === 1 ? '#0088ff' : '#c9184a'})`;
        const darkColor = `var(--p${player}-dark, ${player === 1 ? '#002288' : '#590d22'})`;
        return `
            <svg class="disc-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
                <defs>
                    <radialGradient id="${gradId}" cx="32%" cy="28%" r="72%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
                        <stop offset="25%" stop-color="${mainColor}" />
                        <stop offset="70%" stop-color="${midColor}" />
                        <stop offset="100%" stop-color="${darkColor}" />
                    </radialGradient>
                    <filter id="alignDiscShadow_${player}" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="rgba(0,0,0,0.6)"/>
                    </filter>
                </defs>
                <circle cx="50" cy="50" r="44" fill="url(#${gradId})" stroke="${mainColor}" stroke-width="3.5" filter="url(#alignDiscShadow_${player})"/>
                <circle cx="50" cy="50" r="32" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2.5" stroke-dasharray="8 5"/>
                <circle cx="40" cy="36" r="10" fill="rgba(255,255,255,0.6)" />
            </svg>
        `;
    }

    createPawnSVG(player) {
        const fallbackColors = {
            1: { main: '#00f2fe', mid: '#0066ff', dark: '#002699' },
            2: { main: '#ff4d6d', mid: '#c9184a', dark: '#590d22' },
            3: { main: '#2ecc71', mid: '#27ae60', dark: '#145a32' },
            4: { main: '#c084fc', mid: '#9333ea', dark: '#3b0764' }
        };
        const fb = fallbackColors[player] || fallbackColors[1];
        const mainColor = fb.main;
        const midColor = fb.mid;
        const darkColor = fb.dark;
        const gradId = `pawnGrad_${player}`;
        return `
            <svg class="pawn-svg" viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet">
                <defs>
                    <radialGradient id="${gradId}" cx="35%" cy="28%" r="72%">
                        <stop offset="0%" stop-color="#ffffff" />
                        <stop offset="30%" stop-color="${mainColor}" />
                        <stop offset="75%" stop-color="${midColor}" />
                        <stop offset="100%" stop-color="${darkColor}" />
                    </radialGradient>
                </defs>
                <ellipse cx="50" cy="112" rx="36" ry="7" fill="rgba(0,0,0,0.45)" />
                <path d="M 16,108 Q 50,116 84,108 L 80,95 Q 50,101 20,95 Z" fill="url(#${gradId})" />
                <path d="M 23,95 C 28,74 34,58 40,46 Q 50,43 60,46 C 66,58 72,74 77,95 Z" fill="url(#${gradId})" />
                <ellipse cx="50" cy="45" rx="17" ry="5" fill="url(#${gradId})" />
                <circle cx="50" cy="25" r="18" fill="url(#${gradId})" />
                <ellipse cx="43" cy="18" rx="6" ry="4" fill="rgba(255,255,255,0.75)" />
            </svg>
        `;
    }

    renderTokens(gameState) {
        if (!this.tokensContainer) return;
        const currentTokensOnBoard = {};
        for (let i = 0; i < 9; i++) {
            if (gameState.board[i] === 1 || gameState.board[i] === 2) {
                currentTokensOnBoard[i] = gameState.board[i];
            }
        }

        const existingTokenEls = Array.from(this.tokensContainer.querySelectorAll('.token-piece'));
        existingTokenEls.forEach(el => {
            const node = parseInt(el.getAttribute('data-node'), 10);
            if (!currentTokensOnBoard[node] || currentTokensOnBoard[node] !== parseInt(el.getAttribute('data-player'), 10)) {
                el.remove();
            }
        });

        Object.keys(currentTokensOnBoard).forEach(nodeStr => {
            const node = parseInt(nodeStr, 10);
            const player = currentTokensOnBoard[node];

            let tokenEl = this.tokensContainer.querySelector(`.token-piece[data-node="${node}"]`);

            if (!tokenEl) {
                tokenEl = document.createElement('div');
                tokenEl.className = `token-piece alignment-token ${player === 1 ? 'p1-token' : 'p2-token'}`;
                tokenEl.setAttribute('data-node', node);
                tokenEl.setAttribute('data-player', player);
                tokenEl.innerHTML = this.createAlignmentDiscSVG(player);

                const pos = this.NODE_POSITIONS[node];
                tokenEl.style.left = pos.left;
                tokenEl.style.top = pos.top;

                this.tokensContainer.appendChild(tokenEl);
            } else {
                const pos = this.NODE_POSITIONS[node];
                tokenEl.style.left = pos.left;
                tokenEl.style.top = pos.top;
                tokenEl.className = `token-piece alignment-token ${player === 1 ? 'p1-token' : 'p2-token'}`;
                tokenEl.setAttribute('data-player', player);
                if (!tokenEl.querySelector('.disc-svg')) {
                    tokenEl.innerHTML = this.createAlignmentDiscSVG(player);
                }
            }

            tokenEl.classList.toggle('selected', gameState.selectedNode === node);
        });
    }

    updateHUD(gameState, isStarted = true) {
        if (!this.turnBanner || !this.turnText) return;

        if (!isStarted) {
            this.turnBanner.className = 'turn-banner game-ready-turn';
            this.turnText.textContent = '🎯 ALIGNMENT READY — TAP START PLAYING';

            if (this.startPlayActionBtn) this.startPlayActionBtn.classList.remove('hidden');
            if (this.resetBtn) this.resetBtn.classList.add('hidden');

            if (this.playerCard1) this.playerCard1.classList.remove('active');
            if (this.playerCard2) this.playerCard2.classList.remove('active');
        } else {
            this.turnBanner.className = `turn-banner p${gameState.currentPlayer}-turn`;
            
            if (gameState.phase === 'placement') {
                this.turnText.textContent = `PLAYER ${gameState.currentPlayer}'S TURN (PLACE TOKEN)`;
            } else {
                this.turnText.textContent = `PLAYER ${gameState.currentPlayer}'S TURN (SLIDE TOKEN)`;
            }

            if (this.startPlayActionBtn) this.startPlayActionBtn.classList.add('hidden');
            if (this.resetBtn) this.resetBtn.classList.remove('hidden');

            if (this.playerCard1) this.playerCard1.classList.toggle('active', gameState.currentPlayer === 1);
            if (this.playerCard2) this.playerCard2.classList.toggle('active', gameState.currentPlayer === 2);
        }

        this.updateInventoryDots(this.p1TokensDots, gameState.p1Unplaced ?? 3);
        this.updateInventoryDots(this.p2TokensDots, gameState.p2Unplaced ?? 3);
    }

    updateInventoryDots(container, unplacedCount) {
        if (!container) return;
        const dots = container.querySelectorAll('.dot');
        dots.forEach((dot, index) => {
            dot.classList.toggle('used', index >= unplacedCount);
        });
    }

    renderMoveRays(gameState) {
        if (!this.svgMoveRays) return;
        this.svgMoveRays.innerHTML = '';

        const validDests = gameState.validDestinations || gameState.validMoves || [];
        if (gameState.selectedNode === null || !validDests || validDests.length === 0) return;

        const fromCoord = this.SVG_COORDS[gameState.selectedNode];

        validDests.forEach(toNode => {
            const toCoord = this.SVG_COORDS[toNode];
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', fromCoord.x);
            line.setAttribute('y1', fromCoord.y);
            line.setAttribute('x2', toCoord.x);
            line.setAttribute('y2', toCoord.y);
            line.setAttribute('class', 'svg-move-ray');
            this.svgMoveRays.appendChild(line);
        });
    }

    updateNodeHighlights(gameState) {
        if (!this.boardNodes) return;
        const validDests = gameState.validDestinations || gameState.validMoves || [];
        this.boardNodes.forEach(nodeEl => {
            const index = parseInt(nodeEl.getAttribute('data-index'), 10);
            nodeEl.classList.remove('selected', 'valid-dest', 'valid-target');

            if (gameState.selectedNode === index) {
                nodeEl.classList.add('selected');
            }
            if (gameState.phase === 'placement') {
                if (gameState.board[index] === null) {
                    nodeEl.classList.add('valid-dest', 'valid-target');
                }
            } else if (validDests.includes(index)) {
                nodeEl.classList.add('valid-dest', 'valid-target');
            }
        });
    }

    renderWinningRay(winLine) {
        if (!this.winRay) return;
        if (!winLine || winLine.length < 3) {
            this.winRay.classList.add('hidden');
            return;
        }

        const startCoord = this.SVG_COORDS[winLine[0]];
        const endCoord = this.SVG_COORDS[winLine[2]];

        this.winRay.setAttribute('x1', startCoord.x);
        this.winRay.setAttribute('y1', startCoord.y);
        this.winRay.setAttribute('x2', endCoord.x);
        this.winRay.setAttribute('y2', endCoord.y);
        this.winRay.classList.remove('hidden');
    }

    // --------------------------------------------------------------------------
    // Bottleneck Race UI Rendering
    // --------------------------------------------------------------------------
    // --------------------------------------------------------------------------
    // Bottleneck Race UI Rendering
    // --------------------------------------------------------------------------
    renderBottleneckBoard(state, validMoves = []) {
        if (!this.bottleneckTokensLayer) return;

        this.bottleneckTokensLayer.innerHTML = '';

        const playerNames = { 1: 'P1 🔵', 2: 'P2 🔴', 3: 'P3 🟢', 4: 'P4 🟣' };
        const diceIcons = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅', '7', '⚅']; // custom 8 face
        const activePlayersList = state.activePlayers || [1, 2, 3, 4];

        if (this.bottleneckTurnBanner && this.bottleneckTurnText) {
            this.bottleneckTurnBanner.className = `turn-banner p${state.currentPlayer}-turn`;

            const hasJodiMove = validMoves.some(m => m.isPairMove);
            const jodiNote = hasJodiMove ? ' 👥 [JODI MOVE READY]' : '';

            if (!state.diceRolledThisTurn) {
                this.bottleneckTurnText.textContent = `${playerNames[state.currentPlayer]}'S TURN - ROLL COWRIES!`;
            } else if (validMoves.length > 0) {
                const extraMsg = (state.currentRoll === 4 || state.currentRoll === 8) ? ' 🎉 BONUS ROLL NEXT!' : '';
                this.bottleneckTurnText.textContent = `${playerNames[state.currentPlayer]} ROLLED [${state.currentRoll}] - TAP PAWN TO MOVE!${jodiNote}${extraMsg}`;
            } else {
                this.bottleneckTurnText.textContent = `${playerNames[state.currentPlayer]} ROLLED [${state.currentRoll}] - NO MOVES POSSIBLE! TURN PASSED`;
            }
        }

        // Update 4 Corner Player Cards & Corner Dice Buttons for Bottleneck
        for (let p = 1; p <= 4; p++) {
            const corner = document.getElementById(`btCorner_${p}`);
            const diceBtn = document.getElementById(`btDiceBtn_${p}`);
            const diceVal = document.getElementById(`btDiceVal_${p}`);
            const nameSpan = document.getElementById(`btName_${p}`);
            const isActive = activePlayersList.includes(p);

            if (corner) {
                corner.style.display = isActive ? 'flex' : 'none';
                corner.style.visibility = isActive ? 'visible' : 'hidden';
                if (p === state.currentPlayer) corner.classList.add('active-turn');
                else corner.classList.remove('active-turn');
            }

            if (diceBtn) {
                if (p === state.currentPlayer) {
                    diceBtn.classList.add('active-dice');
                    diceBtn.classList.remove('inactive-dice');
                    diceBtn.style.pointerEvents = state.diceRolledThisTurn ? 'none' : 'auto';
                } else {
                    diceBtn.classList.remove('active-dice');
                    diceBtn.classList.add('inactive-dice');
                    diceBtn.style.pointerEvents = 'none';
                }
            }

            if (diceVal) {
                if (p === state.currentPlayer && state.diceRolledThisTurn) {
                    diceVal.textContent = state.currentRoll;
                } else {
                    diceVal.textContent = '-';
                }
            }

            // Update Wait Box Gate Lock/Unlock Status
            const gateEl = document.getElementById(`p${p}GateIcon`);
            const waitBoxEl = document.getElementById(`p${p}WaitBox`);
            if (gateEl) {
                const isUnlocked = state.playerHasCaptured && state.playerHasCaptured[p];
                if (isUnlocked) {
                    gateEl.textContent = '🔓';
                    gateEl.setAttribute('class', 'gate-icon gate-unlocked');
                    if (waitBoxEl) waitBoxEl.classList.add('unlocked-wait-box');
                } else {
                    gateEl.textContent = '🔒';
                    gateEl.setAttribute('class', 'gate-icon gate-locked');
                    if (waitBoxEl) waitBoxEl.classList.remove('unlocked-wait-box');
                }
            }
        }

        const validTokenIds = [];
        validMoves.forEach(m => {
            if (m.tokenIds && Array.isArray(m.tokenIds)) {
                validTokenIds.push(...m.tokenIds);
            } else if (m.tokenId !== undefined) {
                validTokenIds.push(m.tokenId);
            }
        });

        // Render Tokens for active players only with smaller home base token scaling
        activePlayersList.forEach(p => {
            if (!state.tokens || !state.tokens[p]) return;
            state.tokens[p].forEach(token => {
                const pos = this.getBottleneckTokenCoords(p, token.step, token.id, state);
                if (!pos) return;

                const tokenEl = document.createElement('div');
                tokenEl.className = `token-piece bottleneck-token p${p}-token`;
                if (!token.hasStarted && token.step === 0) tokenEl.classList.add('at-base-token');
                if (token.isJodi) tokenEl.classList.add('is-jodi-token');

                tokenEl.setAttribute('data-player', p);
                tokenEl.setAttribute('data-token-id', token.id);
                tokenEl.innerHTML = this.createPawnSVG(p);
                tokenEl.style.left = pos.left;
                tokenEl.style.top = pos.top;

                if (token.isJodi) {
                    const jodiBadge = document.createElement('span');
                    jodiBadge.className = 'jodi-badge';
                    jodiBadge.textContent = '👥';
                    tokenEl.appendChild(jodiBadge);
                }

                if (p === state.currentPlayer && validTokenIds.includes(token.id)) {
                    tokenEl.classList.add('selected', 'valid-dest');
                }

                this.bottleneckTokensLayer.appendChild(tokenEl);
            });
        });
    }

    animateDiceRoll(value, callback, activePlayer = 1) {
        if (this.diceDisplay) this.diceDisplay.classList.add('rolling');
        const cornerDiceVal = document.getElementById(`btDiceVal_${activePlayer}`);
        const cornerDiceBtn = document.getElementById(`btDiceBtn_${activePlayer}`);
        if (cornerDiceBtn) {
            cornerDiceBtn.classList.add('rolling-3d-dice');
            cornerDiceBtn.style.pointerEvents = 'none';
        }

        const faces = [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 8, 8];
        const diceFlickDelays = [40, 45, 50, 55, 65, 75, 90, 110, 135, 170];
        let stepIdx = 0;
        let lastFlickFace = -1;

        const runStep = () => {
            if (stepIdx < diceFlickDelays.length) {
                let randVal;
                do {
                    randVal = faces[Math.floor(Math.random() * faces.length)];
                } while (randVal === lastFlickFace);
                lastFlickFace = randVal;

                if (this.diceValue) this.diceValue.textContent = randVal;
                if (cornerDiceVal) cornerDiceVal.textContent = randVal;
                const delay = diceFlickDelays[stepIdx++];
                setTimeout(runStep, delay);
            } else {
                if (this.diceValue) this.diceValue.textContent = value;
                if (cornerDiceVal) cornerDiceVal.textContent = value;
                if (this.diceDisplay) this.diceDisplay.classList.remove('rolling');
                if (cornerDiceBtn) {
                    cornerDiceBtn.classList.remove('rolling-3d-dice');
                    cornerDiceBtn.classList.add('dice-landed-bounce');
                    setTimeout(() => {
                        cornerDiceBtn.classList.remove('dice-landed-bounce');
                        cornerDiceBtn.style.pointerEvents = '';
                    }, 450);
                }
                if (window.audio && window.audio.playDiceLanding) {
                    try { window.audio.playDiceLanding(); } catch (_) {}
                }
                if (callback) callback();
            }
        };

        setTimeout(runStep, 40);
    }

    getBottleneckTokenCoords(player, step, tokenId, state = null) {
        let coord = { x: 2, y: 2 };
        const paths = (typeof window.BottleneckRaceEngine !== 'undefined') ? window.BottleneckRaceEngine.FULL_PATHS : null;
        if (paths && paths[player]) {
            const path = paths[player];
            if (step <= 0) coord = path[0];
            else if (step >= path.length) coord = path[path.length - 1];
            else {
                coord = path[step];
            }
        }

        const centerX = 18 + coord.x * 16;
        const centerY = 18 + coord.y * 16;

        const tokenObj = (state && state.tokens && state.tokens[player]) ? state.tokens[player].find(t => t.id === tokenId) : null;
        const isWaitingInBase = tokenObj ? (!tokenObj.hasStarted && tokenObj.step === 0) : (step === 0);

        if (isWaitingInBase) {
            const baseOffsets = [
                { dx: 0, dy: -3.2 },   // Top corner of diamond
                { dx: 3.2, dy: 0 },    // Right corner of diamond
                { dx: 0, dy: 3.2 },    // Bottom corner of diamond
                { dx: -3.2, dy: 0 }    // Left corner of diamond
            ];
            const off = baseOffsets[tokenId] || { dx: 0, dy: 0 };
            return { left: `${centerX + off.dx}%`, top: `${centerY + off.dy}%` };
        }

        // Stacking offsets for tokens sharing the same cell in play
        if (state && state.tokens && paths) {
            const activePlayers = state.activePlayers || [1, 2, 3, 4];
            const coOccupants = [];
            for (const p of activePlayers) {
                if (!state.tokens[p]) continue;
                state.tokens[p].forEach(t => {
                    if (t.hasStarted && t.step !== 24) {
                        let c = paths[p] ? paths[p][t.step] : { x: 2, y: 2 };
                        if (c.x === coord.x && c.y === coord.y) {
                            coOccupants.push({ player: p, tokenId: t.id });
                        }
                    }
                });
            }

            if (coOccupants.length > 1) {
                const index = coOccupants.findIndex(o => o.player === player && o.tokenId === tokenId);
                const offsets = [
                    { dx: -2.2, dy: -2.2 },
                    { dx: 2.2, dy: 2.2 },
                    { dx: -2.2, dy: 2.2 },
                    { dx: 2.2, dy: -2.2 }
                ];
                const off = offsets[index % 4] || { dx: 0, dy: 0 };
                return { left: `${centerX + off.dx}%`, top: `${centerY + off.dy}%` };
            }
        }

        return { left: `${centerX}%`, top: `${centerY}%` };
    }

    animateBottleneckStepByStepMove(player, tokenId, fromStep, roll, moveInfo, gameState, onStep, onComplete) {
        if (!this.bottleneckTokensLayer) {
            if (onComplete) onComplete();
            return;
        }

        const paths = window.BottleneckRaceEngine ? window.BottleneckRaceEngine.FULL_PATHS : null;
        if (!paths || !paths[player]) {
            if (onComplete) onComplete();
            return;
        }

        const playerPath = paths[player];
        let stepCoords = [];
        if (moveInfo && moveInfo.pathCoords && Array.isArray(moveInfo.pathCoords) && moveInfo.pathCoords.length > 0) {
            stepCoords = moveInfo.pathCoords;
        } else {
            const targetStep = (moveInfo && moveInfo.targetStep !== undefined) ? moveInfo.targetStep : Math.min(fromStep === 0 ? roll : fromStep + roll, playerPath.length - 1);
            const stepsToTake = (fromStep === 0 && (!moveInfo || !moveInfo.hasStarted)) ? targetStep : Math.max(0, targetStep - fromStep);
            for (let i = 1; i <= stepsToTake; i++) {
                let s = (fromStep === 0 && (!moveInfo || !moveInfo.hasStarted)) ? i : (fromStep + i);
                if (s >= playerPath.length) s = playerPath.length - 1;
                const coord = playerPath[s];
                if (coord) stepCoords.push(coord);
            }
        }

        const movingTokenIds = (moveInfo && moveInfo.tokenIds) ? moveInfo.tokenIds : [tokenId];
        let tokenEls = movingTokenIds.map(id => this.bottleneckTokensLayer.querySelector(`.token-piece[data-player="${player}"][data-token-id="${id}"]`)).filter(Boolean);

        if (tokenEls.length === 0) {
            this.renderBottleneckBoard(gameState, []);
            tokenEls = movingTokenIds.map(id => this.bottleneckTokensLayer.querySelector(`.token-piece[data-player="${player}"][data-token-id="${id}"]`)).filter(Boolean);
        }

        if (tokenEls.length === 0 || stepCoords.length === 0) {
            if (onComplete) onComplete();
            return;
        }

        let stepIndex = 0;
        const stepDelay = 180;

        const stepInterval = setInterval(() => {
            if (stepIndex >= stepCoords.length) {
                clearInterval(stepInterval);
                if (onComplete) onComplete();
                return;
            }

            const coord = stepCoords[stepIndex];
            const centerX = 18 + coord.x * 16;
            const centerY = 18 + coord.y * 16;

            tokenEls.forEach(tokenEl => {
                tokenEl.style.transition = 'left 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.15s ease';
                tokenEl.style.left = `${centerX}%`;
                tokenEl.style.top = `${centerY}%`;
                tokenEl.style.transform = 'translate(-50%, -60%) scale(1.3)';

                setTimeout(() => {
                    if (tokenEl) tokenEl.style.transform = 'translate(-50%, -60%) scale(1)';
                }, 100);
            });

            if (onStep) onStep(stepIndex);

            stepIndex++;
        }, stepDelay);
    }

    showBottleneckLeaderboardModal(winners = []) {
        const rankLabels = ['🥇 1st Place', '🥈 2nd Place', '🥉 3rd Place'];
        const playerNames = { 1: 'Player 1 (Cyan)', 2: 'Player 2 (Amber)', 3: 'Player 3 (Green)', 4: 'Player 4 (Purple)' };

        let leaderboardHTML = '<div class="leaderboard-podium" style="margin: 15px 0; text-align: left; display: flex; flex-direction: column; gap: 8px;">';
        winners.forEach((p, idx) => {
            const label = rankLabels[idx] || `#${idx + 1}`;
            leaderboardHTML += `<div class="leaderboard-item" style="padding: 10px 14px; background: rgba(255,255,255,0.08); border-radius: 8px; display: flex; justify-content: space-between;"><span>${label}</span> <strong style="color: #ffd700;">${playerNames[p]}</strong></div>`;
        });
        leaderboardHTML += '</div>';

        if (this.winModalTitle) this.winModalTitle.textContent = `🏆 INDIAN LUDO CHAMPIONS!`;
        if (this.winModalSub) this.winModalSub.innerHTML = leaderboardHTML;
        if (this.winModal) this.winModal.classList.remove('hidden');
        window._matchEndedForAd = true;
    }

    showWinModal(winner, winnerName, subText = 'Congratulations on winning!') {
        if (this.winModalTitle) this.winModalTitle.textContent = `${winnerName.toUpperCase()} VICTORIOUS!`;
        if (this.winModalSub) this.winModalSub.textContent = subText;
        if (this.winModal) this.winModal.classList.remove('hidden');
        window._matchEndedForAd = true;
    }

    hideWinModal() {
        const win = this.winModal || document.getElementById('winModal');
        if (win) win.classList.add('hidden');
    }

    showRulesModal(activeGameKey = null) {
        const rules = this.rulesModal || document.getElementById('rulesModal');
        if (rules) {
            rules.classList.remove('hidden');
            if (activeGameKey) {
                const sec = rules.querySelector(`#ruleSection_${activeGameKey}`);
                if (sec) sec.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    hideRulesModal() {
        const rules = this.rulesModal || document.getElementById('rulesModal');
        if (rules) rules.classList.add('hidden');
    }

    updateAlignmentWinScores(p1Wins, p2Wins) {
        const p1Count = document.getElementById('alignmentP1WinsCount');
        const p2Count = document.getElementById('alignmentP2WinsCount');
        const p1ScoreCard = document.getElementById('p1Score');
        const p2ScoreCard = document.getElementById('p2Score');

        if (p1Count) p1Count.textContent = `${p1Wins} Wins`;
        if (p2Count) p2Count.textContent = `${p2Wins} Wins`;
        if (p1ScoreCard) p1ScoreCard.textContent = `${p1Wins} Wins`;
        if (p2ScoreCard) p2ScoreCard.textContent = `${p2Wins} Wins`;
    }

    isWinModalVisible() {
        return !!(this.winModal && !this.winModal.classList.contains('hidden'));
    }

    isRulesModalVisible() {
        return !!(this.rulesModal && !this.rulesModal.classList.contains('hidden'));
    }

    isExitModalVisible() {
        return !!(this.exitModal && !this.exitModal.classList.contains('hidden'));
    }

    showExitModal(mode = 'game') {
        const titleEl = document.getElementById('exitModalTitle');
        const subEl = document.querySelector('#exitModal .exit-sub');
        const homeBtn = document.getElementById('exitHomeBtn');
        const confirmBtn = document.getElementById('exitConfirmBtn');
        const cancelBtn = document.getElementById('exitCancelBtn');

        if (mode === 'menu') {
            if (titleEl) titleEl.textContent = 'EXIT APP?';
            if (subEl) subEl.textContent = 'Are you sure you want to exit the app?';
            if (homeBtn) homeBtn.classList.add('hidden');
            if (confirmBtn) confirmBtn.classList.remove('hidden');
            if (cancelBtn) cancelBtn.textContent = '✖️ Cancel';
        } else {
            if (titleEl) titleEl.textContent = 'LEAVE MATCH?';
            if (subEl) subEl.textContent = 'Return to the Main Menu or stay and play?';
            if (homeBtn) homeBtn.classList.remove('hidden');
            if (confirmBtn) confirmBtn.classList.add('hidden');
            if (cancelBtn) cancelBtn.textContent = '▶️ Stay & Play';
        }

        if (this.exitModal) this.exitModal.classList.remove('hidden');
    }

    hideExitModal() {
        if (this.exitModal) this.exitModal.classList.add('hidden');
    }

    hidePawnChoiceModal() {
        const modal = this.pawnChoiceModal || document.getElementById('pawnChoiceModal');
        if (modal) modal.classList.add('hidden');
        const legacyModal = document.getElementById('pairChoiceModal');
        if (legacyModal) legacyModal.classList.add('hidden');
    }

    showPairMoveChoiceModal(onPairChoice, onSingleChoice) {
        let modal = document.getElementById('pairChoiceModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'pairChoiceModal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-card pair-choice-card">
                    <h3 style="margin-top:0; color: var(--accent-gold); font-size:1.2rem;">👥 MERGED PAIR OPTION</h3>
                    <p style="color: var(--text-secondary); font-size:0.9rem; margin-bottom: 1.2rem;">
                        You have 2 tokens on this inside block! Choose how to move:
                    </p>
                    <div style="display:flex; gap:0.75rem; justify-content:center;">
                        <button id="btnMovePairTogether" class="menu-card-btn primary-btn" style="flex:1; font-weight:bold;">👥 Move Both</button>
                        <button id="btnMoveSingleSplit" class="menu-card-btn secondary-btn" style="flex:1;">👤 Move 1 (Split)</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        modal.classList.remove('hidden');

        const btnPair = document.getElementById('btnMovePairTogether');
        const btnSingle = document.getElementById('btnMoveSingleSplit');

        const cleanup = () => {
            modal.classList.add('hidden');
        };

        btnPair.onclick = (e) => {
            if (e) e.stopPropagation();
            cleanup();
            if (onPairChoice) onPairChoice();
        };

        btnSingle.onclick = (e) => {
            if (e) e.stopPropagation();
            cleanup();
            if (onSingleChoice) onSingleChoice();
        };
    }

    showLudoView(mode) {
        this.hidePawnChoiceModal();
        if (this.alignmentGameView) this.alignmentGameView.classList.add('hidden');
        if (this.bottleneckGameView) this.bottleneckGameView.classList.add('hidden');
        const carromView = this.carromGameView || document.getElementById('carromGameView');
        if (carromView) carromView.classList.add('hidden');
        const ludoView = document.getElementById('ludoGameView');
        if (ludoView) ludoView.classList.remove('hidden');

        const title = document.getElementById('activeGameTitle');
        if (title) title.textContent = 'LUDO CLASSIC';
    }

    hideLudoView() {
        const ludoView = document.getElementById('ludoGameView');
        if (ludoView) ludoView.classList.add('hidden');
    }

    showCarromView(mode = 'pvp') {
        this.hideWinModal();
        this.hideRulesModal();
        this.hideExitModal();
        this.hidePawnChoiceModal();
        if (this.alignmentGameView) this.alignmentGameView.classList.add('hidden');
        if (this.bottleneckGameView) this.bottleneckGameView.classList.add('hidden');
        const ludoView = document.getElementById('ludoGameView');
        if (ludoView) ludoView.classList.add('hidden');

        const carromView = this.carromGameView || document.getElementById('carromGameView');
        if (carromView) carromView.classList.remove('hidden');

        const title = this.activeGameTitle || document.getElementById('activeGameTitle');
        if (title) {
            title.textContent = mode === 'ai' ? 'CARROM (vs AI)' : 'CARROM (Pass & Play)';
        }
    }

    hideCarromView() {
        const carromView = this.carromGameView || document.getElementById('carromGameView');
        if (carromView) carromView.classList.add('hidden');
    }

    renderLudoBoard(engine, onTokenClick) {
        if (!engine) return;

        // 1. Configure corner visibility based on active player count
        const allPids = [1, 2, 3, 4];
        allPids.forEach(pid => {
            const corner = document.getElementById(`ludoCorner_${pid}`);
            if (corner) {
                if (engine.activePlayerIds.includes(pid)) {
                    corner.style.display = 'flex';
                    corner.style.visibility = 'visible';
                } else {
                    corner.style.display = 'none';
                    corner.style.visibility = 'hidden';
                }
            }
        });

        const currId = engine.getCurrentPlayerId();
        const diceIcons = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
        const legalMoves = engine.diceValue ? engine.getLegalMoves(currId, engine.diceValue) : [];

        // 2. Update player corner states (names, status badges, active turn glows, dice interactive state)
        allPids.forEach(pid => {
            const corner = document.getElementById(`ludoCorner_${pid}`);
            if (!engine.activePlayerIds.includes(pid)) {
                if (corner) {
                    corner.style.visibility = 'hidden';
                    corner.style.pointerEvents = 'none';
                }
                return;
            } else {
                if (corner) {
                    corner.style.visibility = 'visible';
                    corner.style.pointerEvents = 'auto';
                }
            }

            const diceBtn = document.getElementById(`ludoDiceBtn_${pid}`);
            const diceVal = document.getElementById(`ludoDiceVal_${pid}`);
            const statusBadge = document.getElementById(`ludoStatus_${pid}`);
            const nameSpan = document.getElementById(`ludoName_${pid}`);

            const isAI = engine.vsAI && pid !== 1;
            if (nameSpan) {
                const defaultNames = { 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' };
                nameSpan.textContent = isAI ? `${defaultNames[pid]} 🤖` : defaultNames[pid];
            }

            const isCurrentTurn = (pid === currId);

            if (corner) {
                if (isCurrentTurn) {
                    corner.classList.add('active-turn');
                } else {
                    corner.classList.remove('active-turn');
                }
            }

            if (diceBtn) {
                if (isCurrentTurn) {
                    diceBtn.classList.add('active-dice');
                    diceBtn.classList.remove('inactive-dice');
                    if (isAI) {
                        diceBtn.style.pointerEvents = 'none';
                    } else if (engine.diceRolled) {
                        diceBtn.style.pointerEvents = 'none';
                    } else {
                        diceBtn.style.pointerEvents = 'auto';
                    }
                } else {
                    diceBtn.classList.remove('active-dice');
                    diceBtn.classList.add('inactive-dice');
                    diceBtn.style.pointerEvents = 'none';
                }
            }

            if (diceVal) {
                if (isCurrentTurn && engine.diceValue) {
                    diceVal.textContent = diceIcons[engine.diceValue] || engine.diceValue;
                } else {
                    diceVal.textContent = '🎲';
                }
            }

            if (statusBadge) {
                if (isCurrentTurn) {
                    if (isAI) {
                        statusBadge.textContent = engine.diceRolled ? 'THINKING...' : 'BOT ROLLING...';
                    } else if (engine.diceRolled) {
                        statusBadge.textContent = legalMoves.length > 0 ? 'MOVE TOKEN!' : 'NO MOVES!';
                    } else {
                        statusBadge.textContent = 'TAP DICE!';
                    }
                    statusBadge.classList.add('active-status');
                } else {
                    statusBadge.textContent = 'WAITING';
                    statusBadge.classList.remove('active-status');
                }
            }

            const arrowEl = document.getElementById(`ludoArrow_${pid}`);
            if (arrowEl) {
                if (isCurrentTurn && !engine.diceRolled) {
                    arrowEl.classList.add('active-arrow');
                    arrowEl.style.display = 'inline-block';
                } else {
                    arrowEl.classList.remove('active-arrow');
                    arrowEl.style.display = 'none';
                }
            }
        });

        // 3. Render SVG Ludo Board
        const svg = document.getElementById('ludoBoardSvg');
        if (!svg) return;
        svg.innerHTML = '';
        const cellSize = 40;

        // Base background for Ludo grid
        let bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('x', '0');
        bgRect.setAttribute('y', '0');
        bgRect.setAttribute('width', '600');
        bgRect.setAttribute('height', '600');
        bgRect.setAttribute('fill', '#0f172a');
        svg.appendChild(bgRect);

        // Grid cells (15x15)
        for (let y = 0; y < 15; y++) {
            for (let x = 0; x < 15; x++) {
                if ((x < 6 && y < 6) || (x >= 9 && y < 6) || (x >= 9 && y >= 9) || (x < 6 && y >= 9)) {
                    continue;
                }

                let rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                rect.setAttribute('x', x * cellSize);
                rect.setAttribute('y', y * cellSize);
                rect.setAttribute('width', cellSize);
                rect.setAttribute('height', cellSize);
                rect.setAttribute('stroke', '#cbd5e1');
                rect.setAttribute('stroke-width', '1');

                let fill = '#ffffff';
                if (y === 7 && x >= 1 && x <= 5) fill = '#ef4444';
                else if (x === 7 && y >= 1 && y <= 5) fill = '#22c55e';
                else if (y === 7 && x >= 9 && x <= 13) fill = '#eab308';
                else if (x === 7 && y >= 9 && y <= 13) fill = '#3b82f6';
                else if (x === 1 && y === 6) fill = '#ef4444';
                else if (x === 8 && y === 1) fill = '#22c55e';
                else if (x === 13 && y === 8) fill = '#eab308';
                else if (x === 6 && y === 13) fill = '#3b82f6';

                rect.setAttribute('fill', fill);
                svg.appendChild(rect);

                if ((x === 2 && y === 8) || (x === 6 && y === 2) || (x === 12 && y === 6) || (x === 8 && y === 12) ||
                    (x === 1 && y === 6) || (x === 8 && y === 1) || (x === 13 && y === 8) || (x === 6 && y === 13)) {
                    let star = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                    star.setAttribute('x', x * cellSize + 20);
                    star.setAttribute('y', y * cellSize + 27);
                    star.setAttribute('text-anchor', 'middle');
                    star.setAttribute('font-size', '20');
                    star.textContent = '⭐';
                    svg.appendChild(star);
                }
            }
        }

        // 4. Draw 4 Corner Home Bases with Golden Ring Pedestals (Sleek & Compact)
        const drawBase = (x, y, colorHex) => {
            let baseRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            baseRect.setAttribute('x', x * cellSize);
            baseRect.setAttribute('y', y * cellSize);
            baseRect.setAttribute('width', 6 * cellSize);
            baseRect.setAttribute('height', 6 * cellSize);
            baseRect.setAttribute('fill', colorHex);
            baseRect.setAttribute('stroke', '#0f172a');
            baseRect.setAttribute('stroke-width', '2');
            svg.appendChild(baseRect);

            let innerWhite = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            innerWhite.setAttribute('x', (x + 0.8) * cellSize);
            innerWhite.setAttribute('y', (y + 0.8) * cellSize);
            innerWhite.setAttribute('width', 4.4 * cellSize);
            innerWhite.setAttribute('height', 4.4 * cellSize);
            innerWhite.setAttribute('fill', '#ffffff');
            innerWhite.setAttribute('rx', '14');
            innerWhite.setAttribute('stroke', '#cbd5e1');
            innerWhite.setAttribute('stroke-width', '1.5');
            svg.appendChild(innerWhite);

            // Draw 4 golden ring pedestals inside base yard for token initial placement
            const circles = [
                { cx: (x + 2) * cellSize, cy: (y + 2) * cellSize },
                { cx: (x + 4) * cellSize, cy: (y + 2) * cellSize },
                { cx: (x + 2) * cellSize, cy: (y + 4) * cellSize },
                { cx: (x + 4) * cellSize, cy: (y + 4) * cellSize }
            ];
            circles.forEach(c => {
                let outerPedestal = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                outerPedestal.setAttribute('cx', c.cx);
                outerPedestal.setAttribute('cy', c.cy);
                outerPedestal.setAttribute('r', '19');
                outerPedestal.setAttribute('fill', '#ffd700');
                outerPedestal.setAttribute('stroke', '#d97706');
                outerPedestal.setAttribute('stroke-width', '2');
                svg.appendChild(outerPedestal);

                let innerSlot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                innerSlot.setAttribute('cx', c.cx);
                innerSlot.setAttribute('cy', c.cy);
                innerSlot.setAttribute('r', '14');
                innerSlot.setAttribute('fill', colorHex);
                svg.appendChild(innerSlot);
            });
        };

        drawBase(0, 0, '#ef4444');  // Red Top-Left
        drawBase(9, 0, '#22c55e');  // Green Top-Right
        drawBase(9, 9, '#eab308');  // Yellow Bottom-Right
        drawBase(0, 9, '#3b82f6');  // Blue Bottom-Left

        // 5. Center Goal Area
        let goalCenter = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        goalCenter.setAttribute('x', 6 * cellSize);
        goalCenter.setAttribute('y', 6 * cellSize);
        goalCenter.setAttribute('width', 3 * cellSize);
        goalCenter.setAttribute('height', 3 * cellSize);
        goalCenter.setAttribute('fill', '#fef08a');
        svg.appendChild(goalCenter);

        const addPoly = (points, fill) => {
            let p = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            p.setAttribute('points', points);
            p.setAttribute('fill', fill);
            p.setAttribute('stroke', '#1e293b');
            p.setAttribute('stroke-width', '1.5');
            svg.appendChild(p);
        };
        addPoly('240,240 300,300 240,360', '#ef4444');
        addPoly('240,240 300,300 360,240', '#22c55e');
        addPoly('360,240 300,300 360,360', '#eab308');
        addPoly('240,360 300,300 360,360', '#3b82f6');

        // Crisp Outer Board Frame Stroke around 600x600 SVG with matching rounded corners
        let boardBorder = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        boardBorder.setAttribute('x', '2');
        boardBorder.setAttribute('y', '2');
        boardBorder.setAttribute('width', '596');
        boardBorder.setAttribute('height', '596');
        boardBorder.setAttribute('rx', '14');
        boardBorder.setAttribute('fill', 'none');
        boardBorder.setAttribute('stroke', '#334155');
        boardBorder.setAttribute('stroke-width', '4');
        svg.appendChild(boardBorder);

        // 6. Map Tokens per Cell for Multi-Token Offsets
        const cellTokensMap = {};
        for (const pid of engine.activePlayerIds) {
            const tokens = engine.tokens[pid] || [];
            tokens.forEach(t => {
                let coords;
                if (t.step === 0) {
                    coords = engine.BASE_COORDS[pid][t.id];
                } else {
                    coords = engine.getTokenGridCoords(pid, t.step, t.id);
                }
                if (!coords) return;
                const key = `${coords.x},${coords.y}`;
                if (!cellTokensMap[key]) cellTokensMap[key] = [];
                cellTokensMap[key].push({ pid, token: t, coords });
            });
        }

        // 7. Draw 3D Pin Pawns matching Player Color Config
        const colors = { 1: '#3b82f6', 2: '#ef4444', 3: '#22c55e', 4: '#eab308' };
        const darkColors = { 1: '#1d4ed8', 2: '#991b1b', 3: '#15803d', 4: '#ca8a04' };

        const offsetConfigs = {
            1: [{ dx: 0, dy: 0 }],
            2: [{ dx: -7, dy: -7 }, { dx: 7, dy: 7 }],
            3: [{ dx: -8, dy: -6 }, { dx: 8, dy: -6 }, { dx: 0, dy: 8 }],
            4: [{ dx: -7, dy: -7 }, { dx: 7, dy: -7 }, { dx: -7, dy: 7 }, { dx: 7, dy: 7 }]
        };

        for (const key in cellTokensMap) {
            const list = cellTokensMap[key];
            const count = Math.min(list.length, 4);
            const offsets = offsetConfigs[count] || offsetConfigs[4];

            list.forEach((item, idx) => {
                const pid = item.pid;
                const t = item.token;
                const coords = item.coords;
                const off = offsets[idx % offsets.length];

                const scale = count > 1 ? 0.85 : 1.15;
                const cx = coords.x * cellSize + 20 + off.dx;
                const cy = coords.y * cellSize + 20 + off.dy;

                let group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                group.setAttribute('class', 'token-group');

                const activeMovePid = engine.getActiveMovementPlayerId ? engine.getActiveMovementPlayerId(currId) : currId;
                const isLegal = (pid === activeMovePid && engine.diceRolled && legalMoves.includes(t.id));

                // Grounded 3D Ludo Pawn Group
                let pinGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                pinGroup.setAttribute('transform', `translate(${cx}, ${cy}) scale(${scale})`);

                // 1. Base Shadow (Flat on Cell Ground)
                let shadow = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                shadow.setAttribute('cx', '0');
                shadow.setAttribute('cy', '10');
                shadow.setAttribute('rx', '13');
                shadow.setAttribute('ry', '4.5');
                shadow.setAttribute('fill', 'rgba(0,0,0,0.4)');
                pinGroup.appendChild(shadow);

                // 2. Ludo King Pulsating Target Ground Ring (if movable)
                if (isLegal) {
                    let groundRing = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                    groundRing.setAttribute('cx', '0');
                    groundRing.setAttribute('cy', '8');
                    groundRing.setAttribute('rx', '14');
                    groundRing.setAttribute('ry', '5');
                    groundRing.setAttribute('fill', 'none');
                    groundRing.setAttribute('class', 'ludo-king-ground-ring');
                    pinGroup.appendChild(groundRing);
                }

                // 3. Golden Pedestal Ring Base
                let pedestal = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                pedestal.setAttribute('cx', '0');
                pedestal.setAttribute('cy', '8');
                pedestal.setAttribute('rx', '11');
                pedestal.setAttribute('ry', '3.5');
                pedestal.setAttribute('fill', '#ffd700');
                pedestal.setAttribute('stroke', '#b45309');
                pedestal.setAttribute('stroke-width', '1.2');
                pinGroup.appendChild(pedestal);

                // 4. Pawn Body Wrapper (with Ludo King continuous hop jump animation if movable)
                let bodyWrapper = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                if (isLegal) {
                    bodyWrapper.setAttribute('class', 'ludo-king-pawn-jump');
                    group.style.cursor = 'pointer';
                } else {
                    group.style.cursor = 'default';
                }

                // Upright 3D Pawn Body
                let pawnBody = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                pawnBody.setAttribute('d', 'M -9,8 C -9,5 -7,2 -5,0 C -4,-3 -3,-6 -3,-9 C -5,-9 -5,-11 -3,-11 L 3,-11 C 5,-11 5,-9 3,-9 C 3,-6 4,-3 5,0 C 7,2 9,5 9,8 Z');
                pawnBody.setAttribute('fill', colors[pid]);
                pawnBody.setAttribute('stroke', '#ffffff');
                pawnBody.setAttribute('stroke-width', '1.5');
                pawnBody.setAttribute('filter', 'drop-shadow(0px 2px 3px rgba(0,0,0,0.35))');
                bodyWrapper.appendChild(pawnBody);

                // Pawn Spherical Head
                let head = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                head.setAttribute('cx', '0');
                head.setAttribute('cy', '-15');
                head.setAttribute('r', '8.5');
                head.setAttribute('fill', colors[pid]);
                head.setAttribute('stroke', isLegal ? '#facc15' : '#ffffff');
                head.setAttribute('stroke-width', isLegal ? '3.5' : '2');
                if (isLegal) {
                    head.setAttribute('class', 'pulse-token-glow');
                }
                head.setAttribute('filter', 'drop-shadow(0px 2px 4px rgba(0,0,0,0.4))');
                bodyWrapper.appendChild(head);

                // Glossy Top Specular Highlight
                let shine = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                shine.setAttribute('cx', '-3');
                shine.setAttribute('cy', '-18');
                shine.setAttribute('rx', '3.5');
                shine.setAttribute('ry', '2');
                shine.setAttribute('fill', 'rgba(255,255,255,0.75)');
                bodyWrapper.appendChild(shine);

                pinGroup.appendChild(bodyWrapper);

                // 5. Large Invisible Touch Hitbox Target (56px diameter touch target for effortless tapping)
                let hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                hitArea.setAttribute('cx', '0');
                hitArea.setAttribute('cy', '-5');
                hitArea.setAttribute('r', isLegal ? '28' : '14');
                hitArea.setAttribute('fill', 'rgba(0,0,0,0.001)');
                hitArea.setAttribute('pointer-events', isLegal ? 'all' : 'none');
                hitArea.style.cursor = isLegal ? 'pointer' : 'default';
                hitArea.style.touchAction = 'manipulation';
                pinGroup.appendChild(hitArea);

                group.appendChild(pinGroup);

                // 6. Responsive Instant Touch & Pointer Event Bindings
                if (onTokenClick && isLegal) {
                    let isProcessingTap = false;
                    const triggerTokenTap = (e) => {
                        if (e) {
                            if (e.cancelable) e.preventDefault();
                            e.stopPropagation();
                        }
                        const now = Date.now();
                        if (group._lastTap && (now - group._lastTap) < 300) return;
                        group._lastTap = now;
                        if (isProcessingTap) return;
                        isProcessingTap = true;

                        // Haptic feedback for touch screens
                        try {
                            if (navigator.vibrate) navigator.vibrate(30);
                        } catch (_) {}

                        // Instant tactile bounce feedback on tap
                        pinGroup.style.transform = `translate(${cx}px, ${cy}px) scale(${scale * 1.25})`;
                        setTimeout(() => {
                            if (pinGroup) pinGroup.style.transform = `translate(${cx}px, ${cy}px) scale(${scale})`;
                            isProcessingTap = false;
                        }, 120);

                        onTokenClick(pid, t.id);
                    };

                    group.style.touchAction = 'manipulation';
                    group.addEventListener('pointerdown', triggerTokenTap, { passive: false });
                    group.addEventListener('touchstart', triggerTokenTap, { passive: false });
                    group.onclick = triggerTokenTap;
                }

                svg.appendChild(group);
            });
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
} else {
    window.UIManager = UIManager;
}
