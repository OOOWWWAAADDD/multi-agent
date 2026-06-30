const debateForm = document.querySelector("#debate-form");
const transcriptNode = document.querySelector("#transcript");
const participantListNode = document.querySelector("#participant-list");
const debateStatusNode = document.querySelector("#debate-status");
const resumeButton = document.querySelector("#resume-debate");
const stopButton = document.querySelector("#stop-debate");
const clearButton = document.querySelector("#clear-log");
const saveLogButton = document.querySelector("#save-log");
const viewLogsButton = document.querySelector("#view-logs");
const closeLogViewerButton = document.querySelector("#close-log-viewer");
const logViewerNode = document.querySelector("#log-viewer");
const savedLogListNode = document.querySelector("#saved-log-list");
const savedLogDetailNode = document.querySelector("#saved-log-detail");
const cooldownPanelNode = document.querySelector("#cooldown-panel");
const securityStatus = document.querySelector("#security-status");

const CURRENT_DEBATE_KEY = "ai-debate-current-state";

let isRunning = false;
let currentDebateState = loadCurrentDebateState();
let selectedSavedLogId = "";
let selectedSavedLog = null;

function setStatus(message) {
  debateStatusNode.textContent = message;
}

function setCooldown(message) {
  if (!message) {
    cooldownPanelNode.classList.add("hidden");
    cooldownPanelNode.textContent = "";
    return;
  }

  cooldownPanelNode.classList.remove("hidden");
  cooldownPanelNode.textContent = message;
}

function readDebateConfig() {
  const formData = new FormData(debateForm);
  return {
    topic: formData.get("topic")?.toString().trim() || "",
    goalPrompt: formData.get("goalPrompt")?.toString().trim() || "",
    turnCount: Number(formData.get("turnCount") || 8),
    responseChars: Number(formData.get("responseChars") || 280),
    turnDelay: Number(formData.get("turnDelay") || 700)
  };
}

function applyDebateConfig(config) {
  Object.entries(config || {}).forEach(([key, value]) => {
    const field = debateForm.elements.namedItem(key);
    if (field && typeof value !== "undefined" && value !== null) {
      field.value = value;
    }
  });
}

function normalizeConfig(config) {
  return {
    topic: config.topic || "",
    goalPrompt: config.goalPrompt || "",
    turnCount: Number(config.turnCount || 0),
    responseChars: Number(config.responseChars || 0),
    turnDelay: Number(config.turnDelay || 0)
  };
}

function configsMatch(left, right) {
  return JSON.stringify(normalizeConfig(left)) === JSON.stringify(normalizeConfig(right));
}

function loadCurrentDebateState() {
  try {
    const raw = localStorage.getItem(CURRENT_DEBATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCurrentDebateState(state) {
  currentDebateState = {
    ...state,
    updatedAt: Date.now()
  };
  localStorage.setItem(CURRENT_DEBATE_KEY, JSON.stringify(currentDebateState));
}

function clearCurrentDebateState() {
  currentDebateState = null;
  localStorage.removeItem(CURRENT_DEBATE_KEY);
}

function getCurrentDebateState() {
  currentDebateState = currentDebateState || loadCurrentDebateState();
  return currentDebateState;
}

function canResumeState(state, config) {
  return Boolean(
    state &&
    !state.completed &&
    state.nextTurnIndex < state.debateConfig.turnCount &&
    state.transcript?.length > 0 &&
    state.participants?.length >= 2 &&
    configsMatch(state.debateConfig, config)
  );
}

function addTurnCard({ speaker, stance, content, note }) {
  const card = document.createElement("article");
  card.className = "turn-card";
  card.innerHTML = `
    <header>
      <strong>${escapeHtml(speaker)}</strong>
      <span class="meta">${escapeHtml(stance || "")}</span>
    </header>
    <p>${escapeHtml(content).replace(/\n/g, "<br>")}</p>
    ${note ? `<p class="meta">${escapeHtml(note)}</p>` : ""}
  `;
  transcriptNode.appendChild(card);
  card.scrollIntoView({ behavior: "smooth", block: "end" });
}

function renderTranscript(transcript) {
  transcriptNode.innerHTML = "";
  (transcript || []).forEach(addTurnCard);
}

async function renderParticipants() {
  const participants = await fetchJson("/api/participants");
  if (participants.length === 0) {
    participantListNode.innerHTML = '<p class="muted">まだ参加中のAIがいません。</p>';
    return participants;
  }

  participantListNode.innerHTML = participants.map((participant) => `
    <article class="participant-card">
      <span class="pill">${escapeHtml(participant.model)}</span>
      <h3>${escapeHtml(participant.name)}</h3>
      <p>${escapeHtml(participant.stance || "立場未設定")}</p>
      <p class="muted">1分あたり上限: ${participant.rpm} 回</p>
    </article>
  `).join("");
  return participants;
}

async function loadServerStatus() {
  try {
    const status = await fetchJson("/api/status");
    const modeText = status.secretMode === "persistent"
      ? "APIキー暗号化は永続モードです"
      : "DEBATE_SECRET 未設定のため暗号化は一時モードです";
    securityStatus.textContent = `${modeText}。サーバー管理でブラウザ保存はしていません。`;
  } catch (error) {
    securityStatus.textContent = `サーバー状態の取得に失敗: ${error.message}`;
  }
}

async function requestModelResponse(participantId, debateConfig, transcript) {
  return fetchJson("/api/debate/respond", {
    method: "POST",
    body: JSON.stringify({
      participantId,
      debateConfig,
      transcript
    })
  });
}

async function getParticipantCooldown(participantId) {
  try {
    const statuses = await fetchJson("/api/participants/rate-limits");
    return statuses.find((status) => status.id === participantId) || null;
  } catch {
    return null;
  }
}

async function waitForVisibleCooldown(participant) {
  const cooldown = await getParticipantCooldown(participant.id);
  if (!cooldown || cooldown.waitMs <= 0) {
    setCooldown("");
    return;
  }

  const endAt = Date.now() + cooldown.waitMs;
  while (isRunning) {
    const remainingMs = Math.max(0, endAt - Date.now());
    if (remainingMs <= 0) {
      break;
    }

    setCooldown(`${participant.name} の応答再開まで ${Math.ceil(remainingMs / 1000)} 秒`);
    await wait(Math.min(1000, remainingMs));
  }
  setCooldown("");
}

function createDebateState(debateConfig, participants) {
  return {
    debateConfig,
    participants,
    transcript: [],
    nextTurnIndex: 0,
    completed: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

function createContinuationState(state, debateConfig) {
  const additionalTurns = Math.max(1, Number(debateConfig.turnCount || 1));
  const transcript = Array.isArray(state.transcript) ? state.transcript : [];

  return {
    ...state,
    debateConfig: {
      ...debateConfig,
      turnCount: transcript.length + additionalTurns
    },
    transcript,
    nextTurnIndex: transcript.length,
    completed: false,
    updatedAt: Date.now()
  };
}

async function runDebateFromState(state) {
  const debateConfig = state.debateConfig;
  const participants = state.participants;

  isRunning = true;
  renderTranscript(state.transcript);
  saveCurrentDebateState(state);

  for (let turnIndex = state.nextTurnIndex; turnIndex < debateConfig.turnCount; turnIndex += 1) {
    if (!isRunning) {
      state.nextTurnIndex = turnIndex;
      state.completed = false;
      saveCurrentDebateState(state);
      break;
    }

    const participant = participants[turnIndex % participants.length];
    setStatus(`ターン ${turnIndex + 1}/${debateConfig.turnCount}: ${participant.name} が応答中`);

    try {
      await waitForVisibleCooldown(participant);
      if (!isRunning) {
        state.nextTurnIndex = turnIndex;
        state.completed = false;
        saveCurrentDebateState(state);
        break;
      }

      const result = await requestModelResponse(participant.id, debateConfig, state.transcript);
      if (result.waitedMs > 0) {
        setStatus(`${participant.name} は制限のため ${Math.ceil(result.waitedMs / 1000)} 秒待機後に応答しました`);
      }

      const turn = {
        speaker: participant.name,
        stance: participant.stance,
        content: result.content
      };
      state.transcript.push(turn);
      state.nextTurnIndex = turnIndex + 1;
      saveCurrentDebateState(state);
      addTurnCard(turn);
    } catch (error) {
      const turn = {
        speaker: participant.name,
        stance: participant.stance,
        content: "応答取得に失敗しました。",
        note: error.message
      };
      state.transcript.push(turn);
      state.nextTurnIndex = turnIndex + 1;
      saveCurrentDebateState(state);
      addTurnCard(turn);
    }

    if (turnIndex < debateConfig.turnCount - 1 && debateConfig.turnDelay > 0 && isRunning) {
      setStatus(`次の発言まで ${debateConfig.turnDelay}ms 待機中`);
      await wait(debateConfig.turnDelay);
    }
  }

  if (isRunning) {
    state.completed = true;
    state.nextTurnIndex = debateConfig.turnCount;
    saveCurrentDebateState(state);
    setStatus("議論が完了しました。必要に応じてログ保存できます");
  }
  isRunning = false;
  setCooldown("");
}

async function startOrResumeDebate(debateConfig) {
  const savedState = loadCurrentDebateState();
  if (canResumeState(savedState, debateConfig)) {
    setStatus("保存された途中状態から再開します");
    await runDebateFromState(savedState);
    return;
  }

  let participants;
  try {
    participants = await renderParticipants();
  } catch (error) {
    setStatus(`参加AI一覧の取得に失敗: ${error.message}`);
    return;
  }

  if (participants.length < 2) {
    setStatus("議論には最低2体のAIが必要です");
    return;
  }

  const state = createDebateState(debateConfig, participants);
  transcriptNode.innerHTML = "";
  saveCurrentDebateState(state);
  await runDebateFromState(state);
}

async function continueCurrentDebate() {
  if (isRunning) {
    setStatus("現在の議論を停止してから再開してください");
    return;
  }

  const state = getCurrentDebateState();
  if (!state || !state.transcript?.length) {
    setStatus("再開できる議論ログがありません");
    return;
  }

  let participants = Array.isArray(state.participants) ? state.participants : [];
  if (participants.length < 2) {
    try {
      participants = await renderParticipants();
    } catch (error) {
      setStatus(`参加AI一覧の取得に失敗: ${error.message}`);
      return;
    }
  }

  if (participants.length < 2) {
    setStatus("議論再開には最低2体のAIが必要です");
    return;
  }

  const nextState = createContinuationState({
    ...state,
    participants
  }, readDebateConfig());
  saveCurrentDebateState(nextState);
  setStatus("現在の入力内容を新しい議題定義として議論を再開します");
  await runDebateFromState(nextState);
}

async function saveCurrentLog() {
  const state = getSaveableDebateState();
  if (!state || !state.transcript?.length) {
    setStatus("保存できる議論ログがありません");
    if (!logViewerNode.classList.contains("hidden")) {
      savedLogDetailNode.innerHTML = '<p class="muted">保存できる議論ログがありません。</p>';
    }
    return;
  }

  try {
    saveLogButton.disabled = true;
    const saved = await fetchJson("/api/debate/logs", {
      method: "POST",
      body: JSON.stringify({
        debateConfig: state.debateConfig,
        transcript: state.transcript,
        participants: state.participants
      })
    });
    selectedSavedLogId = saved.id;
    setStatus(`ログを保存しました: ${saved.topic} (${saved.transcriptCount}件)`);
    if (!logViewerNode.classList.contains("hidden")) {
      await renderSavedLogs();
    }
  } catch (error) {
    setStatus(`ログ保存に失敗: ${error.message}`);
  } finally {
    saveLogButton.disabled = false;
  }
}

function getSaveableDebateState() {
  const state = getCurrentDebateState();
  if (state?.transcript?.length) {
    const formConfig = readDebateConfig();
    return {
      ...state,
      debateConfig: {
        ...state.debateConfig,
        topic: state.debateConfig?.topic || formConfig.topic,
        goalPrompt: state.debateConfig?.goalPrompt || formConfig.goalPrompt,
        turnCount: Number(state.debateConfig?.turnCount || formConfig.turnCount || state.transcript.length),
        responseChars: Number(state.debateConfig?.responseChars || formConfig.responseChars || 280),
        turnDelay: Number(state.debateConfig?.turnDelay || formConfig.turnDelay || 0)
      }
    };
  }

  if (selectedSavedLog?.transcript?.length) {
    return {
      debateConfig: selectedSavedLog.debateConfig || readDebateConfig(),
      transcript: selectedSavedLog.transcript,
      participants: selectedSavedLog.participants || []
    };
  }

  return null;
}

function formatDate(timestamp) {
  if (!timestamp) {
    return "";
  }
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(timestamp));
}

function renderSavedLogDetail(log) {
  selectedSavedLog = log;
  savedLogDetailNode.innerHTML = `
    <article class="saved-log-detail-card">
      <p class="eyebrow">保存日時 ${escapeHtml(formatDate(log.savedAt))}</p>
      <h3>${escapeHtml(log.debateConfig?.topic || "無題")}</h3>
      <div class="saved-log-actions">
        <label>
          ログタイトル
          <input id="saved-log-title" type="text" value="${escapeHtml(log.debateConfig?.topic || "無題")}">
        </label>
        <div class="actions">
          <button type="button" id="load-saved-log" class="ghost">このログを読み込む</button>
          <button type="button" id="rename-saved-log" class="ghost">タイトル変更</button>
          <button type="button" id="delete-saved-log" class="ghost danger">削除</button>
        </div>
      </div>
      <dl class="rule-list">
        <div><dt>進行指示</dt><dd>${escapeHtml(log.debateConfig?.goalPrompt || "未設定")}</dd></div>
        <div><dt>総ターン数</dt><dd>${escapeHtml(log.debateConfig?.turnCount || "")}</dd></div>
        <div><dt>文字数目安</dt><dd>${escapeHtml(log.debateConfig?.responseChars || "")}</dd></div>
        <div><dt>発言間隔</dt><dd>${escapeHtml(log.debateConfig?.turnDelay || 0)}ms</dd></div>
      </dl>
      <div class="transcript saved-transcript">
        ${(log.transcript || []).map((turn) => `
          <article class="turn-card">
            <header>
              <strong>${escapeHtml(turn.speaker)}</strong>
              <span class="meta">${escapeHtml(turn.stance || "")}</span>
            </header>
            <p>${escapeHtml(turn.content).replace(/\n/g, "<br>")}</p>
            ${turn.note ? `<p class="meta">${escapeHtml(turn.note)}</p>` : ""}
          </article>
        `).join("")}
      </div>
    </article>
  `;

  document.querySelector("#load-saved-log").addEventListener("click", () => loadSavedLogForResume(log));
  document.querySelector("#rename-saved-log").addEventListener("click", () => renameSavedLog(log.id));
  document.querySelector("#delete-saved-log").addEventListener("click", () => deleteSavedLog(log.id));
}

function loadSavedLogForResume(log) {
  const debateConfig = normalizeConfig(log.debateConfig || {});
  const transcript = Array.isArray(log.transcript) ? log.transcript : [];
  const participants = Array.isArray(log.participants) ? log.participants : [];

  applyDebateConfig({
    ...debateConfig,
    turnCount: Math.max(2, debateConfig.turnCount || transcript.length || 2)
  });
  const state = {
    debateConfig,
    participants,
    transcript,
    nextTurnIndex: transcript.length,
    completed: false,
    createdAt: log.savedAt || Date.now(),
    updatedAt: Date.now(),
    sourceLogId: log.id
  };
  saveCurrentDebateState(state);
  renderTranscript(transcript);
  setStatus("保存ログを読み込みました。議題やターン数を調整して議論再開を押せます");
}

async function renameSavedLog(logId) {
  const titleInput = document.querySelector("#saved-log-title");
  const title = titleInput?.value.trim() || "";
  if (!title) {
    setStatus("ログタイトルを入力してください");
    return;
  }

  try {
    const saved = await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`, {
      method: "PATCH",
      body: JSON.stringify({ title })
    });
    selectedSavedLogId = saved.id;
    setStatus(`ログタイトルを変更しました: ${saved.topic}`);
    await renderSavedLogs();
  } catch (error) {
    setStatus(`ログタイトル変更に失敗: ${error.message}`);
  }
}

async function deleteSavedLog(logId) {
  if (!window.confirm("この保存ログを削除しますか？")) {
    return;
  }

  try {
    await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`, {
      method: "DELETE"
    });
    selectedSavedLogId = "";
    selectedSavedLog = null;
    setStatus("保存ログを削除しました");
    await renderSavedLogs();
  } catch (error) {
    setStatus(`保存ログの削除に失敗: ${error.message}`);
  }
}

async function openSavedLog(logId) {
  try {
    selectedSavedLogId = logId;
    const log = await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`);
    renderSavedLogDetail(log);
    savedLogListNode.querySelectorAll("[data-log-id]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.logId === logId);
    });
  } catch (error) {
    savedLogDetailNode.innerHTML = `<p class="muted">ログの読込に失敗: ${escapeHtml(error.message)}</p>`;
  }
}

async function renderSavedLogs() {
  try {
    viewLogsButton.disabled = true;
    savedLogListNode.innerHTML = '<p class="muted">保存ログを読み込んでいます。</p>';
    savedLogDetailNode.innerHTML = "";
    const logs = await fetchJson("/api/debate/logs");
    if (logs.length === 0) {
      savedLogListNode.innerHTML = '<p class="muted">保存済みログはありません。</p>';
      savedLogDetailNode.innerHTML = "";
      selectedSavedLog = null;
      return;
    }

    savedLogListNode.innerHTML = "";
    logs.forEach((log) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "saved-log-button";
      button.dataset.logId = log.id;
      button.innerHTML = `
        <strong>${escapeHtml(log.topic)}</strong>
        <span>${escapeHtml(formatDate(log.savedAt))} / ${log.transcriptCount}件</span>
      `;
      button.addEventListener("click", () => openSavedLog(log.id));
      savedLogListNode.appendChild(button);
    });

    const firstExistingLog = logs.find((log) => log.id === selectedSavedLogId) || logs[0];
    await openSavedLog(firstExistingLog.id);
  } catch (error) {
    savedLogListNode.innerHTML = `<p class="muted">保存ログ一覧の取得に失敗: ${escapeHtml(error.message)}</p>`;
  } finally {
    viewLogsButton.disabled = false;
  }
}

debateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isRunning) {
    setStatus("現在の議論を停止してから再開してください");
    return;
  }

  await startOrResumeDebate(readDebateConfig());
});

stopButton.addEventListener("click", () => {
  isRunning = false;
  const state = currentDebateState || loadCurrentDebateState();
  if (state) {
    state.completed = false;
    saveCurrentDebateState(state);
  }
  setStatus("停止しました。議論開始を押すと続きから再開します");
});

clearButton.addEventListener("click", () => {
  transcriptNode.innerHTML = "";
  clearCurrentDebateState();
  setStatus("画面上のログと再開用データを消去しました");
});

resumeButton.addEventListener("click", continueCurrentDebate);

saveLogButton.addEventListener("click", saveCurrentLog);

viewLogsButton.addEventListener("click", async () => {
  logViewerNode.classList.remove("hidden");
  await renderSavedLogs();
});

closeLogViewerButton.addEventListener("click", () => {
  logViewerNode.classList.add("hidden");
});

async function boot() {
  await loadServerStatus();
  await renderParticipants();

  if (currentDebateState) {
    applyDebateConfig(currentDebateState.debateConfig);
    renderTranscript(currentDebateState.transcript);
    if (currentDebateState.completed) {
      setStatus("直近の議論を表示中です。新しく始めるかログ保存できます");
    } else if (currentDebateState.transcript?.length > 0) {
      setStatus("中断された議論があります。議論開始を押すと続きから再開します");
    }
  }

  window.setInterval(async () => {
    await loadServerStatus();
    await renderParticipants();
  }, HEARTBEAT_MS);
}

boot();
