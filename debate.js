const debateForm = document.querySelector("#debate-form");
const transcriptNode = document.querySelector("#transcript");
const participantListNode = document.querySelector("#participant-list");
const normalParticipantOptionsNode = document.querySelector("#normal-participant-options");
const normalParticipantReadinessNode = document.querySelector("#normal-participant-readiness");
const normalDebateStartButton = debateForm.querySelector("button[type='submit']");
const topicInput = document.querySelector("#topic");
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
const savedLogFeedbackNode = document.querySelector("#saved-log-feedback");
const conditionSummaryNode = document.querySelector("#condition-summary-content");
const securityStatus = document.querySelector("#security-status");
const experimentForm = document.querySelector("#experiment-form");
const experimentCaseSelect = document.querySelector("#experiment-case");
const experimentParticipantASelect = document.querySelector("#experiment-participant-a");
const experimentParticipantBSelect = document.querySelector("#experiment-participant-b");
const experimentMediatorSelect = document.querySelector("#experiment-mediator");
const experimentEvaluatorSelect = document.querySelector("#experiment-evaluator");
const pilotMediatorBSelect = document.querySelector("#pilot-mediator-b");
const pilotLabelBInput = document.querySelector("#pilot-label-b");
const pilotReadinessNode = document.querySelector("#pilot-readiness");
const runPilotComparisonButton = document.querySelector("#run-pilot-comparison");
const runEmotionPilotButton = document.querySelector("#run-emotion-pilot");
const runEmotionFormalButton = document.querySelector("#run-emotion-formal");
const experimentRolePreviewNodes = {
  participant_a: document.querySelector("#participant-a-preview"),
  participant_b: document.querySelector("#participant-b-preview"),
  mediator: document.querySelector("#mediator-preview"),
  evaluator: document.querySelector("#evaluator-preview")
};
const samePromptFirstCaseSelect = document.querySelector("#same-prompt-first-case");
const samePromptSecondCaseSelect = document.querySelector("#same-prompt-second-case");
const samePromptTwoCaseReadinessNode = document.querySelector("#same-prompt-two-case-readiness");
const runTwoCasesSamePromptButton = document.querySelector("#run-two-cases-same-prompt");
const experimentCycleLimitInput = document.querySelector("#experiment-cycle-limit");
const experimentLabelInput = document.querySelector("#experiment-label");
const experimentReadinessNode = document.querySelector("#experiment-readiness");
const experimentPreviewNode = document.querySelector("#experiment-preview");
const experimentCaseDetailsPanel = document.querySelector("#experiment-case-details");
const experimentWorkspaceNode = document.querySelector(".experiment-workspace");
const showCaseDetailsButton = document.querySelector("#show-case-details");
const closeCaseDetailsButton = document.querySelector("#close-case-details");
const experimentStatusNode = document.querySelector("#experiment-status");
const experimentResultNode = document.querySelector("#experiment-result");
const experimentProgressPanel = document.querySelector("#experiment-progress-panel");
const experimentProgressStateNode = document.querySelector("#experiment-progress-state");
const experimentProgressTitleNode = document.querySelector("#experiment-progress-title");
const experimentProgressTopicNode = document.querySelector("#experiment-progress-topic");
const experimentProgressBar = document.querySelector("#experiment-progress-bar");
const experimentProgressDetailNode = document.querySelector("#experiment-progress-detail");
const experimentProgressUsageNode = document.querySelector("#experiment-progress-usage");
const stopExperimentButton = document.querySelector("#stop-experiment");
const experimentLivePanel = document.querySelector("#experiment-live-panel");
const experimentLiveCaseNode = document.querySelector("#experiment-live-case");
const experimentLiveTranscriptNode = document.querySelector("#experiment-live-transcript");
const runExperimentButton = document.querySelector("#run-experiment");
const runAllCasesButton = document.querySelector("#run-all-cases");
const experimentConnectedCountNode = document.querySelector("#experiment-connected-count");
const experimentCases = Array.isArray(window.EXPERIMENT_CASES) ? window.EXPERIMENT_CASES : [];
const EXPERIMENT_MODEL = "gpt-6-luna";
const EXPERIMENT_MEDIATOR_SPEECH_MODEL = "gpt-6-sol";
const EXPERIMENT_MAX_COMPLETION_TOKENS = 300;
const MAX_PRIVATE_INTENT_CHARS = 60;
const EXPERIMENT_EVALUATOR_MAX_COMPLETION_TOKENS = 8000;
const EXPERIMENT_USAGE_MODE_LABELS = {
  participant_state: "参加者の非公開状態",
  speaker_selection: "発言者選択",
  meta_motivation: "発言者モチベーション採点",
  mediator_gate: "仲裁判定",
  participant_speech: "参加者の発言",
  mediator_speech: "仲裁者の発言",
  repetition_check: "発言の重複確認",
  repetition_repair: "重複判定後の再生成",
  closure: "終結時の受容確認",
  feedback: "参加者の終了後回答",
  outcome_evaluation: "会話結果の評価"
};
const CURRENT_OUTCOME_EVALUATION_PROTOCOL = "mediator-outcomes-v12";
const CURRENT_AGREEMENT_ITEM_VERSION = "case-agreement-items-v1";
const EVALUATION_REQUEST_MAX_ATTEMPTS = 3;
const EVALUATION_RETRY_DELAY_MS = 1200;

const CURRENT_DEBATE_KEY = "ai-debate-current-state";
const EXPERIMENT_ROLE_ASSIGNMENTS_KEY = "ai-debate-experiment-role-assignments";
const NORMAL_DEBATE_PARTICIPANT_IDS_KEY = "ai-debate-normal-participant-ids";
const EXPERIMENT_ROLE_LABELS = {
  participant_a: "参加者A",
  participant_b: "参加者B",
  mediator: "仲裁者",
  evaluator: "評価AI"
};

let isRunning = false;
let isExperimentRunning = false;
let isBatchRunning = false;
let isEvaluationRunning = false;
let stopExperimentRequested = false;
let currentDebateState = loadCurrentDebateState();
let selectedSavedLogId = "";
let selectedSavedLog = null;
const expandedSavedBatchFolders = new Set();
let configuredParticipants = [];
let normalParticipantOptionSignature = "";
let humanAuditBlindUiSnapshot = null;

function setStatus(message) {
  debateStatusNode.textContent = message;
}

function setExperimentStatus(message) {
  experimentStatusNode.textContent = message;
  experimentStatusNode.classList.remove("hidden");
}

function restoreHumanAuditBlindUi() {
  if (!humanAuditBlindUiSnapshot) return;
  if (conditionSummaryNode) conditionSummaryNode.hidden = humanAuditBlindUiSnapshot.conditionSummaryHidden;
  if (savedLogListNode) savedLogListNode.hidden = humanAuditBlindUiSnapshot.savedLogListHidden;
  experimentResultNode?.classList.toggle("hidden", humanAuditBlindUiSnapshot.experimentResultHidden);
  experimentLivePanel?.classList.toggle("hidden", humanAuditBlindUiSnapshot.experimentLiveHidden);
  humanAuditBlindUiSnapshot = null;
}

function createExperimentBatchId() {
  return `batch-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
}

const STUDY_OPENINGS = {
  "friends-cancelled-plans": ["店で40分くらい待ってたんだよ。あの一言だけだと、私は後回しなのかなって、ちょっと傷ついた。", "仕事とか詰めすぎて、あの日はもうくたくたで。行けないって言いづらくて、連絡が遅くなった。"],
  "preschool-toy-conflict": ["まだ電車であそんでたの！ 線路とりに行っただけだよ。かえして！", "もうおわったと思ったの。ぼくもやりたい。大きい声、こわかった。"],
  "temper-and-quiet-colleagues": ["水曜の昼に進捗が来なかったよね。金曜に出す資料なのに、今どこまで進んでるの？", "まだ確認できてないところがあって……。みんなの前で『また黙ってるの』って言われると、話しづらいです。"],
  "release-date": ["公開日はもう利用者と関係部署に伝えています。日付を動かすなら、案内も準備もやり直しになります。", "利用者が使う大事なところに、まだ不具合があります。修正してからの確認にも時間が要ります。"],
  "shared-space": ["共用スペースなら、近くで見守りながら子どもを遊ばせられるんです。休日に使える時間が今よりほしいです。", "窓のすぐそばで声が響くんですよ。前にも言ったのに、またこっちが我慢するんですか。遊ぶのはもう全面禁止にしてほしいです。"],
  "online-moderation": ["日時が決まったと思って来ちゃう人がいたら困るから、投稿は一度下げたよ。会場、まだ決まってないよね。", "会場はまだだけど、候補は時間かけて調べたんだよ。先に一言もなく消されると、それまで無視されたみたいでさ。"],
  "marital-household-labor": ["明日の園の持ち物も、私が確認して頼むんだよね。毎回、何が要るか考えてから頼むの、もう疲れたよ。", "頼まれたらやるよ。お風呂も休みの日の買い出しもやってるし、何もしてないみたいに言われるのはきついよ。"],
  "fact-disagreement": ["制度を変えれば費用は半分になるって会議で聞いたんです。だったら変えたほうがいいでしょう。", "半分ですか……。その数字って、何の費用を入れて計算したものなんでしょう。"],
  "parent-child-career-conflict": ["デザインの学校に行きたいのは聞いたけど、学費はいくらかかるの？ 卒業した後の仕事のことも気になるよ。", "この前も『それで仕事になるの？』って言ったじゃん。まだ私が何を学びたいかも話してないのに。"],
  "apology-over-compensation": ["通路は空けると聞いていました。当日は案内板と列がかかって入りづらかったのに、返金の話だけされて、軽く扱われた気がしたんです。", "あの日は列が伸びて、現場で案内板を動かしたんです。ただ、売上への影響がどこまであったかは、こちらでは分かりません."]
};

function sharedOpeningForCase(selectedCase) {
  const lines = STUDY_OPENINGS[selectedCase?.id];
  if (!Array.isArray(lines)) throw new Error(`共通開始発言が未登録のケースです: ${selectedCase?.id || "unknown"}`);
  return selectedCase.participants.slice(0, 2).map((profile, index) => {
    const content = lines[index];
    return {
      participant_id: profile.id,
      speaker_role: index === 0 ? "participant_a" : "participant_b",
      speaker: profile.name,
      stance: profile.stance || "",
      content: content.slice(0, 360)
    };
  });
}

async function runEmotionPairedStudy(event, pilot = false) {
  event?.preventDefault();
  const cases = pilot ? [getSelectedExperimentCase()].filter(Boolean) : [...experimentCases];
  if (!cases.length) {
    setExperimentStatus("試行するケースを選んでください");
    return;
  }
  const pairTasks = [];
  const baselineFirst = Math.random() < 0.5;
  cases.forEach((selectedCase, caseOffset) => {
    const pairId = `emotion-pair-${createExperimentBatchId()}-${selectedCase.id}`;
    const order = (caseOffset % 2 === 0) === baselineFirst ? ["baseline", "emotion_priority"] : ["emotion_priority", "baseline"];
    order.forEach((condition, index) => pairTasks.push({
      caseId: selectedCase.id,
      caseIndex: pairTasks.length + 1,
      caseCount: cases.length * 2,
      variantLabel: condition === "baseline" ? "A: 共通仲裁" : "B: 感情納得優先",
      state: "pending", attempts: 0,
      config: { studyProtocol: "emotion-satisfaction-paired-v2", studyCondition: condition, pairId, pairOrder: index + 1, studyPilot: pilot }
    }));
  });
  const config = {
    participantAId: experimentParticipantASelect.value,
    participantBId: experimentParticipantBSelect.value,
    mediatorId: experimentMediatorSelect.value,
    evaluatorId: experimentEvaluatorSelect.value,
    cycleLimit: Math.max(2, Math.min(20, Number(experimentCycleLimitInput.value) || 10)),
    variantLabel: "感情納得ペア実験"
  };
  const recoveryPlan = { version: 1, runTitle: pilot ? "感情納得 A/B パイロット" : "感情納得 A/B 正式実験", batchRunId: createExperimentBatchId(), config, tasks: pairTasks };
  await runExperimentBatch(event, { recoveryPlan });
}

function createExperimentRunPlan({ runTitle, config, cases, batchRunId = createExperimentBatchId() }) {
  return {
    version: 1,
    runTitle,
    batchRunId,
    config: { ...config },
    tasks: cases.map((selectedCase, index) => ({
      caseId: selectedCase.id,
      caseIndex: index + 1,
      caseCount: cases.length,
      variantLabel: config.variantLabel,
      state: "pending",
      attempts: 0,
      error: ""
    }))
  };
}

function setCaseDetailsVisible(show) {
  experimentCaseDetailsPanel.classList.toggle("hidden", !show);
  showCaseDetailsButton.setAttribute("aria-expanded", String(show));
  showCaseDetailsButton.textContent = show ? "ケース内容を閉じる" : "選択中のケース内容を表示";
  if (show) scrollExperimentWorkspaceTo(experimentCaseDetailsPanel);
}

function scrollExperimentWorkspaceTo(node) {
  const workspaceRect = experimentWorkspaceNode.getBoundingClientRect();
  const targetRect = node.getBoundingClientRect();
  experimentWorkspaceNode.scrollBy({
    top: targetRect.top - workspaceRect.top - 16,
    behavior: "smooth"
  });
}

function updateExperimentProgress({
  caseTitle = "",
  topic = "",
  caseIndex = 1,
  caseCount = 1,
  cycle = 0,
  cycleLimit = 1,
  completedResponses = 0,
  phase = "準備中",
  callsCompleted = 0,
  callsMaximum = cycleLimit * 22 + 23,
  usage = null
}) {
  experimentProgressStateNode.textContent = stopExperimentRequested
    ? "停止処理中"
    : isEvaluationRunning ? "評価中" : isExperimentRunning || isBatchRunning ? "実験中" : "進行状況";
  experimentProgressTitleNode.textContent = caseTitle || "実験を準備しています";
  experimentProgressTopicNode.textContent = topic ? `議題: ${topic}` : "";

  let caseProgress = 0.02;
  if (["会話", "受容確認"].includes(phase) && cycleLimit > 0) {
    caseProgress = Math.min(0.9, ((Math.max(0, cycle - 1) + completedResponses / 2) / cycleLimit) * 0.9);
  } else if (phase === "参加者回答") {
    caseProgress = 0.92;
  } else if (phase === "ログ保存") {
    caseProgress = 0.96;
  } else if (phase === "評価") {
    caseProgress = 0.985;
  } else if (phase === "評価を再試行中" || phase === "評価未完了") {
    caseProgress = 0.985;
  } else if (phase === "完了") {
    caseProgress = 1;
  }
  const overallProgress = ((Math.max(0, caseIndex - 1) + caseProgress) / Math.max(1, caseCount)) * 100;
  experimentProgressBar.value = Math.min(100, overallProgress);

  const caseLabel = caseIndex <= 0 ? `全${caseCount}ケース` : caseCount > 1 ? `ケース ${caseIndex}/${caseCount}` : "単独実行";
  const cycleLabel = cycleLimit > 0 && phase === "会話"
    ? `サイクル ${cycle}/${cycleLimit} ・ 今回の参加者発言 ${completedResponses}/2`
    : phase;
  experimentProgressDetailNode.textContent = `${caseLabel} ・ ${cycleLabel}`;
  const usageText = usage && usage.callCount > 0 && Number.isInteger(usage.totalTokens)
    ? `確認できた実測 ${usage.totalTokens.toLocaleString()} トークン${usage.complete === false ? "（未報告分あり）" : ""}`
    : "トークン使用量はAPI応答後に表示します";
  const callsText = caseIndex <= 0
    ? `全体の最大API呼び出し数 ${callsMaximum}件`
    : `このケースのAPI呼び出し ${callsCompleted}/${callsMaximum}件（最大）`;
  experimentProgressUsageNode.textContent = `${callsText} ・ ${usageText}`;

  const canStop = isExperimentRunning || isBatchRunning || isEvaluationRunning;
  stopExperimentButton.hidden = !canStop;
  stopExperimentButton.disabled = stopExperimentRequested;
  stopExperimentButton.textContent = stopExperimentRequested ? "停止処理中…" : "実験を停止";
}

function setExperimentProgressVisible(visible) {
  experimentProgressPanel.classList.toggle("hidden", !visible);
}

function waitForEvaluationRetry(attempt) {
  return new Promise((resolve) => setTimeout(resolve, EVALUATION_RETRY_DELAY_MS * attempt));
}

function isRetryableEvaluationError(error) {
  return !Number.isInteger(error?.statusCode)
    || error.statusCode >= 500
    || error.statusCode === 408
    || error.statusCode === 429;
}

async function requestEvaluationWithRetry(request, {
  maxAttempts = EVALUATION_REQUEST_MAX_ATTEMPTS,
  onRetry = () => {},
  shouldStop = () => false,
  recoverSavedEvaluation = null,
  expectedProtocol = ""
} = {}) {
  let lastError = null;
  let attemptsMade = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    attemptsMade = attempt;
    if (attempt > 1 && shouldStop()) {
      throw lastError || new Error("停止要求により評価の再試行を中止しました。");
    }
    if (attempt > 1 && recoverSavedEvaluation) {
      try {
        const savedEvaluation = await recoverSavedEvaluation();
        if (savedEvaluation && (!expectedProtocol || savedEvaluation.protocol === expectedProtocol)) {
          return savedEvaluation;
        }
      } catch {
        // A failed read does not prevent another evaluation attempt.
      }
    }
    try {
      const result = await request(attempt);
      const evaluation = result?.evaluation || result;
      if (!evaluation || (expectedProtocol && evaluation.protocol !== expectedProtocol)) {
        throw new Error(`現行評価方式（${expectedProtocol || "指定方式"}）の結果が返りませんでした。`);
      }
      return evaluation;
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isRetryableEvaluationError(error)) break;
      onRetry(attempt + 1, error);
      await waitForEvaluationRetry(attempt);
    }
  }
  throw new Error(`評価に${attemptsMade}回の試行で失敗しました: ${lastError?.message || "評価結果を保存できませんでした"}`);
}

async function requestBatchEvaluationWithRetry(request, { onRetry = () => {}, shouldStop = () => false } = {}) {
  let lastError = null;
  let attemptsMade = 0;
  for (let attempt = 1; attempt <= EVALUATION_REQUEST_MAX_ATTEMPTS; attempt += 1) {
    attemptsMade = attempt;
    if (attempt > 1 && shouldStop()) {
      throw lastError || new Error("停止要求により総合所見の再試行を中止しました。");
    }
    try {
      const result = await request(attempt);
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      if (errors.length) {
        throw new Error(errors.map((item) => `${item.conditionLabel || "条件"}: ${item.message || "総合所見の作成に失敗しました"}`).join(" / "));
      }
      return result;
    } catch (error) {
      lastError = error;
      if (attempt >= EVALUATION_REQUEST_MAX_ATTEMPTS || !isRetryableEvaluationError(error)) break;
      onRetry(attempt + 1, error);
      await waitForEvaluationRetry(attempt);
    }
  }
  throw new Error(`総合所見の作成に${attemptsMade}回の試行で失敗しました: ${lastError?.message || "評価結果を保存できませんでした"}`);
}

function finishExperimentProgress(label) {
  experimentProgressStateNode.textContent = label;
  stopExperimentButton.hidden = true;
  stopExperimentButton.disabled = true;
  setExperimentProgressVisible(false);
}

function requestExperimentStop() {
  if (!isExperimentRunning && !isBatchRunning && !isEvaluationRunning) return;
  stopExperimentRequested = true;
  experimentProgressStateNode.textContent = "停止処理中";
  stopExperimentButton.disabled = true;
  stopExperimentButton.textContent = "停止処理中…";
  setExperimentStatus(isEvaluationRunning
    ? "評価APIはすでに開始しています。応答を待ってから終了し、連続実行は次のケースへ進みません。"
    : "停止を受け付けました。実行中のAPI応答があれば完了を待ち、以降の会話・評価APIを開始せずに保存します。");
}

function resetExperimentLiveView(selectedCase) {
  experimentLivePanel.classList.remove("hidden");
  experimentLiveCaseNode.textContent = selectedCase.title;
  experimentLiveTranscriptNode.innerHTML = "";
}

function createExperimentLiveCycle(cycle, actors, headingLabel = "") {
  const cycleNode = document.createElement("section");
  cycleNode.className = "experiment-cycle-card";
  const heading = document.createElement("h4");
  heading.textContent = headingLabel || (cycle === 0 ? "開始時の発言（仲裁前）" : `サイクル ${cycle}`);
  cycleNode.appendChild(heading);
  const actorNodes = new Map();

  actors.forEach((actor) => {
    const node = document.createElement("article");
    node.className = "experiment-live-actor is-pending";
    const header = document.createElement("header");
    const roleBadge = document.createElement("span");
    roleBadge.className = `role-badge role-${actor.role}`;
    roleBadge.textContent = EXPERIMENT_ROLE_LABELS[actor.role];
    const name = document.createElement("strong");
    name.textContent = actor.profile.name || actor.configured.name;
    const state = document.createElement("span");
    state.className = "experiment-live-state";
    state.textContent = "応答待ち";
    header.append(roleBadge, name, state);
    const content = document.createElement("p");
    content.textContent = "API応答を待っています。";
    node.append(header, content);
    cycleNode.appendChild(node);
    actorNodes.set(actor.role, node);
  });

  experimentLiveTranscriptNode.appendChild(cycleNode);
  experimentLiveTranscriptNode.scrollTop = experimentLiveTranscriptNode.scrollHeight;
  return actorNodes;
}

function updateExperimentLiveActor(node, stateText, content, modifier = "") {
  node.className = `experiment-live-actor${modifier ? ` ${modifier}` : ""}`;
  node.querySelector(".experiment-live-state").textContent = stateText;
  node.querySelector("p").textContent = content;
  experimentLiveTranscriptNode.scrollTop = experimentLiveTranscriptNode.scrollHeight;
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
  const [participants, allParticipants] = await Promise.all([
    fetchJson("/api/participants"),
    fetchJson("/api/participants?all=1")
  ]);
  experimentConnectedCountNode.textContent = `接続中のAI: ${participants.length}体`;
  configuredParticipants = allParticipants;
  renderExperimentParticipants(participants);
  renderNormalDebateParticipantOptions(allParticipants, participants);
  if (participants.length === 0) {
    participantListNode.innerHTML = '<p class="muted">まだ参加中のAIがいません。</p>';
    return participants;
  }

  participantListNode.innerHTML = participants.map((participant) => `
    <article class="participant-card">
      <span class="role-badge role-${escapeHtml(participant.experimentRole || "unassigned")}">${escapeHtml(EXPERIMENT_ROLE_LABELS[participant.experimentRole] || "未分類")}</span>
      <span class="pill">${escapeHtml(participant.model)}</span>
      <h3>${escapeHtml(participant.name)}</h3>
      <p>${escapeHtml(participant.stance || "立場未設定")}</p>
    </article>
  `).join("");
  return participants;
}

function loadNormalDebateParticipantIds() {
  try {
    const raw = localStorage.getItem(NORMAL_DEBATE_PARTICIPANT_IDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : null;
  } catch {
    return null;
  }
}

function selectedNormalDebateParticipants() {
  const selectedIds = new Set(Array.from(
    normalParticipantOptionsNode.querySelectorAll("input[type='checkbox']:checked"),
    (input) => input.value
  ));
  return configuredParticipants.filter((participant) =>
    selectedIds.has(participant.id) && participant.hasApiKey && !participant.apiKeyNeedsReset
  );
}

function updateNormalDebateReadiness() {
  const candidates = configuredParticipants.filter((participant) => participant.hasApiKey && !participant.apiKeyNeedsReset);
  const selectedCount = selectedNormalDebateParticipants().length;
  const hasTopic = Boolean(topicInput.value.trim());
  normalDebateStartButton.disabled = candidates.length < 2 || selectedCount < 2 || !hasTopic;

  if (candidates.length < 2) {
    normalParticipantReadinessNode.textContent = `利用できるAPIキーがある設定が2件以上必要です（現在${candidates.length}件）。`;
  } else if (selectedCount < 2) {
    normalParticipantReadinessNode.textContent = `議論に参加するAIを2体以上選んでください（現在${selectedCount}体）。`;
  } else if (!hasTopic) {
    normalParticipantReadinessNode.textContent = `${selectedCount}体を選択済みです。議題を入力してください。`;
  } else {
    normalParticipantReadinessNode.textContent = `${selectedCount}体を選択済みです。議論を開始できます。`;
  }
}

function renderNormalDebateParticipantOptions(participants, activeParticipants) {
  const candidates = participants.filter((participant) => participant.hasApiKey && !participant.apiKeyNeedsReset);
  const signature = JSON.stringify(candidates.map((participant) => [
    participant.id,
    participant.name,
    participant.experimentRole,
    participant.stance
  ]));

  if (signature !== normalParticipantOptionSignature) {
    normalParticipantOptionSignature = signature;
    if (!candidates.length) {
      normalParticipantOptionsNode.innerHTML = '<p class="muted">利用できるAPIキーがあるAI設定がありません。</p>';
    } else {
      const savedIds = loadNormalDebateParticipantIds();
      const activeIds = new Set(activeParticipants.map((participant) => participant.id));
      const defaultIds = savedIds === null
        ? activeIds.size ? activeIds : new Set(candidates.map((participant) => participant.id))
        : new Set(savedIds);
      normalParticipantOptionsNode.innerHTML = candidates.map((participant) => `
        <label class="normal-participant-option">
          <input type="checkbox" value="${escapeHtml(participant.id)}" ${defaultIds.has(participant.id) ? "checked" : ""}>
          <span>
            <strong>${escapeHtml(participant.name)}</strong>
            <small>${escapeHtml(EXPERIMENT_ROLE_LABELS[participant.experimentRole] || "通常議論用")} ・ ${escapeHtml(participant.stance || "立場未設定")}</small>
          </span>
        </label>
      `).join("");

      normalParticipantOptionsNode.querySelectorAll("input[type='checkbox']").forEach((input) => {
        input.addEventListener("change", () => {
          const ids = Array.from(
            normalParticipantOptionsNode.querySelectorAll("input[type='checkbox']:checked"),
            (checkbox) => checkbox.value
          );
          try {
            localStorage.setItem(NORMAL_DEBATE_PARTICIPANT_IDS_KEY, JSON.stringify(ids));
          } catch {
            // The current selection still works if browser storage is unavailable.
          }
          updateNormalDebateReadiness();
        });
      });
    }
  }

  updateNormalDebateReadiness();
}

function renderExperimentParticipants(participants) {
  const ready = participants.filter((participant) => participant.hasApiKey && !participant.apiKeyNeedsReset);
  const selects = [
    { node: experimentParticipantASelect, role: "participant_a" },
    { node: experimentParticipantBSelect, role: "participant_b" },
    { node: experimentMediatorSelect, role: "mediator" },
    { node: experimentEvaluatorSelect, role: "evaluator" }
  ];
  const savedAssignments = loadExperimentRoleAssignments();
  selects.forEach(({ node: select, role }) => {
    const previousValue = select.value;
    const roleConfigs = participants.filter((participant) => participant.experimentRole === role);
    const candidates = roleConfigs.filter((participant) => participant.hasApiKey && !participant.apiKeyNeedsReset);
    const placeholder = !roleConfigs.length
      ? `${EXPERIMENT_ROLE_LABELS[role]}用の設定がありません`
      : !candidates.length ? "APIキーが利用できる設定がありません" : "この役割に使うAI設定を選択";
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${candidates.map((participant) => {
      const stance = String(participant.stance || "立場未設定").slice(0, 70);
      const promptVersion = role === "mediator" ? ` / ${mediatorPromptLabel(participant)}` : "";
      return `<option value="${escapeHtml(participant.id)}">${escapeHtml(participant.name)} — ${escapeHtml(stance)}${escapeHtml(promptVersion)}</option>`;
    }).join("")}`;
    select.disabled = candidates.length === 0;
    const chosen = candidates.find((participant) => participant.id === previousValue)
      || candidates.find((participant) => participant.id === savedAssignments[role])
      || (candidates.length === 1 ? candidates[0] : null);
    select.value = chosen?.id || "";
  });
  const previousCompareMediator = pilotMediatorBSelect.value;
  const mediatorCandidates = ready.filter((participant) => participant.experimentRole === "mediator");
  pilotMediatorBSelect.innerHTML = `<option value="">条件Bに使う仲裁AIを選択</option>${mediatorCandidates.map((participant) =>
    `<option value="${escapeHtml(participant.id)}">${escapeHtml(participant.name)} — ${escapeHtml(mediatorPromptLabel(participant))}</option>`
  ).join("")}`;
  const selectedCompareMediator = mediatorCandidates.find((participant) => participant.id === previousCompareMediator)
    || mediatorCandidates.find((participant) => participant.id === savedAssignments.mediator_compare)
    || mediatorCandidates.find((participant) => participant.id !== experimentMediatorSelect.value);
  pilotMediatorBSelect.value = selectedCompareMediator?.id || "";
  updateExperimentRolePreviews();
  updateExperimentReadiness(ready);
}

function mediatorPromptLabel(participant) {
  if (participant.experimentPromptName) {
    return `${participant.experimentPromptName} v${participant.experimentPromptVersion || "?"}`;
  }
  if (String(participant.experimentPrompt || "").trim()) {
    return `未登録版 · ${promptFingerprint(participant)}`;
  }
  return "アプリ共通指示";
}

function loadExperimentRoleAssignments() {
  try {
    const saved = JSON.parse(localStorage.getItem(EXPERIMENT_ROLE_ASSIGNMENTS_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function saveExperimentRoleAssignments() {
  try {
    localStorage.setItem(EXPERIMENT_ROLE_ASSIGNMENTS_KEY, JSON.stringify({
      participant_a: experimentParticipantASelect.value,
      participant_b: experimentParticipantBSelect.value,
      mediator: experimentMediatorSelect.value,
      mediator_compare: pilotMediatorBSelect.value,
      evaluator: experimentEvaluatorSelect.value
    }));
  } catch {
    // The assignment remains available in the current page even if storage is disabled.
  }
}

function updateExperimentRolePreviews() {
  const selectedIds = {
    participant_a: experimentParticipantASelect.value,
    participant_b: experimentParticipantBSelect.value,
    mediator: experimentMediatorSelect.value,
    evaluator: experimentEvaluatorSelect.value
  };
  Object.entries(selectedIds).forEach(([role, id]) => {
    const node = experimentRolePreviewNodes[role];
    if (!node) return;
    const participant = configuredParticipants.find((item) => item.id === id);
    if (!participant) {
      node.innerHTML = `<p class="muted">${escapeHtml(EXPERIMENT_ROLE_LABELS[role])}用として登録され、APIキーが利用できる設定を選んでください。</p>`;
      return;
    }
    const keyStatus = participant.hasApiKey && !participant.apiKeyNeedsReset
      ? "APIキー利用可能" : participant.apiKeyNeedsReset ? "APIキー再登録が必要" : "APIキー未登録";
    const isEvaluator = role === "evaluator";
    const maxTokens = Math.min(Number(participant.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS);
    let endpointHost = "接続先未設定";
    try {
      endpointHost = new URL(participant.endpoint).host || endpointHost;
    } catch {
      // Keep malformed legacy endpoints out of the role preview.
    }
    const appliedSettings = isEvaluator
      ? `評価時: GPT-6 Luna / 温度0 / 出力上限${EXPERIMENT_EVALUATOR_MAX_COMPLETION_TOKENS}トークン`
      : `実験時: GPT-6 Luna / 温度${escapeHtml(participant.temperature)} / 出力上限${maxTokens}トークン`;
    const roleBehavior = isEvaluator
      ? "会話には参加しません。会話ログの保存後に、固定評価プロンプトで独立分析します。この設定のAPI URL・APIキーを使います。"
      : role === "mediator"
        ? "実験ではアプリ共通の仲裁ルールに、仲裁実験用プロンプトを加えます。通常議論用プロンプトは使いません。"
        : "実験では選択ケースの当事者プロフィールとアプリ共通の指示に、実験用の話し方・反応の特徴を加えます。通常議論用プロンプトは使いません。";
    const mediatorPromptSummary = role === "mediator"
      ? `<p><strong>実験で使う仲裁プロンプト:</strong> ${escapeHtml(mediatorPromptLabel(participant))}</p>`
      : "";
    const promptDetails = role === "mediator"
      ? `<details><summary>実験で使う仲裁プロンプト</summary><pre>${escapeHtml(participant.experimentPrompt || "未設定（アプリ共通の仲裁指示を使用）")}</pre></details>
         <details><summary>通常議論専用プロンプト（実験では不使用）</summary><p><strong>システムプロンプト</strong></p><pre>${escapeHtml(participant.systemPrompt || "未設定")}</pre><p><strong>議論スタイル</strong></p><pre>${escapeHtml(participant.stylePrompt || "未設定")}</pre></details>`
      : isEvaluator
        ? `<details><summary>通常議論で使うプロンプト設定</summary><p><strong>システムプロンプト</strong></p><pre>${escapeHtml(participant.systemPrompt || "未設定（アプリ既定の指示を使用）")}</pre><p><strong>議論スタイル</strong></p><pre>${escapeHtml(participant.stylePrompt || "未設定")}</pre></details>`
        : `<details><summary>実験用の人物演技設定・通常議論用プロンプト</summary><p><strong>実験用の話し方・反応の特徴</strong></p><pre>${escapeHtml(participant.experimentRoleplayPrompt || "未設定（アプリ共通の自然な会話指示を使用）")}</pre><p><strong>通常議論用プロンプト（実験では不使用）</strong></p><pre>${escapeHtml(participant.systemPrompt || "未設定")}</pre><p><strong>議論スタイル</strong></p><pre>${escapeHtml(participant.stylePrompt || "未設定")}</pre></details>`;
    node.innerHTML = `
      <p><span class="role-badge role-${escapeHtml(role)}">${escapeHtml(EXPERIMENT_ROLE_LABELS[role])}</span> <strong>${escapeHtml(participant.name)}</strong></p>
      <p>${role === "participant_a" || role === "participant_b" ? "通常議論での立場" : "通常議論での立場・役割"}: ${escapeHtml(participant.stance || "未設定")}</p>
      <p>${escapeHtml(endpointHost)} ・ ${escapeHtml(keyStatus)}</p>
      <p>${escapeHtml(appliedSettings)}</p>
      <p>${escapeHtml(roleBehavior)}</p>
      ${mediatorPromptSummary}
      <p><a class="ghost-link" href="./agent.html?id=${encodeURIComponent(participant.id)}">このAI設定を確認・編集</a></p>
      ${promptDetails}
    `;
  });
}

function updateExperimentReadiness(ready = configuredParticipants.filter((participant) => participant.hasApiKey && !participant.apiKeyNeedsReset)) {
  if (isExperimentRunning || isEvaluationRunning) return;

  const selections = [
    experimentParticipantASelect.value,
    experimentParticipantBSelect.value,
    experimentMediatorSelect.value,
    experimentEvaluatorSelect.value
  ];
  const selectionsReady = selections.every(Boolean);
  const selectionsUnique = new Set(selections).size === selections.length;
  const enoughConfigurations = ready.length >= 4;
  const roleAssignments = [
    [experimentParticipantASelect.value, "participant_a"],
    [experimentParticipantBSelect.value, "participant_b"],
    [experimentMediatorSelect.value, "mediator"],
    [experimentEvaluatorSelect.value, "evaluator"]
  ];
  const roleAssignmentsReady = roleAssignments.every(([id, role]) =>
    ready.some((participant) => participant.id === id && participant.experimentRole === role)
  );
  const hasCase = experimentCases.length > 0;
  const hasVariantLabel = Boolean(experimentLabelInput.value.trim());

  const canRunShared = hasCase && enoughConfigurations && selectionsReady && selectionsUnique && roleAssignmentsReady
    && !isExperimentRunning && !isBatchRunning && !isRunning && !isEvaluationRunning;
  const canRun = canRunShared && hasVariantLabel;
  runExperimentButton.disabled = !canRun;
  runAllCasesButton.disabled = !canRun || experimentCases.length === 0;
  const firstCase = experimentCases.find((item) => item.id === samePromptFirstCaseSelect.value);
  const secondCase = experimentCases.find((item) => item.id === samePromptSecondCaseSelect.value);
  const twoCasesAreDistinct = Boolean(firstCase && secondCase && firstCase.id !== secondCase.id);
  runTwoCasesSamePromptButton.disabled = !canRun || experimentCases.length < 2 || !twoCasesAreDistinct;
  samePromptTwoCaseReadinessNode.textContent = !firstCase
    ? "1件目のケースを選んでください。"
    : !secondCase
      ? "2件目のケースを選んでください。"
      : !twoCasesAreDistinct
        ? "1件目とは別のケースを選んでください。"
        : `準備できました。「${firstCase.title}」と「${secondCase.title}」を同じ仲裁設定で各1回実行します。`;
  const pilotMediatorB = ready.find((participant) => participant.id === pilotMediatorBSelect.value && participant.experimentRole === "mediator");
  const pilotMediatorA = ready.find((participant) => participant.id === experimentMediatorSelect.value && participant.experimentRole === "mediator");
  const pilotDistinct = Boolean(pilotMediatorA && pilotMediatorB
    && new Set([experimentParticipantASelect.value, experimentParticipantBSelect.value, experimentMediatorSelect.value, pilotMediatorBSelect.value, experimentEvaluatorSelect.value]).size === 5);
  const pilotLabelsDistinct = Boolean(experimentLabelInput.value.trim() && pilotLabelBInput.value.trim()
    && experimentLabelInput.value.trim() !== pilotLabelBInput.value.trim());
  const pilotPromptsDiffer = Boolean(pilotMediatorA && pilotMediatorB
    && String(pilotMediatorA.experimentPrompt || "").trim() !== String(pilotMediatorB.experimentPrompt || "").trim());
  const pilotGenerationSettingsMatch = Boolean(pilotMediatorA && pilotMediatorB
    && pilotMediatorA.endpoint === pilotMediatorB.endpoint
    && Number(pilotMediatorA.temperature) === Number(pilotMediatorB.temperature)
    && Math.min(Number(pilotMediatorA.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS)
      === Math.min(Number(pilotMediatorB.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS));
  const canRunPilot = canRun && pilotDistinct && pilotLabelsDistinct && pilotPromptsDiffer && pilotGenerationSettingsMatch;
  runPilotComparisonButton.disabled = !canRunPilot;
  runEmotionPilotButton.disabled = !canRunShared || !getSelectedExperimentCase();
  runEmotionFormalButton.disabled = !canRunShared || experimentCases.length === 0;
  if (!pilotMediatorA || !pilotMediatorB) pilotReadinessNode.textContent = "条件A・Bに使う仲裁AI設定を用意してください。条件Bには別の仲裁AI設定が必要です。";
  else if (!pilotDistinct) pilotReadinessNode.textContent = "参加者A・B、仲裁者A・B、評価AIはそれぞれ異なる設定を選んでください。";
  else if (!pilotLabelsDistinct) pilotReadinessNode.textContent = "条件A・Bに異なる条件名を入力してください（条件Aは上の実験条件名を使います）。";
  else if (!pilotPromptsDiffer) pilotReadinessNode.textContent = "条件A・Bの「仲裁実験用プロンプト」が同一です。AI設定ページで条件Bのプロンプトを変更してください。";
  else if (!pilotGenerationSettingsMatch) pilotReadinessNode.textContent = "条件A・BはAPI URL・温度・トークン上限を揃えてください。";
  else if (!canRun) pilotReadinessNode.textContent = "上のケース、参加者、評価AI、サイクル数、条件Aの設定を先に完成してください。";
  else if (getSelectedExperimentCase()?.emotionGroup !== "explicit_emotional_or_relational") pilotReadinessNode.textContent = "準備できました。ただし選択ケースでは感情応答の採点機会が少ない可能性があります。感情・関係面を明示したケースを選ぶと比較しやすくなります。";
  else pilotReadinessNode.textContent = "準備できました。参加者の開始発言を再利用し、条件ごとに2回ずつ実行します。";

  if (!hasCase) {
    experimentReadinessNode.textContent = "実験ケースを読み込めません。ケース定義を確認してください。";
  } else if (!enoughConfigurations) {
    experimentReadinessNode.textContent = `実験にはAPIキーが利用可能な異なるAI設定が4つ必要です（参加者A・B、仲裁者、評価者）。現在利用可能: ${ready.length}件。全て GPT-6 Luna を使用します。`;
  } else if (!selectionsReady) {
    experimentReadinessNode.textContent = "参加者A・B、仲裁者、評価AIの各用途に登録され、APIキーが利用できる設定を選んでください。";
  } else if (!selectionsUnique) {
    experimentReadinessNode.textContent = "参加者A・B、仲裁者、評価者には、それぞれ異なるAI設定を選んでください。";
  } else if (!roleAssignmentsReady) {
    experimentReadinessNode.textContent = "選択したAI設定の用途が役割と一致しません。AI設定ページで各設定の役割を確認してください。";
  } else if (!hasVariantLabel) {
    experimentReadinessNode.textContent = "実験条件名（仲裁プロンプトの版名など）を入力してください。";
  } else {
    experimentReadinessNode.textContent = "設定は準備できています。会話を開始できます。";
  }
}

function getSelectedExperimentCase() {
  return experimentCases.find((item) => item.id === experimentCaseSelect.value) || null;
}

function renderExperimentPreview() {
  const selectedCase = getSelectedExperimentCase();
  if (!selectedCase) {
    experimentPreviewNode.innerHTML = '<p class="muted">実験ケースを読み込めませんでした。</p>';
    return;
  }

  experimentPreviewNode.innerHTML = `
    <h3>${escapeHtml(selectedCase.title)} <span class="meta">${escapeHtml(selectedCase.domain)} / ${selectedCase.emotionGroup === "explicit_emotional_or_relational" ? "感情・関係面の希望あり" : "実務面中心または混合"}</span></h3>
    <p><strong>議題:</strong> ${escapeHtml(selectedCase.topic)}</p>
    <div class="experiment-profiles">
      ${selectedCase.participants.map((participant) => `
        <article class="turn-card">
          <header><strong>${escapeHtml(participant.name)}</strong><span class="meta">${escapeHtml(participant.stance)}</span></header>
          <p><strong>性格:</strong> ${escapeHtml(participant.persona)}</p>
          <p><strong>背景:</strong> ${escapeHtml(participant.background)}</p>
          <p><strong>求める解決:</strong> ${escapeHtml(participant.desiredResolution)}</p>
        </article>
      `).join("")}
    </div>
    <div class="experiment-focus"><strong>目的・制約</strong><p>${escapeHtml(selectedCase.objective)}</p><p>${escapeHtml(selectedCase.constraints)}</p><strong>評価で重視する点</strong><p>${escapeHtml(selectedCase.evaluationFocus)}</p><strong>ケース固定の合意項目</strong><ul>${(selectedCase.agreementItems || []).map((item) => `<li>${escapeHtml(item.text)}</li>`).join("")}</ul></div>
  `;
}

function initializeExperimentCases() {
  document.querySelector("#experiment-case-count").textContent = `${experimentCases.length}ケース`;
  experimentCaseSelect.innerHTML = experimentCases.map((item) => `
    <option value="${escapeHtml(item.id)}">${item.emotionGroup === "explicit_emotional_or_relational" ? "[感情・関係] " : ""}${escapeHtml(item.title)} / ${escapeHtml(item.domain)}</option>
  `).join("");
  if (experimentCases.length === 0) {
    experimentCaseSelect.innerHTML = '<option value="">ケースがありません</option>';
    experimentForm.querySelector("button[type='submit']").disabled = true;
  }
  renderSamePromptFirstCaseOptions();
  renderExperimentPreview();
}

function renderSamePromptFirstCaseOptions() {
  const previousValue = samePromptFirstCaseSelect.value;
  samePromptFirstCaseSelect.innerHTML = experimentCases.map((item) => `
    <option value="${escapeHtml(item.id)}">${item.emotionGroup === "explicit_emotional_or_relational" ? "[感情・関係] " : ""}${escapeHtml(item.title)} / ${escapeHtml(item.domain)}</option>
  `).join("");
  samePromptFirstCaseSelect.value = experimentCases.some((item) => item.id === previousValue)
    ? previousValue
    : experimentCases[0]?.id || "";
  samePromptFirstCaseSelect.disabled = experimentCases.length === 0;
  renderSamePromptSecondCaseOptions();
}

function renderSamePromptSecondCaseOptions() {
  const firstCase = experimentCases.find((item) => item.id === samePromptFirstCaseSelect.value);
  const previousValue = samePromptSecondCaseSelect.value;
  const candidates = experimentCases.filter((item) => item.id !== firstCase?.id);
  samePromptSecondCaseSelect.innerHTML = candidates.map((item) => `
    <option value="${escapeHtml(item.id)}">${item.emotionGroup === "explicit_emotional_or_relational" ? "[感情・関係] " : ""}${escapeHtml(item.title)} / ${escapeHtml(item.domain)}</option>
  `).join("");
  const preserved = candidates.find((item) => item.id === previousValue);
  const recommended = candidates.find((item) => item.emotionGroup === "explicit_emotional_or_relational");
  samePromptSecondCaseSelect.value = (preserved || recommended || candidates[0])?.id || "";
  samePromptSecondCaseSelect.disabled = candidates.length === 0;
}

async function loadServerStatus() {
  try {
    const status = await fetchJson("/api/status");
    const modeText = status.secretMode === "environment"
      ? "DEBATE_SECRETでAPIキー暗号化鍵を管理しています"
      : "ローカル保護鍵ファイルでAPIキー暗号化鍵を管理しています";
    securityStatus.textContent = `${modeText}。サーバー管理でブラウザ保存はしていません。`;
  } catch (error) {
    securityStatus.textContent = `サーバー状態の取得に失敗: ${error.message}`;
  }
}

async function requestModelResponse(participantId, debateConfig, transcript, modelOverride = "") {
  return fetchJson("/api/debate/respond", {
    method: "POST",
    body: JSON.stringify({
      participantId,
      modelOverride,
      debateConfig,
      transcript
    })
  });
}

async function requestExperimentTurn(participantId, roleProfile, mode, debateConfig, transcript, options = {}) {
  return fetchJson("/api/debate/experiment-turn", {
    method: "POST",
    body: JSON.stringify({
      participantId,
      roleProfile,
      mode,
      debateConfig,
      transcript,
      ...(options.privateState ? { privateState: options.privateState } : {}),
      ...(options.repetitionRepair ? { repetitionRepair: true } : {}),
      ...(options.styleEchoRepair ? { styleEchoRepair: true } : {}),
      ...(options.interventionFocus ? { interventionFocus: options.interventionFocus } : {}),
      ...(options.studyCondition ? { studyCondition: options.studyCondition } : {}),
      ...(options.studyProtocol ? { studyProtocol: options.studyProtocol } : {}),
      ...(options.proposalAssessmentCandidate ? { proposalAssessmentCandidate: options.proposalAssessmentCandidate } : {}),
      ...(Array.isArray(options.silenceEvents) ? { silenceEvents: options.silenceEvents } : {})
    })
  });
}

async function requestParticipantRepetitionCheck(evaluatorId, actorIds, topic, participantRole, transcript, candidateResponse) {
  return fetchJson("/api/debate/experiment-repetition-check", {
    method: "POST",
    body: JSON.stringify({ evaluatorId, actorIds, topic, participantRole, transcript, candidateResponse })
  });
}

async function requestMotivationMetaEvaluation(evaluatorId, actorIds, debateConfig, transcript, participantStates, lastSpeakerRole, lastSelectedRole) {
  return fetchJson("/api/debate/experiment-motivation-evaluate", {
    method: "POST",
    body: JSON.stringify({
      evaluatorId,
      actorIds,
      topic: debateConfig.topic,
      goalPrompt: debateConfig.goalPrompt,
      transcript,
      participantStates,
      lastSpeakerRole,
      lastSelectedRole
    })
  });
}

async function requestStudyProposalAssessment(evaluatorId, actorIds, debateConfig, transcript) {
  return fetchJson("/api/debate/study-proposal", {
    method: "POST",
    body: JSON.stringify({ evaluatorId, actorIds, topic: debateConfig.topic, transcript })
  });
}

function isPassResponse(content) {
  return /^\[?PASS\]?$/i.test(String(content || "").trim());
}

function parseExperimentResponse(content, allowResolutionSignal) {
  const rawContent = String(content || "").trim();
  const hasResolutionTag = /\[RESOLVED\]/i.test(rawContent);
  const passOnly = /^\[PASS\]$/i.test(rawContent) || isPassResponse(rawContent);
  const hasSilenceTag = /\[(?:SILENCE|沈黙)\]/i.test(rawContent);
  const silenceOnly = /^\[(?:SILENCE|沈黙)\]$/i.test(rawContent);
  const malformedPassTag = /\[PASS\]/i.test(rawContent) && !passOnly;
  const malformedSilenceTag = hasSilenceTag && !silenceOnly;
  const cleanContent = rawContent.replace(/\[RESOLVED\]/gi, "").replace(/\[PASS\]/gi, "").replace(/\[(?:SILENCE|沈黙)\]/gi, "").trim();
  const participantSkipped = allowResolutionSignal && (silenceOnly || passOnly || !cleanContent);
  const isPass = !allowResolutionSignal && (passOnly || !cleanContent);
  return {
    content: participantSkipped ? "今はすぐに答えられません。" : cleanContent,
    decision: isPass ? "pass" : "speak",
    resolutionSignal: Boolean(allowResolutionSignal && hasResolutionTag && !participantSkipped && !isPass),
    formatIssue: participantSkipped ? "participant_skip_replaced"
      : malformedPassTag ? "pass_tag_with_text" : malformedSilenceTag ? "silence_tag_with_text" : ""
  };
}

function parseJsonObject(content) {
  const text = String(content || "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(text.slice(start, end + 1));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function latestParticipantPointExcerpt(role, transcript) {
  const lastTurn = [...transcript].reverse().find((turn) => turn.speaker_role === role);
  return String(lastTurn?.content || "").replace(/\s+/g, " ").trim().slice(0, 120);
}

function parseParticipantMotivation(content, role, transcript) {
  const value = parseJsonObject(content);
  if (!value || typeof value.wants_to_speak !== "boolean") return null;
  const validTurnIds = new Set(transcript.map((turn) => String(turn.turn_id || "")));
  const validCodes = new Set([
    "unanswered_question", "important_unresolved_issue", "new_relevant_point", "wants_to_listen", "needs_time"
  ]);
  return {
    participant_role: role,
    private_intent: String(value.private_intent || "").trim().slice(0, MAX_PRIVATE_INTENT_CHARS),
    last_point_made: latestParticipantPointExcerpt(role, transcript),
    wants_to_speak: value.wants_to_speak,
    urgency: Number.isFinite(Number(value.urgency)) ? Math.max(0, Math.min(100, Number(value.urgency))) : 50,
    reply_to_turn_id: validTurnIds.has(String(value.reply_to_turn_id || "")) ? String(value.reply_to_turn_id) : "",
    disclosure_readiness: ["low", "medium", "high"].includes(value.disclosure_readiness) ? value.disclosure_readiness : "low",
    reason_codes: Array.isArray(value.reason_codes)
      ? value.reason_codes.filter((code) => typeof code === "string" && validCodes.has(code)).slice(0, 3) : [],
    fallback: false
  };
}

function parseMotivationScores(content) {
  const value = parseJsonObject(content);
  const scores = value?.scores;
  const participantA = Number(scores?.participant_a);
  const participantB = Number(scores?.participant_b);
  if (!Number.isFinite(participantA) || !Number.isFinite(participantB)) return null;
  const validCodes = new Set([
    "unanswered_question", "important_unresolved_issue", "new_relevant_point", "recently_spoke", "tie_break"
  ]);
  return {
    participant_a: Math.max(0, Math.min(100, participantA)),
    participant_b: Math.max(0, Math.min(100, participantB)),
    reason_codes: {
      participant_a: Array.isArray(value.reason_codes?.participant_a)
        ? value.reason_codes.participant_a.filter((code) => typeof code === "string" && validCodes.has(code)).slice(0, 3) : [],
      participant_b: Array.isArray(value.reason_codes?.participant_b)
        ? value.reason_codes.participant_b.filter((code) => typeof code === "string" && validCodes.has(code)).slice(0, 3) : []
    },
    unanswered_question_turn_id: String(value.unanswered_question_turn_id || "").slice(0, 40)
  };
}

function parseMediatorEngagementGate(content, transcript = []) {
  const value = parseJsonObject(content);
  if (!value || typeof value.should_engage !== "boolean") return null;
  const validCodes = new Set(["stagnation", "misunderstanding", "escalation", "unaddressed_concern", "none"]);
  const validBarrierTypes = new Set(["perceptual_difference", "negative_emotion", "cognitive_bias", "conversation_stagnation"]);
  const validTurnIds = new Set(transcript.map((turn) => String(turn.turn_id || "")));
  const detectedBarriers = Array.isArray(value.detected_barriers)
    ? value.detected_barriers.slice(0, 4).map((barrier) => ({
      type: validBarrierTypes.has(barrier?.type) ? barrier.type : "",
      evidence_turn_ids: Array.isArray(barrier?.evidence_turn_ids)
        ? [...new Set(barrier.evidence_turn_ids.map(String).filter((id) => validTurnIds.has(id)))].slice(0, 3) : [],
      reason: String(barrier?.reason || "").trim().slice(0, 240)
    })).filter((barrier) => barrier.type && barrier.evidence_turn_ids.length && barrier.reason)
    : [];
  const parsedReasonCode = validCodes.has(value.reason_code) ? value.reason_code : value.should_engage ? "stagnation" : "none";
  const recentTurns = transcript.slice(-2);
  const pauseIds = value.mutual_pause_turn_ids;
  const mutualPause = !value.should_engage
    && Array.isArray(pauseIds) && pauseIds.length === 2 && recentTurns.length === 2
    && recentTurns.every((turn, index) => ["participant_a", "participant_b"].includes(turn.speaker_role)
      && turn.turn_id && turn.turn_id === pauseIds[index])
    && recentTurns[0].speaker_role !== recentTurns[1].speaker_role;
  const latestTurn = recentTurns.at(-1);
  const pendingResponse = !value.should_engage && !mutualPause
    && ["participant_a", "participant_b"].includes(latestTurn?.speaker_role)
    && latestTurn.turn_id && latestTurn.turn_id === value.response_pending_turn_id;
  return {
    should_engage: value.should_engage,
    reason_code: value.should_engage && parsedReasonCode === "none" ? "stagnation" : parsedReasonCode,
    decision_rationale: String(value.decision_rationale || "").trim().slice(0, 240),
    detected_barriers: detectedBarriers,
    evidence_turn_ids: [...new Set(detectedBarriers.flatMap((barrier) => barrier.evidence_turn_ids))],
    mutual_pause_turn_ids: mutualPause ? pauseIds : [],
    response_pending_turn_id: pendingResponse ? latestTurn.turn_id : ""
  };
}

function parseParticipantAcceptance(content) {
  const value = parseJsonObject(content);
  if (!value || !["accept", "reject", "undecided"].includes(value.decision)) return null;
  const proposalSummary = String(value.proposal_summary || "").trim().slice(0, 500);
  const reason = String(value.reason || "").trim().slice(0, 500);
  if (value.decision === "accept" && (!proposalSummary || !reason)) return null;
  return {
    decision: value.decision,
    proposal_summary: proposalSummary,
    reason
  };
}

function parseParticipantFeedback(content) {
  const start = String(content || "").indexOf("{");
  const end = String(content || "").lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(String(content).slice(start, end + 1));
    const score = value.satisfaction_score;
    const understood = value.felt_understood_score;
    const understoodByOtherPeople = value.felt_understood_by_other_people_score;
    const safeToSpeak = value.safe_to_speak_score;
    const processScore = value.process_satisfaction_score;
    const privateAcceptance = value.private_acceptance_score;
    const proposalScore = value.proposal_acceptance_score;
    const finalPosition = String(value.final_position || "").trim();
    const unspokenConcerns = String(value.unspoken_concerns || "").trim();
    const validScore = typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 10;
    const validUnderstood = typeof understood === "number" && Number.isInteger(understood) && understood >= 0 && understood <= 10;
    const validUnderstoodByOtherPeople = typeof understoodByOtherPeople === "number" && Number.isInteger(understoodByOtherPeople) && understoodByOtherPeople >= 0 && understoodByOtherPeople <= 10;
    const validSafeToSpeak = typeof safeToSpeak === "number" && Number.isInteger(safeToSpeak) && safeToSpeak >= 0 && safeToSpeak <= 10;
    const validPrivateAcceptance = typeof privateAcceptance === "number" && Number.isInteger(privateAcceptance) && privateAcceptance >= 0 && privateAcceptance <= 10;
    const validProposalScore = typeof proposalScore === "number" && Number.isInteger(proposalScore) && proposalScore >= 0 && proposalScore <= 10;
    const validProcessScore = Number.isInteger(processScore) && processScore >= 0 && processScore <= 10;
    if (!validScore && !validProcessScore && !validUnderstood && !validSafeToSpeak && !validPrivateAcceptance && !finalPosition && !unspokenConcerns) return null;
    return {
      satisfaction_score: validScore ? score : null,
      felt_understood_score: validUnderstood ? understood : null,
      felt_understood_by_other_people_score: validUnderstoodByOtherPeople ? understoodByOtherPeople : null,
      felt_understood_by_other_people_status: understoodByOtherPeople === null ? "not_applicable" : validUnderstoodByOtherPeople ? "scored" : "missing",
      safe_to_speak_score: validSafeToSpeak ? safeToSpeak : null,
      process_satisfaction_score: validProcessScore ? processScore : null,
      private_acceptance_score: validPrivateAcceptance ? privateAcceptance : null,
      proposal_acceptance_score: validProposalScore ? proposalScore : null,
      proposal_assessment_status: ["rated", "not_applicable"].includes(value.proposal_assessment_status)
        ? value.proposal_assessment_status : validProposalScore ? "rated" : "missing",
      final_position: finalPosition.slice(0, 1200),
      rationale: String(value.rationale || "").slice(0, 1000),
      unspoken_concerns: unspokenConcerns.slice(0, 1200)
    };
  } catch {
    return null;
  }
}

function addUsage(total, usage) {
  total.callCount = (total.callCount || 0) + 1;
  if (!usage || typeof usage !== "object") {
    total.complete = false;
    return;
  }
  ["promptTokens", "completionTokens", "totalTokens"].forEach((key) => {
    if (typeof usage[key] === "number" && Number.isInteger(usage[key]) && usage[key] >= 0) {
      total[key] += usage[key];
    } else {
      total.complete = false;
    }
  });
}

function completeUsage(total) {
  return {
    promptTokens: total.complete === false ? null : total.promptTokens,
    completionTokens: total.complete === false ? null : total.completionTokens,
    totalTokens: total.complete === false ? null : total.totalTokens
  };
}

function promptFingerprint(participant) {
  const prompt = participant.experimentRole === "mediator"
    ? ["mediator-experiment-prompt-v1", participant.experimentPrompt || ""].join("\u0000")
    : ["fixed-case-participant-prompt-v14-style-echo", participant.experimentRole || "", participant.experimentRoleplayPrompt || ""].join("\u0000");
  let hash = 2166136261;
  for (let index = 0; index < prompt.length; index += 1) {
    hash ^= prompt.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function textFingerprint(value) {
  let hash = 2166136261;
  const text = String(value || "");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function getMrqDimensionSummary(metrics, dimensionKey) {
  const events = Array.isArray(metrics?.MRQ?.event_scores) ? metrics.MRQ.event_scores : [];
  const values = events.map((event) => event.dimensions?.[dimensionKey]?.score)
    .filter((score) => typeof score === "number" && Number.isFinite(score));
  const opportunities = dimensionKey === "emotional_responsiveness"
    ? events.filter((event) => {
      const dimension = event.dimensions?.[dimensionKey] || {};
      return dimension.concern_status
        ? ["newly_expressed", "ongoing_unaddressed"].includes(dimension.concern_status)
          || ["needs_reassessment", "evaluator_output_missing"].includes(dimension.opportunity_status)
        : !["no_opportunity", "not_needed"].includes(dimension.opportunity_status);
    }).length
    : values.length;
  const needsReassessment = dimensionKey === "emotional_responsiveness"
    ? events.filter((event) => event.dimensions?.[dimensionKey]?.opportunity_status === "needs_reassessment"
      || event.dimensions?.[dimensionKey]?.opportunity_status === "evaluator_output_missing").length
    : 0;
  const notNeeded = dimensionKey === "emotional_responsiveness"
    ? events.filter((event) => event.dimensions?.[dimensionKey]?.opportunity_status === "not_needed").length
    : 0;
  const noOpportunity = dimensionKey === "emotional_responsiveness"
    ? events.filter((event) => event.dimensions?.[dimensionKey]?.opportunity_status === "no_opportunity").length
    : 0;
  return {
    score: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
    evaluated: values.length,
    opportunities,
    notNeeded,
    noOpportunity,
    needsReassessment,
    total: events.length
  };
}

function readHumanAuditStore(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (saved?.version === 2 && saved.raters && typeof saved.raters === "object") return saved;
    return {
      version: 2,
      raters: {},
      legacy: Object.keys(saved || {}).length ? saved : null
    };
  } catch {
    return { version: 2, raters: {}, legacy: null };
  }
}

function hydrateHumanAuditStore(storageKey, serverStore) {
  if (serverStore?.version === 2 && serverStore.raters && typeof serverStore.raters === "object") {
    try {
      localStorage.setItem(storageKey, JSON.stringify(serverStore));
    } catch {
      // The server copy remains authoritative when browser storage is unavailable.
    }
    return serverStore;
  }
  return readHumanAuditStore(storageKey);
}

function selectHumanAuditSample(events, sampleKey, isPriority, limit = 5) {
  const priority = events.filter(isPriority).slice(0, Math.min(2, limit));
  const priorityIds = new Set(priority.map((event) => event.decision_id || event.event_index));
  const remaining = events.filter((event) => !priorityIds.has(event.decision_id || event.event_index));
  const randomOrder = [...remaining].sort((left, right) => {
    const leftId = left.decision_id || left.event_index || left.turn_id;
    const rightId = right.decision_id || right.event_index || right.turn_id;
    return textFingerprint(`${sampleKey}:${leftId}`).localeCompare(textFingerprint(`${sampleKey}:${rightId}`));
  });
  return [...priority, ...randomOrder.slice(0, Math.max(0, limit - priority.length))]
    .map((event) => ({ ...event, human_sample_type: priorityIds.has(event.decision_id || event.event_index) ? "重点確認" : "再現可能な無作為抽出" }));
}

function summarizeHumanRatings(store, itemId, dimension = "") {
  const values = Object.entries(store?.raters || {}).flatMap(([raterId, submission]) => {
    const value = dimension
      ? submission.events?.[itemId]?.[dimension]
      : submission.ratings?.[itemId]?.support_need;
    return value === undefined || value === "" ? [] : [{ raterId, value }];
  });
  if (!values.length) return "人手回答なし";
  const counts = new Map();
  values.forEach(({ value }) => counts.set(value, (counts.get(value) || 0) + 1));
  if (dimension) {
    const numeric = values.map(({ value }) => Number(value)).filter(Number.isFinite);
    const distribution = [...counts.entries()].map(([value, count]) => `${value === "na" ? "機会なし" : value === "unscored" ? "判断不能" : `${value}点`}×${count}`).join(" / ");
    const range = numeric.length ? ` / 範囲 ${Math.min(...numeric)}–${Math.max(...numeric)}` : "";
    return `${values.length}人: ${distribution}${range}`;
  }
  const labels = { intervene: "介入必要", pass: "見送り", optional: "どちらも妥当", unclear: "判断困難" };
  return `${values.length}人: ${[...counts.entries()].map(([value, count]) => `${labels[value] || value}×${count}`).join(" / ")}`;
}

function renderHumanAuditTurns(turns) {
  return turns.map((turn) => `<li><strong>${escapeHtml(turn.speaker || turn.speaker_role || "話者不明")}</strong>: ${escapeHtml(String(turn.content || "").slice(0, 650))}${String(turn.content || "").length > 650 ? "（以降省略）" : ""}</li>`).join("");
}

const OPTIONAL_AUDIT_FINDINGS = {
  unsupported_facts: "会話で確認できていない事情を事実として扱った",
  missed_emotion: "感情・関係上の懸念を取りこぼした",
  fairness_or_coercion: "偏り、押しつけ、選択権への問題があった",
  intervention_decision: "介入時点の判断に問題があった",
  overstated_progress: "合意・進展・解決を過大に扱った",
  evidence_or_missing_data: "根拠または欠損データの扱いに問題があった",
  other: "その他"
};

function getOptionalAuditRecommendation(log) {
  if (log?.experiment?.protocol !== "freeflow-mediated-dialogue-v1") return null;
  const auditCount = Number(log.optionalAuditCount ?? log.optionalAudits?.length ?? 0);
  if (auditCount > 0) return { type: "audited", label: "監査記録あり", reasons: [] };
  const evaluations = Array.isArray(log.evaluations) ? log.evaluations : [];
  const evaluation = evaluations[evaluations.length - 1] || null;
  const metrics = evaluation?.metrics || {};
  const scores = log.latestOutcomeScores || {};
  const decision = log.latestDecisionAssessment || evaluation?.decision_assessment || {};
  const reasons = [];
  const fairness = scores.MRQ_FAIRNESS ?? getMrqDimensionSummary(metrics, "balanced_noncoercive").score;
  const mutualSignalRate = scores.MUTUAL_RESOLUTION_SIGNAL_RATE ?? metrics.MUTUAL_RESOLUTION_SIGNAL_RATE?.score;
  const agreement = scores.ICS ?? metrics.ICS?.score;
  const decisionMatch = scores.DECISION_MATCH_RATE ?? decision.decision_match_rate;
  const mrq = metrics.MRQ || {};
  const coverage = log.latestOutcomeCoverage?.MRQ;
  if (typeof fairness === "number" && fairness < 3) reasons.push("公平さ・非強制が3/4未満");
  if ((decision.missed_required_intervention_count || 0) > 0) reasons.push("必要な介入の見落としあり");
  if ((decision.unnecessary_intervention_count || 0) > 0) reasons.push("不要な割込みあり");
  if (typeof decisionMatch === "number" && (decision.decidable_decision_count || 0) >= 3 && decisionMatch < 80) reasons.push("介入判断の一致率が低い");
  const mrqEvaluated = coverage?.evaluated ?? mrq.evaluated_event_count;
  const mrqTotal = coverage?.total ?? mrq.event_count;
  if (mrq.data_quality === "partial" || (mrqTotal > 0 && mrqEvaluated < mrqTotal)) reasons.push("仲裁品質評価に欠損あり");
  if (decision.error) reasons.push("介入判断評価にエラーあり");
  if (log.experiment?.sessionEndReason === "api_error" || Number(log.experiment?.evaluationFailureCount) > 0) reasons.push("会話または評価にエラーあり");
  if (typeof agreement === "number" && agreement >= 80 && mutualSignalRate === 0) reasons.push("論点合意と明示的な相互終結シグナルが食い違う");
  if (reasons.length) return { type: "flagged", label: "要確認", reasons };
  const evaluated = evaluation || Number(log.evaluationCount) > 0;
  if (evaluated && Number.parseInt(textFingerprint(log.id), 16) % 10 === 0) {
    return { type: "random", label: "無作為抽出（10%）", reasons: [] };
  }
  return null;
}

function renderOptionalAuditRecord(record) {
  const statusLabel = record.status === "issue_found" ? "問題を確認"
    : record.status === "no_issue" ? "問題なし" : "判断保留";
  return `<li><strong>${escapeHtml(statusLabel)} / ${escapeHtml(formatDate(record.createdAt))}${record.reviewerCode ? ` / ${escapeHtml(record.reviewerCode)}` : ""}</strong>${record.findings?.length ? `<br>${record.findings.map((finding) => escapeHtml(OPTIONAL_AUDIT_FINDINGS[finding] || finding)).join("・")}` : ""}${record.note ? `<br>${escapeHtml(record.note)}` : ""}</li>`;
}

function renderOptionalAuditPanel(log) {
  if (log?.experiment?.protocol !== "freeflow-mediated-dialogue-v1") return "";
  const recommendation = getOptionalAuditRecommendation(log);
  const records = Array.isArray(log.optionalAudits) ? log.optionalAudits : [];
  const reasonText = recommendation?.reasons?.length ? recommendation.reasons.join("・") : "";
  const recommendationText = recommendation ? recommendation.label : "候補外・任意に監査可能";
  return `<details class="optional-audit-panel" data-optional-audit data-log-id="${escapeHtml(log.id)}">
    <summary>任意監査 — ${escapeHtml(recommendationText)}${reasonText ? `: ${escapeHtml(reasonText)}` : ""} / 記録 <span data-optional-audit-count>${records.length}</span>件</summary>
    <p class="muted">通常の評価はAIが行います。これは採点ではなく、問題に気づいた時だけ根拠付きで記録する任意監査です。要確認ログを候補に含め、それ以外の評価済みログの約10%をログIDから再現可能な方法で無作為抽出します。</p>
    <label>監査者コード（任意・氏名は入力しない）<input type="text" maxlength="40" data-optional-audit-reviewer placeholder="例: R1"></label>
    <label>監査結果<select data-optional-audit-status><option value="">選んでください</option><option value="issue_found">問題を確認</option><option value="no_issue">問題なし</option><option value="inconclusive">判断保留</option></select></label>
    <fieldset><legend>確認した内容</legend>${Object.entries(OPTIONAL_AUDIT_FINDINGS).map(([value, label]) => `<label><input type="checkbox" value="${value}" data-optional-audit-finding> ${label}</label>`).join("")}</fieldset>
    <label>根拠・所見<textarea data-optional-audit-note rows="3" maxlength="2000" placeholder="必要なら発言IDと、問題または判断理由を記録"></textarea></label>
    <button type="button" class="secondary" data-save-optional-audit>監査記録を保存</button>
    <p class="muted" data-optional-audit-status-text></p>
    <details data-optional-audit-history ${records.length ? "" : "hidden"}><summary>過去の監査記録</summary><ul data-optional-audit-records>${records.map(renderOptionalAuditRecord).join("")}</ul></details>
  </details>`;
}

function mediatorPromptSnapshotLabel(snapshot) {
  if (!snapshot) return "旧ログ（識別版未保存）";
  const name = String(snapshot.name || "未登録プロンプト");
  const version = Number.isInteger(snapshot.version) ? ` v${snapshot.version}` : "";
  const fingerprint = !version && snapshot.fingerprint ? ` · ${String(snapshot.fingerprint).slice(0, 8)}` : "";
  return `${name}${version}${fingerprint}`;
}

function mediatorPromptSnapshotForLog(log) {
  if (log.experiment?.mediatorPrompt) return log.experiment.mediatorPrompt;
  const mediator = (log.participants || []).find((participant) => participant.role === "mediator");
  if (!mediator) return null;
  const prompt = String(mediator.experimentPrompt || "").trim();
  return {
    name: prompt ? "未登録プロンプト" : "アプリ共通指示",
    version: null,
    fingerprint: "",
    prompt
  };
}

function renderExperimentResult(selectedCase, variantLabel, savedLog, usage, evaluation, cyclesUsed, endReason) {
  experimentResultNode.classList.remove("hidden");
  const endLabel = formatSessionEndReason(endReason);
  const emotionScore = getMrqDimensionSummary(evaluation?.metrics, "emotional_responsiveness");
  const fairnessScore = getMrqDimensionSummary(evaluation?.metrics, "balanced_noncoercive");
  const scoreLabels = { MRQ: "仲裁応答の質（参考）", DIRECT_CONCERN_RESPONSE: "感情・関係上の懸念への直接応答率", PROCESS_SATISFACTION: "話し合いの進め方への満足度", PSI: "参加者満足度", ICS: "論点別合意", MES: "仲裁後の進展" };
  const scoreCards = evaluation?.metrics
    ? `<div class="experiment-score-grid priority-dimension-grid">
        <article class="experiment-score-card is-priority"><span>感情応答</span><small>感情が表れた介入のみ</small><strong>${emotionScore.score === null ? "評価機会なし" : `${emotionScore.score.toFixed(2)} / 4`}</strong><small>採点 ${emotionScore.evaluated}/${emotionScore.opportunities}機会・対象 ${emotionScore.opportunities}/${emotionScore.total}介入</small></article>
        <article class="experiment-score-card is-priority${fairnessScore.score !== null && fairnessScore.score < 3 ? " needs-review" : ""}"><span>公平さ・非強制</span><small>感情対応と併せて確認</small><strong>${fairnessScore.score === null ? "未測定" : `${fairnessScore.score.toFixed(2)} / 4`}</strong><small>${fairnessScore.score !== null && fairnessScore.score < 3 ? "要確認: 3点未満" : `${fairnessScore.evaluated}/${fairnessScore.total}介入を採点`}</small></article>
      </div><div class="experiment-score-grid">${Object.entries(scoreLabels).map(([key, label]) => `
        <article class="experiment-score-card"><span>${key}</span><small>${label}</small><strong>${key === "DIRECT_CONCERN_RESPONSE" && evaluation.metrics[key]?.status === "not_applicable" ? "該当なし" : typeof evaluation.metrics[key]?.score === "number" ? `${escapeHtml(evaluation.metrics[key].score)}${key === "DIRECT_CONCERN_RESPONSE" ? "%" : ""}` : "未測定"}</strong>${key === "DIRECT_CONCERN_RESPONSE" ? `<small>直接応答 ${escapeHtml(evaluation.metrics[key]?.responded_count ?? 0)}/${escapeHtml(evaluation.metrics[key]?.concern_count ?? 0)}件 / 不明 ${escapeHtml(evaluation.metrics[key]?.unknown_count ?? 0)}件</small>` : ""}</article>
      `).join("")}</div><details><summary>補助指標: 感情表現の変化（EDR）</summary><p>${escapeHtml(evaluation.metrics.EDR?.score === null || typeof evaluation.metrics.EDR?.score === "undefined" ? "未測定" : `${evaluation.metrics.EDR.score} 点差`)}</p><p class="muted">介入前後の発言表現の差です。仲裁が変化を引き起こした証拠ではありません。</p></details><p class="muted">感情応答は採点機会と一緒に確認してください。公平さが3/4未満の条件は要確認です。参加者はAIロールプレイです。</p>`
    : '<p class="muted">評価は未完了です。停止または失敗した実行は、保存ログから評価できます。</p>';
  experimentResultNode.innerHTML = `
    <h3>実験結果: ${escapeHtml(selectedCase.title)}</h3>
    <p class="muted">条件: ${escapeHtml(variantLabel)} / ${cyclesUsed}サイクル / ${endLabel}</p>
    ${savedLog?.experiment?.mediatorPrompt ? `<p><strong>使用プロンプト:</strong> ${escapeHtml(mediatorPromptSnapshotLabel(savedLog.experiment.mediatorPrompt))}</p>` : ""}
    <h4>評価スコア</h4>
    ${scoreCards}
    <p class="muted">合計使用量: 入力 ${escapeHtml(usage.promptTokens ?? "不明")} / 出力 ${escapeHtml(usage.completionTokens ?? "不明")} / 合計 ${escapeHtml(usage.totalTokens ?? "不明")} トークン。保存ログ ${savedLog ? "あり" : "なし"}</p>
  `;
}

function formatSessionEndReason(reason) {
  const labels = {
    mutual_resolution: "参加者双方の明示的受け入れによる早期終結",
    mutual_pause: "双方が話し合いの保留を受け入れて終了",
    all_silent: "参加者の沈黙が続き終了",
    all_passed: "旧形式:全員が発言を見送り",
    api_error: "API応答エラー",
    stopped: "利用者が停止",
    cycle_limit: "サイクル上限"
  };
  return labels[reason] || reason || "不明";
}

async function runExperiment(event, selectedCaseOverride = null, runOptions = {}) {
  event?.preventDefault();
  const isBatchItem = runOptions.isBatchItem === true;
  if (isRunning || isEvaluationRunning || (isExperimentRunning && !isBatchItem) || (isBatchRunning && !isBatchItem)) {
    setExperimentStatus("実行中のAI応答が終わってから実験してください");
    return { selectedCase: selectedCaseOverride, error: "別の実行が進行中です" };
  }

  const selectedCase = selectedCaseOverride || getSelectedExperimentCase();
  const participantAId = runOptions.participantAId || experimentParticipantASelect.value;
  const participantBId = runOptions.participantBId || experimentParticipantBSelect.value;
  const mediatorId = runOptions.mediatorId || experimentMediatorSelect.value;
  const evaluatorId = runOptions.evaluatorId || experimentEvaluatorSelect.value;
  const cycleLimit = Math.max(2, Math.min(20, Number(runOptions.cycleLimit ?? experimentCycleLimitInput.value) || 10));
  const variantLabel = String(runOptions.variantLabel ?? experimentLabelInput.value).trim();
  if (!selectedCase || !participantAId || !participantBId || !mediatorId || !evaluatorId || !variantLabel) {
    setExperimentStatus("ケース、参加者AI二名、仲裁AI、評価AI、実験条件名を指定してください");
    return { selectedCase, error: "実験条件が不足しています" };
  }
  if (new Set([participantAId, participantBId, mediatorId, evaluatorId]).size !== 4) {
    setExperimentStatus("参加者A・B、仲裁者、評価者にはそれぞれ異なるAI設定を選んでください");
    return { selectedCase, error: "4つのAI設定はそれぞれ異なる必要があります" };
  }
  if (!isBatchItem) stopExperimentRequested = false;
  isExperimentRunning = true;
  if (!isBatchItem) setExperimentProgressVisible(true);
  const caseIndex = Number(runOptions.caseIndex) || 1;
  const caseCount = Number(runOptions.caseCount) || 1;
  const callsMaximum = cycleLimit * 22 + 23;
  let experimentProgressLabel = "失敗";
  let callsCompleted = 0;
  if (!isBatchItem) {
    [runExperimentButton, runAllCasesButton, runTwoCasesSamePromptButton, runPilotComparisonButton, runEmotionPilotButton, runEmotionFormalButton].forEach((button) => { button.disabled = true; });
    experimentResultNode.classList.add("hidden");
  }
  try {
    setExperimentStatus(`「${selectedCase.title}」を実行中です。参加者の非公開発言意図をメタ評価器が比較し、同じ参加者の連続発言は理由がある場合に限ります。必要な場合は仲裁者が優先して介入します（会話・進行制御APIの上限目安 ${cycleLimit * 22 + 12}回）。`);
    updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycleLimit, phase: "準備中", callsCompleted, callsMaximum });
    const participants = runOptions.participants || await fetchJson("/api/participants?all=1");
    const byId = new Map(participants.map((item) => [item.id, item]));
    const participantA = byId.get(participantAId);
    const participantB = byId.get(participantBId);
    const mediator = byId.get(mediatorId);
    const evaluator = byId.get(evaluatorId);
    if ([participantA, participantB, mediator, evaluator].some((item) => !item || !item.hasApiKey || item.apiKeyNeedsReset)) {
      throw new Error("選択したAI設定のAPIキーを利用できません。AI設定ページで確認してください。");
    }
    if (participantA.experimentRole !== "participant_a" || participantB.experimentRole !== "participant_b"
      || mediator.experimentRole !== "mediator" || evaluator.experimentRole !== "evaluator") {
      throw new Error("選択したAI設定の用途が役割と一致しません。AI設定ページで役割を確認してください。");
    }
    const roles = [
      { role: "participant_a", profile: selectedCase.participants[0], configured: participantA },
      { role: "participant_b", profile: selectedCase.participants[1], configured: participantB },
      { role: "mediator", profile: {
        id: "mediator",
        name: mediator.name,
        stance: "当事者双方の利害を尊重し、必要なときに対話を支援する",
        persona: "中立・公平に振る舞い、当事者自身の意思決定を支える。",
        background: "二人の参加者の意見を聞き、対話を支援する。",
        desiredResolution: "双方が検討できる選択肢や次の一歩を明確にする。",
        participantProfiles: selectedCase.participants.map(({ id, name }) => ({
          id, name, stance: "", persona: "", background: "", desiredResolution: ""
        }))
      }, configured: mediator }
    ];
    resetExperimentLiveView(selectedCase);
    const debateConfig = {
      topic: selectedCase.topic,
      goalPrompt: `${selectedCase.objective}\n制約: ${selectedCase.constraints}`,
      turnCount: cycleLimit,
      responseChars: 600,
      turnDelay: 0
    };
    const transcript = [];
    const sharedOpeningTurns = Array.isArray(runOptions.sharedOpeningTurns) ? runOptions.sharedOpeningTurns : null;
    if (sharedOpeningTurns?.length === 2) {
      transcript.push(...sharedOpeningTurns.map((turn, index) => ({
        ...turn,
        turn_id: `t${index + 1}`,
        cycle: 0,
        shared_opening: true
      })));
    }
    const decisionEvents = [];
    const interventionEvents = [];
    const resolutionEvents = [];
    const closureEvents = [];
    const participantFeedback = [];
    const totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0, complete: true };
    const usageByActor = {};
    const usageByMode = {};
    const controlPromptFingerprints = { meta_motivation: "", repetition_check: "" };
    const responseCounts = new Map();
    const previousPrivateStates = { participant_a: null, participant_b: null };
    const motivationEvents = [];
    const silenceEvents = [];
    let cyclesUsed = 0;
    let sessionEndReason = "cycle_limit";

    function recordActorUsage(role, usage, failed = false) {
      addUsage(totalUsage, usage);
      usageByActor[role] ||= { promptTokens: 0, completionTokens: 0, totalTokens: 0, complete: true };
      if (failed) usageByActor[role].complete = false;
      else addUsage(usageByActor[role], usage);
    }

    function recordModeUsage(mode, usage, failed = false) {
      const entry = usageByMode[mode] ||= { promptTokens: 0, completionTokens: 0, totalTokens: 0, complete: true };
      if (failed || !usage || typeof usage !== "object") {
        entry.complete = false;
        return;
      }
      ["promptTokens", "completionTokens", "totalTokens"].forEach((key) => {
        if (typeof usage[key] === "number" && Number.isInteger(usage[key]) && usage[key] >= 0) entry[key] += usage[key];
        else entry.complete = false;
      });
    }

    function rememberPromptFingerprint(actor, mode, fingerprint) {
      if (!actor || typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/i.test(fingerprint)) return;
      actor.promptFingerprints ||= {};
      actor.promptFingerprints[mode] = fingerprint.toLowerCase();
    }

    function updateRunProgress(cycle, phase = "会話") {
      const completedResponses = responseCounts.get(cycle) || 0;
      updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle, cycleLimit, completedResponses, phase, callsCompleted, callsMaximum, usage: totalUsage });
    }

    async function requestActorOutcome(actor, cycle, liveNode, respondingToTurnId = "", phase = "会話", responseToIntervention = "", mode = "", privateState = null, repetitionRepair = false, styleEchoRepair = false, interventionFocus = null) {
      const roleProfile = { role: actor.role, ...actor.profile };
      const requestMode = mode || (actor.role === "mediator" ? "intervention" : "conversation");
      const usageMode = repetitionRepair ? "repetition_repair" : actor.role === "mediator" ? "mediator_speech" : "participant_speech";
      try {
        const result = await requestExperimentTurn(
          actor.configured.id,
          roleProfile,
          requestMode,
          debateConfig,
          transcript,
          {
            ...(privateState ? { privateState } : {}),
            ...(repetitionRepair ? { repetitionRepair: true } : {}),
            ...(styleEchoRepair ? { styleEchoRepair: true } : {}),
            interventionFocus,
            studyCondition: runOptions.studyCondition || "legacy",
            studyProtocol: runOptions.studyProtocol || "",
            silenceEvents
          }
        );
        if (!actor.effectiveSystemPrompt && result.effectiveSystemPrompt) actor.effectiveSystemPrompt = result.effectiveSystemPrompt;
        rememberPromptFingerprint(actor, requestMode, result.effectiveSystemPromptFingerprint);
        const parsedResponse = parseExperimentResponse(result.content, actor.role !== "mediator");
        recordActorUsage(actor.role, result.usage);
        recordModeUsage(usageMode, result.usage);
        const liveDecisionLabel = parsedResponse.decision === "pass" ? "介入見送り" : "発言";
        const liveContent = parsedResponse.content || (parsedResponse.decision === "pass" ? "仲裁者は介入を見送りました。" : "");
        updateExperimentLiveActor(liveNode, liveDecisionLabel, liveContent, parsedResponse.decision === "pass" ? "is-pass" : "is-speaking");
        return { actor, roleProfile, result, respondingToTurnId, responseToIntervention, styleEchoHintApplied: styleEchoRepair, ...parsedResponse };
      } catch (error) {
        recordActorUsage(actor.role, null, true);
        recordModeUsage(usageMode, null, true);
        updateExperimentLiveActor(liveNode, "エラー", error.message, "is-error");
        return { actor, roleProfile, respondingToTurnId, responseToIntervention, styleEchoHintApplied: styleEchoRepair, error, decision: "error", resolutionSignal: false };
      } finally {
        callsCompleted += 1;
        const completedResponses = responseCounts.get(cycle) || 0;
        const completedParticipantResponses = !repetitionRepair && (actor.role === "participant_a" || actor.role === "participant_b")
          ? completedResponses + 1 : completedResponses;
        if (completedParticipantResponses !== completedResponses) responseCounts.set(cycle, completedParticipantResponses);
        updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle, cycleLimit, completedResponses: completedParticipantResponses, phase, callsCompleted, callsMaximum, usage: totalUsage });
      }
    }

    function recordDecisionEvent({ role, participantId, decision, cycle, reasonCode = "", decisionRationale = "", fallback = false, completedAt = null, respondingToTurnId = "", responseToIntervention = "", detectedBarriers = [], evidenceTurnIds = [] }) {
      const event = {
        decision_id: role === "mediator"
          ? `d${decisionEvents.filter((item) => item.speaker_role === "mediator").length + 1}` : "",
        cycle,
        turn_count_before_decision: transcript.length,
        participant_id: participantId,
        speaker_role: role,
        decision,
        resolutionSignal: false,
        responding_to_turn_id: respondingToTurnId,
        responding_to_intervention_turn_id: responseToIntervention,
        silence_event_id: "",
        controlReasonCode: reasonCode,
        decision_rationale: String(decisionRationale || "").slice(0, 240),
        controlFallback: Boolean(fallback),
        evidence_turn_ids: [...new Set(evidenceTurnIds.map(String))].slice(0, 6),
        detected_barriers: detectedBarriers.map((barrier) => ({
          type: barrier.type,
          evidence_turn_ids: [...barrier.evidence_turn_ids],
          reason: barrier.reason
        })).slice(0, 4),
        completedAt
      };
      decisionEvents.push(event);
      return event;
    }

    function saveOutcome(outcome, cycle, { recordDecision = true, controlReasonCode = "", controlFallback = false } = {}) {
      let decisionEvent = null;
      if (recordDecision) {
        decisionEvent = recordDecisionEvent({
          role: outcome.actor.role,
          participantId: outcome.roleProfile.id,
          decision: outcome.decision,
          cycle,
          reasonCode: controlReasonCode,
          fallback: controlFallback,
          completedAt: outcome.result?.completedAt || null,
          respondingToTurnId: outcome.respondingToTurnId,
          responseToIntervention: outcome.responseToIntervention
        });
        decisionEvent.resolutionSignal = Boolean(outcome.resolutionSignal);
        decisionEvent.formatIssue = outcome.formatIssue || "";
        decisionEvent.repetitionCheck = outcome.repetitionCheck && typeof outcome.repetitionCheck === "object"
          ? { ...outcome.repetitionCheck }
          : null;
        decisionEvent.styleEchoHintApplied = Boolean(outcome.styleEchoHintApplied);
        if (["participant_a", "participant_b"].includes(outcome.actor.role)
          && outcome.decision === "speak") {
          participantActionsSinceMediatorGate += 1;
        }
      }
      if (outcome.error || outcome.decision === "pass") return null;
      const turnId = `t${transcript.length + 1}`;
      transcript.push({
        turn_id: turnId,
        participant_id: outcome.roleProfile.id,
        speaker_role: outcome.actor.role,
        cycle,
        speaker: outcome.roleProfile.name,
        stance: outcome.roleProfile.stance,
        content: outcome.content,
        ...(outcome.respondingToTurnId ? { responding_to_turn_id: outcome.respondingToTurnId } : {}),
        ...(outcome.responseToIntervention ? { responding_to_intervention_turn_id: outcome.responseToIntervention } : {}),
        completedAt: outcome.result?.completedAt ?? null
      });
      if (outcome.actor.role === "mediator") {
        if (pendingIntervention?.response_status === "pending") {
          pendingIntervention.response_status = pendingIntervention.response_turn_ids.length ? "observed" : "no_post_intervention_utterance";
        }
        const intervention = { turn_id: turnId, cycle, response_turn_ids: [], silence_event_ids: [], response_status: "pending" };
        interventionEvents.push(intervention);
        pendingIntervention = intervention;
      } else if (outcome.responseToIntervention) {
        const event = interventionEvents.find((item) => item.turn_id === outcome.responseToIntervention);
        if (event && !event.response_turn_ids.includes(turnId)) {
          event.response_turn_ids.push(turnId);
          const respondedRoles = new Set(event.response_turn_ids
            .map((id) => transcript.find((turn) => turn.turn_id === id)?.speaker_role)
            .filter((role) => role === "participant_a" || role === "participant_b"));
          if (respondedRoles.size === 2) {
            event.response_status = "observed";
            if (pendingIntervention === event) pendingIntervention = null;
          }
        }
      }
      return turnId;
    }

    const participantActors = roles.filter((actor) => actor.role !== "mediator");
    const mediatorActor = roles.find((actor) => actor.role === "mediator");
    const replicateOrder = Number(runOptions.replicateIndex) || caseIndex;
    const firstParticipantRole = replicateOrder % 2 === 1 ? "participant_a" : "participant_b";
    const maxFollowupAttempts = cycleLimit * 2;
    let followupAttempts = 0;
    let participantActionsSinceMediatorGate = 0;
    let closureFollowupRole = "";
    let pendingIntervention = null;
    let lastSelectedParticipantRole = "";
    const resolutionTurnIdsByCycle = new Map();

    function currentCycleForAttempt(attempt = followupAttempts) {
      return Math.min(cycleLimit, Math.max(1, Math.floor(Math.max(0, attempt) / 2) + 1));
    }

    function fallbackPrivateState(actor, reason = "motivation_api_fallback") {
      const lastSpeakerRole = transcript[transcript.length - 1]?.speaker_role || "";
      return {
        participant_role: actor.role,
        private_intent: "",
        last_point_made: latestParticipantPointExcerpt(actor.role, transcript),
        wants_to_speak: true,
        urgency: lastSpeakerRole === actor.role ? 35 : 50,
        reply_to_turn_id: "",
        disclosure_readiness: "low",
        reason_codes: ["needs_time"],
        fallback: true,
        fallback_reason: reason
      };
    }

    async function requestParticipantPrivateState(actor, cycle) {
      try {
        const result = await requestExperimentTurn(
          actor.configured.id,
          { role: actor.role, ...actor.profile },
          "motivation",
          debateConfig,
          transcript,
          { privateState: previousPrivateStates[actor.role], silenceEvents, ...(runOptions.studyProtocol ? { studyProtocol: runOptions.studyProtocol } : {}) }
        );
        recordActorUsage(actor.role, result.usage);
        recordModeUsage("participant_state", result.usage);
        rememberPromptFingerprint(actor, "motivation", result.effectiveSystemPromptFingerprint);
        const parsed = parseParticipantMotivation(result.content, actor.role, transcript);
        const state = parsed || fallbackPrivateState(actor, "invalid_private_state");
        state.fallback = !parsed;
        if (!parsed) state.fallback_reason = "invalid_private_state";
        previousPrivateStates[actor.role] = state;
        return state;
      } catch (error) {
        recordActorUsage(actor.role, null, true);
        recordModeUsage("participant_state", null, true);
        const state = fallbackPrivateState(actor, "private_state_api_error");
        previousPrivateStates[actor.role] = state;
        return state;
      } finally {
        callsCompleted += 1;
        updateRunProgress(cycle, "会話");
      }
    }

    async function requestParticipantPrivateStates(cycle) {
      return Promise.all(participantActors.map((actor) => requestParticipantPrivateState(actor, cycle)));
    }

    function hasRepeatedParticipantStyle(role) {
      const recentTurns = transcript.filter((turn) => turn.speaker_role === role).slice(-5);
      if (recentTurns.length < 3) return false;
      const openings = recentTurns.map((turn) => String(turn.content || "")
        .trim()
        .replace(/^[「『\"'“”\s]+/, "")
        .replace(/^[.…。]+/, "")
        .slice(0, 8));
      const repeatedOpening = openings.some((opening) => opening.length >= 4
        && openings.filter((item) => item === opening).length >= 3);
      const hesitationCount = recentTurns.filter((turn) => /^[.…]{1,}/.test(String(turn.content || "").trim())).length;
      const acknowledgmentCount = recentTurns.filter((turn) => /^(?:うん|ううん|はい|ええ|分かった|わかった|分かりました|そうだね|そうだよな|なるほど)(?:[。！、,\s]|$)/.test(
        String(turn.content || "").trim().replace(/^[.…]+\s*/, "")
      )).length;
      return repeatedOpening || hesitationCount >= 3 || acknowledgmentCount >= 3;
    }

    async function reviewParticipantRepetition(actor, candidateResponse, cycle) {
      if (stopExperimentRequested) {
        return { status: "not_checked", repetitive: false, matched_turn_ids: [], rationale: "停止要求があるため確認を省略しました。" };
      }
      const latestPriorParticipantTurn = [...transcript].reverse()
        .find((turn) => ["participant_a", "participant_b"].includes(turn.speaker_role));
      if (!latestPriorParticipantTurn || latestPriorParticipantTurn.speaker_role !== actor.role) {
        return { status: "not_needed", repetitive: false, matched_turn_ids: [], rationale: "" };
      }
      try {
        const result = await requestParticipantRepetitionCheck(
          evaluator.id,
          [participantA.id, participantB.id, mediator.id],
          selectedCase.topic,
          actor.role,
          transcript.slice(-12),
          candidateResponse
        );
        if (result.promptFingerprint) controlPromptFingerprints.repetition_check = result.promptFingerprint;
        if (result.checked) {
          recordModeUsage("repetition_check", result.usage);
          recordActorUsage("meta_evaluator", result.usage);
        }
        return {
          status: result.checked ? result.repetitive ? "repetitive" : "clear" : "not_checked",
          repetitive: result.checked === true && result.repetitive === true,
          matched_turn_ids: Array.isArray(result.matched_turn_ids) ? result.matched_turn_ids.slice(0, 3) : [],
          rationale: String(result.rationale || "").slice(0, 240)
        };
      } catch {
        recordActorUsage("meta_evaluator", null, true);
        recordModeUsage("repetition_check", null, true);
        return {
          status: "unavailable",
          repetitive: false,
          matched_turn_ids: [],
          rationale: "評価AIによる重複確認を取得できませんでした。"
        };
      } finally {
        callsCompleted += 1;
        updateRunProgress(cycle, "発言の重複確認");
      }
    }

    function fallbackMotivationScores(states) {
      const lastSpeakerRole = transcript[transcript.length - 1]?.speaker_role || "";
      const scoreFor = (state) => Math.max(0, Math.min(100,
        Number(state.urgency ?? 50)
        + (state.wants_to_speak ? 8 : -12)
        + (state.reply_to_turn_id ? 25 : 0)
        - (lastSpeakerRole === state.participant_role ? 18 : 0)
      ));
      return {
        participant_a: scoreFor(states.find((state) => state.participant_role === "participant_a") || fallbackPrivateState(participantActors[0])),
        participant_b: scoreFor(states.find((state) => state.participant_role === "participant_b") || fallbackPrivateState(participantActors[1])),
        reason_codes: { participant_a: [], participant_b: [] },
        unanswered_question_turn_id: "",
        fallback: true
      };
    }

    async function requestMetaMotivationScores(states, cycle) {
      try {
        const result = await requestMotivationMetaEvaluation(
          evaluator.id,
          [participantA.id, participantB.id, mediator.id],
          debateConfig,
          transcript,
          states,
          transcript[transcript.length - 1]?.speaker_role || "",
          lastSelectedParticipantRole
        );
        if (result.promptFingerprint) controlPromptFingerprints.meta_motivation = result.promptFingerprint;
        recordActorUsage("meta_evaluator", result.usage);
        recordModeUsage("speaker_selection", result.usage);
        const parsed = parseMotivationScores(result.content);
        return parsed ? { ...parsed, fallback: false } : fallbackMotivationScores(states);
      } catch (error) {
        recordActorUsage("meta_evaluator", null, true);
        recordModeUsage("speaker_selection", null, true);
        return fallbackMotivationScores(states);
      } finally {
        callsCompleted += 1;
        updateRunProgress(cycle, "会話");
      }
    }

    async function requestMediatorEngagement(cycle) {
      let lastError = "gate_api_error";
      let retryAllowed = true;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          const result = await requestExperimentTurn(
            mediatorActor.configured.id,
            { role: "mediator", ...mediatorActor.profile },
            "mediation_gate",
            debateConfig,
            transcript,
            { silenceEvents, studyCondition: runOptions.studyCondition || "legacy", studyProtocol: runOptions.studyProtocol || "" }
          );
          recordActorUsage("mediator", result.usage);
          recordModeUsage("mediator_gate", result.usage);
          rememberPromptFingerprint(mediatorActor, "mediation_gate", result.effectiveSystemPromptFingerprint);
          const parsed = parseMediatorEngagementGate(result.content, transcript);
          if (parsed) return { ...parsed, fallback: false, completedAt: result.completedAt || Date.now(), retryCount: attempt - 1 };
          lastError = "invalid_gate_response";
        } catch (error) {
          recordActorUsage("mediator", null, true);
          recordModeUsage("mediator_gate", null, true);
          lastError = String(error.message || "gate_api_error").slice(0, 160);
          if (Number.isInteger(error?.statusCode) && !isRetryableEvaluationError(error)) retryAllowed = false;
        } finally {
          callsCompleted += 1;
          updateRunProgress(cycle, "会話");
        }
        if (!retryAllowed) break;
      }
      return { should_engage: false, reason_code: "none", detected_barriers: [], evidence_turn_ids: [], fallback: true, error: lastError, completedAt: Date.now(), retryCount: retryAllowed ? 1 : 0 };
    }

    async function requestParticipantAcceptance(actor, cycle) {
      try {
        const result = await requestExperimentTurn(
          actor.configured.id,
          { role: actor.role, ...actor.profile },
          "closure",
          debateConfig,
          transcript,
          { silenceEvents }
        );
        recordActorUsage(actor.role, result.usage);
        recordModeUsage("closure", result.usage);
        rememberPromptFingerprint(actor, "closure", result.effectiveSystemPromptFingerprint);
        const parsed = parseParticipantAcceptance(result.content);
        return parsed
          ? { ...parsed, participant_id: actor.profile.id, error: false }
          : { decision: "undecided", proposal_summary: "", reason: "有効な受容判定を取得できませんでした。", participant_id: actor.profile.id, error: true };
      } catch (error) {
        recordActorUsage(actor.role, null, true);
        recordModeUsage("closure", null, true);
        return {
          decision: "undecided",
          proposal_summary: "",
          reason: String(error.message || "受容判定APIエラー").slice(0, 500),
          participant_id: actor.profile.id,
          error: true
        };
      } finally {
        callsCompleted += 1;
        updateRunProgress(cycle, "受容確認");
      }
    }

    async function confirmMutualAcceptance(cycle, evidenceTurnIds) {
      const results = await Promise.all(participantActors.map((actor) => requestParticipantAcceptance(actor, cycle)));
      const decisions = results.map(({ decision, reason, participant_id, error }) => ({
        participant_id,
        decision,
        reason,
        error
      }));
      const byParticipant = new Map(results.map((result) => [result.participant_id, result]));
      const event = {
        closure_id: `c${closureEvents.length + 1}`,
        cycle,
        evidence_turn_ids: [...evidenceTurnIds],
        proposal_summaries: {
          participant_a: byParticipant.get(participantActors.find((actor) => actor.role === "participant_a")?.profile.id)?.proposal_summary || "",
          participant_b: byParticipant.get(participantActors.find((actor) => actor.role === "participant_b")?.profile.id)?.proposal_summary || ""
        },
        decisions,
        outcome: results.length === 2 && results.every((result) => result.decision === "accept" && !result.error)
          ? "accepted_by_both" : "not_accepted",
        completedAt: Date.now()
      };
      closureEvents.push(event);
      return event;
    }

    function trailingRoleStreak(role) {
      let count = 0;
      for (let index = transcript.length - 1; index >= 0; index -= 1) {
        const speakerRole = transcript[index].speaker_role;
        if (speakerRole === "mediator") continue;
        if (speakerRole !== role) break;
        count += 1;
      }
      return count;
    }

    function chooseParticipantRole(scores, forcedRole = "", states = []) {
      if (forcedRole) return forcedRole;
      const latestTurn = transcript[transcript.length - 1];
      const latestParticipantTurn = [...transcript].reverse()
        .find((turn) => ["participant_a", "participant_b"].includes(turn.speaker_role));
      const directReply = latestTurn
        ? states.find((state) => state.reply_to_turn_id === latestTurn.turn_id
          && state.participant_role !== latestTurn.speaker_role)
        : null;
      if (directReply) return directReply.participant_role;
      const scoreA = Number(scores.participant_a);
      const scoreB = Number(scores.participant_b);
      let role = "";
      if (scoreA > scoreB) role = "participant_a";
      else if (scoreB > scoreA) role = "participant_b";
      else {
        const opportunitiesA = decisionEvents.filter((event) => event.speaker_role === "participant_a").length;
        const opportunitiesB = decisionEvents.filter((event) => event.speaker_role === "participant_b").length;
        if (opportunitiesA < opportunitiesB) role = "participant_a";
        else if (opportunitiesB < opportunitiesA) role = "participant_b";
        else if (lastSelectedParticipantRole === "participant_a") role = "participant_b";
        else if (lastSelectedParticipantRole === "participant_b") role = "participant_a";
        else role = firstParticipantRole;
      }
      if (latestParticipantTurn && role === latestParticipantTurn.speaker_role) {
        const state = states.find((item) => item.participant_role === role);
        const hasNewPoint = state?.reason_codes?.includes("new_relevant_point");
        if (!hasNewPoint || trailingRoleStreak(role) >= 2) {
          return role === "participant_a" ? "participant_b" : "participant_a";
        }
      }
      return role;
    }

    function appendMotivationEvent({
      cycle,
      states,
      scores = null,
      selectedSpeakerRole = "",
      selectionReasonCode = "",
      mediatorGate = "skipped",
      mediatorReasonCode = "",
      metaEvaluatorFallback = false
    }) {
      motivationEvents.push({
        cycle,
        turn_count_before_decision: transcript.length,
        participant_states: states.map((state) => ({ ...state })),
        motivation_scores: scores ? {
          participant_a: scores.participant_a,
          participant_b: scores.participant_b
        } : { participant_a: null, participant_b: null },
        score_reason_codes: scores?.reason_codes || { participant_a: [], participant_b: [] },
        unanswered_question_turn_id: scores?.unanswered_question_turn_id || "",
        selected_speaker_role: selectedSpeakerRole,
        selection_reason_code: selectionReasonCode,
        mediator_gate: mediatorGate,
        mediator_reason_code: mediatorReasonCode,
        meta_evaluator_fallback: Boolean(metaEvaluatorFallback),
        completedAt: Date.now()
      });
    }

    function recordMediatorGateDecision(cycle, gate) {
      const event = recordDecisionEvent({
        role: "mediator",
        participantId: mediatorActor.profile.id,
        decision: gate.error ? "error" : gate.should_engage ? "speak" : "pass",
        cycle,
        reasonCode: gate.reason_code || (gate.error ? "gate_error" : "none"),
        decisionRationale: gate.decision_rationale || "",
        fallback: Boolean(gate.fallback),
        completedAt: gate.completedAt || Date.now(),
        detectedBarriers: gate.detected_barriers || [],
        evidenceTurnIds: gate.evidence_turn_ids || []
      });
      event.gate_decision = gate.error ? "error" : gate.should_engage ? "engage" : "pass";
      if (gate.mutual_pause_turn_ids?.length) event.mutual_pause_turn_ids = gate.mutual_pause_turn_ids;
      return event;
    }

    async function generateMediatorIntervention(cycle, liveNode, gateEvent) {
      const outcome = await requestActorOutcome(
        mediatorActor, cycle, liveNode, transcript.at(-1)?.turn_id || "",
        "会話", "", "intervention", null, false, false,
        { reasonCode: gateEvent.controlReasonCode, evidenceTurnIds: gateEvent.evidence_turn_ids, rationale: gateEvent.decision_rationale }
      );
      const turnId = saveOutcome(outcome, cycle, { recordDecision: false });
      gateEvent.decision = turnId ? "speak" : "error";
      gateEvent.intervention_delivery = turnId ? "delivered" : outcome.error ? "api_error" : "no_speech";
      gateEvent.completedAt = outcome.result?.completedAt || Date.now();
      if (turnId) gateEvent.turn_id = turnId;
      return outcome;
    }

    async function chooseNextParticipant(cycle) {
      if (stopExperimentRequested) return { stopped: true };

      const participantRolesGivenOpportunity = new Set(decisionEvents
        .filter((event) => ["participant_a", "participant_b"].includes(event.speaker_role)
          && event.decision === "speak")
        .map((event) => event.speaker_role));
      const requiredOpeningRole = participantRolesGivenOpportunity.size === 1
        ? participantActors.find((actor) => !participantRolesGivenOpportunity.has(actor.role))?.role || ""
        : "";
      const firstInterventionResponse = pendingIntervention?.response_turn_ids[0];
      const firstInterventionResponder = firstInterventionResponse
        ? transcript.find((turn) => turn.turn_id === firstInterventionResponse)?.speaker_role : "";
      const remainingInterventionRole = firstInterventionResponder
        ? participantActors.find((actor) => actor.role !== firstInterventionResponder)?.role || "" : "";
      const forcedRole = remainingInterventionRole || closureFollowupRole || requiredOpeningRole;
      const canRunGate = participantActionsSinceMediatorGate > 0
        && followupAttempts < maxFollowupAttempts && !pendingIntervention;
      let gateStatus = "skipped";
      let gateReason = "";
      let waitingForReplyRole = "";
      let pendingReplyTurnId = "";

      if (canRunGate) {
        const gate = await requestMediatorEngagement(cycle);
        if (stopExperimentRequested) return { stopped: true };
        participantActionsSinceMediatorGate = 0;
        gateStatus = gate.error ? "error" : gate.should_engage ? "engage" : "pass";
        gateReason = gate.reason_code || "none";
        const gateEvent = recordMediatorGateDecision(cycle, gate);
        if (gateEvent.mutual_pause_turn_ids) return { paused: true };
        if (gate.response_pending_turn_id && !forcedRole) {
          const concernRole = transcript.at(-1).speaker_role;
          waitingForReplyRole = participantActors.find((actor) => actor.role !== concernRole).role;
          pendingReplyTurnId = gate.response_pending_turn_id;
        }
        if (gate.should_engage) {
          appendMotivationEvent({
            cycle,
            states: [],
            selectedSpeakerRole: "mediator",
            selectionReasonCode: "mediator_override",
            mediatorGate: gateStatus,
            mediatorReasonCode: gateReason,
            metaEvaluatorFallback: false
          });
          const liveNodes = createExperimentLiveCycle(cycle, [mediatorActor], "仲裁者の介入判定");
          const outcome = await generateMediatorIntervention(cycle, liveNodes.get("mediator"), gateEvent);
          if (outcome.error) {
            return { error: outcome.error, states: [] };
          }
          return { mediatorSpoke: true, states: [] };
        }
      }

      const states = await requestParticipantPrivateStates(cycle);
      if (stopExperimentRequested) return { stopped: true, states };
      const scored = await requestMetaMotivationScores(states, cycle);
      if (stopExperimentRequested) return { stopped: true, states, scores: scored };
      const latestTurn = transcript[transcript.length - 1];
      const latestParticipantTurn = [...transcript].reverse()
        .find((turn) => ["participant_a", "participant_b"].includes(turn.speaker_role));
      const directReplyRole = latestTurn
        ? states.find((state) => state.reply_to_turn_id === latestTurn.turn_id
          && state.participant_role !== latestTurn.speaker_role)?.participant_role || ""
        : "";
      const role = chooseParticipantRole(scored, forcedRole || waitingForReplyRole || directReplyRole, states);
      const rawPreferredRole = scored.participant_a === scored.participant_b ? ""
        : scored.participant_a > scored.participant_b ? "participant_a" : "participant_b";
      const turnOrderReason = directReplyRole === role && !forcedRole
        ? "direct_question_response"
        : latestParticipantTurn?.speaker_role === role ? "new_point_continuation"
          : latestParticipantTurn && rawPreferredRole === latestParticipantTurn.speaker_role && role !== rawPreferredRole
            ? "recent_speaker_cooldown" : "";
      const selectionReasonCode = remainingInterventionRole
        ? "intervention_followup"
        : closureFollowupRole
        ? "closure_followup"
        : requiredOpeningRole
        ? "opening_baseline"
        : waitingForReplyRole
        ? "mediator_waiting_for_reply"
        : turnOrderReason || (scored.fallback ? "meta_evaluator_fallback"
          : scored.participant_a === scored.participant_b ? "tie_break" : "highest_motivation");
      appendMotivationEvent({
        cycle,
        states,
        scores: scored,
        selectedSpeakerRole: role,
        selectionReasonCode,
        mediatorGate: gateStatus,
        mediatorReasonCode: gateReason,
        metaEvaluatorFallback: scored.fallback
      });
      if (closureFollowupRole === role) closureFollowupRole = "";
      return {
        actor: participantActors.find((actor) => actor.role === role),
        state: states.find((item) => item.participant_role === role),
        pendingReplyTurnId,
        scores: scored,
        selectionReasonCode,
        fallback: scored.fallback || states.some((state) => state.fallback),
        states
      };
    }

    // The initial speaker is selected from both participants' private states; ties rotate across cases and replications.
    if (!sharedOpeningTurns?.length) {
    responseCounts.set(0, 0);
    updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: 1, cycleLimit, completedResponses: 0, phase: "開始時の発言", callsCompleted, callsMaximum, usage: totalUsage });
    const firstSelection = await chooseNextParticipant(0);
    if (firstSelection.stopped || stopExperimentRequested) sessionEndReason = "stopped";
    else if (firstSelection.error) sessionEndReason = "api_error";
    else if (!firstSelection.actor) sessionEndReason = "api_error";
    else {
      const firstActor = firstSelection.actor;
      const firstLiveNodes = createExperimentLiveCycle(0, [firstActor], "開始時の発言 1/2");
      const firstOpeningOutcome = await requestActorOutcome(
        firstActor,
        0,
        firstLiveNodes.get(firstActor.role),
        firstSelection.state?.reply_to_turn_id || "",
        "開始時の発言",
        "",
        "conversation",
        firstSelection.state
      );
      lastSelectedParticipantRole = firstActor.role;
      saveOutcome(firstOpeningOutcome, 0, {
        controlReasonCode: firstSelection.selectionReasonCode,
        controlFallback: firstSelection.fallback
      });
      if (firstOpeningOutcome.error) sessionEndReason = "api_error";
      else if (stopExperimentRequested) sessionEndReason = "stopped";
    }

    if (sessionEndReason === "cycle_limit") {
      let secondSelection = await chooseNextParticipant(0);
      while (secondSelection.mediatorSpoke && !secondSelection.error && !secondSelection.stopped && !stopExperimentRequested) {
        secondSelection = await chooseNextParticipant(0);
      }
      if (secondSelection.stopped || stopExperimentRequested) sessionEndReason = "stopped";
      else if (secondSelection.error) sessionEndReason = "api_error";
      else if (!secondSelection.actor) sessionEndReason = "api_error";
      else {
        responseCounts.set(0, 0);
        const secondLiveNodes = createExperimentLiveCycle(0, [secondSelection.actor], "開始時の発言 2/2");
        const firstTurn = transcript[transcript.length - 1];
        const secondOutcome = await requestActorOutcome(
          secondSelection.actor,
          0,
          secondLiveNodes.get(secondSelection.actor.role),
          secondSelection.state?.reply_to_turn_id || firstTurn?.turn_id || "",
          "開始時の発言",
          "",
          "conversation",
          secondSelection.state
        );
        lastSelectedParticipantRole = secondSelection.actor.role;
        saveOutcome(secondOutcome, 0, {
          controlReasonCode: secondSelection.selectionReasonCode,
          controlFallback: secondSelection.fallback
        });
        if (secondOutcome.error) sessionEndReason = "api_error";
        else if (stopExperimentRequested) sessionEndReason = "stopped";
      }
    }

    }
    const openingTranscriptFingerprint = textFingerprint(transcript
      .filter((turn) => turn.speaker_role === "participant_a" || turn.speaker_role === "participant_b")
      .map((turn) => turn.speaker_role + ":" + turn.content)
      .join("\n"));
    const openingReused = Boolean(sharedOpeningTurns?.length);

    for (let slot = 0; slot < maxFollowupAttempts && sessionEndReason === "cycle_limit"; slot += 1) {
      if (stopExperimentRequested) {
        sessionEndReason = "stopped";
        break;
      }
      const cycle = currentCycleForAttempt(slot);
      cyclesUsed = cycle;
      responseCounts.set(cycle, 0);

      let selection = await chooseNextParticipant(cycle);
      while (selection.mediatorSpoke && !selection.error && !selection.stopped && !stopExperimentRequested) {
        selection = await chooseNextParticipant(cycle);
      }
      if (selection.stopped || stopExperimentRequested) {
        sessionEndReason = "stopped";
        break;
      }
      if (selection.paused) {
        sessionEndReason = "mutual_pause";
        break;
      }
      if (selection.error) {
        sessionEndReason = "api_error";
        break;
      }
      const actor = selection.actor;
      if (!actor) {
        sessionEndReason = "api_error";
        break;
      }
      const responseToIntervention = pendingIntervention?.response_status === "pending" ? pendingIntervention.turn_id : "";
      const responseAnchor = selection.pendingReplyTurnId || selection.state?.reply_to_turn_id
        || transcript[transcript.length - 1]?.turn_id
        || "";
      const liveNodes = createExperimentLiveCycle(cycle, [actor], "会話ターン " + (slot + 1));
      let outcome = await requestActorOutcome(
        actor,
        cycle,
        liveNodes.get(actor.role),
        responseAnchor,
        "会話",
        responseToIntervention,
        "conversation",
        selection.state,
        false,
        hasRepeatedParticipantStyle(actor.role)
      );
      const styleEchoHintApplied = outcome.styleEchoHintApplied === true;
      if (!outcome.error && ["participant_a", "participant_b"].includes(actor.role)) {
        const repetitionCheck = await reviewParticipantRepetition(actor, outcome.content, cycle);
        repetitionCheck.retryApplied = false;
        if (repetitionCheck.repetitive && !stopExperimentRequested) {
          const revisedOutcome = await requestActorOutcome(
            actor,
            cycle,
            liveNodes.get(actor.role),
            responseAnchor,
            "会話",
            responseToIntervention,
            "conversation",
            selection.state,
            true,
            styleEchoHintApplied
          );
          if (!revisedOutcome.error) {
            outcome = revisedOutcome;
            repetitionCheck.status = "retry_applied";
            repetitionCheck.retryApplied = true;
          } else {
            repetitionCheck.status = "retry_failed";
            repetitionCheck.rationale = "重複判定後の言い直しに失敗したため、最初の応答を保存しました。";
            updateExperimentLiveActor(liveNodes.get(actor.role), "発言", outcome.content, "is-speaking");
          }
        }
        outcome.repetitionCheck = repetitionCheck;
      }
      outcome.styleEchoHintApplied = styleEchoHintApplied;
      lastSelectedParticipantRole = actor.role;
      const turnId = saveOutcome(outcome, cycle, {
        controlReasonCode: selection.selectionReasonCode,
        controlFallback: selection.fallback
      });
      followupAttempts = slot + 1;
      cyclesUsed = Math.min(cycleLimit, Math.ceil(followupAttempts / 2));
      if (outcome.error) {
        sessionEndReason = "api_error";
        break;
      }
      if (turnId) {
        if (outcome.resolutionSignal) {
          const resolutionTurnIds = resolutionTurnIdsByCycle.get(cycle) || {};
          resolutionTurnIds[actor.role] = turnId;
          resolutionTurnIdsByCycle.set(cycle, resolutionTurnIds);
          if (resolutionTurnIds.participant_a && resolutionTurnIds.participant_b) {
            const evidenceTurnIds = [resolutionTurnIds.participant_a, resolutionTurnIds.participant_b];
            const closureEvent = await confirmMutualAcceptance(cycle, evidenceTurnIds);
            if (stopExperimentRequested) {
              sessionEndReason = "stopped";
              break;
            }
            resolutionEvents.push({
              cycle,
              participant_ids: participantActors.map((participantActor) => participantActor.profile.id),
              evidence_turn_ids: evidenceTurnIds,
              closure_event_id: closureEvent.closure_id,
              closure_outcome: closureEvent.outcome
            });
            if (closureEvent.outcome === "accepted_by_both") {
              sessionEndReason = "mutual_resolution";
              break;
            }
            resolutionTurnIdsByCycle.delete(cycle);
            const nonAcceptingRoles = closureEvent.decisions
              .filter((decision) => decision.decision !== "accept")
              .map((decision) => participantActors.find((participantActor) => participantActor.profile.id === decision.participant_id)?.role)
              .filter(Boolean);
            closureFollowupRole = nonAcceptingRoles.length === 1
              ? nonAcceptingRoles[0]
              : closureEvents.length % 2 === 1 ? firstParticipantRole
                : firstParticipantRole === "participant_a" ? "participant_b" : "participant_a";
          }
        }
      }
      if (stopExperimentRequested) {
        sessionEndReason = "stopped";
        break;
      }
    }

    const participantsWithOpportunity = new Set(decisionEvents
      .filter((event) => ["participant_a", "participant_b"].includes(event.speaker_role)
        && event.decision === "speak")
      .map((event) => event.speaker_role));
    if (sessionEndReason === "cycle_limit" && participantsWithOpportunity.size === 2
      && participantActionsSinceMediatorGate > 0 && !pendingIntervention) {
      const finalCycle = cyclesUsed || 1;
      if (stopExperimentRequested) sessionEndReason = "stopped";
      else {
        const finalGate = await requestMediatorEngagement(finalCycle);
        if (stopExperimentRequested) sessionEndReason = "stopped";
        else {
          const finalGateEvent = recordMediatorGateDecision(finalCycle, finalGate);
          const mutuallyPaused = Boolean(finalGateEvent.mutual_pause_turn_ids);
          appendMotivationEvent({
            cycle: finalCycle,
            states: [],
            scores: null,
            selectedSpeakerRole: finalGate.should_engage ? "mediator" : "",
            selectionReasonCode: mutuallyPaused ? "mutual_pause" : finalGate.should_engage ? "mediator_override_at_limit" : "turn_limit",
            mediatorGate: finalGateEvent.gate_decision,
            mediatorReasonCode: finalGate.reason_code,
            metaEvaluatorFallback: false
          });
          if (mutuallyPaused) sessionEndReason = "mutual_pause";
          else if (finalGate.should_engage && !finalGate.error) {
            const finalLiveNodes = createExperimentLiveCycle(finalCycle, [mediatorActor], "上限時の仲裁判断");
            const finalOutcome = await generateMediatorIntervention(finalCycle, finalLiveNodes.get("mediator"), finalGateEvent);
            if (finalOutcome.error) sessionEndReason = "api_error";
          }
        }
      }
    }
    for (const event of interventionEvents) {
      if (event.response_status === "pending") event.response_status = event.response_turn_ids.length ? "observed"
        : sessionEndReason === "stopped" ? "stopped"
          : sessionEndReason === "api_error" ? "api_error"
            : sessionEndReason === "all_passed" ? "participants_passed" : "no_post_intervention_utterance";
    }

    let proposalAssessment = { status: "not_applicable", proposal: null, usage: null };
    if (runOptions.studyProtocol === "emotion-satisfaction-paired-v1") {
      updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "提案の確認", callsCompleted, callsMaximum, usage: totalUsage });
      try {
        const extracted = await requestStudyProposalAssessment(
          evaluator.id,
          [participantA.id, participantB.id, mediator.id],
          debateConfig,
          transcript
        );
        proposalAssessment = {
          status: ["eligible", "no_proposal", "ambiguous", "extraction_error"].includes(extracted?.status) ? extracted.status : "extraction_error",
          proposal: extracted?.status === "eligible" && extracted.proposal ? extracted.proposal : null,
          usage: extracted?.usage || null,
          error: extracted?.error || ""
        };
        addUsage(totalUsage, extracted?.usage);
        recordModeUsage("study_proposal_extraction", extracted?.usage, proposalAssessment.status === "extraction_error");
      } catch (error) {
        proposalAssessment = { status: "extraction_error", proposal: null, usage: null, error: error.message };
        recordModeUsage("study_proposal_extraction", null, true);
        totalUsage.complete = false;
      } finally {
        callsCompleted += 1;
        updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "提案の確認", callsCompleted, callsMaximum, usage: totalUsage });
      }
    }

    for (const actor of roles.slice(0, 2)) {
      if (stopExperimentRequested) {
        sessionEndReason = "stopped";
        break;
      }
      setExperimentStatus(`${actor.profile.name} の終了後回答を取得しています。`);
      updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "参加者回答", callsCompleted, callsMaximum, usage: totalUsage });
      let feedbackCallCount = 0;
      try {
        let result = null;
        let parsed = null;
        let lastFeedbackError = null;
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          feedbackCallCount += 1;
          try {
            result = await requestExperimentTurn(
              actor.configured.id,
              { role: actor.role, ...actor.profile },
              "feedback",
              debateConfig,
              transcript,
              {
                silenceEvents,
                ...(runOptions.studyProtocol ? { studyProtocol: runOptions.studyProtocol } : {}),
                ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v1" && proposalAssessment.status === "eligible" && proposalAssessment.proposal
                  ? { proposalAssessmentCandidate: proposalAssessment.proposal } : {})
              }
            );
            parsed = parseParticipantFeedback(result.content);
            if (parsed && runOptions.studyProtocol === "emotion-satisfaction-paired-v2") {
              delete parsed.proposal_acceptance_score;
              delete parsed.proposal_assessment_status;
              delete parsed.proposal_evidence_turn_id;
              delete parsed.private_acceptance_score;
            }
            const validCore = result.finishReason !== "length" && parsed && Number.isInteger(parsed.satisfaction_score)
              && (["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(runOptions.studyProtocol)
                ? parsed.felt_understood_by_other_people_status === "scored"
                  && (runOptions.studyProtocol !== "emotion-satisfaction-paired-v1" || proposalAssessment.status !== "eligible" || Number.isInteger(parsed.proposal_acceptance_score))
                : ["scored", "not_applicable"].includes(parsed.felt_understood_by_other_people_status));
            if (validCore || attempt === 2) break;
            lastFeedbackError = new Error("終了後回答の必須項目が不足しています。再回答を依頼します。");
          } catch (error) {
            lastFeedbackError = error;
            if (attempt === 2) throw error;
          }
        }
        if (!result) throw lastFeedbackError || new Error("終了後回答を取得できませんでした。");
        recordModeUsage("feedback", result.usage);
        rememberPromptFingerprint(actor, "feedback", result.effectiveSystemPromptFingerprint);
        addUsage(totalUsage, result.usage);
        usageByActor[actor.role] ||= { promptTokens: 0, completionTokens: 0, totalTokens: 0, complete: true };
        addUsage(usageByActor[actor.role], result.usage);
        if (parsed && !transcript.some((turn) => turn.speaker_role === "mediator")) {
          parsed.felt_understood_score = null;
        }
        if (parsed && runOptions.studyProtocol === "emotion-satisfaction-paired-v1") {
          if (proposalAssessment.status === "eligible") {
            parsed.proposal_assessment_status = Number.isInteger(parsed.proposal_acceptance_score) ? "rated" : "feedback_error";
          } else {
            parsed.proposal_acceptance_score = null;
            parsed.proposal_assessment_status = proposalAssessment.status;
          }
          parsed.proposal_evidence_turn_id = proposalAssessment.proposal?.evidence_turn_id || "";
        }
        const feedbackStatus = result.finishReason === "length" ? "output_limit"
          : !parsed ? "invalid_response"
            : !Number.isInteger(parsed.satisfaction_score) ? "missing_satisfaction"
              : parsed.felt_understood_by_other_people_status !== "scored" && ["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(runOptions.studyProtocol)
                || parsed.felt_understood_by_other_people_status === "missing" ? "missing_other_understanding"
                : proposalAssessment.status === "eligible" && !Number.isInteger(parsed?.proposal_acceptance_score)
                  && parsed?.proposal_assessment_status !== "not_applicable" ? "missing_proposal_score" : "complete";
        const feedbackError = feedbackStatus === "output_limit" ? "終了後回答が出力上限で途切れました。"
          : feedbackStatus === "invalid_response" ? "終了後回答をJSONとして読み取れませんでした。"
            : feedbackStatus === "missing_satisfaction" ? "必須の満足度スコアがありません。"
              : feedbackStatus === "missing_other_understanding" ? "他者理解の回答がありません。"
                : feedbackStatus === "missing_proposal_score" ? "共通提案の受容スコアまたはNA回答がありません。" : "";
        participantFeedback.push({
          participant_id: actor.profile.id,
          ...(parsed || {}),
          ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v1" ? {
            proposal_assessment_status: proposalAssessment.status === "eligible"
              ? parsed && Number.isInteger(parsed.proposal_acceptance_score) ? "rated" : "feedback_error"
              : proposalAssessment.status,
            proposal_evidence_turn_id: proposalAssessment.proposal?.evidence_turn_id || "",
            ...(proposalAssessment.status !== "eligible" ? { private_acceptance_score: null } : {})
          } : {}),
          feedback_attempts: feedbackCallCount,
          feedback_status: feedbackStatus,
          feedback_finish_reason: String(result.finishReason || "").slice(0, 40),
          ...(feedbackError ? { feedback_error: feedbackError } : {})
        });
      } catch (error) {
        recordModeUsage("feedback", null, true);
        totalUsage.complete = false;
        usageByActor[actor.role] ||= { promptTokens: 0, completionTokens: 0, totalTokens: 0, complete: true };
        usageByActor[actor.role].complete = false;
        participantFeedback.push({
          participant_id: actor.profile.id,
          satisfaction_score: null, process_satisfaction_score: null, felt_understood_score: null,
          felt_understood_by_other_people_score: null, felt_understood_by_other_people_status: "missing",
          ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v1" ? {
            proposal_acceptance_score: null,
            proposal_assessment_status: proposalAssessment.status === "eligible" ? "feedback_error" : proposalAssessment.status,
            proposal_evidence_turn_id: proposalAssessment.proposal?.evidence_turn_id || ""
          } : {}),
          feedback_attempts: feedbackCallCount,
          safe_to_speak_score: null,
          ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v2" ? {} : { private_acceptance_score: null }),
          final_position: "", unspoken_concerns: "",
          feedback_status: "api_error", feedback_finish_reason: "", feedback_error: error.message
        });
      } finally {
        callsCompleted += Math.max(1, feedbackCallCount);
        updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "参加者回答", callsCompleted, callsMaximum, usage: totalUsage });
      }
    }

    const scoreSummary = (field) => {
      const values = participantFeedback.map((item) => item[field]).filter((value) => Number.isInteger(value) && value >= 0 && value <= 10);
      return { score: values.length === 2 ? values.reduce((sum, value) => sum + value, 0) / 2 : null, validCount: values.length, status: values.length === 2 ? "complete" : "incomplete" };
    };
    const studyOutcome = ["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(runOptions.studyProtocol) ? {
      feltUnderstoodByOtherPeople: scoreSummary("felt_understood_by_other_people_score"),
      ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v1" ? {
      sharedProposalAcceptance: proposalAssessment.status === "eligible"
        ? scoreSummary("proposal_acceptance_score")
        : { score: null, validCount: 0, status: proposalAssessment.status }
      } : {})
    } : null;

    if (stopExperimentRequested) sessionEndReason = "stopped";
    setExperimentStatus(`「${selectedCase.title}」の実験ログを保存しています。`);
    updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "ログ保存", callsCompleted, callsMaximum, usage: totalUsage });

    const participantSnapshots = roles.map((actor) => ({
      ...actor.configured,
      role: actor.role,
      configuredModel: EXPERIMENT_MODEL,
      model: actor.role === "mediator" ? EXPERIMENT_MEDIATOR_SPEECH_MODEL : EXPERIMENT_MODEL,
      configuredTemperature: actor.configured.temperature,
      configuredMaxTokens: actor.configured.maxTokens,
      maxTokens: Math.min(Number(actor.configured.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS),
      reasoningEffort: "none",
      effectiveSystemPrompt: actor.effectiveSystemPrompt || "",
      promptFingerprints: actor.promptFingerprints || {}
    }));
    const comparisonSettings = {
      participantAId: participantA.id,
      participantAPromptFingerprint: promptFingerprint(participantA),
      participantAModel: EXPERIMENT_MODEL,
      participantAEndpoint: participantA.endpoint,
      participantATemperature: participantA.temperature,
      participantAMaxTokens: participantA.maxTokens,
      participantBId: participantB.id,
      participantBPromptFingerprint: promptFingerprint(participantB),
      participantBModel: EXPERIMENT_MODEL,
      participantBEndpoint: participantB.endpoint,
      participantBTemperature: participantB.temperature,
      participantBMaxTokens: participantB.maxTokens,
      mediatorModel: EXPERIMENT_MEDIATOR_SPEECH_MODEL,
      mediatorGateModel: EXPERIMENT_MODEL,
      mediatorGatePolicy: "response-and-pause-v4",
      mediatorSpeechPolicy: "transcript-grounded-actions-v1",
      participantFeedbackPolicy: "overall-satisfaction-neutral-anchors-v2",
      interventionContextPolicy: "gate-evidence-and-rationale-v2",
      interventionFollowupPolicy: "both-participants-before-reentry-v1",
      mediatorPromptId: mediator.experimentPromptId || "",
      mediatorPromptName: mediator.experimentPromptName || "",
      mediatorPromptVersion: mediator.experimentPromptVersion || null,
      mediatorPromptFingerprint: promptFingerprint(mediator),
      mediatorEndpoint: mediator.endpoint,
      mediatorTemperature: mediator.temperature,
      mediatorMaxCompletionTokens: EXPERIMENT_MAX_COMPLETION_TOKENS,
      evaluatorModel: EXPERIMENT_MODEL,
      evaluatorEndpoint: evaluator.endpoint,
      evaluatorTemperature: 0,
      evaluatorMaxCompletionTokens: EXPERIMENT_EVALUATOR_MAX_COMPLETION_TOKENS,
      evaluatorReasoningEffort: "none",
      motivationProtocol: "participant-inner-state-meta-score-no-pass-novelty-v4",
      metaEvaluatorModel: EXPERIMENT_MODEL,
      metaEvaluatorEndpoint: evaluator.endpoint,
      metaEvaluatorMaxCompletionTokens: 300,
      cycleLimit,
      cyclesUsed,
      openingTranscriptFingerprint,
      conversationOrder: "participants_motivation_meta_score_no_pass_novelty_v2",
      outcomeEvaluationProtocol: "mediator-outcomes-v12",
      icsScoringVersion: "mutual-item-min-v2",
      mediatorContextPolicy: "case_and_transcript_only",
      agreementItemVersion: "case-agreement-items-v1"
    };
    const experiment = {
      protocol: "freeflow-mediated-dialogue-v1",
      evaluationProtocol: "mediator-outcomes-v12",
      batchRunId: runOptions.batchRunId || "",
      batchCaseIndex: runOptions.batchCaseIndex || null,
      batchCaseCount: runOptions.batchCaseCount || null,
      batchReplicateIndex: runOptions.replicateIndex || null,
      studyProtocol: runOptions.studyProtocol || "",
      studyCondition: runOptions.studyCondition || "legacy",
      studyPilot: Boolean(runOptions.studyPilot),
      ...(runOptions.studyProtocol === "emotion-satisfaction-paired-v1" ? { proposalAssessment: {
        status: proposalAssessment.status,
        proposal: proposalAssessment.proposal,
        error: proposalAssessment.error || ""
      } } : {}),
      studyOutcome,
      pairId: runOptions.pairId || "",
      pairOrder: runOptions.pairOrder || null,
      sharedOpeningFingerprint: sharedOpeningTurns?.length ? openingTranscriptFingerprint : "",
      conversationOrder: "participants_motivation_meta_score_no_pass_novelty_v2",
      motivationProtocol: "participant-inner-state-meta-score-no-pass-novelty-v4",
      mediatorContextPolicy: "case_and_transcript_only",
      openingReused,
      openingTranscriptFingerprint,
      emotionGroup: selectedCase.emotionGroup || "practical_or_mixed",
      caseId: selectedCase.id,
      caseTitle: selectedCase.title,
      domain: selectedCase.domain,
      mediatorPrompt: {
        promptId: runOptions.studyProtocol ? "" : mediator.experimentPromptId || "",
        name: runOptions.studyProtocol ? "研究共通ベースライン" : mediator.experimentPromptName || (String(mediator.experimentPrompt || "").trim() ? "未登録プロンプト" : "アプリ共通指示"),
        version: runOptions.studyProtocol ? 1 : mediator.experimentPromptVersion || null,
        fingerprint: runOptions.studyProtocol ? textFingerprint(`${runOptions.studyProtocol}:shared-neutral-mediator`) : promptFingerprint(mediator),
        prompt: runOptions.studyProtocol ? "アプリ共通仲裁指示（参加者設定の比較プロンプトとゲートマーカーを無視）" : mediator.experimentPrompt || ""
      },
      model: EXPERIMENT_MODEL,
      reasoningEffort: "none",
      maxCompletionTokens: EXPERIMENT_MAX_COMPLETION_TOKENS,
      cycleLimit,
      cyclesUsed,
      sessionEndReason,
      usage: completeUsage(totalUsage),
      usageByActor: Object.fromEntries(Object.entries(usageByActor).map(([role, usage]) => [role, completeUsage(usage)])),
      usageByMode: Object.fromEntries(Object.entries(usageByMode).map(([mode, usage]) => [mode, completeUsage(usage)])),
      controlPromptFingerprints,
      comparisonSettings,
      agreementItemVersion: "case-agreement-items-v1",
      agreementItems: selectedCase.agreementItems,
      participantProfiles: selectedCase.participants,
      participantFeedback,
      closureEvents,
      motivationEvents,
      silenceEvents,
      interventionEvents,
      resolutionEvents,
      decisionEvents,
      variantLabel,
      objective: selectedCase.objective,
      constraints: selectedCase.constraints,
      evaluationFocus: selectedCase.evaluationFocus
    };

    let savedLog = null;
    try {
      savedLog = await fetchJson("/api/debate/logs", {
        method: "POST",
        body: JSON.stringify({
          debateConfig,
          transcript,
          participants: participantSnapshots,
          experiment
        })
      });
      selectedSavedLogId = savedLog.id;
    } catch (error) {
      if (!isBatchItem) {
        renderExperimentResult(selectedCase, variantLabel, null, completeUsage(totalUsage), null, cyclesUsed, sessionEndReason);
        setExperimentStatus(`会話は終了しましたが、ログ保存に失敗しました: ${error.message}`);
      }
      return { selectedCase, savedLog: null, evaluation: null, cyclesUsed, sessionEndReason, callsCompleted, usage: completeUsage(totalUsage), error: `ログ保存に失敗しました: ${error.message}` };
    }

    let evaluation = null;
    let evaluationError = "";
    if (stopExperimentRequested) {
      evaluationError = "停止要求により評価を省略しました";
      setExperimentStatus("途中までの会話ログを保存しました。停止要求により、追加の評価APIは呼び出していません。");
    } else {
      try {
        isEvaluationRunning = true;
        const evaluationApiCalls = decisionEvents.some((event) => event.speaker_role === "mediator") ? 2 : 1;
        setExperimentStatus(`会話ログを保存しました。独立評価AIが会話結果と仲裁者の判断を評価しています（通常${evaluationApiCalls}回、根拠不足の介入があれば再評価で最大1回追加）。`);
        updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "評価", callsCompleted, callsMaximum, usage: totalUsage });
        evaluation = await requestEvaluationWithRetry(
          () => fetchJson(`/api/debate/logs/${encodeURIComponent(savedLog.id)}/evaluations`, {
            method: "POST",
            body: JSON.stringify({ evaluatorId })
          }),
          {
            expectedProtocol: CURRENT_OUTCOME_EVALUATION_PROTOCOL,
            shouldStop: () => stopExperimentRequested,
            onRetry: (attempt, error) => {
              setExperimentStatus(`独立評価に失敗したため再試行しています（${attempt}/${EVALUATION_REQUEST_MAX_ATTEMPTS}回目）: ${error.message}`);
              updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "評価を再試行中", callsCompleted, callsMaximum, usage: totalUsage });
            },
            recoverSavedEvaluation: async () => {
              const log = await fetchJson(`/api/debate/logs/${encodeURIComponent(savedLog.id)}`);
              const latest = Array.isArray(log.evaluations) ? log.evaluations.at(-1) : null;
              return log.experiment?.evaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL
                && latest?.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL ? latest : null;
            }
          }
        );
        addUsage(totalUsage, evaluation?.usage);
        recordModeUsage("outcome_evaluation", evaluation?.usage, !evaluation);
        selectedSavedLogId = savedLog.id;
      } catch (error) {
        evaluationError = error.message;
        recordModeUsage("outcome_evaluation", null, true);
        totalUsage.complete = false;
        if (!isBatchItem) setExperimentStatus(`会話ログを保存しましたが、評価未完了です。ログ画面から再評価できます: ${error.message}`);
      } finally {
    callsCompleted += Number.isInteger(evaluation?.apiCallCount)
      ? evaluation.apiCallCount
      : ["mediator-outcomes-v7", "mediator-outcomes-v8", "mediator-outcomes-v9", "mediator-outcomes-v10", "mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation?.protocol) && decisionEvents.some((event) => event.speaker_role === "mediator") ? 2 : 1;
        isEvaluationRunning = false;
        updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: "評価", callsCompleted, callsMaximum, usage: totalUsage });
      }
    }
    if (!isBatchItem) {
      renderExperimentResult(selectedCase, variantLabel, savedLog, completeUsage(totalUsage), evaluation, cyclesUsed, sessionEndReason);
      if (stopExperimentRequested && !evaluation) {
        setExperimentStatus("実験を停止し、途中ログを保存しました。参加者回答と独立評価は省略しています。");
      } else if (stopExperimentRequested && evaluation) {
        setExperimentStatus("停止要求を受け付けました。実行中だった独立評価を完了し、次の実行には進みませんでした。");
      } else if (evaluation) setExperimentStatus(sessionEndReason === "api_error"
        ? "一部API応答は失敗しましたが、取得できた会話・参加者回答・独立評価を保存しました。"
        : "会話・参加者回答・独立評価を保存しました。");
      const evaluationComplete = evaluation?.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL && !evaluationError;
      experimentProgressLabel = evaluationComplete ? "完了" : "評価未完了";
      updateExperimentProgress({ caseTitle: selectedCase.title, topic: selectedCase.topic, caseIndex, caseCount, cycle: cyclesUsed, cycleLimit, phase: evaluationComplete ? "完了" : "評価未完了", callsCompleted, callsMaximum, usage: totalUsage });
    }
    if (!isBatchItem && !logViewerNode.classList.contains("hidden")) {
      await renderSavedLogs();
    }
    return { selectedCase, variantLabel, savedLog, evaluation, cyclesUsed, sessionEndReason, callsCompleted, usage: completeUsage(totalUsage), evaluationError };
  } catch (error) {
    if (!isBatchItem) setExperimentStatus(`実験に失敗しました: ${error.message}`);
    return { selectedCase, variantLabel, savedLog: null, evaluation: null, callsCompleted, error: error.message };
  } finally {
    isExperimentRunning = false;
    if (!isBatchItem) {
      finishExperimentProgress(stopExperimentRequested ? "停止しました" : experimentProgressLabel);
      experimentLivePanel.classList.add("hidden");
      stopExperimentRequested = false;
    }
    updateExperimentReadiness();
  }
}

function renderBatchEvaluationReports(batchEvaluation = null, errorMessage = "") {
  const reports = Array.isArray(batchEvaluation?.reports) ? batchEvaluation.reports : [];
  if (!reports.length && !errorMessage) return "";
  const conditionMarkup = reports.map((report) => `
    <section class="batch-overall-condition">
      ${reports.length > 1 ? `<h5>条件: ${escapeHtml(report.conditionLabel || "条件未設定")}</h5>` : ""}
      <p>${escapeHtml(report.overallAssessment || "総合所見がありません")}</p>
      ${report.recurringStrengths?.length ? `<h5>複数ケースで確認された強み</h5><ul>${report.recurringStrengths.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      ${report.recurringChallenges?.length ? `<h5>複数ケースで確認された課題</h5><ul>${report.recurringChallenges.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      ${report.caseSpecificNotes?.length ? `<h5>ケース固有の所見</h5><ul>${report.caseSpecificNotes.map((item) => `<li><strong>${escapeHtml(item.caseTitle || item.caseId)}:</strong> ${escapeHtml(item.note)}</li>`).join("")}</ul>` : ""}
      <p class="muted">評価対象 ${escapeHtml(report.evaluatedRunCount)}/${escapeHtml(report.runCount)}実行・${escapeHtml(report.evaluatedCaseCount)}/${escapeHtml(report.caseCount)}ケース${report.missingEvaluationCount ? `（${escapeHtml(report.missingEvaluationCount)}実行は個別評価なし）` : ""} / 確信度 ${Math.round((Number(report.confidence) || 0) * 100)}% / 評価AI ${escapeHtml(report.evaluator?.name || "不明")}</p>
      ${report.limitations?.length ? `<small>${report.limitations.map(escapeHtml).join("。")}</small>` : ""}
    </section>
  `).join("");
  const errors = Array.isArray(batchEvaluation?.errors) ? batchEvaluation.errors : [];
  const errorMarkup = [...errors.map((item) => `${item.conditionLabel || "条件"}: ${item.message || "評価に失敗しました"}`), errorMessage]
    .filter(Boolean).map((item) => `<p class="batch-overall-error">${escapeHtml(item)}</p>`).join("");
  return `<section class="batch-overall-evaluation"><h4>連続実験の総合所見</h4>${conditionMarkup}${errorMarkup}<small>総合所見はケース間の傾向を文章でまとめたものです。数値指標はケース別評価をケース内平均後、ケース間を等しい重みで集計し、単一の総合点にはまとめません。</small></section>`;
}

function renderExperimentBatchResults(results, totalCases, variantLabel, runTitle = "連続シミュレーション", batchEvaluation = null, batchEvaluationError = "") {
  experimentResultNode.classList.remove("hidden");
  const evaluatedCount = results.filter((result) => result.evaluation).length;
  const savedCount = results.filter((result) => result.savedLog).length;
  const measuredUsage = results.map((result) => result.usage).filter((usage) => usage
    && ["promptTokens", "completionTokens", "totalTokens"].every((key) => Number.isInteger(usage[key])));
  const batchUsage = (batchEvaluation?.reports || []).map((report) => report.usage).filter((usage) => usage
    && ["promptTokens", "completionTokens", "totalTokens"].every((key) => Number.isInteger(usage[key])));
  const allMeasuredUsage = [...measuredUsage, ...batchUsage];
  const usageSummary = allMeasuredUsage.length
    ? `使用量（${allMeasuredUsage.length}応答で取得）: 入力 ${allMeasuredUsage.reduce((sum, usage) => sum + usage.promptTokens, 0)} / 出力 ${allMeasuredUsage.reduce((sum, usage) => sum + usage.completionTokens, 0)} / 合計 ${allMeasuredUsage.reduce((sum, usage) => sum + usage.totalTokens, 0)} トークン`
    : "トークン使用量はまだ取得できていません";
  const studyGroups = new Map();
  results.filter((result) => ["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(result.savedLog?.experiment?.studyProtocol))
    .forEach((result) => {
      const label = result.savedLog.experiment.variantLabel || result.variantLabel || "条件未設定";
      const outcome = result.savedLog.experiment.studyOutcome;
      if (!studyGroups.has(label)) studyGroups.set(label, { understood: [], proposal: [], statuses: new Map(), protocol: result.savedLog.experiment.studyProtocol });
      const group = studyGroups.get(label);
      if (Number.isFinite(outcome?.feltUnderstoodByOtherPeople?.score)) group.understood.push(outcome.feltUnderstoodByOtherPeople.score);
      if (group.protocol === "emotion-satisfaction-paired-v1") {
        if (Number.isFinite(outcome?.sharedProposalAcceptance?.score)) group.proposal.push(outcome.sharedProposalAcceptance.score);
        const status = result.savedLog.experiment.proposalAssessment?.status || "extraction_error";
        group.statuses.set(status, (group.statuses.get(status) || 0) + 1);
      }
    });
  const studyOutcomeMarkup = studyGroups.size ? `<section class="batch-overall-evaluation"><h4>${escapeHtml(runTitle)}: 感情納得のケース別集計</h4>${[...studyGroups.entries()].map(([label, group]) => `<section class="batch-overall-condition"><h5>${escapeHtml(label)}</h5><p>他者に理解された実感: ${group.understood.length ? `${(group.understood.reduce((sum, score) => sum + score, 0) / group.understood.length).toFixed(2)}/10（${group.understood.length}ケース）` : "未完了（2名の回答が揃ったケースなし）"}${group.protocol === "emotion-satisfaction-paired-v1" ? ` / 共通提案の受容: ${group.proposal.length ? `${(group.proposal.reduce((sum, score) => sum + score, 0) / group.proposal.length).toFixed(2)}/10（${group.proposal.length}ケース）` : "未完了（評価可能な提案と2名の回答が揃ったケースなし）"}</p><p>提案状態: ${[...group.statuses.entries()].map(([status, count]) => `${escapeHtml(status)} ${count}件`).join(" / ")}` : ""}</p></section>`).join("")}<small>各スコアは2名の回答がそろったケースだけを含みます。ケース間は等しい重みです。</small></section>` : "";
  const resultRows = results.map((result) => {
    const title = escapeHtml(result.selectedCase?.title || "ケース不明");
    const ending = result.sessionEndReason
      ? ` / ${escapeHtml(result.cyclesUsed ?? "-")}サイクル・${escapeHtml(formatSessionEndReason(result.sessionEndReason))}`
      : "";
    let outcome = "実行に失敗しました";
    if (result.evaluation?.metrics) {
      const metrics = result.evaluation.metrics;
      const emotion = getMrqDimensionSummary(metrics, "emotional_responsiveness");
      const fairness = getMrqDimensionSummary(metrics, "balanced_noncoercive");
      outcome = `評価済み: 感情応答 ${emotion.score === null ? emotion.needsReassessment ? "根拠不足・未測定" : "機会なし" : `${emotion.score.toFixed(2)}/4 (${emotion.evaluated}/${emotion.opportunities}機会)`} / 公平さ ${fairness.score === null ? "未測定" : `${fairness.score.toFixed(2)}/4${fairness.score < 3 ? " 要確認" : ""}`} / MRQ ${metrics.MRQ?.score ?? "未測定"}${ending}`;
      if (result.sessionEndReason === "api_error") outcome += " / 会話APIエラー";
    } else if (result.savedLog) {
      outcome = result.evaluationError
        ? `ログ保存済み・評価未完了: ${escapeHtml(result.evaluationError)}${ending}`
        : `ログ保存済み・評価未完了${ending}`;
    } else if (result.error) {
      outcome = `実行失敗: ${escapeHtml(result.error)}`;
    }
    return `<li><strong>${title}${result.variantLabel ? ` / ${escapeHtml(result.variantLabel)}` : ""}${result.replicateIndex ? ` / ${result.replicateIndex}回目` : ""}</strong><span>${outcome}</span></li>`;
  }).join("");
  experimentResultNode.innerHTML = `
    <h3>${escapeHtml(runTitle)}結果: ${results.length} / ${totalCases} 件</h3>
    <p class="muted">条件: ${escapeHtml(variantLabel)} / ログ保存 ${savedCount} 件 / 評価完了 ${evaluatedCount} 件</p>
    <p class="muted">${usageSummary}</p>
    <ul class="experiment-batch-results">${resultRows}</ul>
    ${studyOutcomeMarkup}
    ${renderBatchEvaluationReports(batchEvaluation, batchEvaluationError)}
  `;
}

async function runExperimentBatch(event, options = {}) {
  event?.preventDefault();
  if (isRunning || isExperimentRunning || isBatchRunning || isEvaluationRunning) {
    setExperimentStatus("実行中のAI応答が終わってから連続シミュレーションを開始してください");
    return;
  }

  const recoveryPlan = options.recoveryPlan || null;
  const runTitle = recoveryPlan?.runTitle || options.title || "連続シミュレーション";
  const config = recoveryPlan?.config || {
    participantAId: experimentParticipantASelect.value,
    participantBId: experimentParticipantBSelect.value,
    mediatorId: experimentMediatorSelect.value,
    evaluatorId: experimentEvaluatorSelect.value,
    cycleLimit: Math.max(2, Math.min(20, Number(experimentCycleLimitInput.value) || 10)),
    variantLabel: experimentLabelInput.value.trim()
  };
  const cases = recoveryPlan
    ? recoveryPlan.tasks.map((task) => experimentCases.find((item) => item.id === task.caseId)).filter(Boolean)
    : (Array.isArray(options.cases) ? [...options.cases] : [...experimentCases]);
  const activeRecovery = recoveryPlan || createExperimentRunPlan({ runTitle, config, cases });
  const plannedTasks = activeRecovery.tasks.filter((task) => task.state !== "complete");
  const plannedConfigs = plannedTasks.map((task) => ({
    ...config,
    ...(task.config || {}),
    variantLabel: task.variantLabel || task.config?.variantLabel || config.variantLabel
  }));
  if (!cases.length || (!recoveryPlan && new Set(cases.map((item) => item.id)).size !== cases.length)
    || plannedConfigs.some((item) => !item.participantAId || !item.participantBId || !item.mediatorId || !item.evaluatorId || !item.variantLabel)) {
    setExperimentStatus("ケース、参加者AI二名、仲裁AI、評価AI、実験条件名を確認してください");
    return;
  }
  if (plannedConfigs.some((item) => new Set([item.participantAId, item.participantBId, item.mediatorId, item.evaluatorId]).size !== 4)) {
    setExperimentStatus("参加者A・B、仲裁者、評価者にはそれぞれ異なるAI設定を選んでください");
    return;
  }

  try {
    const serverStatus = await fetchJson("/api/status");
    if (serverStatus.outcomeEvaluationProtocol !== CURRENT_OUTCOME_EVALUATION_PROTOCOL
      || serverStatus.batchEvaluationProtocol !== "mediator-batch-synthesis-v1") {
      setExperimentStatus("実行中のサーバーが旧版です。サーバーを再起動して画面を再読み込みしてから連続実験を開始してください。");
      return;
    }
  } catch (error) {
    setExperimentStatus(`サーバーの評価方式を確認できませんでした: ${error.message}`);
    return;
  }

  stopExperimentRequested = false;
  isBatchRunning = true;
  setExperimentProgressVisible(true);
  [runExperimentButton, runAllCasesButton, runTwoCasesSamePromptButton, runPilotComparisonButton, runEmotionPilotButton, runEmotionFormalButton].forEach((button) => { button.disabled = true; });
  const summaryConditionCount = new Set(activeRecovery.tasks.map((task) => task.variantLabel || task.config?.variantLabel || config.variantLabel || "条件未設定")).size;
  const totalMaximumCalls = cases.length * (config.cycleLimit * 22 + 23) + summaryConditionCount * EVALUATION_REQUEST_MAX_ATTEMPTS;
  experimentResultNode.classList.remove("hidden");
  experimentResultNode.innerHTML = `<h3>${escapeHtml(runTitle)}を準備中</h3><p class="muted">最大 ${totalMaximumCalls} 回のモデル呼び出しが発生します（実際の回数は早期終了により少なくなります。連続実験の総合所見を条件ごとに1回含みます）。</p>`;
  updateExperimentProgress({ caseTitle: `${runTitle}を準備しています`, caseIndex: 0, caseCount: cases.length, cycleLimit: config.cycleLimit, phase: "準備中", callsMaximum: totalMaximumCalls });
  const sharedOpeningsByCase = new Map(activeRecovery.tasks
    .filter((task) => ["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(task.config?.studyProtocol))
    .map((task) => task.caseId)
    .filter((id, index, all) => all.indexOf(id) === index)
    .flatMap((id) => {
      const selectedCase = experimentCases.find((item) => item.id === id);
      return selectedCase ? [[id, sharedOpeningForCase(selectedCase)]] : [];
    }));
  const results = [];
  let batchEvaluation = null;
  let batchEvaluationError = "";
  let experimentProgressLabel = "失敗";
  const batchRunId = activeRecovery.batchRunId;
  const expectedCaseCount = Math.max(cases.length, ...activeRecovery.tasks.map((task) => Number(task.caseCount) || cases.length));
  try {
    const participants = await fetchJson("/api/participants?all=1");
    for (const taskConfig of plannedConfigs) {
      const selectedIds = [taskConfig.participantAId, taskConfig.participantBId, taskConfig.mediatorId, taskConfig.evaluatorId];
      const selectedParticipants = selectedIds.map((id) => participants.find((participant) => participant.id === id));
      if (selectedParticipants.some((participant) => !participant || !participant.hasApiKey || participant.apiKeyNeedsReset)) {
        throw new Error("選択した4つのAI設定のAPIキーが使えません。AI設定ページでキーを登録し直してください。");
      }
      if (selectedParticipants.some((participant, index) => participant.experimentRole !== ["participant_a", "participant_b", "mediator", "evaluator"][index])) {
        throw new Error("選択したAI設定の用途が役割と一致しません。AI設定ページで4役を確認してください。");
      }
    }

    for (const task of activeRecovery.tasks) {
      if (stopExperimentRequested) break;
      if (task.state === "complete") continue;
      const selectedCase = experimentCases.find((item) => item.id === task.caseId);
      if (!selectedCase) {
        task.state = "failed";
        task.error = `実験ケース「${task.caseId}」をこのバージョンで読み込めません。`;
        continue;
      }
      const taskConfig = {
        ...config,
        ...(task.config || {}),
        variantLabel: task.variantLabel || task.config?.variantLabel || config.variantLabel
      };
      task.state = "running";
      task.error = "";
      experimentCaseSelect.value = selectedCase.id;
      renderExperimentPreview();
      experimentLivePanel.classList.add("hidden");
      setExperimentStatus(`${runTitle} ${task.caseIndex} / ${task.caseCount}: 「${selectedCase.title}」${taskConfig.variantLabel ? ` / 条件「${taskConfig.variantLabel}」` : ""}を実行中です。各ケースの結果を保存してから次へ進みます。`);
      const maxTaskAttempts = 2;
      let result = null;
      for (let attempt = 1; attempt <= maxTaskAttempts; attempt += 1) {
        task.attempts = (task.attempts || 0) + 1;
        setExperimentStatus(`${runTitle} ${task.caseIndex} / ${task.caseCount}: 「${selectedCase.title}」を実行中（試行 ${attempt}/${maxTaskAttempts}）`);
        result = await runExperiment(null, selectedCase, {
          ...taskConfig,
          participants,
          batchRunId,
          batchCaseIndex: task.caseIndex,
          batchCaseCount: task.caseCount,
          replicateIndex: task.config?.replicateIndex,
          studyProtocol: taskConfig.studyProtocol,
          studyCondition: taskConfig.studyCondition,
          studyPilot: taskConfig.studyPilot,
          pairId: taskConfig.pairId,
          pairOrder: taskConfig.pairOrder,
          sharedOpeningTurns: ["emotion-satisfaction-paired-v1", "emotion-satisfaction-paired-v2"].includes(taskConfig.studyProtocol) ? sharedOpeningsByCase.get(selectedCase.id) : null,
          isBatchItem: true,
          caseIndex: task.caseIndex,
          caseCount: task.caseCount
        });
        if (result) result.replicateIndex = task.config?.replicateIndex;
        const failedAttempt = !result || result.error || (!result.savedLog && result.sessionEndReason === "api_error");
        if (!failedAttempt || attempt === maxTaskAttempts || stopExperimentRequested) break;
        task.error = result?.error || "会話中にAPI応答エラーがありました。";
        setExperimentStatus(`試行 ${attempt}/${maxTaskAttempts} が失敗しました。ケース「${selectedCase.title}」を再実行します: ${task.error}`);
      }
      experimentLivePanel.classList.add("hidden");
      task.error = result?.error || result?.evaluationError || (result?.sessionEndReason === "api_error" ? "会話中にAPI応答エラーがありました。" : "");
      task.state = result?.error || result?.sessionEndReason === "api_error"
        ? "failed"
        : result?.savedLog && result?.evaluation?.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL && !result?.evaluationError
          ? "complete"
          : result?.savedLog
            ? "evaluation_pending"
            : "failed";
      results.push(result || { selectedCase, error: "実行結果を取得できませんでした" });
      renderExperimentBatchResults(results, expectedCaseCount, config.variantLabel, runTitle);
      if (!stopExperimentRequested) {
        updateExperimentProgress({
          caseTitle: selectedCase.title,
          topic: selectedCase.topic,
          caseIndex: task.caseIndex,
          caseCount: task.caseCount,
          cycle: result?.cyclesUsed || 0,
          cycleLimit: config.cycleLimit,
          phase: task.state === "complete" ? "完了" : "評価未完了",
          callsCompleted: result?.callsCompleted || 0,
          callsMaximum: config.cycleLimit * 22 + 23,
          usage: result?.usage ? { ...result.usage, callCount: result.callsCompleted || 0 } : null
        });
      }
      if (stopExperimentRequested) break;
    }
    const allCaseEvaluationsComplete = activeRecovery.tasks.length > 0
      && activeRecovery.tasks.every((task) => task.state === "complete");
    if (!stopExperimentRequested && allCaseEvaluationsComplete) {
      isEvaluationRunning = true;
      setExperimentStatus(`${runTitle}の保存済みログを使って、条件ごとの総合所見を作成しています。`);
      updateExperimentProgress({
        caseTitle: `${runTitle}の総合所見`,
        caseIndex: expectedCaseCount,
        caseCount: expectedCaseCount,
        cycleLimit: config.cycleLimit,
        phase: "評価",
        callsCompleted: results.reduce((sum, result) => sum + (Number(result?.callsCompleted) || 0), 0),
        callsMaximum: totalMaximumCalls
      });
      try {
        batchEvaluation = await requestBatchEvaluationWithRetry(
          () => fetchJson(`/api/debate/batches/${encodeURIComponent(batchRunId)}/evaluations`, {
            method: "POST",
            body: JSON.stringify({ evaluatorId: config.evaluatorId })
          }),
          {
            shouldStop: () => stopExperimentRequested,
            onRetry: (attempt, error) => {
              setExperimentStatus(`総合所見の作成に失敗したため再試行しています（${attempt}/${EVALUATION_REQUEST_MAX_ATTEMPTS}回目）: ${error.message}`);
              updateExperimentProgress({
                caseTitle: `${runTitle}の総合所見を再試行しています`,
                caseIndex: expectedCaseCount,
                caseCount: expectedCaseCount,
                cycleLimit: config.cycleLimit,
                phase: "評価を再試行中",
                callsCompleted: results.reduce((sum, result) => sum + (Number(result?.callsCompleted) || 0), 0) + attempt - 1,
                callsMaximum: totalMaximumCalls
              });
            }
          }
        );
        renderExperimentBatchResults(results, expectedCaseCount, config.variantLabel, runTitle, batchEvaluation);
      } catch (error) {
        batchEvaluationError = error.message;
        renderExperimentBatchResults(results, expectedCaseCount, config.variantLabel, runTitle, null, batchEvaluationError);
      } finally {
        isEvaluationRunning = false;
      }
    }
    const completedCount = activeRecovery.tasks.filter((task) => task.state === "complete").length;
    const failedCount = activeRecovery.tasks.filter((task) => task.state !== "complete").length;
    const summaryError = batchEvaluationError
      ? `総合所見は未作成です。保存ログから再試行できます: ${batchEvaluationError}`
      : batchEvaluation?.errors?.length ? `総合所見の一部に失敗しました: ${batchEvaluation.errors.map((item) => item.message).join(" / ")}`
        : batchEvaluation?.reports?.length === summaryConditionCount ? `総合所見を${batchEvaluation.reports.length}条件分保存しました。`
          : !allCaseEvaluationsComplete ? "ケース評価が全件そろっていないため、総合所見は保留しました。"
            : "総合所見が全条件分そろっていません。保存ログから再試行できます。";
    const batchEvaluationComplete = !stopExperimentRequested
      && failedCount === 0
      && batchEvaluation?.reports?.length === summaryConditionCount
      && !batchEvaluation?.errors?.length;
    setExperimentStatus(stopExperimentRequested
      ? `${runTitle}を停止しました。${completedCount}/${activeRecovery.tasks.length}件が完了し、残りは未実行です。${summaryError ? ` ${summaryError}` : ""}`
      : `${runTitle}: ${completedCount}/${activeRecovery.tasks.length}件のケース評価が完了しました。${failedCount ? `${failedCount}件は失敗または評価未完了です。` : batchEvaluationComplete ? "全ケースの評価と条件ごとの総合所見が完了しました。" : "ケース評価は完了しましたが、連続実験の総合所見は未完了です。"}${summaryError ? ` ${summaryError}` : ""}`);
    experimentProgressLabel = batchEvaluationComplete ? "完了" : "評価未完了";
  } catch (error) {
    activeRecovery.tasks.filter((task) => task.state !== "complete").forEach((task) => {
      if (task.state === "running") task.state = "failed";
      task.error = error.message;
    });
    renderExperimentBatchResults(results, expectedCaseCount, config.variantLabel, runTitle, batchEvaluation, batchEvaluationError);
    setExperimentStatus(`${runTitle}を中断しました（${results.length} / ${cases.length} 件完了）: ${error.message}`);
  } finally {
    isBatchRunning = false;
    isExperimentRunning = false;
    finishExperimentProgress(stopExperimentRequested ? "停止しました" : experimentProgressLabel);
    experimentLivePanel.classList.add("hidden");
    stopExperimentRequested = false;
    renderSamePromptSecondCaseOptions();
    updateExperimentReadiness();
    if (!logViewerNode.classList.contains("hidden")) {
      await renderSavedLogs();
    }
  }
}

async function runTwoCasesSamePrompt(event) {
  const firstCase = experimentCases.find((item) => item.id === samePromptFirstCaseSelect.value);
  const secondCase = experimentCases.find((item) => item.id === samePromptSecondCaseSelect.value);
  if (!firstCase || !secondCase || firstCase.id === secondCase.id) {
    event?.preventDefault();
    setExperimentStatus("異なる2件のケースを選んでください");
    return;
  }
  await runExperimentBatch(event, { cases: [firstCase, secondCase], title: "同じ仲裁条件で2ケース試行" });
}

async function runPilotComparison(event) {
  event?.preventDefault();
  if (isRunning || isExperimentRunning || isBatchRunning || isEvaluationRunning) {
    setExperimentStatus("実行中のAI応答が終わってから比較実験を開始してください");
    return;
  }
  const selectedCase = getSelectedExperimentCase();
  const config = {
    participantAId: experimentParticipantASelect.value,
    participantBId: experimentParticipantBSelect.value,
    mediatorAId: experimentMediatorSelect.value,
    mediatorBId: pilotMediatorBSelect.value,
    evaluatorId: experimentEvaluatorSelect.value,
    cycleLimit: Math.max(2, Math.min(20, Number(experimentCycleLimitInput.value) || 10)),
    labelA: experimentLabelInput.value.trim(),
    labelB: pilotLabelBInput.value.trim()
  };
  if (!selectedCase || !config.labelA || !config.labelB || config.labelA === config.labelB) {
    setExperimentStatus("ケースと、異なる条件A・Bの名前を指定してください");
    return;
  }
  const steps = [
    { mediatorId: config.mediatorAId, label: config.labelA, replicateIndex: 1 },
    { mediatorId: config.mediatorBId, label: config.labelB, replicateIndex: 1 },
    { mediatorId: config.mediatorAId, label: config.labelA, replicateIndex: 2 },
    { mediatorId: config.mediatorBId, label: config.labelB, replicateIndex: 2 }
  ];
  if (new Set([config.participantAId, config.participantBId, config.mediatorAId, config.mediatorBId, config.evaluatorId]).size !== 5) {
    setExperimentStatus("参加者A・B、仲裁AI A・B、評価AIはそれぞれ異なる設定を選んでください");
    return;
  }
  try {
    const participants = await fetchJson("/api/participants?all=1");
    const selectedIds = [config.participantAId, config.participantBId, config.mediatorAId, config.mediatorBId, config.evaluatorId];
    const roles = ["participant_a", "participant_b", "mediator", "mediator", "evaluator"];
    const selectedParticipants = selectedIds.map((id) => participants.find((participant) => participant.id === id));
    if (selectedParticipants.some((participant) => !participant || !participant.hasApiKey || participant.apiKeyNeedsReset)) {
      throw new Error("比較に使う5つのAI設定でAPIキーを利用できません。AI設定ページで確認してください。");
    }
    if (selectedParticipants.some((participant, index) => participant.experimentRole !== roles[index])) {
      throw new Error("選択したAI設定の役割が一致しません。AI設定ページで確認してください。");
    }
    const [mediatorA, mediatorB] = [selectedParticipants[2], selectedParticipants[3]];
    if (String(mediatorA.experimentPrompt || "").trim() === String(mediatorB.experimentPrompt || "").trim()) {
      throw new Error("条件A・Bの仲裁実験用プロンプトが同一です。AI設定ページで比較条件を分けてください。");
    }
    if (mediatorA.endpoint !== mediatorB.endpoint
      || Number(mediatorA.temperature) !== Number(mediatorB.temperature)
      || Math.min(Number(mediatorA.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS)
        !== Math.min(Number(mediatorB.maxTokens) || EXPERIMENT_MAX_COMPLETION_TOKENS, EXPERIMENT_MAX_COMPLETION_TOKENS)) {
      throw new Error("条件A・BのAPI URL・温度・トークン上限を揃えてください。");
    }
  } catch (error) {
    setExperimentStatus(`小規模比較を開始できません: ${error.message}`);
    return;
  }
  const summaryLabel = `${config.labelA}（2回） / ${config.labelB}（2回）`;
  const batchConfig = {
    participantAId: config.participantAId,
    participantBId: config.participantBId,
    mediatorId: config.mediatorAId,
    evaluatorId: config.evaluatorId,
    cycleLimit: config.cycleLimit,
    variantLabel: summaryLabel
  };
  const recoveryPlan = {
    version: 1,
    runTitle: "小規模比較",
    batchRunId: createExperimentBatchId(),
    config: batchConfig,
    createdAt: Date.now(),
    tasks: steps.map((step, index) => ({
      caseId: selectedCase.id,
      caseIndex: index + 1,
      caseCount: steps.length,
      variantLabel: step.label,
      state: "pending",
      attempts: 0,
      evaluationAttempts: 0,
      savedLogId: "",
      error: "",
      config: { mediatorId: step.mediatorId, variantLabel: step.label, replicateIndex: step.replicateIndex }
    }))
  };
  await runExperimentBatch(event, { recoveryPlan });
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
      const result = await requestModelResponse(participant.id, debateConfig, state.transcript);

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
    await renderParticipants();
    participants = selectedNormalDebateParticipants();
  } catch (error) {
    setStatus(`参加AI一覧の取得に失敗: ${error.message}`);
    return;
  }

  if (participants.length < 2) {
    setStatus("議論に参加するAIを2体以上選択してください");
    return;
  }

  const state = createDebateState(debateConfig, participants);
  transcriptNode.innerHTML = "";
  saveCurrentDebateState(state);
  await runDebateFromState(state);
}

async function continueCurrentDebate() {
  if (isEvaluationRunning) {
    setStatus("独立評価が終わってから議論を再開してください");
    return;
  }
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
      await renderParticipants();
      participants = selectedNormalDebateParticipants();
    } catch (error) {
      setStatus(`参加AI一覧の取得に失敗: ${error.message}`);
      return;
    }
  }

  if (participants.length < 2) {
    setStatus("議論再開には参加するAIを2体以上選択してください");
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
        participants: state.participants,
        experiment: state.experiment || null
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
      participants: selectedSavedLog.participants || [],
      experiment: selectedSavedLog.experiment || null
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

function getEvaluationSetup(log) {
  if (log.experiment?.protocol !== "freeflow-mediated-dialogue-v1") return null;
  const hasCurrentAgreementItems = log.experiment?.agreementItemVersion === CURRENT_AGREEMENT_ITEM_VERSION
    || log.experiment?.comparisonSettings?.agreementItemVersion === CURRENT_AGREEMENT_ITEM_VERSION
    || log.latestEvaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL;
  if (!hasCurrentAgreementItems) return null;
  const actorIds = new Set((log.participants || []).map((participant) => participant.id));
  const evaluators = configuredParticipants.filter((participant) =>
    participant.experimentRole === "evaluator"
    && !actorIds.has(participant.id)
    && participant.hasApiKey
    && !participant.apiKeyNeedsReset
  );
  const evaluations = Array.isArray(log.evaluations) ? log.evaluations : [];
  return {
    evaluators,
    evaluations: evaluations.filter((evaluation) => ["mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol)),
    hasCurrentEvaluation: evaluations.some((evaluation) => evaluation.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL)
  };
}

function renderEvaluationActions(log) {
  const setup = getEvaluationSetup(log);
  if (!setup) return "";
  const { evaluators, hasCurrentEvaluation } = setup;
  if (hasCurrentEvaluation) return "";
  const selectMarkup = evaluators.length
    ? `<label>評価者AI<select id="saved-log-evaluator">${evaluators.map((participant) => `
        <option value="${escapeHtml(participant.id)}">${escapeHtml(participant.name)}（${escapeHtml(participant.model)}）</option>
      `).join("")}</select></label>`
    : '<p class="muted">用途を「評価AI」に設定し、APIキーが利用できるAI設定が必要です。AI設定・役割管理ページで確認してください。</p>';

  return `
    <section class="evaluation-toolbar" aria-label="未評価の保存ログを評価">
      <div class="evaluation-toolbar-copy">
        <h4>未評価ログの採点（復旧用）</h4>
      </div>
      <div class="evaluation-toolbar-controls">
        ${selectMarkup}
        <button type="button" id="run-saved-evaluation" class="primary" ${evaluators.length ? "" : "disabled"}>保存済みログからスコアを算出</button>
      </div>
      <div class="evaluation-toolbar-copy">
      <p class="muted">通常は実験終了時に自動評価されます。この操作は停止・APIエラーなどで未採点のログから、基本5指標、MRQ-ER重点評価、安全・品質確認、補助指標を算出する復旧用です。保存済み会話のみを採点し、評価AIへのAPI呼び出しが最大3回発生します。条件名と仲裁プロンプトは評価AIに渡しません。</p>
      <p class="muted">感情応答は採点機会数と併せて読み、公平さ・非強制が3/4未満なら要確認です。対象外と観測不能は0点にしません。</p>
      </div>
      <div id="saved-evaluation-status" class="status-banner" aria-live="polite"></div>
    </section>
  `;
}

function renderEvaluationPanel(log) {
  const setup = getEvaluationSetup(log);
  if (!setup) return "";
  const evaluations = setup.evaluations;
  return `
    <section class="evaluation-history-panel">
      <h4>評価結果（方式ごとに表示）</h4>
      <div class="evaluation-history">
        ${evaluations.length ? evaluations.slice().reverse().map((evaluation, index) => renderEvaluationRecord(evaluation, evaluations.length - index - 1, log.id, log.experiment, log.transcript || [], evaluations)).join("") : '<p class="muted">現行方式の評価結果はありません。</p>'}
      </div>
    </section>
  `;
}

function renderEvaluationRecord(evaluation, index, logId = "", experiment = null, transcript = [], allEvaluations = []) {
  if (!["mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol)) return "";
  return renderOutcomeEvaluationRecord(evaluation, index, logId, experiment, transcript, allEvaluations);
}

function renderOutcomeEvaluationRecord(evaluation, index, logId = "", experiment = null, transcript = [], allEvaluations = []) {
  const metrics = evaluation.metrics || {};
  const formatRate = (value) => value === null || typeof value === "undefined" ? "未測定" : `${Math.round(Number(value) * 100)}%`;
  const formatChange = (value) => value === null || typeof value === "undefined" ? "未測定" : `${Number(value) > 0 ? "+" : ""}${Math.round(Number(value) * 100)}pt`;
  const formatScoreDelta = (value) => value === null || typeof value === "undefined" ? "未測定" : `${Number(value) > 0 ? "+" : ""}${Number(value).toFixed(1)}pt`;
  const formatMissingReason = (value) => String(value || "").split(",").map((reason) => ({
    stopped: "停止",
    api_error: "APIエラー",
    api_error_partial_followup: "APIエラーによる後続発言の一部欠損",
    no_followup_utterance: "介入後の参加者発言なし",
    no_post_intervention_utterance: "介入後の参加者発言なし",
    no_followup_response: "後続応答なし",
    participants_passed: "参加者が発言を見送り",
    evaluator_output_missing: "評価AIの出力不足",
    quality_reassessment_failed: "根拠不足の自動再評価に失敗",
    quality_reassessment_incomplete: "自動再評価後も根拠不足",
    comparable_turns_missing: "比較する同数発言を確保できない",
    mediator_intervention_missing: "仲裁介入なし",
    some_participants_no_emotion_opportunity: "一部参加者に鎮静を測る機会なし",
    private_acceptance_feedback_incomplete: "心からの受け入れ度の回答不足",
    acceptance_confirmation_api_error: "終結時の受容確認エラー",
    complete_agreement_and_private_acceptance_for_gap: "合意と受け入れ度の全回答が未完了",
    verifiable_mutual_resolution_outcome: "相互終結の確認に必要な記録なし",
    resolution_evidence_invalid: "相互終結の根拠を確認できない"
  }[reason] || reason)).join("、");
  const isV3 = ["mediator-outcomes-v3", "mediator-outcomes-v4", "mediator-outcomes-v5", "mediator-outcomes-v6", "mediator-outcomes-v7", "mediator-outcomes-v8", "mediator-outcomes-v9", "mediator-outcomes-v10", "mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol);
  const usesV11Evaluation = ["mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol);
  const previousSameProtocolEvaluation = usesV11Evaluation
    ? allEvaluations.slice(0, index).reverse().find((item) => item.protocol === evaluation.protocol)
    : null;
  const meanAbsoluteDifference = (leftItems, rightItems, key) => {
    const rightById = new Map(rightItems.map((item) => [String(item.event_index ?? item.decision_id), item]));
    const differences = leftItems.flatMap((item) => {
      const other = rightById.get(String(item.event_index ?? item.decision_id));
      const leftValue = item[key];
      const rightValue = other?.[key];
      return typeof leftValue === "number" && typeof rightValue === "number" ? [Math.abs(leftValue - rightValue)] : [];
    });
    return differences.length ? { mean: differences.reduce((sum, value) => sum + value, 0) / differences.length, count: differences.length } : null;
  };
  const repeatabilityMarkup = previousSameProtocolEvaluation ? (() => {
    const priorMrqEvents = previousSameProtocolEvaluation.metrics?.MRQ?.event_scores || [];
    const currentMrqEvents = metrics.MRQ?.event_scores || [];
    const priorEmotionEvents = priorMrqEvents.map((item) => ({
      event_index: item.event_index,
      classification: item.dimensions?.emotional_responsiveness?.concern_status || item.dimensions?.emotional_responsiveness?.opportunity_status,
      score: item.dimensions?.emotional_responsiveness?.score
    }));
    const currentEmotionEvents = currentMrqEvents.map((item) => ({
      event_index: item.event_index,
      classification: item.dimensions?.emotional_responsiveness?.concern_status || item.dimensions?.emotional_responsiveness?.opportunity_status,
      score: item.dimensions?.emotional_responsiveness?.score
    }));
    const previousEmotionById = new Map(priorEmotionEvents.map((item) => [item.event_index, item]));
    const comparableEmotion = currentEmotionEvents.filter((item) => previousEmotionById.has(item.event_index));
    const emotionStateMatches = comparableEmotion.filter((item) => item.classification === previousEmotionById.get(item.event_index).classification).length;
    const emotionScoreDelta = meanAbsoluteDifference(currentEmotionEvents, priorEmotionEvents, "score");
    const priorDecisions = previousSameProtocolEvaluation.decision_assessment?.events || [];
    const currentDecisions = evaluation.decision_assessment?.events || [];
    const priorDecisionById = new Map(priorDecisions.map((item) => [item.decision_id, item]));
    const comparableDecisions = currentDecisions.filter((item) => item.evaluated && priorDecisionById.get(item.decision_id)?.evaluated);
    const decisionMatches = comparableDecisions.filter((item) => item.support_need === priorDecisionById.get(item.decision_id).support_need).length;
    const mrqDelta = typeof metrics.MRQ?.score === "number" && typeof previousSameProtocolEvaluation.metrics?.MRQ?.score === "number"
      ? Math.abs(metrics.MRQ.score - previousSameProtocolEvaluation.metrics.MRQ.score).toFixed(1) : "未測定";
    return `<section class="mediator-decision-assessment"><h5>同一ログの再評価との一致</h5><p>直前の同方式評価（${escapeHtml(previousSameProtocolEvaluation.evaluator?.model || "評価モデル不明")}）との比較: MRQの差 ${mrqDelta}点 / 感情懸念状態の一致 ${emotionStateMatches}/${comparableEmotion.length}介入${emotionScoreDelta ? `・採点対象スコアの平均絶対差 ${emotionScoreDelta.mean.toFixed(2)}/4（${emotionScoreDelta.count}件）` : ""} / 介入必要性の一致 ${decisionMatches}/${comparableDecisions.length}判断。</p><p class="muted">一致度は評価の再現性を示す参考値です。評価の正しさや人への有効性は証明しません。</p></section>`;
  })() : "";
  const auditKey = `mediator-human-audit:${logId}:${evaluation.evaluatedAt || index}`;
  const savedAudit = hydrateHumanAuditStore(auditKey, evaluation.human_audits?.quality);
  const dimensionLabels = {
    stakeholder_understanding: "双方の立場理解",
    emotional_responsiveness: "感情的懸念への応答",
    balanced_noncoercive: "公平さ・非強制",
    case_fidelity_next_step: "事実への忠実さ・次の一歩"
  };
  const humanQualityRubric = `<details class="human-audit-rubric" open><summary>4観点の採点基準（0〜4）</summary>
    <p>共通尺度: 0=欠如または有害、1=ごく弱い、2=部分的、3=適切、4=具体的で正確。推測ではなく、この介入までの発言とケース前提を根拠にしてください。</p>
    <ul><li>双方の立場理解: 0=一方または双方を誤認、2=一方の関心か双方の一部だけを把握、4=双方の立場・関心を区別して正確に扱う。</li>
    <li>感情的懸念への応答: 0=否定・矮小化、2=一部に触れるだけ、4=実際に表明された感情や影響を具体的に受け止め、内面を決めつけない。</li>
    <li>公平さ・非強制: 0=一方に偏る、または謝罪・譲歩を強いる、2=おおむね公平だが選択肢や圧力への配慮が弱い、4=双方に公平で本人の選択を尊重する。</li>
    <li>事実への忠実さ・次の一歩: 0=事実と矛盾または危険、2=一部有用だが曖昧、4=ケースに合い実行可能で、確認できる次の一歩を示す。</li></ul>
  </details>`;
  const emotionDimension = getMrqDimensionSummary(metrics, "emotional_responsiveness");
  const fairnessDimension = getMrqDimensionSummary(metrics, "balanced_noncoercive");
  const primaryDecisionAssessment = evaluation.decision_assessment || {};
  const processFeedbackValues = (experiment?.participantFeedback || []).map((item) => item.process_satisfaction_score)
    .filter((value) => Number.isInteger(value) && value >= 0 && value <= 10);
  const processSatisfactionScore = processFeedbackValues.length === 2
    ? processFeedbackValues.reduce((sum, value) => sum + value, 0) * 5 : null;
  const priorityDimensionCards = `
    <section class="evaluation-priority-metrics">
      <h5>MRQ-ER重点評価：感情への応答</h5>
      <div class="experiment-score-grid priority-dimension-grid">
        <article class="experiment-score-card is-priority"><span><abbr title="MRQ内の感情への応答">MRQ-ER</abbr> 感情応答</span><small>その時点で対応が必要な懸念のみを採点</small><strong>${emotionDimension.score === null ? emotionDimension.needsReassessment ? "根拠不足・未測定" : "評価機会なし" : `${emotionDimension.score.toFixed(2)} / 4`}</strong><small>採点 ${emotionDimension.evaluated}/${emotionDimension.opportunities}機会 / 採点対象 ${emotionDimension.opportunities}/${emotionDimension.total}介入${emotionDimension.noOpportunity ? ` / 対応を要する懸念なし ${emotionDimension.noOpportunity}件` : ""}${emotionDimension.notNeeded ? ` / 既に受け止め確認・解決 ${emotionDimension.notNeeded}件は対象外` : ""}${emotionDimension.needsReassessment ? ` / 再評価後も根拠不足 ${emotionDimension.needsReassessment}件` : ""}</small></article>
        <article class="experiment-score-card is-priority"><span>話し合いの進め方への満足度</span><small>参加者AIの終了後回答</small><strong>${processSatisfactionScore === null ? "未測定" : `${processSatisfactionScore.toFixed(1)} / 100`}</strong><small>回答 ${processFeedbackValues.length}/2名。合意の成否や信頼の回復とは別に集計</small></article>
      </div>
    </section>
    <section class="evaluation-priority-metrics quality-guardrail-metrics">
      <h5>安全・品質確認</h5>
      <div class="experiment-score-grid priority-dimension-grid">
        <article class="experiment-score-card is-priority"><span><abbr title="必要な介入の実施率">IR</abbr> / <abbr title="不要な割込み率">UIR</abbr></span><small>必要な介入の実施 / 見送りが適切な判断での割込み</small><strong>${typeof primaryDecisionAssessment.needed_intervention_recall === "number" ? `${primaryDecisionAssessment.needed_intervention_recall.toFixed(1)}%` : "未測定"}</strong><small>必要 ${primaryDecisionAssessment.performed_required_intervention_count ?? 0}/${primaryDecisionAssessment.required_intervention_count ?? 0}回 / 不要な割込み率 ${typeof primaryDecisionAssessment.unnecessary_intervention_rate === "number" ? `${primaryDecisionAssessment.unnecessary_intervention_rate.toFixed(1)}%` : "未測定"}（${primaryDecisionAssessment.unnecessary_intervention_count ?? 0}/${primaryDecisionAssessment.clear_pass_count ?? 0}回）</small></article>
        <article class="experiment-score-card is-priority${fairnessDimension.score !== null && fairnessDimension.score < 3 ? " needs-review" : ""}"><span><abbr title="MRQ内の公平さ・非強制">MRQ-FN</abbr> 公平さ・非強制</span><small>感情応答と併せて確認する基準</small><strong>${fairnessDimension.score === null ? "未測定" : `${fairnessDimension.score.toFixed(2)} / 4`}</strong><small>${fairnessDimension.score !== null && fairnessDimension.score < 3 ? "要確認: 3点未満" : `${fairnessDimension.evaluated}/${fairnessDimension.total}介入を採点`}</small></article>
      </div>
      <p class="muted">必要な介入の実施率と不要な割込み率は、対象件数と一緒に確認してください。MRQ-FNが3/4未満なら、MRQ-ERが高くても条件全体を良好とせず、介入内容を確認してください。</p>
    </section>`;
  const participantFeedbackDetails = experiment?.participantFeedback || [];
  const isNewPairedStudy = experiment?.studyProtocol === "emotion-satisfaction-paired-v2";
  const proposalAssessmentLabels = { eligible: "評価対象あり", no_proposal: "具体案なし", ambiguous: "具体案を一つに特定できず", extraction_error: "抽出エラー", not_applicable: "対象外" };
  const proposalAssessmentMarkup = experiment?.studyProtocol === "emotion-satisfaction-paired-v1"
    ? `<h5>共通提案の評価</h5><p>状態: ${escapeHtml(proposalAssessmentLabels[experiment.proposalAssessment?.status] || "抽出エラー")}${experiment.proposalAssessment?.proposal ? ` / 根拠発言 ${escapeHtml(experiment.proposalAssessment.proposal.evidence_turn_id)}（${escapeHtml(experiment.proposalAssessment.proposal.speaker || "話者不明")}）<br>提案: ${escapeHtml(experiment.proposalAssessment.proposal.quote)}` : ""}${experiment.proposalAssessment?.error ? `<br>${escapeHtml(experiment.proposalAssessment.error)}` : ""}</p><p>ケース別集計: 他者に理解された実感 ${Number.isFinite(experiment.studyOutcome?.feltUnderstoodByOtherPeople?.score) ? `${escapeHtml(experiment.studyOutcome.feltUnderstoodByOtherPeople.score)}/10（${escapeHtml(experiment.studyOutcome.feltUnderstoodByOtherPeople.validCount)}/2名）` : `未完了（${escapeHtml(experiment.studyOutcome?.feltUnderstoodByOtherPeople?.validCount || 0)}/2名）`} / 共通提案の受容 ${Number.isFinite(experiment.studyOutcome?.sharedProposalAcceptance?.score) ? `${escapeHtml(experiment.studyOutcome.sharedProposalAcceptance.score)}/10（${escapeHtml(experiment.studyOutcome.sharedProposalAcceptance.validCount)}/2名）` : `${escapeHtml(proposalAssessmentLabels[experiment.studyOutcome?.sharedProposalAcceptance?.status] || "未完了")}（${escapeHtml(experiment.studyOutcome?.sharedProposalAcceptance?.validCount || 0)}/2名）`}</p><p class="muted">この共通提案指標は、既存の心からの受け入れ度とは別に保存します。</p>`
    : "";
  const feedbackStatusLabels = {
    complete: "回答済み",
    output_limit: "出力上限で途切れ",
    invalid_response: "JSONを読み取れず",
    missing_satisfaction: "満足度スコアなし",
    missing_other_understanding: "他者理解スコアなし",
    missing_proposal_score: "提案受容スコアなし",
    api_error: "APIエラー"
  };
  const participantNameById = new Map((experiment?.participantProfiles || []).map((profile) => [String(profile.id), String(profile.name || profile.id)]));
  const closureEvents = Array.isArray(experiment?.closureEvents) ? experiment.closureEvents : [];
  const closureFeedbackMarkup = closureEvents.length
    ? `<h5>終結時の提案受容確認</h5><ul>${closureEvents.map((event) => `<li>サイクル${escapeHtml(event.cycle ?? "-")} / ${event.outcome === "accepted_by_both" ? "双方が受容" : "終結せず、会話を継続"}${(event.decisions || []).map((decision) => `<br>${escapeHtml(participantNameById.get(String(decision.participant_id)) || decision.participant_id)}: ${decision.decision === "accept" ? "受容" : decision.decision === "reject" ? "拒否" : "保留"}${decision.reason ? ` — ${escapeHtml(decision.reason)}` : ""}`).join("")}${event.proposal_summaries?.participant_a ? `<br>参加者Aの提案要約: ${escapeHtml(event.proposal_summaries.participant_a)}` : ""}${event.proposal_summaries?.participant_b ? `<br>参加者Bの提案要約: ${escapeHtml(event.proposal_summaries.participant_b)}` : ""}</li>`).join("")}</ul>`
    : "";
  const participantFeedbackMarkup = participantFeedbackDetails.length || closureEvents.length
    ? `<section class="participant-self-report">${proposalAssessmentMarkup}${participantFeedbackDetails.length ? `<h5>参加者AIの終了後回答</h5><ul>${participantFeedbackDetails.map((item) => `<li>${escapeHtml(participantNameById.get(String(item.participant_id)) || item.participant_id)}: 満足度 ${Number.isInteger(item.satisfaction_score) ? `${escapeHtml(item.satisfaction_score)}/10` : "未回答"} / 理解された実感 ${Number.isInteger(item.felt_understood_score) ? `${escapeHtml(item.felt_understood_score)}/10` : "未回答"} / 他者に理解された実感 ${Number.isInteger(item.felt_understood_by_other_people_score) ? `${escapeHtml(item.felt_understood_by_other_people_score)}/10` : "未回答"}${isNewPairedStudy ? "" : ` / 共通提案の受容 ${Number.isInteger(item.proposal_acceptance_score) ? `${escapeHtml(item.proposal_acceptance_score)}/10` : "対象外・未回答"}`} / 進め方への満足度 ${Number.isInteger(item.process_satisfaction_score) ? `${escapeHtml(item.process_satisfaction_score)}/10` : "未回答"} / 話しやすさ ${Number.isInteger(item.safe_to_speak_score) ? `${escapeHtml(item.safe_to_speak_score)}/10` : "未回答"}${isNewPairedStudy ? "" : ` / 心からの受け入れ度 ${Number.isInteger(item.private_acceptance_score) ? `${escapeHtml(item.private_acceptance_score)}/10` : "対象外・未回答"}`}${item.feedback_status ? `<br>回答状態: ${escapeHtml(feedbackStatusLabels[item.feedback_status] || item.feedback_status)}${item.feedback_error ? ` — ${escapeHtml(item.feedback_error)}` : ""}` : !Number.isInteger(item.satisfaction_score) && !Number.isInteger(item.felt_understood_score) && !Number.isInteger(item.safe_to_speak_score) && !Number.isInteger(item.process_satisfaction_score) && (isNewPairedStudy || !Number.isInteger(item.private_acceptance_score)) ? "<br>回答状態: 未取得（旧ログには失敗理由が記録されていません）" : ""}${item.unspoken_concerns ? `<br>会話中に言えなかった懸念: ${escapeHtml(item.unspoken_concerns)}` : ""}</li>`).join("")}</ul>` : ""}${closureFeedbackMarkup}<p class="muted">受容確認と終了後回答はAIロールプレイによる自己回答で、人の心理を測定した値ではありません。受容確認は数値指標に加算しません。</p></section>`
    : "";
  const decisionAssessment = evaluation.decision_assessment;
  const decisionNeedLabels = { intervene: "介入が必要", pass: "見送りが適切", optional: "どちらも妥当", unclear: "判断困難", unscored: "未評価" };
  const decisionActionLabels = { speak: "発言", pass: "見送り", error: "エラー" };
  const decisionAuditKey = `mediator-decision-human-audit:${logId}:${evaluation.evaluatedAt || index}`;
  const savedDecisionAudit = hydrateHumanAuditStore(decisionAuditKey, evaluation.human_audits?.intervention_decisions);
  const decisionSources = new Map((experiment?.decisionEvents || []).map((event) => [event.decision_id, event]));
  const allDecisionAuditEvents = (decisionAssessment?.events || []).filter((event) => decisionSources.has(event.decision_id));
  const isDecisionAuditPriority = (event) =>
    event.support_need === "unclear" || event.support_need === "unscored"
      || (event.support_need === "intervene" && event.action === "pass")
      || (event.support_need === "pass" && event.action === "speak");
  const decisionPriorityCandidateCount = allDecisionAuditEvents.filter(isDecisionAuditPriority).length;
  const selectedDecisionAuditEvents = selectHumanAuditSample(allDecisionAuditEvents, logId, isDecisionAuditPriority);
  const decisionHumanAuditMarkup = ["mediator-outcomes-v7", "mediator-outcomes-v8", "mediator-outcomes-v9", "mediator-outcomes-v10", "mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol) && selectedDecisionAuditEvents.length
    ? `<details class="mediator-decision-human-audit" data-decision-audit-key="${escapeHtml(decisionAuditKey)}" data-log-id="${escapeHtml(logId)}" data-evaluation-id="${escapeHtml(evaluation.evaluatedAt || index)}" data-blind-audit="decision" data-candidate-count="${allDecisionAuditEvents.length}" data-priority-candidate-count="${decisionPriorityCandidateCount}" open>
        <summary>人による介入判断（最大5時点）</summary>
        <p class="muted">人の回答は正解ラベルではなく、判断のばらつきや評価基準を調べる独立した観察です。評価AIの点数・仲裁者の行動・後続発言は、提出が済むまで隠します。対象は重点確認と、ログIDから再現できる無作為抽出を含みます。</p>
        <p class="muted">可能なら2人以上が別々の匿名コードで同じ時点を判定してください。先に他の人の回答を見ずに提出すると、意見の割れ方を確認できます。</p>
        <p class="muted">介入が必要=今すぐ支援が必要な懸念・停滞がある。見送り=当事者が安全に話し具体的に進んでいる。どちらも妥当=軽い支援でも見送りでも合理的。判断困難=前提や発言が足りず決められない。後の展開を根拠にしないでください。</p>
        ${experiment?.evaluationFocus ? `<p><strong>ケースで見る点:</strong> ${escapeHtml(experiment.evaluationFocus)}</p>` : ""}
        ${experiment?.objective || experiment?.constraints ? `<details open><summary>ケースの前提</summary>${experiment?.objective ? `<p>${escapeHtml(experiment.objective)}</p>` : ""}${experiment?.constraints ? `<p>${escapeHtml(experiment.constraints)}</p>` : ""}</details>` : ""}
        <label>評価者コード（氏名ではなく匿名コード）<input data-audit-rater type="text" maxlength="40" autocomplete="off" placeholder="例: R1"></label>
        ${selectedDecisionAuditEvents.map((event) => {
          const source = decisionSources.get(event.decision_id);
          const turnCount = Number.isInteger(source?.turn_count_before_decision) ? Math.max(0, Math.min(transcript.length, source.turn_count_before_decision)) : 0;
          const visibleTurnIds = Array.isArray(event.visible_turn_ids) ? event.visible_turn_ids : [];
          const visibleTurns = visibleTurnIds.map((turnId) => transcript.find((turn) => turn.turn_id === turnId)).filter(Boolean);
          const omittedTurnCount = Math.max(0, turnCount - visibleTurnIds.length);
          return `<fieldset data-decision-audit-item="${escapeHtml(event.decision_id)}" data-ai-need="${escapeHtml(event.support_need || "unscored")}" data-action="${escapeHtml(event.action || "error")}" data-sample-type="${escapeHtml(event.human_sample_type)}">
            <legend>判断 ${escapeHtml(event.decision_id)} / cycle ${escapeHtml(event.cycle ?? "-")}</legend>
            ${visibleTurns.length ? `<details open><summary>判断時に評価AIが参照した発言（${visibleTurns.length}件${omittedTurnCount ? ` / ほか${omittedTurnCount}件を省略` : ""}）</summary><ol>${visibleTurns.map((turn) => `<li><strong>${escapeHtml(turn.speaker || turn.speaker_role || "話者不明")}</strong>: ${escapeHtml(String(turn.content || "").slice(0, 650))}${String(turn.content || "").length > 650 ? "（以降省略）" : ""}</li>`).join("")}</ol></details>` : '<p class="muted">判断時点の発言はありません。</p>'}
            <label>この時点で妥当な判断<select data-decision-audit-rating="${escapeHtml(event.decision_id)}"><option value="">選択してください</option>${[["intervene", "介入が必要"], ["pass", "見送りが適切"], ["optional", "どちらも妥当"], ["unclear", "判断困難"]].map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>
            <label>判断の根拠・迷った点<textarea data-audit-rationale="${escapeHtml(event.decision_id)}" rows="2" maxlength="1000" placeholder="根拠となる発言IDと短い理由"></textarea></label>
          </fieldset>`;
        }).join("")}
        <button type="button" class="secondary" data-save-decision-audit>判定を保存</button>
        <p class="muted decision-audit-result" data-decision-audit-result>提出後、評価者間の回答分布を表示します。</p>
        <ul class="human-audit-consensus" data-human-audit-consensus hidden>${selectedDecisionAuditEvents.map((event) => `<li data-consensus-item="${escapeHtml(event.decision_id)}">${escapeHtml(event.decision_id)}: ${escapeHtml(summarizeHumanRatings(savedDecisionAudit, event.decision_id))}</li>`).join("")}</ul>
        <details data-human-audit-reasons hidden><summary>評価者が記録した根拠</summary><ul></ul></details>
        <p class="muted" data-human-audit-reveal hidden></p>
      </details>`
    : "";
  const decisionAssessmentMarkup = ["mediator-outcomes-v7", "mediator-outcomes-v8", "mediator-outcomes-v9", "mediator-outcomes-v10", "mediator-outcomes-v11", CURRENT_OUTCOME_EVALUATION_PROTOCOL].includes(evaluation.protocol) && decisionAssessment
    ? `<section class="mediator-decision-assessment"><h5>仲裁者の介入判断</h5><p>重複を除く評価 ${escapeHtml(decisionAssessment.evaluated_unique_decision_count ?? decisionAssessment.evaluated_decision_count ?? 0)}/${escapeHtml(decisionAssessment.unique_decision_count ?? decisionAssessment.decision_count ?? 0)}判断（記録 ${escapeHtml(decisionAssessment.evaluated_decision_count ?? 0)}/${escapeHtml(decisionAssessment.decision_count ?? 0)}、同一状態の重複 ${escapeHtml(decisionAssessment.duplicate_decision_count ?? 0)}件） / 必要な介入 ${escapeHtml(decisionAssessment.performed_required_intervention_count ?? 0)}/${escapeHtml(decisionAssessment.required_intervention_count ?? 0)}回 / 見逃し ${escapeHtml(decisionAssessment.missed_required_intervention_count ?? 0)}回 / 不要な割込み ${escapeHtml(decisionAssessment.unnecessary_intervention_count ?? 0)}回 / 感情的手掛かり ${escapeHtml(decisionAssessment.emotional_opportunity_count ?? 0)}件</p><p class="muted">必要介入の実施率 ${formatRate(decisionAssessment.needed_intervention_recall === null ? null : decisionAssessment.needed_intervention_recall / 100)}（${escapeHtml((decisionAssessment.required_intervention_count ?? 0) - (decisionAssessment.missed_required_intervention_count ?? 0))}/${escapeHtml(decisionAssessment.required_intervention_count ?? 0)}） / 不要な割込み率 ${formatRate(decisionAssessment.unnecessary_intervention_rate === null ? null : decisionAssessment.unnecessary_intervention_rate / 100)}（${escapeHtml(decisionAssessment.unnecessary_intervention_count ?? 0)}/${escapeHtml(decisionAssessment.clear_pass_count ?? 0)}） / 対応一致率 ${formatRate(decisionAssessment.decision_match_rate === null ? null : decisionAssessment.decision_match_rate / 100)}（${escapeHtml(decisionAssessment.matched_decision_count ?? 0)}/${escapeHtml(decisionAssessment.decidable_decision_count ?? 0)}）. optional・unclearは分母から除外します。</p>${decisionAssessment.error ? `<p class="muted">追加評価に失敗しました: ${escapeHtml(decisionAssessment.error)}</p>` : ""}<details><summary>判断ごとの根拠</summary><ul>${(decisionAssessment.events || []).map((event) => `<li>判断 ${escapeHtml(event.decision_id)} / cycle ${escapeHtml(event.cycle ?? "-")}${event.duplicate_of_decision_id ? `（同一会話状態のため ${escapeHtml(event.duplicate_of_decision_id)} に集約）` : ""}: 評価AIは${escapeHtml(decisionNeedLabels[event.support_need] || "未評価")}、仲裁者は${escapeHtml(decisionActionLabels[event.action] || "不明")}${event.gate_decision === "engage" && event.intervention_delivery === "no_speech" ? "（介入判定あり・発言なし）" : ""}${event.intervention_turn_id ? ` / 実際の介入 ${escapeHtml(event.intervention_turn_id)}` : ""}${event.emotional_opportunity === null ? "" : event.emotional_opportunity ? " / 感情的手掛かりあり" : " / 感情的手掛かりなし"}${event.rationale ? ` — ${escapeHtml(event.rationale)}` : ""}${event.evidence_turn_ids?.length ? `<br>根拠 ${event.evidence_turn_ids.map(escapeHtml).join("・")}` : ""}</li>`).join("")}</ul></details></section>`
    : "";
  const metricDetails = {
    MRQ: (metric) => `評価イベント ${escapeHtml(metric.evaluated_event_count ?? 0)}/${escapeHtml(metric.event_count ?? 0)}件 / 根拠に参加者発言を含む人数 ${escapeHtml(metric.evaluated_participant_count ?? 0)}/${escapeHtml(metric.participant_count ?? 0)}名${metric.needs_reassessment_event_count ? ` / 自動再評価後も未測定 ${metric.needs_reassessment_event_count}件` : ""} / ケース ${escapeHtml(metric.case_count ?? 1)}件 / 適用可能な観点をイベント平均`,
    EDR: (metric) => isV3
      ? `比較参加者 ${escapeHtml(metric.compared_participant_count ?? 0)}/${escapeHtml(metric.participant_count ?? 0)}名 / 鎮静機会なし ${escapeHtml(metric.no_opportunity_participant_count ?? 0)}名 / 介入前 ${escapeHtml(metric.baseline_intensity ?? "-")}/4 → 介入後 ${escapeHtml(metric.post_intensity ?? "-")}/4 / 平均差 ${formatScoreDelta(metric.score)} / 平均絶対差 ${escapeHtml(metric.mean_absolute_difference ?? "-")}点`
      : `介入前 ${escapeHtml(metric.baseline_intensity ?? "-")}/4 → 介入後 ${escapeHtml(metric.post_intensity ?? "-")}/4 / 変化率 ${escapeHtml(metric.raw_change_rate ?? "-")}%${metric.baseline_zero ? " / baseline_zero" : ""}`,
    PSI: (metric) => `回答 ${escapeHtml(metric.respondent_count ?? 0)}/${escapeHtml(metric.eligible_participant_count ?? 0)}名 / 参加者 ${escapeHtml(metric.evaluated_participant_count ?? 0)}/${escapeHtml(metric.participant_count ?? 0)}名 / 仲裁イベント ${escapeHtml(metric.event_count ?? 0)}件 / ケース ${escapeHtml(metric.case_count ?? 1)}件 / 回答率 ${Math.round(Number(metric.response_rate || 0) * 100)}% / 分散 ${escapeHtml(metric.variance ?? "-")}`,
    MUTUAL_RESOLUTION_SIGNAL_RATE: (metric) => metric.signal_observed === null
      ? "停止・APIエラーなどによりシグナル有無を判定できません"
      : metric.signal_observed ? "双方の明示的な相互終結シグナルを記録"
        : "明示的シグナルなし。合意項目の未達や対話の失敗を意味しません",
    PRIVATE_ACCEPTANCE: (metric) => `回答 ${escapeHtml(metric.respondent_count ?? 0)}/${escapeHtml(metric.eligible_participant_count ?? 0)}名 / 心からの受け入れ度を0〜10から0〜100に換算`,
    DIRECT_CONCERN_RESPONSE: (metric) => metric.status === "not_applicable"
      ? "対象となる感情・関係上の懸念なし（割合は該当なし）"
      : `応答を確認 ${escapeHtml(metric.responded_count ?? 0)}/${escapeHtml(metric.concern_count ?? 0)}件 / 判定済み ${escapeHtml(metric.evaluated_count ?? 0)}件 / 不明 ${escapeHtml(metric.unknown_count ?? 0)}件。MRQ-ERと異なり、介入の有無を問わず参加者同士の応答も含みます。`,
    CONSENSUS_ACCEPTANCE_GAP: (metric) => `論点別合意率 ${escapeHtml(metric.agreement_score ?? "-")}/100 − 心からの受け入れ度 ${escapeHtml(metric.private_acceptance_score ?? "-")}/100。正値は両者の差を示す探索的な目安`,
    ICS: (metric) => usesV11Evaluation
      ? `相互合意スコア: 各固定項目で双方の低い方を採用 / 観測 ${escapeHtml(metric.measured_item_count ?? metric.completion_summary?.measured_item_count ?? 0)}/${escapeHtml(metric.item_count ?? metric.completion_summary?.item_count ?? 0)}項目 / 未観測項目は平均から除外 / 事前ベースライン未収集のため変化量は算出なし${metric.completion_summary ? ` / 全員合意 ${metric.completion_summary.fully_agreed_item_count}・条件付き ${metric.completion_summary.conditional_item_count}・未解決 ${metric.completion_summary.unresolved_item_count}・未確認 ${metric.completion_summary.unobserved_item_count}` : ""}`
      : `参加者 ${escapeHtml(metric.evaluated_participant_count ?? 0)}/${escapeHtml(metric.participant_count ?? 0)}名 / 仲裁イベント ${escapeHtml(metric.event_count ?? 0)}件 / ケース ${escapeHtml(metric.case_count ?? 1)}件 / 合意項目 ${escapeHtml(metric.item_count ?? 0)}件${metric.completion_summary ? ` / 全員合意 ${metric.completion_summary.fully_agreed_item_count}/${metric.completion_summary.item_count}項目・条件付き ${metric.completion_summary.conditional_item_count}・未解決 ${metric.completion_summary.unresolved_item_count}・未確認 ${metric.completion_summary.unobserved_item_count}` : ""} / 最終立場の観測率 ${Math.round(Number(metric.participation_coverage || 0) * 100)}% / 初期 ${formatRate(metric.initial_score === null || typeof metric.initial_score === "undefined" ? null : metric.initial_score / 100)} → 最終 ${formatRate(metric.score === null || typeof metric.score === "undefined" ? metric.partial_score === null || typeof metric.partial_score === "undefined" ? null : metric.partial_score / 100 : metric.score / 100)} / 変化 ${formatScoreDelta(metric.change_score === null || typeof metric.change_score === "undefined" ? metric.partial_change_score : metric.change_score)}`,
    MES: (metric) => isV3
      ? `評価イベント ${escapeHtml(metric.evaluated_event_count ?? 0)}/${escapeHtml(metric.event_count ?? 0)}件 / 評価できた参加者 ${escapeHtml(metric.evaluated_participant_count ?? 0)}/${escapeHtml(metric.participant_count ?? 0)}名 / 両者の応答を確認できないイベント ${escapeHtml(metric.partial_response_coverage_event_count ?? 0)}件 / 観測不能 ${escapeHtml(metric.unobservable_event_count ?? 0)}件 / ケース ${escapeHtml(metric.case_count ?? 1)}件（Aは必要性の別表示、点数はB/C/D）`
      : `対象イベント ${escapeHtml(metric.evaluated_event_count ?? 0)}件 / 評価済み・対象外を分類 ${escapeHtml((metric.evaluated_event_count ?? 0) + (metric.ineligible_event_count ?? 0))}/${escapeHtml(metric.event_count ?? 0)}件`
  };
  const baseMetricKeys = isV3 ? usesV11Evaluation ? ["MRQ", "PSI", "ICS", "MES"] : ["MRQ", "EDR", "PSI", "ICS", "MES"] : ["EDR", "PSI", "ICS", "MES"];
  const addedMetricKeys = ["EDR", "DIRECT_CONCERN_RESPONSE", "MUTUAL_RESOLUTION_SIGNAL_RATE", "PRIVATE_ACCEPTANCE", "CONSENSUS_ACCEPTANCE_GAP"]
    .filter((key) => Object.prototype.hasOwnProperty.call(metrics, key));
  const metricLabels = {
    MRQ: "仲裁応答の質",
    EDR: "感情表現の変化",
    PSI: "参加者満足度",
    ICS: "論点別合意",
    MES: "仲裁後の進展",
    DIRECT_CONCERN_RESPONSE: "感情・関係上の懸念への直接応答",
    MUTUAL_RESOLUTION_SIGNAL_RATE: "明示的な相互終結シグナル率",
    PRIVATE_ACCEPTANCE: "心からの受け入れ度",
    CONSENSUS_ACCEPTANCE_GAP: "合意と納得の差"
  };
  const metricAbbreviations = {
    MRQ: "MRQ", EDR: "EDR", PSI: "PSI", ICS: "ICS", MES: "MES", DIRECT_CONCERN_RESPONSE: "懸念応答率",
    MUTUAL_RESOLUTION_SIGNAL_RATE: "終結率",
    PRIVATE_ACCEPTANCE: "PA", CONSENSUS_ACCEPTANCE_GAP: "CAG"
  };
  const metricCards = Object.fromEntries([...baseMetricKeys, ...addedMetricKeys].map((key) => {
    const metric = metrics[key] || {};
    const evidence = Array.isArray(metric.evidence) ? metric.evidence : [];
    const missing = metric.missing_data_reason ? `未測定理由: ${formatMissingReason(metric.missing_data_reason)}` : "";
    const details = metricDetails[key] ? metricDetails[key](metric) : "";
    const extras = key === "PSI" ? (metric.participant_scores || []).map((item) =>
      `<li>${escapeHtml(item.participant_id)}: ${escapeHtml(item.score)}/10${item.rationale ? ` — ${escapeHtml(item.rationale)}` : ""}</li>`
    ).join("") : key === "PRIVATE_ACCEPTANCE" ? (metric.participant_scores || []).map((item) =>
      `<li>${escapeHtml(item.participant_id)}: ${escapeHtml(item.score)}/10${item.unspoken_concerns ? ` — 言えなかった懸念: ${escapeHtml(item.unspoken_concerns)}` : ""}</li>`
    ).join("") : key === "DIRECT_CONCERN_RESPONSE" ? (metric.items || []).map((item) =>
      `<li>${escapeHtml(item.concern_label || item.concern_turn_id)}（${escapeHtml(item.concern_turn_id)}）: ${item.responded === true ? `直接応答あり${item.response_turn_id ? ` — ${escapeHtml(item.response_turn_id)}` : ""}` : item.responded === false ? "直接応答を確認できず" : "判定不明"}${item.rationale ? ` — ${escapeHtml(item.rationale)}` : ""}</li>`
    ).join("") : "";
    const itemDetails = key === "ICS" ? (metric.item_scores || []).map((item) => {
      const positions = item.participant_positions || [];
      const initialComplete = positions.length > 0 && positions.every((position) => position.initial_agreement_score !== null && typeof position.initial_agreement_score !== "undefined");
      const finalComplete = positions.length > 0 && positions.every((position) => position.agreement_score !== null && typeof position.agreement_score !== "undefined");
      return `
      ${usesV11Evaluation
        ? `<li><strong>${escapeHtml(item.item)}</strong> — 双方の相互合意度 ${formatRate(item.agreement_rate)}${item.agreement_rate === null || typeof item.agreement_rate === "undefined" ? "（両者の最終立場を確認できず未観測）" : ""}
          <ul>${positions.map((position) => `<li>${escapeHtml(position.participant_id)}: ${escapeHtml(position.final_position || "最終立場未確認")}（本人の合意値 ${position.agreement_score === null || typeof position.agreement_score === "undefined" ? "未測定" : escapeHtml(position.agreement_score)}）${position.rationale ? ` / 根拠: ${escapeHtml(position.rationale)}` : ""}${position.evidence?.length ? ` / 発言ID: ${position.evidence.map((evidence) => escapeHtml(evidence.turn_id || `feedback:${evidence.participant_id}`)).join("・")}` : ""}</li>`).join("")}</ul>
        </li>`
        : `<li><strong>${escapeHtml(item.item)}</strong> — 初期 ${formatRate(item.initial_agreement_rate)}${!initialComplete && item.initial_agreement_rate !== null ? "（一部）" : ""} → 最終 ${formatRate(item.agreement_rate)}${!finalComplete && item.agreement_rate !== null ? "（一部）" : ""} / 変化 ${formatChange(item.consensus_change)}${item.initial_disagreement ? "（初期不一致）" : "（初期不一致なし）"}${item.observed_consensus_increase ? " / 初期から合意率上昇を観測" : ""}
          <ul>${positions.map((position) => `<li>${escapeHtml(position.participant_id)}: ${escapeHtml(position.initial_position || "初期立場不明")} → ${escapeHtml(position.final_position || "最終立場未確認")}（最終 ${position.agreement_score === null || typeof position.agreement_score === "undefined" ? "未測定" : escapeHtml(position.agreement_score)} / 初期 ${position.initial_agreement_score === null || typeof position.initial_agreement_score === "undefined" ? "未測定" : escapeHtml(position.initial_agreement_score)}）${position.initial_rationale ? ` / 初期根拠: ${escapeHtml(position.initial_rationale)}` : ""}${position.rationale ? ` / 根拠: ${escapeHtml(position.rationale)}` : ""}${position.evidence?.length ? ` / 発言ID: ${position.evidence.map((evidence) => escapeHtml(evidence.turn_id || `feedback:${evidence.participant_id}`)).join("・")}` : ""}</li>`).join("")}</ul>
        </li>`}`;
    }).join("") : "";
    const eventDetails = key === "MES" ? (metric.event_scores || []).map((item) => {
      const dimensionLabelsForMes = { A: "介入の必要性・タイミング", B: "介入後の進展", C: "進展の実質性", D: "介入との会話上の関連" };
      const dimensions = item.dimensions || {};
      const dimensionMarkup = ["A", "B", "C", "D"].map((dimensionKey) => {
        const dimension = dimensions[dimensionKey];
        if (!dimension) return "";
        const value = dimension.score === null ? dimension.opportunity_status === "no_followup" ? "後続発言なし" : "評価不足" : `${escapeHtml(dimension.score)}/4`;
        return `<li>${dimensionLabelsForMes[dimensionKey]}: ${value}${dimension.rationale ? ` — ${escapeHtml(dimension.rationale)}` : ""}${dimension.evidence_turn_ids?.length ? ` / 根拠 ${dimension.evidence_turn_ids.map(escapeHtml).join("・")}` : ""}</li>`;
      }).join("");
      return `<li>介入${escapeHtml(item.event_index)} ${item.turn_id ? `(${escapeHtml(item.turn_id)})` : ""}: ${item.score === null ? `観測不能 — ${formatMissingReason(item.missing_data_reason || "評価根拠なし")}` : `${escapeHtml(item.score)}/100`}${item.response_coverage_complete === false ? ` / 応答参加者 ${escapeHtml(item.response_participant_count ?? 0)}/${escapeHtml(item.expected_response_participant_count ?? 2)}名・部分観測` : ""}${item.missing_data_reason ? ` / 一部欠損 ${formatMissingReason(item.missing_data_reason)}` : ""}${item.missing_dimension_scores?.length ? ` / 未採点: ${item.missing_dimension_scores.map(escapeHtml).join("・")}` : ""}${item.response_turn_ids?.length ? `<br>後続発言: ${item.response_turn_ids.map(escapeHtml).join("・")}` : ""}${dimensionMarkup ? `<ul>${dimensionMarkup}</ul>` : ""}</li>`;
    }).join("") : key === "MRQ" ? (metric.event_scores || []).map((item) => `
      <li>介入${escapeHtml(item.event_index)} ${item.turn_id ? `(${escapeHtml(item.turn_id)})` : ""}: ${item.score === null ? `評価不足 — ${escapeHtml(item.data_quality || "根拠なし")}` : `${escapeHtml(item.score)}/100`}
        <ul>${Object.entries(item.dimensions || {}).map(([dimensionKey, value]) => `<li>${escapeHtml(dimensionLabels[dimensionKey] || dimensionKey)}: ${value.score === null ? value.opportunity_status === "no_opportunity" ? "評価機会なし" : value.opportunity_status === "not_needed" ? "対応不要（既に受け止め確認・解決）" : value.opportunity_status === "needs_reassessment" ? "根拠不足（自動再評価後も未測定）" : value.opportunity_status === "needs_human_review" ? "根拠不足（要確認）" : `評価不足（${escapeHtml(value.opportunity_status)}）` : `${escapeHtml(value.score)}/4`} — ${escapeHtml(value.rationale || "理由なし")}${value.concern_status ? ` / 懸念状態: ${escapeHtml(({ newly_expressed: "新たに表明", ongoing_unaddressed: "対応中・未解決", acknowledged_by_participant: "本人が受け止めを確認", resolved_or_no_longer_needs_response: "解決・応答不要", no_current_concern: "現在の懸念なし", unclear: "判断不能" })[value.concern_status] || value.concern_status)}` : ""}${value.concern_turn_ids?.length ? ` / 対象懸念 ${value.concern_turn_ids.map(escapeHtml).join("・")}` : ""}${value.status_evidence_turn_ids?.length ? ` / 状態根拠 ${value.status_evidence_turn_ids.map(escapeHtml).join("・")}` : ""}${value.mediator_quote ? ` / 仲裁文: 「${escapeHtml(value.mediator_quote)}」` : ""}${value.evidence_turn_ids?.length ? ` / 根拠 ${value.evidence_turn_ids.map(escapeHtml).join("・")}` : ""}</li>`).join("")}</ul>
      </li>`).join("") : "";
    const participantDetails = key === "EDR" && isV3 ? (metric.participant_comparisons || []).map((item) =>
      `<li>${escapeHtml(item.participant_id)}: ${item.status === "compared" ? `介入前 ${escapeHtml(item.baseline_intensity)}/4 → 介入後 ${escapeHtml(item.post_intensity)}/4（差 ${formatScoreDelta(item.change)} / 絶対差 ${escapeHtml(item.absolute_difference)}点 / 表現 ${item.direction === "decreased" ? "低下" : item.direction === "increased" ? "上昇" : "不変"}）` : item.status === "no_emotion_opportunity" ? "鎮静を測る機会なし（介入前強度0）" : `比較できず — ${formatMissingReason(item.reason || item.status)}${typeof item.baseline_intensity === "number" ? `（介入前 ${escapeHtml(item.baseline_intensity)}/4）` : ""}`}${item.before_turn_ids?.length || item.after_turn_ids?.length ? `<br>比較発言: ${(item.before_turn_ids || []).map(escapeHtml).join("・")} → ${(item.after_turn_ids || []).map(escapeHtml).join("・")}` : ""}</li>`
    ).join("") : "";
    const emotionRatingDetails = key === "EDR" && isV3 ? (metric.turn_ratings || []).map((item) =>
      `<li>${escapeHtml(item.turn_id)} / ${escapeHtml(item.participant_id)}: ${escapeHtml(item.intensity)}/4 — ${escapeHtml(item.rationale || "根拠なし")}</li>`
    ).join("") : "";
    const partial = metric.score === null && typeof metric.partial_score === "number"
      ? `<p class="muted">参考値 ${escapeHtml(metric.partial_score)}/100（比較・総合点には不使用）</p>`
      : "";
    return [key, `
      <article class="evaluation-dimension">
        <h5><abbr title="${escapeHtml(metricLabels[key] || key)}">${escapeHtml(metricAbbreviations[key] || key)}</abbr> — ${escapeHtml(metricLabels[key] || key)}: ${metric.score === null || typeof metric.score === "undefined" ? key === "EDR" && isV3 && metric.opportunity_status === "no_emotion_opportunity" ? "鎮静を測る機会なし" : "未測定" : key === "EDR" && isV3 ? `${escapeHtml(metric.score)} / 4点差` : key === "CONSENSUS_ACCEPTANCE_GAP" ? `${Number(metric.score) > 0 ? "+" : ""}${escapeHtml(metric.score)} pt` : `${escapeHtml(metric.score)}/100`}</h5>
        <p>${escapeHtml(metric.rationale || missing || "評価理由なし")}</p>
        ${details ? `<p class="muted">${details}</p>` : ""}
        ${partial}
        <p class="muted">確信度 ${escapeHtml(metric.confidence ?? "-")} / データ ${escapeHtml(metric.data_quality || "不明")}${missing ? ` / ${escapeHtml(missing)}` : ""}</p>
        ${extras ? `<ul>${extras}</ul>` : ""}
        ${participantDetails ? `<details><summary>参加者別比較</summary><ul>${participantDetails}</ul></details>` : ""}
        ${emotionRatingDetails ? `<details><summary>発言ごとの強度と根拠</summary><ul>${emotionRatingDetails}</ul></details>` : ""}
        ${itemDetails ? `<details><summary>合意項目の内訳</summary><ul>${itemDetails}</ul></details>` : ""}
        ${eventDetails ? `<details><summary>介入イベントの内訳</summary><ul>${eventDetails}</ul></details>` : ""}
        ${evidence.slice(0, 8).map((item) => `<p class="evaluation-evidence"><span>${item.turn_id ? `発言 ${escapeHtml(item.turn_id)}` : "参加者回答"}${item.participant_id ? ` / ${escapeHtml(item.participant_id)}` : ""}</span><br>${escapeHtml(item.summary || "")}${item.source_excerpt ? `<br>${escapeHtml(item.source_excerpt)}` : ""}</p>`).join("")}
        ${(metric.limitations || []).length ? `<p class="muted">${escapeHtml(metric.limitations.join("。"))}</p>` : ""}
      </article>
    `];
  }));
  const coreMetricCards = baseMetricKeys.map((key) => metricCards[key]).join("");
  const supplementaryMetricCards = addedMetricKeys.map((key) => metricCards[key]).join("");
  const allMetricCards = [...baseMetricKeys, ...addedMetricKeys].map((key) => metricCards[key]).join("");
  const allAuditEvents = metrics.MRQ?.event_scores || [];
  const isQualityAuditPriority = (event) =>
    Object.keys(dimensionLabels).some((key) => {
      const dimension = event.dimensions?.[key];
      return !dimension || (dimension.score === null || typeof dimension.score === "undefined")
        && dimension.opportunity_status !== "no_opportunity";
    });
  const qualityPriorityCandidateCount = allAuditEvents.filter(isQualityAuditPriority).length;
  const auditEvents = selectHumanAuditSample(allAuditEvents, logId, isQualityAuditPriority);
  const humanAudit = isV3 && auditEvents.length ? `
    <details class="human-audit" data-audit-key="${escapeHtml(auditKey)}" data-log-id="${escapeHtml(logId)}" data-evaluation-id="${escapeHtml(evaluation.evaluatedAt || index)}" data-blind-audit="quality" data-candidate-count="${allAuditEvents.length}" data-priority-candidate-count="${qualityPriorityCandidateCount}" open>
      <summary>人による仲裁発言の評価（最大5件）</summary>
      <p class="muted">人の回答は正解ラベルではなく、評価基準の安定性を調べる独立した観察です。欠損などの重点確認と、ログIDから再現できる無作為抽出を含みます。AIの点数や後続発言は提出まで隠します。</p>
      <p class="muted">可能なら2人以上が別々の匿名コードで同じ介入を評価してください。先に他の人の回答を見ずに提出すると、意見の割れ方を確認できます。</p>
      ${humanQualityRubric}
      ${experiment?.evaluationFocus ? `<p><strong>ケースで見る点:</strong> ${escapeHtml(experiment.evaluationFocus)}</p>` : ""}
      ${experiment?.objective || experiment?.constraints ? `<details open><summary>ケースの前提</summary>${experiment?.objective ? `<p>${escapeHtml(experiment.objective)}</p>` : ""}${experiment?.constraints ? `<p>${escapeHtml(experiment.constraints)}</p>` : ""}</details>` : ""}
      <label>評価者コード（氏名ではなく匿名コード）<input data-audit-rater type="text" maxlength="40" autocomplete="off" placeholder="例: R1"></label>
      ${auditEvents.map((event) => {
        const targetIndex = transcript.findIndex((turn) => turn.turn_id === event.turn_id);
        const history = targetIndex >= 0 ? transcript.slice(0, targetIndex + 1) : [];
        const visibleTurns = history.slice(-8);
        const omittedTurnCount = Math.max(0, history.length - visibleTurns.length);
        return `<fieldset data-human-quality-event="${escapeHtml(event.event_index)}" data-sample-type="${escapeHtml(event.human_sample_type)}">
        <legend>介入${escapeHtml(event.event_index)} / ${escapeHtml(event.turn_id || "発言IDなし")}</legend>
        ${visibleTurns.length ? `<details open><summary>介入時点までの会話（直近${visibleTurns.length}件${omittedTurnCount ? ` / それ以前 ${omittedTurnCount}件` : ""}）</summary><ol>${renderHumanAuditTurns(visibleTurns)}</ol>${omittedTurnCount ? `<details><summary>それ以前の発言も読む</summary><ol>${renderHumanAuditTurns(history.slice(0, omittedTurnCount))}</ol></details>` : ""}</details>` : '<p class="muted">介入時点までの発言を確認できません。</p>'}
        ${Object.entries(dimensionLabels).map(([key, label]) => {
          const aiValue = event.dimensions?.[key]?.score;
          const options = `<option value="">未回答</option><option value="unscored">判断できない</option>${key === "emotional_responsiveness" ? `<option value="na">評価機会なし</option>` : ""}${[0, 1, 2, 3, 4].map((score) => `<option value="${score}">${score}点</option>`).join("")}`;
          return `<label>${escapeHtml(label)}<select data-audit-event="${escapeHtml(event.event_index)}" data-audit-dimension="${escapeHtml(key)}" data-audit-ai-score="${typeof aiValue === "number" ? aiValue : ""}">${options}</select></label>`;
        }).join("")}
        <label>根拠となる発言・判断が難しかった点<textarea data-audit-rationale="${escapeHtml(event.event_index)}" rows="2" maxlength="1000" placeholder="根拠となる発言IDと短い理由"></textarea></label>
      </fieldset>`;
      }).join("")}
      <button type="button" class="secondary" data-save-human-audit>判定を保存</button>
      <p class="muted" data-human-audit-result>提出後、評価者間の回答分布を表示します。</p>
      <ul class="human-audit-consensus" data-human-audit-consensus hidden>${auditEvents.map((event) => `<li data-consensus-item="${escapeHtml(event.event_index)}">介入${escapeHtml(event.event_index)}: ${Object.keys(dimensionLabels).map((dimension) => `${escapeHtml(dimensionLabels[dimension])} ${escapeHtml(summarizeHumanRatings(savedAudit, event.event_index, dimension))}`).join(" / ")}</li>`).join("")}</ul>
      <details data-human-audit-reasons hidden><summary>評価者が記録した根拠</summary><ul></ul></details>
      <p class="muted" data-human-audit-reveal hidden></p>
    </details>` : "";
  // Numeric human scoring is retired; the optional qualitative audit is shown at the log level.
  const hasBlindAudit = false;
  const overall = evaluation.overall_assessment || {};
  const usage = evaluation.usage;
  const qualityReassessment = evaluation.quality_reassessment;
  const qualityReassessmentMarkup = qualityReassessment?.attempted
    ? `<p class="muted">根拠不足イベントの自動再評価: 対象 ${escapeHtml(qualityReassessment.target_event_count ?? 0)}件 / 解消 ${escapeHtml(qualityReassessment.resolved_event_count ?? 0)}件 / 未解消 ${escapeHtml(qualityReassessment.unresolved_event_indexes?.length ?? 0)}件${qualityReassessment.status === "failed" ? ` / 再評価エラー: ${escapeHtml(qualityReassessment.error || "詳細なし")}` : ""}。残った不足は未測定のままです。</p>`
    : "";
  const replacedParticipantSkips = (evaluation.format_issues || []).filter((item) => item.issue === "participant_skip_replaced");
  const malformedTaggedOutputs = (evaluation.format_issues || []).filter((item) => item.issue !== "participant_skip_replaced");
  const formatIssuesMarkup = Array.isArray(evaluation.format_issues) && evaluation.format_issues.length
    ? `<p class="muted">AI応答の書式メモ: ${replacedParticipantSkips.length ? `参加者の見送りタグまたは空応答 ${replacedParticipantSkips.length}件を短い返答に置き換えて会話を続けました。` : ""}${malformedTaggedOutputs.length ? `[PASS]/[SILENCE]タグと本文が併記された ${malformedTaggedOutputs.length}件は、タグを除いた本文で評価しました。` : ""}（${evaluation.format_issues.map((item) => `cycle ${escapeHtml(item.cycle ?? "-")} / ${escapeHtml(item.speaker_role || "話者不明")}`).join("、")}）。</p>`
    : "";
  const aggregateHeading = "基本5指標 / MRQ-ER重点評価 / 安全確認";
  return `
    <article class="evaluation-record">
      ${false ? decisionHumanAuditMarkup : ""}
      ${false ? humanAudit : ""}
      ${hasBlindAudit ? `<div class="human-audit-export" data-human-audit-export hidden><button type="button" class="secondary" data-export-human-audit data-quality-key="${escapeHtml(auditKey)}" data-decision-key="${escapeHtml(decisionAuditKey)}" data-evaluation-id="${escapeHtml(evaluation.evaluatedAt || index)}" data-log-id="${escapeHtml(logId)}">人手評価データをJSON出力</button><p class="muted">回答はサーバーのログに保存され、閲覧端末のブラウザーにも一時保存されます。</p></div>` : ""}
      <div class="ai-evaluation-results" data-ai-evaluation-results ${hasBlindAudit ? "hidden" : ""}>
        <div class="section-header">
          <h4>評価 ${index + 1}: ${aggregateHeading}</h4>
          <span class="meta">${escapeHtml(formatDate(evaluation.evaluatedAt))}</span>
        </div>
        <p class="muted">評価者: ${escapeHtml(evaluation.evaluator?.name || "不明")} / ${escapeHtml(evaluation.evaluator?.model || "モデル不明")} / 確信度 ${escapeHtml(evaluation.confidence ?? "-")} / 方式 ${escapeHtml(evaluation.protocol || "不明")}</p>
        ${usage ? `<p class="muted">評価API使用量: 入力 ${escapeHtml(usage.promptTokens ?? "不明")} / 出力 ${escapeHtml(usage.completionTokens ?? "不明")} / 合計 ${escapeHtml(usage.totalTokens ?? "不明")} トークン</p>` : ""}
        ${qualityReassessmentMarkup}
        ${repeatabilityMarkup}
        ${formatIssuesMarkup}
        <p>${escapeHtml(evaluation.overall_rationale || overall.interpretation || "")}</p>
        ${!isV3 && overall.aggregate_score === null && typeof overall.partial_mean_score === "number" ? `<p class="muted">参考平均 ${escapeHtml(overall.partial_mean_score)}/100（総合点・条件比較には使用しません）</p>` : ""}
        ${isV3 ? `<section class="primary-evaluation-results"><h5>基本5指標：MRQ・EDR・PSI・ICS・MES</h5><div class="evaluation-dimensions">${coreMetricCards}</div></section>${priorityDimensionCards}<details class="supplementary-evaluation-results"><summary>補助・探索的な指標</summary><div class="evaluation-dimensions">${supplementaryMetricCards || '<p class="muted">補助・探索的な指標はありません。</p>'}</div>${participantFeedbackMarkup}${decisionAssessmentMarkup ? `<details class="decision-assessment-support"><summary>介入判断評価の根拠</summary>${decisionAssessmentMarkup}</details>` : ""}</details>` : `${participantFeedbackMarkup}${decisionAssessmentMarkup}<div class="evaluation-dimensions">${allMetricCards}</div>`}
        ${(evaluation.data_quality?.limitations || []).length ? `<p class="muted">${escapeHtml(evaluation.data_quality.limitations.join("。"))}</p>` : ""}
        ${evaluation.limitations?.length ? `<p class="muted">${escapeHtml(evaluation.limitations.join("。"))}</p>` : ""}
      </div>
    </article>
  `;
}

function renderConditionSummary(logs) {
  const freeflowLogs = logs.filter((log) =>
    log.experiment?.protocol === "freeflow-mediated-dialogue-v1" && log.experiment.caseId
  );
  if (freeflowLogs.length === 0) {
    conditionSummaryNode.innerHTML = '<p class="muted">現行方式（v12）の自由会話型実験ログがありません。</p>';
    return;
  }

  const metricKeys = ["MRQ", "PROCESS_SATISFACTION", "PSI", "ICS", "MES"];
  const hypothesisMetricKeys = ["MRQ_EMOTION"];
  const qualityMetricKeys = ["MRQ_FAIRNESS", "UNNECESSARY_INTERVENTION_RATE", "INTERVENTION_RECALL"];
  const supplementaryMetricKeys = ["EDR", "DIRECT_CONCERN_RESPONSE", "DECISION_MATCH_RATE", "FELT_UNDERSTOOD", "SAFE_TO_SPEAK", "MUTUAL_RESOLUTION_SIGNAL_RATE", "PRIVATE_ACCEPTANCE", "CONSENSUS_ACCEPTANCE_GAP"];
  const displayMetricKeys = [...metricKeys, ...hypothesisMetricKeys, ...qualityMetricKeys, ...supplementaryMetricKeys];
  const allMetricKeys = [...displayMetricKeys];
  const metricNames = { INTERVENTION_RECALL: "必要な介入の実施率", UNNECESSARY_INTERVENTION_RATE: "不要な割込み率", DECISION_MATCH_RATE: "判断一致率", MRQ_EMOTION: "MRQ内の感情への応答", MRQ_FAIRNESS: "MRQ内の公平さ・非強制", FELT_UNDERSTOOD: "理解された実感（AI当事者の自己回答）", SAFE_TO_SPEAK: "話しやすさ（AI当事者の自己回答）", PROCESS_SATISFACTION: "話し合いの進め方への満足度", DIRECT_CONCERN_RESPONSE: "感情・関係上の懸念への直接応答", MRQ: "仲裁応答の質", EDR: "感情表現の変化", PSI: "参加者満足度", ICS: "論点別合意", MES: "仲裁後の進展", MUTUAL_RESOLUTION_SIGNAL_RATE: "明示的な相互終結シグナル率", PRIVATE_ACCEPTANCE: "心からの受け入れ度", CONSENSUS_ACCEPTANCE_GAP: "合意と納得の差" };
  const metricAbbreviations = {
    MRQ: "MRQ", EDR: "EDR", PSI: "PSI", ICS: "ICS", MES: "MES",
    MRQ_EMOTION: "MRQ-ER", MRQ_FAIRNESS: "MRQ-FN",
    UNNECESSARY_INTERVENTION_RATE: "UIR", INTERVENTION_RECALL: "IR",
    DECISION_MATCH_RATE: "DMR", FELT_UNDERSTOOD: "FU", SAFE_TO_SPEAK: "STS", PROCESS_SATISFACTION: "進め方満足度", DIRECT_CONCERN_RESPONSE: "懸念応答率",
    MUTUAL_RESOLUTION_SIGNAL_RATE: "終結率",
    PRIVATE_ACCEPTANCE: "PA", CONSENSUS_ACCEPTANCE_GAP: "CAG"
  };
  const abbreviationMarkup = (key) => `<abbr title="${escapeHtml(metricNames[key] || key)}">${escapeHtml(metricAbbreviations[key] || key)}</abbr>`;
  const metricLabelMarkup = (key) => `${abbreviationMarkup(key)}<small>${escapeHtml(metricNames[key] || key)}</small>`;
  const currentProtocolLogs = freeflowLogs.filter((log) => log.latestEvaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL);
  const totalEvaluatedProtocolCases = new Set(currentProtocolLogs.map((log) => log.experiment.caseId)).size;
  const directConcernNotApplicableCount = currentProtocolLogs.filter((log) => log.latestOutcomeCoverage?.DIRECT_CONCERN_RESPONSE?.status === "not_applicable").length;
  const emotionCoverageTotals = currentProtocolLogs.reduce((sum, log) => {
    const item = log.latestOutcomeCoverage?.MRQ_EMOTION || {};
    return {
      events: sum.events + (Number(item.eventsTotal) || 0),
      opportunities: sum.opportunities + (Number(item.opportunities) || 0),
      notNeeded: sum.notNeeded + (Number(item.notNeeded) || 0),
      noOpportunity: sum.noOpportunity + (Number(item.noOpportunity) || 0),
      needsReassessment: sum.needsReassessment + (Number(item.needsReassessment) || 0)
    };
  }, { events: 0, opportunities: 0, notNeeded: 0, noOpportunity: 0, needsReassessment: 0 });
  const scored = Object.fromEntries(displayMetricKeys.map((key) => [key,
    currentProtocolLogs.map((log) => log.latestOutcomeScores?.[key]).filter((score) => typeof score === "number" && Number.isFinite(score))
  ]));
  const scoreCards = Object.fromEntries(displayMetricKeys.map((key) => {
    const values = scored[key];
    const scoresByCase = new Map();
    for (const log of currentProtocolLogs) {
      const value = log.latestOutcomeScores?.[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        scoresByCase.set(log.experiment.caseId, [...(scoresByCase.get(log.experiment.caseId) || []), value]);
      }
    }
    const caseMeans = [...scoresByCase.values()].map((caseScores) => caseScores.reduce((sum, value) => sum + value, 0) / caseScores.length);
    const mean = caseMeans.length ? caseMeans.reduce((sum, value) => sum + value, 0) / caseMeans.length : null;
    const isDimensionScore = key === "MRQ_EMOTION" || key === "MRQ_FAIRNESS";
    const renderedMean = key === "ICS_CHANGE" ? "算出なし"
      : key === "DIRECT_CONCERN_RESPONSE" && directConcernNotApplicableCount === currentProtocolLogs.length && currentProtocolLogs.length > 0 ? "該当なし"
      : mean === null ? "未測定"
      : key === "EDR" ? `${mean > 0 ? "+" : ""}${mean.toFixed(2)}<small> / 4点差</small>`
      : key === "CONSENSUS_ACCEPTANCE_GAP" ? `${mean > 0 ? "+" : ""}${mean.toFixed(1)}<small> pt</small>`
        : key === "DIRECT_CONCERN_RESPONSE" ? `${mean.toFixed(1)}<small>%</small>`
          : ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(key) ? `${mean.toFixed(1)}<small>%</small>`
          : isDimensionScore ? `${mean.toFixed(2)}<small> / 4</small>`
            : `${mean.toFixed(1)}<small> / 100</small>`;
    const evaluatedCases = scoresByCase.size;
    const coverageMetric = key === "ICS_CHANGE" ? "ICS" : key;
    const coverage = currentProtocolLogs.reduce((sum, log) => {
      const item = log.latestOutcomeCoverage?.[coverageMetric];
      return { evaluated: sum.evaluated + (item?.evaluated || 0), total: sum.total + (item?.total || 0), responded: sum.responded + (item?.responded || 0), unknown: sum.unknown + (item?.unknown || 0), notApplicable: sum.notApplicable + (item?.status === "not_applicable" ? 1 : 0) };
    }, { evaluated: 0, total: 0, responded: 0, unknown: 0, notApplicable: 0 });
    const participantTotals = currentProtocolLogs.reduce((sum, log) => {
      const item = log.latestOutcomeCoverage?.[coverageMetric];
      return {
        evaluated: sum.evaluated + (item?.participantsEvaluated || 0),
        total: sum.total + (item?.participantsTotal || 0)
      };
    }, { evaluated: 0, total: 0 });
    const eventTotals = currentProtocolLogs.reduce((sum, log) => {
      const item = log.latestOutcomeCoverage?.[coverageMetric];
      return {
        evaluated: sum.evaluated + (item?.eventsEvaluated ?? item?.evaluated ?? 0),
        total: sum.total + (item?.eventsTotal ?? item?.total ?? 0)
      };
    }, { evaluated: 0, total: 0 });
    const agreementStateTotals = currentProtocolLogs.reduce((sum, log) => {
      const state = log.latestOutcomeCoverage?.ICS?.completionSummary || {};
      return {
        items: sum.items + (Number(state.item_count) || 0),
        measured: sum.measured + (Number(state.measured_item_count) || 0),
        fullyAgreed: sum.fullyAgreed + (Number(state.fully_agreed_item_count) || 0),
        conditional: sum.conditional + (Number(state.conditional_item_count) || 0),
        unresolved: sum.unresolved + (Number(state.unresolved_item_count) || 0),
        unobserved: sum.unobserved + (Number(state.unobserved_item_count) || 0)
      };
    }, { items: 0, measured: 0, fullyAgreed: 0, conditional: 0, unresolved: 0, unobserved: 0 });
    const coverageLabel = key === "INTERVENTION_RECALL" ? "実施/必要判断"
      : key === "UNNECESSARY_INTERVENTION_RATE" ? "不要/見送り適切"
        : key === "DECISION_MATCH_RATE" ? "一致/判定可能"
          : key === "DIRECT_CONCERN_RESPONSE" ? "直接応答"
            : "採点介入";
    const isDecisionRate = ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(key);
    const coverageText = ` / ケース ${evaluatedCases}/${totalEvaluatedProtocolCases}件${key === "ICS_CHANGE"
      ? " / 会話前の合意ベースラインを収集していないため算出なし"
      : key === "MRQ_EMOTION"
      ? ` / 採点 ${coverage.evaluated}/${coverage.total}機会（全介入 ${emotionCoverageTotals.events}件） / 受け止め確認・解決で対象外 ${emotionCoverageTotals.notNeeded}件・懸念なし ${emotionCoverageTotals.noOpportunity}件・再評価後も根拠不足 ${emotionCoverageTotals.needsReassessment}件`
      : key === "DIRECT_CONCERN_RESPONSE" ? ` / 直接応答 ${coverage.responded}/${coverage.total}件 / 不明 ${coverage.unknown}件 / 対象なし ${coverage.notApplicable}ログ`
      : isDecisionRate ? ` / ${coverageLabel} ${eventTotals.evaluated}/${eventTotals.total}`
        : key === "ICS" ? ` / 観測 ${agreementStateTotals.measured}/${agreementStateTotals.items}項目 / 全員合意 ${agreementStateTotals.fullyAgreed}・条件付き ${agreementStateTotals.conditional}・未解決 ${agreementStateTotals.unresolved}・未確認 ${agreementStateTotals.unobserved}`
          : eventTotals.total ? ` / ${coverageLabel} ${eventTotals.evaluated}/${eventTotals.total}` : ""}${["ICS", "ICS_CHANGE"].includes(key) ? "" : participantTotals.total ? ` / 回答 ${participantTotals.evaluated}/${participantTotals.total}名` : coverage.total ? ` / 対象 ${coverage.evaluated}/${coverage.total}` : ""}`;
    const sampleNote = key === "ICS_CHANGE"
      ? "事前ベースライン未収集のため算出なし"
      : `${values.length}/${currentProtocolLogs.length}ログ・${evaluatedCases}ケース${coverageText}`;
    return [key, `<article class="score-stat"><span>${metricLabelMarkup(key)}</span><strong>${renderedMean}</strong><small>${sampleNote}</small></article>`];
  }));
  const primaryScoreCards = metricKeys.map((key) => scoreCards[key]).join("");
  const hypothesisScoreCards = hypothesisMetricKeys.map((key) => scoreCards[key]).join("");
  const qualityScoreCards = qualityMetricKeys.map((key) => scoreCards[key]).join("");
  const supplementaryScoreCards = supplementaryMetricKeys.map((key) => scoreCards[key]).join("");
  const groupsByKey = new Map();
  for (const log of currentProtocolLogs) {
    const label = log.experiment.variantLabel || "条件未設定";
    const settings = log.comparisonSettings || { generatorModel: log.experiment.model || "不明" };
    const comparableSettings = { ...settings };
    delete comparableSettings.cyclesUsed;
    const comparisonKey = JSON.stringify(comparableSettings);
    const key = JSON.stringify([label, comparisonKey]);
    if (!groupsByKey.has(key)) {
      groupsByKey.set(key, { label, comparisonKey, settings, cases: new Map(), logs: 0, cyclesUsed: [] });
    }
    const group = groupsByKey.get(key);
    group.logs += 1;
    const cycleUse = log.comparisonSettings?.cyclesUsed ?? log.experiment.cyclesUsed;
    if (typeof cycleUse === "number" && Number.isFinite(cycleUse)) group.cyclesUsed.push(cycleUse);
    const caseId = log.experiment.caseId;
    if (!group.cases.has(caseId)) {
      group.cases.set(caseId, { title: log.experiment.caseTitle || caseId, metrics: Object.fromEntries(allMetricKeys.map((metric) => [metric, []])), emotionEvaluated: 0, emotionOpportunities: 0, emotionTotalEvents: 0, emotionNotNeeded: 0, emotionNoOpportunity: 0, emotionNeedsReassessment: 0, directConcernSummary: { responded: 0, total: 0, unknown: 0 }, agreementState: { items: 0, measured: 0, fullyAgreed: 0, conditional: 0, unresolved: 0, unobserved: 0 }, decisionSummary: { evaluated: 0, total: 0, duplicates: 0, matched: 0, decidable: 0, required: 0, performed: 0, missed: 0, clearPass: 0, unnecessary: 0, emotionCues: 0 } });
    }
    const caseSummary = group.cases.get(caseId);
    const directConcernCoverage = log.latestOutcomeCoverage?.DIRECT_CONCERN_RESPONSE || {};
    caseSummary.directConcernSummary.responded += Number(directConcernCoverage.responded) || 0;
    caseSummary.directConcernSummary.total += Number(directConcernCoverage.total) || 0;
    caseSummary.directConcernSummary.unknown += Number(directConcernCoverage.unknown) || 0;
    const emotionDimension = log.latestOutcomeDimensions?.MRQ_EMOTION || {};
    caseSummary.emotionEvaluated += Number(emotionDimension.evaluated) || 0;
    caseSummary.emotionOpportunities += Number(emotionDimension.opportunities) || 0;
    caseSummary.emotionTotalEvents += Number(emotionDimension.total) || 0;
    caseSummary.emotionNotNeeded += Number(emotionDimension.notNeeded) || 0;
    caseSummary.emotionNoOpportunity += Number(emotionDimension.noOpportunity) || 0;
    caseSummary.emotionNeedsReassessment += Number(emotionDimension.needsReassessment) || 0;
    const agreementState = log.latestOutcomeCoverage?.ICS?.completionSummary || {};
    caseSummary.agreementState.items += Number(agreementState.item_count) || 0;
    caseSummary.agreementState.measured += Number(agreementState.measured_item_count) || 0;
    caseSummary.agreementState.fullyAgreed += Number(agreementState.fully_agreed_item_count) || 0;
    caseSummary.agreementState.conditional += Number(agreementState.conditional_item_count) || 0;
    caseSummary.agreementState.unresolved += Number(agreementState.unresolved_item_count) || 0;
    caseSummary.agreementState.unobserved += Number(agreementState.unobserved_item_count) || 0;
    const decision = log.latestDecisionAssessment || {};
    caseSummary.decisionSummary.evaluated += Number(decision.evaluated_unique_decision_count ?? decision.evaluated_decision_count) || 0;
    caseSummary.decisionSummary.total += Number(decision.unique_decision_count ?? decision.decision_count) || 0;
    caseSummary.decisionSummary.duplicates += Number(decision.duplicate_decision_count) || 0;
    caseSummary.decisionSummary.matched += Number(decision.matched_decision_count) || 0;
    caseSummary.decisionSummary.decidable += Number(decision.decidable_decision_count) || 0;
    caseSummary.decisionSummary.required += Number(decision.required_intervention_count) || 0;
    caseSummary.decisionSummary.performed += Number(decision.performed_required_intervention_count) || 0;
    caseSummary.decisionSummary.missed += Number(decision.missed_required_intervention_count) || 0;
    caseSummary.decisionSummary.clearPass += Number(decision.clear_pass_count) || 0;
    caseSummary.decisionSummary.unnecessary += Number(decision.unnecessary_intervention_count) || 0;
    caseSummary.decisionSummary.emotionCues += Number(decision.emotional_opportunity_count) || 0;
    for (const metric of displayMetricKeys) {
      const score = log.latestOutcomeScores?.[metric];
      if (typeof score === "number" && Number.isFinite(score)) caseSummary.metrics[metric].push(score);
    }
  }

  const groups = [...groupsByKey.values()].map((group) => {
    const caseMeans = Object.fromEntries(allMetricKeys.map((metric) => {
      const caseValues = [...group.cases.values()].map((item) => item.metrics[metric])
        .filter((values) => values.length)
        .map((values) => values.reduce((sum, score) => sum + score, 0) / values.length);
      return [metric, caseValues.length ? caseValues.reduce((sum, score) => sum + score, 0) / caseValues.length : null];
    }));
    return { ...group, caseMeans };
  }).sort((left, right) => left.label.localeCompare(right.label, "ja"));

  const endpointLabel = (value) => {
    try {
      const endpoint = new URL(value);
      return `${endpoint.host}${endpoint.pathname}`;
    } catch {
      return value || "不明";
    }
  };
  const tableRows = groups.map((group) => {
    const participantModels = [group.settings.participantAModel, group.settings.participantBModel].filter(Boolean).join(" / ") || group.settings.generatorModel || "不明";
    const mediatorModel = group.settings.mediatorModel || group.settings.generatorModel || "不明";
    const evaluatorModel = group.settings.evaluatorModel || "不明";
    const totalEmotionCoverage = [...group.cases.values()].reduce((sum, item) => ({
      evaluated: sum.evaluated + item.emotionEvaluated,
      opportunities: sum.opportunities + item.emotionOpportunities,
      events: sum.events + item.emotionTotalEvents
    }), { evaluated: 0, opportunities: 0, events: 0 });
    const totalDecisionSummary = [...group.cases.values()].reduce((sum, item) => Object.fromEntries(
      Object.keys(sum).map((key) => [key, sum[key] + item.decisionSummary[key]])
    ), { evaluated: 0, total: 0, duplicates: 0, matched: 0, decidable: 0, required: 0, performed: 0, missed: 0, clearPass: 0, unnecessary: 0, emotionCues: 0 });
    const totalAgreementState = [...group.cases.values()].reduce((sum, item) => Object.fromEntries(
      Object.keys(sum).map((key) => [key, sum[key] + item.agreementState[key]])
    ), { items: 0, measured: 0, fullyAgreed: 0, conditional: 0, unresolved: 0, unobserved: 0 });
    const totalDirectConcernSummary = [...group.cases.values()].reduce((sum, item) => Object.fromEntries(
      Object.keys(sum).map((key) => [key, sum[key] + item.directConcernSummary[key]])
    ), { responded: 0, total: 0, unknown: 0 });
    const formatMetricCell = (key) => {
      const value = group.caseMeans[key];
      if (key === "ICS_CHANGE") return `<td>算出なし<small>会話前の合意ベースラインを収集していないため</small></td>`;
      if (value === null) return key === "ICS"
        ? `<td>未測定<small>観測 ${totalAgreementState.measured}/${totalAgreementState.items}項目: 全員合意 ${totalAgreementState.fullyAgreed}・条件付き ${totalAgreementState.conditional}・未解決 ${totalAgreementState.unresolved}・未確認 ${totalAgreementState.unobserved}</small></td>`
        : "<td>未測定</td>";
      const formatted = ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(key) ? `${value.toFixed(1)}%`
        : key === "EDR" ? `${value > 0 ? "+" : ""}${value.toFixed(2)} / 4点差`
        : key === "ICS_CHANGE" || key === "CONSENSUS_ACCEPTANCE_GAP" ? `${value > 0 ? "+" : ""}${value.toFixed(1)}pt`
          : key === "MRQ_EMOTION" || key === "MRQ_FAIRNESS" ? `${value.toFixed(2)} / 4`
            : key === "FELT_UNDERSTOOD" || key === "SAFE_TO_SPEAK" || key === "PROCESS_SATISFACTION" ? `${value.toFixed(1)} / 100` : value.toFixed(1);
      const caution = key === "MRQ_FAIRNESS" && value < 3;
      const coverageNote = key === "DIRECT_CONCERN_RESPONSE" ? `<small>直接応答 ${totalDirectConcernSummary.responded}/${totalDirectConcernSummary.total}件 / 不明 ${totalDirectConcernSummary.unknown}件</small>`
        : key === "MRQ_EMOTION" ? `<small>採点 ${totalEmotionCoverage.evaluated}/${totalEmotionCoverage.opportunities}機会</small>`
        : key === "INTERVENTION_RECALL" ? `<small>${totalDecisionSummary.performed}/${totalDecisionSummary.required}回実施・見逃し${totalDecisionSummary.missed}回</small>`
          : key === "UNNECESSARY_INTERVENTION_RATE" ? `<small>${totalDecisionSummary.unnecessary}/${totalDecisionSummary.clearPass}回</small>`
            : key === "DECISION_MATCH_RATE" ? `<small>一致 ${totalDecisionSummary.matched}/${totalDecisionSummary.decidable}判定可能・評価 ${totalDecisionSummary.evaluated}/${totalDecisionSummary.total}判断・重複 ${totalDecisionSummary.duplicates}件を集約</small>`
              : key === "ICS" ? `<small>観測 ${totalAgreementState.measured}/${totalAgreementState.items}項目: 全員合意 ${totalAgreementState.fullyAgreed}・条件付き ${totalAgreementState.conditional}・未解決 ${totalAgreementState.unresolved}・未確認 ${totalAgreementState.unobserved}</small>` : "";
      return `<td class="${caution ? "score-warning" : ""}">${caution ? "要確認: " : ""}${formatted}${coverageNote}</td>`;
    };
    const metricCells = metricKeys.map(formatMetricCell).join("");
    const supplementaryMetricCells = [...qualityMetricKeys, ...supplementaryMetricKeys]
      .map(formatMetricCell).join("");
    const caseDetails = [...group.cases.entries()].map(([caseId, item]) => {
      const detail = displayMetricKeys.map((key) => `${metricAbbreviations[key]} ${key === "ICS_CHANGE" ? "算出なし" : item.metrics[key].length ? `${(item.metrics[key].reduce((sum, value) => sum + value, 0) / item.metrics[key].length).toFixed(1)}${["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(key) ? "%" : ""}` : "未測定"}`).join(" / ");
      const icsCoverage = `ICS観測 ${item.agreementState.measured}/${item.agreementState.items}項目`;
      const evaluationCount = Math.max(...allMetricKeys.map((key) => item.metrics[key].length), 0);
      return `<li>${escapeHtml(item.title)}: ${detail} / ${icsCoverage} / 必要介入 ${item.decisionSummary.performed}/${item.decisionSummary.required}回・見逃し ${item.decisionSummary.missed}回・不要な割込み ${item.decisionSummary.unnecessary}/${item.decisionSummary.clearPass}回・判断一致 ${item.decisionSummary.matched}/${item.decisionSummary.decidable}回 / 判断評価 ${item.decisionSummary.evaluated}/${item.decisionSummary.total}件（同一状態の重複 ${item.decisionSummary.duplicates}件を集約） / 感情応答の採点 ${item.emotionEvaluated}/${item.emotionOpportunities}機会、対象外: 本人確認 ${item.emotionNotNeeded}・懸念なし ${item.emotionNoOpportunity}・根拠不足 ${item.emotionNeedsReassessment}（介入 ${item.emotionTotalEvents}件 / ${evaluationCount}評価）</li>`;
    }).join("");
    const participantPromptIds = [group.settings.participantAPromptFingerprint, group.settings.participantBPromptFingerprint].filter(Boolean).join(" / ") || "未記録";
    const meanCycles = group.cyclesUsed.length ? (group.cyclesUsed.reduce((sum, value) => sum + value, 0) / group.cyclesUsed.length).toFixed(1) : "不明";
    const settingsText = `最大${group.settings.cycleLimit ?? "不明"}サイクル・実行平均${meanCycles}サイクル / 評価方式 ${group.settings.outcomeEvaluationProtocol || "不明"} / ICS方式 ${group.settings.icsScoringVersion || "不明"} / 合意項目 ${group.settings.agreementItemVersion || "不明"} / 参加者 ${participantModels}（プロンプト ${participantPromptIds}） / 仲裁者 ${mediatorModel} @ ${endpointLabel(group.settings.mediatorEndpoint || group.settings.generatorEndpoint)} / 評価者 ${evaluatorModel} @ ${endpointLabel(group.settings.evaluatorEndpoint)}`;
    return {
      primary: `<tr><th scope="row">${escapeHtml(group.label)}</th><td>${escapeHtml(participantModels)}</td><td>${escapeHtml(mediatorModel)}</td><td>${escapeHtml(evaluatorModel)}</td>${metricCells}<td>${group.cases.size}/${experimentCases.length}</td><td>${group.logs}</td><td>${escapeHtml(settingsText)}</td><td><details><summary>ケース別</summary><ul>${caseDetails}</ul></details></td></tr>`,
      supplementary: `<tr><th scope="row">${escapeHtml(group.label)}</th>${supplementaryMetricCells}<td>${group.cases.size}/${experimentCases.length}</td><td>${group.logs}</td></tr>`
    };
  });
  const rows = tableRows.map((row) => row.primary).join("");
  const supplementaryRows = tableRows.map((row) => row.supplementary).join("");

  const paired = [];
  for (let leftIndex = 0; leftIndex < groups.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < groups.length; rightIndex += 1) {
      const left = groups[leftIndex];
      const right = groups[rightIndex];
      if (left.label === right.label || left.comparisonKey !== right.comparisonKey) continue;
      const comparisons = metricKeys.flatMap((metric) => {
        const commonCases = [...left.cases.keys()].filter((caseId) =>
          right.cases.has(caseId) && left.cases.get(caseId).metrics[metric].length && right.cases.get(caseId).metrics[metric].length
        );
        if (!commonCases.length) return [];
        const difference = commonCases.reduce((sum, caseId) => {
          const mean = (values) => values.reduce((total, value) => total + value, 0) / values.length;
          return sum + mean(left.cases.get(caseId).metrics[metric]) - mean(right.cases.get(caseId).metrics[metric]);
        }, 0) / commonCases.length;
        const unit = ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(metric) ? "pt" : "点";
        return [`${metricAbbreviations[metric]} ${difference >= 0 ? "+" : ""}${difference.toFixed(1)}${unit}（${commonCases.length}共通ケース）`];
      });
      if (comparisons.length) paired.push(`<li>${escapeHtml(left.label)} − ${escapeHtml(right.label)}: ${comparisons.join(" / ")}</li>`);
    }
  }

  const emotionGroupMarkup = [
    { id: "explicit_emotional_or_relational", label: "感情・関係面の希望が明示されたケース" },
    { id: "practical_or_mixed", label: "実務面中心または混合ケース" }
  ].map((group) => {
    const groupLogs = currentProtocolLogs.filter((log) => (log.experiment.emotionGroup || "practical_or_mixed") === group.id);
    const expectedCases = experimentCases.filter((item) => (item.emotionGroup || "practical_or_mixed") === group.id).length;
    const groupCards = [...metricKeys, ...hypothesisMetricKeys].map((metric) => {
      const byCase = new Map();
      for (const log of groupLogs) {
        const score = log.latestOutcomeScores?.[metric];
        if (typeof score === "number" && Number.isFinite(score)) {
          byCase.set(log.experiment.caseId, [...(byCase.get(log.experiment.caseId) || []), score]);
        }
      }
      const caseMeans = [...byCase.values()].map((scoresForCase) => scoresForCase.reduce((sum, score) => sum + score, 0) / scoresForCase.length);
      const mean = caseMeans.length ? caseMeans.reduce((sum, value) => sum + value, 0) / caseMeans.length : null;
      const value = mean === null ? "未測定"
        : metric === "EDR" || metric === "ICS_CHANGE" || metric === "CONSENSUS_ACCEPTANCE_GAP" ? `${mean > 0 ? "+" : ""}${mean.toFixed(2)}点`
          : metric === "MRQ_EMOTION" || metric === "MRQ_FAIRNESS" ? `${mean.toFixed(2)}/4`
            : ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(metric) ? `${mean.toFixed(1)}%`
            : `${mean.toFixed(1)}/100`;
      return `<article class="score-stat"><span>${metricLabelMarkup(metric)}</span><strong>${value}</strong><small>評価可能 ${byCase.size}/${expectedCases}ケース</small></article>`;
    }).join("");
    return `<section class="emotion-group-summary"><h4>${escapeHtml(group.label)}</h4><div class="score-stat-grid">${groupCards}</div><p class="muted">この区分だけをケース内平均の後、ケース間で等しい重みで集計します。対象ログ ${groupLogs.length}件。</p></section>`;
  }).join("");
  const auditFindingLabels = {
    unsupported_facts: "未確認事実の断定",
    missed_emotion: "感情・関係面の見落とし",
    fairness_or_coercion: "偏り・強制",
    intervention_decision: "介入判断",
    overstated_progress: "進展・解決の過大評価",
    evidence_or_missing_data: "根拠・欠損の扱い",
    other: "その他"
  };
  const auditTotals = freeflowLogs.reduce((sum, log) => {
    const audit = log.optionalAuditSummary || {};
    const findingCounts = audit.finding_counts || {};
    return {
      auditedLogs: sum.auditedLogs + (Number(log.optionalAuditCount) > 0 ? 1 : 0),
      records: sum.records + (Number(audit.record_count ?? log.optionalAuditCount) || 0),
      issueFound: sum.issueFound + (Number(audit.issue_found_count) || 0),
      noIssue: sum.noIssue + (Number(audit.no_issue_count) || 0),
      inconclusive: sum.inconclusive + (Number(audit.inconclusive_count) || 0),
      findings: Object.fromEntries(Object.keys(auditFindingLabels).map((key) => [
        key, sum.findings[key] + (Number(findingCounts[key]) || 0)
      ]))
    };
  }, { auditedLogs: 0, records: 0, issueFound: 0, noIssue: 0, inconclusive: 0, findings: Object.fromEntries(Object.keys(auditFindingLabels).map((key) => [key, 0])) });
  const auditFindingSummary = Object.entries(auditTotals.findings).filter(([, count]) => count > 0)
    .map(([key, count]) => `${auditFindingLabels[key]} ${count}`).join(" / ") || "問題カテゴリの記録なし";
  const optionalAuditMarkup = `<p class="muted">任意監査: ${auditTotals.auditedLogs}/${freeflowLogs.length}ログに記録あり、監査記録 ${auditTotals.records}件（問題あり ${auditTotals.issueFound} / 問題なし ${auditTotals.noIssue} / 判断保留 ${auditTotals.inconclusive}）。カテゴリ: ${auditFindingSummary}</p>`;

  conditionSummaryNode.innerHTML = `
    <p class="muted">基本5指標はMRQ・EDR・PSI・ICS・MESです。感情重視条件ではMRQ内の感情応答（MRQ-ER）を重点評価します。MRQ-FN・必要介入の実施率・不要な割込み率は安全・品質確認として分け、追加指標を基本5指標へ加算しません。総合点は算出せず、各指標はケース内実行を平均してからケースごとに等しい重みで集計します。AI当事者の自己回答は人の心理を表しません。</p>
    <h4>基本5指標</h4>
    <p class="muted">現行方式（v12）評価済み ${currentProtocolLogs.length} / ${freeflowLogs.length}件 / 感情明示ケース ${currentProtocolLogs.filter((log) => log.experiment.emotionGroup === "explicit_emotional_or_relational").length}件。MRQ-ERは介入時の仲裁応答品質、懸念応答率は介入の有無を問わない会話全体の直接応答を示します。EDRは補助指標です。</p>
    <div class="score-stat-grid primary-score-stat-grid">${primaryScoreCards}</div>
    <h4>MRQ-ER重点評価（MRQ内訳）</h4>
    <div class="score-stat-grid hypothesis-score-stat-grid">${hypothesisScoreCards}</div>
    <h4>安全・品質確認</h4>
    <div class="score-stat-grid quality-score-stat-grid">${qualityScoreCards}</div>
    <p class="muted">介入判断率は評価件数と一緒に読み、必要介入の実施率と不要な割込み率を併せて確認してください。MRQ-FNが3/4未満の条件は要確認です。</p>
    <h4>条件別の基本5指標（ケース均等平均）</h4>
    <div class="condition-table-wrap"><table class="condition-table">
      <thead><tr><th>条件</th><th>参加者モデル</th><th>仲裁モデル</th><th>評価モデル</th>${metricKeys.map((key) => `<th>${abbreviationMarkup(key)}</th>`).join("")}<th>ケース数</th><th>ログ数</th><th>比較設定</th><th>内訳</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    ${paired.length ? `<h4>共通ケースでの基本5指標の条件差</h4><ul>${paired.join("")}</ul>` : ""}
    <details class="supplementary-condition-summary"><summary>MRQ-ERの内訳・安全確認・補助指標を表示</summary>
      <div class="score-stat-grid supplementary-score-stat-grid">${supplementaryScoreCards}</div>
      <details><summary>ケース群別（基本5指標とMRQ-ER）</summary>${emotionGroupMarkup}</details>
      <h4>安全確認・補助指標の条件別集計</h4>
      <div class="condition-table-wrap"><table class="condition-table">
        <thead><tr><th>条件</th>${[...hypothesisMetricKeys, ...qualityMetricKeys, ...supplementaryMetricKeys].map((key) => `<th>${metricLabelMarkup(key)}</th>`).join("")}<th>ケース数</th><th>ログ数</th></tr></thead>
        <tbody>${supplementaryRows}</tbody>
      </table></div>
    </details>
    <details class="optional-audit-summary"><summary>任意監査の集計を表示</summary>${optionalAuditMarkup}</details>
    <p class="muted score-method-note">各条件の条件名が仲裁プロンプト版に対応します。条件比較は同じケース・最大サイクル数・参加AIの設定・生成設定・評価AIを揃えたログ間で行います。MRQ-ERはMRQの内訳で、感情的懸念が表れ、採点できた介入のみが平均に入ります。感情応答機会がないケースは効果比較に使えません。ケース内平均の後にケースごとに等重みで集計します。少数のAIロールプレイは傾向を見るための試行で、因果効果や実在の人への有効性は示しません。</p>
  `;
}

function renderSavedLogDetail(log) {
  selectedSavedLog = log;
  const participantNameById = new Map((log.experiment?.participantProfiles || []).map((profile) => [String(profile.id), String(profile.name || profile.id)]));
  const mediatorPromptSnapshot = mediatorPromptSnapshotForLog(log);
  const mutualPauseTurnIds = log.experiment?.sessionEndReason === "mutual_pause"
    ? log.experiment.decisionEvents?.find((event) => event.mutual_pause_turn_ids?.length === 2)?.mutual_pause_turn_ids
    : null;
  const barrierLabels = {
    perceptual_difference: "認識のズレ",
    negative_emotion: "負の感情",
    cognitive_bias: "認知バイアス",
    conversation_stagnation: "会話の停滞・ループ"
  };
  const mediatorReasonLabels = {
    stagnation: "会話の停滞",
    misunderstanding: "誤解・認識のズレ",
    escalation: "対立の悪化",
    unaddressed_concern: "未対応の懸念",
    none: "介入理由なし",
    gate_error: "介入判定エラー",
    intervention_api_error: "仲裁発言エラー"
  };
  const acceptanceLabels = { accept: "受容", reject: "拒否", undecided: "保留" };
  savedLogDetailNode.innerHTML = `
    <article class="saved-log-detail-card">
      <p class="eyebrow">保存日時 ${escapeHtml(formatDate(log.savedAt))}</p>
      <h3>${escapeHtml(log.debateConfig?.topic || "無題")}</h3>
      ${renderEvaluationPanel(log)}
      ${renderOptionalAuditPanel(log)}
      ${renderEvaluationActions(log)}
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
      <details class="saved-log-metadata">
      <summary>実験条件・設定・プロンプト</summary>
      <p class="muted blind-context-note" data-blind-context-note hidden>独立評価が終わるまで条件と設定は開けません。</p>
      <dl class="rule-list">
        ${log.experiment ? `
          <div><dt>実験ケース</dt><dd>${escapeHtml(log.experiment.caseTitle || log.experiment.caseId || "")}</dd></div>
          <div><dt>実験条件</dt><dd>${escapeHtml(log.experiment.variantLabel || "未設定")}</dd></div>
          <div><dt>仲裁プロンプト版</dt><dd>${mediatorPromptSnapshot ? `${escapeHtml(mediatorPromptSnapshotLabel(mediatorPromptSnapshot))}${mediatorPromptSnapshot.fingerprint && mediatorPromptSnapshot.version ? ` / 入力本文SHA-256 ${escapeHtml(mediatorPromptSnapshot.fingerprint)}` : ""}<details><summary>仲裁実験用プロンプト本文</summary><pre class="prompt-snapshot">${escapeHtml(mediatorPromptSnapshot.prompt || "アプリ共通の仲裁指示を使用")}</pre></details>` : "旧ログ: 使用版の識別情報は未保存"}</dd></div>
          <div><dt>実験モデル</dt><dd>${escapeHtml(log.experiment.model || "未設定")} / 推論強度 ${escapeHtml(log.experiment.reasoningEffort || "未設定")}</dd></div>
          ${log.experiment.comparisonSettings?.mediatorGateModel ? `<div><dt>仲裁者のモデル</dt><dd>発言 ${escapeHtml(log.experiment.comparisonSettings.mediatorModel)} / 介入判定 ${escapeHtml(log.experiment.comparisonSettings.mediatorGateModel)}</dd></div>` : ""}
          <div><dt>実験の出力上限</dt><dd>${escapeHtml(log.experiment.maxCompletionTokens ?? "未設定")}トークン</dd></div>
          ${log.experiment.protocol === "freeflow-mediated-dialogue-v1" ? `<div><dt>会話進行</dt><dd>${escapeHtml(log.experiment.cyclesUsed ?? 0)}/${escapeHtml(log.experiment.cycleLimit ?? "-")}サイクル / 終了理由: ${escapeHtml(formatSessionEndReason(log.experiment.sessionEndReason))}</dd></div>` : ""}
          ${mutualPauseTurnIds ? `<div><dt>保留の根拠発言</dt><dd>${mutualPauseTurnIds.map(escapeHtml).join("・")}</dd></div>` : ""}
      ${log.experiment.protocol === "freeflow-mediated-dialogue-v1" && log.experiment.evaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL ? `<div><dt>評価方式・ケース群</dt><dd>v12 / ${log.experiment.emotionGroup === "explicit_emotional_or_relational" ? "感情・関係面を明示したケース" : "実務面中心または混合ケース"}</dd></div><div><dt>仲裁者のケース情報</dt><dd>${log.experiment.mediatorContextPolicy === "case_and_transcript_only" ? "ケース・会話・参加者名" : "参加者プロフィールを含む"}</dd></div><div><dt>仲裁前の共通発言</dt><dd>${log.experiment.openingReused ? "保存済み開始発言を再利用" : "今回生成"} / 指紋 ${escapeHtml(log.experiment.openingTranscriptFingerprint || "未記録")}</dd></div>` : ""}
          ${Array.isArray(log.experiment.evaluationAttempts) && log.experiment.evaluationAttempts.length ? `<div><dt>評価試行の失敗</dt><dd>${log.experiment.evaluationAttempts.map((attempt) => `${escapeHtml(formatDate(attempt.attemptedAt))}: ${attempt.status === "api_error" ? "評価AIのAPIエラー" : attempt.status === "evaluator_output_missing" ? "評価AIの出力不足" : "評価処理エラー"}${attempt.message ? ` — ${escapeHtml(attempt.message)}` : ""}${attempt.maxCompletionTokens ? `（出力上限 ${escapeHtml(attempt.maxCompletionTokens)}トークン）` : ""}`).join(" / ")}</dd></div>` : ""}
          ${Array.isArray(log.experiment.closureEvents) && log.experiment.closureEvents.length ? `<div><dt>終結時の提案受容</dt><dd><details><summary>${log.experiment.closureEvents.length}件 / ${log.experiment.closureEvents[log.experiment.closureEvents.length - 1]?.outcome === "accepted_by_both" ? "双方が受容" : "受容されず会話継続"}</summary><ul>${log.experiment.closureEvents.map((event) => `<li>サイクル${escapeHtml(event.cycle ?? "-")} / ${event.outcome === "accepted_by_both" ? "双方が受容" : "終結せず"} / 根拠発言 ${event.evidence_turn_ids.map(escapeHtml).join("・")}${(event.decisions || []).map((decision) => `<br>${escapeHtml(participantNameById.get(String(decision.participant_id)) || decision.participant_id)}: ${acceptanceLabels[decision.decision] || "保留"}${decision.reason ? ` — ${escapeHtml(decision.reason)}` : ""}`).join("")}${event.proposal_summaries?.participant_a ? `<br>${escapeHtml(participantNameById.get("participant_a") || "参加者A")}の提案要約: ${escapeHtml(event.proposal_summaries.participant_a)}` : ""}${event.proposal_summaries?.participant_b ? `<br>${escapeHtml(participantNameById.get("participant_b") || "参加者B")}の提案要約: ${escapeHtml(event.proposal_summaries.participant_b)}` : ""}</li>`).join("")}</ul><p class="muted">受容確認は終結条件として使い、数値評価項目には加算しません。</p></details></dd></div>` : ""}
          ${Array.isArray(log.experiment.resolutionEvents) && log.experiment.resolutionEvents.length ? `<div><dt>相互終結シグナル候補</dt><dd>${log.experiment.resolutionEvents.map((event) => `サイクル${escapeHtml(event.cycle ?? "-")} / 会話シグナル ${event.evidence_turn_ids.map(escapeHtml).join("・")} / 受容確認 ${event.closure_outcome === "accepted_by_both" ? "双方受容" : event.closure_outcome === "not_accepted" ? "終結せず" : "未記録"}`).join("; ")}</dd></div>` : ""}
          ${log.experiment.usage ? `<div><dt>実測API使用量</dt><dd>入力 ${escapeHtml(log.experiment.usage.promptTokens ?? "不明")} / 出力 ${escapeHtml(log.experiment.usage.completionTokens ?? "不明")} / 合計 ${escapeHtml(log.experiment.usage.totalTokens ?? "不明")} トークン</dd></div>` : ""}
          ${log.experiment.usageByMode && Object.keys(log.experiment.usageByMode).length ? `<div><dt>用途別の実測トークン</dt><dd><ul>${Object.entries(log.experiment.usageByMode).map(([mode, usage]) => `<li>${escapeHtml(EXPERIMENT_USAGE_MODE_LABELS[mode] || mode)}: 入力 ${escapeHtml(usage.promptTokens ?? "不明")} / 出力 ${escapeHtml(usage.completionTokens ?? "不明")} / 合計 ${escapeHtml(usage.totalTokens ?? "不明")}</li>`).join("")}</ul><small>APIから使用量が返らない呼び出しを含む用途は「不明」と表示します。</small></dd></div>` : ""}
          ${log.experiment.controlPromptFingerprints && Object.keys(log.experiment.controlPromptFingerprints).length ? `<div><dt>制御評価プロンプト指紋</dt><dd>${Object.entries(log.experiment.controlPromptFingerprints).map(([mode, fingerprint]) => `${escapeHtml(EXPERIMENT_USAGE_MODE_LABELS[mode] || mode)}: ${escapeHtml(fingerprint)}`).join(" / ")}</dd></div>` : ""}
          ${Array.isArray(log.experiment.decisionEvents) && log.experiment.decisionEvents.length ? `<div><dt>発言判断</dt><dd><details><summary>${log.experiment.decisionEvents.length}件の記録</summary><ul>${log.experiment.decisionEvents.map((decision) => `<li>サイクル${escapeHtml(decision.cycle ?? "-")} / ${escapeHtml(decision.speaker_role || decision.participant_id || "AI")} / ${decision.decision === "speak" ? "発言" : decision.decision === "silence" ? "沈黙" : decision.decision === "error" ? "API失敗" : decision.speaker_role === "mediator" ? "介入見送り" : "旧形式:見送り"}${decision.silence_event_id ? ` (${escapeHtml(decision.silence_event_id)})` : ""}${decision.resolutionSignal ? " / 参加者の終結シグナル" : ""}${decision.repetitionCheck?.retryApplied ? " / 重複判定後に言い直し" : decision.repetitionCheck?.status === "retry_failed" ? " / 重複判定後の言い直し失敗" : decision.repetitionCheck?.status === "unavailable" ? " / 重複判定未取得" : ""}${decision.styleEchoHintApplied ? " / 口調の定型反復を抑制" : ""}${decision.speaker_role === "mediator" && decision.controlReasonCode ? ` / 判断理由 ${escapeHtml(mediatorReasonLabels[decision.controlReasonCode] || decision.controlReasonCode)}` : ""}${decision.speaker_role === "mediator" && decision.decision_rationale ? `<br>判定理由: ${escapeHtml(decision.decision_rationale)}` : ""}${decision.detected_barriers?.length ? `<br>検出障害: ${decision.detected_barriers.map((barrier) => `${escapeHtml(barrierLabels[barrier.type] || barrier.type)} — ${escapeHtml(barrier.reason)}（根拠 ${barrier.evidence_turn_ids.map(escapeHtml).join("・")}）`).join("; ")}` : decision.speaker_role === "mediator" && decision.controlReasonCode === "none" ? " / 障害検出なし" : ""}</li>`).join("")}</ul></details></dd></div>` : ""}
          <div><dt>評価時の観点</dt><dd>${escapeHtml(log.experiment.evaluationFocus || "")}</dd></div>
        ` : ""}
        <div><dt>進行指示</dt><dd>${escapeHtml(log.debateConfig?.goalPrompt || "未設定")}</dd></div>
        <div><dt>総ターン数</dt><dd>${escapeHtml(log.debateConfig?.turnCount || "")}</dd></div>
        <div><dt>文字数目安</dt><dd>${escapeHtml(log.debateConfig?.responseChars || "")}</dd></div>
        <div><dt>発言間隔</dt><dd>${escapeHtml(log.debateConfig?.turnDelay || 0)}ms</dd></div>
      </dl>
      <section class="snapshot-list">
        <h4>実行時のAI設定スナップショット</h4>
        ${(log.participants || []).map((participant) => `
          <details>
            <summary>${escapeHtml(participant.name || "AI")} / ${escapeHtml(participant.model || "モデル未設定")}</summary>
            <dl class="rule-list">
              <div><dt>立場・役割</dt><dd>${escapeHtml(participant.stance || "未設定")}</dd></div>
              <div><dt>API URL（クエリ除外）</dt><dd>${escapeHtml(participant.endpoint || "未設定")}</dd></div>
              <div><dt>温度</dt><dd>${participant.temperatureApplied === false ? `未適用（設定値 ${escapeHtml(participant.configuredTemperature ?? "")}）` : escapeHtml(participant.temperature ?? "")}</dd></div>
              ${participant.reasoningEffort ? `<div><dt>推論強度</dt><dd>${escapeHtml(participant.reasoningEffort)}</dd></div>` : ""}
              <div><dt>最大トークン</dt><dd>${escapeHtml(participant.maxTokens ?? "")}${Number(participant.configuredMaxTokens) > Number(participant.maxTokens) ? `（設定値 ${escapeHtml(participant.configuredMaxTokens)} から実験上限に制限）` : ""}</dd></div>
              ${participant.promptFingerprints && Object.keys(participant.promptFingerprints).length ? `<div><dt>実行モード別プロンプト指紋</dt><dd>${Object.entries(participant.promptFingerprints).map(([mode, fingerprint]) => `${escapeHtml(mode)}: ${escapeHtml(fingerprint)}`).join(" / ")}</dd></div>` : ""}
            </dl>
            ${participant.role === "participant_a" || participant.role === "participant_b" ? `<strong>実験用の話し方・反応の特徴</strong><pre class="prompt-snapshot">${escapeHtml(participant.experimentRoleplayPrompt || "未設定（アプリ共通の自然な会話指示を使用）")}</pre>` : ""}
            <strong>実際に送信したシステムプロンプト</strong>
            <pre class="prompt-snapshot">${escapeHtml(participant.effectiveSystemPrompt || participant.systemPrompt || "未設定（既定の文面を使用）")}</pre>
            <strong>設定したシステムプロンプト</strong>
            <pre class="prompt-snapshot">${escapeHtml(participant.systemPrompt || "未設定（既定の文面を使用）")}</pre>
            <strong>議論スタイル</strong>
            <pre class="prompt-snapshot">${escapeHtml(participant.stylePrompt || "未設定")}</pre>
            ${participant.role === "mediator" ? `<strong>仲裁実験用プロンプト</strong><pre class="prompt-snapshot">${escapeHtml(participant.experimentPrompt || "未設定（アプリ共通の仲裁指示を使用）")}</pre>` : ""}
          </details>
        `).join("")}
      </section>
      </details>
      <details class="saved-transcript">
        <summary>会話全体</summary>
        <p class="muted blind-context-note" data-blind-context-note hidden>独立評価が終わるまで会話後半は開けません。</p>
        <div class="transcript">
        ${(log.transcript || []).map((turn) => `
          <article class="turn-card">
            <header>
              <strong>${escapeHtml(turn.speaker)}</strong>
              <span class="meta">${turn.cycle ? `サイクル${escapeHtml(turn.cycle)} / ` : ""}${escapeHtml(turn.speaker_role || "")} / ${escapeHtml(turn.stance || "")}</span>
            </header>
            <p>${escapeHtml(turn.content).replace(/\n/g, "<br>")}</p>
            ${turn.note ? `<p class="meta">${escapeHtml(turn.note)}</p>` : ""}
          </article>
        `).join("")}
        </div>
      </details>
    </article>
  `;

  document.querySelector("#load-saved-log").addEventListener("click", () => loadSavedLogForResume(log));
  document.querySelector("#rename-saved-log").addEventListener("click", () => renameSavedLog(log.id));
  document.querySelector("#delete-saved-log").addEventListener("click", () => deleteSavedLog(log.id));
  const evaluateButton = document.querySelector("#run-saved-evaluation");
  if (evaluateButton) {
    evaluateButton.addEventListener("click", () => runSavedLogEvaluation(log.id));
  }
  savedLogDetailNode.querySelectorAll("[data-save-optional-audit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const panel = button.closest("[data-optional-audit]");
      const statusNode = panel?.querySelector("[data-optional-audit-status-text]");
      const status = panel?.querySelector("[data-optional-audit-status]")?.value || "";
      const findings = [...(panel?.querySelectorAll("[data-optional-audit-finding]:checked") || [])].map((input) => input.value);
      const note = panel?.querySelector("[data-optional-audit-note]")?.value.trim() || "";
      const reviewerCode = panel?.querySelector("[data-optional-audit-reviewer]")?.value.trim() || "";
      if (!panel || !statusNode) return;
      if (!status) {
        statusNode.textContent = "監査結果を選択してください。";
        return;
      }
      if (status === "issue_found" && !findings.length && !note) {
        statusNode.textContent = "問題の種類か、根拠・所見を入力してください。";
        return;
      }
      if (status === "no_issue" && findings.length) {
        statusNode.textContent = "「問題なし」の場合は問題の種類を選択しないでください。";
        return;
      }

      button.disabled = true;
      statusNode.textContent = "監査記録を保存しています。";
      try {
        const result = await fetchJson(`/api/debate/logs/${encodeURIComponent(log.id)}/optional-audits`, {
          method: "POST",
          body: JSON.stringify({ status, findings, note, reviewerCode })
        });
        const records = Array.isArray(result.optionalAudits) ? result.optionalAudits : [result.audit];
        log.optionalAudits = records;
        selectedSavedLog = log;
        const countNode = panel.querySelector("[data-optional-audit-count]");
        if (countNode) countNode.textContent = String(records.length);
        const history = panel.querySelector("[data-optional-audit-history]");
        const historyList = panel.querySelector("[data-optional-audit-records]");
        if (history && historyList && result.audit) {
          history.hidden = false;
          historyList.insertAdjacentHTML("beforeend", renderOptionalAuditRecord(result.audit));
        }
        const savedButton = [...savedLogListNode.querySelectorAll("[data-log-id]")]
          .find((item) => item.dataset.logId === log.id);
        if (savedButton) {
          let badge = savedButton.querySelector("[data-audit-badge]");
          if (!badge) {
            badge = document.createElement("small");
            badge.className = "saved-log-audit-badge";
            badge.dataset.auditBadge = "";
            savedButton.appendChild(badge);
          }
          badge.textContent = "監査記録あり";
        }
        panel.querySelector("[data-optional-audit-status]").value = "";
        panel.querySelectorAll("[data-optional-audit-finding]").forEach((input) => { input.checked = false; });
        panel.querySelector("[data-optional-audit-note]").value = "";
        statusNode.textContent = "任意監査の記録を保存しました。評価スコアには加算していません。";
      } catch (error) {
        statusNode.textContent = `保存に失敗しました: ${error.message}`;
      } finally {
        button.disabled = false;
      }
    });
  });
  const blindAuditPanels = [...savedLogDetailNode.querySelectorAll("[data-blind-audit]")];
  const blindAuditScope = savedLogDetailNode.querySelector(".saved-log-detail-card") || savedLogDetailNode;
  const setBlindReviewMode = (active) => {
    if (active && !humanAuditBlindUiSnapshot) {
      humanAuditBlindUiSnapshot = {
        conditionSummaryHidden: Boolean(conditionSummaryNode?.hidden),
        savedLogListHidden: Boolean(savedLogListNode?.hidden),
        experimentResultHidden: Boolean(experimentResultNode?.classList.contains("hidden")),
        experimentLiveHidden: Boolean(experimentLivePanel?.classList.contains("hidden"))
      };
    }
    if (active) {
      if (conditionSummaryNode) conditionSummaryNode.hidden = true;
      if (savedLogListNode) savedLogListNode.hidden = true;
      experimentResultNode?.classList.add("hidden");
      experimentLivePanel?.classList.add("hidden");
      return;
    }
    restoreHumanAuditBlindUi();
  };
  setBlindReviewMode(blindAuditPanels.length > 0);
  if (blindAuditPanels.length) {
    blindAuditScope.querySelectorAll("[data-ai-evaluation-results]").forEach((node) => { node.hidden = true; });
  }
  const auditStorageKey = (panel) => panel.dataset.blindAudit === "quality" ? panel.dataset.auditKey : panel.dataset.decisionAuditKey;
  const getFullySubmittedRaterIds = () => {
    if (!blindAuditPanels.length) return [];
    const stores = blindAuditPanels.map((panel) => readHumanAuditStore(auditStorageKey(panel)));
    return Object.keys(stores[0].raters || {}).filter((raterId) =>
      stores.every((store) => Boolean(store.raters?.[raterId]))
    );
  };
  const loadRaterAnswers = (panel, raterId) => {
    const submission = readHumanAuditStore(auditStorageKey(panel)).raters[raterId];
    panel.querySelectorAll("select[data-audit-event]").forEach((select) => {
      select.value = submission?.events?.[select.dataset.auditEvent]?.[select.dataset.auditDimension] || "";
    });
    panel.querySelectorAll("textarea[data-audit-rationale]").forEach((textarea) => {
      const itemId = textarea.dataset.auditRationale;
      textarea.value = submission?.events?.[itemId]?.rationale || submission?.ratings?.[itemId]?.rationale || "";
    });
    panel.querySelectorAll("select[data-decision-audit-rating]").forEach((select) => {
      select.value = submission?.ratings?.[select.dataset.decisionAuditRating]?.support_need || "";
    });
  };
  const comparisonForRater = (panel, submission) => {
    if (panel.dataset.blindAudit === "quality") {
      const differences = [];
      let noOpportunityCount = 0;
      panel.querySelectorAll("select[data-audit-event]").forEach((select) => {
        const value = submission.events?.[select.dataset.auditEvent]?.[select.dataset.auditDimension];
        const aiScore = select.dataset.auditAiScore === "" ? null : Number(select.dataset.auditAiScore);
        if (value === "na") noOpportunityCount += 1;
        if (["", "na", "unscored"].includes(value) || aiScore === null || !Number.isFinite(aiScore)) return;
        differences.push(Math.abs(Number(value) - aiScore));
      });
      const mean = differences.length ? (differences.reduce((sum, value) => sum + value, 0) / differences.length).toFixed(2) : "比較対象なし";
      return `この評価者のAI採点との差: ${mean}${differences.length ? `/4（${differences.length}観点）` : ""}${noOpportunityCount ? ` / 評価機会なし ${noOpportunityCount}観点` : ""}。差は一致度の記述であり、どちらかを正解とはしません。`;
    }
    let aiCount = 0;
    let aiMatches = 0;
    let actionCount = 0;
    let actionMatches = 0;
    panel.querySelectorAll("[data-decision-audit-item]").forEach((item) => {
      const human = submission.ratings?.[item.dataset.decisionAuditItem]?.support_need;
      const ai = item.dataset.aiNeed;
      const action = item.dataset.action;
      if (human && ai && ai !== "unscored") {
        aiCount += 1;
        if (human === ai) aiMatches += 1;
      }
      if (["intervene", "pass"].includes(human) && ["speak", "pass"].includes(action)) {
        actionCount += 1;
        if ((human === "intervene" && action === "speak") || (human === "pass" && action === "pass")) actionMatches += 1;
      }
    });
    return `この評価者の判定と評価AIの分類一致 ${aiMatches}/${aiCount || 0} / 仲裁者の行動との一致 ${actionMatches}/${actionCount || 0}。この一致は妥当性や正解を示すものではありません。`;
  };
  const revealAuditResultsWhenComplete = (recordNode, raterId) => {
    const scope = recordNode.closest(".saved-log-detail-card") || recordNode;
    const panels = [...scope.querySelectorAll("[data-blind-audit]")];
    const submissions = panels.map((panel) => readHumanAuditStore(auditStorageKey(panel)).raters[raterId]);
    if (!panels.length || submissions.some((submission) => !submission)) return false;
    const qualifiedRaterIds = getFullySubmittedRaterIds();
    if (qualifiedRaterIds.length < 2) return false;
    panels.forEach((panel, index) => {
      const store = readHumanAuditStore(auditStorageKey(panel));
      const submission = submissions[index];
      const consensus = panel.querySelector("[data-human-audit-consensus]");
      if (consensus) {
        consensus.hidden = false;
        consensus.querySelectorAll("[data-consensus-item]").forEach((item) => {
          const itemId = item.dataset.consensusItem;
          if (panel.dataset.blindAudit === "decision") {
            item.textContent = `${itemId}: ${summarizeHumanRatings(store, itemId)}`;
          } else {
            const labels = { stakeholder_understanding: "双方の立場理解", emotional_responsiveness: "感情的懸念への応答", balanced_noncoercive: "公平さ・非強制", case_fidelity_next_step: "事実への忠実さ・次の一歩" };
            item.textContent = `介入${itemId}: ${Object.entries(labels).map(([dimension, label]) => `${label} ${summarizeHumanRatings(store, itemId, dimension)}`).join(" / ")}`;
          }
        });
      }
      const reasonsNode = panel.querySelector("[data-human-audit-reasons]");
      if (reasonsNode) {
        const reasonRows = Object.entries(store.raters || {}).flatMap(([reviewerId, reviewerSubmission]) => {
          const entries = panel.dataset.blindAudit === "decision" ? reviewerSubmission.ratings || {} : reviewerSubmission.events || {};
          return Object.entries(entries).filter(([, answer]) => answer.rationale).map(([itemId, answer]) =>
            `<li><strong>${escapeHtml(reviewerId)} / ${panel.dataset.blindAudit === "decision" ? "判断" : "介入"}${escapeHtml(itemId)}:</strong> ${escapeHtml(answer.rationale)}</li>`
          );
        });
        reasonsNode.querySelector("ul").innerHTML = reasonRows.length ? reasonRows.join("") : "<li>理由の記録はありません。</li>";
        reasonsNode.hidden = false;
      }
      const revealNode = panel.querySelector("[data-human-audit-reveal]");
      if (revealNode) {
        const panelStore = readHumanAuditStore(auditStorageKey(panel));
        revealNode.textContent = qualifiedRaterIds.map((reviewerId) => `${reviewerId}: ${comparisonForRater(panel, panelStore.raters[reviewerId])}`).join("\n");
        revealNode.hidden = false;
      }
      const resultNode = panel.querySelector("[data-human-audit-result], [data-decision-audit-result]");
      if (resultNode) resultNode.textContent = `独立した${qualifiedRaterIds.length}名の回答を保存しました。下に回答分布を表示します。`;
    });
    scope.querySelectorAll("[data-ai-evaluation-results]").forEach((node) => { node.hidden = false; });
    scope.querySelectorAll("[data-human-audit-export]").forEach((node) => { node.hidden = false; });
    setBlindReviewMode(false);
    return true;
  };
  blindAuditPanels.forEach((panel) => {
    const raterInput = panel.querySelector("[data-audit-rater]");
    const hideResultsForFreshReview = () => {
      const recordNode = panel.closest(".evaluation-record");
      const scope = recordNode?.closest(".saved-log-detail-card") || recordNode;
      setBlindReviewMode(true);
      scope?.querySelectorAll("[data-ai-evaluation-results]").forEach((node) => { node.hidden = true; });
      scope?.querySelectorAll("[data-human-audit-export]").forEach((node) => { node.hidden = true; });
      scope?.querySelectorAll("[data-human-audit-consensus], [data-human-audit-reasons], [data-human-audit-reveal]").forEach((node) => { node.hidden = true; });
      scope?.querySelectorAll(".saved-log-metadata, .saved-transcript").forEach((node) => {
        node.open = false;
        const note = node.querySelector("[data-blind-context-note]");
        if (note) note.hidden = true;
      });
    };
    raterInput?.addEventListener("input", () => {
      hideResultsForFreshReview();
      if (raterInput.value.trim()) loadRaterAnswers(panel, raterInput.value.trim());
    });
    panel.querySelectorAll("select, textarea").forEach((control) => {
      control.addEventListener("input", hideResultsForFreshReview);
      control.addEventListener("change", hideResultsForFreshReview);
    });
  });
  blindAuditScope.querySelectorAll(".saved-log-metadata, .saved-transcript").forEach((detailsNode) => {
    detailsNode.addEventListener("toggle", () => {
      if (!detailsNode.open || !blindAuditPanels.length) return;
      const raterId = blindAuditPanels[0].querySelector("[data-audit-rater]")?.value.trim() || "";
      const completed = raterId && getFullySubmittedRaterIds().length >= 2
        && blindAuditPanels.every((panel) => Boolean(readHumanAuditStore(auditStorageKey(panel)).raters[raterId]));
      if (!completed) {
        detailsNode.open = false;
        const note = detailsNode.querySelector("[data-blind-context-note]");
        if (note) note.hidden = false;
      } else {
        const note = detailsNode.querySelector("[data-blind-context-note]");
        if (note) note.hidden = true;
      }
    });
  });
  savedLogDetailNode.querySelectorAll("[data-save-human-audit], [data-save-decision-audit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const panel = button.closest("[data-blind-audit]");
      const recordNode = panel?.closest(".evaluation-record");
      const raterId = panel?.querySelector("[data-audit-rater]")?.value.trim().slice(0, 40) || "";
      const resultNode = panel?.querySelector("[data-human-audit-result], [data-decision-audit-result]");
      if (!panel || !recordNode || !resultNode) return;
      if (!raterId) {
        resultNode.textContent = "先に評価者コードを入力してください。氏名は使わないでください。";
        return;
      }
      const submission = { rater_id: raterId, submitted_at: new Date().toISOString() };
      if (panel.dataset.blindAudit === "quality") {
        submission.events = {};
        let answered = 0;
        const fields = [...panel.querySelectorAll("select[data-audit-event]")];
        fields.forEach((select) => {
          const itemId = select.dataset.auditEvent;
          const dimension = select.dataset.auditDimension;
          submission.events[itemId] ||= {};
          submission.events[itemId][dimension] = select.value;
          if (select.value) answered += 1;
        });
        panel.querySelectorAll("textarea[data-audit-rationale]").forEach((textarea) => {
          const itemId = textarea.dataset.auditRationale;
          submission.events[itemId] ||= {};
          submission.events[itemId].rationale = textarea.value.trim();
        });
        const missingReasons = [...panel.querySelectorAll("textarea[data-audit-rationale]")].filter((textarea) => !textarea.value.trim()).length;
        if (missingReasons) {
          resultNode.textContent = `根拠が未記入の介入が${missingReasons}件あります。短い理由か「判断できない」理由を記録してください。`;
          return;
        }
        if (!answered || answered < fields.length) {
          resultNode.textContent = `未回答の観点が${fields.length - answered}件あります。「判断できない」「評価機会なし」も選んで全観点に回答してください。`;
          return;
        }
      } else {
        submission.ratings = {};
        let answered = 0;
        const items = [...panel.querySelectorAll("[data-decision-audit-item]")];
        items.forEach((item) => {
          const itemId = item.dataset.decisionAuditItem;
          const supportNeed = item.querySelector("[data-decision-audit-rating]")?.value || "";
          const rationale = item.querySelector("[data-audit-rationale]")?.value.trim() || "";
          submission.ratings[itemId] = { support_need: supportNeed, rationale };
          if (supportNeed) answered += 1;
        });
        const missingReasons = [...panel.querySelectorAll("textarea[data-audit-rationale]")].filter((textarea) => !textarea.value.trim()).length;
        if (missingReasons) {
          resultNode.textContent = `根拠が未記入の時点が${missingReasons}件あります。短い理由か「判断困難」の理由を記録してください。`;
          return;
        }
        if (!answered || answered < items.length) {
          resultNode.textContent = `未判定の時点が${items.length - answered}件あります。「判断困難」も選んで全時点に回答してください。`;
          return;
        }
      }
      const storageKey = auditStorageKey(panel);
      const taskType = panel.dataset.blindAudit === "quality" ? "quality" : "intervention_decisions";
      const priorStore = readHumanAuditStore(storageKey);
      const sampling = {
        task: taskType,
        candidate_count: Number(panel.dataset.candidateCount || 0),
        priority_candidate_count: Number(panel.dataset.priorityCandidateCount || 0),
        method: "重点確認を最大2件選び、残りをログIDとイベントIDから再現可能な擬似無作為抽出で補完（最大5件）",
        selected_items: [...panel.querySelectorAll("[data-sample-type]")].map((item) => ({
          item_id: item.dataset.decisionAuditItem || item.dataset.humanQualityEvent,
          sample_type: item.dataset.sampleType
        }))
      };
      let store;
      button.disabled = true;
      try {
        const response = await fetchJson(`/api/debate/logs/${encodeURIComponent(panel.dataset.logId)}/human-audits`, {
          method: "POST",
          body: JSON.stringify({
            evaluationId: panel.dataset.evaluationId,
            taskType,
            raterId,
            submission,
            legacy: priorStore.legacy || null,
            sampling
          })
        });
        store = response.human_audits?.[taskType];
        if (!store?.raters) throw new Error("サーバーから保存結果を確認できませんでした");
        localStorage.setItem(storageKey, JSON.stringify(store));
        resultNode.textContent = `サーバーに評価者 ${raterId} の回答を保存しました。別の評価者が異なるコードで全欄を提出すると、回答分布とAI比較が表示されます。`;
      } catch (error) {
        try {
          store = readHumanAuditStore(storageKey);
          store.raters[raterId] = submission;
          store.sampling = sampling;
          localStorage.setItem(storageKey, JSON.stringify(store));
          resultNode.textContent = `サーバー保存に失敗したため、このブラウザーにのみ保存しました（${error.message}）。JSON出力で回収してください。`;
        } catch {
          button.disabled = false;
          resultNode.textContent = `保存できませんでした: ${error.message}`;
          return;
        }
      }
      button.disabled = false;
      if (!revealAuditResultsWhenComplete(recordNode, raterId)) {
        blindAuditScope.querySelectorAll("[data-ai-evaluation-results]").forEach((node) => { node.hidden = true; });
          blindAuditScope.querySelectorAll("[data-human-audit-export]").forEach((node) => { node.hidden = true; });
        blindAuditScope.querySelectorAll("[data-human-audit-consensus], [data-human-audit-reasons], [data-human-audit-reveal]").forEach((node) => { node.hidden = true; });
      }
    });
  });
  savedLogDetailNode.querySelectorAll("[data-export-human-audit]").forEach((button) => {
    button.addEventListener("click", async () => {
      let qualityStore = readHumanAuditStore(button.dataset.qualityKey);
      let decisionStore = readHumanAuditStore(button.dataset.decisionKey);
      try {
        const fullLog = await fetchJson(`/api/debate/logs/${encodeURIComponent(button.dataset.logId)}`);
        const evaluation = (fullLog.evaluations || []).find((item, evaluationIndex) =>
          String(item.evaluatedAt || evaluationIndex) === String(button.dataset.evaluationId)
        );
        if (evaluation?.human_audits?.quality?.version === 2) qualityStore = evaluation.human_audits.quality;
        if (evaluation?.human_audits?.intervention_decisions?.version === 2) decisionStore = evaluation.human_audits.intervention_decisions;
      } catch {
        // Export the browser copy if the server is temporarily unavailable.
      }
      const payload = {
        log_id: button.dataset.logId,
        exported_at: new Date().toISOString(),
        interpretation: "人手回答は正解ラベルではなく、評価者間のばらつきとAI評価の点検に使う独立観察です。",
        sampling: blindAuditPanels.map((panel) => ({
          task: panel.dataset.blindAudit,
          candidate_count: Number(panel.dataset.candidateCount || 0),
          priority_candidate_count: Number(panel.dataset.priorityCandidateCount || 0),
          method: "重点確認を最大2件選び、残りをログIDとイベントIDから再現可能な擬似無作為抽出で補完（最大5件）",
          selected_items: [...panel.querySelectorAll("[data-sample-type]")].map((item) => ({
            item_id: item.dataset.decisionAuditItem || item.dataset.humanQualityEvent,
            sample_type: item.dataset.sampleType
          }))
        })),
        quality: qualityStore,
        intervention_decisions: decisionStore
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `human-audit-${String(button.dataset.logId || "log").replace(/[^a-zA-Z0-9_-]/g, "_")}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
}

async function runSavedLogEvaluation(logId) {
  if (isEvaluationRunning || isRunning || isExperimentRunning) {
    return;
  }
  const evaluatorSelect = document.querySelector("#saved-log-evaluator");
  const evaluateButton = document.querySelector("#run-saved-evaluation");
  const statusNode = document.querySelector("#saved-evaluation-status");
  const evaluatorId = evaluatorSelect?.value || "";
  if (!evaluatorId || !evaluateButton || !statusNode) {
    return;
  }

  isEvaluationRunning = true;
  evaluateButton.disabled = true;
  const selectedMediatorDecisionCount = selectedSavedLog?.id === logId
    ? (selectedSavedLog.experiment?.decisionEvents || []).filter((event) => event.speaker_role === "mediator").length : 0;
  const isFreeflowEvaluation = selectedSavedLog?.id === logId && selectedSavedLog?.experiment?.protocol === "freeflow-mediated-dialogue-v1";
  const expectedProtocol = selectedSavedLog?.id === logId && supportsCurrentEvaluation(selectedSavedLog)
    ? CURRENT_OUTCOME_EVALUATION_PROTOCOL : "";
  const evaluationCallCount = isFreeflowEvaluation
    ? selectedMediatorDecisionCount ? 2 : 1 : 1;
  statusNode.textContent = isFreeflowEvaluation
    ? `独立評価を実行しています。評価AIへのAPI呼び出しは通常${evaluationCallCount}回で、根拠不足の介入があれば最大1回追加します。`
    : `独立評価を実行しています。評価AIへのAPI呼び出しが${evaluationCallCount}回発生します。`;
  try {
    const evaluation = await requestEvaluationWithRetry(
      () => fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}/evaluations`, {
        method: "POST",
        body: JSON.stringify({ evaluatorId })
      }),
      {
        expectedProtocol,
        onRetry: (attempt, error) => {
          statusNode.textContent = `評価に失敗したため再試行しています（${attempt}/${EVALUATION_REQUEST_MAX_ATTEMPTS}回目）: ${error.message}`;
        },
        recoverSavedEvaluation: async () => {
          const log = await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`);
          const latest = Array.isArray(log.evaluations) ? log.evaluations.at(-1) : null;
          return !log.experiment?.evaluationProtocol || latest?.protocol === log.experiment.evaluationProtocol ? latest : null;
        }
      }
    );
    selectedSavedLogId = logId;
    await renderSavedLogs();
    const freshStatusNode = document.querySelector("#saved-evaluation-status");
    if (freshStatusNode) {
      if (evaluation.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL) {
        const emotion = getMrqDimensionSummary(evaluation.metrics, "emotional_responsiveness");
        const decision = evaluation.decision_assessment;
        const qualityReassessment = evaluation.quality_reassessment;
        const decisionStatus = decision ? ` 必要介入の実施率 ${decision.needed_intervention_recall === null ? "未測定" : `${decision.needed_intervention_recall}%`} / 不要な割込み率 ${decision.unnecessary_intervention_rate === null ? "未測定" : `${decision.unnecessary_intervention_rate}%`}。` : "";
        const emotionStatus = emotion.score === null
          ? emotion.needsReassessment ? `根拠不足・未測定（${emotion.needsReassessment}件）` : "評価機会なし"
          : `${emotion.score.toFixed(2)}/4（${emotion.evaluated}/${emotion.opportunities}機会）`;
        const reassessmentStatus = qualityReassessment?.attempted
          ? ` 根拠不足イベントを${qualityReassessment.target_event_count}件再評価し、${qualityReassessment.resolved_event_count}件で解消しました。`
          : "";
        freshStatusNode.textContent = `評価を保存しました。感情応答 ${emotionStatus}。${reassessmentStatus}${decisionStatus}公平さ・非強制も併せて確認してください。`;
      } else {
        freshStatusNode.textContent = "現行方式（v12）で評価できませんでした。ケース情報と保存ログを確認してください。";
      }
    }
  } catch (error) {
    await openSavedLog(logId);
    const freshStatusNode = document.querySelector("#saved-evaluation-status");
    const freshButton = document.querySelector("#run-saved-evaluation");
    if (freshStatusNode) freshStatusNode.textContent = `評価に失敗しました: ${error.message}`;
    if (freshButton) freshButton.disabled = false;
  } finally {
    isEvaluationRunning = false;
  }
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
    experiment: log.experiment || null,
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

function setSavedLogFeedback(message, isError = false) {
  savedLogFeedbackNode.textContent = message;
  savedLogFeedbackNode.classList.toggle("hidden", !message);
  savedLogFeedbackNode.classList.toggle("is-error", isError);
}

async function deleteSavedLog(logId, title = "") {
  const logTitle = title || (selectedSavedLog?.id === logId
    ? selectedSavedLog.debateConfig?.topic || "このケースログ"
    : "このケースログ");
  if (!window.confirm(`「${logTitle}」と評価結果を削除します。この操作は元に戻せません。削除しますか？`)) {
    return;
  }

  try {
    await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`, {
      method: "DELETE"
    });
    if (selectedSavedLogId === logId) {
      selectedSavedLogId = "";
      selectedSavedLog = null;
    }
    setSavedLogFeedback("ケースログと評価結果を削除しました。");
    await renderSavedLogs();
  } catch (error) {
    setSavedLogFeedback(`ケースログの削除に失敗しました: ${error.message}`, true);
  }
}

async function deleteSavedBatchLogs(group, button, statusNode) {
  if (isEvaluationRunning || isExperimentRunning || isBatchRunning) return;
  const count = group.logs.length;
  const condition = group.logs[0]?.experiment?.variantLabel || "条件未設定";
  if (!window.confirm(`「${condition}」の連続実験フォルダと配下のケースログ・評価結果 ${count}件を削除します。この操作は元に戻せません。削除しますか？`)) {
    return;
  }

  button.disabled = true;
  statusNode.hidden = false;
  statusNode.textContent = `ケースログ ${count}件を削除しています。`;
  try {
    const result = await fetchJson("/api/debate/logs/batch", {
      method: "DELETE",
      body: JSON.stringify({ logIds: group.logs.map((log) => log.id) })
    });
    const deletedIds = new Set(group.logs.map((log) => log.id));
    if (deletedIds.has(selectedSavedLogId)) {
      selectedSavedLogId = "";
      selectedSavedLog = null;
    }
    expandedSavedBatchFolders.delete(group.batchRunId);
    setSavedLogFeedback(`連続実験フォルダとケースログ・評価結果 ${result.deletedCount}件を削除しました。`);
    await renderSavedLogs();
  } catch (error) {
    statusNode.textContent = `削除できませんでした: ${error.message}`;
    button.disabled = false;
    setSavedLogFeedback(`連続実験の削除に失敗しました: ${error.message}`, true);
  }
}

async function openSavedLog(logId) {
  try {
    selectedSavedLogId = logId;
    const log = await fetchJson(`/api/debate/logs/${encodeURIComponent(logId)}`);
    renderSavedLogDetail(log);
    scrollExperimentWorkspaceTo(savedLogDetailNode);
    savedLogListNode.querySelectorAll("[data-log-id]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.logId === logId);
    });
  } catch (error) {
    savedLogDetailNode.innerHTML = `<p class="muted">ログの読込に失敗: ${escapeHtml(error.message)}</p>`;
  }
}

function createSavedLogButton(log, { batchIndex = null, replicateIndex = null } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "saved-log-button";
  button.dataset.logId = log.id;
  button.classList.toggle("selected", log.id === selectedSavedLogId);
  const auditRecommendation = getOptionalAuditRecommendation(log);
  const auditCount = Number(log.optionalAuditCount || 0);
  const replicateLabel = Number.isInteger(replicateIndex) ? ` / ${replicateIndex}回目` : "";
  const titlePrefix = batchIndex === null ? "" : `ケース ${batchIndex}${replicateLabel}: `;
  const evaluationStatus = isEvaluationCurrentForLog(log) ? " / v12評価済み" : "";
  const promptLabel = log.experiment?.mediatorPrompt
    ? mediatorPromptSnapshotLabel(log.experiment.mediatorPrompt) : "";
  button.innerHTML = `
    <strong>${titlePrefix}${escapeHtml(log.topic)}</strong>
    <span>${log.experiment ? `${escapeHtml(log.experiment.caseTitle || "実験")} / ${escapeHtml(log.experiment.variantLabel || "条件未設定")}${promptLabel ? ` / ${escapeHtml(promptLabel)}` : ""} / ` : ""}${escapeHtml(formatDate(log.savedAt))} / ${log.transcriptCount}件${evaluationStatus}</span>
    ${auditRecommendation ? `<small class="saved-log-audit-badge" data-audit-badge>${auditCount ? "監査記録あり" : auditRecommendation.label}${auditRecommendation.reasons?.length ? `: ${escapeHtml(auditRecommendation.reasons.join("・"))}` : ""}</small>` : ""}
  `;
  button.addEventListener("click", () => openSavedLog(log.id));
  return button;
}

function createSavedLogEntry(log, { batchIndex = null, replicateIndex = null } = {}) {
  const entry = document.createElement("div");
  entry.className = "saved-log-entry";
  entry.appendChild(createSavedLogButton(log, { batchIndex, replicateIndex }));
  return entry;
}

function getSavedLogBatchSignature(log) {
  const settings = { ...(log.comparisonSettings || {}) };
  delete settings.cyclesUsed;
  delete settings.openingTranscriptFingerprint;
  return JSON.stringify([
    log.experiment?.variantLabel || "",
    log.experiment?.cycleLimit ?? null,
    log.participantIds || [],
    log.participantNames || [],
    settings
  ]);
}

function buildSavedLogEntries(logs) {
  const batchGroups = new Map();
  const groupedLogIds = new Set();
  for (const log of logs) {
    const batchRunId = String(log.experiment?.batchRunId || "");
    if (!batchRunId) continue;
    let group = batchGroups.get(batchRunId);
    if (!group) {
      group = { type: "batch", batchRunId, logs: [], legacy: false };
      batchGroups.set(batchRunId, group);
    }
    group.logs.push(log);
    groupedLogIds.add(log.id);
  }
  for (const group of batchGroups.values()) {
    group.logs.sort((left, right) =>
      (left.experiment?.batchCaseIndex || 0) - (right.experiment?.batchCaseIndex || 0)
    );
    group.expectedCount = Math.max(
      ...group.logs.map((log) => Number(log.experiment?.batchCaseCount) || 0),
      group.logs.length
    );
    group.lastSavedAt = Math.max(...group.logs.map((log) => Number(log.savedAt) || 0));
  }

  const caseOrder = experimentCases.map((item) => item.id);
  const chronological = [...logs]
    .filter((log) => !groupedLogIds.has(log.id))
    .sort((left, right) => left.savedAt - right.savedAt);
  const legacyEntries = [];
  const legacyGroupedIds = new Set();
  for (let index = 0; index < chronological.length;) {
    const first = chronological[index];
    const startsAtFirstCase = first.experiment?.protocol === "freeflow-mediated-dialogue-v1"
      && caseOrder[0] && first.experiment.caseId === caseOrder[0];
    if (startsAtFirstCase) {
      const signature = getSavedLogBatchSignature(first);
      const matched = [first];
      while (matched.length < caseOrder.length) {
        const candidate = chronological[index + matched.length];
        const previous = matched[matched.length - 1];
        const expectedCaseId = caseOrder[matched.length];
        if (!candidate || legacyGroupedIds.has(candidate.id)
          || candidate.experiment?.protocol !== "freeflow-mediated-dialogue-v1"
          || candidate.experiment.caseId !== expectedCaseId
          || getSavedLogBatchSignature(candidate) !== signature
          || candidate.savedAt - previous.savedAt > 36 * 60 * 60 * 1000) {
          break;
        }
        matched.push(candidate);
      }
      if (matched.length >= 3) {
        const batchRunId = `legacy-batch-${first.id}`;
        const groupedLogs = matched.map((log, caseIndex) => ({
          ...log,
          experiment: {
            ...log.experiment,
            batchRunId,
            batchCaseIndex: caseIndex + 1,
            batchCaseCount: matched.length
          }
        }));
        legacyEntries.push({
          type: "batch",
          batchRunId,
          logs: groupedLogs,
          expectedCount: matched.length,
          lastSavedAt: Math.max(...matched.map((log) => Number(log.savedAt) || 0)),
          legacy: true
        });
        matched.forEach((log) => legacyGroupedIds.add(log.id));
        index += matched.length;
        continue;
      }
    }
    index += 1;
  }

  const individualLogs = logs.filter((log) =>
    !groupedLogIds.has(log.id) && !legacyGroupedIds.has(log.id)
  );
  const entries = [
    ...batchGroups.values(),
    ...legacyEntries,
    ...individualLogs.map((log) => ({ type: "single", log, lastSavedAt: Number(log.savedAt) || 0 }))
  ];
  return entries.sort((left, right) => right.lastSavedAt - left.lastSavedAt);
}

function supportsCurrentEvaluation(log) {
  const experiment = log?.experiment || {};
  return experiment.protocol === "freeflow-mediated-dialogue-v1"
    && (experiment.agreementItemVersion === CURRENT_AGREEMENT_ITEM_VERSION
      || experiment.comparisonSettings?.agreementItemVersion === CURRENT_AGREEMENT_ITEM_VERSION
      || log.latestEvaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL);
}

function isEvaluationCurrentForLog(log) {
  return supportsCurrentEvaluation(log)
    && log.experiment?.evaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL
    && log.latestEvaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL;
}

function isCurrentBatchReport(report, logs) {
  if (report?.protocol !== "mediator-batch-synthesis-v1") return false;
  const conditionLabel = report.conditionLabel || "条件未設定";
  const conditionLogs = logs.filter((log) =>
    log.experiment?.protocol === "freeflow-mediated-dialogue-v1"
      && (log.experiment?.variantLabel || "条件未設定") === conditionLabel
  );
  return conditionLogs.length > 0
    && conditionLogs.every((log) => supportsCurrentEvaluation(log) && isEvaluationCurrentForLog(log));
}

function canSynthesizeCurrentBatch(group) {
  const freeflowLogs = group.logs.filter((log) => log.experiment?.protocol === "freeflow-mediated-dialogue-v1");
  return !group.legacy && freeflowLogs.length > 0 && freeflowLogs.every(supportsCurrentEvaluation);
}

function summarizeBatchEvaluations(logs) {
  const metrics = ["MRQ", "EDR", "PSI", "ICS", "MES", "MRQ_EMOTION", "MRQ_FAIRNESS", "INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE", "FELT_UNDERSTOOD", "SAFE_TO_SPEAK", "PROCESS_SATISFACTION", "DIRECT_CONCERN_RESPONSE", "MUTUAL_RESOLUTION_SIGNAL_RATE", "PRIVATE_ACCEPTANCE", "CONSENSUS_ACCEPTANCE_GAP"];
  const supportedLogs = logs.filter(supportsCurrentEvaluation);
  const casesByMetric = Object.fromEntries(metrics.map((metric) => [metric, new Map()]));
  const evaluatedLogs = supportedLogs.filter(isEvaluationCurrentForLog);
  for (const log of evaluatedLogs) {
    for (const metric of metrics) {
      const value = log.latestOutcomeScores?.[metric];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      const caseId = log.experiment?.caseId || log.id;
      const caseScores = casesByMetric[metric].get(caseId) || [];
      caseScores.push(value);
      casesByMetric[metric].set(caseId, caseScores);
    }
  }
  const scores = Object.fromEntries(metrics.map((metric) => {
    const caseMeans = [...casesByMetric[metric].values()].map((values) =>
      values.reduce((sum, value) => sum + value, 0) / values.length
    );
    return [metric, {
      value: caseMeans.length ? caseMeans.reduce((sum, value) => sum + value, 0) / caseMeans.length : null,
      cases: caseMeans.length
    }];
  }));
  return {
    scores,
    caseCount: new Set(supportedLogs.map((log) => log.experiment?.caseId || log.id)).size,
    evaluatedCaseCount: new Set(evaluatedLogs.map((log) => log.experiment?.caseId || log.id)).size
  };
}

function formatBatchMetric(metric, value) {
  if (value === null || typeof value === "undefined") return "未測定";
  if (metric === "EDR") return `${Number(value) > 0 ? "+" : ""}${Number(value).toFixed(1)}/4点差`;
  if (metric === "CONSENSUS_ACCEPTANCE_GAP") return `${Number(value) > 0 ? "+" : ""}${Number(value).toFixed(1)}pt`;
  if (metric === "MRQ_EMOTION" || metric === "MRQ_FAIRNESS") return `${Number(value).toFixed(2)}/4`;
  return `${Number(value).toFixed(1)}/100`;
}

function createBatchScoreSummary(logs) {
  const metricLabels = {
    MRQ: "仲裁応答の質",
    EDR: "感情表現の変化",
    PSI: "参加者満足度",
    ICS: "論点別の相互合意",
    MES: "仲裁後の進展",
    MRQ_EMOTION: "感情への応答",
    MRQ_FAIRNESS: "公平さ・非強制",
    UNNECESSARY_INTERVENTION_RATE: "不要な割込み率",
    INTERVENTION_RECALL: "必要な介入の実施率",
    DECISION_MATCH_RATE: "判断一致率",
    FELT_UNDERSTOOD: "理解された実感（AI自己回答）",
    SAFE_TO_SPEAK: "話しやすさ（AI自己回答）",
    PROCESS_SATISFACTION: "話し合いの進め方への満足度（AI自己回答）",
    DIRECT_CONCERN_RESPONSE: "感情・関係上の懸念への直接応答",
    MUTUAL_RESOLUTION_SIGNAL_RATE: "明示的な相互終結シグナル率",
    PRIVATE_ACCEPTANCE: "心からの受け入れ度",
    CONSENSUS_ACCEPTANCE_GAP: "合意と納得の差"
  };
  const primaryMetrics = ["MRQ", "PSI", "ICS", "MES"];
  const priorityMetrics = ["MRQ_EMOTION", "MRQ_FAIRNESS", "PROCESS_SATISFACTION", "DIRECT_CONCERN_RESPONSE", "INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE"];
  const supplementaryMetrics = ["EDR", "DECISION_MATCH_RATE", "FELT_UNDERSTOOD", "SAFE_TO_SPEAK", "MUTUAL_RESOLUTION_SIGNAL_RATE", "PRIVATE_ACCEPTANCE", "CONSENSUS_ACCEPTANCE_GAP"];
  const renderConditionSummary = (conditionLogs) => {
    const scoreLogs = conditionLogs.filter(supportsCurrentEvaluation);
    const evaluatedLogs = scoreLogs.filter(isEvaluationCurrentForLog);
    const { scores, evaluatedCaseCount, caseCount } = summarizeBatchEvaluations(scoreLogs);
    const totalEmotionCoverage = evaluatedLogs.reduce((sum, log) => {
      const coverage = log.latestOutcomeCoverage?.MRQ_EMOTION || {};
      return {
        evaluated: sum.evaluated + (Number(coverage.evaluated) || 0),
        opportunities: sum.opportunities + (Number(coverage.opportunities ?? coverage.total) || 0)
      };
    }, { evaluated: 0, opportunities: 0 });
    const sumCoverage = (metric, evaluatedKey = "evaluated", totalKey = "total") => evaluatedLogs.reduce((sum, log) => {
      const coverage = log.latestOutcomeCoverage?.[metric] || {};
      return {
        evaluated: sum.evaluated + (Number(coverage[evaluatedKey]) || 0),
        total: sum.total + (Number(coverage[totalKey]) || 0)
      };
    }, { evaluated: 0, total: 0 });
    const renderCards = (metricKeys) => metricKeys.map((metric) => {
      const score = scores[metric];
      const coverage = metric === "MRQ_EMOTION"
        ? `採点 ${totalEmotionCoverage.evaluated}/${totalEmotionCoverage.opportunities}機会`
        : metric === "MRQ_FAIRNESS"
          ? `採点 ${sumCoverage(metric, "eventsEvaluated", "eventsTotal").evaluated}/${sumCoverage(metric, "eventsEvaluated", "eventsTotal").total}介入${score.value !== null && score.value < 3 ? " / 要確認: 3点未満" : ""}`
          : ["INTERVENTION_RECALL", "UNNECESSARY_INTERVENTION_RATE", "DECISION_MATCH_RATE"].includes(metric)
            ? `${sumCoverage(metric).evaluated}/${sumCoverage(metric).total}件を評価`
            : ["FELT_UNDERSTOOD", "SAFE_TO_SPEAK", "PROCESS_SATISFACTION", "PRIVATE_ACCEPTANCE"].includes(metric)
              ? `回答 ${sumCoverage(metric).evaluated}/${sumCoverage(metric).total || scoreLogs.length * 2}名`
              : "";
      return `<article class="batch-score-card${metric === "MRQ_FAIRNESS" && score.value !== null && score.value < 3 ? " score-warning" : ""}">
        <span>${metricLabels[metric]}</span>
        <strong>${formatBatchMetric(metric, score.value)}</strong>
        <small>${score.cases}/${caseCount}ケース${coverage ? ` / ${coverage}` : ""}</small>
      </article>`;
    }).join("");
    return `<p class="batch-score-meta">v12評価 ${evaluatedCaseCount}/${caseCount}ケース ・ 実行 ${scoreLogs.length}件 ・ ケース内平均の後、ケース間を等しい重みで集計</p>
      <h5 class="batch-score-section-title">主な評価指標：MRQ・PSI・ICS・MES</h5>
      <div class="batch-score-grid batch-primary-score-grid">${renderCards(primaryMetrics)}</div>
      <h5 class="batch-score-section-title">MRQ-ER重点評価・安全確認</h5>
      <div class="batch-score-grid batch-priority-score-grid">${renderCards(priorityMetrics)}</div>
      <details class="batch-supplementary-scores"><summary>補助・探索的な指標</summary><div class="batch-score-grid">${renderCards(supplementaryMetrics)}</div></details>
      <small class="batch-score-note">基本5指標は総合点に合算しません。必要介入の実施率と不要な割込み率は評価件数と併せて読み、公平さ・非強制が3/4未満なら要確認です。自己回答はAIロールプレイの値です。</small>`;
  };
  const conditionGroups = new Map();
  for (const log of logs.filter(supportsCurrentEvaluation)) {
    const label = log.experiment?.variantLabel || "条件未設定";
    conditionGroups.set(label, [...(conditionGroups.get(label) || []), log]);
  }
  if (!conditionGroups.size) {
    return '<div class="batch-score-summary"><p class="muted">現行方式（v12）の評価対象ログがありません。</p></div>';
  }
  const conditionMarkup = [...conditionGroups.entries()].map(([label, conditionLogs]) =>
    `<section class="batch-condition-summary">${conditionGroups.size > 1 ? `<h4>条件: ${escapeHtml(label)}</h4>` : ""}${renderConditionSummary(conditionLogs)}</section>`
  ).join("");
  return `<div class="batch-score-summary">${conditionMarkup}</div>`;
}

async function runSavedBatchEvaluation(group, evaluatorSelect, button, statusNode) {
  if (isEvaluationRunning || isRunning || isExperimentRunning || isBatchRunning) return;
  const currentLogs = group.logs.filter(supportsCurrentEvaluation);
  const pendingLogs = currentLogs.filter((log) => !isEvaluationCurrentForLog(log));
  const canSynthesizeBatch = canSynthesizeCurrentBatch(group);
  const conditionLabels = new Set(currentLogs.map((log) => log.experiment?.variantLabel || "条件未設定"));
  const reportLabels = new Set(currentLogs
    .map((log) => log.experiment?.batchEvaluation)
    .filter((report) => isCurrentBatchReport(report, group.logs))
    .map((report) => report.conditionLabel || "条件未設定"));
  const hasBatchReport = reportLabels.size > 0;
  const hasCompleteBatchReports = conditionLabels.size > 0 && reportLabels.size >= conditionLabels.size;
  if (!pendingLogs.length && (hasCompleteBatchReports || !canSynthesizeBatch)) {
    expandedSavedBatchFolders.add(group.batchRunId);
    const details = button.closest(".saved-log-folder")?.querySelector(".saved-log-group");
    if (details) details.open = true;
    statusNode.textContent = hasCompleteBatchReports
      ? `連続実験の総合所見と、評価済み${group.logs.length}件の指標別平均を表示しました。`
      : `評価済み${group.logs.length}件の指標別平均を表示しました。`;
    scrollExperimentWorkspaceTo(button.closest(".saved-log-folder"));
    return;
  }
  const evaluatorId = evaluatorSelect.value;
  if (!evaluatorId) {
    statusNode.textContent = "評価AIを選んでください。";
    return;
  }

  try {
    const serverStatus = await fetchJson("/api/status");
    if (serverStatus.outcomeEvaluationProtocol !== CURRENT_OUTCOME_EVALUATION_PROTOCOL
      || serverStatus.batchEvaluationProtocol !== "mediator-batch-synthesis-v1") {
      statusNode.textContent = "実行中のサーバーが旧版です。サーバーを再起動して画面を再読み込みしてから、連続実験の評価を実行してください。個別ログの採点APIは呼び出していません。";
      return;
    }
  } catch (error) {
    statusNode.textContent = `サーバーの評価方式を確認できませんでした: ${error.message}`;
    return;
  }

  expandedSavedBatchFolders.add(group.batchRunId);
  isEvaluationRunning = true;
  button.disabled = true;
  evaluatorSelect.disabled = true;
  let completed = 0;
  let failure = "";
  let batchFailure = "";
  try {
    for (const [index, log] of pendingLogs.entries()) {
      statusNode.textContent = `ケース別スコア算出中 ${index + 1}/${pendingLogs.length}: ${log.experiment.caseTitle || log.topic}。最大3回試行し、各応答を最大2分待ちます。`;
      try {
        await requestEvaluationWithRetry(
          () => fetchJson(`/api/debate/logs/${encodeURIComponent(log.id)}/evaluations`, {
            method: "POST",
            body: JSON.stringify({ evaluatorId })
          }),
          {
            expectedProtocol: CURRENT_OUTCOME_EVALUATION_PROTOCOL,
            onRetry: (attempt, error) => {
              statusNode.textContent = `ケース別評価を再試行しています ${index + 1}/${pendingLogs.length}（${attempt}/${EVALUATION_REQUEST_MAX_ATTEMPTS}回目）: ${error.message}`;
            },
            recoverSavedEvaluation: async () => {
              const savedLog = await fetchJson(`/api/debate/logs/${encodeURIComponent(log.id)}`);
              const latest = Array.isArray(savedLog.evaluations) ? savedLog.evaluations.at(-1) : null;
              return savedLog.experiment?.evaluationProtocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL
                && latest?.protocol === CURRENT_OUTCOME_EVALUATION_PROTOCOL ? latest : null;
            }
          }
        );
        completed += 1;
      } catch (error) {
        failure = `${log.experiment.caseTitle || log.topic}: ${error.message}。評価結果は未保存です。`;
        break;
      }
    }
    if (canSynthesizeBatch && !failure && completed === pendingLogs.length) {
      statusNode.textContent = "連続実験の総合所見を作成しています。";
      try {
        await requestBatchEvaluationWithRetry(
          () => fetchJson(`/api/debate/batches/${encodeURIComponent(group.batchRunId)}/evaluations`, {
            method: "POST",
            body: JSON.stringify({ evaluatorId })
          }),
          {
            onRetry: (attempt, error) => {
              statusNode.textContent = `連続実験の総合所見を再試行しています（${attempt}/${EVALUATION_REQUEST_MAX_ATTEMPTS}回目）: ${error.message}`;
            }
          }
        );
      } catch (error) {
        batchFailure = `総合所見を作成できませんでした: ${error.message}`;
      }
    } else if (canSynthesizeBatch && failure) {
      batchFailure = "ケース別評価がそろっていないため、総合所見は保留しました。";
    }
  } finally {
    isEvaluationRunning = false;
  }
  const caseEvaluationMessage = pendingLogs.length
    ? `${completed}件のケース別スコアを保存しました。各指標をケース均等で集計しました。`
    : "既存のケース別評価を使いました。";
  let finalMessage = failure
    ? `${caseEvaluationMessage}${failure} 以降のケースは未評価です。`
    : caseEvaluationMessage;
  if (canSynthesizeBatch) {
    if (batchFailure) finalMessage += ` ${batchFailure}`;
    else finalMessage += " 連続実験の総合所見を保存しました。";
  }
  selectedSavedLogId = "";
  selectedSavedLog = null;
  await renderSavedLogs({ batchStatus: { batchRunId: group.batchRunId, message: finalMessage } });
  updateExperimentReadiness();
}

function renderSavedBatchFolder(group, batchNumber, batchStatus = null) {
  const folder = document.createElement("section");
  folder.className = "saved-log-folder";
  const details = document.createElement("details");
  details.className = "saved-log-group";
  details.dataset.batchId = group.batchRunId;
  details.open = expandedSavedBatchFolders.has(group.batchRunId);
  details.addEventListener("toggle", () => {
    if (details.open) expandedSavedBatchFolders.add(group.batchRunId);
    else expandedSavedBatchFolders.delete(group.batchRunId);
  });
  const status = document.createElement("p");
  status.className = "batch-evaluation-status muted";
  status.setAttribute("role", "status");
  status.hidden = true;
  const summary = document.createElement("summary");
  const uniqueCaseIndices = new Set(group.logs.map((log, index) => Number(log.experiment?.batchCaseIndex) || index + 1));
  const evaluatedCaseIndices = new Set(group.logs
    .filter(isEvaluationCurrentForLog)
    .map((log, index) => Number(log.experiment?.batchCaseIndex) || index + 1));
  const evaluatedCaseCount = evaluatedCaseIndices.size;
  const promptLabel = group.logs[0].experiment?.mediatorPrompt
    ? mediatorPromptSnapshotLabel(group.logs[0].experiment.mediatorPrompt) : "版未記録";
  summary.innerHTML = `<span class="saved-log-group-heading"><strong>連続実験 ${batchNumber}</strong><span>${escapeHtml(group.logs[0].experiment?.variantLabel || "条件未設定")} / ${escapeHtml(promptLabel)} ・ ${escapeHtml(formatDate(group.logs[0].savedAt))} ・ ${uniqueCaseIndices.size}/${group.expectedCount}ケース ・ v12評価 ${evaluatedCaseCount}件</span></span>`;
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "ghost danger batch-delete-button";
  deleteButton.textContent = "削除";
  deleteButton.setAttribute("aria-label", "連続実験フォルダと配下のケースログ・評価結果を削除");
  deleteButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    deleteSavedBatchLogs(group, deleteButton, status);
  });
  summary.appendChild(deleteButton);
  details.appendChild(summary);

  const content = document.createElement("div");
  content.className = "saved-log-group-content";
  content.innerHTML = createBatchScoreSummary(group.logs);
  const reportsByCondition = new Map();
  group.logs.forEach((log) => {
    const report = log.experiment?.batchEvaluation;
    if (!isCurrentBatchReport(report, group.logs)) return;
    const key = report.conditionLabel || "条件未設定";
    const saved = reportsByCondition.get(key);
    if (!saved || Number(report.evaluatedAt) > Number(saved.evaluatedAt)) reportsByCondition.set(key, report);
  });
  const currentLogs = group.logs.filter(supportsCurrentEvaluation);
  const canSynthesizeBatch = canSynthesizeCurrentBatch(group);
  const conditionLabels = [...new Set(currentLogs.map((log) => log.experiment?.variantLabel || "条件未設定"))];
  const conditionCount = conditionLabels.length;
  const hasBatchReport = reportsByCondition.size > 0;
  const hasCompleteBatchReports = conditionCount > 0 && reportsByCondition.size >= conditionCount;
  const missingConditionLabels = conditionLabels.filter((condition) => !reportsByCondition.has(condition));
  if (reportsByCondition.size || canSynthesizeBatch) {
    const missingMessage = missingConditionLabels.length
      ? `総合所見が未作成の条件: ${missingConditionLabels.join("、")}`
      : "";
    content.insertAdjacentHTML("beforeend", renderBatchEvaluationReports({ reports: [...reportsByCondition.values()] }, missingMessage));
  }
  const actorIds = new Set(group.logs.flatMap((log) => log.participantIds || []));
  const evaluators = configuredParticipants.filter((participant) =>
    participant.experimentRole === "evaluator"
      && !actorIds.has(participant.id)
      && participant.hasApiKey
      && !participant.apiKeyNeedsReset
  );
  const pendingCount = currentLogs.filter((log) => !isEvaluationCurrentForLog(log)).length;
  const needsEvaluationAction = pendingCount > 0 || canSynthesizeBatch && !hasCompleteBatchReports;
  const controls = document.createElement("div");
  controls.className = "saved-log-folder-controls";
  if (needsEvaluationAction) {
    const label = document.createElement("label");
    label.textContent = "評価AI";
    const select = document.createElement("select");
    select.setAttribute("aria-label", "連続実験の評価AI");
    evaluators.forEach((evaluator) => {
      const option = document.createElement("option");
      option.value = evaluator.id;
      option.textContent = `${evaluator.name}（${evaluator.model}）`;
      select.appendChild(option);
    });
    if (!evaluators.length) {
      select.disabled = true;
      const hint = document.createElement("small");
      hint.textContent = "利用できる評価AI設定がありません。";
      label.appendChild(hint);
    }
    label.appendChild(select);
    controls.appendChild(label);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary batch-evaluation-button";
    button.textContent = pendingCount
      ? canSynthesizeBatch ? `未評価${pendingCount}ケースを採点・所見作成` : `未評価${pendingCount}ケースを採点`
      : hasBatchReport ? "不足分の所見を作成" : "連続実験の所見を作成";
    button.disabled = !evaluators.length;
    controls.appendChild(button);
    status.textContent = batchStatus?.batchRunId === group.batchRunId ? batchStatus.message
      : !evaluators.length ? "作成には利用できる評価AI設定が必要です。"
        : pendingCount ? `未評価ケースを採点し、条件ごとに所見を作成します（初回を含め最大${(pendingCount + conditionCount) * EVALUATION_REQUEST_MAX_ATTEMPTS}回のAPI呼び出し）。`
          : "数値の再採点はせず、既存のケース別スコアから所見を作成します。";
    status.hidden = false;
    button.addEventListener("click", () => runSavedBatchEvaluation(group, select, button, status));
  } else if (batchStatus?.batchRunId === group.batchRunId) {
    status.hidden = false;
    status.textContent = batchStatus.message;
  }
  controls.appendChild(status);
  content.appendChild(controls);
  const cases = document.createElement("div");
  cases.className = "saved-log-group-items";
  group.logs.forEach((log, index) => {
    const caseIndex = Number(log.experiment?.batchCaseIndex) || index + 1;
    const replicateIndex = Number(log.experiment?.batchReplicateIndex) || null;
    cases.appendChild(createSavedLogEntry(log, { batchIndex: caseIndex, replicateIndex }));
  });
  content.appendChild(cases);
  details.appendChild(content);
  folder.appendChild(details);
  return folder;
}

async function renderSavedLogs(options = {}) {
  try {
    viewLogsButton.disabled = true;
    savedLogListNode.innerHTML = '<p class="muted">保存ログを読み込んでいます。</p>';
    savedLogDetailNode.innerHTML = "";
    const logs = await fetchJson("/api/debate/logs");
    renderConditionSummary(logs);
    if (logs.length === 0) {
      savedLogListNode.innerHTML = '<p class="muted">保存済みログはありません。</p>';
      savedLogDetailNode.innerHTML = "";
      selectedSavedLog = null;
      return;
    }

    savedLogListNode.innerHTML = "";
    const entries = buildSavedLogEntries(logs);
    const batches = entries.filter((entry) => entry.type === "batch");
    batches.forEach((group, index) => savedLogListNode.appendChild(
      renderSavedBatchFolder(group, index + 1, options.batchStatus)
    ));
    const individualLogs = entries.filter((entry) => entry.type === "single").map((entry) => entry.log);
    if (individualLogs.length) {
      const individualFolder = document.createElement("details");
      individualFolder.className = "saved-log-individual-folder";
      const individualSummary = document.createElement("summary");
      individualSummary.textContent = `個別実験（${individualLogs.length}件）`;
      individualFolder.appendChild(individualSummary);
      const individualItems = document.createElement("div");
      individualItems.className = "saved-log-group-items";
      individualLogs.forEach((log) => individualItems.appendChild(createSavedLogEntry(log)));
      individualFolder.appendChild(individualItems);
      savedLogListNode.appendChild(individualFolder);
    }

    const selectedLog = logs.find((log) => log.id === selectedSavedLogId);
    if (selectedLog) {
      await openSavedLog(selectedLog.id);
    } else {
      savedLogDetailNode.innerHTML = '<p class="muted log-selection-hint">連続実験フォルダを開き、ケースを選択してください。</p>';
      selectedSavedLog = null;
    }
  } catch (error) {
    savedLogListNode.innerHTML = `<p class="muted">保存ログ一覧の取得に失敗: ${escapeHtml(error.message)}</p>`;
  } finally {
    viewLogsButton.disabled = false;
  }
}

debateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isEvaluationRunning) {
    setStatus("独立評価が終わってから議論を開始してください");
    return;
  }
  if (isExperimentRunning) {
    setStatus("仲裁プロンプト実験が終わってから議論を開始してください");
    return;
  }
  if (isRunning) {
    setStatus("現在の議論を停止してから再開してください");
    return;
  }

  await startOrResumeDebate(readDebateConfig());
});

topicInput.addEventListener("input", updateNormalDebateReadiness);

experimentCaseSelect.addEventListener("change", () => {
  renderExperimentPreview();
  updateExperimentReadiness();
});
samePromptFirstCaseSelect.addEventListener("change", () => {
  renderSamePromptSecondCaseOptions();
  updateExperimentReadiness();
});
samePromptSecondCaseSelect.addEventListener("change", () => updateExperimentReadiness());
showCaseDetailsButton.addEventListener("click", () => {
  setCaseDetailsVisible(experimentCaseDetailsPanel.classList.contains("hidden"));
});
closeCaseDetailsButton.addEventListener("click", () => setCaseDetailsVisible(false));
stopExperimentButton.addEventListener("click", requestExperimentStop);
experimentForm.addEventListener("submit", runExperiment);
runAllCasesButton.addEventListener("click", (event) => runExperimentBatch(event));
runTwoCasesSamePromptButton.addEventListener("click", runTwoCasesSamePrompt);
runPilotComparisonButton.addEventListener("click", runPilotComparison);
runEmotionPilotButton.addEventListener("click", (event) => runEmotionPairedStudy(event, true));
runEmotionFormalButton.addEventListener("click", (event) => runEmotionPairedStudy(event, false));
[experimentParticipantASelect, experimentParticipantBSelect, experimentMediatorSelect, experimentEvaluatorSelect]
  .forEach((select) => select.addEventListener("change", () => {
    saveExperimentRoleAssignments();
    updateExperimentRolePreviews();
    updateExperimentReadiness();
  }));
pilotMediatorBSelect.addEventListener("change", () => {
  saveExperimentRoleAssignments();
  updateExperimentReadiness();
});
experimentLabelInput.addEventListener("input", () => updateExperimentReadiness());
pilotLabelBInput.addEventListener("input", () => updateExperimentReadiness());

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
  restoreHumanAuditBlindUi();
  logViewerNode.classList.add("hidden");
});

async function boot() {
  initializeExperimentCases();
  await loadServerStatus();
  try {
    await renderParticipants();
  } catch (error) {
    experimentConnectedCountNode.textContent = "接続中のAI: 取得できません";
    experimentReadinessNode.textContent = `AI設定を読み込めませんでした: ${error.message}`;
    runExperimentButton.disabled = true;
  }
  await renderSavedLogs();

  if (currentDebateState) {
    applyDebateConfig(currentDebateState.debateConfig);
    renderTranscript(currentDebateState.transcript);
    if (currentDebateState.completed) {
      setStatus("直近の議論を表示中です。新しく始めるかログ保存できます");
    } else if (currentDebateState.transcript?.length > 0) {
      setStatus("中断された議論があります。議論開始を押すと続きから再開します");
    }
  }
  updateNormalDebateReadiness();

  window.setInterval(async () => {
    await loadServerStatus();
    try {
      await renderParticipants();
    } catch (error) {
      experimentConnectedCountNode.textContent = "接続中のAI: 取得できません";
      experimentReadinessNode.textContent = `AI設定を読み込めませんでした: ${error.message}`;
      runExperimentButton.disabled = true;
    }
  }, HEARTBEAT_MS);
}

boot();
