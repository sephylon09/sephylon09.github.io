// All motion stays decorative. The scene also works as a still illustration.
(() => {
  const valley = document.querySelector(".valley");
  const sky = valley.querySelector(".night-sky");
  const toggle = valley.querySelector(".motion");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  function particle(name, x, y, duration, delay) {
    const point = document.createElement("i");
    point.className = name;
    point.style.left = x + "%";
    point.style.top = y + "%";
    point.style.animationDuration = duration + "s";
    point.style.animationDelay = -delay + "s";
    sky.append(point);
  }
  // Coordinates are relative to the painting, including on narrow screens.
  [[44.45,8.4], [52,16.6], [68.4,10], [72,7.4], [39.8,21.8], [64,18]].forEach(
    ([x,y], i) => particle("star", x, y, 2.4 + i * .33, i * 1.3)
  );
  particle("meteor", 68, -3, 10, 7);
  for (let i = 0; i < 14; i++) {
    particle("ember", 79 + Math.random() * 4, 66, 1.7 + Math.random() * 2.4, Math.random() * 5);
  }
  for (let i = 0; i < 18; i++) {
    particle("firefly", 32 + Math.random() * 66, 72 + Math.random() * 28,
      3.2 + Math.random() * 4, Math.random() * 7);
  }

  function setPaused(paused) {
    valley.classList.toggle("still", paused);
    toggle.title = paused ? "Play animation" : "Pause animation";
    toggle.setAttribute("aria-label", toggle.title);
  }
  setPaused(reduced.matches);
  reduced.addEventListener("change", event => setPaused(event.matches));
  toggle.addEventListener("click", () => setPaused(!valley.classList.contains("still")));
  toggle.hidden = false;
})();
