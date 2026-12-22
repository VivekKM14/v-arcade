/**
 * OnlineNetworkManager - Cloudflare Workers + Durable Objects WebSocket Client
 * Handles Room creation, Room ID joining, host live game selection, and match sync.
 */
(function (root) {
    const STORAGE_URL_KEY = 'arcade_worker_url';
    const STORAGE_TOKEN_KEY = 'arcade_online_token';
    // Update this default URL after running `wrangler deploy` on your Cloudflare account
    const DEFAULT_WORKER_URL = 'https://ludo-multiplayer-worker.vivekvivekkm30.workers.dev';

    class OnlineNetworkManager {
        constructor() {
            this.ws = null;
            this.roomId = null;
            this.localPlayerId = null;
            this.isHost = false;
            this.isConnected = false;
            this.inMatch = false;
            this.lobbyState = null;
            this.heartbeatTimer = null;
            this.reconnectTimer = null;
            this.pongWatchTimer = null;
            this.lastPongAt = 0;
            this.isReconnecting = false;
            this.intentionalClose = false;
            this.lastJoinParams = null;

            this.onLobbyUpdate = null;
            this.onGameStart = null;
            this.onRemoteAction = null;
            this.onConnectionChange = null;
            this.onReconnectingChange = null;
            this.onError = null;

            this.bindLifecycleHandlers();
        }

        getWorkerBaseUrl() {
            let url = '';
            try {
                url = localStorage.getItem(STORAGE_URL_KEY) || '';
            } catch (_) {}
            url = (url || DEFAULT_WORKER_URL).trim().replace(/\/+$/, '');
            return url;
        }

        setWorkerBaseUrl(url) {
            const cleaned = (url || '').trim().replace(/\/+$/, '');
            try {
                if (cleaned) {
                    localStorage.setItem(STORAGE_URL_KEY, cleaned);
                } else {
                    localStorage.removeItem(STORAGE_URL_KEY);
                }
            } catch (_) {}
            return this.getWorkerBaseUrl();
        }

        getClientToken() {
            try {
                let tok = localStorage.getItem(STORAGE_TOKEN_KEY);
                if (!tok) {
                    tok = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
                    localStorage.setItem(STORAGE_TOKEN_KEY, tok);
                }
                return tok;
            } catch (_) {
                return 'p_' + Math.random().toString(36).slice(2, 10);
            }
        }

        toWebSocketUrl(httpUrl, path) {
            const wsBase = httpUrl.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
            return `${wsBase}${path}`;
        }

        warmUp() {
            const baseUrl = this.getWorkerBaseUrl();
            fetch(`${baseUrl}/health`, { method: 'GET', keepalive: true }).catch(() => {});
        }

        generateLocalRoomId(length = 6) {
            const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
            let code = '';
            for (let i = 0; i < length; i++) {
                code += alphabet[Math.floor(Math.random() * alphabet.length)];
            }
            return code;
        }

        async createRoom({ gameType = 'ludo', playerCount = 4, ruleVariant = 'freestyle', playerName = 'Host' }) {
            // Single-step WebSocket creation (eliminates extra HTTP POST round-trip!)
            const roomId = this.generateLocalRoomId(6);
            await this.connectWebSocket({
                roomId,
                playerName,
                isHost: true,
                create: true,
                gameType,
                playerCount,
                ruleVariant
            });
            return roomId;
        }

        async joinRoom({ roomId, playerName = 'Player' }) {
            const cleanId = (roomId || '').trim().toUpperCase();
            if (!cleanId || cleanId.length < 4) {
                throw new Error('Please enter a valid Room ID');
            }
            // Single-step WebSocket join (eliminates extra HTTP GET round-trip!)
            await this.connectWebSocket({ roomId: cleanId, playerName, isHost: false, create: false });
            return cleanId;
        }

        connectWebSocket({ roomId, playerName, isHost, create = false, gameType = 'ludo', playerCount = 4, ruleVariant = 'freestyle' }) {
            return new Promise((resolve, reject) => {
                this.disconnect(false);
                this.intentionalClose = false;
                this.roomId = roomId;
                this.lastJoinParams = { roomId, playerName, isHost };

                const baseUrl = this.getWorkerBaseUrl();
                const token = this.getClientToken();
                const params = {
                    name: (playerName || 'Player').trim().slice(0, 18),
                    token,
                    host: isHost ? '1' : '0'
                };
                if (create) {
                    params.create = '1';
                    params.gameType = gameType;
                    params.playerCount = String(playerCount);
                    params.ruleVariant = ruleVariant;
                }
                const qs = new URLSearchParams(params);
                const wsUrl = this.toWebSocketUrl(baseUrl, `/ws/${encodeURIComponent(roomId)}?${qs.toString()}`);

                let settled = false;
                const connectTimeout = setTimeout(() => {
                    if (!settled) {
                        settled = true;
                        try { ws.close(); } catch (_) {}
                        reject(new Error('Connection timed out. Check your internet and try again.'));
                    }
                }, 10000);

                const ws = new WebSocket(wsUrl);
                this.ws = ws;

                ws.onopen = () => {
                    this.isConnected = true;
                    this.isReconnecting = false;
                    this.lastPongAt = Date.now();
                    this.startHeartbeat();
                    if (this.onReconnectingChange) this.onReconnectingChange(false);
                    if (this.onConnectionChange) this.onConnectionChange(true);
                };

                ws.onmessage = (event) => {
                    if (event.data === 'pong') {
                        this.lastPongAt = Date.now();
                        if (this.pongWatchTimer) {
                            clearTimeout(this.pongWatchTimer);
                            this.pongWatchTimer = null;
                        }
                        return;
                    }
                    let msg;
                    try {
                        msg = JSON.parse(event.data);
                    } catch (_) {
                        return;
                    }

                    if (msg.type === 'joined') {
                        clearTimeout(connectTimeout);
                        this.localPlayerId = msg.playerId;
                        this.isHost = !!msg.isHost;
                        this.lobbyState = msg;
                        if (this.lastJoinParams) {
                            this.lastJoinParams = { ...this.lastJoinParams, create: false, roomId: this.roomId };
                        }
                        if (this.onLobbyUpdate) this.onLobbyUpdate(msg);
                        if (!settled) {
                            settled = true;
                            resolve(msg);
                        }
                        return;
                    }

                    if (msg.type === 'error') {
                        if (!settled) {
                            clearTimeout(connectTimeout);
                            settled = true;
                            reject(new Error(msg.message || 'Server error'));
                            return;
                        }
                        if (this.onError) this.onError(msg.message || 'Server error');
                        return;
                    }

                    if (msg.type === 'lobby_update') {
                        this.lobbyState = msg;
                        const me = (msg.players || []).find((p) => p.playerId === this.localPlayerId);
                        if (me) this.isHost = !!me.isHost;
                        if (msg.status === 'waiting') this.inMatch = false;
                        if (this.onLobbyUpdate) this.onLobbyUpdate(msg);
                        return;
                    }

                    if (msg.type === 'seat_assigned') {
                        this.localPlayerId = msg.playerId;
                        this.isHost = !!msg.isHost;
                        return;
                    }

                    if (msg.type === 'game_started') {
                        this.inMatch = true;
                        const me = (msg.players || []).find((p) => p.playerId === this.localPlayerId);
                        if (me) this.isHost = !!me.isHost;
                        if (this.onGameStart) this.onGameStart(msg);
                        return;
                    }

                    if (msg.type === 'game_action') {
                        if (this.onRemoteAction) this.onRemoteAction(msg);
                        return;
                    }
                };

                ws.onerror = () => {
                    if (!settled) {
                        clearTimeout(connectTimeout);
                        settled = true;
                        reject(new Error('Could not connect to multiplayer server. Check Worker URL / internet.'));
                    }
                };

                ws.onclose = () => {
                    this.isConnected = false;
                    this.stopHeartbeat();
                    if (this.onConnectionChange) this.onConnectionChange(false);
                    if (!settled) {
                        clearTimeout(connectTimeout);
                        settled = true;
                        reject(new Error('Connection closed before joining room.'));
                        return;
                    }
                    if (!this.intentionalClose && this.lastJoinParams && (this.inMatch || this.roomId)) {
                        this.setReconnecting(true);
                        this.scheduleReconnect();
                    }
                };
            });
        }

        setReconnecting(flag) {
            if (this.isReconnecting === flag) return;
            this.isReconnecting = flag;
            if (this.onReconnectingChange) this.onReconnectingChange(flag);
        }

        bindLifecycleHandlers() {
            if (typeof document !== 'undefined') {
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') {
                        this.checkConnectionOnResume();
                    }
                });
            }
            if (typeof window !== 'undefined') {
                window.addEventListener('online', () => this.checkConnectionOnResume());
                window.addEventListener('focus', () => this.checkConnectionOnResume());
                if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
                    try {
                        window.Capacitor.Plugins.App.addListener('appStateChange', (state) => {
                            if (state && state.isActive) this.checkConnectionOnResume();
                        });
                    } catch (_) {}
                }
            }
        }

        checkConnectionOnResume() {
            if (this.intentionalClose || !this.lastJoinParams || (!this.inMatch && !this.roomId)) return;
            if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
                this.forceReconnect();
                return;
            }
            // Probe existing socket: if Android killed it in background without onclose, pong won't arrive
            try {
                this.ws.send('ping');
            } catch (_) {
                this.forceReconnect();
                return;
            }
            if (this.pongWatchTimer) clearTimeout(this.pongWatchTimer);
            this.pongWatchTimer = setTimeout(() => {
                this.pongWatchTimer = null;
                if (!this.intentionalClose && (this.inMatch || this.roomId)) {
                    this.forceReconnect();
                }
            }, 3000);
        }

        forceReconnect() {
            if (this.intentionalClose || !this.lastJoinParams) return;
            this.setReconnecting(true);
            if (this.reconnectTimer) {
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = null;
            }
            if (this.ws) {
                const oldWs = this.ws;
                this.ws = null;
                try { oldWs.onclose = null; oldWs.onerror = null; oldWs.close(); } catch (_) {}
            }
            this.isConnected = false;
            this.stopHeartbeat();
            if (this.onConnectionChange) this.onConnectionChange(false);
            this.connectWebSocket(this.lastJoinParams).catch(() => {
                this.scheduleReconnect();
            });
        }

        startHeartbeat() {
            this.stopHeartbeat();
            this.heartbeatTimer = setInterval(() => {
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    this.ws.send('ping');
                }
            }, 25000);
        }

        stopHeartbeat() {
            if (this.heartbeatTimer) {
                clearInterval(this.heartbeatTimer);
                this.heartbeatTimer = null;
            }
            if (this.pongWatchTimer) {
                clearTimeout(this.pongWatchTimer);
                this.pongWatchTimer = null;
            }
        }

        scheduleReconnect() {
            if (this.reconnectTimer) return;
            this.reconnectTimer = setTimeout(() => {
                this.reconnectTimer = null;
                if (!this.intentionalClose && this.lastJoinParams && !this.isConnected) {
                    this.connectWebSocket(this.lastJoinParams).catch(() => {
                        this.scheduleReconnect();
                    });
                }
            }, 2500);
        }

        send(payload) {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify(payload));
            }
        }

        updateSettings({ gameType, playerCount, ruleVariant }) {
            this.send({ type: 'update_settings', gameType, playerCount, ruleVariant });
        }

        startGame() {
            this.send({ type: 'start_game' });
        }

        sendAction(action, payload = {}) {
            this.send({ type: 'game_action', action, payload });
        }

        disconnect(resetState = true) {
            this.intentionalClose = true;
            this.stopHeartbeat();
            if (this.reconnectTimer) {
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = null;
            }
            if (this.ws) {
                try { this.ws.close(); } catch (_) {}
                this.ws = null;
            }
            this.isConnected = false;
            if (resetState) {
                this.roomId = null;
                this.localPlayerId = null;
                this.isHost = false;
                this.inMatch = false;
                this.lobbyState = null;
                this.lastJoinParams = null;
            }
        }
    }

    root.OnlineNetworkManager = OnlineNetworkManager;
    root.onlineManager = new OnlineNetworkManager();
})(typeof window !== 'undefined' ? window : globalThis);
