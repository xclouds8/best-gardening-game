// season.js — the season calendar and season rewards. Sunpatch Garden, from scratch.
// Four seasons, five days each, one star crop per season that sells double.
// The palette shifts with the season so the change is visible at a glance.

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 5;
export const SEASON_COUNT = 4;

export const SEASON_STAR = {
  Spring: 'lettuce',
  Summer: 'tomato',
  Autumn: 'pumpkin',
  Winter: 'radish',
};

export const SEASON_PALETTE = {
  Spring: {
    sky: '#bfe8c9', grass: '#7cc46a', grassDark: '#63a854', bed: '#8a5a3b',
    soil: '#6e452c', accent: '#f2a7c3', text: '#2e3d2a', panel: '#fdf6e3',
  },
  Summer: {
    sky: '#ffe9a8', grass: '#5fb84e', grassDark: '#4a9c3c', bed: '#8a5a3b',
    soil: '#6e452c', accent: '#f2c230', text: '#33301c', panel: '#fff8dc',
  },
  Autumn: {
    sky: '#f6c98f', grass: '#c98a3d', grassDark: '#a96f2c', bed: '#7a4a30',
    soil: '#5f3823', accent: '#ef7d1a', text: '#3d2a1a', panel: '#fdf0d5',
  },
  Winter: {
    sky: '#cfe4f2', grass: '#a8c8b8', grassDark: '#8fb09e', bed: '#7d5a44',
    soil: '#5f4632', accent: '#7fb8d9', text: '#24343e', panel: '#f2f7f5',
  },
};

export function seasonOf(yearDay) {
  return SEASONS[Math.floor(yearDay / DAYS_PER_SEASON) % SEASON_COUNT];
}

export function dayInSeason(yearDay) {
  return (yearDay % DAYS_PER_SEASON) + 1;
}

export function starCropOf(season) {
  return SEASON_STAR[season];
}

export function paletteOf(season) {
  return SEASON_PALETTE[season];
}
