const els = {
  themeToggle: document.getElementById("theme-toggle"),
  statusChip: document.getElementById("status-chip"),
  fileChip: document.getElementById("file-chip"),

  pickImage: document.getElementById("pick-image"),
  clearImage: document.getElementById("clear-image"),
  imageUpload: document.getElementById("image-upload"),
  dropzone: document.getElementById("dropzone"),
  preview: document.getElementById("preview"),
  displayImage: document.getElementById("display-image"),

  queryInput: document.getElementById("query-input"),
  clearQuery: document.getElementById("clear-query"),
  submitQuery: document.getElementById("submit-query"),
  submitSpinner: document.getElementById("submit-spinner"),

  responseA: document.getElementById("response-container-llama_90b"),
  responseB: document.getElementById("response-container-llama_11b"),
  placeholderA: document.getElementById("placeholder-a"),
  placeholderB: document.getElementById("placeholder-b"),

  errorContainer: document.getElementById("error-container"),
  errorText: document.getElementById("error-text"),
};

function escapeHtml(raw) {
  return String(raw)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}

function setBusy(busy) {
  els.submitQuery.disabled = busy;
  els.submitSpinner.classList.toggle("is-hidden", !busy);
  els.statusChip.textContent = busy ? "Processing…" : "Ready";
}

function showError(message) {
  els.errorText.textContent = message;
  els.errorContainer.classList.remove("is-hidden");
}

function clearError() {
  els.errorContainer.classList.add("is-hidden");
  els.errorText.textContent = "";
}

function setFileChip(file) {
  if (!file) {
    els.fileChip.textContent = "No image";
    return;
  }
  const sizeMb = file.size / (1024 * 1024);
  const niceSize = sizeMb >= 1 ? `${sizeMb.toFixed(2)} MB` : `${Math.round(file.size / 1024)} KB`;
  els.fileChip.textContent = `${file.name} · ${niceSize}`;
}

function setPreviewFromFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  els.displayImage.onload = () => URL.revokeObjectURL(url);
  els.displayImage.src = url;
  els.preview.classList.remove("is-hidden");
  els.clearImage.disabled = false;
  setFileChip(file);
}

function clearImage() {
  els.imageUpload.value = "";
  els.displayImage.removeAttribute("src");
  els.preview.classList.add("is-hidden");
  els.clearImage.disabled = true;
  setFileChip(null);
}

function applySuggestion(text) {
  const trimmed = (els.queryInput.value || "").trim();
  els.queryInput.value = trimmed ? `${trimmed}\n\n${text}` : text;
  els.queryInput.focus();
}

function renderMarkdown(container, text) {
  const safe = escapeHtml(text);
  if (window.marked?.parse) {
    window.marked.setOptions({ mangle: false, headerIds: false });
    container.innerHTML = window.marked.parse(safe);
  } else {
    container.textContent = text;
  }
}

function setResponsesVisible(visible) {
  els.responseA.classList.toggle("is-hidden", !visible);
  els.responseB.classList.toggle("is-hidden", !visible);
  els.placeholderA.classList.toggle("is-hidden", visible);
  els.placeholderB.classList.toggle("is-hidden", visible);
}

function setTheme(next) {
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  const pressed = next === "light";
  els.themeToggle?.setAttribute("aria-pressed", String(pressed));
}

function initTheme() {
  const saved = localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") {
    setTheme(saved);
    return;
  }
  setTheme("dark");
}

function bindUpload() {
  els.pickImage.addEventListener("click", () => els.imageUpload.click());
  els.clearImage.addEventListener("click", clearImage);

  els.imageUpload.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewFromFile(file);
    clearError();
  });

  const onDropFile = (file) => {
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      showError("Please drop a valid image file.");
      return;
    }
    const dt = new DataTransfer();
    dt.items.add(file);
    els.imageUpload.files = dt.files;
    setPreviewFromFile(file);
    clearError();
  };

  els.dropzone.addEventListener("dragenter", (e) => {
    e.preventDefault();
    els.dropzone.classList.add("is-dragover");
  });
  els.dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    els.dropzone.classList.add("is-dragover");
  });
  els.dropzone.addEventListener("dragleave", () => els.dropzone.classList.remove("is-dragover"));
  els.dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    els.dropzone.classList.remove("is-dragover");
    const file = e.dataTransfer?.files?.[0];
    onDropFile(file);
  });

  els.dropzone.addEventListener("click", () => els.imageUpload.click());
  els.dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.imageUpload.click();
    }
  });
}

function bindSuggestions() {
  document.querySelectorAll("[data-suggestion]").forEach((btn) => {
    btn.addEventListener("click", () => applySuggestion(btn.getAttribute("data-suggestion")));
  });
}

function bindQuery() {
  els.clearQuery.addEventListener("click", () => {
    els.queryInput.value = "";
    els.queryInput.focus();
  });

  els.queryInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      els.submitQuery.click();
    }
  });
}

async function submit() {
  const image = els.imageUpload.files?.[0];
  const query = (els.queryInput.value || "").trim();

  clearError();

  if (!image) {
    showError("Please choose an image first.");
    return;
  }
  if (!query) {
    showError("Please type a question.");
    return;
  }

  const formData = new FormData();
  formData.append("image", image);
  formData.append("query", query);

  setBusy(true);
  setResponsesVisible(false);

  try {
    const res = await fetch("/upload_and_query", { method: "POST", body: formData });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.detail || "An error occurred while processing your request.");
    }

    renderMarkdown(els.responseA, data?.llama_90b ?? "No response");
    renderMarkdown(els.responseB, data?.llama_11b ?? "No response");
    setResponsesVisible(true);
  } catch (err) {
    showError(err?.message || String(err));
  } finally {
    setBusy(false);
  }
}

function bindSubmit() {
  els.submitQuery.addEventListener("click", submit);
}

function bindTheme() {
  initTheme();
  els.themeToggle?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    setTheme(current === "dark" ? "light" : "dark");
  });
}

function init() {
  bindTheme();
  bindUpload();
  bindSuggestions();
  bindQuery();
  bindSubmit();
  setFileChip(null);
  setBusy(false);
}

document.addEventListener("DOMContentLoaded", init);

