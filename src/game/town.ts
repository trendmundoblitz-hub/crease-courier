export interface TownItem {
  id: string;
  name: string;
  cost: number;
  kind: "building" | "character";
  deluxe?: boolean;
  color: string;
}

export const TOWN_ITEMS: TownItem[] = [
  { id: "stall", name: "Stall", cost: 20, kind: "building", color: "#e36b4a" },
  { id: "house", name: "House", cost: 30, kind: "building", color: "#c4922a" },
  { id: "bakery", name: "Bakery", cost: 40, kind: "building", color: "#d9844a" },
  { id: "tower", name: "Tower", cost: 55, kind: "building", color: "#2f7d78" },
  { id: "fountain", name: "Fountain", cost: 70, kind: "building", color: "#5b8def" },
  { id: "fox", name: "Fox", cost: 25, kind: "character", color: "#e36b4a" },
  { id: "bunny", name: "Bunny", cost: 25, kind: "character", color: "#d9c4a8" },
  { id: "owl", name: "Owl", cost: 35, kind: "character", color: "#7a5ea7" },
  { id: "lantern", name: "Lantern", cost: 15, kind: "building", deluxe: true, color: "#e0b14a" },
  { id: "cart", name: "Cart", cost: 15, kind: "building", deluxe: true, color: "#8a5a3a" },
  { id: "banner", name: "Banner", cost: 15, kind: "character", deluxe: true, color: "#c45c7a" },
];

export const TOWN_SLOTS = 12;

export function townItem(id: string): TownItem | undefined {
  return TOWN_ITEMS.find((item) => item.id === id);
}
