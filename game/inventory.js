// inventory.js — seeds and harvest. Sunpatch Garden, from scratch.
// Coins buy seeds; seeds become plants; plants become harvest coins.
// The harvest basket on screen is the score the player can see growing.

import { CROPS } from './crops.js';

export function createInventory() {
  return {
    coins: 30,
    earned: 0,
    seeds: { radish: 3, lettuce: 2, carrot: 2, sunflower: 1, tomato: 1, pumpkin: 1 },
    harvested: { radish: 0, lettuce: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 },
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

// Harvest pays out immediately (auto-sell at the market stall).
export function addHarvest(inv, cropId, value) {
  inv.harvested[cropId] = (inv.harvested[cropId] || 0) + 1;
  inv.coins += value;
  inv.earned += value;
}

export function totalHarvested(inv) {
  return Object.values(inv.harvested).reduce((a, b) => a + b, 0);
}

export function totalSeeds(inv) {
  return Object.values(inv.seeds).reduce((a, b) => a + b, 0);
}
