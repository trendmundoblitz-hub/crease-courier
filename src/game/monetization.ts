import type { SaveData } from "./storage.ts";

export type RewardPlacement = "hint" | "folds" | "double" | "revive";
export type ProductId = "remove_ads" | "deluxe";

export interface AdsApi {
  showRewarded(placement: RewardPlacement): Promise<boolean>;
  showInterstitial(): Promise<boolean>;
}

export interface IapApi {
  purchase(product: ProductId): Promise<boolean>;
  price(product: ProductId): string;
}

export const PRODUCT_PRICES: Record<ProductId, string> = {
  remove_ads: "$3.99",
  deluxe: "$6.99",
};

export function interstitialAllowed(save: SaveData, levelId: number, now = Date.now()): boolean {
  if (save.removeAds || save.deluxe) return false;
  if (save.firstPlayDate === new Date(now).toISOString().slice(0, 10)) return false;
  if (levelId < 10) return false;
  if (save.skipNextInterstitial) return false;
  if (save.winsSinceInterstitial < 3) return false;
  if (save.lastInterstitialAt && now - save.lastInterstitialAt < 3 * 60 * 1000) return false;
  return true;
}

export function createMockAds(show: (kind: "rewarded" | "interstitial", placement?: RewardPlacement) => Promise<boolean>): AdsApi {
  return {
    showRewarded: (placement) => show("rewarded", placement),
    showInterstitial: () => show("interstitial"),
  };
}

export function createMockIap(buy: (product: ProductId) => Promise<boolean>): IapApi {
  return {
    purchase: buy,
    price: (product) => PRODUCT_PRICES[product],
  };
}
