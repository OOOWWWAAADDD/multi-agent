const http = require("http");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 8080);
const DEFAULT_ENDPOINT = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4.1-mini";
const DATA_DIR = path.join(__dirname, ".data");
const PARTICIPANTS_FILE = path.join(DATA_DIR, "participants.json");
const DEBATE_LOGS_FILE = path.join(DATA_DIR, "debate-logs.json");
const ACTIVE_WINDOW_MS = 120000;
const SECRET = process.env.DEBATE_SECRET || crypto.randomBytes(32).toString("hex");
const SECRET_MODE = process.env.DEBATE_SECRET ? "persistent" : "ephemeral";
const rateState = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function json(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function sendError(response, statusCode, message) {
  json(response, statusCode, { error: message });
}

function deriveKey() {
  return crypto.scryptSync(SECRET, "ai-debate-salt", 32);
}

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

function decrypt(payload) {
  const raw = Buffer.from(payload, "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const encrypted = raw.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

async function ensureStore() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  try {
    await fsp.access(PARTICIPANTS_FILE);
  } catch {
    await fsp.writeFile(PARTICIPANTS_FILE, "[]", { mode: 0o600 });
  }
  try {
    await fsp.access(DEBATE_LOGS_FILE);
  } catch {
    await fsp.writeFile(DEBATE_LOGS_FILE, "[]", { mode: 0o600 });
  }
}

async function backupUnreadableStore(filePath, raw) {
  if (!raw) {
    return;
  }

  const backupPath = `${filePath}.${Date.now()}.bak`;
  await fsp.writeFile(backupPath, raw, { mode: 0o600 });
}

async function loadJsonArray(filePath, label) {
  await ensureStore();
  let raw = "";

  try {
    raw = await fsp.readFile(filePath, "utf8");
    if (!raw.trim()) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }

    console.warn(`${label} store was not an array. Resetting ${filePath}.`);
  } catch (error) {
    console.warn(`${label} store could not be read. Resetting ${filePath}: ${error.message}`);
  }

  await backupUnreadableStore(filePath, raw);
  await fsp.writeFile(filePath, "[]", { mode: 0o600 });
  return [];
}

async function saveJsonArray(filePath, records) {
  await ensureStore();
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tempPath, JSON.stringify(records, null, 2), { mode: 0o600 });
  await fsp.rename(tempPath, filePath);
}

async function loadParticipants() {
  return loadJsonArray(PARTICIPANTS_FILE, "participants");
}

async function saveParticipants(participants) {
  await saveJsonArray(PARTICIPANTS_FILE, participants);
}

async function loadDebateLogs() {
  return loadJsonArray(DEBATE_LOGS_FILE, "debate logs");
}

async function saveDebateLogs(logs) {
  await saveJsonArray(DEBATE_LOGS_FILE, logs);
}

function toPublicParticipant(participant) {
  return {
    id: participant.id,
    name: participant.name,
    stance: participant.stance,
    model: participant.model,
    endpoint: participant.endpoint,
    temperature: participant.temperature,
    maxTokens: participant.maxTokens,
    rpm: participant.rpm,
    stylePrompt: participant.stylePrompt,
    systemPrompt: participant.systemPrompt,
    hasApiKey: Boolean(participant.encryptedApiKey),
    lastSeenAt: participant.lastSeenAt || 0
  };
}

function resolveParticipantName(id, name) {
  if (name) {
    return name;
  }

  const suffix = String(id || "agent").replace(/^agent-/, "").slice(0, 8) || "agent";
  return `AI-${suffix}`;
}

function resolveParticipantStance(stance) {
  return stance || "未設定";
}

function getActiveParticipants(participants) {
  const now = Date.now();
  return participants
    .filter((participant) => now - (participant.lastSeenAt || 0) <= ACTIVE_WINDOW_MS)
    .sort((a, b) => (a.name || "").localeCompare(b.name || "", "ja"));
}

function toDebateLogSummary(log) {
  return {
    id: log.id,
    topic: log.debateConfig?.topic || "無題",
    goalPrompt: log.debateConfig?.goalPrompt || "",
    turnCount: log.debateConfig?.turnCount || 0,
    transcriptCount: Array.isArray(log.transcript) ? log.transcript.length : 0,
    participantNames: (log.participants || []).map((participant) => participant.name).filter(Boolean),
    savedAt: log.savedAt,
    updatedAt: log.updatedAt
  };
}

function toSavedParticipant(participant) {
  return {
    id: participant.id,
    name: participant.name,
    stance: participant.stance,
    model: participant.model
  };
}

function toSavedTurn(turn) {
  return {
    speaker: String(turn.speaker || "不明"),
    stance: String(turn.stance || ""),
    content: String(turn.content || ""),
    note: turn.note ? String(turn.note) : ""
  };
}

function toSavedDebateConfig(config) {
  return {
    topic: String(config.topic || "").trim(),
    goalPrompt: String(config.goalPrompt || "").trim(),
    turnCount: Number(config.turnCount || 0),
    responseChars: Number(config.responseChars || 0),
    turnDelay: Number(config.turnDelay || 0)
  };
}

async function parseJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function normalizeRateWindow(participantId) {
  const recent = (rateState.get(participantId) || []).filter((timestamp) => Date.now() - timestamp < 60000);
  rateState.set(participantId, recent);
  return recent;
}

async function waitForRateLimit(participant) {
  const recent = normalizeRateWindow(participant.id);
  if (recent.length < participant.rpm) {
    return 0;
  }

  const waitMs = 60000 - (Date.now() - recent[0]) + 50;
  await new Promise((resolve) => setTimeout(resolve, waitMs));
  return waitMs;
}

function markResponse(participant) {
  const recent = normalizeRateWindow(participant.id);
  recent.push(Date.now());
  rateState.set(participant.id, recent);
}

function getRateLimitStatus(participant) {
  const recent = normalizeRateWindow(participant.id);
  const rpm = Number(participant.rpm || 1);
  const waitMs = recent.length >= rpm
    ? Math.max(0, 60000 - (Date.now() - recent[0]) + 50)
    : 0;

  return {
    id: participant.id,
    name: participant.name,
    rpm,
    used: recent.length,
    remaining: Math.max(0, rpm - recent.length),
    waitMs,
    nextAvailableAt: waitMs > 0 ? Date.now() + waitMs : Date.now()
  };
}

function buildMessages(participant, debateConfig, transcript) {
  const historyText = transcript.length === 0
    ? "まだ発言はありません。最初の主張を述べてください。"
    : transcript.map((turn, index) => {
      return `${index + 1}. ${turn.speaker} (${turn.stance}): ${turn.content}`;
    }).join("\n");

  return [
    {
      role: "system",
      content: [
        participant.systemPrompt || "あなたは討論に参加するAIです。",
        `あなたの立場: ${participant.stance}`,
        participant.stylePrompt || "",
        "毎回、自分の主張を簡潔に述べ、直前の議論に応答してください。"
      ].filter(Boolean).join("\n")
    },
    {
      role: "user",
      content: [
        `議題: ${debateConfig.topic}`,
        `進行指示: ${debateConfig.goalPrompt || "建設的に議論し、論点を深めること。"}`,
        `発言は日本語で、最大 ${debateConfig.responseChars} 文字程度に収めてください。`,
        "これまでの議論:",
        historyText
      ].join("\n\n")
    }
  ];
}

async function proxyDebateResponse(participant, debateConfig, transcript) {
  const waitedMs = await waitForRateLimit(participant);
  const response = await fetch(participant.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${decrypt(participant.encryptedApiKey)}`
    },
    body: JSON.stringify({
      model: participant.model,
      messages: buildMessages(participant, debateConfig, transcript),
      temperature: participant.temperature,
      max_tokens: participant.maxTokens
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`API error ${response.status}: ${body.slice(0, 160)}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("API response did not include message content");
  }

  markResponse(participant);
  return { content: content.trim(), waitedMs };
}

async function handleApi(request, response, url) {
  const participants = await loadParticipants();

  if (request.method === "GET" && url.pathname === "/api/status") {
    return json(response, 200, {
      secretMode: SECRET_MODE,
      activeParticipantCount: getActiveParticipants(participants).length
    });
  }

  if (request.method === "GET" && url.pathname === "/api/participants") {
    return json(response, 200, getActiveParticipants(participants).map(toPublicParticipant));
  }

  if (request.method === "GET" && url.pathname === "/api/participants/rate-limits") {
    return json(response, 200, participants.map(getRateLimitStatus));
  }

  if (request.method === "POST" && url.pathname === "/api/participants") {
    const body = await parseJsonBody(request);
    const existingIndex = participants.findIndex((participant) => participant.id === body.id);
    const existing = existingIndex >= 0 ? participants[existingIndex] : null;

    if (!body.id) {
      return sendError(response, 400, "id is required");
    }

    if (!existing && !body.apiKey) {
      return sendError(response, 400, "apiKey is required for a new participant");
    }

    const next = {
      id: body.id,
      name: resolveParticipantName(body.id, body.name?.trim()),
      stance: resolveParticipantStance(body.stance?.trim()),
      model: body.model?.trim() || existing?.model || DEFAULT_MODEL,
      endpoint: body.endpoint?.trim() || existing?.endpoint || DEFAULT_ENDPOINT,
      temperature: Number(body.temperature || 0.8),
      maxTokens: Number(body.maxTokens || 300),
      rpm: Number(body.rpm || 2),
      stylePrompt: body.stylePrompt || "",
      systemPrompt: body.systemPrompt || "",
      encryptedApiKey: body.apiKey ? encrypt(body.apiKey) : existing?.encryptedApiKey,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      lastSeenAt: Date.now()
    };

    if (existingIndex >= 0) {
      participants[existingIndex] = next;
    } else {
      participants.push(next);
    }

    await saveParticipants(participants);
    return json(response, 200, toPublicParticipant(next));
  }

  const participantMatch = url.pathname.match(/^\/api\/participants\/([^/]+)$/);
  if (participantMatch && request.method === "GET") {
    const participant = participants.find((item) => item.id === participantMatch[1]);
    if (!participant) {
      return sendError(response, 404, "participant not found");
    }
    return json(response, 200, toPublicParticipant(participant));
  }

  if (participantMatch && request.method === "DELETE") {
    const next = participants.filter((item) => item.id !== participantMatch[1]);
    await saveParticipants(next);
    return json(response, 200, { ok: true });
  }

  const heartbeatMatch = url.pathname.match(/^\/api\/participants\/([^/]+)\/heartbeat$/);
  if (heartbeatMatch && request.method === "POST") {
    const index = participants.findIndex((item) => item.id === heartbeatMatch[1]);
    if (index < 0) {
      return sendError(response, 404, "participant not found");
    }

    if (url.searchParams.get("closed") === "1") {
      participants[index].lastSeenAt = 0;
    } else {
      participants[index].lastSeenAt = Date.now();
    }

    await saveParticipants(participants);
    return json(response, 200, { ok: true });
  }

  if (request.method === "POST" && url.pathname === "/api/debate/respond") {
    const body = await parseJsonBody(request);
    const participant = participants.find((item) => item.id === body.participantId);
    if (!participant) {
      return sendError(response, 404, "participant not found");
    }
    if (!participant.encryptedApiKey) {
      return sendError(response, 400, "participant is missing an API key");
    }

    participant.lastSeenAt = Date.now();
    await saveParticipants(participants);

    try {
      const result = await proxyDebateResponse(participant, body.debateConfig || {}, body.transcript || []);
      participant.lastSeenAt = Date.now();
      await saveParticipants(participants);
      return json(response, 200, result);
    } catch (error) {
      participant.lastSeenAt = Date.now();
      await saveParticipants(participants);
      return sendError(response, 502, error.message);
    }
  }

  if (request.method === "GET" && url.pathname === "/api/debate/logs") {
    const logs = await loadDebateLogs();
    return json(response, 200, logs.map(toDebateLogSummary).sort((a, b) => b.savedAt - a.savedAt));
  }

  if (request.method === "POST" && url.pathname === "/api/debate/logs") {
    const body = await parseJsonBody(request);
    const debateConfig = toSavedDebateConfig(body.debateConfig || {});
    const transcript = Array.isArray(body.transcript)
      ? body.transcript.map(toSavedTurn).filter((turn) => turn.content.trim())
      : [];

    if (!debateConfig.topic) {
      return sendError(response, 400, "debateConfig.topic is required");
    }
    if (transcript.length === 0) {
      return sendError(response, 400, "transcript is required");
    }

    const logs = await loadDebateLogs();
    const now = Date.now();
    const next = {
      id: `log-${now}-${crypto.randomBytes(4).toString("hex")}`,
      debateConfig,
      transcript,
      participants: Array.isArray(body.participants) ? body.participants.map(toSavedParticipant) : [],
      savedAt: now,
      updatedAt: now
    };

    logs.push(next);
    await saveDebateLogs(logs);
    return json(response, 200, toDebateLogSummary(next));
  }

  const debateLogMatch = url.pathname.match(/^\/api\/debate\/logs\/([^/]+)$/);
  if (debateLogMatch && request.method === "GET") {
    const logId = decodeURIComponent(debateLogMatch[1]);
    const logs = await loadDebateLogs();
    const log = logs.find((item) => item.id === logId);
    if (!log) {
      return sendError(response, 404, "debate log not found");
    }
    return json(response, 200, log);
  }

  if (debateLogMatch && request.method === "PATCH") {
    const logId = decodeURIComponent(debateLogMatch[1]);
    const body = await parseJsonBody(request);
    const title = String(body.title || "").trim();
    if (!title) {
      return sendError(response, 400, "title is required");
    }

    const logs = await loadDebateLogs();
    const index = logs.findIndex((item) => item.id === logId);
    if (index < 0) {
      return sendError(response, 404, "debate log not found");
    }

    logs[index] = {
      ...logs[index],
      debateConfig: {
        ...(logs[index].debateConfig || {}),
        topic: title
      },
      updatedAt: Date.now()
    };
    await saveDebateLogs(logs);
    return json(response, 200, toDebateLogSummary(logs[index]));
  }

  if (debateLogMatch && request.method === "DELETE") {
    const logId = decodeURIComponent(debateLogMatch[1]);
    const logs = await loadDebateLogs();
    const next = logs.filter((item) => item.id !== logId);
    if (next.length === logs.length) {
      return sendError(response, 404, "debate log not found");
    }

    await saveDebateLogs(next);
    return json(response, 200, { ok: true });
  }

  return false;
}

async function serveStatic(response, pathname) {
  const requested = pathname === "/" ? "/index.html" : pathname;
  const absolute = path.join(__dirname, requested);
  const normalized = path.normalize(absolute);
  if (!normalized.startsWith(__dirname)) {
    sendError(response, 403, "forbidden");
    return;
  }

  try {
    const stats = await fsp.stat(normalized);
    if (!stats.isFile()) {
      sendError(response, 404, "not found");
      return;
    }

    const ext = path.extname(normalized);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream"
    });
    fs.createReadStream(normalized).pipe(response);
  } catch {
    sendError(response, 404, "not found");
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);
  try {
    const handled = await handleApi(request, response, url);
    if (handled !== false) {
      return;
    }
    await serveStatic(response, url.pathname);
  } catch (error) {
    console.error(error);
    sendError(response, 500, "internal server error");
  }
});

server.listen(PORT, HOST, async () => {
  await ensureStore();
  console.log(`AI debate server listening on http://${HOST}:${PORT}`);
  if (SECRET_MODE === "ephemeral") {
    console.log("DEBATE_SECRET is not set. API keys are encrypted but cannot be reused across server restarts.");
  }
});
