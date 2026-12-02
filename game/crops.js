// crops.js — every crop's payoff schedule. Sunpatch Garden, written from scratch.
// Each crop pays on a different schedule: fast + cheap (radish) vs slow + rich
// (pumpkin). The season's star crop sells for double — the plant-now vs
// wait-for-season choice the whole game turns on.
// v3: 8 crops. Tomato and pea REGROW: after the first harvest they fruit
// again 2 days later (up to 2 extra harvests), so one planting can fill a
// Market Order. Strawberry is the quick 3-day berry.

export const CROPS = {
  radish: {
    name: 'Radish', seed: 2, sell: 6, days: 2, star: 'Winter',
    color: '#d94f5c', leaf: '#3f9e4d', blurb: 'Fast & hardy',
  },
  lettuce: {
    name: 'Lettuce', seed: 3, sell: 10, days: 3, star: 'Spring',
    color: '#7cc24a', leaf: '#4d9e3f', blurb: 'Spring star',
  },
  carrot: {
    name: 'Carrot', seed: 4, sell: 12, days: 3, star: 'Autumn',
    color: '#e8833a', leaf: '#3f9e4d', blurb: 'Autumn star',
  },
  strawberry: {
    name: 'Strawberry', seed: 3, sell: 9, days: 3, star: 'Spring',
    color: '#e0354f', leaf: '#3f9e4d', blurb: 'Sweet & quick',
  },
  pea: {
    name: 'Pea', seed: 4, sell: 14, days: 4, regrow: 2, regrows: 2, star: 'Autumn',
    color: '#58a34a', leaf: '#2f7d32', blurb: 'Trellised · regrows',
  },
  sunflower: {
    name: 'Sunflower', seed: 5, sell: 16, days: 4, star: 'Summer',
    color: '#f2c230', leaf: '#4d9e3f', blurb: 'Summer star',
  },
  tomato: {
    name: 'Tomato', plural: 'Tomatoes', seed: 6, sell: 20, days: 4, regrow: 2, regrows: 2, star: 'Summer',
    color: '#e2483d', leaf: '#2f7d32', blurb: 'Summer star · regrows',
  },
  pumpkin: {
    name: 'Pumpkin', seed: 8, sell: 30, days: 5, star: 'Autumn',
    color: '#ef7d1a', leaf: '#3f7d32', blurb: 'Autumn star · slow',
  },
};

export const CROP_ORDER = ['radish', 'lettuce', 'carrot', 'strawberry', 'pea', 'sunflower', 'tomato', 'pumpkin'];

export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Flowering', 'Ready'];

// Growth stage 0..4 from days of progress. Ready exactly when progress hits days.
export function stageOf(crop, progress) {
  return stageOfDays(crop.days, progress);
}

export function stageOfDays(days, progress) {
  if (progress >= days) return 4;
  const f = progress / days;
  if (f <= 0) return 0;
  if (f < 0.34) return 1;
  if (f < 0.67) return 2;
  return 3;
}

export function isStar(cropId, season) {
  return CROPS[cropId].star === season;
}

// Plural for counts ("3 Tomatoes", not "3 Tomatos").
export function pluralOf(cropId) {
  const c = CROPS[cropId];
  return c.plural || `${c.name}s`;
}

// Does this crop fruit again after its first harvest?
export function regrows(cropId) {
  return !!CROPS[cropId].regrow;
}

// Sell price, doubled for the current season's star crop.
export function sellPrice(cropId, season) {
  const c = CROPS[cropId];
  return isStar(cropId, season) ? c.sell * 2 : c.sell;
}
