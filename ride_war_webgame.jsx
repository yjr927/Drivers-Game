import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { Car, Users, ShieldAlert, DollarSign, Gauge, Building2, TicketPercent, Sparkles, Siren, Landmark } from "lucide-react";

const WIDTH = 720;
const HEIGHT = 440;
const PLAYER_SIZE = 22;
const NPC_SIZE = 18;
const GAME_SECONDS = 120;
const ROUND_SECONDS = 20;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const scenarios = [
  {
    title: "Government Subsidy for Ride Share",
    body: "The city wants to reduce private car use. Ride-share demand starts higher, but regulators are watching closely.",
    demandBoost: 18,
    regulationBoost: 8,
    taxiShareBoost: -6,
  },
  {
    title: "Taxi Union Pushback",
    body: "Taxi unions are politically strong this season. Taxi presence is stronger and regulation can spike faster.",
    demandBoost: 0,
    regulationBoost: 15,
    taxiShareBoost: 12,
  },
  {
    title: "Tourism Boom",
    body: "More visitors are arriving downtown. Demand is high, and quick pickups can snowball into strong market share gains.",
    demandBoost: 24,
    regulationBoost: 0,
    taxiShareBoost: -4,
  },
  {
    title: "Fuel Price Shock",
    body: "Fuel costs are up. Drivers become more sensitive to incentives, and taxi prices climb too.",
    demandBoost: -4,
    regulationBoost: 4,
    taxiShareBoost: 6,
  },
];

const eventDeck = [
  {
    title: "Taxi Protest Downtown",
    body: "Taxi unions accuse platforms of unfair competition.",
    effect: (s) => ({ ...s, regulation: clamp(s.regulation + 12, 0, 100), taxiShare: clamp(s.taxiShare + 6, 0, 100) }),
  },
  {
    title: "Viral Discount Campaign",
    body: "Your latest coupon spreads fast on social media.",
    effect: (s) => ({ ...s, riders: s.riders + 10, trust: clamp(s.trust + 4, 0, 100) }),
  },
  {
    title: "Driver Forum Complaints",
    body: "Drivers complain about earnings instability.",
    effect: (s) => ({ ...s, drivers: Math.max(0, s.drivers - 7), trust: clamp(s.trust - 6, 0, 100) }),
  },
  {
    title: "City Hall Hearing",
    body: "Regulators are reviewing pricing and labor conditions.",
    effect: (s) => ({ ...s, regulation: clamp(s.regulation + 10, 0, 100) }),
  },
  {
    title: "Rainy Weekend",
    body: "Bad weather pushes more people to hail rides.",
    effect: (s) => ({ ...s, riders: s.riders + 12, cash: s.cash + 20 }),
  },
  {
    title: "Airport Taxi Partnership",
    body: "Taxi regains a stable customer segment.",
    effect: (s) => ({ ...s, taxiShare: clamp(s.taxiShare + 8, 0, 100), marketShare: clamp(s.marketShare - 4, 0, 100) }),
  },
];

const aiProfiles = {
  cooperative: {
    name: "Cooperative AI",
    decide: (state) => {
      if (state.playerLastMove === "Cut Fares" || state.playerLastMove === "Rider Promotion") return "Cut Fares";
      if (state.regulation > 65) return "Improve Service";
      return Math.random() < 0.65 ? "Keep Price Stable" : "Driver Bonus";
    },
  },
  aggressive: {
    name: "Aggressive AI",
    decide: (state) => {
      if (state.cash < 50) return "Keep Price Stable";
      return Math.random() < 0.5 ? "Cut Fares" : "Driver Bonus";
    },
  },
  adaptive: {
    name: "Adaptive AI",
    decide: (state) => {
      if (state.regulation > 75) return "Lobby Regulators";
      if (state.playerRiders > state.aiRiders + 10) return "Driver Bonus";
      if (state.playerTrust > 70 && Math.random() < 0.45) return "Cut Fares";
      if (state.playerLastMove === "Surge Pricing") return "Rider Promotion";
      return ["Keep Price Stable", "Cut Fares", "Driver Bonus", "Improve Service"][randInt(0, 3)];
    },
  },
};

const actionDefs = {
  "Keep Price Stable": {
    label: "Keep Price Stable",
    desc: "Steady fares, steady trust, moderate growth.",
    icon: DollarSign,
  },
  "Cut Fares": {
    label: "Cut Fares",
    desc: "Win riders fast, but risk a price war.",
    icon: TicketPercent,
  },
  "Driver Bonus": {
    label: "Driver Bonus",
    desc: "Pull drivers onto your platform with cash incentives.",
    icon: Car,
  },
  "Rider Promotion": {
    label: "Rider Promotion",
    desc: "Offer coupons and discounts to trigger rider clicks.",
    icon: Sparkles,
  },
  "Improve Service": {
    label: "Improve Service",
    desc: "Raise trust with safety, support, and app quality.",
    icon: ShieldAlert,
  },
  "Lobby Regulators": {
    label: "Lobby Regulators",
    desc: "Reduce enforcement risk, but spend cash and invite scrutiny.",
    icon: Landmark,
  },
  "Surge Pricing": {
    label: "Surge Pricing",
    desc: "Make more per ride now, but riders may get angry.",
    icon: Gauge,
  },
};

function createPassenger() {
  return {
    id: Math.random().toString(36).slice(2),
    x: rand(30, WIDTH - 40),
    y: rand(30, HEIGHT - 40),
    waiting: true,
    destination: {
      x: rand(30, WIDTH - 40),
      y: rand(30, HEIGHT - 40),
    },
    source: Math.random() < 0.5 ? "street" : "app",
  };
}

function createTaxi() {
  return {
    id: Math.random().toString(36).slice(2),
    x: rand(30, WIDTH - 40),
    y: rand(30, HEIGHT - 40),
    vx: rand(-0.8, 0.8),
    vy: rand(-0.8, 0.8),
  };
}

function initialState(platform, scenario, aiKey) {
  return {
    platform,
    aiKey,
    scenario,
    round: 1,
    timeLeft: GAME_SECONDS,
    roundClock: ROUND_SECONDS,
    gameOver: false,
    cash: 180,
    riders: 36 + scenario.demandBoost,
    drivers: 30,
    trust: 58,
    marketShare: 44,
    regulation: clamp(18 + scenario.regulationBoost, 0, 100),
    taxiShare: clamp(32 + scenario.taxiShareBoost, 0, 100),
    profit: 0,
    playerLastMove: "None",
    aiLastMove: "None",
    aiRiders: 34 + scenario.demandBoost,
    aiDrivers: 28,
    aiTrust: 56,
    aiMarketShare: 40,
    log: [
      `${platform} enters the city under the scenario: ${scenario.title}.`,
      "Both platforms know that if they both over-subsidize and underprice, the whole market can destabilize.",
    ],
    headline: "Welcome to the city mobility war.",
    passengers: Array.from({ length: 5 }, createPassenger),
    taxis: Array.from({ length: 5 }, createTaxi),
    selectedAction: null,
    userReaction: null,
    pickups: 0,
    completedTrips: 0,
    carryingPassenger: null,
    score: 0,
  };
}

function applyActionToPlayer(state, action) {
  let next = { ...state };

  switch (action) {
    case "Keep Price Stable":
      next.cash += 8;
      next.profit += 8;
      next.trust = clamp(next.trust + 3, 0, 100);
      next.riders += 3;
      break;
    case "Cut Fares":
      next.cash -= 10;
      next.profit -= 10;
      next.riders += 12;
      next.marketShare = clamp(next.marketShare + 5, 0, 100);
      next.trust = clamp(next.trust + 1, 0, 100);
      break;
    case "Driver Bonus":
      next.cash -= 14;
      next.profit -= 14;
      next.drivers += 9;
      next.trust = clamp(next.trust + 1, 0, 100);
      break;
    case "Rider Promotion":
      next.cash -= 12;
      next.profit -= 12;
      next.riders += 10;
      next.marketShare = clamp(next.marketShare + 4, 0, 100);
      next.userReaction = { offer: "20% off coupon", target: next.platform, clicks: randInt(48, 88) };
      break;
    case "Improve Service":
      next.cash -= 8;
      next.profit -= 8;
      next.trust = clamp(next.trust + 8, 0, 100);
      next.riders += 4;
      break;
    case "Lobby Regulators":
      next.cash -= 16;
      next.profit -= 16;
      next.regulation = clamp(next.regulation - 10, 0, 100);
      next.trust = clamp(next.trust - 1, 0, 100);
      break;
    case "Surge Pricing":
      next.cash += 16;
      next.profit += 16;
      next.trust = clamp(next.trust - 8, 0, 100);
      next.riders -= 4;
      next.regulation = clamp(next.regulation + 7, 0, 100);
      break;
    default:
      break;
  }

  next.playerLastMove = action;
  return next;
}

function applyActionToAI(state, action) {
  let next = { ...state };

  switch (action) {
    case "Keep Price Stable":
      next.aiRiders += 3;
      next.aiTrust = clamp(next.aiTrust + 3, 0, 100);
      break;
    case "Cut Fares":
      next.aiRiders += 10;
      next.aiMarketShare = clamp(next.aiMarketShare + 5, 0, 100);
      break;
    case "Driver Bonus":
      next.aiDrivers += 8;
      break;
    case "Rider Promotion":
      next.aiRiders += 9;
      next.aiMarketShare = clamp(next.aiMarketShare + 4, 0, 100);
      break;
    case "Improve Service":
      next.aiTrust = clamp(next.aiTrust + 8, 0, 100);
      next.aiRiders += 4;
      break;
    case "Lobby Regulators":
      next.regulation = clamp(next.regulation - 8, 0, 100);
      break;
    case "Surge Pricing":
      next.aiTrust = clamp(next.aiTrust - 8, 0, 100);
      next.aiRiders -= 4;
      next.regulation = clamp(next.regulation + 6, 0, 100);
      break;
    default:
      break;
  }

  next.aiLastMove = action;
  return next;
}

function resolveRound(state, aiAction) {
  let next = { ...state };

  const playerDefect = ["Cut Fares", "Rider Promotion", "Driver Bonus"].includes(next.playerLastMove);
  const aiDefect = ["Cut Fares", "Rider Promotion", "Driver Bonus"].includes(aiAction);

  if (playerDefect && aiDefect) {
    next.cash -= 8;
    next.profit -= 8;
    next.aiRiders += 2;
    next.riders += 2;
    next.regulation = clamp(next.regulation + 8, 0, 100);
    next.headline = "Both platforms escalated competition. The city edges toward a subsidy and price war.";
  } else if (playerDefect && !aiDefect) {
    next.marketShare = clamp(next.marketShare + 6, 0, 100);
    next.aiMarketShare = clamp(next.aiMarketShare - 5, 0, 100);
    next.cash += 6;
    next.profit += 6;
    next.headline = `${next.platform} broke the quiet balance and stole demand from its rival.`;
  } else if (!playerDefect && aiDefect) {
    next.marketShare = clamp(next.marketShare - 4, 0, 100);
    next.aiMarketShare = clamp(next.aiMarketShare + 6, 0, 100);
    next.cash -= 5;
    next.profit -= 5;
    next.headline = "Your rival defected first and grabbed momentum in the market.";
  } else {
    next.cash += 6;
    next.profit += 6;
    next.trust = clamp(next.trust + 2, 0, 100);
    next.aiTrust = clamp(next.aiTrust + 2, 0, 100);
    next.headline = "Both platforms avoided extreme escalation. The market remains relatively stable for now.";
  }

  const taxiPressure = Math.round(next.taxiShare / 12);
  next.riders = Math.max(0, next.riders - taxiPressure + Math.round(next.trust / 25));
  next.aiRiders = Math.max(0, next.aiRiders - taxiPressure + Math.round(next.aiTrust / 25));

  const totalPlatformShare = clamp(100 - next.taxiShare, 30, 90);
  const totalRiders = Math.max(1, next.riders + next.aiRiders);
  next.marketShare = clamp(Math.round((next.riders / totalRiders) * totalPlatformShare), 0, 100);
  next.aiMarketShare = clamp(totalPlatformShare - next.marketShare, 0, 100);

  if (next.regulation > 80) {
    next.cash -= 15;
    next.profit -= 15;
    next.drivers = Math.max(0, next.drivers - 5);
    next.log = [`Regulators imposed emergency restrictions on platform operations.`, ...next.log].slice(0, 6);
  }

  if (Math.random() < 0.45) {
    const event = eventDeck[randInt(0, eventDeck.length - 1)];
    next = event.effect(next);
    next.log = [`${event.title}: ${event.body}`, ...next.log].slice(0, 6);
  } else {
    next.log = [`Round ${next.round}: ${next.headline}`, ...next.log].slice(0, 6);
  }

  next.round += 1;
  next.roundClock = ROUND_SECONDS;
  next.userReaction = next.userReaction ?? null;
  next.score = Math.round(next.cash + next.marketShare + next.trust + next.completedTrips * 6 - next.regulation);

  if (next.timeLeft <= 0 || next.cash <= 0 || next.round > 6) {
    next.gameOver = true;
  }

  return next;
}

function PlatformBadge({ platform }) {
  const isUber = platform === "Uber";
  return (
    <Badge className={isUber ? "bg-black text-white" : "bg-pink-600 text-white"}>
      {platform}
    </Badge>
  );
}

function Metric({ label, value, icon: Icon, sub }) {
  return (
    <div className="rounded-2xl border bg-white/70 p-3 shadow-sm backdrop-blur">
      <div className="mb-1 flex items-center gap-2 text-sm text-slate-600">
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </div>
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
      {sub ? <div className="mt-1 text-xs text-slate-500">{sub}</div> : null}
    </div>
  );
}

function StartScreen({ onStart }) {
  const [platform, setPlatform] = useState("Uber");
  const [aiKey, setAiKey] = useState("adaptive");
  const scenario = useMemo(() => scenarios[randInt(0, scenarios.length - 1)], []);

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="rounded-3xl border-0 shadow-xl">
          <CardHeader>
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-2xl bg-slate-900 p-3 text-white">
                <Car className="h-6 w-6" />
              </div>
              <div>
                <CardTitle className="text-3xl">Ride War</CardTitle>
                <p className="mt-1 text-sm text-slate-600">A narrative web game about Uber, Lyft, taxi pressure, and government regulation.</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 text-slate-700">
            <p>
              The city mobility market is unstable. Uber and Lyft both know that if they keep cutting fares, subsidizing riders, and poaching drivers,
              they can damage the whole market. But each round, the temptation to defect is real.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium">Layer 1</div>
                <div className="mt-1 text-sm">Platform vs platform. You compete for riders and drivers.</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium">Layer 2</div>
                <div className="mt-1 text-sm">Platform vs taxi. Traditional industry pressure shifts price and trust.</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium">Layer 3</div>
                <div className="mt-1 text-sm">Platform and taxi vs regulators. The city can rewrite the rules.</div>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border p-4">
                <div className="mb-3 text-sm font-medium text-slate-500">Choose your platform</div>
                <div className="flex gap-3">
                  <Button onClick={() => setPlatform("Uber")} variant={platform === "Uber" ? "default" : "outline"} className={platform === "Uber" ? "bg-black text-white hover:bg-black/90" : ""}>Uber</Button>
                  <Button onClick={() => setPlatform("Lyft")} variant={platform === "Lyft" ? "default" : "outline"} className={platform === "Lyft" ? "bg-pink-600 text-white hover:bg-pink-600/90" : ""}>Lyft</Button>
                </div>
              </div>
              <div className="rounded-2xl border p-4">
                <div className="mb-3 text-sm font-medium text-slate-500">Choose AI style</div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(aiProfiles).map(([key, value]) => (
                    <Button key={key} onClick={() => setAiKey(key)} variant={aiKey === key ? "default" : "outline"}>
                      {value.name}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
            <div className="rounded-2xl border bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Dynamic opening prompt</div>
              <div className="mt-2 text-lg font-semibold text-slate-900">{scenario.title}</div>
              <div className="mt-1 text-sm">{scenario.body}</div>
            </div>
            <Button size="lg" className="rounded-2xl px-7" onClick={() => onStart(platform, scenario, aiKey)}>
              Start the City
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-0 shadow-xl">
          <CardHeader>
            <CardTitle className="text-xl">How to play</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <div className="rounded-2xl bg-slate-50 p-4">
              Move your driver with <span className="font-semibold">WASD</span> or <span className="font-semibold">arrow keys</span>.
              Pick up glowing passengers, then deliver them to the dotted destination.
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              Each round, choose one platform action. Your rival AI chooses too. Stable choices can preserve profit, but aggressive moves can steal demand.
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              Watch taxi share and regulation heat. If the market gets too chaotic, government intervention can punish both sides.
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              Optional user reaction appears when you run a promotion. If riders like the offer, they click your platform and increase demand.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function RideWarGame() {
  const [started, setStarted] = useState(false);
  const [game, setGame] = useState(null);
  const [player, setPlayer] = useState({ x: 80, y: 220, vx: 0, vy: 0 });
  const keysRef = useRef({});

  useEffect(() => {
    const down = (e) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const up = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => {
    if (!started || !game || game.gameOver) return;

    const interval = setInterval(() => {
      setPlayer((prev) => {
        const speed = 4;
        let dx = 0;
        let dy = 0;
        if (keysRef.current["w"] || keysRef.current["arrowup"]) dy -= speed;
        if (keysRef.current["s"] || keysRef.current["arrowdown"]) dy += speed;
        if (keysRef.current["a"] || keysRef.current["arrowleft"]) dx -= speed;
        if (keysRef.current["d"] || keysRef.current["arrowright"]) dx += speed;
        return {
          ...prev,
          x: clamp(prev.x + dx, 0, WIDTH - PLAYER_SIZE),
          y: clamp(prev.y + dy, 0, HEIGHT - PLAYER_SIZE),
        };
      });

      setGame((prev) => {
        if (!prev || prev.gameOver) return prev;

        let next = { ...prev };
        next.timeLeft = Math.max(0, next.timeLeft - 1 / 12);
        next.roundClock = Math.max(0, next.roundClock - 1 / 12);

        next.taxis = next.taxis.map((t) => {
          let x = t.x + t.vx;
          let y = t.y + t.vy;
          let vx = t.vx;
          let vy = t.vy;
          if (x < 0 || x > WIDTH - NPC_SIZE) vx *= -1;
          if (y < 0 || y > HEIGHT - NPC_SIZE) vy *= -1;
          x = clamp(x, 0, WIDTH - NPC_SIZE);
          y = clamp(y, 0, HEIGHT - NPC_SIZE);
          return { ...t, x, y, vx, vy };
        });

        const playerCenter = { x: player.x + PLAYER_SIZE / 2, y: player.y + PLAYER_SIZE / 2 };

        if (!next.carryingPassenger) {
          const found = next.passengers.find((p) => distance(playerCenter, p) < 24);
          if (found) {
            next.carryingPassenger = found;
            next.passengers = next.passengers.filter((p) => p.id !== found.id);
            next.pickups += 1;
            next.cash += 4;
          }
        } else {
          const dest = next.carryingPassenger.destination;
          if (distance(playerCenter, dest) < 26) {
            next.completedTrips += 1;
            next.cash += 12;
            next.profit += 12;
            next.riders += 1;
            next.score += 10;
            next.carryingPassenger = null;
            next.passengers = [...next.passengers, createPassenger()];
          }
        }

        const taxiHit = next.taxis.some((t) => distance(playerCenter, t) < 22);
        if (taxiHit) {
          next.trust = clamp(next.trust - 1, 0, 100);
          next.regulation = clamp(next.regulation + 0.4, 0, 100);
        }

        if (next.roundClock <= 0 && next.selectedAction) {
          const aiAction = aiProfiles[next.aiKey].decide(next);
          next = applyActionToPlayer(next, next.selectedAction);
          next = applyActionToAI(next, aiAction);
          next = resolveRound(next, aiAction);
          next.selectedAction = null;
        }

        if (next.passengers.length < 5) next.passengers = [...next.passengers, createPassenger()];
        if (next.timeLeft <= 0) next.gameOver = true;
        next.score = Math.round(next.cash + next.marketShare + next.trust + next.completedTrips * 6 - next.regulation);
        return next;
      });
    }, 1000 / 12);

    return () => clearInterval(interval);
  }, [started, game?.gameOver, player.x, player.y]);

  const startGame = (platform, scenario, aiKey) => {
    setStarted(true);
    setGame(initialState(platform, scenario, aiKey));
    setPlayer({ x: 80, y: 220, vx: 0, vy: 0 });
  };

  if (!started || !game) return <StartScreen onStart={startGame} />;

  const isUber = game.platform === "Uber";
  const theme = isUber
    ? { primary: "bg-black", accent: "text-black", panel: "from-slate-100 to-slate-200" }
    : { primary: "bg-pink-600", accent: "text-pink-700", panel: "from-pink-50 to-fuchsia-100" };

  const endings = [
    game.cash > 140 && game.regulation < 55 && game.marketShare > 45 && "Sustainable Winner",
    game.cash > 100 && game.regulation > 70 && "Regulated Growth",
    game.marketShare > 52 && game.cash < 90 && "Price War Champion",
    game.cash <= 0 && "Burned by Subsidies",
    game.taxiShare > 40 && "Taxi Comeback",
  ].filter(Boolean);

  return (
    <div className={`min-h-screen bg-gradient-to-br ${theme.panel} p-4 md:p-6`}>
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
          <Card className="overflow-hidden rounded-3xl border-0 shadow-xl">
            <CardHeader className={`flex flex-row items-center justify-between ${isUber ? "bg-black text-white" : "bg-pink-600 text-white"}`}>
              <div>
                <CardTitle className="text-2xl">Ride War City Map</CardTitle>
                <p className="mt-1 text-sm opacity-90">Drive, pick up riders, and survive the platform rivalry.</p>
              </div>
              <div className="flex items-center gap-2">
                <PlatformBadge platform={game.platform} />
                <Badge variant="secondary" className="bg-white/20 text-white">vs {game.platform === "Uber" ? "Lyft" : "Uber"}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="mb-4 grid gap-3 md:grid-cols-3">
                <Metric label="Cash" value={`$${Math.round(game.cash)}`} icon={DollarSign} sub="Spend too much and your platform becomes fragile." />
                <Metric label="Market Share" value={`${game.marketShare}%`} icon={Users} sub={`Taxi share: ${Math.round(game.taxiShare)}%`} />
                <Metric label="Regulation Heat" value={`${Math.round(game.regulation)} / 100`} icon={Siren} sub="Too high and City Hall can punish both sides." />
              </div>

              <div className="rounded-[28px] border bg-slate-900 p-3 shadow-inner">
                <div className="relative overflow-hidden rounded-[22px] bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.08),_transparent_30%),linear-gradient(180deg,#1f2937_0%,#0f172a_100%)]" style={{ width: WIDTH, height: HEIGHT }}>
                  <div className="absolute inset-0 opacity-30">
                    <div className="absolute left-0 top-1/2 h-[2px] w-full bg-white/20" />
                    <div className="absolute left-1/3 top-0 h-full w-[2px] bg-white/10" />
                    <div className="absolute left-2/3 top-0 h-full w-[2px] bg-white/10" />
                    <div className="absolute left-0 top-1/4 h-[2px] w-full bg-white/10" />
                    <div className="absolute left-0 top-3/4 h-[2px] w-full bg-white/10" />
                  </div>

                  <div className="absolute left-5 top-5 rounded-xl bg-white/10 px-3 py-2 text-xs text-white backdrop-blur">
                    Scenario: {game.scenario.title}
                  </div>

                  {game.passengers.map((p) => (
                    <div key={p.id}>
                      <motion.div
                        className="absolute rounded-full border-2 border-white bg-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.8)]"
                        style={{ left: p.x, top: p.y, width: 14, height: 14 }}
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 1.4, repeat: Infinity }}
                      />
                      <div className="absolute text-[10px] text-emerald-200" style={{ left: p.x + 12, top: p.y - 2 }}>rider</div>
                    </div>
                  ))}

                  {game.taxis.map((t) => (
                    <div key={t.id} className="absolute rounded-md bg-yellow-400 shadow" style={{ left: t.x, top: t.y, width: NPC_SIZE, height: NPC_SIZE }} />
                  ))}

                  {game.carryingPassenger ? (
                    <>
                      <div className="absolute rounded-full border-2 border-dashed border-cyan-300" style={{ left: game.carryingPassenger.destination.x - 10, top: game.carryingPassenger.destination.y - 10, width: 30, height: 30 }} />
                      <div className="absolute text-[10px] text-cyan-200" style={{ left: game.carryingPassenger.destination.x + 18, top: game.carryingPassenger.destination.y - 6 }}>dropoff</div>
                    </>
                  ) : null}

                  <motion.div
                    className={`absolute rounded-lg ${isUber ? "bg-white" : "bg-pink-300"} shadow-[0_0_18px_rgba(255,255,255,0.28)]`}
                    style={{ left: player.x, top: player.y, width: PLAYER_SIZE, height: PLAYER_SIZE }}
                    animate={{ rotate: [0, 2, -2, 0] }}
                    transition={{ duration: 0.35, repeat: Infinity }}
                  />

                  <div className="absolute bottom-4 left-4 right-4 grid gap-2 md:grid-cols-3">
                    <div className="rounded-xl bg-black/35 p-2 text-xs text-white backdrop-blur">Trips completed: {game.completedTrips}</div>
                    <div className="rounded-xl bg-black/35 p-2 text-xs text-white backdrop-blur">Carrying rider: {game.carryingPassenger ? "Yes" : "No"}</div>
                    <div className="rounded-xl bg-black/35 p-2 text-xs text-white backdrop-blur">Use WASD or arrow keys to move</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            <Card className="rounded-3xl border-0 shadow-xl">
              <CardHeader>
                <CardTitle className="text-xl">Round control</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm text-slate-600">
                    <span>Round {Math.min(game.round, 6)} / 6</span>
                    <span>{Math.ceil(game.roundClock)}s to lock action</span>
                  </div>
                  <Progress value={(game.roundClock / ROUND_SECONDS) * 100} />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm text-slate-600">
                    <span>Game time</span>
                    <span>{Math.ceil(game.timeLeft)}s left</span>
                  </div>
                  <Progress value={(game.timeLeft / GAME_SECONDS) * 100} />
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                  <div className="font-medium text-slate-900">Current headline</div>
                  <div className="mt-1">{game.headline}</div>
                </div>
                {game.userReaction ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                    <div className="font-medium text-emerald-800">User reaction</div>
                    <div className="mt-1 text-emerald-700">
                      {game.userReaction.target} posted a {game.userReaction.offer}. Estimated user clicks: {game.userReaction.clicks}.
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-0 shadow-xl">
              <CardHeader>
                <CardTitle className="text-xl">Choose your move</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                  {Object.entries(actionDefs).map(([key, config]) => {
                    const Icon = config.icon;
                    const active = game.selectedAction === key;
                    return (
                      <button
                        key={key}
                        className={`rounded-2xl border p-4 text-left transition ${active ? "border-slate-900 bg-slate-900 text-white" : "bg-white hover:bg-slate-50"}`}
                        onClick={() => setGame((prev) => ({ ...prev, selectedAction: key }))}
                        disabled={game.gameOver}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`rounded-xl p-2 ${active ? "bg-white/15" : "bg-slate-100"}`}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-medium">{config.label}</div>
                            <div className={`mt-1 text-sm ${active ? "text-slate-200" : "text-slate-600"}`}>{config.desc}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
          <Card className="rounded-3xl border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg">Platform dashboard</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <Metric label="Riders" value={Math.round(game.riders)} icon={Users} sub={`AI riders: ${Math.round(game.aiRiders)}`} />
              <Metric label="Drivers" value={Math.round(game.drivers)} icon={Car} sub={`AI drivers: ${Math.round(game.aiDrivers)}`} />
              <Metric label="Trust" value={`${Math.round(game.trust)}%`} icon={ShieldAlert} sub={`AI trust: ${Math.round(game.aiTrust)}%`} />
              <Metric label="Profit" value={`$${Math.round(game.profit)}`} icon={Building2} sub={`Last move: ${game.playerLastMove}`} />
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg">Narrative feed</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {game.log.map((item, idx) => (
                <div key={idx} className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg">Game theory lens</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium text-slate-900">Cooperation path</div>
                <div className="mt-1">If both platforms keep prices and incentives relatively stable, both sides can preserve stronger profits over time.</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium text-slate-900">Defection path</div>
                <div className="mt-1">If one side cuts fares or heavily subsidizes first, it can steal short-term demand, but the rival may retaliate and trigger a price war.</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="font-medium text-slate-900">External pressure</div>
                <div className="mt-1">Taxi pressure and city regulation reshape the game, so this is not just two firms fighting in isolation.</div>
              </div>
            </CardContent>
          </Card>
        </div>

        {game.gameOver ? (
          <Card className="rounded-3xl border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl">Run complete</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm text-slate-500">Final score</div>
                  <div className="mt-1 text-4xl font-semibold text-slate-900">{Math.round(game.score)}</div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm text-slate-500">Ending</div>
                  <div className="mt-1 text-xl font-semibold text-slate-900">{endings[0] || "Unstable City"}</div>
                  <div className="mt-2 text-sm text-slate-700">
                    {game.cash > 120 && game.regulation < 60
                      ? "You kept a workable balance between rivalry and restraint."
                      : game.regulation > 75
                      ? "Your market strategy brought growth, but the city pushed back hard."
                      : game.cash < 90
                      ? "You chased demand too aggressively and paid for it."
                      : "The city stayed contested, messy, and politically unstable."}
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="rounded-2xl border p-4 text-sm text-slate-700">
                  <div className="font-medium text-slate-900">What this run shows</div>
                  <div className="mt-2">
                    In repeated competition, both platforms understand that stable prices can preserve profit. But every round creates an incentive to defect through fare cuts, rider promotions, or driver bonuses. Once that spiral starts, taxi resistance and regulation often intensify, showing how a local market decision can scale into a broader economic conflict.
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={() => startGame(game.platform, scenarios[randInt(0, scenarios.length - 1)], game.aiKey)}>Play again</Button>
                  <Button variant="outline" onClick={() => { setStarted(false); setGame(null); }}>Back to start</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
