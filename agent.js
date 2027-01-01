const initialQuery = new URLSearchParams(window.location.search);
const isCreatingNew = initialQuery.get("new") === "1";
const requestedRole = initialQuery.get("role") || "unassigned";
const tabId = getTabId();

const form = document.querySelector("#agent-form");
const saveStatus = document.querySelector("#save-status");
const activeCount = document.querySelector("#active-count");
const tabIdNode = document.querySelector("#tab-id");
const removeButton = document.querySelector("#remove-agent");
const apiKeyStatus = document.querySelector("#api-key-status");
const securityStatus = document.querySelector("#security-status");
const experimentRoleSelect = document.querySelector("#experimentRole");
const roleUsageNote = document.querySelector("#role-usage-note");
const experimentPromptSection = document.querySelector("#experiment-prompt-section");
const experimentPromptInput = document.querySelector("#experimentPrompt");
const experimentPromptIdInput = document.querySelector("#experimentPromptId");
const experimentPromptNameInput = document.querySelector("#experimentPromptName");
const experimentPromptVersionInput = document.querySelector("#experimentPromptVersion");
const mediatorPromptRevisionSelect = document.querySelector("#mediator-prompt-revision");
const mediatorPromptNameEntry = document.querySelector("#mediator-prompt-name-input");
const mediatorPromptLibraryStatus = document.querySelector("#mediator-prompt-library-status");
const mediatorPromptLibraryCount = document.querySelector("#mediator-prompt-library-count");
const mediatorPromptRevisionInfo = document.querySelector("#mediator-prompt-revision-info");
const mediatorPromptPreview = document.querySelector("#mediator-prompt-preview");
const applyMediatorPromptButton = document.querySelector("#apply-mediator-prompt");
const saveNewMediatorPromptButton = document.querySelector("#save-new-mediator-prompt");
const saveMediatorPromptRevisionButton = document.querySelector("#save-mediator-prompt-revision");
const participantRoleplaySection = document.querySelector("#participant-roleplay-section");
const roleplayPromptInput = document.querySelector("#experimentRoleplayPrompt");
const normalDebateSettings = document.querySelector("#normal-debate-settings");
const agentEditorPanel = document.querySelector("#agent-editor-panel");
const activeRoleIndicator = document.querySelector("#active-role-indicator");
const agentConfigList = document.querySelector("#agent-config-list");
const evaluatorPromptViewer = document.querySelector("#evaluator-prompt-viewer");
const evaluatorPromptText = document.querySelector("#evaluator-prompt-text");
const testConnectionButton = document.querySelector("#test-connection");
const connectionTestStatus = document.querySelector("#connection-test-status");
const newAgentMenu = document.querySelector(".new-agent-menu");

const ROLE_LABELS = {
  unassigned: "未分類（通常議論用）",
  participant_a: "参加者A",
  participant_b: "参加者B",
  mediator: "仲裁者",
  evaluator: "評価AI"
};

const ROLE_DEFAULT_NAMES = {
  unassigned: "通常議論用AI",
  participant_a: "参加者A",
  participant_b: "参加者B",
  mediator: "仲裁者",
  evaluator: "評価AI"
};

const ROLE_INDICATOR_LABELS = {
  unassigned: "未分類・通常議論用",
  participant_a: "参加者A・会話に参加",
  participant_b: "参加者B・会話に参加",
  mediator: "仲裁者・会話に参加",
  evaluator: "評価AI・会話には参加しない"
};

tabIdNode.textContent = tabId;

let heartbeatHandle = null;
let statusHandle = null;
let isRegistered = false;
let hasUsableApiKey = false;
let isConnectionTesting = false;
let mediatorPromptRevisions = [];
let mediatorPromptLibraryLoadError = false;

function syncRoleDisplayName() {
  const role = ROLE_DEFAULT_NAMES[experimentRoleSelect.value] ? experimentRoleSelect.value : "unassigned";
  form.elements.namedItem("name").value = ROLE_DEFAULT_NAMES[role];
}

function roleDisplayName(role) {
  return ROLE_DEFAULT_NAMES[role] || ROLE_DEFAULT_NAMES.unassigned;
}

function formPayload() {
  const formData = new FormData(form);
  return {
    id: tabId,
    name: formData.get("name")?.toString().trim() || "",
    experimentRole: formData.get("experimentRole")?.toString() || "unassigned",
    stance: formData.get("stance")?.toString().trim() || "",
    model: "gpt-6-luna",
    endpoint: formData.get("endpoint")?.toString().trim() || "",
    apiKey: formData.get("apiKey")?.toString().trim() || "",
    temperature: Number(formData.get("temperature") || 0.8),
    maxTokens: Number(formData.get("maxTokens") || 300),
    experimentPrompt: formData.get("experimentPrompt")?.toString().trim() || "",
    experimentPromptId: experimentRoleSelect.value === "mediator" ? formData.get("experimentPromptId")?.toString() || "" : "",
    experimentPromptName: experimentRoleSelect.value === "mediator" ? formData.get("experimentPromptName")?.toString() || "" : "",
    experimentPromptVersion: experimentRoleSelect.value === "mediator" && formData.get("experimentPromptVersion")?.toString()
      ? Number(formData.get("experimentPromptVersion")) : null,
    experimentRoleplayPrompt: formData.get("experimentRoleplayPrompt")?.toString().trim() || "",
    stylePrompt: formData.get("stylePrompt")?.toString().trim() || "",
    systemPrompt: formData.get("systemPrompt")?.toString().trim() || ""
  };
}

function selectedMediatorPromptRevision() {
  return mediatorPromptRevisions.find((item) => item.revisionId === mediatorPromptRevisionSelect.value) || null;
}

function boundMediatorPromptRevision() {
  const promptId = experimentPromptIdInput.value.trim();
  const version = Number(experimentPromptVersionInput.value);
  return mediatorPromptRevisions.find((item) => item.promptId === promptId && item.version === version) || null;
}

function clearMediatorPromptBinding() {
  experimentPromptIdInput.value = "";
  experimentPromptNameInput.value = "";
  experimentPromptVersionInput.value = "";
}

function setMediatorPromptLibraryStatus(message, state = "info") {
  mediatorPromptLibraryStatus.textContent = message;
  mediatorPromptLibraryStatus.className = `mediator-prompt-library-status is-${state}`;
}

function bindMediatorPromptRevision(revision) {
  experimentPromptInput.value = revision.prompt;
  experimentPromptIdInput.value = revision.promptId;
  experimentPromptNameInput.value = revision.name;
  experimentPromptVersionInput.value = String(revision.version);
  mediatorPromptRevisionSelect.value = revision.revisionId;
  updateMediatorPromptLibraryView();
  setMediatorPromptLibraryStatus(`${revision.name} v${revision.version} を本文に適用しました。実験で使うにはAI設定の「保存」も押してください。`, "success");
}

function updateMediatorPromptLibraryStatus() {
  const promptId = experimentPromptIdInput.value.trim();
  const version = Number(experimentPromptVersionInput.value);
  if (promptId && version) {
    const revision = boundMediatorPromptRevision();
    if (revision && revision.prompt === experimentPromptInput.value.trim()) {
      experimentPromptNameInput.value = revision.name;
      setMediatorPromptLibraryStatus(`現在のAI設定に ${revision.name} v${revision.version} が適用されています。`, "success");
      return;
    }
    if (!revision && mediatorPromptLibraryLoadError) {
      setMediatorPromptLibraryStatus("保存庫を読み込めなかったため、現在の版を照合できません。AI設定を保存する前に再読み込みしてください。", "warning");
      return;
    }
    clearMediatorPromptBinding();
    setMediatorPromptLibraryStatus("保存版から本文を変更しました。保存版として識別するには、新しい版として保存してください。", "warning");
    return;
  }
  setMediatorPromptLibraryStatus(experimentPromptInput.value.trim()
    ? "本文は未登録版です。保存するとログには未登録プロンプトと本文指紋が記録されます。"
    : "仲裁実験用プロンプトは未設定です。アプリ共通の仲裁指示を使用します。", experimentPromptInput.value.trim() ? "warning" : "info");
}

function renderMediatorPromptRevisions(preferredRevisionId = "") {
  const previousValue = preferredRevisionId || mediatorPromptRevisionSelect.value;
  mediatorPromptRevisionSelect.innerHTML = mediatorPromptRevisions.length
    ? `<option value="">保存済みの版を選んでください</option>${mediatorPromptRevisions.map((item) =>
      `<option value="${escapeHtml(item.revisionId)}">${escapeHtml(item.name)} · v${escapeHtml(item.version)} · ${item.prompt.length.toLocaleString("ja-JP")}文字</option>`
    ).join("")}`
    : '<option value="">保存済みプロンプトはありません</option>';
  if (previousValue && mediatorPromptRevisions.some((item) => item.revisionId === previousValue)) {
    mediatorPromptRevisionSelect.value = previousValue;
  } else {
    const bound = boundMediatorPromptRevision();
    mediatorPromptRevisionSelect.value = bound?.revisionId || "";
  }
  const promptNames = new Set(mediatorPromptRevisions.map((item) => item.promptId));
  mediatorPromptNameEntry.placeholder = `例: Prompt ${promptNames.size + 1}`;
  updateMediatorPromptLibraryStatus();
  updateMediatorPromptLibraryView();
}

function updateMediatorPromptLibraryView() {
  const revision = selectedMediatorPromptRevision();
  const promptNames = new Set(mediatorPromptRevisions.map((item) => item.promptId));
  mediatorPromptLibraryCount.textContent = mediatorPromptLibraryLoadError
    ? "読込エラー" : `${promptNames.size}件のプロンプト / ${mediatorPromptRevisions.length}版`;
  mediatorPromptRevisionSelect.disabled = mediatorPromptLibraryLoadError || mediatorPromptRevisions.length === 0;
  applyMediatorPromptButton.disabled = mediatorPromptLibraryLoadError || !revision;
  saveMediatorPromptRevisionButton.disabled = mediatorPromptLibraryLoadError || !revision || !experimentPromptInput.value.trim();
  saveNewMediatorPromptButton.disabled = !experimentPromptInput.value.trim() || !mediatorPromptNameEntry.value.trim();
  if (revision) {
    const createdAt = revision.createdAt !== null && revision.createdAt !== "" && Number.isFinite(Number(revision.createdAt))
      ? new Date(Number(revision.createdAt)).toLocaleString("ja-JP") : "作成日不明";
    mediatorPromptRevisionInfo.replaceChildren();
    const titleRow = document.createElement("div");
    titleRow.className = "mediator-prompt-revision-title";
    const heading = document.createElement("strong");
    heading.textContent = `${revision.name} v${revision.version}`;
    const bound = boundMediatorPromptRevision();
    const applied = bound?.revisionId === revision.revisionId && bound.prompt === experimentPromptInput.value.trim();
    const badge = document.createElement("span");
    badge.className = `mediator-prompt-revision-badge${applied ? " is-applied" : ""}`;
    badge.textContent = applied ? "このAI設定に適用中" : "保存版";
    titleRow.append(heading, badge);
    const metadata = document.createElement("span");
    metadata.textContent = `${createdAt} ・ ${revision.prompt.length.toLocaleString("ja-JP")}文字`;
    mediatorPromptRevisionInfo.append(titleRow, metadata);
    mediatorPromptPreview.textContent = revision.prompt || "本文は空です。";
  } else {
    mediatorPromptRevisionInfo.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = mediatorPromptRevisions.length ? "版を選択してください" : "保存版はまだありません";
    const metadata = document.createElement("span");
    metadata.textContent = mediatorPromptLibraryLoadError
      ? "読み込みに失敗しました。ページを再読み込みしてください。"
      : mediatorPromptRevisions.length
        ? "選択すると本文・作成日・文字数を確認できます。"
        : "上の編集欄から最初のプロンプトを登録できます。";
    mediatorPromptRevisionInfo.append(heading, metadata);
    mediatorPromptPreview.textContent = mediatorPromptLibraryLoadError
      ? "保存済みプロンプトを読み込めませんでした。"
      : mediatorPromptRevisions.length
        ? "保存版を選ぶと本文が表示されます。"
        : "ここに保存した版の本文が表示されます。";
  }
}

async function loadMediatorPromptRevisions(preferredRevisionId = "") {
  try {
    mediatorPromptRevisions = await fetchJson("/api/mediator-prompts");
    mediatorPromptLibraryLoadError = false;
    renderMediatorPromptRevisions(preferredRevisionId);
  } catch (error) {
    mediatorPromptLibraryLoadError = true;
    mediatorPromptLibraryCount.textContent = "読込エラー";
    setMediatorPromptLibraryStatus(`保存済みプロンプトを読み込めませんでした: ${error.message}`, "error");
  }
}

async function saveMediatorPromptToLibrary(asNewRevision) {
  const prompt = experimentPromptInput.value.trim();
  if (!prompt) {
    setMediatorPromptLibraryStatus("先に上の仲裁実験用プロンプト欄へ本文を入力してください。", "warning");
    return;
  }
  const selected = selectedMediatorPromptRevision() || boundMediatorPromptRevision();
  if (asNewRevision && !selected) {
    setMediatorPromptLibraryStatus("次の版を追加する保存済みプロンプトを選んでください。別のプロンプトを作る場合は新規登録を使います。", "warning");
    return;
  }
  const name = mediatorPromptNameEntry.value.trim();
  if (!asNewRevision && !name) {
    setMediatorPromptLibraryStatus("新規登録には識別名が必要です。", "warning");
    mediatorPromptNameEntry.focus();
    return;
  }
  saveNewMediatorPromptButton.disabled = true;
  saveMediatorPromptRevisionButton.disabled = true;
  setMediatorPromptLibraryStatus("保存しています…", "info");
  try {
    const revision = await fetchJson("/api/mediator-prompts", {
      method: "POST",
      body: JSON.stringify({
        ...(asNewRevision ? { promptId: selected.promptId } : { name }),
        prompt
      })
    });
    await loadMediatorPromptRevisions(revision.revisionId);
    if (!asNewRevision) mediatorPromptNameEntry.value = "";
    bindMediatorPromptRevision(revision);
    updateMediatorPromptLibraryView();
  } catch (error) {
    setMediatorPromptLibraryStatus(`保存に失敗しました: ${error.message}`, "error");
  } finally {
    updateMediatorPromptLibraryView();
  }
}

function applyParticipantToForm(participant) {
  const participantForForm = { ...participant };
  // Preserve older mediator experiments when their custom instructions lived in the general prompt fields.
  if (participantForForm.experimentRole === "mediator" && !participantForForm.experimentPrompt) {
    participantForForm.experimentPrompt = [participantForForm.systemPrompt, participantForForm.stylePrompt]
      .filter((value) => typeof value === "string" && value.trim())
      .join("\n\n");
  }
  Object.entries(participantForForm).forEach(([key, value]) => {
    const field = form.elements.namedItem(key);
    if (field && typeof value !== "undefined" && value !== null) {
      field.value = value;
    }
  });
  experimentPromptIdInput.value = participant.experimentPromptId || "";
  experimentPromptNameInput.value = participant.experimentPromptName || "";
  experimentPromptVersionInput.value = participant.experimentPromptVersion ?? "";
  const boundRevision = boundMediatorPromptRevision();
  if (boundRevision) mediatorPromptRevisionSelect.value = boundRevision.revisionId;
  syncRoleDisplayName();
  updateMediatorPromptLibraryStatus();
  updateMediatorPromptLibraryView();

  apiKeyStatus.textContent = participant.apiKeyNeedsReset
    ? "保存済みAPIキーを復号できません。APIキーを再入力して保存してください"
    : participant.hasApiKey
      ? "APIキーはサーバー側に暗号化保存されています"
      : "APIキーは未登録です";
  hasUsableApiKey = Boolean(participant.hasApiKey && !participant.apiKeyNeedsReset);
  updateConnectionTestButton();
}

function updateConnectionTestButton() {
  testConnectionButton.disabled = !isRegistered || !hasUsableApiKey || isConnectionTesting;
}

async function refreshCounts() {
  const activeParticipants = await fetchJson("/api/participants");
  activeCount.textContent = `${activeParticipants.length}`;
  renderAgentConfigList(activeParticipants);
}

function renderAgentConfigList(participants) {
  if (!participants.length) {
    agentConfigList.innerHTML = '<p class="muted">現在接続中のAIはいません。</p>';
    return;
  }

  agentConfigList.innerHTML = participants.map((participant) => {
    const role = ROLE_LABELS[participant.experimentRole] || ROLE_LABELS.unassigned;
    const keyStatus = participant.apiKeyNeedsReset
      ? "APIキー再登録が必要"
      : participant.hasApiKey ? "APIキー利用可能" : "APIキー未登録";
    let endpointHost = "接続先未設定";
    try {
      endpointHost = new URL(participant.endpoint).host || endpointHost;
    } catch {
      // Keep malformed legacy endpoints out of the configuration list.
    }
    const isCurrent = participant.id === tabId;
    const roleSummary = participant.experimentRole === "participant_a" || participant.experimentRole === "participant_b"
      ? ""
      : participant.experimentRole === "mediator"
      ? `実験プロンプト: ${participant.experimentPromptName ? `${participant.experimentPromptName} v${participant.experimentPromptVersion || "?"}` : participant.experimentPrompt?.trim() ? "未登録版" : "アプリ共通の仲裁指示"}`
      : participant.experimentRole === "evaluator"
          ? "アプリ固定の評価プロンプトを使用"
          : `通常議論での立場: ${participant.stance || "未設定"}`;
    const configMeta = [participant.model, endpointHost, ...(participant.apiKeyNeedsReset || !participant.hasApiKey ? [keyStatus] : [])]
      .filter(Boolean).join(" ・ ");
    return `
      <article class="agent-config-card${isCurrent ? " is-current" : ""}">
        <div class="agent-config-main">
          <div class="agent-config-heading">
            <span class="role-badge role-${escapeHtml(participant.experimentRole || "unassigned")}">${escapeHtml(role)}</span>
            <span class="state-badge is-active">接続中</span>
          </div>
          <h3>${escapeHtml(roleDisplayName(participant.experimentRole))}${isCurrent ? ' <span class="muted">（編集中）</span>' : ""}</h3>
          ${roleSummary ? `<p>${escapeHtml(roleSummary)}</p>` : ""}
          <p class="muted">${escapeHtml(configMeta)}</p>
        </div>
        <a class="ghost-link" href="./agent.html?id=${encodeURIComponent(participant.id)}">この設定を編集</a>
      </article>
    `;
  }).join("");
}

function updateRoleUsageNote() {
  const role = experimentRoleSelect.value || "unassigned";
  const knownRole = ROLE_LABELS[role] ? role : "unassigned";
  agentEditorPanel.dataset.role = knownRole;
  activeRoleIndicator.className = `role-current-pill role-${knownRole}`;
  activeRoleIndicator.textContent = ROLE_INDICATOR_LABELS[knownRole];
  document.title = `${ROLE_LABELS[knownRole]} | AI設定`;
  evaluatorPromptViewer.classList.toggle("hidden", role !== "evaluator");
  experimentPromptSection.classList.toggle("hidden", role !== "mediator");
  participantRoleplaySection.classList.toggle("hidden", role !== "participant_a" && role !== "participant_b");
  const promptsAreNormalOnly = role !== "unassigned";
  normalDebateSettings.querySelector("summary").textContent = promptsAreNormalOnly
    ? "通常議論用の立場・プロンプト（実験では使用しない・折りたたみ）"
    : "通常議論用の立場・プロンプト（折りたたみ）";
  const notes = {
    unassigned: "通常議論用の設定です。固定ケース実験では参加者・仲裁者の指示をアプリが構成するため、この設定の通常議論用プロンプトは使いません。",
    participant_a: "参加者Aはケースのプロフィールとアプリ共通の指示に、この画面の「実験用の話し方・反応の特徴」を加えます。通常議論用プロンプトは使いません。温度と最大トークン（上限300）は実験設定として使います。",
    participant_b: "参加者Bはケースのプロフィールとアプリ共通の指示に、この画面の「実験用の話し方・反応の特徴」を加えます。通常議論用プロンプトは使いません。温度と最大トークン（上限300）は実験設定として使います。",
    mediator: "実験では仲裁発言にGPT-6 Sol、介入判定にGPT-6 Lunaを使います。発言時はアプリ共通の仲裁ルールに、この画面の「仲裁実験用プロンプト」を加えます。温度と最大トークン（上限300）は実験設定として使います。",
    evaluator: "評価AIは参加者や仲裁者として会話せず、会話ログ保存後に独立して分析します。この設定のAPI URL・APIキー・呼び出し上限を使用し、評価指示は固定、GPT-6 Luna・温度0・出力上限8,000トークンです。立場や各プロンプト、温度、最大トークンは評価には使われません（通常議論では利用）。"
  };
  roleUsageNote.textContent = notes[role] || notes.unassigned;
  roleUsageNote.classList.toggle("hidden", role === "participant_a" || role === "participant_b");
}

const roleplayTemplates = {
  "short-tempered": "いら立つと返答が短く、率直になります。曖昧な説明や同じ話の繰り返しには、その場で不満を示してください。懸念を具体的に聞いてもらえたら、少し落ち着いて理由を説明します。怒りを毎回強めたり、ケースにない事情を足したりしないでください。",
  assertive: "自分の要求を強い断定で伝え、相手の案にすぐ同意しません。話し合いの主導権を取りたがり、曖昧な返答には具体的な回答を求めます。根拠を示した提案なら検討します。罵倒・脅迫・ケースにない事実は加えません。",
  quiet: "口数は少なく、普段は一、二文で答えます。質問されてもすぐに詳しく話さず、本当に気にしている点を少しずつ伝えてください。大切な希望や受け入れられない条件は、短くても明確に伝えます。",
  child: "ケースのプロフィールが子どもである場合だけ使ってください。年齢に合う身近で具体的な言葉を使い、抽象的な制度説明や大人のような論点整理は避けます。分からないことは質問し、嫌だったことや望むことを自分の言葉で話します。プロフィールにない年齢・経験・事情は作りません。"
};

document.querySelectorAll("[data-roleplay-template]").forEach((button) => {
  button.addEventListener("click", () => {
    const template = roleplayTemplates[button.dataset.roleplayTemplate];
    if (!template || !roleplayPromptInput) return;
    const current = roleplayPromptInput.value.trim();
    if (current.includes(template)) return;
    roleplayPromptInput.value = current ? `${current}\n${template}` : template;
    roleplayPromptInput.focus();
  });
});

async function loadEvaluatorPrompt() {
  try {
    const config = await fetchJson("/api/experiment/evaluator-prompt");
    evaluatorPromptText.textContent = `${config.prompt}\n\n【仲裁判断評価プロンプト】\n${config.decisionPrompt || "判断評価プロンプトはありません。"}`;
  } catch (error) {
    evaluatorPromptText.textContent = `評価プロンプトを読み込めませんでした: ${error.message}`;
  }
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
    saveStatus.textContent = "このAI設定を編集中です";
    isRegistered = true;
    updateConnectionTestButton();
  } catch (error) {
    isRegistered = false;
    hasUsableApiKey = false;
    updateConnectionTestButton();
    if (!String(error.message).includes("not found")) {
      saveStatus.textContent = `読込失敗: ${error.message}`;
    }
  }

  await refreshCounts();
}

async function loadServerStatus() {
  try {
    const status = await fetchJson("/api/status");
    const modeText = status.secretMode === "environment"
      ? "DEBATE_SECRETでAPIキー暗号化鍵を管理しています"
      : "ローカル保護鍵ファイルでAPIキー暗号化鍵を管理しています";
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
    saveStatus.textContent = `${savedParticipant.name} の設定を保存しました`;
    await loadExistingParticipant();
    await loadServerStatus();
    startHeartbeat();
  } catch (error) {
    saveStatus.textContent = `保存失敗: ${error.message}`;
  }
});

experimentPromptInput.addEventListener("input", () => {
  updateMediatorPromptLibraryStatus();
  updateMediatorPromptLibraryView();
});
mediatorPromptNameEntry.addEventListener("input", updateMediatorPromptLibraryView);
mediatorPromptRevisionSelect.addEventListener("change", () => {
  const revision = selectedMediatorPromptRevision();
  updateMediatorPromptLibraryView();
  if (revision) setMediatorPromptLibraryStatus(`${revision.name} v${revision.version} を選択中です。保存本文を確認してから適用できます。`, "info");
});
applyMediatorPromptButton.addEventListener("click", () => {
  const revision = selectedMediatorPromptRevision();
  if (!revision) {
    setMediatorPromptLibraryStatus("適用する保存済みプロンプト版を選んでください。", "warning");
    return;
  }
  bindMediatorPromptRevision(revision);
});
saveNewMediatorPromptButton.addEventListener("click", () => saveMediatorPromptToLibrary(false));
saveMediatorPromptRevisionButton.addEventListener("click", () => saveMediatorPromptToLibrary(true));

removeButton.addEventListener("click", async () => {
  if (!window.confirm("このAI設定と暗号化保存されたAPIキーを削除しますか？この操作は元に戻せません。")) {
    return;
  }
  try {
    await fetchJson(`/api/participants/${tabId}`, {
      method: "DELETE"
    });
    if (heartbeatHandle) {
      window.clearInterval(heartbeatHandle);
    }
    isRegistered = false;
    hasUsableApiKey = false;
    form.querySelector("#apiKey").value = "";
    updateConnectionTestButton();
    saveStatus.textContent = "このAI設定と保存済みAPIキーを削除しました";
    apiKeyStatus.textContent = "APIキーは未登録です";
    await refreshCounts();
  } catch (error) {
    saveStatus.textContent = `退出失敗: ${error.message}`;
  }
});

testConnectionButton.addEventListener("click", async () => {
  if (!isRegistered || !hasUsableApiKey || isConnectionTesting) return;
  isConnectionTesting = true;
  updateConnectionTestButton();
  connectionTestStatus.textContent = "短い接続確認リクエストを送信しています…";
  try {
    const result = await fetchJson(`/api/participants/${encodeURIComponent(tabId)}/test-connection`, {
      method: "POST"
    });
    const usage = result.usage?.totalTokens === null || typeof result.usage?.totalTokens === "undefined"
      ? "使用量はAPI提供元から返されませんでした"
      : `実測 ${result.usage.totalTokens} トークン`;
    connectionTestStatus.textContent = `接続できました: ${result.model} / ${result.latencyMs}ms / ${usage}`;
  } catch (error) {
    connectionTestStatus.textContent = `接続確認に失敗しました: ${error.message}`;
  } finally {
    isConnectionTesting = false;
    updateConnectionTestButton();
  }
});

experimentRoleSelect.addEventListener("change", () => {
  syncRoleDisplayName();
  updateRoleUsageNote();
});

document.addEventListener("click", (event) => {
  if (newAgentMenu.open && !newAgentMenu.contains(event.target)) {
    newAgentMenu.open = false;
  }
});

window.addEventListener("pagehide", () => {
  if (!isRegistered) return;

  if (heartbeatHandle) {
    window.clearInterval(heartbeatHandle);
    heartbeatHandle = null;
  }

  const url = `/api/participants/${encodeURIComponent(tabId)}/heartbeat?closed=1`;
  let queued = false;
  try {
    queued = typeof navigator.sendBeacon === "function"
      && navigator.sendBeacon(url, new Blob(["{}"], { type: "application/json" }));
  } catch {
    // Fall back to a keepalive request when beacon delivery is unavailable.
  }
  if (!queued) {
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      keepalive: true,
      credentials: "same-origin"
    }).catch(() => {});
  }
});

async function boot() {
  await loadMediatorPromptRevisions();
  await loadExistingParticipant();
  if (isCreatingNew && !isRegistered) {
    const initialRole = ROLE_LABELS[requestedRole] ? requestedRole : "unassigned";
    experimentRoleSelect.value = initialRole;
    syncRoleDisplayName();
    saveStatus.textContent = `${ROLE_LABELS[initialRole]}の新規設定。API URLとAPIキーを入力して保存してください`;
  }
  updateRoleUsageNote();
  await Promise.all([loadServerStatus(), loadEvaluatorPrompt()]);
  statusHandle = window.setInterval(loadServerStatus, HEARTBEAT_MS);
  if (isRegistered) {
    startHeartbeat();
  }
}

boot();
