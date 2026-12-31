import { analytics } from "../game/analytics.ts";
import { sfxCoin, sfxFail, sfxFold, sfxGo, sfxPop, sfxStep, sfxTap, sfxWin, setMuted } from "../game/audio.ts";
import { generateDaily, generateEndless } from "../game/generator.ts";
import { buzz } from "../game/haptics.ts";
import {
  boardFromLevel,
  canFold,
  checkSolution,
  cloneBoard,
  foldBoard,
} from "../game/engine.ts";
import { LEVELS, LEVEL_COUNT } from "../game/levels.ts";
import {
  createMockAds,
  createMockIap,
  interstitialAllowed,
  type ProductId,
  type RewardPlacement,
} from "../game/monetization.ts";
import { todayKey } from "../game/rng.ts";
import { hintFolds } from "../game/solver.ts";
import {
  freeHintAllowance,
  loadSave,
  markComplete,
  refreshDailyHints,
  writeSave,
  type SaveData,
} from "../game/storage.ts";
import { applyDailyStreak, emojiCard } from "../game/streak.ts";
import { TOWN_ITEMS } from "../game/town.ts";
import type { Board, Edge, LevelDef } from "../game/types.ts";
import { drawScene, drawTown, hitEdge, type FoldAnim, type RunAnim } from "../render/draw.ts";
import { icons } from "./icons.ts";

type Screen = "hub" | "levels" | "play" | "town" | "shop" | "daily";
type Mode = "campaign" | "daily" | "endless";
type Overlay =
  | "win"
  | "reward"
  | "interstitial"
  | "consent"
  | "stuck"
  | "share"
  | "revive"
  | "coach"
  | null;

interface PlayState {
  mode: Mode;
  level: LevelDef;
  board: Board;
  foldsLeft: number;
  history: Array<{ board: Board; foldsLeft: number }>;
  fold: FoldAnim | null;
  run: RunAnim | null;
  hintEdge: Edge | null;
  won: boolean;
  busy: boolean;
  bonusFoldsUsed: boolean;
  coinsEarned: number;
  doubled: boolean;
}

const TEACH: Record<string, string> = {
  fold: "Tap the glowing edge to fold the paper inward. Streets on the folded flap land on the next row.",
  mirror: "A fold flips the picture. A road that pointed right will point left after a side fold.",
  window: "The outlined cut-out is a window. Streets underneath show through and can join the route.",
  pair: "Two couriers, two doors. Both animals need a street to their own door.",
  blank: "Plain paper is solid. If it lands on top, it covers the street below.",
  order: "Fold order matters. A blank sheet can hide a road if it lands last.",
};

export function startApp(root: HTMLElement): void {
  let save = refreshDailyHints(loadSave());
  setMuted(save.muted);
  let screen: Screen = save.completed.length === 0 && !save.seenHub ? "play" : "hub";
  let play: PlayState | null = null;
  let overlay: Overlay = save.consent === "unknown" ? "consent" : null;
  let pendingReward: RewardPlacement | null = null;
  let townPick: string | null = null;
  let shareText = "";
  let endlessScore = 0;
  let endlessCombo = 1;
  let endlessWave = 0;
  let endlessEndsAt = 0;
  let endlessSeed = Date.now() >>> 0;
  let endlessRevived = false;
  let raf = 0;
  const canvas = document.createElement("canvas");

  const ads = createMockAds((kind) => showAdModal(kind));
  const iap = createMockIap((product) => buyProduct(product));

  const persist = (next: SaveData) => {
    save = refreshDailyHints(next);
    writeSave(save);
    setMuted(save.muted);
  };

  const startPlay = (mode: Mode, level: LevelDef) => {
    play = {
      mode,
      level,
      board: boardFromLevel(level),
      foldsLeft: level.maxFolds,
      history: [],
      fold: null,
      run: null,
      hintEdge: null,
      won: false,
      busy: false,
      bonusFoldsUsed: false,
      coinsEarned: 0,
      doubled: false,
    };
    overlay = save.consent === "unknown" ? "consent" : level.teach && mode === "campaign" ? "coach" : null;
    screen = "play";
    analytics.track("level_start", { mode, level: level.id });
    render();
  };

  const openCampaign = (index: number) => startPlay("campaign", LEVELS[index]!);

  const resizeCanvas = () => {
    const stage = root.querySelector<HTMLElement>(".stage, .town-stage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const loop = (time: number) => {
    const ctx = canvas.getContext("2d");
    const stage = root.querySelector<HTMLElement>(".stage, .town-stage");
    if (ctx && stage) {
      const rect = stage.getBoundingClientRect();
      if (screen === "play" && play) {
        const pulse =
          play.level.teach && play.history.length === 0 && !play.fold
            ? hintFolds(boardFromLevel(play.level), play.level.maxFolds)?.[0] ?? null
            : null;
        drawScene(ctx, rect.width, rect.height, play.fold?.board ?? play.board, {
          fold: play.fold,
          run: play.run,
          pulse,
          hintEdge: play.hintEdge,
          highlightWindows: play.level.teach === "window",
          time,
        });
      } else if (screen === "town") {
        drawTown(ctx, rect.width, rect.height, save.townPlaced, time);
      }
    }
    if (screen === "play" && play?.mode === "endless") {
      const left = Math.max(0, endlessEndsAt - Date.now());
      const chip = root.querySelector(".timer");
      if (chip) chip.textContent = `${Math.ceil(left / 1000)}s`;
      if (left <= 0 && !play.busy && overlay !== "revive" && overlay !== "win") endEndless();
    }
    raf = requestAnimationFrame(loop);
  };

  const render = () => {
    root.innerHTML = "";
    const shell = document.createElement("div");
    shell.className = "shell";
    root.append(shell);
    if (screen === "hub") renderHub(shell);
    else if (screen === "levels") renderLevels(shell);
    else if (screen === "town") renderTown(shell);
    else if (screen === "shop") renderShop(shell);
    else if (screen === "daily") renderDaily(shell);
    else renderPlay(shell);
    if (overlay === "consent") showConsent(shell);
    requestAnimationFrame(() => requestAnimationFrame(() => resizeCanvas()));
  };

  const renderHub = (shell: HTMLElement) => {
    shell.innerHTML = `
      <div class="title-screen">
        <h1 class="wordmark">Crease<span>Courier</span></h1>
        <div class="level-chip coin-chip">${save.coins} coins · 🔥 ${save.streak} · ★ ${save.endlessBest}</div>
        <div class="hub-grid">
          <button class="hub-btn" data-play>Play ${Math.min(save.unlocked, LEVEL_COUNT)}</button>
          <button class="hub-btn" data-levels>Levels</button>
          <button class="hub-btn" data-daily>Daily</button>
          <button class="hub-btn" data-endless>Endless</button>
          <button class="hub-btn" data-town>Town</button>
          <button class="hub-btn" data-shop>Shop</button>
        </div>
      </div>
    `;
    shell.querySelector("[data-play]")?.addEventListener("click", () => openCampaign(Math.min(save.unlocked, LEVEL_COUNT) - 1));
    shell.querySelector("[data-levels]")?.addEventListener("click", () => {
      screen = "levels";
      render();
    });
    shell.querySelector("[data-daily]")?.addEventListener("click", () => {
      screen = "daily";
      render();
    });
    shell.querySelector("[data-endless]")?.addEventListener("click", startEndless);
    shell.querySelector("[data-town]")?.addEventListener("click", () => {
      screen = "town";
      render();
    });
    shell.querySelector("[data-shop]")?.addEventListener("click", () => {
      screen = "shop";
      render();
    });
  };

  const renderLevels = (shell: HTMLElement) => {
    shell.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-hub aria-label="Menu">${icons.back}</button>
        <div class="level-chip">${save.completed.length}/${LEVEL_COUNT}</div>
        <div class="level-chip coin-chip">${save.coins}</div>
      </div>
      <div class="level-grid"></div>
    `;
    const grid = shell.querySelector<HTMLElement>(".level-grid")!;
    LEVELS.forEach((level, index) => {
      const btn = document.createElement("button");
      const locked = level.id > save.unlocked;
      btn.className = `level-tile${locked ? " locked" : ""}${save.completed.includes(level.id) ? " done" : ""}`;
      btn.textContent = String(level.id);
      btn.disabled = locked;
      btn.addEventListener("click", () => openCampaign(index));
      grid.append(btn);
    });
    shell.querySelector("[data-hub]")?.addEventListener("click", goHub);
  };

  const renderDaily = (shell: HTMLElement) => {
    const today = todayKey();
    const done = save.dailyDate === today && save.dailyDone;
    shell.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-hub aria-label="Menu">${icons.back}</button>
        <div class="level-chip">Daily</div>
        <div class="level-chip">🔥 ${save.streak}</div>
      </div>
      <div class="panel-screen">
        <h2>${today}</h2>
        <p class="muted">${done ? "Today's route is done." : "One shared puzzle for everyone today."}</p>
        <button class="shop-btn" data-start>${done ? "Replay" : "Start"}</button>
        ${done ? `<button class="shop-btn secondary" data-share>Share result</button>` : ""}
      </div>
    `;
    shell.querySelector("[data-hub]")?.addEventListener("click", goHub);
    shell.querySelector("[data-start]")?.addEventListener("click", () => {
      startPlay("daily", generateDaily(today).level);
    });
    shell.querySelector("[data-share]")?.addEventListener("click", () => {
      shareText = emojiCard(today, save.dailyFolds, generateDaily(today).level.par ?? 1, save.streak);
      overlay = "share";
      screen = "play";
      if (!play) startPlay("daily", generateDaily(today).level);
      overlay = "share";
      render();
    });
  };

  const renderTown = (shell: HTMLElement) => {
    shell.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-hub aria-label="Menu">${icons.back}</button>
        <div class="level-chip coin-chip">${save.coins}</div>
        <button class="icon-btn" data-play aria-label="Play">${icons.play}</button>
      </div>
      <div class="town-stage"></div>
      <div class="tray"></div>
    `;
    shell.querySelector(".town-stage")?.append(canvas);
    const tray = shell.querySelector<HTMLElement>(".tray")!;
    TOWN_ITEMS.filter((item) => !item.deluxe || save.deluxe).forEach((item) => {
      const owned = save.townOwned.includes(item.id);
      const btn = document.createElement("button");
      btn.textContent = owned ? item.name : `${item.name} ${item.cost}`;
      btn.disabled = !owned && save.coins < item.cost;
      if (townPick === item.id) btn.classList.add("selected");
      btn.addEventListener("click", () => {
        if (!owned) {
          if (save.coins < item.cost) return;
          persist({
            ...save,
            coins: save.coins - item.cost,
            townOwned: [...save.townOwned, item.id],
          });
          sfxCoin();
          townPick = item.id;
          render();
          return;
        }
        townPick = townPick === item.id ? null : item.id;
        render();
      });
      tray.append(btn);
    });
    canvas.onpointerdown = (event) => {
      if (!townPick) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const slot = townSlotAt(rect.width, rect.height, x, y);
      if (slot < 0) return;
      const placed = save.townPlaced.filter((p) => p.slot !== slot && p.id !== townPick);
      persist({ ...save, townPlaced: [...placed, { id: townPick, slot }] });
      sfxPop();
      render();
    };
    shell.querySelector("[data-hub]")?.addEventListener("click", goHub);
    shell.querySelector("[data-play]")?.addEventListener("click", () => openCampaign(Math.min(save.unlocked, LEVEL_COUNT) - 1));
  };

  const renderShop = (shell: HTMLElement) => {
    shell.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-hub aria-label="Menu">${icons.back}</button>
        <div class="level-chip">Shop</div>
        <span></span>
      </div>
      <div class="panel-screen">
        <h2>Store</h2>
        <p class="muted">Placeholder purchases. No real payments.</p>
        <button class="shop-btn" data-buy="remove_ads">${save.removeAds || save.deluxe ? "Remove Ads owned" : `Remove Ads ${iap.price("remove_ads")}`}</button>
        <button class="shop-btn" data-buy="deluxe">${save.deluxe ? "Deluxe owned" : `Deluxe ${iap.price("deluxe")}`}</button>
        <p class="muted">Remove Ads stops interstitials. Rewarded ads stay optional. Deluxe adds the town pack and 5 daily hints.</p>
      </div>
    `;
    shell.querySelector("[data-hub]")?.addEventListener("click", goHub);
    shell.querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        void iap.purchase(btn.dataset.buy as ProductId).then(() => render());
      });
    });
  };

  const renderPlay = (shell: HTMLElement) => {
    if (!play) {
      openCampaign(0);
      return;
    }
    const label =
      play.mode === "campaign" ? String(play.level.id) : play.mode === "daily" ? "Daily" : `${endlessScore}`;
    const pips = Array.from({ length: play.level.maxFolds + (play.bonusFoldsUsed ? 2 : 0) }, (_, i) => {
      const spent = i >= play!.foldsLeft;
      return `<span class="pip${spent ? " spent" : ""}"></span>`;
    }).join("");
    const endlessMeta =
      play.mode === "endless"
        ? `<div class="fold-pips endless-meta"><span>x${endlessCombo}</span><span>★ ${save.endlessBest}</span></div>`
        : "";
    shell.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-hub aria-label="Menu">${icons.menu}</button>
        <div class="level-chip">${label}</div>
        <div class="level-chip coin-chip timer">${play.mode === "endless" ? "" : save.coins}</div>
      </div>
      <div class="fold-pips">${pips}</div>
      ${endlessMeta}
      ${overlay === "coach" && play.level.teach ? `<div class="coach">${TEACH[play.level.teach]}</div>` : ""}
      <div class="stage"></div>
      <div class="toolbar">
        <button class="icon-btn" data-undo aria-label="Undo">${icons.undo}</button>
        <button class="icon-btn" data-reset aria-label="Reset">${icons.reset}</button>
        <button class="icon-btn" data-hint aria-label="Hint">${icons.hint}</button>
      </div>
      <div class="bottombar">
        <button class="go-btn" data-go-run aria-label="Go">${icons.go}</button>
      </div>
    `;
    const stage = shell.querySelector<HTMLElement>(".stage")!;
    stage.append(canvas);
    shell.querySelector("[data-hub]")?.addEventListener("click", goHub);
    shell.querySelector("[data-undo]")?.addEventListener("click", undo);
    shell.querySelector("[data-reset]")?.addEventListener("click", resetPlay);
    shell.querySelector("[data-hint]")?.addEventListener("click", () => void requestHint());
    shell.querySelector("[data-go-run]")?.addEventListener("click", runCouriers);
    canvas.onpointerdown = onBoardPointer;
    if (overlay === "coach") {
      stage.addEventListener("pointerdown", () => {
        overlay = null;
        render();
      }, { once: true });
    }
    if (overlay === "win") showWin(stage);
    if (overlay === "reward" || overlay === "interstitial") showAdCard(stage);
    if (overlay === "stuck") showStuck(stage);
    if (overlay === "share") showShare(stage);
    if (overlay === "revive") showRevive(stage);
  };

  const goHub = () => {
    persist({ ...save, seenHub: true });
    screen = "hub";
    overlay = null;
    render();
  };

  const onBoardPointer = (event: PointerEvent) => {
    if (!play || play.busy || play.fold || play.run || (overlay && overlay !== "coach")) return;
    if (overlay === "coach") {
      overlay = null;
    }
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const layout = drawScene(ctx, rect.width, rect.height, play.board, { time: 0 });
    const edge = hitEdge(layout, play.board, event.clientX - rect.left, event.clientY - rect.top);
    if (!edge || !canFold(play.board, edge) || play.foldsLeft <= 0) {
      if (play.foldsLeft <= 0 && !play.bonusFoldsUsed && !checkSolution(play.board).solved) {
        overlay = "stuck";
        render();
      }
      return;
    }
    beginFold(edge);
  };

  const beginFold = (edge: Edge) => {
    if (!play) return;
    play.busy = true;
    play.hintEdge = null;
    overlay = null;
    play.history.push({ board: cloneBoard(play.board), foldsLeft: play.foldsLeft });
    const start = performance.now();
    const board = play.board;
    play.fold = { edge, t: 0, board };
    sfxFold();
    buzz(12);
    const tick = (now: number) => {
      if (!play?.fold) return;
      play.fold.t = Math.min(1, (now - start) / 560);
      if (play.fold.t < 1) {
        requestAnimationFrame(tick);
        return;
      }
      play.board = foldBoard(board, edge);
      play.foldsLeft -= 1;
      play.fold = null;
      play.busy = false;
      if (play.foldsLeft <= 0 && !checkSolution(play.board).solved && !play.bonusFoldsUsed) overlay = "stuck";
      render();
    };
    requestAnimationFrame(tick);
  };

  const undo = () => {
    if (!play || play.busy || play.history.length === 0) return;
    sfxTap();
    const prev = play.history.pop()!;
    play.board = prev.board;
    play.foldsLeft = prev.foldsLeft;
    play.run = null;
    play.hintEdge = null;
    overlay = null;
    render();
  };

  const resetPlay = () => {
    if (!play || play.busy) return;
    startPlay(play.mode, play.level);
  };

  const requestHint = async () => {
    if (!play || play.busy) return;
    sfxTap();
    const freeLeft = freeHintAllowance(save) - save.hintsUsedToday;
    if (freeLeft > 0) {
      persist({ ...save, hintsUsedToday: save.hintsUsedToday + 1 });
      applyHint();
      return;
    }
    pendingReward = "hint";
    const ok = await ads.showRewarded("hint");
    pendingReward = null;
    if (ok) applyHint();
    else {
      overlay = null;
      render();
    }
  };

  const applyHint = () => {
    if (!play) return;
    const folds = hintFolds(play.board, Math.max(play.foldsLeft, 1));
    if (!folds || folds.length === 0) {
      play.hintEdge = null;
      render();
      return;
    }
    play.hintEdge = folds[0] ?? null;
    render();
  };

  const runCouriers = () => {
    if (!play || play.busy || play.fold) return;
    play.busy = true;
    sfxGo();
    buzz(8);
    const result = checkSolution(play.board);
    const start = performance.now();
    const duration = 420 + result.paths.reduce((n, p) => n + p.cells.length, 0) * 90;
    play.run = {
      t: 0,
      paths: result.paths.map((p) => p.cells),
      ids: result.paths.map((p) => p.id),
      reached: result.paths.map((p) => p.reached),
    };
    const tick = (now: number) => {
      if (!play?.run) return;
      play.run.t = Math.min(1, (now - start) / duration);
      if (play.run.t < 1) {
        if (Math.floor(play.run.t * 8) !== Math.floor((play.run.t - 0.02) * 8)) sfxStep();
        requestAnimationFrame(tick);
        return;
      }
      play.busy = false;
      if (result.solved) void onWin();
      else {
        sfxFail();
        buzz(30);
        analytics.track("level_fail", { mode: play.mode, level: play.level.id });
        play.run = null;
        render();
      }
    };
    requestAnimationFrame(tick);
  };

  const onWin = async () => {
    if (!play) return;
    sfxWin();
    buzz([16, 30, 16]);
    const coins = play.mode === "endless" ? 8 + endlessCombo * 2 : 12 + play.foldsLeft * 2;
    play.coinsEarned = coins;
    play.won = true;
    persist({ ...save, coins: save.coins + coins, winsSinceInterstitial: save.winsSinceInterstitial + 1 });
    sfxCoin();
    analytics.track("level_complete", { mode: play.mode, level: play.level.id, coins });

    if (play.mode === "campaign") {
      persist(markComplete(save, play.level.id, LEVEL_COUNT));
      if (play.level.id === 1 || play.level.teach === "window") {
        persist({ ...save, tutorialDone: true });
        analytics.track("tutorial_complete", { level: play.level.id });
      }
    }
    if (play.mode === "daily") {
      const today = todayKey();
      const folds = play.history.length;
      persist({
        ...applyDailyStreak(save, today),
        dailyDate: today,
        dailyDone: true,
        dailyFolds: folds,
      });
      shareText = emojiCard(today, folds, play.level.par ?? folds, save.streak);
    }
    if (play.mode === "endless") {
      endlessScore += 100 * endlessCombo;
      endlessCombo += 1;
      if (endlessScore > save.endlessBest) persist({ ...save, endlessBest: endlessScore });
      endlessWave += 1;
      startPlay("endless", generateEndless(endlessSeed, endlessWave).level);
      return;
    }

    overlay = "win";
    render();
    if (play.mode === "campaign" && interstitialAllowed(save, play.level.id)) {
      overlay = "interstitial";
      render();
      await ads.showInterstitial();
    } else if (save.skipNextInterstitial) {
      persist({ ...save, skipNextInterstitial: false });
    }
  };

  const showWin = (stage: HTMLElement) => {
    if (!play) return;
    const card = document.createElement("div");
    card.className = "overlay";
    card.innerHTML = `
      <div class="card">
        <div class="level-chip">+${play.coinsEarned} coins</div>
        <button data-double>${play.doubled ? "Doubled" : "Double coins"}</button>
        <button data-next aria-label="Next">${icons.next}</button>
        ${play.mode === "daily" ? `<button class="secondary" data-share>Share</button>` : ""}
        <button class="secondary" data-hub>Menu</button>
      </div>
    `;
    stage.append(card);
    card.querySelector("[data-double]")?.addEventListener("click", () => {
      if (!play || play.doubled) return;
      pendingReward = "double";
      void ads.showRewarded("double").then((ok) => {
        if (ok) grantReward("double");
        pendingReward = null;
        overlay = play?.won ? "win" : null;
        render();
      });
    });
    card.querySelector("[data-next]")?.addEventListener("click", () => {
      if (!play) return;
      if (play.mode === "campaign" && play.level.id < LEVEL_COUNT) openCampaign(play.level.id);
      else goHub();
    });
    card.querySelector("[data-share]")?.addEventListener("click", () => {
      overlay = "share";
      render();
    });
    card.querySelector("[data-hub]")?.addEventListener("click", goHub);
  };

  const showAdCard = (stage: HTMLElement) => {
    const card = document.createElement("div");
    card.className = "overlay";
    const rewarded = overlay === "reward";
    card.innerHTML = `
      <div class="card">
        <h2>${rewarded ? "Optional ad" : "Short break"}</h2>
        <p>${rewarded ? "Mock rewarded ad. No real network." : "Mock interstitial. No real network."}</p>
        <button data-finish>${rewarded ? "Watch" : "Continue"}</button>
        ${rewarded ? `<button class="secondary" data-cancel>Cancel</button>` : ""}
      </div>
    `;
    stage.append(card);
    card.querySelector("[data-finish]")?.addEventListener("click", () => finishAd(true));
    card.querySelector("[data-cancel]")?.addEventListener("click", () => finishAd(false));
  };

  let adWait: ((ok: boolean) => void) | null = null;
  const showAdModal = (kind: "rewarded" | "interstitial") =>
    new Promise<boolean>((resolve) => {
      overlay = kind === "rewarded" ? "reward" : "interstitial";
      adWait = resolve;
      render();
    });

  const finishAd = (ok: boolean) => {
    analytics.track("ad_view", { ok, placement: pendingReward ?? overlay ?? "ad" });
    const done = adWait;
    adWait = null;
    if (overlay === "reward" && ok) persist({ ...save, skipNextInterstitial: true });
    if (overlay === "interstitial") {
      persist({ ...save, winsSinceInterstitial: 0, lastInterstitialAt: Date.now() });
    }
    pendingReward = null;
    overlay = play?.won ? "win" : null;
    render();
    done?.(ok);
  };

  const grantReward = (placement: RewardPlacement) => {
    if (!play) return;
    if (placement === "hint") applyHint();
    if (placement === "folds") {
      play.foldsLeft += 2;
      play.bonusFoldsUsed = true;
    }
    if (placement === "double" && !play.doubled) {
      persist({ ...save, coins: save.coins + play.coinsEarned });
      play.doubled = true;
      play.coinsEarned *= 2;
    }
    if (placement === "revive") {
      endlessEndsAt = Date.now() + 30000;
      endlessRevived = true;
    }
  };

  const showStuck = (stage: HTMLElement) => {
    const card = document.createElement("div");
    card.className = "overlay";
    card.innerHTML = `
      <div class="card">
        <h2>Need a crease?</h2>
        <p>Watch an optional ad for 2 more folds. Once per level.</p>
        <button data-more>Watch for +2 folds</button>
        <button class="secondary" data-cancel>Keep trying</button>
      </div>
    `;
    stage.append(card);
    card.querySelector("[data-more]")?.addEventListener("click", () => {
      pendingReward = "folds";
      void ads.showRewarded("folds").then((ok) => {
        if (ok) grantReward("folds");
        pendingReward = null;
        overlay = null;
        render();
      });
    });
    card.querySelector("[data-cancel]")?.addEventListener("click", () => {
      overlay = null;
      render();
    });
  };

  const showShare = (stage: HTMLElement) => {
    const card = document.createElement("div");
    card.className = "overlay";
    card.innerHTML = `
      <div class="card">
        <div class="share-card">${shareText}</div>
        <button data-copy>Share</button>
        <button class="secondary" data-hub>Menu</button>
      </div>
    `;
    stage.append(card);
    card.querySelector("[data-copy]")?.addEventListener("click", () => {
      void navigator.clipboard?.writeText(shareText);
      if (navigator.share) void navigator.share({ text: shareText });
    });
    card.querySelector("[data-hub]")?.addEventListener("click", goHub);
  };

  const showRevive = (stage: HTMLElement) => {
    const card = document.createElement("div");
    card.className = "overlay";
    card.innerHTML = `
      <div class="card">
        <h2>Time</h2>
        <p>Score ${endlessScore}. Best ${save.endlessBest}.</p>
        ${endlessRevived ? "" : `<button data-revive>Watch to revive</button>`}
        <button class="secondary" data-hub>Menu</button>
      </div>
    `;
    stage.append(card);
    card.querySelector("[data-revive]")?.addEventListener("click", () => {
      pendingReward = "revive";
      void ads.showRewarded("revive").then((ok) => {
        if (ok) grantReward("revive");
        pendingReward = null;
        overlay = ok ? null : "revive";
        render();
      });
    });
    card.querySelector("[data-hub]")?.addEventListener("click", goHub);
  };

  const showConsent = (shell: HTMLElement) => {
    const card = document.createElement("div");
    card.className = "overlay";
    card.innerHTML = `
      <div class="card">
        <h2>Privacy</h2>
        <p>Placeholder EU consent. Ads stay mocked in this build.</p>
        <button data-yes>Allow</button>
        <button class="secondary" data-no>Decline</button>
      </div>
    `;
    shell.append(card);
    card.querySelector("[data-yes]")?.addEventListener("click", () => {
      persist({ ...save, consent: "granted" });
      overlay = play?.level.teach && play.mode === "campaign" ? "coach" : null;
      render();
    });
    card.querySelector("[data-no]")?.addEventListener("click", () => {
      persist({ ...save, consent: "denied" });
      overlay = play?.level.teach && play.mode === "campaign" ? "coach" : null;
      render();
    });
  };

  const buyProduct = async (product: ProductId) => {
    analytics.track("purchase", { product, mock: true });
    if (product === "remove_ads") persist({ ...save, removeAds: true });
    if (product === "deluxe") persist({ ...save, deluxe: true, removeAds: true });
    sfxCoin();
    return true;
  };

  const startEndless = () => {
    endlessScore = 0;
    endlessCombo = 1;
    endlessWave = 0;
    endlessSeed = Date.now() >>> 0;
    endlessRevived = false;
    endlessEndsAt = Date.now() + 4 * 60 * 1000;
    startPlay("endless", generateEndless(endlessSeed, 0).level);
  };

  const endEndless = () => {
    if (!play || play.mode !== "endless") return;
    if (!endlessRevived) {
      overlay = "revive";
      render();
      return;
    }
    overlay = "revive";
    render();
  };

  if (screen === "play") openCampaign(Math.min(save.unlocked, LEVEL_COUNT) - 1);
  else render();

  (window as Window & { __cc?: unknown }).__cc = {
    fold: (edge: Edge) => beginFold(edge),
    go: () => runCouriers(),
    screen: () => screen,
    won: () => Boolean(play?.won),
    level: () => play?.level.id ?? 0,
    mode: () => play?.mode ?? screen,
    consent: () => save.consent,
    startDaily: () => startPlay("daily", generateDaily(todayKey()).level),
    startEndless,
    score: () => endlessScore,
    combo: () => endlessCombo,
    solve: () => (play ? hintFolds(play.board, Math.max(play.foldsLeft, 1)) : null),
    foldsLeft: () => play?.foldsLeft ?? 0,
  };

  window.addEventListener("resize", resizeCanvas);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

function townSlotAt(width: number, height: number, x: number, y: number): number {
  const ground = height * 0.78;
  for (let slot = 0; slot < 12; slot++) {
    const col = slot % 4;
    const row = Math.floor(slot / 4);
    const sx = width * 0.16 + col * (width * 0.22);
    const sy = ground - 16 - row * 62;
    if (Math.abs(x - sx) < 24 && y < sy + 8 && y > sy - 52) return slot;
  }
  return -1;
}
