var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-lmXAec/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// src/index.js
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
var ROOM_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function generateRoomId(length = 6) {
  let code = "";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < length; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}
__name(generateRoomId, "generateRoomId");
function getSeatOrder(gameType, playerCount) {
  if (gameType === "carrom")
    return [1, 2];
  if (playerCount === 2 || playerCount === "2")
    return [1, 3];
  if (playerCount === 3 || playerCount === "3")
    return [1, 2, 3];
  return [1, 2, 3, 4];
}
__name(getSeatOrder, "getSeatOrder");
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS
    }
  });
}
__name(jsonResponse, "jsonResponse");
var src_default = {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/" || path === "/health") {
      return jsonResponse({ ok: true, service: "ludo-multiplayer-worker" });
    }
    if (path === "/api/rooms" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch (_) {
      }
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
          hostName: body.hostName || "Host"
        })
      });
      const initData = await initRes.json();
      return jsonResponse({ ...initData, roomId, wsPath: `/ws/${roomId}` }, initRes.status);
    }
    if (path.startsWith("/api/rooms/") && request.method === "GET") {
      const roomId = path.slice("/api/rooms/".length).trim().toUpperCase();
      if (!roomId)
        return jsonResponse({ ok: false, error: "Missing room ID" }, 400);
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
      const res = await stub.fetch("https://room/status");
      const data = await res.json();
      return jsonResponse(data, res.status);
    }
    if (path.startsWith("/ws/")) {
      const roomId = path.slice("/ws/".length).trim().toUpperCase();
      if (!roomId)
        return new Response("Missing room ID", { status: 400 });
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket upgrade", { status: 426 });
      }
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
      return stub.fetch(request);
    }
    return jsonResponse({ ok: false, error: "Not found" }, 404);
  }
};
var GameRoom = class {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async getRoom() {
    return await this.ctx.storage.get("room") || null;
  }
  async saveRoom(room) {
    await this.ctx.storage.put("room", room);
  }
  pruneExpiredDisconnected(room) {
    const now = Date.now();
    const GRACE_MS = 6e4;
    room.players = room.players.filter((p) => {
      if (!p.disconnectedAt)
        return true;
      return now - p.disconnectedAt < GRACE_MS;
    });
  }
  reassignSeats(room) {
    const seats = getSeatOrder(room.gameType, room.playerCount);
    room.players.forEach((p, idx) => {
      p.playerId = seats[idx] ?? null;
    });
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (!att)
        continue;
      const found = room.players.find((p) => p.token === att.token);
      if (found) {
        ws.serializeAttachment({
          ...att,
          playerId: found.playerId,
          isHost: found.isHost
        });
      }
    }
  }
  broadcast(payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs)
        continue;
      try {
        ws.send(msg);
      } catch (_) {
      }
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
        connected: !p.disconnectedAt
      }))
    };
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/init" && request.method === "POST") {
      const body = await request.json();
      const allowedGames = ["ludo", "bottleneck", "carrom"];
      const gameType = allowedGames.includes(body.gameType) ? body.gameType : "ludo";
      const playerCount = gameType === "carrom" ? 2 : body.playerCount || 4;
      const room = {
        roomId: body.roomId,
        status: "waiting",
        gameType,
        playerCount,
        ruleVariant: body.ruleVariant || "freestyle",
        players: [],
        createdAt: Date.now()
      };
      await this.saveRoom(room);
      return jsonResponse({ ok: true, roomId: room.roomId });
    }
    if (url.pathname === "/status") {
      const room = await this.getRoom();
      if (!room)
        return jsonResponse({ ok: false, error: "Room not found" }, 404);
      this.pruneExpiredDisconnected(room);
      return jsonResponse({ ok: true, ...this.buildLobbyPayload(room) });
    }
    if (request.headers.get("Upgrade") === "websocket") {
      const room = await this.getRoom();
      if (!room) {
        return new Response("Room not found", { status: 404 });
      }
      this.pruneExpiredDisconnected(room);
      const name = (url.searchParams.get("name") || "Player").trim().slice(0, 18) || "Player";
      const token = url.searchParams.get("token") || crypto.randomUUID();
      const wantHost = url.searchParams.get("host") === "1";
      let player = room.players.find((p) => p.token === token);
      if (player) {
        player.disconnectedAt = null;
        player.name = name;
      } else {
        if (room.status === "playing") {
          return new Response("Match already in progress", { status: 409 });
        }
        const seats = getSeatOrder(room.gameType, room.playerCount);
        const takenIds = new Set(room.players.map((p) => p.playerId));
        const freeSeat = seats.find((s) => !takenIds.has(s));
        if (freeSeat === void 0) {
          return new Response("Room is full", { status: 409 });
        }
        const isHost = room.players.length === 0 || wantHost && !room.players.some((p) => p.isHost);
        player = {
          token,
          playerId: freeSeat,
          name,
          isHost,
          disconnectedAt: null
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
        isHost: player.isHost
      });
      server.send(
        JSON.stringify({
          type: "joined",
          token: player.token,
          playerId: player.playerId,
          isHost: player.isHost,
          ...this.buildLobbyPayload(room)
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
    if (!room)
      return;
    const att = ws.deserializeAttachment() || {};
    const player = room.players.find((p) => p.token === att.token);
    if (!player)
      return;
    if (msg.type === "update_settings") {
      if (!player.isHost || room.status !== "waiting")
        return;
      const allowedGames = ["ludo", "bottleneck", "carrom"];
      if (msg.gameType && allowedGames.includes(msg.gameType)) {
        room.gameType = msg.gameType;
      }
      if (room.gameType === "carrom") {
        room.playerCount = 2;
      } else if (msg.playerCount !== void 0) {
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
      if (!player.isHost)
        return;
      this.pruneExpiredDisconnected(room);
      const activeConnected = room.players.filter((p) => !p.disconnectedAt && p.playerId !== null);
      if (activeConnected.length < 2) {
        ws.send(JSON.stringify({ type: "error", message: "Need at least 2 connected players to start!" }));
        return;
      }
      room.status = "playing";
      await this.saveRoom(room);
      this.broadcast({
        type: "game_started",
        roomId: room.roomId,
        gameType: room.gameType,
        playerCount: room.playerCount,
        ruleVariant: room.ruleVariant,
        players: room.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          isHost: p.isHost
        }))
      });
      return;
    }
    if (msg.type === "return_to_lobby") {
      if (!player.isHost)
        return;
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
          payload: msg.payload || {}
        },
        ws
      );
    }
  }
  async webSocketClose(ws) {
    const room = await this.getRoom();
    if (!room)
      return;
    const att = ws.deserializeAttachment() || {};
    const player = room.players.find((p) => p.token === att.token);
    if (player) {
      player.disconnectedAt = Date.now();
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
};
__name(GameRoom, "GameRoom");

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-lmXAec/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-lmXAec/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  GameRoom,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
