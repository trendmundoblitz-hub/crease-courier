# Crease Courier

A portrait paper-folding puzzle. Fold the city so printed streets meet, then send the animal couriers along the route.

## Play locally

```bash
npm install
npm run dev
```

The first launch opens level 1. Later visits open the menu.

```bash
npm test
npm run solve
npm run build
npm run preview
```

`npm test` checks that all 40 campaign levels are solvable and that the daily and endless generators only emit solvable puzzles.

## GitHub Pages

`vite.config.ts` sets `base: "./"`, so the production build uses relative asset paths. After `npm run build`, publish the contents of `dist/` to GitHub Pages. The same build works at the site root and under a project path such as `https://<user>.github.io/crease-courier/`.

## Modes

- Campaign: 40 free levels. Later levels stay locked until the previous one is cleared.
- Daily: one generated puzzle per UTC date, with a share card and a streak that forgives one missed day each week.
- Endless: a 4-minute run of generated deliveries, combos, and a personal best.
- Town: wins earn coins. Spend them on buildings and characters. Placed pieces stay put.

## Monetization

Ads and purchases sit behind mock interfaces in `src/game/monetization.ts`, ready to swap for AdMob and store billing.

- 2 free hints per day, or 5 with Deluxe.
- Optional rewarded ads: hint, +2 folds once per level, double coins, one endless revive.
- No banners.
- Interstitials only after a win, never on day 1, never before level 10, at most every 3 wins and 3 minutes, and skipped once after a rewarded ad.
- Remove Ads $3.99 and Deluxe $6.99 are placeholders.

## Wrap with Capacitor

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npm run build
npx cap add ios
npx cap add android
npx cap sync
npx cap open ios
npx cap open android
```

`capacitor.config.ts` points `webDir` at `dist`. After each web change, run `npm run build` and `npx cap sync`.
