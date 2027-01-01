const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const root = __dirname;
const caseContext = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "experiment-cases.js"), "utf8"), caseContext);
const cases = caseContext.window.EXPERIMENT_CASES;
const source = fs.readFileSync(path.join(root, "debate.js"), "utf8");
const openingLiteral = source.match(/const STUDY_OPENINGS = (\{[\s\S]*?\n\});\n\nfunction sharedOpeningForCase/);
assert.ok(openingLiteral, "authored paired openings must be present");
const openings = vm.runInNewContext(`(${openingLiteral[1]})`);

test("each active study case has two authored, shared opening turns", () => {
  assert.equal(Object.keys(openings).length, cases.length);
  for (const selectedCase of cases) {
    const pair = openings[selectedCase.id];
    assert.ok(Array.isArray(pair), `missing opening pair for ${selectedCase.id}`);
    assert.equal(pair.length, 2);
    assert.ok(pair.every((line) => typeof line === "string" && line.length > 0));
  }
});

test("paired conditions share fixed gate and differ only in mediator speech prompt", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /const gateMarker = studyProtocol \? ""/);
  assert.match(server, /const mediatorSpeechPrompt = studyProtocol \? ""/);
  assert.match(server, /studyCondition === "emotion_priority"/);
  assert.match(server, /感情納得条件: 解決策や実務手順を提示する前に/);
});

test("study logs persist pair identity, ordering, opening fingerprint, and pilot status", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  for (const field of ["studyProtocol", "studyCondition", "pairId", "pairOrder", "sharedOpeningFingerprint", "studyPilot"]) {
    assert.match(server, new RegExp(`${field}:`));
  }
});

test("proposal extraction has explicit statuses and validates exact quote evidence", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /url\.pathname === "\/api\/debate\/study-proposal"/);
  assert.match(server, /status: "no_proposal"/);
  assert.match(server, /status: "ambiguous"/);
  assert.match(server, /status: "extraction_error"/);
  assert.match(server, /sourceTurn\.content\.includes\(quote\)/);
  assert.match(server, /proposalAssessmentCandidate/);
  assert.match(server, /proposalQuote\.length < 8/);
});

test("paired outcomes keep proposal acceptance separate from legacy acceptance", () => {
  const client = fs.readFileSync(path.join(root, "debate.js"), "utf8");
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(client, /sharedProposalAcceptance/);
  assert.match(client, /feltUnderstoodByOtherPeople/);
  assert.match(server, /proposal_acceptance_score:/);
  assert.match(server, /proposal_evidence_turn_id:/);
});

test("new paired runs use v2 and skip proposal acceptance while v1 remains readable", () => {
  const client = fs.readFileSync(path.join(root, "debate.js"), "utf8");
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(client, /studyProtocol: "emotion-satisfaction-paired-v2"/);
  assert.match(client, /if \(runOptions\.studyProtocol === "emotion-satisfaction-paired-v1"\) \{/);
  assert.match(client, /runOptions\.studyProtocol === "emotion-satisfaction-paired-v1" && proposalAssessment\.status === "eligible"/);
  assert.match(client, /isNewPairedStudy \? ""/);
  assert.match(server, /studyProtocol === "emotion-satisfaction-paired-v2" \? \{\} : \{/);
  assert.match(server, /context\.evaluationInput\.study_protocol === "emotion-satisfaction-paired-v2" \? \{\} : \{/);
  assert.match(server, /if \(context\.evaluationInput\.study_protocol !== "emotion-satisfaction-paired-v2"\)/);
  assert.match(server, /Object\.prototype\.hasOwnProperty\.call\(experiment\.studyOutcome, "sharedProposalAcceptance"\)/);
});

test("paired log save does not claim the study baseline is a mediator prompt-library revision", () => {
  const client = fs.readFileSync(path.join(root, "debate.js"), "utf8");
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(client, /promptId: runOptions\.studyProtocol \? "" : mediator\.experimentPromptId/);
  assert.match(client, /prompt: runOptions\.studyProtocol \? "アプリ共通仲裁指示/);
  assert.match(server, /if \(promptSnapshot\?\.promptId\) \{/);
  assert.match(server, /実行ログの仲裁プロンプト版が保存庫と一致しません/);
});
