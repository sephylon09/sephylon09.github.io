// The gallery stays empty until a visitor selects the game.
(() => {
  "use strict";
  const dialog = document.getElementById("arena-preview");
  if (!dialog || !dialog.showModal) return;
  const find = selector => dialog.querySelector(selector);
  const video = find("video");
  const screen = find(".screen");
  const still = find(".view-still");
  const image = still.querySelector("img");
  const play = find(".start-trailer");
  const trailer = find(".show-trailer");
  const thumbs = find(".shots");
  const error = find(".media-error");
  const close = find(".close-preview");
  let current = -1;
  let media;
  let startX;
  let startY;

  function enlarge(on) {
    dialog.classList.toggle("enlarged", on);
    still.setAttribute("aria-label", on ? "Shrink screenshot" : "Enlarge screenshot");
    close.setAttribute("aria-label", on ? "Back to preview" : "Close preview");
    dialog.scrollTop = 0;
  }

  function show(index) {
    current = index;
    const isVideo = index === -1;
    video.pause();
    video.hidden = !isVideo;
    play.hidden = !isVideo || video.currentTime > 0;
    still.hidden = isVideo;
    error.hidden = !isVideo || !video.error;
    if (!error.hidden) play.hidden = true;
    trailer.setAttribute("aria-pressed", String(isVideo));
    Array.from(thumbs.children).forEach((thumb, i) => {
      thumb.setAttribute("aria-pressed", String(i === index));
    });
    const label = find(".shot-number");
    if (isVideo) {
      label.textContent = "Screenshots";
      label.removeAttribute("aria-label");
      return;
    }
    const thumb = thumbs.children[index].querySelector("img");
    image.src = thumb.src;
    image.alt = media.shots[index][1];
    label.textContent = (index + 1) + " / " + media.shots.length;
    label.setAttribute("aria-label", "Screenshot " + (index + 1) + " of " + media.shots.length);
  }

  function advance(delta) {
    const count = media.shots.length;
    const base = current < 0 && delta < 0 ? 0 : current;
    show((base + delta + count) % count);
  }

  window.MFD_PREVIEW = (app, action) => {
    if (media !== app.preview) {
      media = app.preview;
      const icon = new Image(52, 52);
      icon.alt = "";
      icon.src = app.optimizedLogo;
      find(".game-icon").replaceChildren(icon);
      find("#preview-title").textContent = app.name;
      find(".game-status").replaceChildren(action.cloneNode(true));
      find(".app-help").href = "support.html#" + app.supportHash;
      find(".app-privacy").href = "privacy-policy.html#" + app.privacyHash;
      video.poster = media.poster;
      video.src = media.trailer;
      error.querySelector("a").href = media.trailer;
      thumbs.replaceChildren();
      media.shots.forEach(([file, caption], i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", "Screenshot " + (i + 1) + ". " + caption);
        const preview = new Image(1080, 1920);
        preview.src = "assets/arena/" + file + ".webp";
        preview.alt = "";
        button.append(preview);
        button.addEventListener("click", () => show(i));
        thumbs.append(button);
      });
    }
    if (video.readyState) video.currentTime = 0;
    enlarge(false);
    show(-1);
    dialog.showModal();
    dialog.scrollTop = 0;
  };

  function start() {
    play.hidden = true;
    video.play().catch(() => {
      if (current === -1 && !video.error) play.hidden = false;
    });
  }
  play.addEventListener("click", start);
  trailer.addEventListener("click", () => { show(-1); start(); });
  video.addEventListener("play", () => { play.hidden = true; });
  video.addEventListener("ended", () => { play.hidden = false; });
  video.addEventListener("error", () => {
    play.hidden = true;
    error.hidden = current !== -1;
  });
  find(".previous").addEventListener("click", () => advance(-1));
  find(".next").addEventListener("click", () => advance(1));
  still.addEventListener("click", () => enlarge(!dialog.classList.contains("enlarged")));
  function back() {
    if (dialog.classList.contains("enlarged")) {
      enlarge(false);
      still.focus({preventScroll: true});
    } else dialog.close();
  }
  close.addEventListener("click", back);
  dialog.addEventListener("close", () => {
    video.pause();
    if (location.hash === "#arena-preview") {
      history.replaceState(null, "", "#app-ball-battle-arena");
      document.getElementById("app-ball-battle-arena")?.scrollIntoView({block: "nearest"});
    }
  });
  dialog.addEventListener("cancel", event => { event.preventDefault(); back(); });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right ||
        event.clientY < b.top || event.clientY > b.bottom) back();
  });
  dialog.addEventListener("keydown", event => {
    if (event.target === video || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    advance(event.key === "ArrowLeft" ? -1 : 1);
    if (thumbs.contains(event.target)) thumbs.children[current].focus({preventScroll: true});
  });

  // Keep native video scrubbing, vertical page gestures and pinch zoom intact.
  screen.addEventListener("touchstart", event => {
    startX = event.touches.length === 1 ? event.touches[0].clientX : null;
    startY = event.touches[0].clientY;
  }, {passive:true});
  screen.addEventListener("touchend", event => {
    if (startX == null || (current < 0 && play.hidden)) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.6) advance(dx > 0 ? -1 : 1);
    startX = null;
  }, {passive:true});
})();
