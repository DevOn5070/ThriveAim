(() => {
  const SESSION_DURATION_MS = 60_000;
  const WARMUP_STAGE_DURATION_MS = 40_000;
  const WARMUP_COUNTDOWN_MS = 3_000;
  const WARMUP_SEQUENCE = ["flicking", "tracking", "switching"];
  const TARGET_RADIUS = 28;
  const ARENA_MARGIN = 18;
  const EFFECT_DURATION_MS = 180;

  const TRACKING_MAX_TURN_RATE = 2.1; // rad/s
  const TRACKING_STEER_SMOOTHING = 2.6;
  const TRACKING_DIRECTION_MIN_MS = 450;
  const TRACKING_DIRECTION_MAX_MS = 1150;

  const CROSSHAIR_STORAGE_KEY = "aim-trainer-crosshair-v1";
  const RANKING_STORAGE_KEY = "aim-trainer-ranking-v1";
  const PREFERENCES_STORAGE_KEY = "aim-trainer-preferences-v1";
  const DAILY_CHALLENGE_KEY = "aim-trainer-daily-v1";
  const HISTORY_STORAGE_KEY = "aim-trainer-history-v1";
  const MISSION_STORAGE_KEY = "aim-trainer-missions-v1";
  const CUSTOM_SCENARIO_KEY = "aim-trainer-custom-scenarios-v1";
  const DEFAULT_CROSSHAIR = {
    color: "#ffffff",
    size: 8,
    thickness: 2,
    gap: 4,
    outline: true,
    hideSystemCursor: true,
  };

  const DIFFICULTY_META = {
    easy: { label: "Easy" },
    medium: { label: "Medium" },
    hard: { label: "Hard" },
  };

  const DIFFICULTY_CONFIG = {
    easy: {
      flicking: { radius: 38, minDist: 95, maxDist: 280 },
      tracking: { radius: 40, speed: 165 },
      switching: { radius: 36, targetCount: 4, minGap: 115 },
    },
    medium: {
      flicking: { radius: 28, minDist: 70, maxDist: null },
      tracking: { radius: 28, speed: 240 },
      switching: { radius: 28, targetCount: 5, minGap: 68 },
    },
    hard: {
      flicking: { radius: 19, minDist: 220, maxDist: null },
      tracking: { radius: 19, speed: 340 },
      switching: { radius: 20, targetCount: 7, minGap: 48 },
    },
  };

  const SCENARIO_META = {
    standard: { label: "Standard", radiusScale: 1, speedScale: 1, targetBonus: 0 },
    precision: { label: "Focus", radiusScale: .82, speedScale: 1, targetBonus: 0 },
    rush: { label: "Overdrive", radiusScale: .9, speedScale: 1.28, targetBonus: 1 },
    vanish: { label: "Vanish", radiusScale: .9, speedScale: 1.08, targetBonus: 0, lifetimeMs: 900 },
    decoy: { label: "Mirage", radiusScale: .94, speedScale: 1, targetBonus: 0, decoyChance: .24 },
    reflex: { label: "Reflex", radiusScale: .78, speedScale: 1.18, targetBonus: 0, armDelayMs: 180 },
    survival: { label: "Survivor", radiusScale: .95, speedScale: 1.12, targetBonus: 0, lives: 3 },
  };

  const MODE_META = {
    flicking: {
      label: "Flicking",
      title: "Flick Trainer",
      subtitle: "60 secondes · Cible fixe · Précision et vitesse",
      primaryStatLabel: "Score",
    },
    tracking: {
      label: "Tracking",
      title: "Tracking Trainer",
      subtitle: "60 secondes · Cible mobile · Maintenez le curseur dessus",
      primaryStatLabel: "Sur cible",
    },
    switching: {
      label: "Target Switching",
      title: "Target Switching",
      subtitle: "60 secondes · Cibles multiples · Enchaînez les éliminations",
      primaryStatLabel: "Score",
    },
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const primaryStatLabelEl = document.getElementById("primary-stat-label");
  const scoreEl = document.getElementById("score");
  const timerEl = document.getElementById("timer");
  const difficultyBadgeEl = document.getElementById("difficulty-badge");
  const flickResultsEl = document.getElementById("flick-results");
  const trackingResultsEl = document.getElementById("tracking-results");
  const switchingResultsEl = document.getElementById("switching-results");
  const finalScoreEl = document.getElementById("final-score");
  const finalAccuracyEl = document.getElementById("final-accuracy");
  const finalTimeOnTargetEl = document.getElementById("final-time-on-target");
  const finalTrackingAccuracyEl = document.getElementById("final-tracking-accuracy");
  const finalTotalDurationEl = document.getElementById("final-total-duration");
  const finalSwitchingHitsEl = document.getElementById("final-switching-hits");
  const finalSwitchingMissesEl = document.getElementById("final-switching-misses");
  const finalSwitchingAccuracyEl = document.getElementById("final-switching-accuracy");
  const finalSwitchingAvgTimeEl = document.getElementById("final-switching-avg-time");
  const finalRankIconEl = document.getElementById("final-rank-icon");
  const finalRankLabelEl = document.getElementById("final-rank-label");
  const finalPerformanceEl = document.getElementById("final-performance");
  const finalBestComboEl = document.getElementById("final-best-combo");
  const finalNextRankEl = document.getElementById("final-next-rank");
  const finalRankProgressEl = document.getElementById("final-rank-progress");
  const finalRecordStatusEl = document.getElementById("final-record-status");
  const comboEl = document.getElementById("combo");

  const startOverlay = document.getElementById("start-overlay");
  const startTitleEl = document.getElementById("start-title");
  const startSubtitleEl = document.getElementById("start-subtitle");
  const endOverlay = document.getElementById("end-overlay");
  const endTitleEl = document.getElementById("end-title");

  const warmupCountdownOverlay = document.getElementById("warmup-countdown-overlay");
  const countdownStepEl = document.getElementById("countdown-step");
  const countdownModeNameEl = document.getElementById("countdown-mode-name");
  const countdownNumberEl = document.getElementById("countdown-number");
  const countdownQuitBtn = document.getElementById("countdown-quit-btn");

  const warmupResultsEl = document.getElementById("warmup-results");
  const warmupFlickScoreEl = document.getElementById("warmup-flick-score");
  const warmupFlickDetailEl = document.getElementById("warmup-flick-detail");
  const warmupTrackingScoreEl = document.getElementById("warmup-tracking-score");
  const warmupTrackingDetailEl = document.getElementById("warmup-tracking-detail");
  const warmupSwitchingScoreEl = document.getElementById("warmup-switching-score");
  const warmupSwitchingDetailEl = document.getElementById("warmup-switching-detail");
  const warmupQuitBtn = document.getElementById("warmup-quit-btn");

  const startBtn = document.getElementById("start-btn");
  const warmupBtn = document.getElementById("warmup-btn");
  const restartBtn = document.getElementById("restart-btn");
  const hudStartBtn = document.getElementById("hud-start-btn");
  const hudRestartBtn = document.getElementById("hud-restart-btn");
  const modeFlickingBtn = document.getElementById("mode-flicking-btn");
  const modeTrackingBtn = document.getElementById("mode-tracking-btn");
  const modeSwitchingBtn = document.getElementById("mode-switching-btn");
  const modeReflexBtn = document.getElementById("mode-reflex-btn");
  const modeSurvivalBtn = document.getElementById("mode-survival-btn");
  const difficultyBtns = Array.from(document.querySelectorAll(".difficulty-btn"));

  const settingsBtn = document.getElementById("settings-btn");
  const settingsOverlay = document.getElementById("settings-overlay");
  const settingsCloseBtn = document.getElementById("settings-close-btn");
  const crosshairResetBtn = document.getElementById("crosshair-reset-btn");
  const crosshairPreviewCanvas = document.getElementById("crosshair-preview-canvas");
  const crosshairPreviewCtx = crosshairPreviewCanvas.getContext("2d");
  const crosshairColorInput = document.getElementById("crosshair-color");
  const crosshairColorValueEl = document.getElementById("crosshair-color-value");
  const crosshairSizeInput = document.getElementById("crosshair-size");
  const crosshairSizeValueEl = document.getElementById("crosshair-size-value");
  const crosshairThicknessInput = document.getElementById("crosshair-thickness");
  const crosshairThicknessValueEl = document.getElementById("crosshair-thickness-value");
  const crosshairGapInput = document.getElementById("crosshair-gap");
  const crosshairGapValueEl = document.getElementById("crosshair-gap-value");
  const crosshairOutlineInput = document.getElementById("crosshair-outline");
  const crosshairHideCursorInput = document.getElementById("crosshair-hide-cursor");
  const trainingDurationInput = document.getElementById("training-duration");
  const startDurationInput = document.getElementById("start-duration");
  const rankingBtn = document.getElementById("ranking-btn");
  const rankingOverlay = document.getElementById("ranking-overlay");
  const rankingCloseBtn = document.getElementById("ranking-close-btn");
  const rankingResetBtn = document.getElementById("ranking-reset-btn");
  const rankingList = document.getElementById("ranking-list");
  const rankingDifficultyInput = document.getElementById("ranking-difficulty");
  const rankingDurationInput = document.getElementById("ranking-duration");
  const rankingTabs = Array.from(document.querySelectorAll(".ranking-tab"));
  const accountBtn = document.getElementById("account-btn");
  const accountOverlay = document.getElementById("account-overlay");
  const accountCloseBtn = document.getElementById("account-close-btn");
  const accountGuestView = document.getElementById("account-guest-view");
  const accountUserView = document.getElementById("account-user-view");
  const accountStatus = document.getElementById("account-status");
  const accountName = document.getElementById("account-name");
  const accountFeedback = document.getElementById("account-feedback");
  const profileTools = document.getElementById("profile-tools");
  const profileAvatarEl = document.getElementById("profile-avatar");
  const accountNameProfileEl = document.getElementById("account-name-profile");
  const profileShareBtn = document.getElementById("profile-share-btn");
  const profileForm = document.getElementById("profile-form");
  const profileDisplayNameInput = document.getElementById("profile-display-name");
  const profileRegionInput = document.getElementById("profile-region");
  const profileAvatarSelect = document.getElementById("profile-avatar-select");
  const friendSearchInput = document.getElementById("friend-search");
  const friendSearchBtn = document.getElementById("friend-search-btn");
  const friendSearchResultsEl = document.getElementById("friend-search-results");
  const friendCompareEl = document.getElementById("friend-compare");
  const friendsListEl = document.getElementById("friends-list");
  const soundEnabledInput = document.getElementById("sound-enabled");
  const reducedMotionInput = document.getElementById("reduced-motion");
  const targetScaleInput = document.getElementById("target-scale");
  const targetScaleValueEl = document.getElementById("target-scale-value");
  const speedScaleInput = document.getElementById("speed-scale");
  const speedScaleValueEl = document.getElementById("speed-scale-value");
  const themeSelect = document.getElementById("theme-select");
  const customScenarioNameInput = document.getElementById("custom-scenario-name");
  const customScenarioModeInput = document.getElementById("custom-scenario-mode");
  const customScenarioDurationInput = document.getElementById("custom-scenario-duration");
  const customScenarioDecoysInput = document.getElementById("custom-scenario-decoys");
  const customScenarioSurvivalInput = document.getElementById("custom-scenario-survival");
  const customScenarioSaveBtn = document.getElementById("custom-scenario-save");
  const customScenarioListEl = document.getElementById("custom-scenario-list");
  const overviewRankIconEl = document.getElementById("overview-rank-icon");
  const overviewRankLabelEl = document.getElementById("overview-rank-label");
  const overviewBestEl = document.getElementById("overview-best");
  const overviewStreakEl = document.getElementById("overview-streak");
  const dailyStatusEl = document.getElementById("daily-status");
  const dailyChallengeBtn = document.getElementById("daily-challenge-btn");
  const dailyChallengeLabelEl = document.getElementById("daily-challenge-label");
  const scenarioBtns = Array.from(document.querySelectorAll(".scenario-btn"));
  const scenarioSelect = document.getElementById("scenario-select");
  const rankingScenarioInput = document.getElementById("ranking-scenario");
  const rankingSeasonInput = document.getElementById("ranking-season");
  const pauseBtn = document.getElementById("pause-btn");
  const pauseOverlay = document.getElementById("pause-overlay");
  const resumeBtn = document.getElementById("resume-btn");
  const statsBtn = document.getElementById("stats-btn");
  const statsOverlay = document.getElementById("stats-overlay");
  const statsCloseBtn = document.getElementById("stats-close-btn");
  const statsClearBtn = document.getElementById("stats-clear-btn");
  const statsSessionsEl = document.getElementById("stats-sessions");
  const statsBestEl = document.getElementById("stats-best");
  const statsAccuracyEl = document.getElementById("stats-accuracy");
  const statsStreakEl = document.getElementById("stats-streak");
  const statsListEl = document.getElementById("stats-list");
  const statsXpEl = document.getElementById("stats-xp");
  const statsLevelEl = document.getElementById("stats-level");
  const statsBadgesEl = document.getElementById("stats-badges");
  const progressChartEl = document.getElementById("progress-chart");
  const precisionMapCanvas = document.getElementById("precision-map");
  const precisionMapCtx = precisionMapCanvas.getContext("2d");
  const precisionMapEmptyEl = document.getElementById("precision-map-empty");
  const missionListEl = document.getElementById("mission-list");
  const missionSummaryEl = document.getElementById("mission-summary");
  let rankingMode = "flicking";
  let selectedGameMode = "flicking";

  function readCustomScenarios() { try { return JSON.parse(localStorage.getItem(CUSTOM_SCENARIO_KEY)) || []; } catch { return []; } }
  function renderCustomScenarios(entries = readCustomScenarios()) {
    customScenarioListEl.innerHTML = entries.length ? entries.map((scenario, index) => `<button class="custom-scenario-card" type="button" data-custom-index="${index}"><strong>${escapeHtml(scenario.name)}</strong><span>${MODE_META[scenario.config.mode]?.label || "Flicking"} · ${scenario.config.durationMs / 1000}s${scenario.config.decoys ? " · leurres" : ""}${scenario.config.survival ? " · survie" : ""}</span></button>`).join("") : `<span class="stats-empty">Aucun scénario sauvegardé.</span>`;
  }
  async function saveCustomScenario() {
    const name = customScenarioNameInput.value.trim();
    if (name.length < 2) { accountFeedback.textContent = "Donne un nom de 2 caractères minimum au scénario."; return; }
    const config = { mode: customScenarioModeInput.value, durationMs: Number(customScenarioDurationInput.value) * 1000, decoys: customScenarioDecoysInput.checked, survival: customScenarioSurvivalInput.checked, targetScale: state.targetScale, speedScale: state.speedScale };
    const localEntries = readCustomScenarios();
    let saved = { name, config, shareCode: "local" };
    if (location.protocol === "http:" || location.protocol === "https:") {
      try { saved = await window.accountService.apiRequest("/scenarios", { method: "POST", body: JSON.stringify({ name, config }) }); } catch (error) { accountFeedback.textContent = error.message; return; }
    }
    localEntries.unshift(saved); localStorage.setItem(CUSTOM_SCENARIO_KEY, JSON.stringify(localEntries.slice(0, 12)));
    renderCustomScenarios();
    customScenarioNameInput.value = "";
    setMode(config.mode); state.durationMs = config.durationMs; updateHud(state.durationMs);
    accountFeedback.style.color = "#67e8f9"; accountFeedback.textContent = saved.shareCode && saved.shareCode !== "local" ? `Scénario créé · code ${saved.shareCode}` : "Scénario sauvegardé.";
  }

  function renderAccount() {
    const account = window.accountService.getCurrentAccount();
    const signedIn = account.kind === "user";
    accountStatus.textContent = signedIn ? account.displayName : "Invité";
    accountGuestView.classList.toggle("hidden", signedIn);
    accountUserView.classList.toggle("hidden", !signedIn);
    profileTools.classList.toggle("hidden", !signedIn);
    accountName.textContent = signedIn ? account.displayName : "";
    if (signedIn) {
      accountNameProfileEl.textContent = account.displayName;
      profileDisplayNameInput.value = account.displayName || "";
      profileRegionInput.value = account.region || "EU";
      profileAvatarSelect.value = account.avatar || "orbit";
      profileAvatarEl.textContent = avatarGlyph(account.avatar);
      void renderFriends();
    }
    accountFeedback.textContent = "";
  }
  function avatarGlyph(avatar) { return ({ orbit: "◈", comet: "✦", nova: "✧", pulse: "⌁" }[avatar] || "◈"); }
  async function renderFriends() {
    if (!window.accountService.isSignedIn() || location.protocol === "file:") { friendsListEl.innerHTML = ""; return; }
    try {
      const result = await window.accountService.apiRequest("/friends");
      friendsListEl.innerHTML = result.entries.length ? result.entries.map((friend) => `<div class="social-result"><div><strong>${escapeHtml(friend.displayName)}</strong><span>${friend.status === "accepted" ? "Ami" : friend.direction === "incoming" ? "Invitation reçue" : "En attente"}</span></div>${friend.status === "pending" && friend.direction === "incoming" ? `<button class="btn btn-secondary friend-respond-btn" data-id="${friend.id}" type="button">Accepter</button>` : ""}</div>`).join("") : `<span class="stats-empty">Aucun ami pour le moment.</span>`;
    } catch (error) { friendsListEl.innerHTML = `<span class="stats-empty">${escapeHtml(error.message)}</span>`; }
  }
  function escapeHtml(value) { return String(value || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
  async function searchFriends() {
    const query = friendSearchInput.value.trim();
    if (query.length < 2) { friendSearchResultsEl.textContent = "Saisis au moins 2 caractères."; return; }
    try {
      const result = await window.accountService.apiRequest(`/profile/search?q=${encodeURIComponent(query)}`);
      friendSearchResultsEl.innerHTML = result.entries.length ? result.entries.map((player) => `<div class="social-result"><div><strong>${escapeHtml(player.displayName)}</strong><span>${escapeHtml(player.region || "EU")}</span></div><div class="social-actions"><button class="btn btn-secondary friend-compare-btn" data-id="${player.id}" type="button">Comparer</button><button class="btn btn-secondary friend-invite-btn" data-id="${player.id}" type="button">Inviter</button></div></div>`).join("") : `<span class="stats-empty">Aucun joueur trouvé.</span>`;
    } catch (error) { friendSearchResultsEl.textContent = error.message; }
  }
  function openAccount() { closeSettings(); closeRankings(); renderAccount(); accountOverlay.classList.remove("hidden"); }
  function closeAccount() { accountOverlay.classList.add("hidden"); }

  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY));
      return { sound: saved?.sound !== false, reducedMotion: saved?.reducedMotion === true, targetScale: clampNumber(saved?.targetScale, 70, 130, 100), speedScale: clampNumber(saved?.speedScale, 70, 140, 100), theme: ["midnight", "synthwave", "ember"].includes(saved?.theme) ? saved.theme : "midnight" };
    } catch { return { sound: true, reducedMotion: false, targetScale: 100, speedScale: 100, theme: "midnight" }; }
  }

  function savePreferences() {
    try { localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ sound: state.soundEnabled, reducedMotion: state.reducedMotion, targetScale: state.targetScale, speedScale: state.speedScale, theme: state.theme })); } catch {}
  }

  function getTodayKey() { return new Date().toISOString().slice(0, 10); }

  function getDailyChallenge() {
    const seed = [...getTodayKey()].reduce((total, char) => total + char.charCodeAt(0), 0);
    const modes = ["flicking", "tracking", "switching"];
    const difficulties = ["easy", "medium", "hard"];
    const durations = [30_000, 60_000, 90_000];
    const scenarios = ["standard", "precision", "rush"];
    return { mode: modes[seed % modes.length], difficulty: difficulties[(seed * 3) % difficulties.length], durationMs: durations[(seed * 7) % durations.length], scenario: scenarios[(seed * 11) % scenarios.length] };
  }

  function readProgress() {
    try { return JSON.parse(localStorage.getItem(DAILY_CHALLENGE_KEY)) || { practiceDates: [], completedDates: [] }; }
    catch { return { practiceDates: [], completedDates: [] }; }
  }

  function getMissions() {
    const seed = [...getTodayKey()].reduce((total, char) => total + char.charCodeAt(0), 0);
    return [
      { id: "hits", label: "Atteindre des cibles", target: 30 + seed % 31, unit: "hits" },
      { id: "accuracy", label: "Maintenir la précision", target: 70 + seed % 21, unit: "%" },
      { id: "combo", label: "Construire un combo", target: 5 + seed % 8, unit: "combo" },
    ];
  }

  function loadMissionProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(MISSION_STORAGE_KEY));
      return saved?.date === getTodayKey() ? saved : { date: getTodayKey(), hits: 0, accuracy: 0, combo: 0 };
    } catch { return { date: getTodayKey(), hits: 0, accuracy: 0, combo: 0 }; }
  }

  function updateMissionProgress() {
    const totalShots = state.mode === "switching" ? state.score + state.misses : state.shots;
    const accuracy = state.mode === "tracking" ? Math.round((state.timeOnTargetMs / state.durationMs) * 1000) / 10 : totalShots ? Math.round((state.score / totalShots) * 1000) / 10 : 0;
    const progress = loadMissionProgress();
    progress.hits += state.score;
    progress.accuracy = Math.max(progress.accuracy, accuracy);
    progress.combo = Math.max(progress.combo, state.bestCombo);
    try { localStorage.setItem(MISSION_STORAGE_KEY, JSON.stringify(progress)); } catch {}
  }

  function renderMissions() {
    const progress = loadMissionProgress();
    const missions = getMissions();
    let completed = 0;
    missionListEl.innerHTML = missions.map((mission) => {
      const value = Number(progress[mission.id] || 0);
      const ratio = Math.min(1, value / mission.target);
      if (ratio >= 1) completed += 1;
      return `<div class="mission-item ${ratio >= 1 ? "complete" : ""}"><div class="mission-line"><span>${escapeHtml(mission.label)}</span><strong>${Math.min(mission.target, Math.round(value * 10) / 10)} / ${mission.target} ${mission.unit}</strong></div><div class="mission-track"><span style="width:${ratio * 100}%"></span></div></div>`;
    }).join("");
    missionSummaryEl.textContent = `${completed} / ${missions.length}`;
  }

  function loadHistory() {
    try {
      const history = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY));
      return Array.isArray(history) ? history.filter((entry) => entry && Number.isFinite(Number(entry.score))) : [];
    } catch { return []; }
  }

  function saveSessionHistory() {
    const durationMs = state.durationMs;
    const totalShots = state.mode === "switching" ? state.score + state.misses : state.shots;
    const accuracy = state.mode === "tracking"
      ? Math.round((state.timeOnTargetMs / durationMs) * 1000) / 10
      : totalShots ? Math.round((state.score / totalShots) * 1000) / 10 : 0;
    const score = state.mode === "tracking" ? Math.round(state.timeOnTargetMs / 100) / 10 : state.score;
    const history = loadHistory();
    history.unshift({ date: new Date().toISOString(), mode: state.mode, difficulty: state.difficulty, scenario: state.scenario, durationMs, score, accuracy, bestCombo: state.bestCombo, clicks: state.clicks.slice(0, 250) });
    try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 100))); } catch {}
  }

  function renderStats() {
    const history = loadHistory();
    const best = history.slice().sort((a, b) => getPerformance(b) - getPerformance(a))[0];
    const averageAccuracy = history.length ? history.reduce((total, entry) => total + Number(entry.accuracy || 0), 0) / history.length : 0;
    statsSessionsEl.textContent = String(history.length);
    statsBestEl.textContent = best ? `${Math.round(getPerformance(best) * 10) / 10} ${best.mode === "tracking" ? "%" : "pts/min"}` : "—";
    statsAccuracyEl.textContent = `${Math.round(averageAccuracy * 10) / 10}%`;
    statsStreakEl.textContent = `${getPracticeStreak()} j.`;
    const profile = getProfileProgress(history);
    statsXpEl.textContent = `${profile.xp} XP`;
    statsLevelEl.textContent = `Niveau ${profile.level} · ${Math.max(0, profile.nextXp - profile.xp)} XP avant le prochain`;
    renderBadges(profile, history);
    renderPrecisionMap(history);
    statsListEl.innerHTML = history.length ? history.slice(0, 8).map((entry) => {
      const date = new Date(entry.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      return `<li><span>${escapeHtml(MODE_META[entry.mode]?.label || "Exercice")} · ${escapeHtml(DIFFICULTY_META[entry.difficulty]?.label || entry.difficulty)}</span><strong>${escapeHtml(entry.score)} pts · ${escapeHtml(entry.accuracy)}%</strong><time>${escapeHtml(date)}</time></li>`;
    }).join("") : '<li class="stats-empty">Aucune session enregistrée pour le moment.</li>';
  }

  function getProfileProgress(history = loadHistory()) {
    const xp = history.reduce((total, entry) => total + Math.max(10, Math.round(Number(entry.score || 0) * .8)) + Number(entry.bestCombo || 0) * 2, 0);
    const level = Math.floor(Math.sqrt(xp / 100)) + 1;
    return { xp, level, nextXp: level * level * 100 };
  }

  function renderBadges(profile, history) {
    const bestAccuracy = history.reduce((best, entry) => Math.max(best, Number(entry.accuracy || 0)), 0);
    const bestCombo = history.reduce((best, entry) => Math.max(best, Number(entry.bestCombo || 0)), 0);
    const badges = [
      { icon: "spark", name: "Premier impact", detail: "1 session", unlocked: history.length >= 1 },
      { icon: "bolt", name: "Rythme éclair", detail: "500 XP", unlocked: profile.xp >= 500 },
      { icon: "eye", name: "Œil précis", detail: "90% de précision", unlocked: bestAccuracy >= 90 },
      { icon: "combo", name: "Combo forge", detail: "Combo de 10", unlocked: bestCombo >= 10 },
      { icon: "diamond", name: "Régulier", detail: "5 sessions", unlocked: history.length >= 5 },
      { icon: "crown", name: "Ascension", detail: "Niveau 5", unlocked: profile.level >= 5 },
    ];
    statsBadgesEl.innerHTML = badges.map((badge) => `<div class="badge-card ${badge.unlocked ? "unlocked" : ""}"><span class="badge-icon">${badgeIcon(badge.icon)}</span><strong class="badge-name">${badge.name}</strong><small class="badge-detail">${badge.unlocked ? "Débloqué" : badge.detail}</small></div>`).join("");
  }

  function renderPrecisionMap(history) {
    const entry = history.find((item) => Array.isArray(item.clicks) && item.clicks.length);
    precisionMapCtx.clearRect(0, 0, precisionMapCanvas.width, precisionMapCanvas.height);
    precisionMapEmptyEl.classList.toggle("hidden", Boolean(entry));
    if (!entry) return;
    for (const click of entry.clicks) {
      const x = Math.max(0, Math.min(1, Number(click.x))) * precisionMapCanvas.width;
      const y = Math.max(0, Math.min(1, Number(click.y))) * precisionMapCanvas.height;
      const gradient = precisionMapCtx.createRadialGradient(x, y, 1, x, y, click.hit ? 16 : 20);
      const color = click.hit ? "34,211,238" : "248,113,113";
      gradient.addColorStop(0, `rgba(${color},.75)`); gradient.addColorStop(1, `rgba(${color},0)`);
      precisionMapCtx.fillStyle = gradient; precisionMapCtx.beginPath(); precisionMapCtx.arc(x, y, click.hit ? 16 : 20, 0, Math.PI * 2); precisionMapCtx.fill();
      precisionMapCtx.fillStyle = click.hit ? "#67e8f9" : "#fb7185"; precisionMapCtx.beginPath(); precisionMapCtx.arc(x, y, 2.5, 0, Math.PI * 2); precisionMapCtx.fill();
    }
  }

  function badgeIcon(type) {
    const paths = { spark: '<path d="m12 2 2.2 6.2L20 10l-5.8 2.1L12 18l-2.2-5.9L4 10l5.8-1.8L12 2Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>', bolt: '<path d="m13 2-9 12h7l-1 8 9-12h-7l1-8Z"/>', eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>', combo: '<path d="M4 17c3-8 6-8 8-2s5 6 8-2"/><path d="M4 7h3M17 7h3"/>', diamond: '<path d="m12 2 8 6-8 14L4 8l8-6Z"/><path d="m4 8 8 4 8-4"/>', crown: '<path d="m3 7 5 5 4-9 4 9 5-5-2 14H5L3 7Z"/><path d="M7 17h10"/>' };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[type] || paths.spark}</svg>`;
  }

  function renderProgressChart(history) {
    const entries = history.slice(0, 10).reverse();
    if (!entries.length) {
      progressChartEl.innerHTML = '<div class="stats-empty">Pas encore assez de sessions pour afficher une courbe.</div>';
      return;
    }
    const maxPerformance = Math.max(1, ...entries.map((entry) => getPerformance(entry)));
    progressChartEl.innerHTML = entries.map((entry) => {
      const performance = getPerformance(entry);
      const height = Math.max(5, Math.round((performance / maxPerformance) * 100));
      const date = new Date(entry.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      return `<div class="chart-column"><span class="chart-value">${Math.round(performance * 10) / 10}</span><div class="chart-bar"><span style="height:${height}%"></span></div><small>${escapeHtml(date)}</small></div>`;
    }).join("");
  }

  function openStats() { closeSettings(); closeRankings(); closeAccount(); const history = loadHistory(); renderStats(); renderProgressChart(history); statsOverlay.classList.remove("hidden"); }
  function closeStats() { statsOverlay.classList.add("hidden"); updateCanvasCursor(); }

  function pauseSession() {
    if (state.phase !== "playing") return;
    state.phase = "paused";
    state.pausedAt = performance.now();
    if (state.rafId !== null) cancelAnimationFrame(state.rafId);
    state.rafId = null;
    pauseOverlay.classList.remove("hidden");
    updateButtons();
    updateCanvasCursor();
  }

  function resumeSession() {
    if (state.phase !== "paused") return;
    const now = performance.now();
    state.endTime += now - state.pausedAt;
    state.lastFrameTime = now;
    state.phase = "playing";
    pauseOverlay.classList.add("hidden");
    updateButtons();
    state.rafId = requestAnimationFrame(loop);
  }

  function markPracticeDay(completedDaily = false) {
    const progress = readProgress();
    const today = getTodayKey();
    progress.practiceDates = [...new Set([...(progress.practiceDates || []), today])].slice(-60);
    if (completedDaily) progress.completedDates = [...new Set([...(progress.completedDates || []), today])].slice(-60);
    try { localStorage.setItem(DAILY_CHALLENGE_KEY, JSON.stringify(progress)); } catch {}
  }

  function getPracticeStreak() {
    const dates = new Set(readProgress().practiceDates || []);
    let streak = 0;
    const cursor = new Date();
    while (dates.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return streak;
  }

  function getCurrentBest() {
    const entries = loadRankings()[`${state.mode}-${state.difficulty}-${state.durationMs}-${state.scenario}`] || [];
    return entries.slice().sort((a, b) => b.score - a.score)[0] || null;
  }

  function renderStartOverview() {
    const best = getCurrentBest();
    const rank = getRank(best || { mode: state.mode, score: 0, durationMs: state.durationMs });
    overviewRankIconEl.innerHTML = rankIcon(rank);
    overviewRankLabelEl.textContent = rank.label;
    overviewBestEl.textContent = best ? `Record : ${best.score} pts · ${best.displayName || "Invité"}` : "Aucun record sur cette catégorie";
    const streak = getPracticeStreak();
    overviewStreakEl.textContent = `${streak} ${streak === 1 ? "session" : "sessions"}`;
    const challenge = getDailyChallenge();
    const progress = readProgress();
    const completed = (progress.completedDates || []).includes(getTodayKey());
    dailyChallengeLabelEl.textContent = `${MODE_META[challenge.mode].label} · ${DIFFICULTY_META[challenge.difficulty].label} · ${SCENARIO_META[challenge.scenario].label} · ${challenge.durationMs / 1000}s`;
    dailyStatusEl.textContent = completed ? "Défi du jour terminé" : "Défi du jour disponible";
    dailyChallengeBtn.classList.toggle("completed", completed);
    renderMissions();
  }

  function applyDailyChallenge() {
    const challenge = getDailyChallenge();
    setMode(challenge.mode);
    setDifficulty(challenge.difficulty);
    setScenario(challenge.scenario);
    state.durationMs = challenge.durationMs;
    const seconds = String(challenge.durationMs / 1000);
    trainingDurationInput.value = seconds;
    startDurationInput.value = seconds;
    updateHud(state.durationMs);
    updateModeCopy();
    renderStartOverview();
  }

  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      state.audioContext ||= new AudioContextCtor();
      if (state.audioContext.state === "suspended") state.audioContext.resume();
      const oscillator = state.audioContext.createOscillator();
      const gain = state.audioContext.createGain();
      const now = state.audioContext.currentTime;
      oscillator.type = type === "miss" ? "sawtooth" : "sine";
      oscillator.frequency.setValueAtTime(type === "miss" ? 150 : type === "combo" ? 760 : 520, now);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(type === "miss" ? .025 : .05, now + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, now + (type === "combo" ? .18 : .1));
      oscillator.connect(gain); gain.connect(state.audioContext.destination);
      oscillator.start(now); oscillator.stop(now + .2);
    } catch {}
  }

  function updateCombo(value) {
    state.combo = Math.max(0, value);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const multiplier = 1 + Math.floor(state.combo / 5) * .1;
    comboEl.textContent = state.combo >= 5 ? `${state.combo} Â· x${multiplier.toFixed(1)}` : String(state.combo);
    comboEl.classList.toggle("combo-hot", state.combo >= 5);
  }

  function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, Math.round(num)));
  }

  function loadCrosshairSettings() {
    try {
      const raw = localStorage.getItem(CROSSHAIR_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_CROSSHAIR };
      }
      const parsed = JSON.parse(raw);
      const color =
        typeof parsed.color === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.color)
          ? parsed.color.toLowerCase()
          : DEFAULT_CROSSHAIR.color;

      return {
        color,
        size: clampNumber(parsed.size, 2, 24, DEFAULT_CROSSHAIR.size),
        thickness: clampNumber(parsed.thickness, 1, 8, DEFAULT_CROSSHAIR.thickness),
        gap: clampNumber(parsed.gap, 0, 20, DEFAULT_CROSSHAIR.gap),
        outline:
          typeof parsed.outline === "boolean"
            ? parsed.outline
            : DEFAULT_CROSSHAIR.outline,
        hideSystemCursor:
          typeof parsed.hideSystemCursor === "boolean"
            ? parsed.hideSystemCursor
            : DEFAULT_CROSSHAIR.hideSystemCursor,
      };
    } catch {
      return { ...DEFAULT_CROSSHAIR };
    }
  }

  function saveCrosshairSettings(config) {
    try {
      localStorage.setItem(CROSSHAIR_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors (e.g. restricted browsing mode)
    }
  }

  function loadRankings() {
    try {
      const raw = JSON.parse(localStorage.getItem(RANKING_STORAGE_KEY));
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      const normalized = {};
      Object.entries(raw).forEach(([key, value]) => {
        if (!Array.isArray(value)) return;
        normalized[key] = value
          .filter((entry) => entry && Number.isFinite(Number(entry.score)))
          .map((entry) => ({
            ...entry,
            score: Number(entry.score),
            detail: String(entry.detail || ""),
            displayName: String(entry.displayName || "Invité"),
            date: String(entry.date || ""),
            scenario: SCENARIO_META[entry.scenario] ? entry.scenario : "standard",
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 10);
      });
      return normalized;
    } catch { return {}; }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>\'\"]/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
    }[character]));
  }

  const RANK_META = {
    bronze: { label: "Aim Beginner", color: "#cd7f32", threshold: 0 },
    silver: { label: "Skilled Shooter", color: "#cbd5e1", threshold: 35 },
    gold: { label: "Steady Aim", color: "#facc15", threshold: 55 },
    platinum: { label: "Elite Sniper", color: "#67e8f9", threshold: 75 },
    diamond: { label: "Headshot Expert", color: "#a78bfa", threshold: 90 },
    master: { label: "Flick Master", color: "#f472b6", threshold: 110 },
  };
  const RANK_THRESHOLDS = {
    tracking: [0, 45, 65, 80, 92, 98],
    default: [0, 35, 55, 75, 90, 110],
  };

  function getPerformance(entry) {
    const durationSeconds = Math.max(1, Number(entry.durationMs) / 1000 || 60);
    if (entry.mode === "tracking") {
      return Math.max(0, Math.min(120, (Number(entry.score) / (durationSeconds * 10)) * 100));
    }
    return Math.max(0, Number(entry.score) / durationSeconds * 60);
  }

  function getRank(entry) {
    const performance = getPerformance(entry);
    const rankKeys = Object.keys(RANK_META);
    const thresholds = RANK_THRESHOLDS[entry.mode] || RANK_THRESHOLDS.default;
    let rankKey = rankKeys[0];
    rankKeys.forEach((key, index) => { if (performance >= thresholds[index]) rankKey = key; });
    const rank = { ...RANK_META[rankKey], threshold: thresholds[rankKeys.indexOf(rankKey)] };
    const nextRank = rankKeys[rankKeys.indexOf(rankKey) + 1];
    const nextThreshold = nextRank ? thresholds[rankKeys.indexOf(nextRank)] : rank.threshold + 20;
    const progress = nextRank ? Math.max(0, Math.min(1, (performance - rank.threshold) / (nextThreshold - rank.threshold))) : 1;
    return { key: rankKey, ...rank, performance, progress, size: Math.round(30 + Math.min(1, performance / 120) * 28) };
  }

  function renderEndShowcase() {
    const score = state.mode === "tracking" ? Math.round(state.timeOnTargetMs / 100) / 10 : state.score;
    const rank = getRank({ mode: state.mode, score, durationMs: state.durationMs });
    const rankKeys = Object.keys(RANK_META);
    const nextKey = rankKeys[rankKeys.indexOf(rank.key) + 1];
    const thresholds = RANK_THRESHOLDS[state.mode] || RANK_THRESHOLDS.default;
    const nextThreshold = nextKey ? thresholds[rankKeys.indexOf(nextKey)] : null;
    finalRankIconEl.innerHTML = rankIcon(rank);
    finalRankLabelEl.textContent = rank.label;
    finalPerformanceEl.textContent = `${Math.round(rank.performance * 10) / 10} pts/min`;
    finalBestComboEl.textContent = String(state.bestCombo);
    finalNextRankEl.textContent = nextKey ? `${Math.max(0, nextThreshold - rank.performance).toFixed(1)} pts avant ${RANK_META[nextKey].label}` : "Rang maximum atteint";
    finalRankProgressEl.style.width = `${Math.round(rank.progress * 100)}%`;
    const best = getCurrentBest();
    const isRecord = best && Number(best.score) === score;
    finalRecordStatusEl.textContent = isRecord ? "Nouveau record" : "Session enregistrée";
    finalRecordStatusEl.style.color = isRecord ? "#facc15" : "#4ade80";
  }

  function rankIcon(rank) {
    const shapes = {
      bronze: '<path d="M12 2l7 3v6c0 5-3 8-7 11-4-3-7-6-7-11V5l7-3Z"/><path d="M8 11h8M9 15h6"/>',
      silver: '<path d="m12 2 8 8-8 12-8-12 8-8Z"/><path d="m8 10 4 3 4-3M10 17h4"/>',
      gold: '<path d="m4 5 4 7 4-10 4 10 4-7-2 14H6L4 5Z"/><path d="M7 21h10"/>',
      platinum: '<path d="m12 2 3 6 7 .8-5.2 4.7 1.6 7-6.4-3.5-6.4 3.5 1.6-7L5 8.8 12 8Z"/>',
      diamond: '<path d="m12 2 8 6-8 14L4 8l8-6Z"/><path d="m4 8 8 4 8-4M12 12v10"/>',
      master: '<path d="M3 8h18l-2 12H5L3 8Z"/><path d="M7 8c0-3 2-5 5-5s5 2 5 5M8 13h8M9 17h6"/>',
    };
    return `<svg class="rank-icon" style="--rank-color:${rank.color};--rank-size:${rank.size}px" viewBox="0 0 24 24" aria-label="Rang ${rank.label}" role="img"><g>${shapes[rank.key]}</g></svg>`;
  }

  function getSeasonKey(date = new Date()) {
    const month = date.getMonth() + 1;
    return `${date.getFullYear()}-S${month <= 6 ? 1 : 2}`;
  }

  function saveRanking(mode, score, detail) {
    if (state.warmup.active) return;
    const rankings = loadRankings();
    const key = `${mode}-${state.difficulty}-${state.durationMs}-${state.scenario}`;
    const entries = Array.isArray(rankings[key]) ? rankings[key] : [];
    const account = window.accountService.getCurrentAccount();
    entries.push({
      score,
      detail,
      date: new Date().toLocaleDateString("fr-FR"),
      accountId: account.id,
      displayName: account.displayName,
      mode,
      difficulty: state.difficulty,
      durationMs: state.durationMs,
      scenario: state.scenario,
      season: getSeasonKey(),
    });
    entries.sort((a, b) => b.score - a.score);
    rankings[key] = entries.slice(0, 10);
    try { localStorage.setItem(RANKING_STORAGE_KEY, JSON.stringify(rankings)); } catch {}
    if (typeof window.accountService.submitScore === "function") void window.accountService.submitScore({ mode, difficulty: state.difficulty, scenario: state.scenario, durationMs: state.durationMs, score, accuracy: Number(String(detail).match(/[0-9.]+/)?.[0] || 0), bestCombo: state.bestCombo });
  }

  function getRankingCategoryLabel(entry) {
    if (entry.scenario === "reflex") return "Reflex";
    if (entry.scenario === "survival") return "Survie";
    return MODE_META[entry.mode]?.label || "Exercice";
  }

  function renderRankings() {
    const isSpecialMode = rankingMode === "reflex" || rankingMode === "survival";
    rankingScenarioInput.disabled = isSpecialMode;
    void syncRemoteRankings();
    rankingTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.rankingMode === rankingMode));
    const rankings = loadRankings();
    const categoryDifficulty = rankingDifficultyInput.value;
    const categoryDuration = Number(rankingDurationInput.value) * 1000;
    const categoryScenario = isSpecialMode ? rankingMode : rankingScenarioInput.value;
    const categorySeason = rankingSeasonInput.value;
    const targetMode = isSpecialMode ? "flicking" : rankingMode;
    let entries = Object.values(rankings).flatMap((bucket) => Array.isArray(bucket) ? bucket : [])
      .filter((entry) => entry.difficulty === categoryDifficulty && Number(entry.durationMs) === categoryDuration)
      .filter((entry) => (entry.scenario || "standard") === categoryScenario)
      .filter((entry) => categorySeason !== "current" || (entry.season || "legacy") === getSeasonKey())
      .filter((entry) => targetMode === "global" || entry.mode === targetMode)
      .sort((a, b) => b.score - a.score);
    if (rankingMode === "global") entries = entries.slice(0, 20);
    rankingList.innerHTML = entries.length ? entries.map((entry, index) => {
      const rank = getRank(entry);
      const category = getRankingCategoryLabel(entry);
      const unit = entry.mode === "tracking" ? "% précision" : "pts/min";
      return `<li><span class="rank-position rank-${index + 1}">${index < 3 ? `<span class="medal medal-${index + 1}">${index + 1}</span>` : index + 1}</span><span class="rank-badge">${rankIcon(rank)}<small>${escapeHtml(rank.label)}</small></span><span class="ranking-main"><strong>${escapeHtml(entry.score)}</strong><span class="exercise-category">${escapeHtml(category)} · ${Math.round(rank.performance * 10) / 10} ${unit}</span><span>${escapeHtml(entry.displayName || "Invité")} · ${escapeHtml(entry.detail)}</span></span><time>${escapeHtml(entry.date)}</time></li>`;
    }).join("") : '<li class="ranking-empty">Aucun record enregistré pour cette catégorie.</li>';
  }

  async function syncRemoteRankings() {
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    const isSpecialMode = rankingMode === "reflex" || rankingMode === "survival";
    const params = new URLSearchParams({ difficulty: rankingDifficultyInput.value, duration: String(Number(rankingDurationInput.value) * 1000), scenario: isSpecialMode ? rankingMode : rankingScenarioInput.value, season: getSeasonKey() });
    if (rankingMode !== "global") params.set("mode", isSpecialMode ? "flicking" : rankingMode);
    try {
      const result = await window.accountService.apiRequest(`/leaderboard?${params}`);
      const entries = (result.entries || []).slice(0, 20);
      rankingList.innerHTML = entries.length ? entries.map((entry, index) => {
        const rank = getRank(entry); const category = getRankingCategoryLabel(entry);
        return `<li><span class="rank-position">${index + 1}</span><span class="rank-badge">${rankIcon(rank)}<small>${escapeHtml(rank.label)}</small></span><span class="ranking-main"><strong>${escapeHtml(entry.score)}</strong><span class="exercise-category">${escapeHtml(category)} · ${Number(entry.accuracy || 0)}% précision</span><span>${escapeHtml(entry.displayName || "Joueur")}</span></span><time>${entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("fr-FR") : "Serveur"}</time></li>`;
      }).join("") : '<li class="ranking-empty">Aucun score serveur dans cette catégorie.</li>';
    } catch {}
  }

  function openRankings() { closeSettings(); closeAccount(); renderRankings(); rankingOverlay.classList.remove("hidden"); updateCanvasCursor(); }
  function closeRankings() { rankingOverlay.classList.add("hidden"); updateCanvasCursor(); }

  const state = {
    mode: "flicking", // "flicking" | "tracking" | "switching"
    difficulty: "medium", // "easy" | "medium" | "hard"
    scenario: "standard",
    durationMs: 60_000,
    soundEnabled: loadPreferences().sound,
    reducedMotion: loadPreferences().reducedMotion,
    targetScale: loadPreferences().targetScale,
    speedScale: loadPreferences().speedScale,
    theme: loadPreferences().theme,
    audioContext: null,
    phase: "idle", // "idle" | "playing" | "paused" | "countdown" | "ended"
    crosshair: loadCrosshairSettings(),
    warmup: {
      active: false,
      stageIndex: 0,
      countdownEndTime: 0,
      results: {
        flicking: null,
        tracking: null,
        switching: null,
      },
    },
    score: 0,
    shots: 0,
    misses: 0,
    combo: 0,
    bestCombo: 0,
    lives: 3,
    firstHitTime: null,
    lastHitTime: null,
    timeOnTargetMs: 0,
    isTrackingTarget: false,
    endTime: 0,
    pausedAt: 0,
    lastFrameTime: 0,
    rafId: null,
    width: 0,
    height: 0,
    target: null,
    targets: [],
    feedbacks: [],
    clicks: [],
    pointer: {
      x: 0,
      y: 0,
      inside: false,
    },
    trackingMotion: {
      angle: 0,
      angularVelocity: 0,
      targetAngularVelocity: 0,
      nextTurnChangeAt: 0,
    },
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    state.width = rect.width;
    state.height = rect.height;

    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state.target) {
      clampTargetToArena();
    }

    if (state.targets.length > 0) {
      const { minX, maxX, minY, maxY } = getSpawnBounds();
      for (const target of state.targets) {
        target.x = Math.min(maxX, Math.max(minX, target.x));
        target.y = Math.min(maxY, Math.max(minY, target.y));
      }
    }

    draw(performance.now());
  }

  function getModeConfig() {
    const base = DIFFICULTY_CONFIG[state.difficulty][state.mode];
    const scenario = SCENARIO_META[state.scenario] || SCENARIO_META.standard;
    return {
      ...base,
      radius: Math.max(12, Math.round(base.radius * scenario.radiusScale * (state.targetScale / 100))),
      speed: base.speed ? Math.round(base.speed * scenario.speedScale * (state.speedScale / 100)) : base.speed,
      targetCount: base.targetCount ? base.targetCount + scenario.targetBonus : base.targetCount,
      minDist: base.minDist ? Math.round(base.minDist * (state.scenario === "precision" ? 1.08 : 1)) : base.minDist,
    };
  }

  function getSpawnBounds(radius = getModeConfig().radius) {
    const padding = radius + ARENA_MARGIN;
    const minX = Math.min(padding, state.width / 2);
    const maxX = Math.max(minX, state.width - padding);
    const minY = Math.min(padding, state.height / 2);
    const maxY = Math.max(minY, state.height - padding);
    return { minX, maxX, minY, maxY };
  }

  function clampTargetToArena() {
    const { minX, maxX, minY, maxY } = getSpawnBounds(state.target.radius);
    state.target.x = Math.min(maxX, Math.max(minX, state.target.x));
    state.target.y = Math.min(maxY, Math.max(minY, state.target.y));
  }

  function spawnTarget(previousTarget) {
    const config = getModeConfig();
    const { minX, maxX, minY, maxY } = getSpawnBounds(config.radius);
    let x = minX;
    let y = minY;
    let fallbackX = minX;
    let fallbackY = minY;
    let bestPenalty = Infinity;

    for (let attempt = 0; attempt < 80; attempt += 1) {
      x = minX + Math.random() * (maxX - minX);
      y = minY + Math.random() * (maxY - minY);

      if (!previousTarget) {
        break;
      }

      const dist = Math.hypot(x - previousTarget.x, y - previousTarget.y);
      const meetsMin = dist >= config.minDist;
      const meetsMax = config.maxDist === null || dist <= config.maxDist;

      if (meetsMin && meetsMax) {
        break;
      }

      const penalty =
        (meetsMin ? 0 : config.minDist - dist) +
        (meetsMax ? 0 : dist - config.maxDist);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        fallbackX = x;
        fallbackY = y;
      }

      if (attempt === 79) {
        x = fallbackX;
        y = fallbackY;
      }
    }

    const scenario = SCENARIO_META[state.scenario] || SCENARIO_META.standard;
    state.target = { x, y, radius: config.radius, expiresAt: scenario.lifetimeMs ? performance.now() + scenario.lifetimeMs : 0, armedAt: scenario.armDelayMs ? performance.now() + scenario.armDelayMs : 0, decoy: Boolean(scenario.decoyChance && Math.random() < scenario.decoyChance) };
  }

  function spawnSwitchingTarget(previousTarget) {
    const config = getModeConfig();
    const { minX, maxX, minY, maxY } = getSpawnBounds(config.radius);
    const minPrevDist = config.radius * 2.5;
    let bestX = minX;
    let bestY = minY;
    let bestMinDist = -1;

    for (let attempt = 0; attempt < 100; attempt += 1) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);

      let minDist = Infinity;
      let valid = true;

      for (const other of state.targets) {
        const dist = Math.hypot(x - other.x, y - other.y);
        minDist = Math.min(minDist, dist);
        if (dist < config.minGap) {
          valid = false;
        }
      }

      if (previousTarget) {
        const prevDist = Math.hypot(x - previousTarget.x, y - previousTarget.y);
        minDist = Math.min(minDist, prevDist);
        if (prevDist < minPrevDist) {
          valid = false;
        }
      }

      if (valid) {
        state.targets.push({ x, y, radius: config.radius });
        return;
      }

      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestX = x;
        bestY = y;
      }
    }

    state.targets.push({ x: bestX, y: bestY, radius: config.radius });
  }

  function initSwitchingTargets() {
    const config = getModeConfig();
    state.targets = [];
    for (let i = 0; i < config.targetCount; i += 1) {
      spawnSwitchingTarget(null);
    }
  }

  function updateHud(remainingMs) {
    if (state.mode === "tracking") {
      scoreEl.textContent = `${(state.timeOnTargetMs / 1000).toFixed(1)}s`;
    } else {
      scoreEl.textContent = String(state.score);
    }
    timerEl.textContent = `${(remainingMs / 1000).toFixed(1)}s`;
  }

  function updateButtons() {
    const isActive = state.phase === "playing" || state.phase === "paused" || state.phase === "countdown";
    hudStartBtn.disabled = isActive;
    hudRestartBtn.disabled = state.phase === "idle";
    pauseBtn.disabled = state.phase !== "playing" && state.phase !== "paused";
    pauseBtn.title = state.phase === "paused" ? "Reprendre" : "Pause";
    pauseBtn.setAttribute("aria-label", state.phase === "paused" ? "Reprendre" : "Mettre en pause");
    modeFlickingBtn.classList.toggle("active", selectedGameMode === "flicking");
    modeTrackingBtn.classList.toggle("active", state.mode === "tracking");
    modeSwitchingBtn.classList.toggle("active", state.mode === "switching");
    modeReflexBtn.classList.toggle("active", selectedGameMode === "reflex");
    modeSurvivalBtn.classList.toggle("active", selectedGameMode === "survival");
    updateCanvasCursor();
  }

  function updateCanvasCursor() {
    const shouldHide =
      state.phase === "playing" &&
      state.crosshair.hideSystemCursor &&
      settingsOverlay.classList.contains("hidden");
    canvas.classList.toggle("hide-cursor", shouldHide);
  }

  function drawCrosshair(targetCtx, x, y, config) {
    const { color, size, thickness, gap, outline } = config;
    const half = thickness / 2;
    const start = gap;
    const end = gap + size;

    targetCtx.save();

    if (outline) {
      targetCtx.fillStyle = "rgba(0, 0, 0, 0.85)";
      const o = 1;
      targetCtx.fillRect(x - half - o, y - end - o, thickness + o * 2, size + o * 2);
      targetCtx.fillRect(x - half - o, y + start - o, thickness + o * 2, size + o * 2);
      targetCtx.fillRect(x - end - o, y - half - o, size + o * 2, thickness + o * 2);
      targetCtx.fillRect(x + start - o, y - half - o, size + o * 2, thickness + o * 2);
    }

    targetCtx.fillStyle = color;
    targetCtx.fillRect(x - half, y - end, thickness, size);
    targetCtx.fillRect(x - half, y + start, thickness, size);
    targetCtx.fillRect(x - end, y - half, size, thickness);
    targetCtx.fillRect(x + start, y - half, size, thickness);

    targetCtx.restore();
  }

  function renderCrosshairPreview() {
    const rect = crosshairPreviewCanvas.getBoundingClientRect();
    const width = rect.width || 220;
    const height = rect.height || 120;
    const dpr = window.devicePixelRatio || 1;

    crosshairPreviewCanvas.width = Math.max(1, Math.round(width * dpr));
    crosshairPreviewCanvas.height = Math.max(1, Math.round(height * dpr));
    crosshairPreviewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    crosshairPreviewCtx.clearRect(0, 0, width, height);

    // Moitié gauche sombre / moitié droite avec cible cyan pour évaluer le contraste
    const cx = width / 2;
    const cy = height / 2;
    crosshairPreviewCtx.fillStyle = "#131822";
    crosshairPreviewCtx.fillRect(0, 0, width, height);

    crosshairPreviewCtx.save();
    crosshairPreviewCtx.beginPath();
    crosshairPreviewCtx.arc(cx, cy, 26, -Math.PI / 2, Math.PI / 2);
    crosshairPreviewCtx.fillStyle = "#22d3ee";
    crosshairPreviewCtx.fill();
    crosshairPreviewCtx.lineWidth = 2;
    crosshairPreviewCtx.strokeStyle = "#e0f7fc";
    crosshairPreviewCtx.stroke();
    crosshairPreviewCtx.restore();

    drawCrosshair(crosshairPreviewCtx, cx, cy, state.crosshair);
  }

  function syncCrosshairUI() {
    const cfg = state.crosshair;
    crosshairColorInput.value = cfg.color;
    crosshairColorValueEl.textContent = cfg.color.toUpperCase();
    crosshairSizeInput.value = String(cfg.size);
    crosshairSizeValueEl.textContent = `${cfg.size} px`;
    crosshairThicknessInput.value = String(cfg.thickness);
    crosshairThicknessValueEl.textContent = `${cfg.thickness} px`;
    crosshairGapInput.value = String(cfg.gap);
    crosshairGapValueEl.textContent = `${cfg.gap} px`;
    crosshairOutlineInput.checked = cfg.outline;
    crosshairHideCursorInput.checked = cfg.hideSystemCursor;

    renderCrosshairPreview();
    updateCanvasCursor();
  }

  function updateCrosshairSetting(patch) {
    state.crosshair = { ...state.crosshair, ...patch };
    saveCrosshairSettings(state.crosshair);
    syncCrosshairUI();
    draw(performance.now());
  }

  function resetCrosshairSettings() {
    state.crosshair = { ...DEFAULT_CROSSHAIR };
    saveCrosshairSettings(state.crosshair);
    syncCrosshairUI();
    draw(performance.now());
  }

  function openSettings() {
    closeRankings();
    closeAccount();
    settingsOverlay.classList.remove("hidden");
    syncCrosshairUI();
  }

  function closeSettings() {
    settingsOverlay.classList.add("hidden");
    updateCanvasCursor();
  }

  function updateModeCopy() {
    const meta = selectedGameMode === "reflex"
      ? { title: "Reflex Trainer", subtitle: "Réagis dès l’apparition de la cible", primaryStatLabel: "Score" }
      : selectedGameMode === "survival"
        ? { title: "Survie", subtitle: "Trois vies. Reste précis le plus longtemps possible.", primaryStatLabel: "Score" }
        : MODE_META[state.mode];
    primaryStatLabelEl.textContent = meta.primaryStatLabel;
    startTitleEl.textContent = meta.title;
    startSubtitleEl.textContent = meta.subtitle;
  }

  function setMode(nextMode) {
    if (!state.warmup.active && state.mode === nextMode && state.phase === "idle") {
      return;
    }

    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    state.warmup.active = false;
    state.warmup.stageIndex = 0;
    state.mode = nextMode;
    state.phase = "idle";
    state.score = 0;
    state.shots = 0;
    state.misses = 0;
    state.firstHitTime = null;
    state.lastHitTime = null;
    state.timeOnTargetMs = 0;
    state.lives = (SCENARIO_META[state.scenario] || SCENARIO_META.standard).lives || 3;
    state.isTrackingTarget = false;
    state.target = null;
    state.targets = [];
    state.feedbacks = [];
    state.clicks = [];
    updateCombo(0);

    updateModeCopy();
    updateButtons();
    updateHud(state.durationMs);

    warmupCountdownOverlay.classList.add("hidden");
    endOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    startOverlay.classList.remove("hidden");
    renderStartOverview();
    draw(performance.now());
  }

  function getActiveDurationMs() {
    return state.warmup.active ? WARMUP_STAGE_DURATION_MS : state.durationMs;
  }

  function startWarmup() {
    state.warmup.active = true;
    state.warmup.stageIndex = 0;
    state.warmup.results = {
      flicking: null,
      tracking: null,
      switching: null,
    };
    state.mode = WARMUP_SEQUENCE[0];
    updateModeCopy();
    startSession();
  }

  function quitWarmup() {
    setMode("flicking");
  }

  function recordWarmupStageResult() {
    if (state.mode === "flicking") {
      const accuracy =
        state.shots === 0 ? 0 : Math.round((state.score / state.shots) * 1000) / 10;
      state.warmup.results.flicking = { score: state.score, accuracy };
    } else if (state.mode === "tracking") {
      const accuracy =
        Math.round((state.timeOnTargetMs / WARMUP_STAGE_DURATION_MS) * 1000) / 10;
      state.warmup.results.tracking = {
        timeSec: (state.timeOnTargetMs / 1000).toFixed(1),
        accuracy,
      };
    } else if (state.mode === "switching") {
      const totalShots = state.score + state.misses;
      const accuracy =
        totalShots === 0 ? 0 : Math.round((state.score / totalShots) * 1000) / 10;
      const avgText =
        state.score >= 2 && state.firstHitTime !== null && state.lastHitTime !== null
          ? `${Math.round((state.lastHitTime - state.firstHitTime) / (state.score - 1))} ms`
          : "—";
      state.warmup.results.switching = {
        score: state.score,
        misses: state.misses,
        accuracy,
        avgText,
      };
    }
  }

  function startWarmupCountdown(nextStageIndex) {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    const now = performance.now();
    state.phase = "countdown";
    state.target = null;
    state.targets = [];
    state.feedbacks = [];
    state.clicks = [];
    state.isTrackingTarget = false;
    state.warmup.stageIndex = nextStageIndex;
    state.warmup.countdownEndTime = now + WARMUP_COUNTDOWN_MS;

    const nextMode = WARMUP_SEQUENCE[nextStageIndex];
    countdownStepEl.textContent = `Exercice ${nextStageIndex + 1} / ${WARMUP_SEQUENCE.length}`;
    countdownModeNameEl.textContent = MODE_META[nextMode].label;
    countdownNumberEl.textContent = String(Math.ceil(WARMUP_COUNTDOWN_MS / 1000));

    updateHud(0);
    updateButtons();
    warmupCountdownOverlay.classList.remove("hidden");
    draw(now);

    state.rafId = requestAnimationFrame(loop);
  }

  function scheduleNextTrackingTurn(now) {
    const duration =
      TRACKING_DIRECTION_MIN_MS +
      Math.random() * (TRACKING_DIRECTION_MAX_MS - TRACKING_DIRECTION_MIN_MS);
    state.trackingMotion.nextTurnChangeAt = now + duration;
    state.trackingMotion.targetAngularVelocity =
      (Math.random() * 2 - 1) * TRACKING_MAX_TURN_RATE;
  }

  function updateDifficultyUI() {
    const meta = DIFFICULTY_META[state.difficulty];
    difficultyBadgeEl.textContent = meta.label;
    difficultyBadgeEl.className = `difficulty-badge difficulty-${state.difficulty}`;

    for (const btn of difficultyBtns) {
      btn.classList.toggle("active", btn.dataset.difficulty === state.difficulty);
    }
  }

  function setDifficulty(nextDifficulty) {
    if (
      !DIFFICULTY_CONFIG[nextDifficulty] ||
      state.phase === "playing" ||
      state.phase === "countdown"
    ) {
      return;
    }

    state.difficulty = nextDifficulty;
    updateDifficultyUI();
    renderStartOverview();
  }

  function updateScenarioUI() {
    scenarioBtns.forEach((button) => button.classList.toggle("active", button.dataset.scenario === state.scenario));
    if (scenarioSelect) scenarioSelect.value = state.scenario;
  }

  function setScenario(nextScenario) {
    if (!SCENARIO_META[nextScenario] || state.phase === "playing" || state.phase === "countdown" || state.phase === "paused") return;
    state.scenario = nextScenario;
    updateScenarioUI();
    renderStartOverview();
  }

  function selectGameMode(nextMode) {
    if (!["flicking", "tracking", "switching", "reflex", "survival"].includes(nextMode)) return;
    selectedGameMode = nextMode;
    const baseMode = nextMode === "tracking" ? "tracking" : nextMode === "switching" ? "switching" : "flicking";
    const scenario = nextMode === "reflex" ? "reflex" : nextMode === "survival" ? "survival" : "standard";
    setMode(baseMode);
    setScenario(scenario);
    updateButtons();
  }

  function initTrackingTarget(now) {
    const config = getModeConfig();
    const { minX, maxX, minY, maxY } = getSpawnBounds(config.radius);
    const x = (minX + maxX) / 2;
    const y = (minY + maxY) / 2;

    state.target = { x, y, radius: config.radius };
    state.trackingMotion.angle = Math.random() * Math.PI * 2;
    state.trackingMotion.angularVelocity = 0;
    scheduleNextTrackingTurn(now);
  }

  function isPointerOnTarget() {
    if (!state.pointer.inside || !state.target) {
      return false;
    }
    const distance = Math.hypot(
      state.pointer.x - state.target.x,
      state.pointer.y - state.target.y
    );
    return distance <= state.target.radius;
  }

  function updateTracking(now) {
    const rawDtMs = Math.max(0, now - state.lastFrameTime);
    const dt = Math.min(0.05, rawDtMs / 1000);
    const motion = state.trackingMotion;

    if (now >= motion.nextTurnChangeAt) {
      scheduleNextTrackingTurn(now);
    }

    const blend = Math.min(1, dt * TRACKING_STEER_SMOOTHING);
    motion.angularVelocity +=
      (motion.targetAngularVelocity - motion.angularVelocity) * blend;
    motion.angle += motion.angularVelocity * dt;

    const speed = getModeConfig().speed;
    let vx = Math.cos(motion.angle) * speed;
    let vy = Math.sin(motion.angle) * speed;

    let nextX = state.target.x + vx * dt;
    let nextY = state.target.y + vy * dt;

    const { minX, maxX, minY, maxY } = getSpawnBounds(state.target.radius);
    let bounced = false;

    if (nextX <= minX) {
      nextX = minX;
      vx = Math.abs(vx);
      bounced = true;
    } else if (nextX >= maxX) {
      nextX = maxX;
      vx = -Math.abs(vx);
      bounced = true;
    }

    if (nextY <= minY) {
      nextY = minY;
      vy = Math.abs(vy);
      bounced = true;
    } else if (nextY >= maxY) {
      nextY = maxY;
      vy = -Math.abs(vy);
      bounced = true;
    }

    if (bounced) {
      motion.angle = Math.atan2(vy, vx);
      motion.angularVelocity *= 0.35;
      scheduleNextTrackingTurn(now);
    }

    state.target.x = nextX;
    state.target.y = nextY;

    const onTarget = isPointerOnTarget();
    state.isTrackingTarget = onTarget;
    if (onTarget) {
      const stageDuration = getActiveDurationMs();
      const elapsedMs = Math.max(0, stageDuration - Math.max(0, state.endTime - now));
      state.timeOnTargetMs = Math.min(elapsedMs, state.timeOnTargetMs + dt * 1000);
    }
  }

  function startSession() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    const now = performance.now();
    const durationMs = getActiveDurationMs();
    state.phase = "playing";
    state.score = 0;
    state.shots = 0;
    state.misses = 0;
    state.firstHitTime = null;
    state.lastHitTime = null;
    state.timeOnTargetMs = 0;
    state.lives = (SCENARIO_META[state.scenario] || SCENARIO_META.standard).lives || 3;
    state.isTrackingTarget = false;
    state.target = null;
    state.targets = [];
    state.feedbacks = [];
    state.lastFrameTime = now;
    state.endTime = now + durationMs;
    updateCombo(0);
    if (!state.warmup.active) markPracticeDay();

    startOverlay.classList.add("hidden");
    warmupCountdownOverlay.classList.add("hidden");
    endOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");

    if (state.mode === "tracking") {
      initTrackingTarget(now);
    } else if (state.mode === "switching") {
      initSwitchingTargets();
    } else {
      spawnTarget(null);
    }

    updateHud(durationMs);
    updateButtons();

    state.rafId = requestAnimationFrame(loop);
  }

  function handleRestart() {
    if (state.warmup.active) {
      startWarmup();
    } else {
      startSession();
    }
  }

  function endWarmup() {
    state.phase = "ended";
    state.target = null;
    state.targets = [];
    state.isTrackingTarget = false;
    state.rafId = null;

    const flick = state.warmup.results.flicking || { score: 0, accuracy: 0 };
    const track = state.warmup.results.tracking || { timeSec: "0.0", accuracy: 0 };
    const sw = state.warmup.results.switching || {
      score: 0,
      misses: 0,
      accuracy: 0,
      avgText: "—",
    };

    endTitleEl.textContent = "Warm-up terminé";
    warmupFlickScoreEl.textContent = String(flick.score);
    warmupFlickDetailEl.textContent = `Précision : ${flick.accuracy}%`;
    warmupTrackingScoreEl.textContent = `${track.timeSec}s`;
    warmupTrackingDetailEl.textContent = `Précision : ${track.accuracy}%`;
    warmupSwitchingScoreEl.textContent = String(sw.score);
    warmupSwitchingDetailEl.textContent = `Précision : ${sw.accuracy}% · ${sw.avgText}`;

    flickResultsEl.classList.add("hidden");
    trackingResultsEl.classList.add("hidden");
    switchingResultsEl.classList.add("hidden");
    warmupResultsEl.classList.remove("hidden");

    restartBtn.textContent = "Recommencer";
    warmupQuitBtn.classList.remove("hidden");

    updateHud(0);
    updateButtons();
    endOverlay.classList.remove("hidden");
    renderStartOverview();
    draw(performance.now());
  }

  function endSession() {
    if (state.warmup.active) {
      recordWarmupStageResult();
      const nextStageIndex = state.warmup.stageIndex + 1;
      if (nextStageIndex < WARMUP_SEQUENCE.length) {
        startWarmupCountdown(nextStageIndex);
      } else {
        endWarmup();
      }
      return;
    }

    updateMissionProgress();
    saveSessionHistory();
    state.phase = "ended";
    const daily = getDailyChallenge();
    if (state.mode === daily.mode && state.difficulty === daily.difficulty && state.durationMs === daily.durationMs && state.scenario === daily.scenario) {
      markPracticeDay(true);
    }
    state.target = null;
    state.targets = [];
    state.isTrackingTarget = false;
    state.rafId = null;

    endTitleEl.textContent = "Session terminée";
    warmupResultsEl.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    restartBtn.textContent = "Restart";
    warmupQuitBtn.classList.add("hidden");

    if (state.mode === "tracking") {
      const accuracy =
        Math.round((state.timeOnTargetMs / state.durationMs) * 1000) / 10;
      saveRanking(state.mode, Math.round(state.timeOnTargetMs / 100) / 10, `${accuracy}% précision`);
      finalTimeOnTargetEl.textContent = `${(state.timeOnTargetMs / 1000).toFixed(1)}s`;
      finalTrackingAccuracyEl.textContent = `${accuracy}%`;
      finalTotalDurationEl.textContent = `${(state.durationMs / 1000).toFixed(1)}s`;
      flickResultsEl.classList.add("hidden");
      switchingResultsEl.classList.add("hidden");
      trackingResultsEl.classList.remove("hidden");
    } else if (state.mode === "switching") {
      const totalShots = state.score + state.misses;
      const accuracy =
        totalShots === 0 ? 0 : Math.round((state.score / totalShots) * 1000) / 10;
      const avgText =
        state.score >= 2 && state.firstHitTime !== null && state.lastHitTime !== null
          ? `${Math.round((state.lastHitTime - state.firstHitTime) / (state.score - 1))} ms`
          : "—";

      finalSwitchingHitsEl.textContent = String(state.score);
      finalSwitchingMissesEl.textContent = String(state.misses);
      finalSwitchingAccuracyEl.textContent = `${accuracy}%`;
      finalSwitchingAvgTimeEl.textContent = avgText;
      saveRanking(state.mode, state.score, `${accuracy}% précision`);
      flickResultsEl.classList.add("hidden");
      trackingResultsEl.classList.add("hidden");
      switchingResultsEl.classList.remove("hidden");
    } else {
      const accuracy =
        state.shots === 0 ? 0 : Math.round((state.score / state.shots) * 1000) / 10;
      saveRanking(state.mode, state.score, `${accuracy}% précision`);
      finalScoreEl.textContent = String(state.score);
      finalAccuracyEl.textContent = `${accuracy}%`;
      trackingResultsEl.classList.add("hidden");
      switchingResultsEl.classList.add("hidden");
      flickResultsEl.classList.remove("hidden");
    }

    renderEndShowcase();
    updateHud(0);
    updateButtons();
    endOverlay.classList.remove("hidden");
    draw(performance.now());
  }

  function addFeedback(x, y, type, radius = TARGET_RADIUS) {
    state.feedbacks.push({
      x,
      y,
      type,
      radius,
      createdAt: performance.now(),
    });
  }

  function handleSwitchingPointerDown(event) {
    if (event.button !== 0 || state.targets.length === 0) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    state.shots += 1;

    let hitIndex = -1;
    for (let i = state.targets.length - 1; i >= 0; i -= 1) {
      const target = state.targets[i];
      if (Math.hypot(clickX - target.x, clickY - target.y) <= target.radius) {
        hitIndex = i;
        break;
      }
    }

    state.clicks.push({ x: clickX / Math.max(1, state.width), y: clickY / Math.max(1, state.height), hit: hitIndex !== -1 });
    const now = performance.now();
    if (hitIndex !== -1) {
      const [removed] = state.targets.splice(hitIndex, 1);
      state.score += 1;
      updateCombo(state.combo + 1);
      playTone(state.combo >= 5 ? "combo" : "hit");
      if (state.firstHitTime === null) {
        state.firstHitTime = now;
      }
      state.lastHitTime = now;
      addFeedback(removed.x, removed.y, "hit", removed.radius);
      scoreEl.textContent = String(state.score);
      spawnSwitchingTarget(removed);
    } else {
      state.misses += 1;
      updateCombo(0);
      playTone("miss");
      addFeedback(clickX, clickY, "miss");
    }

    draw(now);
  }

  function registerFlickMiss(x, y, automatic = false) {
    state.misses += 1;
    state.shots += automatic ? 1 : 0;
    updateCombo(0);
    playTone("miss");
    addFeedback(x, y, "miss");
    if (state.scenario === "survival") {
      state.lives = Math.max(0, state.lives - 1);
      if (state.lives <= 0) endSession();
    }
  }

  function handlePointerDown(event) {
    if (state.phase !== "playing" || event.button !== 0) {
      return;
    }

    if (state.mode === "switching") {
      handleSwitchingPointerDown(event);
      return;
    }

    if (state.mode !== "flicking" || !state.target) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    state.shots += 1;

    const now = performance.now();
    const distance = Math.hypot(clickX - state.target.x, clickY - state.target.y);
    state.clicks.push({ x: clickX / Math.max(1, state.width), y: clickY / Math.max(1, state.height), hit: distance <= state.target.radius });
    const targetReady = !state.target.armedAt || now >= state.target.armedAt;
    if (distance <= state.target.radius && targetReady && !state.target.decoy) {
      state.score += 1;
      updateCombo(state.combo + 1);
      playTone(state.combo >= 5 ? "combo" : "hit");
      addFeedback(state.target.x, state.target.y, "hit", state.target.radius);
      scoreEl.textContent = String(state.score);
      spawnTarget(state.target);
    } else {
      registerFlickMiss(clickX, clickY);
      if (state.phase === "playing" && (state.target.decoy || !targetReady)) spawnTarget(state.target);
    }

    draw(now);
  }

  function handlePointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;

    state.pointer.x = x;
    state.pointer.y = y;
    state.pointer.inside = inside;
  }

  function drawTarget(target, isHighlighted) {
    ctx.save();
    const decoy = target.decoy === true;
    const targetColor = decoy ? "#f472b6" : isHighlighted ? "#4ade80" : "#22d3ee";

    // Halo discret pour détacher nettement la cible du fond sombre
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + (isHighlighted ? 9 : 6), 0, Math.PI * 2);
    ctx.fillStyle = isHighlighted
      ? "rgba(74, 222, 128, 0.24)"
      : decoy ? "rgba(244, 114, 182, 0.18)" : "rgba(34, 211, 238, 0.14)";
    ctx.fill();

    // Cercle principal très visible
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.fillStyle = targetColor;
    ctx.fill();

    // Anneau blanc fin pour maximiser la lisibilité du contour
    ctx.lineWidth = isHighlighted ? 2.5 : 2;
    ctx.strokeStyle = decoy ? "#fbcfe8" : isHighlighted ? "#dcfce7" : "#e0f7fc";
    ctx.stroke();

    // Point central pour faciliter le micro-ajustement visuel
    ctx.beginPath();
    ctx.arc(target.x, target.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#06131a";
    ctx.fill();

    ctx.restore();
  }

  function drawFeedbacks(now) {
    state.feedbacks = state.feedbacks.filter(
      (item) => now - item.createdAt < EFFECT_DURATION_MS
    );

    for (const item of state.feedbacks) {
      const progress = (now - item.createdAt) / EFFECT_DURATION_MS;
      const alpha = 1 - progress;

      ctx.save();
      if (item.type === "hit") {
        ctx.beginPath();
        ctx.arc(
          item.x,
          item.y,
          item.radius * (1 + progress * 0.45),
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.7})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(item.x, item.y, 4 + progress * 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(248, 113, 113, ${alpha * 0.85})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, state.width, state.height);

    // Repère subtil au centre de l'arène
    const cx = state.width / 2;
    const cy = state.height / 2;
    ctx.save();
    ctx.strokeStyle = "rgba(139, 152, 174, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
    ctx.restore();

    drawFeedbacks(now);

    if (state.mode === "switching") {
      for (const target of state.targets) {
        drawTarget(target, false);
      }
    } else if (state.target) {
      drawTarget(state.target, state.mode === "tracking" && state.isTrackingTarget);
    }

    if (state.phase === "playing" && state.pointer.inside) {
      drawCrosshair(ctx, state.pointer.x, state.pointer.y, state.crosshair);
    }
  }

  function loop(now) {
    if (state.phase === "countdown") {
      const remaining = Math.max(0, state.warmup.countdownEndTime - now);
      if (remaining <= 0) {
        state.mode = WARMUP_SEQUENCE[state.warmup.stageIndex];
        updateModeCopy();
        startSession();
        return;
      }

      countdownNumberEl.textContent = String(Math.ceil(remaining / 1000));
      state.rafId = requestAnimationFrame(loop);
      return;
    }

    if (state.phase !== "playing") {
      return;
    }

    if (state.mode === "tracking") {
      updateTracking(now);
    }

    if (state.mode === "flicking" && state.target?.expiresAt && now >= state.target.expiresAt) {
      const expired = state.target;
      registerFlickMiss(expired.x, expired.y, true);
      if (state.phase === "playing") spawnTarget(expired);
    }

    state.lastFrameTime = now;

    const remaining = Math.max(0, state.endTime - now);
    updateHud(remaining);
    draw(now);

    if (remaining <= 0) {
      endSession();
      return;
    }

    state.rafId = requestAnimationFrame(loop);
  }

  startBtn.addEventListener("click", startSession);
  warmupBtn.addEventListener("click", startWarmup);
  restartBtn.addEventListener("click", handleRestart);
  hudStartBtn.addEventListener("click", startSession);
  hudRestartBtn.addEventListener("click", handleRestart);
  countdownQuitBtn.addEventListener("click", quitWarmup);
  warmupQuitBtn.addEventListener("click", quitWarmup);

  modeFlickingBtn.addEventListener("click", () => selectGameMode("flicking"));
  modeTrackingBtn.addEventListener("click", () => selectGameMode("tracking"));
  modeSwitchingBtn.addEventListener("click", () => selectGameMode("switching"));
  modeReflexBtn.addEventListener("click", () => selectGameMode("reflex"));
  modeSurvivalBtn.addEventListener("click", () => selectGameMode("survival"));

  for (const btn of difficultyBtns) {
    btn.addEventListener("click", () => setDifficulty(btn.dataset.difficulty));
  }
  for (const btn of scenarioBtns) {
    btn.addEventListener("click", () => setScenario(btn.dataset.scenario));
  }
  scenarioSelect.addEventListener("change", (event) => setScenario(event.target.value));

  settingsBtn.addEventListener("click", openSettings);
  customScenarioSaveBtn.addEventListener("click", saveCustomScenario);
  customScenarioListEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-custom-index]");
    if (!button) return;
    const scenario = readCustomScenarios()[Number(button.dataset.customIndex)];
    if (!scenario) return;
    customScenarioModeInput.value = scenario.config.mode;
    customScenarioDurationInput.value = String(scenario.config.durationMs / 1000);
    customScenarioDecoysInput.checked = Boolean(scenario.config.decoys);
    customScenarioSurvivalInput.checked = Boolean(scenario.config.survival);
    setMode(scenario.config.mode);
    state.durationMs = scenario.config.durationMs;
    updateHud(state.durationMs);
  });
  settingsCloseBtn.addEventListener("click", closeSettings);
  pauseBtn.addEventListener("click", () => { if (state.phase === "paused") resumeSession(); else pauseSession(); });
  resumeBtn.addEventListener("click", resumeSession);
  statsBtn.addEventListener("click", openStats);
  statsCloseBtn.addEventListener("click", closeStats);
  statsOverlay.addEventListener("click", (event) => { if (event.target === statsOverlay) closeStats(); });
  statsClearBtn.addEventListener("click", () => { try { localStorage.removeItem(HISTORY_STORAGE_KEY); } catch {} renderStats(); renderProgressChart([]); });
  dailyChallengeBtn.addEventListener("click", applyDailyChallenge);
  rankingBtn.addEventListener("click", openRankings);
  rankingCloseBtn.addEventListener("click", closeRankings);
  rankingOverlay.addEventListener("click", (event) => { if (event.target === rankingOverlay) closeRankings(); });
  rankingResetBtn.addEventListener("click", () => { localStorage.removeItem(RANKING_STORAGE_KEY); renderRankings(); });
  rankingTabs.forEach((tab) => tab.addEventListener("click", () => { rankingMode = tab.dataset.rankingMode; renderRankings(); }));
  rankingDifficultyInput.addEventListener("change", renderRankings);
  rankingScenarioInput.addEventListener("change", renderRankings);
  rankingSeasonInput.addEventListener("change", renderRankings);
  rankingDurationInput.addEventListener("change", renderRankings);
  accountBtn.addEventListener("click", openAccount);
  profileShareBtn.addEventListener("click", async () => {
    const account = window.accountService.getCurrentAccount();
    const link = `${location.origin}${location.pathname}?profile=${encodeURIComponent(account.id)}`;
    try { await navigator.clipboard.writeText(link); profileShareBtn.textContent = "Lien copié"; setTimeout(() => { profileShareBtn.textContent = "Copier le lien"; }, 1400); } catch { accountFeedback.textContent = link; }
  });
  accountCloseBtn.addEventListener("click", closeAccount);
  accountOverlay.addEventListener("click", (event) => { if (event.target === accountOverlay) closeAccount(); });
  document.getElementById("signup-form").addEventListener("submit", async (event) => {
    event.preventDefault(); accountFeedback.textContent = "";
    try { await window.accountService.signUp({ displayName: document.getElementById("signup-name").value, email: document.getElementById("signup-email").value, password: document.getElementById("signup-password").value }); renderAccount(); }
    catch (error) { accountFeedback.textContent = error.message; }
  });
  document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault(); accountFeedback.textContent = "";
    try { await window.accountService.signIn({ email: document.getElementById("login-email").value, password: document.getElementById("login-password").value }); renderAccount(); }
    catch (error) { accountFeedback.textContent = error.message; }
  });
  document.getElementById("logout-btn").addEventListener("click", () => { window.accountService.signOut(); renderAccount(); });
  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const profile = { displayName: profileDisplayNameInput.value.trim(), region: profileRegionInput.value, avatar: profileAvatarSelect.value };
      let result = profile;
      if (location.protocol === "http:" || location.protocol === "https:") result = await window.accountService.apiRequest("/profile", { method: "PATCH", body: JSON.stringify(profile) });
      window.accountService.updateCurrentAccount(result);
      renderAccount();
      accountFeedback.style.color = "#67e8f9";
      accountFeedback.textContent = "Profil enregistré.";
    } catch (error) { accountFeedback.style.color = "#f87171"; accountFeedback.textContent = error.message; }
  });
  friendSearchBtn.addEventListener("click", searchFriends);
  friendSearchInput.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); searchFriends(); } });
  friendSearchResultsEl.addEventListener("click", async (event) => {
    const compareButton = event.target.closest(".friend-compare-btn");
    if (compareButton) {
      try {
        const result = await window.accountService.apiRequest(`/profiles/${encodeURIComponent(compareButton.dataset.id)}`);
        friendCompareEl.classList.remove("hidden");
        friendCompareEl.innerHTML = `<strong>${escapeHtml(result.profile.displayName)}</strong><span>${escapeHtml(result.profile.region || "EU")} · ${result.stats.length} modes joués</span>${result.stats.map((stat) => `<small>${escapeHtml(MODE_META[stat.mode]?.label || stat.mode)} · meilleur ${escapeHtml(stat.best)} · ${Number(stat.accuracy || 0).toFixed(1)}%</small>`).join("")}`;
      } catch (error) { accountFeedback.textContent = error.message; }
      return;
    }
    const button = event.target.closest(".friend-invite-btn");
    if (!button) return;
    try { await window.accountService.apiRequest("/friends/request", { method: "POST", body: JSON.stringify({ userId: button.dataset.id }) }); button.textContent = "Envoyée"; button.disabled = true; }
    catch (error) { accountFeedback.style.color = "#f87171"; accountFeedback.textContent = error.message; }
  });
  friendsListEl.addEventListener("click", async (event) => {
    const button = event.target.closest(".friend-respond-btn");
    if (!button) return;
    try { await window.accountService.apiRequest("/friends/respond", { method: "POST", body: JSON.stringify({ friendshipId: button.dataset.id, accept: true }) }); renderFriends(); }
    catch (error) { accountFeedback.style.color = "#f87171"; accountFeedback.textContent = error.message; }
  });
  crosshairResetBtn.addEventListener("click", resetCrosshairSettings);
  renderCustomScenarios();
  settingsOverlay.addEventListener("click", (event) => {
    if (event.target === settingsOverlay) {
      closeSettings();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !settingsOverlay.classList.contains("hidden")) {
      closeSettings();
    }
    if (event.key === "Escape" && !rankingOverlay.classList.contains("hidden")) closeRankings();
    if (event.key === "Escape" && !accountOverlay.classList.contains("hidden")) closeAccount();
    if (event.key === "Escape" && !statsOverlay.classList.contains("hidden")) closeStats();
    if (event.code === "Space" && (state.phase === "playing" || state.phase === "paused") && document.activeElement?.tagName !== "SELECT") {
      event.preventDefault();
      if (state.phase === "paused") resumeSession(); else pauseSession();
    } else if (event.code === "Space" && state.phase === "idle" && document.activeElement?.tagName !== "SELECT") {
      event.preventDefault();
      startSession();
    }
    if (event.key.toLowerCase() === "r" && state.phase === "ended") handleRestart();
  });

  crosshairColorInput.addEventListener("input", (event) => {
    updateCrosshairSetting({ color: event.target.value.toLowerCase() });
  });
  crosshairSizeInput.addEventListener("input", (event) => {
    updateCrosshairSetting({ size: clampNumber(event.target.value, 2, 24, DEFAULT_CROSSHAIR.size) });
  });
  crosshairThicknessInput.addEventListener("input", (event) => {
    updateCrosshairSetting({
      thickness: clampNumber(event.target.value, 1, 8, DEFAULT_CROSSHAIR.thickness),
    });
  });
  crosshairGapInput.addEventListener("input", (event) => {
    updateCrosshairSetting({ gap: clampNumber(event.target.value, 0, 20, DEFAULT_CROSSHAIR.gap) });
  });
  crosshairOutlineInput.addEventListener("change", (event) => {
    updateCrosshairSetting({ outline: Boolean(event.target.checked) });
  });
  crosshairHideCursorInput.addEventListener("change", (event) => {
    updateCrosshairSetting({ hideSystemCursor: Boolean(event.target.checked) });
  });
  soundEnabledInput.addEventListener("change", (event) => {
    state.soundEnabled = Boolean(event.target.checked);
    savePreferences();
    if (state.soundEnabled) playTone("hit");
  });
  reducedMotionInput.addEventListener("change", (event) => {
    state.reducedMotion = Boolean(event.target.checked);
    document.documentElement.classList.toggle("reduced-motion", state.reducedMotion);
    savePreferences();
  });
  targetScaleInput.addEventListener("input", (event) => {
    state.targetScale = clampNumber(event.target.value, 70, 130, 100);
    targetScaleValueEl.textContent = `${state.targetScale}%`;
    savePreferences();
    draw(performance.now());
  });
  speedScaleInput.addEventListener("input", (event) => {
    state.speedScale = clampNumber(event.target.value, 70, 140, 100);
    speedScaleValueEl.textContent = `${state.speedScale}%`;
    savePreferences();
  });
  themeSelect.addEventListener("change", (event) => {
    state.theme = ["midnight", "synthwave", "ember"].includes(event.target.value) ? event.target.value : "midnight";
    document.documentElement.dataset.theme = state.theme;
    savePreferences();
  });
  trainingDurationInput.addEventListener("change", (event) => {
    if (state.phase === "playing" || state.phase === "countdown" || state.phase === "paused") {
      event.target.value = String(state.durationMs / 1000);
      return;
    }
    state.durationMs = Number(event.target.value) * 1000;
    startDurationInput.value = event.target.value;
    updateHud(state.durationMs);
    renderStartOverview();
  });
  startDurationInput.addEventListener("change", (event) => {
    if (state.phase === "playing" || state.phase === "countdown" || state.phase === "paused") {
      event.target.value = String(state.durationMs / 1000);
      return;
    }
    state.durationMs = Number(event.target.value) * 1000;
    trainingDurationInput.value = event.target.value;
    updateHud(state.durationMs);
    renderStartOverview();
  });

  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointerleave", () => {
    state.pointer.inside = false;
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  document.addEventListener("pointermove", handlePointerMove);

  window.addEventListener("resize", () => {
    resizeCanvas();
    if (!settingsOverlay.classList.contains("hidden")) {
      renderCrosshairPreview();
    }
  });

  syncCrosshairUI();
  soundEnabledInput.checked = state.soundEnabled;
  reducedMotionInput.checked = state.reducedMotion;
  targetScaleInput.value = String(state.targetScale);
  targetScaleValueEl.textContent = `${state.targetScale}%`;
  speedScaleInput.value = String(state.speedScale);
  speedScaleValueEl.textContent = `${state.speedScale}%`;
  themeSelect.value = state.theme;
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.classList.toggle("reduced-motion", state.reducedMotion);
  updateDifficultyUI();
  updateScenarioUI();
  updateModeCopy();
  updateButtons();
  updateHud(state.durationMs);
  renderStartOverview();
  resizeCanvas();
})();
