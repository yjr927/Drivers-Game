(() => {
  "use strict";

  const CONFIG = {
    canvasWidth: 920,
    canvasHeight: 560,
    tileSize: 40,
    dayStartMin: 6 * 60,
    dayEndMin: 22 * 60,
    minutesPerSecond: 8,
    baseMovementCost: 0.34,
    baseMoveInterval: 0.11,
    startCapital: 120,
    switchCooldownMin: 38,
    visibilityPenaltyMin: 85,
    rideSpawnIntervalSec: 1.35,
    aiTickSec: 1.2,
    eventIntervalMin: [18, 36],
    maxRidesOnMap: 44,
    daySampleEveryMin: 20,
    dayDurationSec: 90,
  };

  const PLATFORM_META = {
    uber: {
      name: "Uber",
      color: "#101010",
      marker: "#161616",
      demandBias: 1.18,
      payoutBase: 1.02,
      competitionBias: 1.2,
    },
    lyft: {
      name: "Lyft",
      color: "#ff4fbe",
      marker: "#ff4fbe",
      demandBias: 1,
      payoutBase: 1,
      competitionBias: 1,
    },
    taxi: {
      name: "Taxi",
      color: "#ffc928",
      marker: "#ffc928",
      demandBias: 0.88,
      payoutBase: 0.95,
      competitionBias: 0.72,
    },
  };

  const HOTSPOTS = [
    { name: "Midtown", x: 10, y: 3, radius: 1.45, profile: { uber: 1.15, lyft: 1.03, taxi: 1.1 } },
    { name: "Times Square", x: 7, y: 4, radius: 1.5, profile: { uber: 1.22, lyft: 1.05, taxi: 1.1 } },
    { name: "Penn Station", x: 7, y: 7, radius: 1.45, profile: { uber: 1.02, lyft: 1.0, taxi: 1.2 } },
    { name: "Cinema District", x: 12, y: 6, radius: 1.5, profile: { uber: 1.08, lyft: 1.15, taxi: 0.92 } },
    { name: "Brooklyn Nightlife", x: 9, y: 11, radius: 1.9, profile: { uber: 1.0, lyft: 1.24, taxi: 0.88 } },
    { name: "JFK Airport", x: 18, y: 11, radius: 2.0, profile: { uber: 1.16, lyft: 1.12, taxi: 1.14 } },
    { name: "Statue of Liberty", x: 4, y: 9, radius: 1.5, profile: { uber: 0.95, lyft: 0.98, taxi: 1.08 } },
  ];

  const HOTSPOT_SCENE = {
    "Midtown": { offsetX: 0, offsetY: 0, maxH: 82 },
    "Times Square": { offsetX: 0, offsetY: 0, maxH: 86 },
    "Penn Station": { offsetX: 0, offsetY: 0, maxH: 84 },
    "Cinema District": { offsetX: 0, offsetY: 0, maxH: 86 },
    "Brooklyn Nightlife": { offsetX: 0, offsetY: 0, maxH: 92 },
    "JFK Airport": { offsetX: 0, offsetY: 0, maxH: 102 },
    "Statue of Liberty": { offsetX: 0, offsetY: 0, maxH: 84 },
  };

  const ROAD_SEGMENTS = [
    { id: "manhattan-ave-w", name: "Manhattan 8th Ave", x1: 338, y1: 20, x2: 338, y2: 292, w: 26, laneDash: [10, 12] },
    { id: "manhattan-ave-c", name: "Manhattan 6th Ave", x1: 380, y1: 20, x2: 380, y2: 308, w: 24, laneDash: [10, 12] },
    { id: "manhattan-ave-e", name: "Manhattan Broadway", x1: 422, y1: 30, x2: 422, y2: 328, w: 24, laneDash: [10, 12] },
    { id: "midtown-cross-w", name: "Midtown 42nd St", x1: 296, y1: 178, x2: 542, y2: 178, w: 30, laneDash: [12, 12] },
    { id: "midtown-cross-e", name: "Midtown 34th St", x1: 280, y1: 234, x2: 560, y2: 234, w: 28, laneDash: [12, 12] },
    { id: "bk-queens-n", name: "Brooklyn-Queens Artery North", x1: 188, y1: 360, x2: 790, y2: 360, w: 32, laneDash: [14, 12] },
    { id: "bk-queens-s", name: "Brooklyn-Queens Artery South", x1: 170, y1: 418, x2: 804, y2: 418, w: 30, laneDash: [14, 12] },
    { id: "queens-link-1", name: "Queens Connector West", x1: 458, y1: 282, x2: 560, y2: 350, w: 18, laneDash: [10, 10] },
    { id: "queens-link-2", name: "Queens Connector Central", x1: 560, y1: 350, x2: 710, y2: 408, w: 20, laneDash: [10, 10] },
    { id: "jfk-link", name: "JFK Airport Connector", x1: 702, y1: 408, x2: 842, y2: 490, w: 22, laneDash: [10, 10] },
    { id: "liberty-link", name: "Liberty Island Access", x1: 238, y1: 308, x2: 320, y2: 308, w: 16, laneDash: [8, 10] },
  ];

  const AI_NAMES = ["Alex", "Maya", "Jordan"];

  const WEATHER_OPTIONS = [
    { text: "Heavy rain increases ride demand.", demand: { uber: 0.15, lyft: 0.12, taxi: 0.16 }, speedPenalty: 0.18 },
    { text: "Clear skies keep demand normal.", demand: { uber: 0.0, lyft: 0.0, taxi: 0.0 }, speedPenalty: 0.0 },
    { text: "Windy evening likely around bridges.", demand: { uber: 0.05, lyft: 0.05, taxi: 0.04 }, speedPenalty: 0.08 },
  ];

  const TRAFFIC_OPTIONS = [
    { text: "Midtown traffic congestion expected.", moveCost: 0.14, speedPenalty: 0.08, midtownPenalty: true },
    { text: "Traffic signals synchronized for smoother flow.", moveCost: -0.05, speedPenalty: -0.05, midtownPenalty: false },
    { text: "Balanced traffic with minor bottlenecks.", moveCost: 0.04, speedPenalty: 0.02, midtownPenalty: false },
  ];

  const POLICY_OPTIONS = [
    {
      text: "NYC implements a driver minimum pay rule today.",
      payout: { uber: 0.09, lyft: 0.08, taxi: 0.05 },
      supply: { uber: 0.07, lyft: 0.06, taxi: 0.03 },
    },
    {
      text: "Congestion charge activated in Midtown.",
      moveCost: 0.23,
      midtownPenalty: true,
    },
    {
      text: "Airport pickup fee reduced for licensed operators.",
      hotspotBoost: { "JFK Airport": 0.2 },
      payout: { taxi: 0.08 },
    },
    {
      text: "Transit reliability upgrades lower casual ride demand near Penn.",
      hotspotBoost: { "Penn Station": -0.16 },
      demand: { uber: -0.05, lyft: -0.04, taxi: -0.03 },
    },
  ];

  const PROMO_OPTIONS = [
    {
      text: "Uber launches a 20% rider discount.",
      demand: { uber: 0.2 },
      payout: { uber: -0.05 },
    },
    {
      text: "Lyft increases driver bonuses.",
      payout: { lyft: 0.18 },
      demand: { lyft: 0.07 },
    },
    {
      text: "Taxi loyalty cards push repeat commuter trips.",
      demand: { taxi: 0.1 },
      payout: { taxi: 0.04 },
    },
    {
      text: "No major promotional spending announced.",
    },
  ];

  const TAXI_UPDATES = [
    { text: "Taxi demand rises near JFK Airport.", hotspotBoost: { "JFK Airport": 0.12 }, demand: { taxi: 0.08 } },
    { text: "Subway spillover supports yellow cab demand in transit hubs.", hotspotBoost: { "Penn Station": 0.14 }, demand: { taxi: 0.12 } },
    { text: "Taxi fleet maintenance day slightly lowers cab supply.", supply: { taxi: -0.08 } },
  ];

  const dom = {
    gameShell: document.getElementById("gameShell"),
    dayLabel: document.getElementById("dayLabel"),
    countdownLabel: document.getElementById("countdownLabel"),
    timeLabel: document.getElementById("timeLabel"),
    capitalLabel: document.getElementById("capitalLabel"),
    netLabel: document.getElementById("netLabel"),
    marketMetrics: document.getElementById("marketMetrics"),
    currentPlatformLabel: document.getElementById("currentPlatformLabel"),
    switchPlatformBtn: document.getElementById("switchPlatformBtn"),
    switchCooldownLabel: document.getElementById("switchCooldownLabel"),
    leaderboard: document.getElementById("leaderboard"),
    notifications: document.getElementById("notifications"),
    phaseStatus: document.getElementById("phaseStatus"),
    eventToast: document.getElementById("eventToast"),
    newsCard: document.getElementById("newsCard"),
    platformCard: document.getElementById("platformCard"),
    controlsCard: document.getElementById("controlsCard"),
    analyticsCard: document.getElementById("analyticsCard"),
    newsOverlay: document.getElementById("newsOverlay"),
    platformOverlay: document.getElementById("platformOverlay"),
    controlsOverlay: document.getElementById("controlsOverlay"),
    analyticsOverlay: document.getElementById("analyticsOverlay"),
    newsFeed: document.getElementById("newsFeed"),
    continueFromNews: document.getElementById("continueFromNews"),
    startDrivingBtn: document.getElementById("startDrivingBtn"),
    nextDayBtn: document.getElementById("nextDayBtn"),
    analyticsSummary: document.getElementById("analyticsSummary"),
    finalRank: document.getElementById("finalRank"),
    finalEarnings: document.getElementById("finalEarnings"),
    finalRides: document.getElementById("finalRides"),
    finalCosts: document.getElementById("finalCosts"),
    finalProfit: document.getElementById("finalProfit"),
    platformUsedMost: document.getElementById("platformUsedMost"),
    bestPlatform: document.getElementById("bestPlatform"),
    economicExplanation: document.getElementById("economicExplanation"),
    demandChart: document.getElementById("demandChart"),
    supplyChart: document.getElementById("supplyChart"),
    shareChart: document.getElementById("shareChart"),
    editionRibbon: document.getElementById("editionRibbon"),
    newsEditionTag: document.getElementById("newsEditionTag"),
    analyticsEditionTag: document.getElementById("analyticsEditionTag"),
    leftSidebar: document.getElementById("leftSidebar"),
    rightSidebar: document.getElementById("rightSidebar"),
    leftSidebarToggle: document.getElementById("leftSidebarToggle"),
    rightSidebarToggle: document.getElementById("rightSidebarToggle"),
    leftMenuToggle: document.getElementById("leftMenuToggle"),
    rightMenuToggle: document.getElementById("rightMenuToggle"),
    centerPopup: document.getElementById("centerPopup"),
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  function loadSprite(fileName) {
    const img = new Image();
    img.src = encodeURI(fileName);
    return img;
  }

  const SPRITES = {
    cars: {
      uber: loadSprite("UberCar Final.png"),
      lyft: loadSprite("LyftCar.png"),
      taxi: loadSprite("TaxiCar.png"),
    },
    passengers: [
      loadSprite("PassengerMale.png"),
      loadSprite("PassengerFemale.png"),
    ],
    hotspots: {
      "Midtown": loadSprite("Midtown.png"),
      "Times Square": loadSprite("TimeSquare.png"),
      "Brooklyn Nightlife": loadSprite("Brooklyn.png"),
      "JFK Airport": loadSprite("airport.png"),
      "Penn Station": loadSprite("Penn station.png"),
      "Cinema District": loadSprite("Cinema.png"),
      "Statue of Liberty": loadSprite("Status of liberty.png"),
    },
  };

  const state = {
    phase: "news",
    day: 1,
    timeMin: CONFIG.dayStartMin,
    platform: "uber",
    capital: CONFIG.startCapital,
    earnings: 0,
    costs: 0,
    ridesCompleted: 0,
    totalRideRevenue: 0,
    platformUsage: { uber: 0, lyft: 0, taxi: 0 },
    ridesByPlatformServed: { uber: 0, lyft: 0, taxi: 0 },
    currentRide: null,
    rideRequests: [],
    notifications: [],
    floaters: [],
    aiDrivers: [],
    keys: new Set(),
    movementCooldown: 0,
    spawnCooldown: CONFIG.rideSpawnIntervalSec,
    aiCooldown: CONFIG.aiTickSec,
    eventCooldown: 25,
    sampleCooldown: 0,
    rank: 4,
    previousRank: 4,
    endReason: "",
    hideRideChance: 0,
    switchCooldownMin: 0,
    switchLockMin: 0,
    postSwitchCostPenalty: 0,
    market: null,
    activeEffects: [],
    marketHistory: {
      time: [],
      demand: [],
      supply: [],
    },
    marketShare: { uber: 0, lyft: 0, taxi: 0 },
    facing: "up",
    notificationGapSec: 4.8,
    lastNotificationAtSec: -99,
    dayRemainingSec: CONFIG.dayDurationSec,
    dayElapsedSec: 0,
    dailyCongestion: null,
    lastCongestionBlockNoticeSec: -99,
    marketAlertCooldownSec: 20,
  };

  const player = {
    x: 10,
    y: 9,
  };

  function createMarketBaseline() {
    return {
      demand: { uber: 1.02, lyft: 0.95, taxi: 0.9 },
      supply: { uber: 1.08, lyft: 0.92, taxi: 0.87 },
      payout: { uber: 1.0, lyft: 1.0, taxi: 1.0 },
      moveCostDelta: 0,
      speedPenalty: 0,
      midtownPenalty: false,
      hotspotBoost: {},
      weatherText: "",
      trafficText: "",
      policyText: "",
      promoText: "",
      taxiText: "",
    };
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function chooseRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function planDailyCongestion() {
    const road = chooseRandom(ROAD_SEGMENTS);
    const startSec = 40;
    const durationSec = 30;
    return {
      roadId: road.id,
      roadName: road.name,
      startSec,
      durationSec,
      announced: false,
    };
  }

  function addValues(target, patch) {
    if (!patch) return;
    for (const [key, value] of Object.entries(patch)) {
      target[key] = (target[key] ?? 0) + value;
    }
  }

  function mergeHotspotBoost(target, patch) {
    if (!patch) return;
    for (const [name, value] of Object.entries(patch)) {
      target[name] = (target[name] ?? 0) + value;
    }
  }

  function applyMarketEffect(effect) {
    addValues(state.market.demand, effect.demand);
    addValues(state.market.supply, effect.supply);
    addValues(state.market.payout, effect.payout);
    if (effect.moveCost) state.market.moveCostDelta += effect.moveCost;
    if (effect.speedPenalty) state.market.speedPenalty += effect.speedPenalty;
    if (effect.midtownPenalty) state.market.midtownPenalty = true;
    mergeHotspotBoost(state.market.hotspotBoost, effect.hotspotBoost);
  }

  function startNewDay(carryCapital = true) {
    state.phase = "news";
    state.timeMin = CONFIG.dayStartMin;
    state.dayRemainingSec = CONFIG.dayDurationSec;
    state.dayElapsedSec = 0;
    state.marketAlertCooldownSec = 20;
    state.dailyCongestion = planDailyCongestion();
    state.earnings = 0;
    state.costs = 0;
    state.ridesCompleted = 0;
    state.totalRideRevenue = 0;
    state.platformUsage = { uber: 0, lyft: 0, taxi: 0 };
    state.ridesByPlatformServed = { uber: 0, lyft: 0, taxi: 0 };
    state.currentRide = null;
    state.rideRequests = [];
    state.floaters = [];
    state.marketShare = { uber: 0, lyft: 0, taxi: 0 };
    state.activeEffects = [];
    state.spawnCooldown = CONFIG.rideSpawnIntervalSec;
    state.aiCooldown = CONFIG.aiTickSec;
    state.sampleCooldown = 0;
    state.eventCooldown = randomBetween(CONFIG.eventIntervalMin[0], CONFIG.eventIntervalMin[1]);
    state.rank = 4;
    state.previousRank = 4;
    state.switchCooldownMin = 0;
    state.switchLockMin = 0;
    state.postSwitchCostPenalty = 0;
    state.hideRideChance = 0;
    state.endReason = "";
    centerPopupTimer = 0;
    dom.centerPopup.classList.add("hidden");
    player.x = 10;
    player.y = 9;

    if (!carryCapital || state.capital <= 0) {
      state.capital = CONFIG.startCapital;
    }

    initializeAIDrivers();
    generateMorningBriefing();
    renderNews();
    setOverlay("news");
    updateHUD();
    renderNotifications(true);
    pushNotification("Morning briefing ready. Review policy, weather, and promotions before choosing.", true);
  }

  function initializeAIDrivers() {
    state.aiDrivers = AI_NAMES.map((name, idx) => {
      const platform = idx === 0 ? "uber" : idx === 1 ? "lyft" : "taxi";
      return {
        name,
        platform,
        earnings: 0,
        rides: 0,
        hotspot: HOTSPOTS[idx % HOTSPOTS.length].name,
      };
    });
  }

  function generateMorningBriefing() {
    state.market = createMarketBaseline();

    const policyA = chooseRandom(POLICY_OPTIONS);
    let policyB = chooseRandom(POLICY_OPTIONS);
    if (policyB.text === policyA.text) {
      policyB = chooseRandom(POLICY_OPTIONS.filter((p) => p.text !== policyA.text));
    }
    const weather = chooseRandom(WEATHER_OPTIONS);
    const traffic = chooseRandom(TRAFFIC_OPTIONS);
    const promo = chooseRandom(PROMO_OPTIONS);
    const taxiUpdate = chooseRandom(TAXI_UPDATES);

    applyMarketEffect(policyA);
    applyMarketEffect(policyB);
    applyMarketEffect(weather);
    applyMarketEffect(traffic);
    applyMarketEffect(promo);
    applyMarketEffect(taxiUpdate);

    state.market.policyText = `${policyA.text} | ${policyB.text}`;
    state.market.weatherText = weather.text;
    state.market.trafficText = traffic.text;
    state.market.promoText = promo.text;
    state.market.taxiText = taxiUpdate.text;

    for (const p of ["uber", "lyft", "taxi"]) {
      state.market.demand[p] = clamp(state.market.demand[p] * PLATFORM_META[p].demandBias, 0.45, 2.2);
      state.market.supply[p] = clamp(state.market.supply[p] * PLATFORM_META[p].competitionBias, 0.4, 2.4);
      state.market.payout[p] = clamp(state.market.payout[p] * PLATFORM_META[p].payoutBase, 0.72, 1.7);
    }

    const forecastDemand = ["uber", "lyft", "taxi"]
      .map((p) => `${PLATFORM_META[p].name} ${Math.round(state.market.demand[p] * 100)}%`)
      .join(" | ");

    const forecastSupply = ["uber", "lyft", "taxi"]
      .map((p) => `${PLATFORM_META[p].name} ${Math.round(state.market.supply[p] * 100)}%`)
      .join(" | ");

    // Exactly 2 government lines + 3 dynamic market lines per day.
    state.market.newsItems = [
      `Government News 1: ${policyA.text}`,
      `Government News 2: ${policyB.text}`,
      `Market Pulse: ${weather.text}`,
      `Market Pulse: ${promo.text} ${taxiUpdate.text}`,
      `Market Signal: Demand ${forecastDemand} || Supply ${forecastSupply}`,
    ];
  }

  function renderNews() {
    dom.newsFeed.innerHTML = "";
    state.market.newsItems.forEach((item, idx) => {
      const div = document.createElement("div");
      const isGov = item.startsWith("Government News");
      div.className = `news-item ${isGov ? "gov" : "market"}`;
      div.style.animationDelay = `${idx * 70}ms`;
      div.textContent = item;
      dom.newsFeed.appendChild(div);
    });
  }

  function setOverlay(type) {
    dom.newsOverlay.classList.toggle("hidden", type !== "news");
    dom.platformOverlay.classList.toggle("hidden", type !== "platform");
    dom.controlsOverlay.classList.toggle("hidden", type !== "controls");
    dom.analyticsOverlay.classList.toggle("hidden", type !== "analytics");

    if (type === "news") replayUnfold(dom.newsCard);
    if (type === "platform") replayUnfold(dom.platformCard);
    if (type === "controls") replayUnfold(dom.controlsCard);
    if (type === "analytics") replayUnfold(dom.analyticsCard);
  }

  function replayUnfold(card) {
    if (!card) return;
    card.classList.remove("play-unfold");
    void card.offsetWidth;
    card.classList.add("play-unfold");
  }

  function formatMoney(num) {
    const sign = num >= 0 ? "" : "-";
    return `${sign}$${Math.abs(num).toFixed(2)}`;
  }

  function formatClock(minutesTotal) {
    const hr = Math.floor(minutesTotal / 60);
    const min = Math.floor(minutesTotal % 60);
    return `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }

  function platformDisplay(name) {
    return PLATFORM_META[name].name;
  }

  function editionLabel() {
    const hr = state.timeMin / 60;
    if (state.phase === "news" || hr < 12) return "Morning Edition";
    if (hr < 18) return "Afternoon Street Extra";
    return "Evening Edition";
  }

  function updateHUD() {
    dom.dayLabel.textContent = String(state.day);
    dom.timeLabel.textContent = formatClock(state.timeMin);
    const countdownSec = Math.max(0, Math.ceil(state.dayRemainingSec));
    const mm = String(Math.floor(countdownSec / 60)).padStart(2, "0");
    const ss = String(countdownSec % 60).padStart(2, "0");
    dom.countdownLabel.textContent = `${mm}:${ss}`;
    dom.capitalLabel.textContent = formatMoney(state.capital);
    dom.netLabel.textContent = formatMoney(state.earnings - state.costs);
    dom.currentPlatformLabel.textContent = platformDisplay(state.platform);
    dom.gameShell.dataset.theme = state.platform;
    dom.editionRibbon.textContent = `${editionLabel()} | New York Morning Time`;
    dom.newsEditionTag.textContent = `DAY ${state.day} | NEW YORK MORNING TIME`;
    dom.analyticsEditionTag.textContent = `DAY ${state.day} | NEW YORK NIGHT TIME`;

    if (state.switchCooldownMin > 0) {
      dom.switchCooldownLabel.textContent = `Switch cooldown: ${Math.ceil(state.switchCooldownMin)} min | no ride matching`; 
    } else if (state.hideRideChance > 0) {
      dom.switchCooldownLabel.textContent = `Ride visibility penalty: ${Math.round(state.hideRideChance * 100)}%`; 
    } else {
      dom.switchCooldownLabel.textContent = "No cooldown";
    }

    const demandView = ["uber", "lyft", "taxi"]
      .map((p) => `${platformDisplay(p)} ${Math.round(getEffectiveDemand(p) * 100)}%`)
      .join(" | ");

    const supplyView = ["uber", "lyft", "taxi"]
      .map((p) => `${platformDisplay(p)} ${Math.round(getEffectiveSupply(p) * 100)}%`)
      .join(" | ");

    const payoutView = ["uber", "lyft", "taxi"]
      .map((p) => `${platformDisplay(p)} x${getEffectivePayout(p).toFixed(2)}`)
      .join(" | ");

    const hotspotHint = bestHotspotForPlatform(state.platform);

    dom.marketMetrics.innerHTML = `
      <div class="metric-row"><span>Demand</span><strong>${demandView}</strong></div>
      <div class="metric-row"><span>Driver Supply</span><strong>${supplyView}</strong></div>
      <div class="metric-row"><span>Payout Multipliers</span><strong>${payoutView}</strong></div>
      <div class="metric-row"><span>Top Zone Now</span><strong>${hotspotHint}</strong></div>
      <div class="metric-row"><span>Movement Cost / Tile</span><strong>${formatMoney(currentMoveCost())}</strong></div>
    `;

    dom.phaseStatus.textContent = state.phase === "driving"
      ? state.currentRide
        ? `Passenger onboard. Deliver to ${state.currentRide.destinationName}.`
        : "Scanning for matching rides."
      : state.phase === "instructions"
      ? "Driver briefing open. Press Start Driving when ready."
      : state.phase === "ended"
      ? "Day closed. Review analytics."
      : "Awaiting platform selection...";
  }

  function getActiveEffectMultiplier(type, platform) {
    let sum = 0;
    for (const effect of state.activeEffects) {
      if (effect[type]) {
        sum += effect[type][platform] || 0;
      }
    }
    return sum;
  }

  function getActiveScalar(type) {
    let sum = 0;
    for (const effect of state.activeEffects) {
      if (effect[type]) sum += effect[type];
    }
    return sum;
  }

  function getEffectiveDemand(platform) {
    return clamp(state.market.demand[platform] + getActiveEffectMultiplier("demand", platform), 0.35, 2.8);
  }

  function getEffectiveSupply(platform) {
    return clamp(state.market.supply[platform] + getActiveEffectMultiplier("supply", platform), 0.3, 2.8);
  }

  function getEffectivePayout(platform) {
    return clamp(state.market.payout[platform] + getActiveEffectMultiplier("payout", platform), 0.6, 2.2);
  }

  function getHotspotBoost(name) {
    const base = state.market.hotspotBoost[name] || 0;
    let eventBoost = 0;
    for (const effect of state.activeEffects) {
      if (effect.hotspotBoost && effect.hotspotBoost[name]) eventBoost += effect.hotspotBoost[name];
    }
    return base + eventBoost;
  }

  function inMidtown(x, y) {
    const m = HOTSPOTS.find((h) => h.name === "Midtown");
    return Math.hypot(x - m.x, y - m.y) <= m.radius;
  }

  function currentMoveCost() {
    const dynamicDelta = state.market.moveCostDelta + getActiveScalar("moveCost");
    const switchPenalty = state.postSwitchCostPenalty;
    let value = CONFIG.baseMovementCost + dynamicDelta + switchPenalty;
    if (state.market.midtownPenalty && inMidtown(player.x, player.y)) {
      value += 0.24;
    }
    return clamp(value, 0.12, 2.2);
  }

  function currentMoveInterval() {
    const speed = state.market.speedPenalty + getActiveScalar("speedPenalty");
    return clamp(CONFIG.baseMoveInterval * (1 + speed), 0.075, 0.36);
  }

  function bestHotspotForPlatform(platform) {
    let best = HOTSPOTS[0];
    let bestScore = -Infinity;
    for (const hotspot of HOTSPOTS) {
      const score = hotspot.profile[platform] + getHotspotBoost(hotspot.name);
      if (score > bestScore) {
        bestScore = score;
        best = hotspot;
      }
    }
    return best.name;
  }

  function nowSec() {
    return performance.now() / 1000;
  }

  function pushNotification(text, force = false) {
    const t = nowSec();
    if (!force && t - state.lastNotificationAtSec < state.notificationGapSec) {
      return;
    }
    state.lastNotificationAtSec = t;
    state.notifications.unshift({ text, id: `${Date.now()}-${Math.random()}` });
    if (state.notifications.length > 8) state.notifications.length = 8;
    renderNotifications();
  }

  function renderNotifications(clear = false) {
    if (clear) state.notifications = [];
    dom.notifications.innerHTML = "";
    for (const note of state.notifications) {
      const div = document.createElement("div");
      div.className = "notice";
      div.textContent = note.text;
      dom.notifications.appendChild(div);
    }
  }

  let toastTimer = 0;
  let centerPopupTimer = 0;
  function showToast(message) {
    dom.eventToast.textContent = message;
    dom.eventToast.classList.add("show");
    toastTimer = 2.2;
  }

  function fadeToast(dt) {
    if (toastTimer <= 0) return;
    toastTimer -= dt;
    if (toastTimer <= 0) dom.eventToast.classList.remove("show");
  }

  function showCenterPopup(message, durationSec = 2.2) {
    dom.centerPopup.textContent = message;
    dom.centerPopup.classList.remove("hidden");
    centerPopupTimer = durationSec;
  }

  function fadeCenterPopup(dt) {
    if (centerPopupTimer <= 0) return;
    centerPopupTimer -= dt;
    if (centerPopupTimer <= 0) {
      dom.centerPopup.classList.add("hidden");
    }
  }

  function spawnFloater(x, y, text, color = "#9ff7d4") {
    state.floaters.push({ x, y, text, color, life: 1.4 });
  }

  function bindUI() {
    dom.continueFromNews.addEventListener("click", () => {
      setOverlay("platform");
      state.phase = "platform";
    });

    document.querySelectorAll(".platform-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const platform = btn.dataset.platform;
        if (!platform) return;
        if (state.phase === "platform") {
          state.platform = platform;
          startDrivingPhase();
        } else if (state.phase === "driving" || state.phase === "platform-switch") {
          attemptPlatformSwitch(platform);
        }
      });
    });

    dom.switchPlatformBtn.addEventListener("click", () => {
      if (state.phase !== "driving") return;
      setOverlay("platform");
      state.phase = "platform-switch";
      pushNotification("Choose a new platform carefully. Switching triggers cooldown and hidden requests.", true);
    });

    dom.nextDayBtn.addEventListener("click", () => {
      state.day += 1;
      startNewDay(true);
    });

    dom.startDrivingBtn.addEventListener("click", () => {
      beginDrivingNow();
    });

    const toggleSidebar = (side) => {
      if (side === "right") return;
      const target = side === "left" ? dom.leftSidebar : dom.rightSidebar;
      const btn = side === "left" ? dom.leftSidebarToggle : dom.rightSidebarToggle;
      const collapsed = target.classList.toggle("collapsed");
      btn.textContent = collapsed ? "Open" : "Close";
    };

    dom.leftSidebarToggle.addEventListener("click", () => toggleSidebar("left"));
    dom.rightSidebarToggle.addEventListener("click", () => toggleSidebar("right"));
    dom.leftMenuToggle.addEventListener("click", () => toggleSidebar("left"));
    dom.rightMenuToggle.addEventListener("click", () => toggleSidebar("right"));

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(e.key)) {
        e.preventDefault();
      }
      state.keys.add(e.key.toLowerCase());
    });

    window.addEventListener("keyup", (e) => {
      state.keys.delete(e.key.toLowerCase());
    });
  }

  function startDrivingPhase() {
    state.phase = "instructions";
    setOverlay("controls");
    pushNotification("Driving tutorial opened. Start when ready.", true);
  }

  function beginDrivingNow() {
    state.phase = "driving";
    setOverlay("none");
    dom.newsOverlay.classList.add("hidden");
    dom.platformOverlay.classList.add("hidden");
    dom.controlsOverlay.classList.add("hidden");
    dom.analyticsOverlay.classList.add("hidden");

    maybeSpawnRide();
    pushNotification(`Driving started on ${platformDisplay(state.platform)}.`, true);
    showToast("Driving phase live. Every move has a cost.");
  }

  function attemptPlatformSwitch(nextPlatform) {
    if (nextPlatform === state.platform) {
      state.phase = "driving";
      setOverlay("none");
      dom.platformOverlay.classList.add("hidden");
      return;
    }

    state.platform = nextPlatform;
    state.switchCooldownMin = CONFIG.switchCooldownMin;
    state.switchLockMin = CONFIG.switchCooldownMin;
    state.hideRideChance = 0.45;
    state.postSwitchCostPenalty = 0.07;
    state.phase = "driving";
    dom.platformOverlay.classList.add("hidden");

    pushNotification(`Switched to ${platformDisplay(nextPlatform)}. Cooldown active, ride matching paused.`, true);
    showToast(`Platform switch penalty: ${CONFIG.switchCooldownMin} min cooldown.`);
    spawnFloater(player.x, player.y, "Switch Cost", "#ffd29d");
  }

  function pollMovement(dt) {
    state.movementCooldown -= dt;
    if (state.movementCooldown > 0) return;

    let dx = 0;
    let dy = 0;
    if (state.keys.has("arrowup") || state.keys.has("w")) dy = -1;
    else if (state.keys.has("arrowdown") || state.keys.has("s")) dy = 1;
    if (state.keys.has("arrowleft") || state.keys.has("a")) dx = -1;
    else if (state.keys.has("arrowright") || state.keys.has("d")) dx = 1;

    if (dx === 0 && dy === 0) return;

    const nx = clamp(player.x + dx, 0, Math.floor(CONFIG.canvasWidth / CONFIG.tileSize) - 1);
    const ny = clamp(player.y + dy, 0, Math.floor(CONFIG.canvasHeight / CONFIG.tileSize) - 1);

    if (nx === player.x && ny === player.y) return;

    if (isCongestionActive() && isGridInCurrentCongestion(nx, ny)) {
      const now = nowSec();
      if (now - state.lastCongestionBlockNoticeSec > 1.2) {
        state.lastCongestionBlockNoticeSec = now;
        showCenterPopup("You entered a congestion zone. Movement blocked.");
        pushNotification(`Movement blocked: ${state.dailyCongestion?.roadName || "congested road"} is jammed.`, true);
      }
      state.movementCooldown = Math.max(state.movementCooldown, 0.18);
      return;
    }

    player.x = nx;
    player.y = ny;
    if (dx === 1) state.facing = "right";
    if (dx === -1) state.facing = "left";
    if (dy === 1) state.facing = "down";
    if (dy === -1) state.facing = "up";
    state.movementCooldown = currentMoveInterval();

    const moveCost = currentMoveCost();
    state.capital = clamp(state.capital - moveCost, -9999, 999999);
    state.costs += moveCost;
    state.platformUsage[state.platform] += 1;

    spawnFloater(player.x, player.y, `-${formatMoney(moveCost).replace("-", "")}`, "#ffba90");

    if (state.capital <= 0) {
      state.endReason = "Capital depleted. Route inefficiency and costs bankrupted your day.";
      endDay();
      return;
    }

    if (state.currentRide) {
      if (player.x === state.currentRide.destX && player.y === state.currentRide.destY) {
        completeRide();
      }
      return;
    }

    if (state.switchLockMin > 0) {
      return;
    }

    const matchingRide = state.rideRequests.find(
      (ride) => ride.x === player.x && ride.y === player.y && ride.platform === state.platform,
    );

    if (matchingRide) {
      pickupRide(matchingRide);
    }
  }

  function pickupRide(ride) {
    state.currentRide = {
      platform: ride.platform,
      payout: ride.payout,
      destX: ride.destX,
      destY: ride.destY,
      destinationName: ride.destinationName,
    };
    state.rideRequests = state.rideRequests.filter((r) => r.id !== ride.id);
    showToast(`Passenger picked up on ${platformDisplay(ride.platform)}. Deliver to ${ride.destinationName}.`);
    spawnFloater(player.x, player.y, "Pickup", "#8fd4ff");
  }

  function completeRide() {
    if (!state.currentRide) return;
    const revenue = state.currentRide.payout;
    state.earnings += revenue;
    state.totalRideRevenue += revenue;
    state.ridesCompleted += 1;
    state.ridesByPlatformServed[state.currentRide.platform] += 1;
    state.marketShare[state.currentRide.platform] += 1;
    state.capital += revenue;

    showToast(`Trip complete: +${formatMoney(revenue)} net inflow.`);
    spawnFloater(player.x, player.y, `+${formatMoney(revenue).replace("$", "")}`, "#80ffbc");
    state.currentRide = null;
  }

  function maybeSpawnRide() {
    // Single-passenger mode: only one open request at a time.
    if (state.currentRide || state.rideRequests.length > 0) return;
    const platform = state.platform;

    if (state.hideRideChance > 0 && Math.random() < state.hideRideChance) {
      return;
    }

    const hotspot = weightedChoice(HOTSPOTS, (h) => {
      const timeBias = timeOfDayDemandBias(h.name);
      const spotBoost = 1 + getHotspotBoost(h.name);
      return clamp((h.profile[platform] * timeBias * spotBoost), 0.08, 4.2);
    });

    const origin = pointAround(hotspot.x, hotspot.y, hotspot.radius);
    const destinationHotspot = weightedChoice(HOTSPOTS.filter((h) => h.name !== hotspot.name), (h) => h.profile[platform] + 0.2);
    let dest = pointAround(destinationHotspot.x, destinationHotspot.y, destinationHotspot.radius);
    for (let attempts = 0; attempts < 18; attempts += 1) {
      if (!isGridInPlannedCongestionRoad(dest.x, dest.y)) break;
      dest = pointAround(destinationHotspot.x, destinationHotspot.y, destinationHotspot.radius);
    }

    const distance = Math.abs(origin.x - dest.x) + Math.abs(origin.y - dest.y);
    const surge = clamp(getEffectiveDemand(platform) / (0.65 + getEffectiveSupply(platform)), 0.75, 2.2);
    const payout = clamp((2.2 + distance * 0.78) * surge * getEffectivePayout(platform), 3, 38);

    state.rideRequests.push({
      id: `${Date.now()}-${Math.random()}`,
      x: origin.x,
      y: origin.y,
      platform,
      passengerSpriteIdx: Math.random() < 0.5 ? 0 : 1,
      payout,
      destX: dest.x,
      destY: dest.y,
      destinationName: destinationHotspot.name,
      age: 0,
      waitSec: 0,
    });

    const congestionText = isCongestionActive()
      ? `Road condition: congestion on ${state.dailyCongestion?.roadName || "a major corridor"}.`
      : "Road condition: traffic is mostly clear.";
    showCenterPopup(`${platformDisplay(platform)} matched you with 1 passenger. Destination: ${destinationHotspot.name}. ${congestionText}`, 3.1);
  }

  function pointAround(cx, cy, radius) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const x = clamp(Math.round(cx + Math.cos(angle) * r), 0, Math.floor(CONFIG.canvasWidth / CONFIG.tileSize) - 1);
    const y = clamp(Math.round(cy + Math.sin(angle) * r), 0, Math.floor(CONFIG.canvasHeight / CONFIG.tileSize) - 1);
    return { x, y };
  }

  function weightedChoice(items, weightFn) {
    let total = 0;
    for (const item of items) total += Math.max(0.0001, weightFn(item));
    let roll = Math.random() * total;
    for (const item of items) {
      roll -= Math.max(0.0001, weightFn(item));
      if (roll <= 0) return item;
    }
    return items[items.length - 1];
  }

  function timeOfDayDemandBias(hotspotName) {
    const hour = state.timeMin / 60;
    if (hotspotName === "JFK Airport") {
      return hour < 9 || hour > 17 ? 1.2 : 1.0;
    }
    if (hotspotName === "Times Square" || hotspotName === "Midtown") {
      return hour >= 8 && hour <= 19 ? 1.2 : 0.95;
    }
    if (hotspotName === "Brooklyn Nightlife") {
      return hour >= 18 ? 1.36 : 0.7;
    }
    if (hotspotName === "Penn Station") {
      return hour >= 7 && hour <= 10 ? 1.3 : hour >= 16 && hour <= 20 ? 1.18 : 0.84;
    }
    if (hotspotName === "Cinema District") {
      return hour >= 19 ? 1.3 : 0.88;
    }
    if (hotspotName === "Statue of Liberty") {
      return hour >= 9 && hour <= 17 ? 1.28 : 0.74;
    }
    return 1.0;
  }

  function updateRideRequests(dt, deltaMin) {
    for (const ride of state.rideRequests) {
      ride.age += deltaMin;
      ride.waitSec = (ride.waitSec || 0) + dt;
    }
    state.rideRequests = state.rideRequests.filter((ride) => {
      if (ride.waitSec >= 20) {
        if (ride.platform === state.platform) {
          showCenterPopup("Passenger canceled after waiting 20 seconds.");
          pushNotification("Passenger canceled after waiting 20 seconds.", true);
        } else {
          pushNotification("A passenger canceled after waiting 20 seconds.");
        }
        return false;
      }
      return true;
    });

    // Keep at most one waiting passenger request.
    if (state.rideRequests.length > 1) {
      state.rideRequests = [state.rideRequests[0]];
    }

    state.spawnCooldown -= dt;
    if (state.spawnCooldown <= 0) {
      maybeSpawnRide();
      state.spawnCooldown = CONFIG.rideSpawnIntervalSec;
    }
  }

  function updateAIDrivers(dt, deltaMin) {
    state.aiCooldown -= dt;
    if (state.aiCooldown > 0) return;

    for (const ai of state.aiDrivers) {
      if (Math.random() < 0.1) {
        const currentScore = platformExpectedRate(ai.platform);
        const best = ["uber", "lyft", "taxi"].sort((a, b) => platformExpectedRate(b) - platformExpectedRate(a))[0];
        if (best !== ai.platform && platformExpectedRate(best) > currentScore * 1.08) {
          ai.platform = best;
          pushNotification(`AI Driver ${ai.name} switched to ${platformDisplay(best)}.`);
        }
      }

      const expected = platformExpectedRate(ai.platform);
      const hotspot = bestHotspotForPlatform(ai.platform);
      ai.hotspot = hotspot;
      const earning = clamp(expected * randomBetween(3.8, 6.1), 0.4, 18);
      ai.earnings += earning;
      ai.rides += Math.random() < clamp(expected / 2.2, 0.12, 0.82) ? 1 : 0;
      state.marketShare[ai.platform] += Math.random() < 0.56 ? 1 : 0;

      if (Math.random() < 0.08) {
        pushNotification(`AI Driver ${ai.name} is dominating ${ai.hotspot}.`);
      }
    }

    const previous = state.rank;
    refreshLeaderboard();
    if (state.rank !== previous) {
      if (state.rank === 1) {
        pushNotification("You moved to Rank #1.");
      } else {
        const sorted = rankingRows();
        const lead = sorted[0].value - (state.earnings - state.costs);
        pushNotification(`Rank changed to #${state.rank}. You are behind by ${formatMoney(Math.max(0, lead))}.`);
      }
    }

    // Endogenous supply response: platforms attract drivers when demand outpaces supply.
    for (const p of ["uber", "lyft", "taxi"]) {
      const pressure = getEffectiveDemand(p) - getEffectiveSupply(p);
      state.market.supply[p] = clamp(state.market.supply[p] + pressure * 0.03 + randomBetween(-0.01, 0.01), 0.35, 2.6);
    }

    state.aiCooldown = CONFIG.aiTickSec;
  }

  function isCongestionActive() {
    if (!state.dailyCongestion) return false;
    return state.dayElapsedSec >= state.dailyCongestion.startSec
      && state.dayElapsedSec <= state.dailyCongestion.startSec + state.dailyCongestion.durationSec;
  }

  function currentCongestedRoadId() {
    if (!isCongestionActive() || !state.dailyCongestion) return "";
    return state.dailyCongestion.roadId;
  }

  function updateDailyCongestionNotice() {
    if (!state.dailyCongestion) return;
    if (state.dailyCongestion.announced) return;
    if (state.dayElapsedSec < state.dailyCongestion.startSec) return;
    state.dailyCongestion.announced = true;
    emitMarketAlert(`${state.dailyCongestion.roadName} is congested.`);
    pushNotification(`Traffic alert: congestion reported on ${state.dailyCongestion.roadName}.`, true);
    showCenterPopup(`Traffic alert on ${state.dailyCongestion.roadName}.`, 2.6);
  }

  function emitMarketAlert(message) {
    showCenterPopup(`Market Alert: ${message}`, 3.2);
    pushNotification(`Market alert: ${message}`, true);
  }

  function emitPeriodicMarketAlert() {
    const topDemand = ["uber", "lyft", "taxi"].sort((a, b) => getEffectiveDemand(b) - getEffectiveDemand(a))[0];
    const hotspot = bestHotspotForPlatform(topDemand);
    if (isCongestionActive() && state.dailyCongestion) {
      emitMarketAlert(`${state.dailyCongestion.roadName} remains congested. Reroute for faster pickups.`);
      return;
    }
    emitMarketAlert(`${platformDisplay(topDemand)} demand is strongest near ${hotspot}.`);
  }

  function roadById(id) {
    return ROAD_SEGMENTS.find((r) => r.id === id) || null;
  }

  function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy), 0, 1);
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  }

  function isGridInsideRoad(gx, gy, road, expandPx = 0) {
    if (!road) return false;
    const px = gx * CONFIG.tileSize + CONFIG.tileSize / 2;
    const py = gy * CONFIG.tileSize + CONFIG.tileSize / 2;
    const dist = pointToSegmentDistance(px, py, road.x1, road.y1, road.x2, road.y2);
    return dist <= road.w / 2 + expandPx;
  }

  function isGridInCurrentCongestion(gx, gy) {
    const road = roadById(currentCongestedRoadId());
    return isGridInsideRoad(gx, gy, road, 3);
  }

  function isGridInPlannedCongestionRoad(gx, gy) {
    const road = roadById(state.dailyCongestion?.roadId || "");
    return isGridInsideRoad(gx, gy, road, 3);
  }

  function canDrawImage(img) {
    return img && img.complete && img.naturalWidth > 0;
  }

  function drawImageCentered(img, x, y, w, h, rotation = 0) {
    if (!canDrawImage(img)) return false;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  }

  function drawImageNatural(img, x, y, options = {}) {
    if (!canDrawImage(img)) return false;
    const { maxW = 0, maxH = 0, scale = 1, rotation = 0 } = options;
    const aspect = img.naturalWidth / img.naturalHeight;
    let w = img.naturalWidth * scale;
    let h = img.naturalHeight * scale;

    if (maxW > 0 && maxH > 0) {
      const fit = Math.min(maxW / w, maxH / h);
      w *= fit;
      h *= fit;
    } else if (maxH > 0) {
      h = maxH;
      w = h * aspect;
    } else if (maxW > 0) {
      w = maxW;
      h = w / aspect;
    }

    return drawImageCentered(img, x, y, w, h, rotation);
  }

  function drawPixelNameTag(text, x, y) {
    ctx.save();
    ctx.font = "13px 'Press Start 2P'";
    const paddingX = 8;
    const paddingY = 6;
    const textW = Math.max(56, ctx.measureText(text).width);
    const boxW = Math.ceil(textW + paddingX * 2);
    const boxH = 22;
    const left = Math.round(x - boxW / 2);
    const top = Math.round(y - boxH / 2);

    ctx.fillStyle = "#efe6cf";
    ctx.fillRect(left, top, boxW, boxH);
    ctx.strokeStyle = "#2e2a22";
    ctx.lineWidth = 2;
    ctx.strokeRect(left, top, boxW, boxH);

    ctx.fillStyle = "#2b2419";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, top + boxH / 2 + 1);
    ctx.restore();
  }

  function platformExpectedRate(platform) {
    const demand = getEffectiveDemand(platform);
    const supply = getEffectiveSupply(platform);
    const payout = getEffectivePayout(platform);
    return clamp((demand / (0.55 + supply)) * payout, 0.24, 2.6);
  }

  function rankingRows() {
    const rows = [
      { name: "You", value: state.earnings - state.costs, rides: state.ridesCompleted },
      ...state.aiDrivers.map((ai) => ({ name: `AI ${ai.name}`, value: ai.earnings, rides: ai.rides })),
    ].sort((a, b) => b.value - a.value);

    return rows;
  }

  function refreshLeaderboard() {
    const rows = rankingRows();
    dom.leaderboard.innerHTML = "";
    rows.forEach((row, index) => {
      const li = document.createElement("li");
      li.textContent = `#${index + 1} ${row.name} | ${formatMoney(row.value)} | rides ${row.rides}`;
      if (row.name === "You") state.rank = index + 1;
      dom.leaderboard.appendChild(li);
    });
  }

  function maybeTriggerRandomEvent() {
    const candidates = [
      {
        key: "cancel",
        weight: 0.16,
        apply: () => {
          if (state.currentRide && Math.random() < 0.35) {
            state.currentRide = null;
            showToast("Passenger canceled unexpectedly. Opportunity cost incurred.");
            pushNotification("Passenger cancels ride due to wait-time anxiety.");
          } else {
            pushNotification("A few passengers canceled across the city.");
          }
        },
      },
      {
        key: "rain-demand",
        weight: 0.16,
        duration: 110,
        effect: { demand: { uber: 0.13, lyft: 0.11, taxi: 0.14 } },
        text: "Rain front arrives. Ride demand climbs quickly.",
      },
      {
        key: "subway-delay",
        weight: 0.14,
        duration: 100,
        effect: {
          demand: { uber: 0.1, lyft: 0.09, taxi: 0.16 },
          hotspotBoost: { "Penn Station": 0.28, "Times Square": 0.12 },
        },
        text: "Subway delays push commuters to road transport.",
      },
      {
        key: "uber-promo",
        weight: 0.12,
        duration: 90,
        effect: { demand: { uber: 0.22 }, payout: { uber: -0.06 } },
        text: "Uber flash promotion increases requests but squeezes payout.",
      },
      {
        key: "lyft-bonus",
        weight: 0.12,
        duration: 100,
        effect: { payout: { lyft: 0.17 }, demand: { lyft: 0.06 } },
        text: "Lyft bonus window active. Strong earnings upside.",
      },
      {
        key: "taxi-strike",
        weight: 0.11,
        duration: 120,
        effect: { supply: { taxi: -0.2 }, demand: { uber: 0.1, lyft: 0.1 } },
        text: "Taxi strike reduces cab supply; app demand spikes.",
      },
    ];

    const item = weightedChoice(candidates, (c) => c.weight);

    if (item.apply) {
      item.apply();
      showToast("Event: passenger cancellations rising.");
      return;
    }

    state.activeEffects.push({
      key: item.key,
      endsAt: state.timeMin + item.duration,
      ...(item.effect || {}),
    });

    showToast(`Event: ${item.text}`);
    pushNotification(item.text);
  }

  function updateActiveEffects() {
    if (!state.activeEffects.length) return;
    const before = state.activeEffects.length;
    state.activeEffects = state.activeEffects.filter((fx) => fx.endsAt > state.timeMin);
    if (before !== state.activeEffects.length) {
      pushNotification("A temporary market effect expired. Conditions are rebalancing.");
    }
  }

  function drawMap() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const hour = state.timeMin / 60;
    const isEvening = hour >= 18;
    ctx.fillStyle = isEvening ? "#15222d" : "#2a4457";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawRoadGrid();
    drawHotspots();
    drawRideRequests();
    drawCurrentRideDestination();
    drawPlayerCar();
    drawFloaters();

    if (state.phase !== "driving") {
      ctx.fillStyle = "rgba(7, 12, 20, 0.48)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function drawRoadGrid() {
    const tile = CONFIG.tileSize;
    const cols = Math.floor(canvas.width / tile);
    const rows = Math.floor(canvas.height / tile);
    const congestionActive = isCongestionActive();

    // Water base (Hudson/East River/Upper Bay)
    ctx.fillStyle = "#24445a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Approximate NYC land masses in tile units: Manhattan, Brooklyn/Queens, NJ edge.
    const landMasks = [
      { x: 8, y: 1, w: 4, h: 8 },   // Manhattan
      { x: 6, y: 8, w: 12, h: 5 },  // Brooklyn + Queens
      { x: 3, y: 6, w: 4, h: 3 },   // Jersey waterfront
      { x: 5, y: 7, w: 2, h: 2 },   // Liberty Island vicinity
      { x: 16, y: 10, w: 5, h: 3 }, // JFK outskirts
    ];

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        let isLand = false;
        for (const mask of landMasks) {
          if (x >= mask.x && x < mask.x + mask.w && y >= mask.y && y < mask.y + mask.h) {
            isLand = true;
            break;
          }
        }

        if (!isLand) continue;

        const checker = (x + y) % 2 === 0;
        ctx.fillStyle = checker ? "#3f5f5a" : "#395651";
        ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }

    // Remove road rendering entirely. Keep only grid; show congestion as red X tiles.
    if (congestionActive) {
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          if (!isGridInCurrentCongestion(gx, gy)) continue;
          const x = gx * tile;
          const y = gy * tile;
          ctx.fillStyle = "rgba(173, 54, 54, 0.72)";
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = "rgba(255, 214, 214, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 7, y + 7);
          ctx.lineTo(x + tile - 7, y + tile - 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + tile - 7, y + 7);
          ctx.lineTo(x + 7, y + tile - 7);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = "rgba(220, 238, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Coastline highlight
    for (const mask of landMasks) {
      ctx.strokeStyle = "rgba(216, 238, 222, 0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(mask.x * tile, mask.y * tile, mask.w * tile, mask.h * tile);
    }
  }

  function hotspotToPixels(h) {
    return {
      x: h.x * CONFIG.tileSize + CONFIG.tileSize / 2,
      y: h.y * CONFIG.tileSize + CONFIG.tileSize / 2,
      r: h.radius * CONFIG.tileSize,
    };
  }

  function drawHotspots() {
    for (const hotspot of HOTSPOTS) {
      const { x, y, r } = hotspotToPixels(hotspot);
      const boost = getHotspotBoost(hotspot.name);
      const alpha = clamp(0.08 + boost * 0.08, 0.05, 0.24);

      ctx.beginPath();
      ctx.fillStyle = `rgba(138, 220, 170, ${alpha.toFixed(3)})`;
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(224, 244, 230, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const scene = HOTSPOT_SCENE[hotspot.name] || { offsetX: 0, offsetY: 0, maxH: 46 };
      const innerClampX = r * 0.18;
      const innerClampY = r * 0.18;
      const buildingX = x + clamp(scene.offsetX, -innerClampX, innerClampX);
      const buildingY = y + clamp(scene.offsetY, -innerClampY, innerClampY);
      const labelSprite = SPRITES.hotspots[hotspot.name];
      const buildingRenderH = scene.maxH * (1 + clamp(boost * 0.2, -0.06, 0.28));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r - 7, 0, Math.PI * 2);
      ctx.clip();
      const drewBuilding = drawImageNatural(labelSprite, buildingX, buildingY, {
        maxH: buildingRenderH,
      });
      ctx.restore();

      if (drewBuilding) {
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(buildingX - 26, buildingY + scene.maxH * 0.42, 52, 6);
      }

      const nameY = drewBuilding ? (buildingY - buildingRenderH / 2 - 14) : (y - r - 10);
      drawPixelNameTag(hotspot.name, x, nameY);
    }
  }

  function drawRideRequests() {
    const pulse = 1 + Math.sin(performance.now() * 0.011) * 0.18;

    for (const ride of state.rideRequests) {
      if (ride.platform !== state.platform) continue;
      const px = ride.x * CONFIG.tileSize + CONFIG.tileSize / 2;
      const py = ride.y * CONFIG.tileSize + CONFIG.tileSize / 2;
      const color = PLATFORM_META[ride.platform].marker;
      const spriteIdx = typeof ride.passengerSpriteIdx === "number" ? ride.passengerSpriteIdx : 0;
      const passengerSprite = SPRITES.passengers[spriteIdx] || SPRITES.passengers[0];
      const size = 20 + pulse * 4;
      const drewPassenger = drawImageNatural(passengerSprite, px, py, { maxH: size });
      if (!drewPassenger) {
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
        ctx.shadowBlur = 0;
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(px - size / 2 - 2, py - size / 2 - 2, size + 4, size + 4);

      if (ride.platform === state.platform && state.switchLockMin <= 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.lineWidth = 2;
        const ring = size + 10 + pulse * 2;
        ctx.strokeRect(px - ring / 2, py - ring / 2, ring, ring);
      }
    }
  }

  function drawCurrentRideDestination() {
    if (!state.currentRide) return;
    const px = state.currentRide.destX * CONFIG.tileSize + CONFIG.tileSize / 2;
    const py = state.currentRide.destY * CONFIG.tileSize + CONFIG.tileSize / 2;

    drawDestinationFlag(px, py);

    ctx.fillStyle = "#d8efff";
    ctx.font = "15px VT323";
    ctx.textAlign = "left";
    ctx.fillText(state.currentRide.destinationName, px + 10, py - 12);
  }

  function drawDestinationFlag(x, y) {
    const bob = Math.sin(performance.now() * 0.008) * 1.5;
    const px = x;
    const py = y + bob;

    ctx.strokeStyle = "#d8f6ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 5, py + 9);
    ctx.lineTo(px - 5, py - 10);
    ctx.stroke();

    ctx.fillStyle = "#ffef8a";
    ctx.beginPath();
    ctx.moveTo(px - 5, py - 10);
    ctx.lineTo(px + 10, py - 5);
    ctx.lineTo(px - 5, py);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#55dcff";
    ctx.fillRect(px - 8, py + 8, 6, 3);
    ctx.shadowColor = "#55dcff";
    ctx.shadowBlur = 8;
    ctx.fillRect(px - 8, py + 8, 6, 3);
    ctx.shadowBlur = 0;
  }

  function drawPlayerCar() {
    const px = player.x * CONFIG.tileSize + CONFIG.tileSize / 2;
    const py = player.y * CONFIG.tileSize + CONFIG.tileSize / 2;
    const rot = state.facing === "right" ? Math.PI / 2
      : state.facing === "down" ? Math.PI
      : state.facing === "left" ? -Math.PI / 2
      : 0;
    const carSprite = SPRITES.cars[state.platform];
    const drewCar = drawImageNatural(carSprite, px, py, { maxH: 34, rotation: rot });
    if (!drewCar) {
      drawPixelCarSprite(px, py, state.platform, state.facing);
    }
  }

  function drawPixelCarSprite(cx, cy, platform, facing) {
    const scale = 2;
    const body = PLATFORM_META[platform].color;
    const accent = platform === "taxi" ? "#2a2a2a" : platform === "lyft" ? "#ffe6f6" : "#f3f3f3";
    const windowColor = "#98d5ff";
    const tireColor = "#0d0d0d";
    const lightColor = "#ffd27a";

    const matrix = [
      [0,0,0,1,1,1,1,1,1,0,0,0],
      [0,0,1,1,2,2,2,2,1,1,0,0],
      [0,1,1,2,2,3,3,2,2,1,1,0],
      [1,1,2,2,3,3,3,3,2,2,1,1],
      [4,1,2,2,3,3,3,3,2,2,1,4],
      [4,1,2,2,3,3,3,3,2,2,1,4],
      [1,1,2,2,3,3,3,3,2,2,1,1],
      [0,1,1,2,2,3,3,2,2,1,1,0],
      [0,0,1,1,2,2,2,2,1,1,0,0],
      [0,0,0,1,1,1,1,1,1,0,0,0],
    ];

    const palette = {
      1: body,
      2: accent,
      3: windowColor,
      4: tireColor,
      5: lightColor,
    };

    const w = matrix[0].length * scale;
    const h = matrix.length * scale;

    ctx.save();
    ctx.translate(cx, cy);
    if (facing === "right") ctx.rotate(Math.PI / 2);
    if (facing === "down") ctx.rotate(Math.PI);
    if (facing === "left") ctx.rotate(-Math.PI / 2);

    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);

    for (let y = 0; y < matrix.length; y += 1) {
      for (let x = 0; x < matrix[y].length; x += 1) {
        const key = matrix[y][x];
        if (key === 0) continue;
        ctx.fillStyle = palette[key];
        ctx.fillRect(-w / 2 + x * scale, -h / 2 + y * scale, scale, scale);
      }
    }

    ctx.fillStyle = lightColor;
    ctx.fillRect(-2, -h / 2 - 1, 4, 2);
    ctx.restore();
  }

  function drawFloaters() {
    state.floaters = state.floaters.filter((f) => f.life > 0);
    ctx.textAlign = "center";

    for (const floater of state.floaters) {
      const px = floater.x * CONFIG.tileSize + CONFIG.tileSize / 2;
      const py = floater.y * CONFIG.tileSize + CONFIG.tileSize / 2 - (1.4 - floater.life) * 18;
      ctx.fillStyle = floater.color;
      ctx.font = "16px VT323";
      ctx.globalAlpha = clamp(floater.life / 1.4, 0, 1);
      ctx.fillText(floater.text, px, py);
      floater.life -= 0.016;
    }

    ctx.globalAlpha = 1;
  }

  function sampleMarketHistory() {
    state.marketHistory.time.push(state.timeMin);
    state.marketHistory.demand.push({
      uber: getEffectiveDemand("uber"),
      lyft: getEffectiveDemand("lyft"),
      taxi: getEffectiveDemand("taxi"),
    });
    state.marketHistory.supply.push({
      uber: getEffectiveSupply("uber"),
      lyft: getEffectiveSupply("lyft"),
      taxi: getEffectiveSupply("taxi"),
    });
  }

  function endDay() {
    if (state.phase === "ended") return;
    state.phase = "ended";

    refreshLeaderboard();
    renderAnalytics();
    setOverlay("analytics");
    pushNotification("Day ended. Review analytics to understand market outcomes.");
  }

  function renderAnalytics() {
    const rows = rankingRows();
    const playerRow = rows.findIndex((r) => r.name === "You") + 1;
    const net = state.earnings - state.costs;
    const mostUsed = Object.entries(state.platformUsage).sort((a, b) => b[1] - a[1])[0][0];
    const bestPlatform = ["uber", "lyft", "taxi"]
      .sort((a, b) => averageProfitSignal(b) - averageProfitSignal(a))[0];

    dom.analyticsSummary.textContent = state.endReason ||
      "Evening financial desk: market close reached. Outcomes reflect route choices, supply pressure, and incentive strategy.";
    dom.finalRank.textContent = `#${playerRow} of ${rows.length}`;
    dom.finalEarnings.textContent = formatMoney(state.earnings);
    dom.finalRides.textContent = String(state.ridesCompleted);
    dom.finalCosts.textContent = formatMoney(state.costs);
    dom.finalProfit.textContent = formatMoney(net);
    dom.platformUsedMost.textContent = platformDisplay(mostUsed);
    dom.bestPlatform.textContent = platformDisplay(bestPlatform);

    dom.economicExplanation.textContent = economicExplanation(bestPlatform);

    drawTrendChart(dom.demandChart, state.marketHistory.demand, ["uber", "lyft", "taxi"], {
      uber: "#111111",
      lyft: "#ff4fbe",
      taxi: "#ffc928",
    }, 0.3, 2.8);

    drawTrendChart(dom.supplyChart, state.marketHistory.supply, ["uber", "lyft", "taxi"], {
      uber: "#5aa4ff",
      lyft: "#ff7ed0",
      taxi: "#ffe06e",
    }, 0.3, 2.8);

    drawShareChart(dom.shareChart, state.marketShare);
  }

  function averageProfitSignal(platform) {
    if (!state.marketHistory.demand.length) return 0;
    let total = 0;
    for (let i = 0; i < state.marketHistory.demand.length; i += 1) {
      const d = state.marketHistory.demand[i][platform];
      const s = state.marketHistory.supply[i][platform];
      total += d / (0.55 + s);
    }
    total /= state.marketHistory.demand.length;
    return total * getEffectivePayout(platform);
  }

  function economicExplanation(bestPlatform) {
    const demandAvg = averageMetric(state.marketHistory.demand);
    const supplyAvg = averageMetric(state.marketHistory.supply);

    const highDemand = ["uber", "lyft", "taxi"].sort((a, b) => demandAvg[b] - demandAvg[a])[0];
    const highSupply = ["uber", "lyft", "taxi"].sort((a, b) => supplyAvg[b] - supplyAvg[a])[0];

    const line1 = `${platformDisplay(highDemand)} carried the strongest demand today, but ${platformDisplay(highSupply)} had the heaviest driver supply pressure.`;
    const line2 = `${platformDisplay(bestPlatform)} emerged as the most profitable because payout incentives and demand were better balanced than competitor supply.`;
    const line3 = "Each extra block of movement reduced your margin, so route efficiency and hotspot timing determined whether rides converted to net profit.";

    return `${line1} ${line2} ${line3}`;
  }

  function averageMetric(historyArray) {
    const sum = { uber: 0, lyft: 0, taxi: 0 };
    if (!historyArray.length) return { uber: 1, lyft: 1, taxi: 1 };
    for (const point of historyArray) {
      sum.uber += point.uber;
      sum.lyft += point.lyft;
      sum.taxi += point.taxi;
    }
    return {
      uber: sum.uber / historyArray.length,
      lyft: sum.lyft / historyArray.length,
      taxi: sum.taxi / historyArray.length,
    };
  }

  function drawTrendChart(canvasNode, data, keys, colors, minVal, maxVal) {
    const c = canvasNode.getContext("2d");
    c.imageSmoothingEnabled = false;
    const w = canvasNode.width;
    const h = canvasNode.height;
    c.clearRect(0, 0, w, h);

    c.fillStyle = "#f5e9cf";
    c.fillRect(0, 0, w, h);

    c.strokeStyle = "rgba(54, 44, 31, 0.22)";
    c.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      const y = (h / 5) * i;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }

    const n = Math.max(2, data.length);
    keys.forEach((k) => {
      c.beginPath();
      c.strokeStyle = colors[k];
      c.lineWidth = 2;
      for (let i = 0; i < data.length; i += 1) {
        const x = (i / (n - 1)) * (w - 16) + 8;
        const v = data[i][k];
        const y = h - ((v - minVal) / (maxVal - minVal)) * (h - 20) - 10;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    });

    c.fillStyle = "#453626";
    c.font = "12px VT323";
    c.fillText("Start", 8, h - 4);
    c.fillText("Close", w - 34, h - 4);
  }

  function drawShareChart(canvasNode, share) {
    const c = canvasNode.getContext("2d");
    c.imageSmoothingEnabled = false;
    const w = canvasNode.width;
    const h = canvasNode.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#f5e9cf";
    c.fillRect(0, 0, w, h);

    const total = Math.max(1, share.uber + share.lyft + share.taxi);
    const bars = [
      { key: "uber", label: "Uber", color: "#111111", value: share.uber / total },
      { key: "lyft", label: "Lyft", color: "#ff4fbe", value: share.lyft / total },
      { key: "taxi", label: "Taxi", color: "#ffc928", value: share.taxi / total },
    ];

    bars.forEach((bar, idx) => {
      const y = 26 + idx * 42;
      c.fillStyle = "rgba(73, 57, 40, 0.18)";
      c.fillRect(86, y, w - 104, 18);

      c.fillStyle = bar.color;
      c.fillRect(86, y, (w - 104) * bar.value, 18);

      c.fillStyle = "#3d3022";
      c.font = "14px VT323";
      c.fillText(bar.label, 10, y + 13);
      c.fillText(`${Math.round(bar.value * 100)}%`, w - 44, y + 13);
    });
  }

  function updateGame(dt) {
    if (state.phase !== "driving") return;

    const deltaMin = dt * CONFIG.minutesPerSecond;
    state.dayRemainingSec = Math.max(0, state.dayRemainingSec - dt);
    state.dayElapsedSec += dt;
    const progress = clamp(state.dayElapsedSec / CONFIG.dayDurationSec, 0, 1);
    state.timeMin = CONFIG.dayStartMin + progress * (CONFIG.dayEndMin - CONFIG.dayStartMin);
    updateDailyCongestionNotice();

    state.marketAlertCooldownSec -= dt;
    if (state.marketAlertCooldownSec <= 0) {
      emitPeriodicMarketAlert();
      state.marketAlertCooldownSec = 20;
    }

    state.switchCooldownMin = Math.max(0, state.switchCooldownMin - deltaMin);
    state.switchLockMin = Math.max(0, state.switchLockMin - deltaMin);

    if (state.hideRideChance > 0) {
      const fade = deltaMin / CONFIG.visibilityPenaltyMin;
      state.hideRideChance = Math.max(0, state.hideRideChance - fade * 0.45);
      if (state.hideRideChance === 0) {
        state.postSwitchCostPenalty = 0;
      }
    }

    updateActiveEffects();
    updateRideRequests(dt, deltaMin);
    updateAIDrivers(dt, deltaMin);

    state.eventCooldown -= deltaMin;
    if (state.eventCooldown <= 0) {
      maybeTriggerRandomEvent();
      state.eventCooldown = randomBetween(CONFIG.eventIntervalMin[0], CONFIG.eventIntervalMin[1]);
    }

    state.sampleCooldown -= deltaMin;
    if (state.sampleCooldown <= 0) {
      sampleMarketHistory();
      state.sampleCooldown = CONFIG.daySampleEveryMin;
    }

    pollMovement(dt);

    if (state.dayRemainingSec <= 0) {
      state.endReason = "Market close reached. Demand and supply settled for the day.";
      endDay();
      return;
    }

    updateHUD();
  }

  let lastTs = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
    lastTs = ts;

    updateGame(dt);
    fadeToast(dt);
    fadeCenterPopup(dt);
    drawMap();
    updateHUD();
    refreshLeaderboard();

    requestAnimationFrame(frame);
  }

  function init() {
    bindUI();
    startNewDay(false);
    requestAnimationFrame(frame);
  }

  init();
})();
