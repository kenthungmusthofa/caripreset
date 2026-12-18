/* ==========================================================================
   CARIPRESET — INTERAKTIVITAS & PENCARI PRESET 5 MB / XML
   Selaras penuh dengan ekosistem desain Liquid Glass Portofolio Haikal Fadhili.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "hf-tampilan";
  const root = document.documentElement;
  const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");
  const mediaFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const $ = (id) => document.getElementById(id);

  const els = {
    yearNow: $("yearNow"),
    toast: $("toast"),
    themeQuickBtn: $("themeQuickBtn"),
    studioToggleBtn: $("studioToggleBtn"),
    studioPopover: $("studioPopover"),
    studioCloseBtn: $("studioCloseBtn"),
    infoKaca: $("info-kaca"),

    searchForm: $("searchForm"),
    inputCapsule: $("inputCapsule"),
    videoUrlInput: $("videoUrlInput"),
    detectedPlatform: $("detectedPlatform"),
    clearInputBtn: $("clearInputBtn"),
    pasteBtn: $("pasteBtn"),
    searchBtn: $("searchBtn"),
    searchBtnLabel: $("searchBtnLabel"),

    loadingState: $("loadingState"),
    loadingTitle: $("loadingTitle"),
    loadingSub: $("loadingSub"),

    errorState: $("errorState"),
    errorHeading: $("errorHeading"),
    errorMessage: $("errorMessage"),
    retryInputBtn: $("retryInputBtn"),

    emptyState: $("emptyState"),
    emptyMessage: $("emptyMessage"),
    emptyCheckedBadges: $("emptyCheckedBadges"),
    emptyOpenVideoLink: $("emptyOpenVideoLink"),
    tryAnotherBtn: $("tryAnotherBtn"),
    manualExtractDetails: $("manualExtractDetails"),
    manualTextInput: $("manualTextInput"),
    manualExtractBtn: $("manualExtractBtn"),

    resultsSection: $("resultsSection"),
    resultThumb: $("resultThumb"),
    resultPlatform: $("resultPlatform"),
    resultAuthor: $("resultAuthor"),
    resultCountSummary: $("resultCountSummary"),
    resultVideoTitle: $("resultVideoTitle"),
    resultFilter: $("resultFilter"),
    countAll: $("countAll"),
    countPreset: $("countPreset"),
    countXml: $("countXml"),
    cardsGrid: $("cardsGrid"),
  };

  if (els.yearNow) {
    els.yearNow.textContent = String(new Date().getFullYear());
  }

  /* -------------------------------------------------------------------------
     1. TAUTAN KEMBALI KE PORTOFOLIO (OTOMATIS LOKAL LARAGON / LIVE PAGES)
  ------------------------------------------------------------------------- */
  const isLocalHost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".test");

  if (isLocalHost) {
    const localPortfolioHref = window.location.hostname.endsWith(".test")
      ? `${window.location.protocol}//portofolio.test/#karya`
      : "../portofolio/#karya";
    document.querySelectorAll("[data-portfolio-link]").forEach((a) => {
      a.setAttribute("href", localPortfolioHref);
    });
  }

  /* -------------------------------------------------------------------------
     2. TOAST NOTIFIKASI KAPSUL
  ------------------------------------------------------------------------- */
  let toastTimer = 0;

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  /* -------------------------------------------------------------------------
     3. MESIN TAMPILAN LIQUID GLASS (SINKRON DENGAN PORTOFOLIO)
  ------------------------------------------------------------------------- */
  const dukungRefraksi = () => {
    if (typeof CSS === "undefined" || !CSS.supports?.("backdrop-filter", "url(#refraksi)")) {
      return false;
    }
    const ua = navigator.userAgent || "";
    if (/Firefox\/|FxiOS\//.test(ua)) return false;
    return Boolean(window.chrome) || /Chrome\/|Chromium\/|CriOS\/|Edg\//.test(ua);
  };

  const perangkatLemah = () => {
    const cores = navigator.hardwareConcurrency;
    const mem = navigator.deviceMemory;
    return (typeof cores === "number" && cores <= 4) || (typeof mem === "number" && mem <= 4);
  };

  const loadPrefs = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        tema: ["otomatis", "terang", "gelap"].includes(parsed.tema) ? parsed.tema : "otomatis",
        kaca: ["otomatis", "clear", "frosted", "blur"].includes(parsed.kaca) ? parsed.kaca : "otomatis",
        latar: ["lautan", "hutan", "senja", "malam"].includes(parsed.latar) ? parsed.latar : "lautan",
        gerak: parsed.gerak === "jeda" ? "jeda" : "aktif",
      };
    } catch {
      return { tema: "otomatis", kaca: "otomatis", latar: "lautan", gerak: "aktif" };
    }
  };

  let prefs = loadPrefs();

  const savePrefs = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {}
  };

  const formatInfoKaca = (pilihan, aktif, refraksi, lemah) => {
    if (pilihan === "otomatis") {
      if (lemah) return "Mode hemat daya: memakai kaca Blur ringan.";
      return refraksi
        ? "Aktif: Clear bening dengan refraksi cahaya di tepi kaca."
        : "Aktif: Blur lembut (refraksi SVG khusus browser Chromium).";
    }
    if (pilihan === "clear" && !refraksi) {
      return "Browser non-Chromium: Clear memakai kaca bening blur halus.";
    }
    if (aktif === "clear") return "Aktif: Clear bening dengan refraksi optik tepi.";
    if (aktif === "frosted") return "Aktif: Frosted buram pekat berbutir halus.";
    return "Aktif: Blur lembut bernuansa hangat.";
  };

  const syncStudioInputs = () => {
    document.querySelectorAll('input[name="hf-tema"]').forEach((el) => {
      el.checked = el.value === prefs.tema;
    });
    document.querySelectorAll('input[name="hf-kaca"]').forEach((el) => {
      el.checked = el.value === prefs.kaca;
    });
    document.querySelectorAll('input[name="hf-latar"]').forEach((el) => {
      el.checked = el.value === prefs.latar;
    });
  };

  const applyAppearance = () => {
    const isManualTheme = prefs.tema === "terang" || prefs.tema === "gelap";
    const resolvedTema = isManualTheme ? prefs.tema : mediaDark.matches ? "gelap" : "terang";
    const lemah = perangkatLemah();
    const refraksi = dukungRefraksi();

    root.dataset.tema = resolvedTema;
    root.dataset.latar = prefs.latar;

    if (lemah) root.dataset.ringan = "ya";
    else delete root.dataset.ringan;

    const kacaAktif =
      prefs.kaca === "otomatis"
        ? lemah
          ? "blur"
          : refraksi
            ? "clear"
            : "blur"
        : prefs.kaca;

    root.dataset.kaca = kacaAktif;
    root.dataset.refraksi = refraksi && !(lemah && prefs.kaca === "otomatis") ? "ya" : "tidak";

    if (prefs.gerak === "jeda") root.dataset.gerak = "jeda";
    else delete root.dataset.gerak;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const bgVal = getComputedStyle(root).getPropertyValue("--bg").trim();
      if (bgVal) metaTheme.content = bgVal;
    }

    if (els.infoKaca) {
      els.infoKaca.textContent = formatInfoKaca(prefs.kaca, kacaAktif, refraksi, lemah);
    }

    syncStudioInputs();
  };

  applyAppearance();

  mediaDark.addEventListener?.("change", () => {
    if (prefs.tema === "otomatis") applyAppearance();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      prefs = loadPrefs();
      applyAppearance();
    }
  });

  els.themeQuickBtn?.addEventListener("click", () => {
    const currentResolved = root.dataset.tema === "gelap" ? "gelap" : "terang";
    prefs.tema = currentResolved === "gelap" ? "terang" : "gelap";
    savePrefs();
    applyAppearance();
    showToast(`Mode ${prefs.tema === "gelap" ? "Gelap" : "Terang"} diaktifkan`);
  });

  const setStudioOpen = (open) => {
    if (!els.studioPopover || !els.studioToggleBtn) return;
    els.studioPopover.hidden = !open;
    els.studioToggleBtn.setAttribute("aria-expanded", String(open));
  };

  els.studioToggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    setStudioOpen(els.studioPopover.hidden);
  });

  els.studioCloseBtn?.addEventListener("click", () => setStudioOpen(false));

  document.addEventListener("click", (e) => {
    if (
      els.studioPopover &&
      !els.studioPopover.hidden &&
      !els.studioPopover.contains(e.target) &&
      !els.studioToggleBtn?.contains(e.target)
    ) {
      setStudioOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.studioPopover && !els.studioPopover.hidden) {
      setStudioOpen(false);
    }
  });

  document.querySelectorAll('input[name="hf-tema"]').forEach((el) => {
    el.addEventListener("change", () => {
      prefs.tema = el.value;
      savePrefs();
      applyAppearance();
    });
  });

  document.querySelectorAll('input[name="hf-kaca"]').forEach((el) => {
    el.addEventListener("change", () => {
      prefs.kaca = el.value;
      savePrefs();
      applyAppearance();
    });
  });

  document.querySelectorAll('input[name="hf-latar"]').forEach((el) => {
    el.addEventListener("change", () => {
      prefs.latar = el.value;
      savePrefs();
      applyAppearance();
    });
  });

  // Sorotan spekular pointer pada permukaan kaca (.glass)
  if (mediaFinePointer.matches) {
    let activeGlass = null;
    let rafPointer = 0;
    let px = 0;
    let py = 0;

    document.addEventListener(
      "pointermove",
      (e) => {
        const panel = e.target.closest?.(".glass");
        if (!panel) return;
        activeGlass = panel;
        px = e.clientX;
        py = e.clientY;
        if (rafPointer) return;
        rafPointer = requestAnimationFrame(() => {
          rafPointer = 0;
          if (!activeGlass) return;
          const r = activeGlass.getBoundingClientRect();
          activeGlass.style.setProperty("--mx", `${(px - r.left).toFixed(1)}px`);
          activeGlass.style.setProperty("--my", `${(py - r.top).toFixed(1)}px`);
        });
      },
      { passive: true }
    );
  }

  /* -------------------------------------------------------------------------
     4. DETEKSI & VALIDASI URL VIDEO TIKTOK / YOUTUBE DI SISI KLIEN
  ------------------------------------------------------------------------- */
  const YT_HOSTS = new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
  ]);

  const TT_HOSTS = new Set([
    "tiktok.com",
    "www.tiktok.com",
    "m.tiktok.com",
    "vt.tiktok.com",
    "vm.tiktok.com",
  ]);

  function validateVideoUrlClient(rawInput) {
    const trimmed = String(rawInput || "").trim();
    if (!trimmed) {
      return {
        valid: false,
        heading: "Link belum diisi",
        error: "Tempel link video TikTok atau YouTube terlebih dahulu sebelum mencari preset.",
      };
    }

    const httpMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
    let candidate = httpMatch ? httpMatch[0] : trimmed;

    if (!/^https?:\/\//i.test(candidate)) {
      if (/^(?:www\.|m\.|music\.|vt\.|vm\.)?(?:youtube\.com|youtu\.be|tiktok\.com)\//i.test(candidate)) {
        candidate = "https://" + candidate;
      } else {
        return {
          valid: false,
          heading: "Link tidak valid",
          error: "Format tautan tidak dikenali. Gunakan link video dari YouTube (youtube.com / youtu.be) atau TikTok (tiktok.com / vt.tiktok.com).",
        };
      }
    }

    candidate = candidate.replace(/[),.!;'"\]>]+$/, "");

    let parsed;
    try {
      parsed = new URL(candidate);
    } catch {
      return {
        valid: false,
        heading: "Link tidak valid",
        error: "Format alamat URL tidak valid. Periksa kembali tautan video yang Anda tempel.",
      };
    }

    const host = parsed.hostname.toLowerCase();

    if (YT_HOSTS.has(host)) {
      let id = "";
      if (host === "youtu.be") {
        id = parsed.pathname.split("/").filter(Boolean)[0] || "";
      } else if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v") || "";
      } else {
        const m = parsed.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
        if (m) id = m[1];
      }
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
        return {
          valid: false,
          heading: "Link YouTube bukan video",
          error: "Link YouTube ini tidak mengarah ke video. Tempel link video atau Shorts YouTube yang memuat preset.",
        };
      }
      return { valid: true, platform: "YouTube", cleanUrl: parsed.toString() };
    }

    if (TT_HOSTS.has(host)) {
      const path = parsed.pathname;
      const isShort =
        ((host === "vt.tiktok.com" || host === "vm.tiktok.com") && (path.split("/").filter(Boolean)[0] || "").length >= 4) ||
        /^\/t\/[A-Za-z0-9_-]{4,}/.test(path);
      const isVideo =
        /^\/@[^/]+\/(?:video|photo)\/\d{10,24}/.test(path) ||
        /^\/(?:video|v)\/\d{10,24}/.test(path) ||
        /^\d{10,24}$/.test(parsed.searchParams.get("share_item_id") || parsed.searchParams.get("item_id") || "");

      if (!isShort && !isVideo) {
        return {
          valid: false,
          heading: "Link TikTok bukan video",
          error: "Link TikTok ini bukan halaman video. Gunakan tautan video TikTok seperti tiktok.com/@kreator/video/... atau vt.tiktok.com/...",
        };
      }
      return { valid: true, platform: "TikTok", cleanUrl: parsed.toString() };
    }

    return {
      valid: false,
      heading: "Link tidak didukung",
      error: "Hanya link video dari YouTube dan TikTok yang didukung. Pastikan Anda menempel tautan dari salah satu platform tersebut.",
    };
  }

  function syncInputDecorations() {
    const val = els.videoUrlInput?.value || "";
    if (els.clearInputBtn) {
      els.clearInputBtn.hidden = val.length === 0;
    }
    els.inputCapsule?.classList.remove("is-invalid");

    if (!els.detectedPlatform) return;
    if (!val.trim()) {
      els.detectedPlatform.hidden = true;
      return;
    }
    const check = validateVideoUrlClient(val);
    if (check.valid) {
      els.detectedPlatform.textContent = check.platform;
      els.detectedPlatform.hidden = false;
    } else {
      els.detectedPlatform.hidden = true;
    }
  }

  els.videoUrlInput?.addEventListener("input", syncInputDecorations);

  els.clearInputBtn?.addEventListener("click", () => {
    if (!els.videoUrlInput) return;
    els.videoUrlInput.value = "";
    syncInputDecorations();
    els.videoUrlInput.focus();
  });

  /* -------------------------------------------------------------------------
     5. TOMBOL "TEMPEL" DARI CLIPBOARD & AKSI SALIN LINK KARTU
  ------------------------------------------------------------------------- */
  els.pasteBtn?.addEventListener("click", async () => {
    if (!els.videoUrlInput) return;
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error("Clipboard API unavailable");
      }
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        showToast("Clipboard masih kosong");
        els.videoUrlInput.focus();
        return;
      }
      els.videoUrlInput.value = clipText;
      syncInputDecorations();
      els.videoUrlInput.focus();
      showToast("Link ditempel dari clipboard");
    } catch {
      els.videoUrlInput.focus();
      els.videoUrlInput.select();
      showToast("Izin clipboard dibatasi browser — tekan Ctrl+V untuk menempel");
    }
  });

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }

  /* -------------------------------------------------------------------------
     6. MANAJEMEN STATE UI (LOADING, ERROR, TIDAK DITEMUKAN, & DAFTAR KARTU)
  ------------------------------------------------------------------------- */
  let currentItems = [];
  let activeFilter = "all"; // "all" | "Preset" | "XML"
  let activeRequestController = null;

  function hideAllStates() {
    if (els.loadingState) els.loadingState.hidden = true;
    if (els.errorState) els.errorState.hidden = true;
    if (els.emptyState) els.emptyState.hidden = true;
    if (els.resultsSection) els.resultsSection.hidden = true;
  }

  function setBusy(busy, platform = "") {
    if (els.searchBtn) els.searchBtn.disabled = busy;
    if (els.pasteBtn) els.pasteBtn.disabled = busy;
    if (els.searchBtnLabel) {
      els.searchBtnLabel.textContent = busy ? "Mencari..." : "Cari Preset";
    }
    if (busy) {
      hideAllStates();
      if (els.loadingTitle) {
        els.loadingTitle.textContent = platform
          ? `Memindai video ${platform}...`
          : "Mencari link preset dan XML...";
      }
      if (els.loadingSub) {
        els.loadingSub.textContent =
          "Memeriksa caption, bio kreator, dan komentar untuk menemukan tautan preset 5 MB & file XML.";
      }
      if (els.loadingState) els.loadingState.hidden = false;
    }
  }

  function showErrorState(heading, message) {
    hideAllStates();
    els.inputCapsule?.classList.add("is-invalid");
    if (els.errorHeading) els.errorHeading.textContent = heading || "Link tidak valid";
    if (els.errorMessage) els.errorMessage.textContent = message;
    if (els.errorState) els.errorState.hidden = false;
  }

  function showEmptyState(data) {
    hideAllStates();
    const videoUrl = data?.video?.url || "";
    const platform = data?.platform || "video";

    if (els.emptyMessage) {
      if (data?.wafLimited) {
        els.emptyMessage.textContent =
          "Tidak ditemukan tautan preset publik yang dapat dibaca otomatis pada video TikTok ini. Jika kreator menaruh link di komentar atau bio, Anda juga bisa membuka video aslinya atau menempel teksnya di bawah.";
      } else {
        els.emptyMessage.textContent = `Kami sudah memeriksa caption, bio, dan komentar pada video ${platform} ini, namun tidak ada tautan preset 5 MB maupun file XML yang dibagikan.`;
      }
    }

    if (els.emptyCheckedBadges) {
      els.emptyCheckedBadges.textContent = "";
      ["Caption diperiksa", "Bio diperiksa", "Komentar diperiksa"].forEach((label) => {
        const sp = document.createElement("span");
        sp.textContent = label;
        els.emptyCheckedBadges.appendChild(sp);
      });
    }

    if (els.emptyOpenVideoLink) {
      if (videoUrl) {
        els.emptyOpenVideoLink.href = videoUrl;
        els.emptyOpenVideoLink.hidden = false;
      } else {
        els.emptyOpenVideoLink.hidden = true;
      }
    }

    if (els.manualExtractDetails) {
      els.manualExtractDetails.open = false;
    }

    if (els.emptyState) els.emptyState.hidden = false;
  }

  function renderCardsGrid() {
    if (!els.cardsGrid) return;
    els.cardsGrid.textContent = "";

    const filtered =
      activeFilter === "all"
        ? currentItems
        : currentItems.filter((it) => it.type === activeFilter);

    filtered.forEach((item) => {
      const isXml = item.type === "XML";

      const card = document.createElement("article");
      card.className = "preset-card glass";

      // Baris Atas: Label (Preset / XML) + Sumber (Caption / Bio / Komentar)
      const top = document.createElement("div");
      top.className = "card-top";

      const badge = document.createElement("span");
      badge.className = `type-badge ${isXml ? "is-xml" : "is-preset"}`;
      badge.innerHTML = `<svg class="ikon" aria-hidden="true"><use href="#${isXml ? "i-xml" : "i-keyframe"}" /></svg><span>${isXml ? "XML" : "Preset"}</span>`;

      const sourceTag = document.createElement("span");
      sourceTag.className = "source-tag";
      sourceTag.textContent = item.source || "Caption";
      if (item.sourceDetail) {
        sourceTag.title = `Ditemukan dari: ${item.sourceDetail}`;
      }

      top.append(badge, sourceTag);

      // Baris Tengah: Judul Kontekstual + Kotak URL Monospace
      const mid = document.createElement("div");
      mid.className = "card-mid";

      const titleEl = document.createElement("h3");
      titleEl.className = "card-title";
      titleEl.textContent = item.title || (isXml ? "File Preset XML" : "Preset Alight Motion (5 MB)");

      const urlWell = document.createElement("div");
      urlWell.className = "url-well";
      const codeEl = document.createElement("code");
      codeEl.className = "preset-url";
      codeEl.textContent = item.url;
      codeEl.title = item.url;
      urlWell.appendChild(codeEl);

      mid.append(titleEl, urlWell);

      // Baris Bawah: Tombol "Salin" & Tombol "Buka"
      const actions = document.createElement("div");
      actions.className = "card-actions";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn";
      copyBtn.innerHTML = `<svg class="ikon" aria-hidden="true"><use href="#i-copy" /></svg><span>Salin</span>`;

      let copyResetTimer = 0;
      copyBtn.addEventListener("click", async () => {
        try {
          await copyTextToClipboard(item.url);
          copyBtn.classList.add("is-copied");
          copyBtn.innerHTML = `<svg class="ikon" aria-hidden="true"><use href="#i-check" /></svg><span>Tersalin</span>`;
          showToast(`Link ${isXml ? "XML" : "Preset"} berhasil disalin`);
          window.clearTimeout(copyResetTimer);
          copyResetTimer = window.setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            copyBtn.innerHTML = `<svg class="ikon" aria-hidden="true"><use href="#i-copy" /></svg><span>Salin</span>`;
          }, 2000);
        } catch {
          showToast("Gagal menyalin tautan secara otomatis");
        }
      });

      const openLink = document.createElement("a");
      openLink.href = item.url;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.className = "btn primary";
      openLink.innerHTML = `<span>Buka</span><svg class="ikon" aria-hidden="true"><use href="#i-external" /></svg>`;

      actions.append(copyBtn, openLink);
      card.append(top, mid, actions);
      els.cardsGrid.appendChild(card);
    });
  }

  function setFilterTab(filterName) {
    activeFilter = filterName;
    const order = ["all", "Preset", "XML"];
    const idx = Math.max(0, order.indexOf(filterName));
    els.resultFilter?.style.setProperty("--indeks", String(idx));

    els.resultFilter?.querySelectorAll(".seg-btn").forEach((btn) => {
      const isAct = btn.dataset.filter === filterName;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });

    renderCardsGrid();
  }

  els.resultFilter?.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilterTab(btn.dataset.filter || "all");
    });
  });

  function showResultsState(data) {
    hideAllStates();
    currentItems = Array.isArray(data.items) ? data.items : [];

    const presetCount = currentItems.filter((i) => i.type === "Preset").length;
    const xmlCount = currentItems.filter((i) => i.type === "XML").length;

    if (els.resultPlatform) els.resultPlatform.textContent = data.platform || "Video";
    if (els.resultAuthor) els.resultAuthor.textContent = data.video?.author || "";
    if (els.resultVideoTitle) {
      els.resultVideoTitle.textContent = data.video?.title || "Hasil Ekstraksi Preset";
      els.resultVideoTitle.title = data.video?.title || "";
    }
    if (els.resultCountSummary) {
      els.resultCountSummary.textContent = `${currentItems.length} tautan ditemukan`;
    }

    if (els.resultThumb) {
      if (data.video?.thumbnail) {
        els.resultThumb.src = data.video.thumbnail;
        els.resultThumb.hidden = false;
        els.resultThumb.onerror = () => {
          els.resultThumb.hidden = true;
        };
      } else {
        els.resultThumb.hidden = true;
      }
    }

    if (els.countAll) els.countAll.textContent = String(currentItems.length);
    if (els.countPreset) els.countPreset.textContent = String(presetCount);
    if (els.countXml) els.countXml.textContent = String(xmlCount);

    setFilterTab("all");
    if (els.resultsSection) els.resultsSection.hidden = false;
  }

  /* -------------------------------------------------------------------------
     7. PEMANGGILAN BACKEND DUAL-RUNTIME (LARAGON PHP & CLOUDFLARE PAGES)
  ------------------------------------------------------------------------- */
  async function requestBackendSearch(cleanUrl, signal) {
    const endpoints = isLocalHost
      ? ["./api/search.php", "/api/search"]
      : ["/api/search", "./api/search.php"];

    let lastPayload = null;
    let lastStatus = 0;

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: cleanUrl }),
          signal,
        });

        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (!ct.includes("application/json")) {
          // Misalnya server statis mengembalikan file .php mentah atau HTML 404 -> coba endpoint berikutnya
          continue;
        }

        const payload = await res.json();
        lastPayload = payload;
        lastStatus = res.status;
        return { status: res.status, payload };
      } catch (err) {
        if (err?.name === "AbortError") throw err;
      }
    }

    if (lastPayload) {
      return { status: lastStatus, payload: lastPayload };
    }

    throw new Error("Layanan pencari preset belum dapat dihubungi. Periksa koneksi internet Anda.");
  }

  async function runPresetSearch(rawInput) {
    const check = validateVideoUrlClient(rawInput);
    if (!check.valid) {
      showErrorState(check.heading, check.error);
      return;
    }

    if (els.videoUrlInput && els.videoUrlInput.value.trim() !== check.cleanUrl && !rawInput.includes(" ")) {
      els.videoUrlInput.value = check.cleanUrl;
    }
    syncInputDecorations();

    if (activeRequestController) {
      activeRequestController.abort();
    }
    activeRequestController = new AbortController();

    setBusy(true, check.platform);

    try {
      const { status, payload } = await requestBackendSearch(
        check.cleanUrl,
        activeRequestController.signal
      );

      setBusy(false);

      if (!payload?.ok || status >= 400) {
        const heading =
          payload?.code === "VIDEO_NOT_FOUND"
            ? "Video tidak ditemukan"
            : payload?.code === "UPSTREAM_ERROR"
              ? "Gagal menghubungi platform"
              : "Link tidak valid";
        showErrorState(
          heading,
          payload?.error || "Tautan video tidak dapat diproses. Periksa kembali link Anda."
        );
        return;
      }

      if (!Array.isArray(payload.items) || payload.items.length === 0) {
        showEmptyState(payload);
        return;
      }

      showResultsState(payload);
    } catch (err) {
      if (err?.name === "AbortError") return;
      setBusy(false);
      showErrorState(
        "Gagal memproses permintaan",
        err?.message || "Terjadi kendala jaringan saat mencari preset. Coba lagi sebentar lagi."
      );
    }
  }

  els.searchForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    runPresetSearch(els.videoUrlInput?.value || "");
  });

  els.retryInputBtn?.addEventListener("click", () => {
    hideAllStates();
    els.inputCapsule?.classList.remove("is-invalid");
    els.videoUrlInput?.focus();
    els.videoUrlInput?.select();
  });

  els.tryAnotherBtn?.addEventListener("click", () => {
    hideAllStates();
    if (els.videoUrlInput) {
      els.videoUrlInput.value = "";
      syncInputDecorations();
      els.videoUrlInput.focus();
    }
  });

  /* -------------------------------------------------------------------------
     8. EKSTRAKTOR TEKS MANUAL LOKAL (CADANGAN BILA TEKS DISALIN LANGSUNG)
  ------------------------------------------------------------------------- */
  const SMALL_CAPS = {
    "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ғ": "f", "ɢ": "g",
    "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k", "ʟ": "l", "ᴍ": "m", "ɴ": "n",
    "ᴏ": "o", "ᴘ": "p", "ǫ": "q", "ʀ": "r", "s": "s", "ѕ": "s", "ᴛ": "t",
    "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "x": "x", "ʏ": "y", "ᴢ": "z",
  };

  function normalizeClientText(s) {
    let out = "";
    const nfkd = String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    for (const ch of nfkd) out += SMALL_CAPS[ch] || ch;
    return out.toLowerCase();
  }

  function extractPresetsFromRawText(rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    const urlRe =
      /(?:https?:\/\/[^\s"'<>]+|(?:(?:www\.)?(?:alight\.link|alightcreative\.com\/am\/share|drive\.google\.com\/(?:file|drive|open)|mediafire\.com\/(?:file|download|folder)|sfile\.mobi|dropbox\.com\/s|mega\.nz\/(?:file|folder)|linktr\.ee|lynk\.id|heylink\.me|bio\.link|msha\.ke|bit\.ly|s\.id|tinyurl\.com)\/[^\s"'<>]+))/gi;

    const found = new Map();
    let num = null;
    let hint = "";

    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) return;
      const norm = normalizeClientText(line);
      const nm = norm.match(/^(?:preset\s*#?\s*)?(\d{1,2})\s*[.):\-]/);
      if (nm) num = Number(nm[1]);

      const matches = [...line.matchAll(urlRe)].map((m) => m[0]);
      if (!matches.length) {
        if (/\b(xml|5\s*mb|5mb|preset|bawah|atas)\b/.test(norm)) hint = norm;
        return;
      }

      matches.forEach((mStr) => {
        const clean = (/^https?:\/\//i.test(mStr) ? mStr : `https://${mStr}`).replace(/[),.!;'"\]>*]+$/, "");
        let parsed;
        try {
          parsed = new URL(clean);
        } catch {
          return;
        }
        const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
        if (
          host.includes("youtube.com") ||
          host === "youtu.be" ||
          host.includes("tiktok.com") ||
          host.includes("instagram.com")
        ) {
          return;
        }

        const isAlight =
          host === "alight.link" ||
          host.endsWith("alightcreative.com") ||
          host.endsWith("alightmotion.app.link");
        const isXmlHost =
          host.includes("drive.google") ||
          host.includes("mediafire") ||
          host.includes("sfile.mobi") ||
          host.includes("dropbox") ||
          host.includes("mega.nz") ||
          /\.xml(?:$|[?#])/i.test(parsed.pathname);

        const ctx = `${hint} ${norm}`;
        let type = isAlight ? "Preset" : isXmlHost || /\bxml\b/.test(ctx) ? "XML" : "Preset";
        const key = clean.replace(/\/+$/, "");
        if (!found.has(key)) {
          found.set(key, {
            type,
            title: num
              ? type === "Preset"
                ? `Preset #${num} (5 MB)`
                : `File XML #${num}`
              : type === "Preset"
                ? `Tautan Preset · ${host}`
                : `File Preset XML · ${host}`,
            url: clean,
            host,
            source: "Teks Manual",
            sourceDetail: "Teks yang ditempel manual",
          });
        }
      });
    });

    return [...found.values()];
  }

  els.manualExtractBtn?.addEventListener("click", () => {
    const raw = els.manualTextInput?.value || "";
    if (!raw.trim()) {
      showToast("Tempel teks caption atau komentar terlebih dahulu");
      els.manualTextInput?.focus();
      return;
    }
    const extracted = extractPresetsFromRawText(raw);
    if (!extracted.length) {
      showToast("Tidak ditemukan link preset atau XML di dalam teks tersebut");
      return;
    }
    showResultsState({
      platform: "Teks",
      video: {
        title: "Ekstraksi dari Teks Caption / Komentar",
        author: "Input Manual",
        thumbnail: "",
      },
      items: extracted,
    });
    showToast(`${extracted.length} link preset/XML berhasil diekstrak`);
  });

  // Dukungan parameter ?url=... bila dibuka dari tautan langsung
  const initialParamUrl = new URLSearchParams(window.location.search).get("url");
  if (initialParamUrl && els.videoUrlInput) {
    els.videoUrlInput.value = initialParamUrl;
    syncInputDecorations();
    runPresetSearch(initialParamUrl);
  }
})();
