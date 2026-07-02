import { SHOVEL_OVERLAY_CSS } from "./styles.js";
import { createGitHubClient } from "./github.js";

const FAB_INLINE_STYLE =
  "position:fixed;right:24px;bottom:24px;z-index:2147483647;width:52px;height:52px;border-radius:999px;border:none;background:#111827;color:#fff;font-size:22px;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,0.25);";

const EDITABLE_PROPERTIES = [
  { prop: "color", label: "Color", type: "color" },
  { prop: "background-color", label: "Background", type: "color" },
  { prop: "padding-top", label: "Padding top", type: "text" },
  { prop: "padding-right", label: "Padding right", type: "text" },
  { prop: "padding-bottom", label: "Padding bottom", type: "text" },
  { prop: "padding-left", label: "Padding left", type: "text" },
  { prop: "margin-top", label: "Margin top", type: "text" },
  { prop: "margin-right", label: "Margin right", type: "text" },
  { prop: "margin-bottom", label: "Margin bottom", type: "text" },
  { prop: "margin-left", label: "Margin left", type: "text" },
  { prop: "font-size", label: "Font size", type: "text" },
  { prop: "font-weight", label: "Font weight", type: "text" },
  { prop: "border-radius", label: "Border radius", type: "text" },
  { prop: "width", label: "Width", type: "text" },
  { prop: "height", label: "Height", type: "text" },
  { prop: "gap", label: "Gap", type: "text" },
  { prop: "display", label: "Display", type: "text" },
];

const PAT_STORAGE_KEY = "shovel_github_pat";

function injectStyles() {
  if (document.getElementById("shovel-overlay-styles")) return;
  const style = document.createElement("style");
  style.id = "shovel-overlay-styles";
  style.textContent = SHOVEL_OVERLAY_CSS;
  document.head.appendChild(style);
}

/**
 * @param {object} config
 * @param {string} [config.repo]
 * @param {string} [config.baseBranch]
 */
export function mountShovelOverlay(config = {}) {
  if (document.querySelector("[data-shovel-root]")) return;

  injectStyles();

  const host = document.createElement("div");
  host.setAttribute("data-shovel-root", "true");
  host.className = "shovel-root";
  host.innerHTML = `
    <button type="button" class="shovel-fab" aria-label="Open Shovel editor" style="${FAB_INLINE_STYLE}">⛏</button>
    <div class="shovel-panel shovel-hidden">
      <header class="shovel-header">
        <strong>Shovel</strong>
        <button type="button" class="shovel-close" aria-label="Close">×</button>
      </header>
      <section class="shovel-section">
        <p class="shovel-hint">Click an element on the page to edit its styles.</p>
        <div class="shovel-selection"></div>
      </section>
      <section class="shovel-section shovel-props"></section>
      <section class="shovel-section shovel-settings">
        <label>
          GitHub repo
          <input class="shovel-input shovel-repo" type="text" placeholder="org/repo" value="${config.repo ?? ""}" />
        </label>
        <label>
          Base branch
          <input class="shovel-input shovel-branch" type="text" value="${config.baseBranch ?? "main"}" />
        </label>
        <label>
          GitHub PAT
          <input class="shovel-input shovel-pat" type="password" placeholder="ghp_..." />
        </label>
      </section>
      <footer class="shovel-footer">
        <button type="button" class="shovel-btn shovel-btn-secondary shovel-reset">Reset preview</button>
        <button type="button" class="shovel-btn shovel-btn-primary shovel-submit" disabled>Submit PR</button>
      </footer>
      <div class="shovel-status"></div>
    </div>
  `;
  document.body.appendChild(host);

  const fab = host.querySelector(".shovel-fab");
  const panel = host.querySelector(".shovel-panel");
  const closeBtn = host.querySelector(".shovel-close");
  const selectionEl = host.querySelector(".shovel-selection");
  const propsEl = host.querySelector(".shovel-props");
  const statusEl = host.querySelector(".shovel-status");
  const submitBtn = host.querySelector(".shovel-submit");
  const resetBtn = host.querySelector(".shovel-reset");
  const repoInput = host.querySelector(".shovel-repo");
  const branchInput = host.querySelector(".shovel-branch");
  const patInput = host.querySelector(".shovel-pat");

  const savedPat = sessionStorage.getItem(PAT_STORAGE_KEY);
  if (savedPat) patInput.value = savedPat;

  /** @type {HTMLElement|null} */
  let selectedElement = null;
  /** @type {string|null} */
  let selectedSource = null;
  /** @type {Map<string, string>} */
  const originalValues = new Map();
  /** @type {Map<string, string>} */
  const pendingChanges = new Map();
  let picking = false;

  const highlight = document.createElement("div");
  highlight.className = "shovel-highlight";
  highlight.style.display = "none";
  highlight.style.position = "fixed";
  document.body.appendChild(highlight);

  function setStatus(message, type = "info") {
    statusEl.textContent = message;
    statusEl.dataset.type = type;
  }

  function openPanel() {
    panel.classList.remove("shovel-hidden");
    picking = true;
    setStatus("Select an element to edit.");
  }

  function closePanel() {
    panel.classList.add("shovel-hidden");
    picking = false;
    highlight.style.display = "none";
  }

  function findStampedElement(target) {
    let node = target;
    while (node && node !== document.body) {
      if (node instanceof HTMLElement && node.hasAttribute("data-shovel-source")) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function isShovelUiEvent(event) {
    const path = event.composedPath();
    return path.includes(host) || path.includes(highlight);
  }

  function positionHighlight(el) {
    const rect = el.getBoundingClientRect();
    highlight.style.display = "block";
    highlight.style.top = `${rect.top}px`;
    highlight.style.left = `${rect.left}px`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
  }

  function renderPropertyEditors() {
    propsEl.innerHTML = "";
    if (!selectedElement) return;

    const isDynamic = selectedElement.getAttribute("data-shovel-dynamic") === "true";
    if (isDynamic) {
      propsEl.innerHTML = `<p class="shovel-warning">This element has dynamic styles or content and cannot be edited safely.</p>`;
      submitBtn.disabled = true;
      return;
    }

    const computed = getComputedStyle(selectedElement);
    const fragment = document.createDocumentFragment();

    for (const { prop, label, type } of EDITABLE_PROPERTIES) {
      const row = document.createElement("label");
      row.className = "shovel-prop-row";
      const value = pendingChanges.get(prop) ?? computed.getPropertyValue(prop).trim();
      originalValues.set(prop, computed.getPropertyValue(prop).trim());

      row.innerHTML = `
        <span>${label}</span>
        <input data-prop="${prop}" type="${type}" value="${escapeHtml(value)}" />
      `;
      fragment.appendChild(row);
    }

    propsEl.appendChild(fragment);
    submitBtn.disabled = pendingChanges.size === 0;

    propsEl.querySelectorAll("input[data-prop]").forEach((input) => {
      input.addEventListener("input", (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;
        const prop = target.dataset.prop;
        if (!prop || !selectedElement) return;

        const value = target.value;
        pendingChanges.set(prop, value);
        selectedElement.style.setProperty(prop, value);
        submitBtn.disabled = pendingChanges.size === 0;
      });
    });
  }

  function selectElement(el) {
    selectedElement = el;
    selectedSource = el.getAttribute("data-shovel-source");
    pendingChanges.clear();
    originalValues.clear();
    positionHighlight(el);

    const tag = el.getAttribute("data-shovel-tag") ?? el.tagName.toLowerCase();
    selectionEl.innerHTML = `
      <div class="shovel-meta">
        <code>&lt;${tag}&gt;</code>
        <code class="shovel-source">${escapeHtml(selectedSource ?? "")}</code>
      </div>
    `;

    renderPropertyEditors();
    setStatus("Editing selected element. Changes preview live on the page.");
  }

  function resetPreview() {
    if (!selectedElement) return;
    for (const [prop, original] of originalValues.entries()) {
      selectedElement.style.setProperty(prop, original);
    }
    pendingChanges.clear();
    renderPropertyEditors();
    setStatus("Preview reset.");
  }

  async function submitPullRequest() {
    if (!selectedElement || !selectedSource || pendingChanges.size === 0) return;

    const repo = repoInput.value.trim();
    const baseBranch = branchInput.value.trim() || "main";
    const token = patInput.value.trim();

    if (!repo || !token) {
      setStatus("GitHub repo and PAT are required.", "error");
      return;
    }

    sessionStorage.setItem(PAT_STORAGE_KEY, token);
    submitBtn.disabled = true;
    setStatus("Creating pull request...");

    try {
      const { applyStyleChanges, detectEditTarget, parseLocation } = await import(
        "@shovel/core"
      );
      const location = parseLocation(selectedSource);
      const github = createGitHubClient({ token, repo, baseBranch });
      const filePath = location.file;
      const source = await github.fetchFile(filePath, baseBranch);
      const target = detectEditTarget(source, location);

      if (target === "unsupported") {
        throw new Error("This element cannot be edited in source.");
      }

      const changes = [...pendingChanges.entries()].map(([property, value]) => ({
        property,
        value,
      }));

      const updated = applyStyleChanges(source, location, changes);
      const diffSummary = changes
        .map((change) => `- \`${change.property}\`: \`${originalValues.get(change.property) ?? ""}\` → \`${change.value}\``)
        .join("\n");

      const pr = await github.createPullRequest({
        filePath,
        content: updated,
        title: `Shovel: visual edit ${filePath}:${location.line}`,
        body: [
          "## Shovel visual edit",
          "",
          `**Element:** \`<${selectedElement.getAttribute("data-shovel-tag") ?? "element"}>\``,
          `**Source:** \`${selectedSource}\``,
          `**Edit target:** \`${target}\``,
          "",
          "### CSS changes",
          diffSummary,
          "",
          "_Created by [Shovel](https://github.com/shovel)_",
        ].join("\n"),
      });

      setStatus(`PR created: #${pr.number}`, "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message, "error");
      submitBtn.disabled = false;
    }
  }

  fab.addEventListener("click", openPanel);
  closeBtn.addEventListener("click", closePanel);
  resetBtn.addEventListener("click", resetPreview);
  submitBtn.addEventListener("click", submitPullRequest);

  document.addEventListener(
    "mousemove",
    (event) => {
      if (!picking || panel.classList.contains("shovel-hidden")) return;
      const el = findStampedElement(event.target);
      if (el && el !== selectedElement) {
        positionHighlight(el);
      }
    },
    true,
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!picking || isShovelUiEvent(event)) return;

      const el = findStampedElement(event.target);
      if (!el) return;

      event.preventDefault();
      event.stopPropagation();
      selectElement(el);
    },
    true,
  );

  window.addEventListener(
    "scroll",
    () => {
      if (selectedElement) positionHighlight(selectedElement);
    },
    true,
  );

  window.addEventListener(
    "resize",
    () => {
      if (selectedElement) positionHighlight(selectedElement);
    },
    true,
  );

  console.info("[Shovel] Editor ready — click the shovel button to start.");
}

/**
 * @param {string} value
 */
function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
