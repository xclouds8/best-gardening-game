// inventory.js — seeds and harvest. Sunpatch Garden, from scratch.
// Coins buy seeds; seeds become plants; plants become a harvest basket.
// The basket is sold with Sell All: harvest fills it (each crop's value is
// locked in at pick time — season star x2 and soil fertility both count),
// selling converts the whole basket to coins at once.

import { CROPS } from './crops.js';

export function createInventory() {
  return {
    coins: 30,
    earned: 0,
    basketGold: 0,
    seeds: { radish: 3, lettuce: 2, carrot: 2, strawberry: 2, pea: 1, sunflower: 1, tomato: 1, pumpkin: 1 },
    harvested: { radish: 0, lettuce: 0, carrot: 0, strawberry: 0, pea: 0, sunflower: 0, tomato: 0, pumpkin: 0 },
  };
}

export function seedCount(inv, cropId) {
  return inv.seeds[cropId] || 0;
}

export function buySeed(inv, cropId) {
  const c = CROPS[cropId];
  if (inv.coins < c.seed) return false;
  inv.coins -= c.seed;
  inv.seeds[cropId] = (inv.seeds[cropId] || 0) + 1;
  return true;
}

export function useSeed(inv, cropId) {
  if ((inv.seeds[cropId] || 0) <= 0) return false;
  inv.seeds[cropId] -= 1;
  return true;
}

// Harvest goes into the basket (no coins yet — sell with Sell All).
// `value` is the crop's worth at pick time (season star x2, soil fertility).
export function addHarvest(inv, cropId, value) {
  inv.harvested[cropId] = (inv.harvested[cropId] || 0) + 1;
  inv.basketGold += value;
}

// What the whole basket is worth right now.
export function basketValue(inv) {
  return inv.basketGold || 0;
}

// Sell everything in the basket: coins in, basket emptied, value returned.
export function sellAll(inv) {
  const value = basketValue(inv);
  if (value <= 0) return 0;
  for (const id of Object.keys(inv.harvested)) inv.harvested[id] = 0;
  inv.basketGold = 0;
  inv.coins += value;
  inv.earned += value;
  return value;
}

export function totalHarvested(inv) {
  return Object.values(inv.harvested).reduce((a, b) => a + b, 0);
}

export function totalSeeds(inv) {
  return Object.values(inv.seeds).reduce((a, b) => a + b, 0);
}
