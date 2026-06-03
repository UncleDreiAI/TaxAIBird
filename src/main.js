(function () {
  var game = window.FlappyGame;

  if (!game) {
    throw new Error("Flappy game state module failed to load.");
  }

  var canvas = document.getElementById("game");
  var overlay = document.getElementById("overlay");
  var overlayKicker = document.getElementById("overlay-kicker");
  var overlayLogo = document.getElementById("overlay-logo");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayMessage = document.getElementById("overlay-message");
  var overlayNote = document.getElementById("overlay-note");
  var overlayAction = document.getElementById("overlay-action");
  var statusText = document.getElementById("status-text");
  var highScoreElement = document.getElementById("high-score");
  var milestonePop = document.getElementById("milestone-pop");

  if (
    !canvas ||
    !overlay ||
    !overlayKicker ||
    !overlayLogo ||
    !overlayTitle ||
    !overlayMessage ||
    !overlayNote ||
    !overlayAction ||
    !statusText ||
    !highScoreElement ||
    !milestonePop
  ) {
    console.error("TaxAIBird failed to initialize: required DOM elements are missing.");
    return;
  }

  var context = canvas.getContext("2d");

  if (!context) {
    console.error("TaxAIBird failed to initialize: canvas 2D context is unavailable.");
    return;
  }

  var HIGH_SCORE_STORAGE_KEY = "taxaibird.highScore";
  var MILESTONE_SCORE_STEP = 10;
  var MILESTONE_HIDE_DELAY_MS = 1600;
  var MILESTONE_MESSAGES = [
    "Deduction Dynamo",
    "W-2 Wizard",
    "Filing Firecracker",
    "Schedule C Superstar",
    "Bracket Buster",
    "Refund Rocket",
    "1040 Trailblazer",
    "Ledger Legend",
    "Exemption Extraordinaire",
    "Write-Off Warrior",
    "Audit Escape Artist",
    "Receipt Wrangler",
    "Tax Table Tactician",
    "Withholding Wonder",
    "Quarterly Quest Hero",
    "Rebate Ranger",
    "Penalty Dodger Pro",
    "Compliance Comet",
    "Form 4868 Flash",
    "FICA Falcon",
    "Credit Collector",
    "Income Ace Aviator",
    "Expense Explorer",
    "Fiscal Firebird",
    "Spreadsheet Speedster",
    "Deadline Defender",
    "Depreciation Dynamo",
    "Capital Gains Captain",
    "Mileage Maverick",
    "Paperwork Powerhouse",
    "eFile Eagle",
    "Bracket Bandit",
    "Turbo Tax Titan",
    "Claim Train Conductor",
    "Documentation Daredevil",
    "Revenue Ringleader",
    "Number Crunch Ninja",
    "IRS Whisperer",
    "Standard Deduction Star",
    "Return-on-Fun Hero",
    "Cents-and-Sensibility Sage",
    "Balance Sheet Boss",
    "Voucher Voyager",
    "Amendment Ace",
    "Payroll Patriot",
    "Tax Season Terminator",
    "Net Income Navigator",
    "Refund Rainmaker",
    "Form Stomper Supreme",
    "Uncle Sam MVP",
    "Ledger Lightning",
    "Filing Legend Forever"
  ];
  var state = game.createInitialState();
  var highScore = readHighScore();
  var milestoneHideTimeout = null;
  var lastMilestoneMessage = "";
  var mouseInputSuppressedUntil = 0;
  var lastFrameTime = performance.now();
  var MAX_FRAME_DELTA = 0.25;
  var MAX_SIMULATION_STEP = 1 / 30;
  var STEP_EPSILON = 0.000001;
  var chromeSnapshot = {
    phase: null,
    score: null
  };

  highScoreElement.textContent = String(highScore);

  function normalizeScore(value) {
    var parsed = Number(value);

    if (!isFinite(parsed) || parsed < 0) {
      return 0;
    }

    return Math.floor(parsed);
  }

  function readHighScore() {
    try {
      if (!window.localStorage) {
        return 0;
      }

      return normalizeScore(window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY));
    } catch (error) {
      return 0;
    }
  }

  function persistHighScore(score) {
    try {
      if (!window.localStorage) {
        return;
      }

      window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
    } catch (error) {
      // Ignore storage failures and keep gameplay uninterrupted.
    }
  }

  function updateHighScoreForScore(score) {
    var normalizedScore = normalizeScore(score);

    if (normalizedScore <= highScore) {
      return;
    }

    highScore = normalizedScore;
    highScoreElement.textContent = String(highScore);
    persistHighScore(highScore);
  }

  function hideMilestonePop() {
    if (milestoneHideTimeout !== null) {
      window.clearTimeout(milestoneHideTimeout);
      milestoneHideTimeout = null;
    }

    milestonePop.classList.remove("is-visible");
    milestonePop.setAttribute("aria-hidden", "true");
  }

  function getLatestMilestoneScore(previousScore, currentScore) {
    var previous = normalizeScore(previousScore);
    var current = normalizeScore(currentScore);
    var previousBand = Math.floor(previous / MILESTONE_SCORE_STEP);
    var currentBand = Math.floor(current / MILESTONE_SCORE_STEP);

    if (current <= 1 || currentBand <= previousBand) {
      return 0;
    }

    return currentBand * MILESTONE_SCORE_STEP;
  }

  function getMilestoneMessage() {
    if (MILESTONE_MESSAGES.length === 0) {
      return "Tax Hero";
    }

    var index = Math.floor(Math.random() * MILESTONE_MESSAGES.length);

    if (MILESTONE_MESSAGES.length > 1 && MILESTONE_MESSAGES[index] === lastMilestoneMessage) {
      index = (index + 1 + Math.floor(Math.random() * (MILESTONE_MESSAGES.length - 1))) % MILESTONE_MESSAGES.length;
    }

    lastMilestoneMessage = MILESTONE_MESSAGES[index];
    return lastMilestoneMessage;
  }

  function showMilestonePop(milestoneScore) {
    var message = getMilestoneMessage();

    hideMilestonePop();
    milestonePop.textContent = "Score " + milestoneScore + ": " + message + "!";
    milestonePop.setAttribute("aria-hidden", "false");
    void milestonePop.offsetWidth;
    milestonePop.classList.add("is-visible");

    milestoneHideTimeout = window.setTimeout(function () {
      hideMilestonePop();
    }, MILESTONE_HIDE_DELAY_MS);
  }

  function setOverlayVisibility(isVisible) {
    if (isVisible) {
      overlay.classList.remove("is-hidden");
      overlay.setAttribute("aria-hidden", "false");
      overlay.removeAttribute("inert");
      overlayAction.removeAttribute("tabindex");
      return;
    }

    overlay.classList.add("is-hidden");
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("inert", "");
    overlayAction.setAttribute("tabindex", "-1");
  }

  function handlePrimaryAction() {
    if (state.phase === "gameover") {
      hideMilestonePop();
      state = game.restartGame();
      syncChrome();
      return;
    }

    state = game.flap(state);
    syncChrome();
  }

  function syncChrome() {
    var previousScore = chromeSnapshot.score === null ? state.score : chromeSnapshot.score;

    if (chromeSnapshot.score !== state.score) {
      updateHighScoreForScore(state.score);

      if (state.phase === "playing") {
        var milestoneScore = getLatestMilestoneScore(previousScore, state.score);

        if (milestoneScore > 0) {
          showMilestonePop(milestoneScore);
        }
      }
    }

    if (chromeSnapshot.phase !== state.phase) {
      setOverlayVisibility(state.phase !== "playing");

      if (state.phase === "ready") {
        hideMilestonePop();
        overlay.classList.add("is-intro");
        overlayKicker.classList.remove("is-hidden");
        overlayLogo.classList.remove("is-hidden");
        overlayNote.classList.remove("is-hidden");
        statusText.textContent = "Ready";
        overlayTitle.textContent = "Launch TaxAIBird";
        overlayMessage.textContent = "First flap starts the run. Dodge forms and keep your bird airborne.";
        overlayNote.textContent = "Press Space, Arrow Up, or tap to begin.";
        overlayAction.textContent = "Launch";
      } else if (state.phase === "gameover") {
        hideMilestonePop();
        overlay.classList.remove("is-intro");
        overlayKicker.classList.add("is-hidden");
        overlayLogo.classList.add("is-hidden");
        overlayNote.classList.add("is-hidden");
        statusText.textContent = "Game Over";
        overlayTitle.textContent = "Tax Season Took a Bite";
        overlayMessage.textContent = "Press relaunch or tap to send TaxAIBird into another filing run.";
        overlayAction.textContent = "Relaunch";
      }
    }

    chromeSnapshot.phase = state.phase;
    chromeSnapshot.score = state.score;
  }

  function drawBackground(timeSeconds) {
    var sky = context.createLinearGradient(0, 0, 0, game.CONFIG.height);

    sky.addColorStop(0, "#8bd4f8");
    sky.addColorStop(0.68, "#e7f9ff");
    sky.addColorStop(1, "#f4d7a1");

    context.fillStyle = sky;
    context.fillRect(0, 0, game.CONFIG.width, game.CONFIG.height);

    context.fillStyle = "rgba(255, 240, 170, 0.55)";
    context.beginPath();
    context.arc(305, 108, 48, 0, Math.PI * 2);
    context.fill();

    drawCloud(78 + Math.sin(timeSeconds * 0.35) * 10, 118, 0.86);
    drawCloud(265 + Math.cos(timeSeconds * 0.28) * 8, 185, 0.68);

    context.fillStyle = "#d8c07b";
    context.fillRect(0, game.CONFIG.height - 72, game.CONFIG.width, 72);

    context.fillStyle = "#c3a564";
    context.fillRect(0, game.CONFIG.height - 72, game.CONFIG.width, 12);
  }

  function drawCloud(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "rgba(255, 255, 255, 0.82)";

    context.beginPath();
    context.arc(0, 0, 22, 0, Math.PI * 2);
    context.arc(24, -8, 16, 0, Math.PI * 2);
    context.arc(46, 0, 20, 0, Math.PI * 2);
    context.arc(22, 10, 26, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function getFormTheme(pipeId) {
    var themes = [
      { code: "1040", accent: "#2f6db2", stamp: "#d9534f" },
      { code: "W-2", accent: "#9b2c2c", stamp: "#2b6cb0" },
      { code: "1099", accent: "#2f855a", stamp: "#dd6b20" },
      { code: "4868", accent: "#805ad5", stamp: "#c53030" },
      { code: "941", accent: "#b7791f", stamp: "#2c5282" },
      { code: "Sched C", accent: "#276749", stamp: "#c05621" }
    ];

    return themes[pipeId % themes.length];
  }

  function clampValue(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getBottomFiledOffset(height, pipeId) {
    var pseudoRandom = Math.sin((pipeId + 1) * 12.9898) * 43758.5453;
    var normalized = pseudoRandom - Math.floor(pseudoRandom);
    var preferred = height * (0.3 + normalized * 0.32);
    var minY = 34;
    var maxY = Math.max(minY, height - 34);

    return clampValue(preferred, minY, maxY);
  }

  function drawFormLines(x, y, width, height, theme, flipped, pipeId) {
    var lineCount = Math.max(2, Math.min(9, Math.floor(height / 24)));
    var index;

    context.save();
    context.beginPath();
    context.rect(x, y, width, height);
    context.clip();

    context.fillStyle = theme.accent;
    context.fillRect(x, y, width, 18);
    context.fillStyle = "rgba(47, 109, 178, 0.08)";
    context.fillRect(x + 8, y + 24, width - 16, height - 32);

    context.strokeStyle = "rgba(23, 48, 61, 0.14)";
    context.lineWidth = 1;

    for (index = 0; index < lineCount; index += 1) {
      var lineY = y + 30 + index * 18;

      context.beginPath();
      context.moveTo(x + 8, lineY);
      context.lineTo(x + width - 8, lineY);
      context.stroke();
    }

    context.fillStyle = "#17303d";
    context.font = "700 11px Trebuchet MS";
    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillText("IRS", x + 8, y + 4);

    context.font = "700 13px Trebuchet MS";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(theme.code, x + width / 2, y + Math.max(34, Math.min(height - 18, 48)));

    context.save();
    context.translate(
      x + width / 2,
      y + (flipped ? getBottomFiledOffset(height, pipeId) : height / 2 + 20)
    );
    context.rotate(flipped ? -0.18 : 0.18);
    context.strokeStyle = theme.stamp;
    context.lineWidth = 2;
    context.strokeRect(-20, -8, 40, 16);
    context.fillStyle = theme.stamp;
    context.font = "700 10px Trebuchet MS";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("FILED", 0, 0);
    context.restore();

    context.restore();
  }

  function drawTaxFormSection(pipe, y, height, theme, flipped) {
    var pageWidth = game.CONFIG.pipeWidth - 10;
    var pageX = pipe.x + 3;

    context.fillStyle = "rgba(23, 48, 61, 0.16)";
    context.fillRect(pageX + 7, y + 4, pageWidth, height);

    context.fillStyle = "#eef3f8";
    context.fillRect(pageX + 5, y + 2, pageWidth, height);
    context.fillStyle = "#f7fbff";
    context.fillRect(pageX + 2, y + 1, pageWidth, height);
    context.fillStyle = "#ffffff";
    context.fillRect(pageX, y, pageWidth, height);

    context.strokeStyle = "rgba(23, 48, 61, 0.26)";
    context.lineWidth = 2;
    context.strokeRect(pageX, y, pageWidth, height);

    if (!flipped) {
      var tabY = y;

      context.fillStyle = theme.accent;
      context.fillRect(pipe.x - 4, tabY, game.CONFIG.pipeWidth + 8, 20);
      context.fillStyle = "#ffffff";
      context.fillRect(pipe.x, tabY + 4, game.CONFIG.pipeWidth, 12);
      context.strokeStyle = "rgba(23, 48, 61, 0.2)";
      context.lineWidth = 1.5;
      context.strokeRect(pipe.x, tabY + 4, game.CONFIG.pipeWidth, 12);

      context.fillStyle = theme.accent;
      context.font = "700 10px Trebuchet MS";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(theme.code, pipe.x + game.CONFIG.pipeWidth / 2, tabY + 10);
    }

    drawFormLines(pageX, y, pageWidth, height, theme, flipped, pipe.id);
  }

  function drawPipes() {
    state.pipes.forEach(function (pipe) {
      var gapTop = pipe.gapY - game.CONFIG.pipeGap / 2;
      var gapBottom = pipe.gapY + game.CONFIG.pipeGap / 2;
      var theme = getFormTheme(pipe.id);

      drawTaxFormSection(pipe, 0, gapTop, theme, false);
      drawTaxFormSection(pipe, gapBottom, game.CONFIG.height - gapBottom, theme, true);
    });
  }

  function drawStar(x, y, outerRadius, innerRadius) {
    var index;

    context.beginPath();

    for (index = 0; index < 10; index += 1) {
      var angle = -Math.PI / 2 + index * (Math.PI / 5);
      var radius = index % 2 === 0 ? outerRadius : innerRadius;
      var pointX = x + Math.cos(angle) * radius;
      var pointY = y + Math.sin(angle) * radius;

      if (index === 0) {
        context.moveTo(pointX, pointY);
      } else {
        context.lineTo(pointX, pointY);
      }
    }

    context.closePath();
  }

  function drawBird(timeSeconds) {
    var birdY = state.bird.y;
    var pulse = 1 + Math.sin(timeSeconds * 4.4) * (state.phase === "playing" ? 0.018 : 0.035);
    var rotation = -0.12;

    if (state.phase === "ready") {
      birdY += Math.sin(timeSeconds * 4.5) * 6;
    }

    if (state.phase === "playing" || state.phase === "gameover") {
      rotation = Math.max(-0.55, Math.min(1, state.bird.velocity / 520));
    }

    context.save();
    context.translate(state.bird.x, birdY);
    context.rotate(rotation);
    context.scale(pulse, pulse);

    context.fillStyle = "rgba(255, 255, 255, 0.95)";
    context.beginPath();
    context.arc(-10, -13, 6, 0, Math.PI * 2);
    context.arc(-4, -16, 5, 0, Math.PI * 2);
    context.arc(-14, -6, 5, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#d88917";
    context.beginPath();
    context.ellipse(0, 0, 15.5, 14.5, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#ffd85c";
    context.beginPath();
    context.ellipse(-1, -1, 14, 13, 0, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.beginPath();
    context.ellipse(1, 3, 9, 8, 0.08, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = "#fffaf0";
    context.fillRect(-12, -8, 24, 22);
    context.fillStyle = "#e65846";
    context.fillRect(-10, -8, 3, 22);
    context.fillRect(-4, -8, 3, 22);
    context.fillRect(2, -8, 3, 22);
    context.fillRect(8, -8, 3, 22);
    context.restore();

    context.fillStyle = "#2d5fa8";
    context.beginPath();
    context.ellipse(-4, 3, 8.5, 6.5, -0.55, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#ffffff";
    drawStar(-4, 3, 2.4, 1.05);
    context.fill();

    context.fillStyle = "#f15749";
    context.beginPath();
    context.moveTo(7, 3);
    context.lineTo(12, 0);
    context.lineTo(13, 5);
    context.closePath();
    context.fill();

    context.beginPath();
    context.moveTo(7, 3);
    context.lineTo(11, 8);
    context.lineTo(13, 3);
    context.closePath();
    context.fill();

    context.fillStyle = "#fffaf0";
    context.beginPath();
    context.arc(7, 3.5, 1.7, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#f5a623";
    context.beginPath();
    context.moveTo(-13, -1);
    context.lineTo(-22, -6);
    context.lineTo(-17, 1);
    context.closePath();
    context.fill();

    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(5, -5, 4.2, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#17303d";
    context.beginPath();
    context.arc(6, -5, 1.8, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#f6b37b";
    context.beginPath();
    context.arc(1, -1, 2.1, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#f27c38";
    context.beginPath();
    context.moveTo(13, -1);
    context.lineTo(24, 3);
    context.lineTo(13, 6);
    context.closePath();
    context.fill();

    context.fillStyle = "#f8f5f0";
    context.fillRect(-11, -31, 22, 18);
    context.fillStyle = "#e65846";
    context.fillRect(-9, -31, 3, 18);
    context.fillRect(-3, -31, 3, 18);
    context.fillRect(3, -31, 3, 18);
    context.fillRect(9, -31, 2, 18);

    context.fillStyle = "#234d91";
    context.fillRect(-11, -16, 22, 6);

    context.fillStyle = "#ffffff";
    drawStar(-5, -13, 2.1, 0.9);
    context.fill();
    drawStar(1, -13, 2.1, 0.9);
    context.fill();
    drawStar(7, -13, 2.1, 0.9);
    context.fill();

    context.fillStyle = "#f8f5f0";
    context.fillRect(-16, -12, 32, 4);
    context.fillStyle = "#d9d5cf";
    context.fillRect(-16, -8, 32, 2);

    context.restore();
  }

  function drawScore() {
    context.textAlign = "center";
    context.textBaseline = "top";
    context.font = "700 40px Trebuchet MS";
    context.lineWidth = 5;
    context.strokeStyle = "rgba(255, 255, 255, 0.9)";
    context.strokeText(String(state.score), game.CONFIG.width / 2, 24);
    context.fillStyle = "#17303d";
    context.fillText(String(state.score), game.CONFIG.width / 2, 24);
  }

  function render(timeSeconds) {
    context.clearRect(0, 0, game.CONFIG.width, game.CONFIG.height);
    drawBackground(timeSeconds);
    drawPipes();
    drawBird(timeSeconds);
    drawScore();
  }

  function frame(now) {
    var rawDeltaSeconds = (now - lastFrameTime) / 1000;
    var deltaSeconds = Math.max(0, Math.min(rawDeltaSeconds, MAX_FRAME_DELTA));

    lastFrameTime = now;

    if (state.phase === "playing") {
      var remaining = deltaSeconds;

      while (remaining > STEP_EPSILON && state.phase === "playing") {
        var stepSeconds = Math.min(remaining, MAX_SIMULATION_STEP);

        state = game.stepGame(state, stepSeconds);
        remaining -= stepSeconds;
      }

      syncChrome();
    }

    render(now / 1000);
    window.requestAnimationFrame(frame);
  }

  function onKeyDown(event) {
    if (event.code !== "Space" && event.code !== "ArrowUp") {
      return;
    }

    event.preventDefault();

    if (event.repeat) {
      return;
    }

    handlePrimaryAction();
  }

  function onCanvasPress(event) {
    event.preventDefault();
    handlePrimaryAction();
  }

  function onOverlayPress(event) {
    if (event.target === overlayAction) {
      return;
    }

    event.preventDefault();
    handlePrimaryAction();
  }

  function onCanvasTouchStart(event) {
    mouseInputSuppressedUntil = Date.now() + 700;
    onCanvasPress(event);
  }

  function onOverlayTouchStart(event) {
    if (event.target === overlayAction) {
      return;
    }

    mouseInputSuppressedUntil = Date.now() + 700;
    onOverlayPress(event);
  }

  function onCanvasMouseDown(event) {
    if (Date.now() < mouseInputSuppressedUntil) {
      return;
    }

    onCanvasPress(event);
  }

  function onOverlayMouseDown(event) {
    if (Date.now() < mouseInputSuppressedUntil) {
      return;
    }

    onOverlayPress(event);
  }

  if (window.PointerEvent) {
    canvas.addEventListener("pointerdown", onCanvasPress);
    overlay.addEventListener("pointerdown", onOverlayPress);
  } else {
    canvas.addEventListener("touchstart", onCanvasTouchStart, { passive: false });
    overlay.addEventListener("touchstart", onOverlayTouchStart, { passive: false });
    canvas.addEventListener("mousedown", onCanvasMouseDown);
    overlay.addEventListener("mousedown", onOverlayMouseDown);
  }

  overlayAction.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    handlePrimaryAction();
  });

  window.addEventListener("keydown", onKeyDown);

  syncChrome();
  render(0);
  window.requestAnimationFrame(frame);
})();
