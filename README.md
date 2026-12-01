# 🌻 Sunpatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/xclouds8/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/xclouds8/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A 2D gardening game for the [make.fun bounty "best-gardening-game-20261201-2200"](https://make.fun/bounty/best-gardening-game-20261201-2200): grow it, water it, sell it before the season turns.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No network, no build step.

- **Plant** — pick a seed in the seed shop (right panel), click an empty bed. Every crop ripens on its own schedule: radish in 2 days, pumpkin in 5.
- **Water** — grab the watering can (key `2`) and click a bed. Wet soil grows overnight; dry soil sleeps. Water carries to tomorrow, so a good soaking lasts.
- **Harvest** — when a crop shows READY, click it with the basket (key `3`) to sell it for coins.
- **Compost** — tired soil pays less. Feed it (key `4`, 3 coins) to keep yields high.
- **Seasons** — four seasons, five days each. Every season has a **star crop that sells for double**: lettuce in spring, tomato in summer, pumpkin in autumn, radish in winter. Plant now, or wait for the season that loves your crop?
- **End the day** — `Space` or the 🌙 End Day button. Crops grow, water drains, the calendar turns.

## Structure

- `game/garden.js` — bed grid + growth stages + plant drawing
- `game/crops.js` — crop payoff schedules + season-star pricing
- `game/water.js` — water / soil carry between days
- `game/season.js` — season calendar + season rewards + palettes
- `game/inventory.js` — seeds + harvest basket + coins
- `game/hud.js` — top bar, season calendar, side panel, tool belt, screens
- `game/audio.js` — WebAudio synthesis (no audio files)
- `game/main.js` — game loop, input, screens, staged screenshots

All art is drawn in canvas; all sound is synthesised with WebAudio. No external assets, no network requests.

## License

MIT — see [LICENSE](LICENSE).
