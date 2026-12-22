/**
 * Cloudflare Worker + Durable Object (WebSocket Hibernation API)
 * Online Room-ID Multiplayer Server for Ludo Classic, Indian Ludo, and Carrom.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const ROOM_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateRoomId(length = 6) {
  let code = "";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < length; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

function getSeatOrder(gameType, playerCount) {
  if (gameType === "carrom") return [1, 2];
  if (playerCount === 2 || playerCount === "2") return [1, 3];
  if (playerCount === 3 || playerCount === "3") return [1, 2, 3];
  return [1, 2, 3, 4];
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // Health check
    if (path === "/" || path === "/health") {
      return jsonResponse({ ok: true, service: "ludo-multiplayer-worker" });
    }

    // Create Room: POST /api/rooms
    if (path === "/api/rooms" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch (_) {}

      const roomId = generateRoomId(6);
      const id = env.GAME_ROOMS.idFromName(roomId);
      const stub = env.GAME_ROOMS.get(id);

      const initRes = await stub.fetch("https://room/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          gameType: body.gameType || "ludo",
          playerCount: body.playerCount || 4,
          ruleVariant: body.ruleVariant || "freestyle",
          hostName: body.hostName || "Host",
        }),
      });

      const initData = await initRes.json();
      return jsonResponse({ ...initData, roomId, wsPath: `/ws/${roomId}` }, initRes.status);
    }

    // Room status check: GET /api/rooms/:roomId
    if (path.startsWith("/api/rooms/") && request.method === "GET") {
      const roomId = path.slice("/api/rooms/".length).trim().toUpperCase();
      if (!roomId) return jsonResponse({ ok: false, error: "Missing room ID" }, 400);

      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
      const res = await stub.fetch("https://room/status");
      const data = await res.json();
      return jsonResponse(data, res.status);
    }

    // WebSocket Upgrade: GET /ws/:roomId
    if (path.startsWith("/ws/")) {
      const roomId = path.slice("/ws/".length).trim().toUpperCase();
      if (!roomId) return new Response("Missing room ID", { status: 400 });

      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket upgrade", { status: 426 });
      }

      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
      return stub.fetch(request);
    }

    return jsonResponse({ ok: false, error: "Not found" }, 404);
  },
};

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.cachedRoom = null;
    // Respond to client "ping" heartbeats without waking the Durable Object from hibernation
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async getRoom() {
    if (this.cachedRoom) return this.cachedRoom;
    this.cachedRoom = (await this.ctx.storage.get("room")) || null;
    return this.cachedRoom;
  }

  async saveRoom(room) {
    this.cachedRoom = room;
    await this.ctx.storage.put("room", room);
  }

  pruneExpiredDisconnected(room) {
    const now = Date.now();
    const GRACE_MS = 60_000;
    room.players = room.players.filter((p) => {
      if (!p.disconnectedAt) return true;
      return now - p.disconnectedAt < GRACE_MS;
    });
  }

  reassignSeats(room) {
    const seats = getSeatOrder(room.gameType, room.playerCount);
    room.players.forEach((p, idx) => {
      p.playerId = seats[idx] ?? null;
    });
    // Also update attached metadata on active WebSockets
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (!att) continue;
      const found = room.players.find((p) => p.token === att.token);
      if (found) {
        ws.serializeAttachment({
          ...att,
          playerId: found.playerId,
          isHost: found.isHost,
        });
      }
    }
  }

  broadcast(payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs) continue;
      try {
        ws.send(msg);
      } catch (_) {}
    }
  }

  buildLobbyPayload(room) {
    const seats = getSeatOrder(room.gameType, room.playerCount);
    return {
      type: "lobby_update",
      roomId: room.roomId,
      status: room.status,
      gameType: room.gameType,
      playerCount: room.playerCount,
      ruleVariant: room.ruleVariant,
      maxSeats: seats.length,
      seats,
      players: room.players.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        isHost: p.isHost,
        connected: !p.disconnectedAt,
      })),
    };
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/init" && request.method === "POST") {
      const body = await request.json();
      const allowedGames = ["ludo", "bottleneck", "carrom"];
      const gameType = allowedGames.includes(body.gameType) ? body.gameType : "ludo";
      const playerCount = gameType === "carrom" ? 2 : (body.playerCount || 4);

      const room = {
        roomId: body.roomId,
        status: "waiting",
        gameType,
        playerCount,
        ruleVariant: body.ruleVariant || "freestyle",
        players: [],
        createdAt: Date.now(),
      };
      await this.saveRoom(room);
      return jsonResponse({ ok: true, roomId: room.roomId });
    }

    if (url.pathname === "/status") {
      const room = await this.getRoom();
      if (!room) return jsonResponse({ ok: false, error: "Room not found" }, 404);
      this.pruneExpiredDisconnected(room);
      return jsonResponse({ ok: true, ...this.buildLobbyPayload(room) });
    }

    // WebSocket connection (supports 1-step ?create=1 for instant Host)
    if (request.headers.get("Upgrade") === "websocket") {
      let room = await this.getRoom();
      const wantCreate = url.searchParams.get("create") === "1";

      if (!room && wantCreate) {
        const roomId = url.pathname.slice("/ws/".length).trim().toUpperCase();
        const allowedGames = ["ludo", "bottleneck", "carrom"];
        const gType = url.searchParams.get("gameType") || "ludo";
        const gameType = allowedGames.includes(gType) ? gType : "ludo";
        const pCountRaw = url.searchParams.get("playerCount") || "4";
        const playerCount = gameType === "carrom" ? 2 : (pCountRaw === "2v2" ? "2v2" : (parseInt(pCountRaw, 10) || 4));
        const ruleVariant = url.searchParams.get("ruleVariant") || "freestyle";

        room = {
          roomId,
          status: "waiting",
          gameType,
          playerCount,
          ruleVariant,
          players: [],
          createdAt: Date.now(),
        };
      }

      if (!room) {
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        server.accept();
        server.send(JSON.stringify({ type: "error", message: "Room not found! Check the Room ID." }));
        server.close(4004, "Room not found");
        return new Response(null, { status: 101, webSocket: client });
      }

      this.pruneExpiredDisconnected(room);

      const name = (url.searchParams.get("name") || "Player").trim().slice(0, 18) || "Player";
      const token = url.searchParams.get("token") || crypto.randomUUID();
      const wantHost = url.searchParams.get("host") === "1";

      let player = room.players.find((p) => p.token === token);

      if (player) {
        // Reconnecting player within 60s grace period
        player.disconnectedAt = null;
        player.name = name;
      } else {
        if (room.status === "playing") {
          return new Response("Match already in progress", { status: 409 });
        }
        const seats = getSeatOrder(room.gameType, room.playerCount);
        const takenIds = new Set(room.players.map((p) => p.playerId));
        const freeSeat = seats.find((s) => !takenIds.has(s));

        if (freeSeat === undefined) {
          return new Response("Room is full", { status: 409 });
        }

        const isHost = room.players.length === 0 || (wantHost && !room.players.some((p) => p.isHost));
        player = {
          token,
          playerId: freeSeat,
          name,
          isHost,
          disconnectedAt: null,
        };
        room.players.push(player);
      }

      await this.saveRoom(room);

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        token: player.token,
        playerId: player.playerId,
        name: player.name,
        isHost: player.isHost,
      });

      // Send welcome to this player and lobby update to everyone
      server.send(
        JSON.stringify({
          ...this.buildLobbyPayload(room),
          type: "joined",
          token: player.token,
          playerId: player.playerId,
          isHost: player.isHost,
        })
      );
      this.broadcast(this.buildLobbyPayload(room), server);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws, rawMessage) {
    let msg;
    try {
      msg = JSON.parse(typeof rawMessage === "string" ? rawMessage : new TextDecoder().decode(rawMessage));
    } catch (_) {
      return;
    }

    const room = await this.getRoom();
    if (!room) return;

    const att = ws.deserializeAttachment() || {};
    const player = room.players.find((p) => p.token === att.token);
    if (!player) return;

    if (msg.type === "update_settings") {
      if (!player.isHost || room.status !== "waiting") return;
      const allowedGames = ["ludo", "bottleneck", "carrom"];
      if (msg.gameType && allowedGames.includes(msg.gameType)) {
        room.gameType = msg.gameType;
      }
      if (room.gameType === "carrom") {
        room.playerCount = 2;
      } else if (msg.playerCount !== undefined) {
        if (room.gameType === "bottleneck" && msg.playerCount === "2v2") {
          room.playerCount = 4;
        } else {
          room.playerCount = msg.playerCount;
        }
      }
      if (msg.ruleVariant) {
        room.ruleVariant = msg.ruleVariant;
      }

      this.reassignSeats(room);
      await this.saveRoom(room);
      this.broadcast(this.buildLobbyPayload(room));
      return;
    }

    if (msg.type === "start_game") {
      if (!player.isHost) return;
      this.pruneExpiredDisconnected(room);
      const activeConnected = room.players.filter((p) => !p.disconnectedAt);
      if (activeConnected.length < 2) {
        ws.send(JSON.stringify({ type: "error", message: "Need at least 2 connected players to start!" }));
        return;
      }

      if (room.gameType === "carrom") {
        if (activeConnected.length > 2) {
          ws.send(JSON.stringify({ type: "error", message: "Carrom is for 2 players only! Switch to Ludo or Indian Ludo for 3–4 players." }));
          return;
        }
        room.playerCount = 2;
      } else {
        // Auto-fit seat count to connected members so 2-member or 3-member rooms never stall on empty seats!
        if (activeConnected.length === 2) {
          room.playerCount = 2;
        } else if (activeConnected.length === 3) {
          room.playerCount = 3;
        } else if (room.playerCount !== "2v2") {
          room.playerCount = 4;
        }
      }

      room.players = activeConnected;
      this.reassignSeats(room);
      room.status = "playing";
      await this.saveRoom(room);

      // Notify each socket of its exact final seat before starting
      for (const clientWs of this.ctx.getWebSockets()) {
        const cAtt = clientWs.deserializeAttachment();
        if (cAtt) {
          try {
            clientWs.send(JSON.stringify({ type: "seat_assigned", playerId: cAtt.playerId, isHost: cAtt.isHost }));
          } catch (_) {}
        }
      }

      this.broadcast({
        type: "game_started",
        roomId: room.roomId,
        gameType: room.gameType,
        playerCount: room.playerCount,
        ruleVariant: room.ruleVariant,
        players: room.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          isHost: p.isHost,
        })),
      });
      return;
    }

    if (msg.type === "return_to_lobby") {
      if (!player.isHost) return;
      room.status = "waiting";
      await this.saveRoom(room);
      this.broadcast(this.buildLobbyPayload(room));
      return;
    }

    if (msg.type === "game_action") {
      this.broadcast(
        {
          type: "game_action",
          senderId: player.playerId,
          senderName: player.name,
          action: msg.action,
          payload: msg.payload || {},
        },
        ws
      );
    }
  }

  async webSocketClose(ws) {
    const room = await this.getRoom();
    if (!room) return;
    const att = ws.deserializeAttachment() || {};
    const player = room.players.find((p) => p.token === att.token);
    if (player) {
      player.disconnectedAt = Date.now();
      // Promote another connected player to host if host left while waiting
      if (player.isHost && room.status === "waiting") {
        const nextHost = room.players.find((p) => !p.disconnectedAt && p.token !== player.token);
        if (nextHost) {
          player.isHost = false;
          nextHost.isHost = true;
        }
      }
      await this.saveRoom(room);
      this.broadcast(this.buildLobbyPayload(room), ws);
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}
