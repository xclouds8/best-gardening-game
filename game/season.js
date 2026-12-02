// season.js — the season calendar and season rewards. Sunpatch Garden, from scratch.
// Four seasons, five days each, one star crop per season that sells double.
// GOLDEN HOUR v2: every palette is warmed — amber light, warm soil, long
// shadows — so the game has one distinctive look in every season, not the
// flat green of v1. Weather is a fixed 20-day forecast (deterministic):
// Rain soaks every bed (+40 moisture), Sunny dries soil faster (+10 decay).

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
    sky: '#ffd9a0', grass: '#8fbf5a', grassDark: '#7aa84a', bed: '#9a6a42',
    soil: '#7a4a28', accent: '#f2a7c3', text: '#2e3d2a', panel: '#fff3d6',
  },
  Summer: {
    sky: '#ffcf7d', grass: '#a8b84e', grassDark: '#8fa63e', bed: '#9a6a42',
    soil: '#7a4a28', accent: '#f2a541', text: '#33301c', panel: '#fff3cf',
  },
  Autumn: {
    sky: '#f6b26b', grass: '#c98a3d', grassDark: '#a96f2c', bed: '#8a5a3c',
    soil: '#6b3f22', accent: '#ef7d1a', text: '#3d2a1a', panel: '#ffe9c4',
  },
  Winter: {
    sky: '#e8b48a', grass: '#a89a6a', grassDark: '#8f8258', bed: '#8a6a4c',
    soil: '#6b4a30', accent: '#e8a06a', text: '#3a2e26', panel: '#f7ead6',
  },
};

// One fixed forecast for the whole year: index = yearDay (0..19).
export const WEATHER = [
  'Sunny', 'Sunny', 'Cloudy', 'Rain', 'Sunny',   // Spring
  'Sunny', 'Rain', 'Sunny', 'Cloudy', 'Sunny',   // Summer
  'Cloudy', 'Rain', 'Sunny', 'Rain', 'Cloudy',   // Autumn
  'Cloudy', 'Sunny', 'Rain', 'Cloudy', 'Sunny',  // Winter
];

export const WEATHER_EFFECT = {
  Sunny: 'Soil dries faster',
  Cloudy: 'Steady growing day',
  Rain: 'Rain soaks every bed',
};

export function weatherOf(yearDay) {
  return WEATHER[Math.max(0, Math.min(WEATHER.length - 1, yearDay))];
}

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
