(function () {
  const existingCleanup = window.__fruitNinjaCleanup;
  if (window.__fruitNinjaLoaded) {
    existingCleanup?.();
    window.__fruitNinjaLoaded = false;
    window.__fruitNinjaCleanup = null;
    document.getElementById("fruit-ninja-overlay-root")?.remove();
    return;
  }

  if (existingCleanup) {
    existingCleanup();
    window.__fruitNinjaCleanup = null;
  }

  window.__fruitNinjaLoaded = true;

  const DEBUG_DRAW_RADIUS = false;
  const HISTORY_LIMIT = 5;
  const STORAGE_KEYS = {
    bestScore: "fruitNinjaBestScore",
    scoreHistory: "fruitNinjaScoreHistory",
  };
  const FRUIT_TYPES = {
    watermelon: {
      image: new Image(),
      imageUrl: chrome.runtime.getURL("assets/spritesheets/watermelon.png"),
      frameWidth: 48,
      frameHeight: 48,
      frameCount: 4,
      animationDurationSeconds: 0.36,
      radius: 30,
      renderScale: 1.75,
      points: 1,
      spawnWeight: 5,
      isBomb: false,
    },
    orange: {
      image: new Image(),
      imageUrl: chrome.runtime.getURL("assets/spritesheets/orange.png"),
      frameWidth: 48,
      frameHeight: 48,
      frameCount: 4,
      animationDurationSeconds: 0.36,
      radius: 28,
      renderScale: 1.5,
      points: 1,
      spawnWeight: 4,
      isBomb: false,
    },
    apple: {
      image: new Image(),
      imageUrl: chrome.runtime.getURL("assets/spritesheets/apple.png"),
      frameWidth: 48,
      frameHeight: 48,
      frameCount: 4,
      animationDurationSeconds: 0.36,
      radius: 28,
      renderScale: 1.5,
      points: 1,
      spawnWeight: 4,
      isBomb: false,
    },
    banana: {
      image: new Image(),
      imageUrl: chrome.runtime.getURL("assets/spritesheets/banana.png"),
      frameWidth: 48,
      frameHeight: 48,
      frameCount: 4,
      animationDurationSeconds: 0.36,
      radius: 28,
      renderScale: 1.5,
      points: 1,
      spawnWeight: 4,
      isBomb: false,
    },
    bomb: {
      image: new Image(),
      imageUrl: chrome.runtime.getURL("assets/spritesheets/bomb.png"),
      frameWidth: 48,
      frameHeight: 48,
      frameCount: 4,
      animationDurationSeconds: 0.36,
      radius: 28,
      renderScale: 1.5,
      points: 0,
      spawnWeight: 1,
      isBomb: true,
    },
  };
  const FRUIT_TYPE_NAMES = Object.keys(FRUIT_TYPES);
  const HORIZONTAL_VELOCITY_MULTIPLIER = 8;
  const VERTICAL_VELOCITY_MULTIPLIER = 15;
  const BASE_SPAWN_INTERVAL_MS = 800;
  const MIN_SPAWN_INTERVAL_MS = 260;
  const SPAWN_INTERVAL_SCORE_STEP = 5;
  const SPAWN_INTERVAL_DECREASE_MS = 45;
  const BASE_GRAVITY = 0.5;
  const MAX_GRAVITY = 1.2;
  const GRAVITY_SCORE_STEP = 0.025;
  const BASE_LAUNCH_BOOST = 0;
  const MAX_LAUNCH_BOOST = 12;
  const LAUNCH_BOOST_SCORE_STEP = 0.5;

  for (const [fruitType, fruitConfig] of Object.entries(FRUIT_TYPES)) {
    fruitConfig.image.src = fruitConfig.imageUrl;
    fruitConfig.image.onerror = () => {
      console.error(
        `Fruit Ninja overlay: failed to load ${fruitType} spritesheet`,
      );
    };
  }

  const overlayRoot = document.createElement("div");
  overlayRoot.id = "fruit-ninja-overlay-root";

  Object.assign(overlayRoot.style, {
    position: "fixed",
    inset: "0",
    zIndex: 999999,
    pointerEvents: "none",
    display: "block",
  });

  const canvas = document.createElement("canvas");
  canvas.id = "fruit-ninja-canvas";

  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "auto",
    background: "transparent",
  });

  const statsHud = document.createElement("div");
  statsHud.id = "fruit-ninja-stats-hud";

  Object.assign(statsHud.style, {
    position: "absolute",
    right: "16px",
    bottom: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "200px",
    padding: "12px 14px",
    borderRadius: "14px",
    background: "rgba(12, 12, 16, 0.74)",
    color: "#fff",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: "14px",
    lineHeight: "1.35",
    letterSpacing: "0.01em",
    boxShadow: "0 12px 40px rgba(0, 0, 0, 0.28)",
    border: "1px solid rgba(255, 255, 255, 0.12)",
  });

  const statsTitle = document.createElement("div");
  statsTitle.textContent = "Stats";
  Object.assign(statsTitle.style, {
    fontSize: "12px",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    opacity: "0.72",
  });

  const statsRows = document.createElement("div");
  Object.assign(statsRows.style, {
    display: "flex",
    flexDirection: "row",
    gap: "6px",
  });

  const scoreRow = document.createElement("div");
  const livesRow = document.createElement("div");
  const bestRow = document.createElement("div");

  [scoreRow, livesRow, bestRow].forEach((row) => {
    Object.assign(row.style, {
      display: "flex",
      justifyContent: "space-between",
      gap: "16px",
      alignItems: "center",
    });
  });

  statsRows.appendChild(scoreRow);
  statsRows.appendChild(livesRow);
  statsRows.appendChild(bestRow);
  statsHud.appendChild(statsTitle);
  statsHud.appendChild(statsRows);

  const helpHud = document.createElement("div");
  helpHud.id = "fruit-ninja-help-hud";

  Object.assign(helpHud.style, {
    position: "absolute",
    left: "16px",
    bottom: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "220px",
    padding: "12px 14px",
    borderRadius: "14px",
    background: "rgba(12, 12, 16, 0.74)",
    color: "#fff",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: "14px",
    lineHeight: "1.35",
    letterSpacing: "0.01em",
    boxShadow: "0 12px 40px rgba(0, 0, 0, 0.28)",
    border: "1px solid rgba(255, 255, 255, 0.12)",
  });

  const helpTitle = document.createElement("div");
  helpTitle.textContent = "Controls";
  Object.assign(helpTitle.style, {
    fontSize: "12px",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    opacity: "0.72",
  });

  const helpRows = document.createElement("div");
  Object.assign(helpRows.style, {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  });

  const helpEntries = [
    ["Esc", "Pause and hide"],
    ["Ctrl+Space", "Resume and show"],
    ["R / Enter", "Restart after game over"],
  ];

  helpEntries.forEach(([keyLabel, description]) => {
    const row = document.createElement("div");
    row.innerHTML = `<span>${keyLabel}</span><strong>${description}</strong>`;
    Object.assign(row.style, {
      display: "flex",
      justifyContent: "space-between",
      gap: "16px",
      alignItems: "center",
    });
    helpRows.appendChild(row);
  });

  helpHud.appendChild(helpTitle);
  helpHud.appendChild(helpRows);

  const gameOverModal = document.createElement("div");
  gameOverModal.id = "fruit-ninja-game-over";

  Object.assign(gameOverModal.style, {
    position: "absolute",
    inset: "0",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  });

  const gameOverCard = document.createElement("div");
  Object.assign(gameOverCard.style, {
    minWidth: "280px",
    maxWidth: "90vw",
    padding: "20px 24px",
    borderRadius: "18px",
    background: "rgba(14, 14, 20, 0.92)",
    color: "#fff",
    textAlign: "center",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.42)",
    border: "1px solid rgba(255, 255, 255, 0.14)",
  });

  const gameOverTitle = document.createElement("div");
  gameOverTitle.textContent = "Game Over";
  Object.assign(gameOverTitle.style, {
    fontSize: "28px",
    fontWeight: "700",
    letterSpacing: "0.02em",
    marginBottom: "8px",
  });

  const gameOverMeta = document.createElement("div");
  Object.assign(gameOverMeta.style, {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    fontSize: "15px",
    lineHeight: "1.5",
    opacity: "0.95",
  });

  const gameOverHint = document.createElement("div");
  gameOverHint.textContent = "Press R or Enter to restart";
  Object.assign(gameOverHint.style, {
    marginTop: "14px",
    fontSize: "13px",
    opacity: "0.8",
  });

  gameOverCard.appendChild(gameOverTitle);
  gameOverCard.appendChild(gameOverMeta);
  gameOverCard.appendChild(gameOverHint);
  gameOverModal.appendChild(gameOverCard);

  overlayRoot.appendChild(canvas);
  overlayRoot.appendChild(helpHud);
  overlayRoot.appendChild(statsHud);
  overlayRoot.appendChild(gameOverModal);
  document.body.appendChild(overlayRoot);

  const ctx = canvas.getContext("2d");
  const storage = chrome?.storage?.local;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  resize();
  window.addEventListener("resize", resize);

  let fruits = [];
  let slices = [];
  let spawnTimeoutId = null;
  let animationFrameId = null;
  let last = null;
  let score = 0;
  let bestScore = 0;
  let scoreHistory = [];
  let bombsSliced = 0;
  let gameplayVisible = true;
  let gameState = "playing";

  function readStorage(keys) {
    return new Promise((resolve) => {
      if (!storage) {
        resolve({});
        return;
      }

      storage.get(keys, (items) => resolve(items ?? {}));
    });
  }

  function writeStorage(items) {
    if (!storage) {
      return;
    }

    storage.set(items);
  }

  function getRandomFruitType() {
    const totalWeight = FRUIT_TYPE_NAMES.reduce(
      (sum, fruitType) => sum + (FRUIT_TYPES[fruitType].spawnWeight ?? 1),
      0,
    );

    let roll = Math.random() * totalWeight;
    for (const fruitType of FRUIT_TYPE_NAMES) {
      roll -= FRUIT_TYPES[fruitType].spawnWeight ?? 1;
      if (roll <= 0) {
        return fruitType;
      }
    }

    return FRUIT_TYPE_NAMES[0];
  }

  function getDifficultyState() {
    const scoreTier = Math.floor(score / SPAWN_INTERVAL_SCORE_STEP);
    return {
      spawnIntervalMs: Math.max(
        MIN_SPAWN_INTERVAL_MS,
        BASE_SPAWN_INTERVAL_MS - scoreTier * SPAWN_INTERVAL_DECREASE_MS,
      ),
      gravity: Math.min(
        MAX_GRAVITY,
        BASE_GRAVITY + scoreTier * GRAVITY_SCORE_STEP,
      ),
      launchBoost: Math.min(
        MAX_LAUNCH_BOOST,
        BASE_LAUNCH_BOOST + scoreTier * LAUNCH_BOOST_SCORE_STEP,
      ),
    };
  }

  function updateHud() {
    const livesLeft = Math.max(0, 3 - bombsSliced);
    const best = Math.max(bestScore, score);

    scoreRow.innerHTML = `<span>Score</span><strong>${score}</strong>`;
    livesRow.innerHTML = `<span>Lives</span><strong>${livesLeft}/3</strong>`;
    bestRow.innerHTML = `<span>Best</span><strong>${best}</strong>`;
  }

  function updateGameOverModal() {
    const best = Math.max(bestScore, score);
    gameOverMeta.innerHTML =
      `<div>Final score: ${score}</div>` +
      `<div>Best score: ${best}</div>` +
      `<div>Bombs used: ${bombsSliced}/3</div>`;
  }

  function syncSimulation() {
    const shouldRun = gameplayVisible && gameState === "playing";

    if (shouldRun && spawnTimeoutId === null) {
      scheduleNextSpawn();
    }

    if (!shouldRun && spawnTimeoutId !== null) {
      clearTimeout(spawnTimeoutId);
      spawnTimeoutId = null;
    }
  }

  function scheduleNextSpawn() {
    if (!gameplayVisible || gameState !== "playing") {
      return;
    }

    if (spawnTimeoutId !== null) {
      clearTimeout(spawnTimeoutId);
    }

    const { spawnIntervalMs } = getDifficultyState();
    spawnTimeoutId = window.setTimeout(() => {
      spawnTimeoutId = null;
      spawnFruit();
      scheduleNextSpawn();
    }, spawnIntervalMs);
  }

  function spawnFruit() {
    if (!gameplayVisible || gameState !== "playing") {
      return;
    }

    const type = getRandomFruitType();
    const fruitConfig = FRUIT_TYPES[type];
    const radius = fruitConfig.radius;
    const { launchBoost } = getDifficultyState();

    fruits.push({
      type,
      x: Math.random() * canvas.width,
      y: canvas.height + radius,
      vx: (Math.random() - 0.5) * HORIZONTAL_VELOCITY_MULTIPLIER,
      vy:
        -Math.random() * 10 -
        VERTICAL_VELOCITY_MULTIPLIER -
        launchBoost,
      radius,
      slicedAt: null,
    });
  }

  function persistBestScore(nextScore) {
    if (nextScore > bestScore) {
      bestScore = nextScore;
      writeStorage({ [STORAGE_KEYS.bestScore]: bestScore });
    }
  }

  function persistScoreHistory(finalScore) {
    const nextHistory = [finalScore, ...scoreHistory]
      .sort((a, b) => b - a)
      .slice(0, HISTORY_LIMIT);

    scoreHistory = nextHistory;
    writeStorage({ [STORAGE_KEYS.scoreHistory]: scoreHistory });
  }

  function showGameplay() {
    gameplayVisible = true;
    overlayRoot.style.display = "block";
    canvas.style.display = "block";
    helpHud.style.display = "flex";
    statsHud.style.display = "flex";
    gameOverModal.style.display = gameState === "gameOver" ? "flex" : "none";
    last = null;
    syncSimulation();
    updateHud();
  }

  function hideGameplay() {
    gameplayVisible = false;
    overlayRoot.style.display = "none";
    canvas.style.display = "none";
    helpHud.style.display = "none";
    statsHud.style.display = "none";
    gameOverModal.style.display = "none";
    last = null;
    syncSimulation();
    updateHud();
  }

  function endGame() {
    if (gameState !== "playing") {
      return;
    }

    gameState = "gameOver";
    persistBestScore(score);
    persistScoreHistory(score);
    syncSimulation();
    updateHud();
    updateGameOverModal();
    if (gameplayVisible) {
      gameOverModal.style.display = "flex";
    }
  }

  function restartGame() {
    fruits = [];
    slices = [];
    last = null;
    score = 0;
    bombsSliced = 0;
    gameState = "playing";
    showGameplay();
    spawnFruit();
    updateHud();
  }

  function removeFruitAtPoint(x, y) {
    const now = performance.now();

    fruits.forEach((fruit) => {
      if (fruit.slicedAt !== null || gameState !== "playing") {
        return;
      }

      const dx = fruit.x - x;
      const dy = fruit.y - y;
      if (Math.hypot(dx, dy) <= fruit.radius) {
        fruit.slicedAt = now;

        const fruitConfig = FRUIT_TYPES[fruit.type];
        if (fruitConfig?.isBomb) {
          bombsSliced += 1;
          if (bombsSliced >= 3) {
            endGame();
          }
        } else {
          score += fruitConfig?.points ?? 1;
          persistBestScore(score);
          if (gameplayVisible && gameState === "playing") {
            scheduleNextSpawn();
          }
        }

        updateHud();
      }
    });
  }

  const onMouseMove = (e) => {
    if (!gameplayVisible || gameState !== "playing") {
      return;
    }

    if (!last) {
      last = { x: e.clientX, y: e.clientY };
      return;
    }

    slices.push({
      x1: last.x,
      y1: last.y,
      x2: e.clientX,
      y2: e.clientY,
      life: 10,
    });

    last = { x: e.clientX, y: e.clientY };
    removeFruitAtPoint(e.clientX, e.clientY);
  };

  const onMouseLeave = () => {
    last = null;
  };

  function drawFruit(fruit, now) {
    const fruitConfig = FRUIT_TYPES[fruit.type];
    if (
      !fruitConfig ||
      !(fruitConfig.image.complete && fruitConfig.image.naturalWidth > 0)
    ) {
      return;
    }

    const drawSize = fruitConfig.frameWidth * fruitConfig.renderScale;
    let frameIndex = 0;

    if (fruit.slicedAt !== null) {
      const elapsedSeconds = (now - fruit.slicedAt) / 1000;
      const progress = Math.min(
        1,
        elapsedSeconds / fruitConfig.animationDurationSeconds,
      );
      const slicedFrameCount = fruitConfig.frameCount - 1;
      frameIndex = Math.min(
        fruitConfig.frameCount - 1,
        1 + Math.floor(progress * slicedFrameCount),
      );
    }

    const frameX = frameIndex * fruitConfig.frameWidth;
    const drawX = fruit.x - drawSize / 2;
    const drawY = fruit.y - drawSize / 2;

    ctx.drawImage(
      fruitConfig.image,
      frameX,
      0,
      fruitConfig.frameWidth,
      fruitConfig.frameHeight,
      drawX,
      drawY,
      drawSize,
      drawSize,
    );

    if (DEBUG_DRAW_RADIUS) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 215, 0, 0.95)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(fruit.x, fruit.y, fruit.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255, 215, 0, 0.95)";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(`r=${fruit.radius}`, fruit.x, fruit.y - fruit.radius - 4);
      ctx.restore();
    }
  }

  function updateWorld(now) {
    const { gravity } = getDifficultyState();

    fruits.forEach((fruit) => {
      if (fruit.slicedAt === null && gameState === "playing") {
        fruit.x += fruit.vx;
        fruit.y += fruit.vy;
        fruit.vy += gravity;
      }
    });

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    fruits.forEach((fruit) => {
      drawFruit(fruit, now);
    });

    fruits = fruits.filter((fruit) => {
      if (fruit.slicedAt === null) {
        return true;
      }

      const elapsedSeconds = (now - fruit.slicedAt) / 1000;
      return elapsedSeconds < FRUIT_TYPES[fruit.type].animationDurationSeconds;
    });

    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;

    slices.forEach((slice) => {
      ctx.beginPath();
      ctx.moveTo(slice.x1, slice.y1);
      ctx.lineTo(slice.x2, slice.y2);
      ctx.stroke();
      slice.life--;
    });

    slices = slices.filter((slice) => slice.life > 0);
  }

  function loop(now) {
    if (gameplayVisible) {
      updateWorld(now);
    }

    animationFrameId = requestAnimationFrame(loop);
  }

  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mouseleave", onMouseLeave);

  const onKeyDown = (e) => {
    const target = e.target;
    const isTypingTarget =
      target &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

    if (isTypingTarget || e.repeat) {
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      hideGameplay();
      return;
    }

    if (e.code === "Space" && e.ctrlKey) {
      e.preventDefault();
      showGameplay();
      if (gameState === "gameOver") {
        gameOverModal.style.display = "flex";
      }
      return;
    }

    if (
      (e.key === "r" || e.key === "R" || e.key === "Enter") &&
      gameState === "gameOver"
    ) {
      restartGame();
    }
  };

  document.addEventListener("keydown", onKeyDown, true);

  async function loadScoreState() {
    const stored = await readStorage([
      STORAGE_KEYS.bestScore,
      STORAGE_KEYS.scoreHistory,
    ]);

    const storedBestScore = Number(stored[STORAGE_KEYS.bestScore] ?? 0);
    bestScore = Number.isFinite(storedBestScore) ? storedBestScore : 0;

    const storedHistory = Array.isArray(stored[STORAGE_KEYS.scoreHistory])
      ? stored[STORAGE_KEYS.scoreHistory]
      : [];
    scoreHistory = storedHistory
      .map((entry) => Number(entry))
      .filter((entry) => Number.isFinite(entry))
      .sort((a, b) => b - a)
      .slice(0, HISTORY_LIMIT);

    if (scoreHistory.length > 0) {
      bestScore = Math.max(bestScore, scoreHistory[0]);
    }

    updateHud();
  }

  syncSimulation();
  spawnFruit();
  updateHud();
  updateGameOverModal();
  animationFrameId = requestAnimationFrame(loop);
  loadScoreState();

  window.__fruitNinjaCleanup = () => {
    if (spawnTimeoutId !== null) {
      clearTimeout(spawnTimeoutId);
      spawnTimeoutId = null;
    }

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }

    window.removeEventListener("resize", resize);
    canvas.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("mouseleave", onMouseLeave);
    document.removeEventListener("keydown", onKeyDown, true);
    overlayRoot.remove();

    fruits = [];
    slices = [];
    last = null;
    window.__fruitNinjaLoaded = false;
    window.__fruitNinjaCleanup = null;
  };
})();
