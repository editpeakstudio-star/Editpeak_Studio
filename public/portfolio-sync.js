(function () {
  const STORAGE_KEY = "editpeak_portfolio_videos_v1";

  function isSafeHttpUrl(raw) {
    if (typeof raw !== "string") return false;
    const trimmed = raw.trim();
    if (!trimmed) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function extractVimeoId(rawUrl) {
    try {
      const parsed = new URL(rawUrl.trim());
      const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "player.vimeo.com") {
        const match = parsed.pathname.match(/^\/video\/(\d+)/);
        return match ? match[1] : null;
      }
      if (host === "vimeo.com") {
        const match = parsed.pathname.match(
          /^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|video\/)?(\d+)/
        );
        return match ? match[1] : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  function extractYouTubeId(rawUrl) {
    try {
      const parsed = new URL(rawUrl.trim());
      const host = parsed.hostname
        .replace(/^www\./, "")
        .replace(/^m\./, "")
        .toLowerCase();
      if (host === "youtu.be") {
        const id = parsed.pathname.slice(1).split("/")[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      if (host === "youtube.com" || host === "youtube-nocookie.com") {
        if (parsed.pathname === "/watch") {
          const v = parsed.searchParams.get("v") || "";
          return /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
        }
        const match = parsed.pathname.match(
          /^\/(?:embed|shorts|v)\/([a-zA-Z0-9_-]{11})/
        );
        return match ? match[1] : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  function readStoredVideos() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function buildMediaElement(video) {
    const safeUrl = isSafeHttpUrl(video.videoUrl) ? video.videoUrl.trim() : "";
    const safeThumb = isSafeHttpUrl(video.thumbnailUrl)
      ? video.thumbnailUrl.trim()
      : "";

    const vimeoId = extractVimeoId(safeUrl);
    if (vimeoId) {
      const iframe = document.createElement("iframe");
      iframe.src = `https://player.vimeo.com/video/${vimeoId}?title=0&byline=0&portrait=0&controls=0`;
      iframe.style.width = "100%";
      iframe.style.height = "100%";
      iframe.style.border = "0";
      iframe.setAttribute("allow", "autoplay; fullscreen; picture-in-picture");
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute("title", video.title || "Portfolio video");
      return iframe;
    }

    const ytId = extractYouTubeId(safeUrl);
    if (ytId) {
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube.com/embed/${ytId}?rel=0`;
      iframe.style.width = "100%";
      iframe.style.height = "100%";
      iframe.style.border = "0";
      iframe.setAttribute(
        "allow",
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      );
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute("title", video.title || "Portfolio video");
      return iframe;
    }

    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(safeUrl)) {
      const player = document.createElement("video");
      player.src = safeUrl;
      player.controls = true;
      player.playsInline = true;
      player.preload = "metadata";
      if (safeThumb) player.poster = safeThumb;
      player.style.width = "100%";
      player.style.height = "100%";
      player.style.objectFit = "cover";
      player.style.display = "block";
      return player;
    }

    const link = document.createElement("a");
    link.href = safeUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.style.display = "flex";
    link.style.alignItems = "center";
    link.style.justifyContent = "center";
    link.style.width = "100%";
    link.style.height = "100%";
    link.style.position = "relative";
    link.style.textDecoration = "none";
    link.style.color = "#fff";
    link.style.background =
      "linear-gradient(135deg, rgba(20,24,38,1) 0%, rgba(12,14,22,1) 100%)";

    if (safeThumb) {
      const img = document.createElement("img");
      img.src = safeThumb;
      img.alt = video.title || "Portfolio thumbnail";
      img.referrerPolicy = "no-referrer";
      img.style.position = "absolute";
      img.style.inset = "0";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      link.appendChild(img);

      const scrim = document.createElement("span");
      scrim.style.position = "absolute";
      scrim.style.inset = "0";
      scrim.style.background =
        "linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0.2))";
      link.appendChild(scrim);
    }

    const badge = document.createElement("span");
    badge.textContent = "Watch Video ↗";
    badge.style.position = "relative";
    badge.style.zIndex = "2";
    badge.style.padding = "10px 18px";
    badge.style.borderRadius = "999px";
    badge.style.background = "rgba(15, 18, 28, 0.85)";
    badge.style.border = "1px solid rgba(255,255,255,0.2)";
    badge.style.fontSize = "13px";
    badge.style.letterSpacing = "0.04em";
    link.appendChild(badge);

    return link;
  }

  function renderVideos() {
    const stored = readStoredVideos();
    // If LocalStorage has not been initialized yet, keep the original static HTML intact.
    if (stored === null) return;

    const grid = document.querySelector(".portfolio-grid");
    if (!grid) return;

    const visibleVideos = stored
      .filter((v) => v && typeof v === "object" && v.status !== "hidden" && isSafeHttpUrl(v.videoUrl))
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

    grid.textContent = "";

    if (visibleVideos.length === 0) {
      const empty = document.createElement("div");
      empty.style.gridColumn = "1 / -1";
      empty.style.padding = "64px 24px";
      empty.style.textAlign = "center";
      empty.style.color = "rgba(255,255,255,0.65)";
      empty.style.border = "1px solid rgba(255,255,255,0.08)";
      empty.style.borderRadius = "20px";
      empty.textContent = "New portfolio edits are being updated. Check back soon.";
      grid.appendChild(empty);
      return;
    }

    visibleVideos.forEach((video, index) => {
      const card = document.createElement("article");
      card.className = "work-card visible";

      const frame = document.createElement("div");
      frame.className = "video-frame";

      frame.appendChild(buildMediaElement(video));

      const label = document.createElement("div");
      label.className = "video-label";

      const numSpan = document.createElement("span");
      numSpan.textContent = String(index + 1).padStart(2, "0");

      const catSpan = document.createElement("span");
      catSpan.textContent = String(video.category || video.title || "EDIT").toUpperCase();

      label.appendChild(numSpan);
      label.appendChild(catSpan);
      frame.appendChild(label);

      const info = document.createElement("div");
      info.className = "work-info";

      const infoText = document.createElement("div");
      const titleEl = document.createElement("h3");
      titleEl.textContent = String(video.title || "Untitled Video");
      infoText.appendChild(titleEl);

      if (typeof video.description === "string" && video.description.trim()) {
        const descEl = document.createElement("p");
        descEl.textContent = video.description.trim();
        descEl.style.marginTop = "6px";
        descEl.style.fontSize = "14px";
        descEl.style.lineHeight = "1.5";
        descEl.style.color = "rgba(255,255,255,0.62)";
        infoText.appendChild(descEl);
      }

      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "↗";

      info.appendChild(infoText);
      info.appendChild(arrow);

      card.appendChild(frame);
      card.appendChild(info);
      grid.appendChild(card);
    });

    if (typeof window.epSetupVimeoPlayers === "function") {
      window.epSetupVimeoPlayers();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderVideos);
  } else {
    renderVideos();
  }

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      renderVideos();
    }
  });
})();
