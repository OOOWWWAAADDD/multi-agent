const HEARTBEAT_MS = 5000;

function randomId(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message = payload?.error || `Request failed: ${response.status}`;
    const error = new Error(message);
    error.statusCode = response.status;
    throw error;
  }

  return payload;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const table = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return table[char] || char;
  });
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getTabId() {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("id");
  if (requestedId) {
    sessionStorage.setItem("ai-debate-tab-id", requestedId);
    window.history.replaceState(null, "", window.location.pathname);
    return requestedId;
  }

  if (params.get("new") === "1") {
    const next = randomId("agent");
    sessionStorage.setItem("ai-debate-tab-id", next);
    window.history.replaceState(null, "", window.location.pathname);
    return next;
  }

  const existing = sessionStorage.getItem("ai-debate-tab-id");
  if (existing) {
    return existing;
  }

  const next = randomId("agent");
  sessionStorage.setItem("ai-debate-tab-id", next);
  return next;
}
