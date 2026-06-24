(function () {
  "use strict";

  const MAX_JPEG_BYTES = 5 * 1024 * 1024;
  const INITIAL_QUALITY = 0.92;
  const MIN_QUALITY = 0.5;
  const WIDTH_OPTIONS = [500, 1000, 1500, 2000, 2500];
  const DEFAULT_WIDTH = 2000;

  /** @type {{ file: File, url: string }[]} */
  let sourceItems = [];
  /** @type {{ url: string, downloadName: string, blob: Blob }[]} */
  let resultItems = [];
  let selectedWidth = DEFAULT_WIDTH;
  let processing = false;
  /** @type {number | null} */
  let dropdownActiveIndex = null;

  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("file-input");
  const sourcePreviews = document.getElementById("source-previews");
  const resultPreviews = document.getElementById("result-previews");
  const resultsEmpty = document.getElementById("results-empty");
  const btnStart = document.getElementById("btn-start");
  const btnReset = document.getElementById("btn-reset");
  const widthDropdown = document.getElementById("width-dropdown");
  const widthTrigger = document.getElementById("width-trigger");
  const widthValue = document.getElementById("width-value");
  const widthList = document.getElementById("width-list");
  const widthOptions = () =>
    Array.from(widthList.querySelectorAll(".dropdown-option"));

  /**
   * @param {number} bytes
   * @returns {string}
   */
  function formatMegabytes(bytes) {
    const mb = bytes / (1024 * 1024);
    const n = mb.toLocaleString("ru-RU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${n} МБ`;
  }

  /**
   * @param {string} titleText
   * @param {number} sizeBytes
   */
  function buildThumbCaption(titleText, sizeBytes) {
    const cap = document.createElement("div");
    cap.className = "thumb-caption";
    const nameEl = document.createElement("div");
    nameEl.className = "thumb-name";
    nameEl.textContent = titleText;
    const sizeEl = document.createElement("div");
    sizeEl.className = "thumb-size";
    sizeEl.textContent = formatMegabytes(sizeBytes);
    cap.append(nameEl, sizeEl);
    return cap;
  }

  function isImageFile(file) {
    return file.type.startsWith("image/");
  }

  function revokeSourceUrls() {
    for (const item of sourceItems) {
      URL.revokeObjectURL(item.url);
    }
    sourceItems = [];
  }

  function revokeResultUrls() {
    for (const item of resultItems) {
      URL.revokeObjectURL(item.url);
    }
    resultItems = [];
  }

  function renderSources() {
    sourcePreviews.replaceChildren();
    for (const { file, url } of sourceItems) {
      const wrap = document.createElement("div");
      wrap.className = "thumb";
      const img = document.createElement("img");
      img.src = url;
      img.alt = file.name;
      const cap = buildThumbCaption(file.name, file.size);
      wrap.append(img, cap);
      sourcePreviews.append(wrap);
    }
    updateStartState();
  }

  function renderResults() {
    resultPreviews.replaceChildren();
    const hasResults = resultItems.length > 0;
    resultsEmpty.classList.toggle("hidden", hasResults);
    for (let i = 0; i < resultItems.length; i++) {
      const { url, downloadName, blob } = resultItems[i];
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "thumb thumb--result";
      wrap.title = `Скачать ${downloadName} (${formatMegabytes(blob.size)})`;
      const img = document.createElement("img");
      img.src = url;
      img.alt = downloadName;
      const cap = buildThumbCaption(downloadName, blob.size);
      wrap.append(img, cap);
      wrap.addEventListener("click", () => downloadResult(i));
      resultPreviews.append(wrap);
    }
  }

  function downloadFilename(originalName, widthPx) {
    const raw = originalName.replace(/\.[^.]+$/, "") || "image";
    const safe = raw
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "image";
    return `${safe}_${widthPx}w.jpg`;
  }

  function downloadResult(index) {
    const item = resultItems[index];
    if (!item) return;
    const a = document.createElement("a");
    a.href = item.url;
    a.download = item.downloadName;
    a.rel = "noopener";
    document.body.append(a);
    a.click();
    a.remove();
  }

  function addFilesFromList(fileList) {
    const added = [];
    for (const file of fileList) {
      if (!isImageFile(file)) continue;
      const url = URL.createObjectURL(file);
      sourceItems.push({ file, url });
      added.push(file.name);
    }
    if (added.length) renderSources();
  }

  function resetAll() {
    revokeSourceUrls();
    revokeResultUrls();
    fileInput.value = "";
    renderSources();
    renderResults();
  }

  function updateStartState() {
    btnStart.disabled = sourceItems.length === 0 || processing;
  }

  function setDropdownOpen(open) {
    widthDropdown.dataset.open = open ? "true" : "false";
    widthList.hidden = !open;
    widthTrigger.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) {
      dropdownActiveIndex = null;
      widthOptions().forEach((opt) => opt.removeAttribute("tabindex"));
    }
  }

  function isDropdownOpen() {
    return widthDropdown.dataset.open === "true";
  }

  function syncSelectedOption() {
    const opts = widthOptions();
    const str = String(selectedWidth);
    opts.forEach((opt) => {
      const v = opt.getAttribute("data-value");
      const sel = v === str;
      opt.setAttribute("aria-selected", sel ? "true" : "false");
      if (sel) opt.id = "width-option-active";
      else opt.removeAttribute("id");
    });
  }

  function selectWidth(value) {
    const n = Number(value);
    if (!WIDTH_OPTIONS.includes(n)) return;
    selectedWidth = n;
    widthValue.textContent = String(n);
    syncSelectedOption();
    setDropdownOpen(false);
    widthTrigger.focus();
  }

  function focusOptionIndex(index) {
    const opts = widthOptions();
    if (!opts.length) return;
    const i = ((index % opts.length) + opts.length) % opts.length;
    dropdownActiveIndex = i;
    opts.forEach((o, j) => {
      o.tabIndex = j === i ? 0 : -1;
      if (j === i) o.focus();
    });
  }

  function openDropdown() {
    setDropdownOpen(true);
    const opts = widthOptions();
    const idx = opts.findIndex(
      (o) => o.getAttribute("data-value") === String(selectedWidth)
    );
    focusOptionIndex(idx >= 0 ? idx : 0);
  }

  function closeDropdown() {
    setDropdownOpen(false);
  }

  widthTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isDropdownOpen()) closeDropdown();
    else openDropdown();
  });

  widthList.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const opt = t.closest(".dropdown-option");
    if (!opt) return;
    selectWidth(opt.getAttribute("data-value"));
  });

  document.addEventListener("click", (e) => {
    if (!widthDropdown.contains(e.target)) closeDropdown();
  });

  widthTrigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isDropdownOpen()) openDropdown();
      else if (e.key === "ArrowDown") focusOptionIndex((dropdownActiveIndex ?? 0) + 1);
    }
    if (e.key === "Escape" && isDropdownOpen()) {
      e.preventDefault();
      closeDropdown();
    }
  });

  widthList.addEventListener("keydown", (e) => {
    if (!isDropdownOpen()) return;
    const opts = widthOptions();
    const cur = dropdownActiveIndex ?? 0;
    if (e.key === "Escape") {
      e.preventDefault();
      closeDropdown();
      widthTrigger.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusOptionIndex(cur + 1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      focusOptionIndex(cur - 1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      focusOptionIndex(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      focusOptionIndex(opts.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = opts[cur];
      if (opt) selectWidth(opt.getAttribute("data-value"));
    }
  });

  dropZone.addEventListener("click", () => {
    fileInput.click();
  });

  dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  ["dragenter", "dragover", "dragleave", "drop"].forEach((ev) => {
    dropZone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  });

  dropZone.addEventListener("dragenter", () => {
    dropZone.classList.add("dragover");
  });

  dropZone.addEventListener("dragleave", (e) => {
    const next = e.relatedTarget;
    if (next instanceof Node && dropZone.contains(next)) return;
    dropZone.classList.remove("dragover");
  });

  dropZone.addEventListener("drop", (e) => {
    dropZone.classList.remove("dragover");
    const dt = e.dataTransfer;
    if (!dt || !dt.files) return;
    addFilesFromList(dt.files);
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files.length) {
      addFilesFromList(fileInput.files);
    }
  });

  btnReset.addEventListener("click", resetAll);

  /**
   * @param {HTMLCanvasElement} canvas
   * @returns {Promise<{ blob: Blob, quality: number }>}
   */
  async function canvasToJpegUnderLimit(canvas) {
    let quality = INITIAL_QUALITY;
    while (true) {
      const blob = await new Promise((resolve) => {
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
      });
      if (!blob) throw new Error("Не удалось закодировать JPEG");
      if (blob.size <= MAX_JPEG_BYTES || quality <= MIN_QUALITY) {
        return { blob, quality };
      }
      quality *= 0.9;
    }
  }

  /**
   * @param {ImageBitmap} bitmap
   * @param {number} maxWidth
   */
  async function bitmapToResizedJpeg(bitmap, maxWidth) {
    try {
      const nw = bitmap.width;
      const nh = bitmap.height;
      const effectiveWidth = Math.min(nw, maxWidth);
      const outHeight = Math.max(1, Math.round((effectiveWidth * nh) / nw));

      const canvas = document.createElement("canvas");
      canvas.width = effectiveWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas недоступен");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, effectiveWidth, outHeight);

      const { blob } = await canvasToJpegUnderLimit(canvas);
      return { blob, outWidth: effectiveWidth, outHeight };
    } finally {
      bitmap.close();
    }
  }

  btnStart.addEventListener("click", async () => {
    if (processing || sourceItems.length === 0) return;
    processing = true;
    updateStartState();
    revokeResultUrls();

    for (const { file } of sourceItems) {
      try {
        const bitmap = await createImageBitmap(file);
        const { blob, outWidth } = await bitmapToResizedJpeg(bitmap, selectedWidth);
        const downloadName = downloadFilename(file.name, outWidth);
        const url = URL.createObjectURL(blob);
        resultItems.push({ url, downloadName, blob });
      } catch (err) {
        console.error("Ошибка обработки файла:", file.name, err);
      }
      renderResults();
    }

    processing = false;
    updateStartState();
  });

  syncSelectedOption();
  widthValue.textContent = String(selectedWidth);
  renderResults();
})();
