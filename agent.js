const tabId = getTabId();

const form = document.querySelector("#agent-form");
const saveStatus = document.querySelector("#save-status");
const activeCount = document.querySelector("#active-count");
const tabIdNode = document.querySelector("#tab-id");
const removeButton = document.querySelector("#remove-agent");
const apiKeyStatus = document.querySelector("#api-key-status");
const securityStatus = document.querySelector("#security-status");

tabIdNode.textContent = tabId;

let heartbeatHandle = null;
let statusHandle = null;
let isRegistered = false;

function formPayload() {
  const formData = new FormData(form);
  return {
    id: tabId,
    name: formData.get("name")?.toString().trim() || "",
    stance: formData.get("stance")?.toString().trim() || "",
    model: formData.get("model")?.toString().trim() || "",
    endpoint: formData.get("endpoint")?.toString().trim() || "",
    apiKey: formData.get("apiKey")?.toString().trim() || "",
    temperature: Number(formData.get("temperature") || 0.8),
    maxTokens: Number(formData.get("maxTokens") || 300),
    rpm: Number(formData.get("rpm") || 2),
    stylePrompt: formData.get("stylePrompt")?.toString().trim() || "",
    systemPrompt: formData.get("systemPrompt")?.toString().trim() || ""
  };
}

function applyParticipantToForm(participant) {
  Object.entries(participant).forEach(([key, value]) => {
    const field = form.elements.namedItem(key);
    if (field && typeof value !== "undefined" && value !== null) {
      field.value = value;
    }
  });

  apiKeyStatus.textContent = participant.hasApiKey
    ? "APIキーはサーバー側に暗号化保存されています"
    : "APIキーは未登録です";
}

async function refreshCounts() {
  const participants = await fetchJson("/api/participants");
  activeCount.textContent = `${participants.length}`;
}

async function pushHeartbeat() {
  try {
    if (!isRegistered) {
      return;
    }

    await fetchJson(`/api/participants/${tabId}/heartbeat`, {
      method: "POST"
    });
    await refreshCounts();
  } catch (error) {
    saveStatus.textContent = `ハートビート失敗: ${error.message}`;
  }
}

function startHeartbeat() {
  if (heartbeatHandle) {
    window.clearInterval(heartbeatHandle);
  }

  pushHeartbeat();
  heartbeatHandle = window.setInterval(pushHeartbeat, HEARTBEAT_MS);
}

async function loadExistingParticipant() {
  try {
    const participant = await fetchJson(`/api/participants/${tabId}`);
    applyParticipantToForm(participant);
    saveStatus.textContent = "このタブは参加状態です";
    isRegistered = true;
  } catch (error) {
    isRegistered = false;
    if (!String(error.message).includes("not found")) {
      saveStatus.textContent = `読込失敗: ${error.message}`;
    }
  }

  await refreshCounts();
}

async function loadServerStatus() {
  try {
    const status = await fetchJson("/api/status");
    const modeText = status.secretMode === "persistent"
      ? "APIキー暗号化は永続モードです"
      : "DEBATE_SECRET 未設定のため暗号化は一時モードです";
    securityStatus.textContent = `${modeText}。現在の参加AI数: ${status.activeParticipantCount}`;
  } catch (error) {
    securityStatus.textContent = `サーバー状態の取得に失敗: ${error.message}`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    const participant = formPayload();
    const savedParticipant = await fetchJson("/api/participants", {
      method: "POST",
      body: JSON.stringify(participant)
    });

    form.querySelector("#apiKey").value = "";
    isRegistered = true;
    saveStatus.textContent = `${savedParticipant.name} を参加状態にしました`;
    await loadExistingParticipant();
    await loadServerStatus();
    startHeartbeat();
  } catch (error) {
    saveStatus.textContent = `保存失敗: ${error.message}`;
  }
});

removeButton.addEventListener("click", async () => {
  try {
    await fetchJson(`/api/participants/${tabId}`, {
      method: "DELETE"
    });
    if (heartbeatHandle) {
      window.clearInterval(heartbeatHandle);
    }
    isRegistered = false;
    saveStatus.textContent = "このAIを退出させました";
    apiKeyStatus.textContent = "APIキーは未登録です";
    await refreshCounts();
  } catch (error) {
    saveStatus.textContent = `退出失敗: ${error.message}`;
  }
});

window.addEventListener("beforeunload", () => {
  navigator.sendBeacon(`/api/participants/${tabId}/heartbeat?closed=1`);
});

async function boot() {
  await loadExistingParticipant();
  await loadServerStatus();
  statusHandle = window.setInterval(loadServerStatus, HEARTBEAT_MS);
  if (isRegistered) {
    startHeartbeat();
  }
}

boot();
