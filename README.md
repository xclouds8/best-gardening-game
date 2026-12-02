# 🌻 Sunpatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/xclouds8/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/xclouds8/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A 2D gardening game for the [make.fun bounty "best-gardening-game-20261201-2200"](https://make.fun/bounty/best-gardening-game-20261201-2200): grow it, water it, sell it before the season turns.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No network, no build step.

- **Plant** — pick a seed in the seed shop (bottom bar), click an empty bed. 8 crops, every one on its own schedule: radish in 2 days, pumpkin in 5. Growth times are printed under every seed; regrowing crops show "4d/2d" (first harvest, then fruit again).
- **Water** — grab the watering can (key `2`) and click a bed. Wet soil grows overnight; dry soil sleeps. Water carries to tomorrow, so a good soaking lasts. The can holds 12 pours (see the CAN meter) and refills each morning. The gardener stands on the stone path with a watering can — watch the stream fall onto the bed below.
- **Harvest** — when a crop shows READY, click it with the basket (key `3`) to put it in the harvest basket. **Tomato and pea regrow**: after the first harvest they fruit again in 2 days (up to 2 extra harvests), marked REGROW on the bed.
- **Sell All** — the basket holds your harvest until you sell it: the **Sell All** button (or key `X`) converts the whole basket to coins at once. Star crops and rich soil pay more.
- **Compost** — tired soil pays less. The compost bin on the stone path shows its level; harvesting fills it and every morning adds more. Feed a tired bed (key `4`, 3 coins + 20% bin) to restore its soil — the brown soil bar under each bed is what carries between days.
- **Seasons** — four seasons, five days each. Every season has a **star crop that sells for double**: lettuce in spring, tomato in summer, pumpkin in autumn, radish in winter. Plant now, or wait for the season that loves your crop? The year calendar in the right panel shows all 20 days with a weather icon per day — today is highlighted.
- **Weather** — the forecast in the right panel shows today and the next two days. Rain soaks every bed for free; sunny days dry the soil faster.
- **Market Order** — the right panel carries an order (deliver 3 tomatoes by Summer day 5) that pays a +25 coin bonus when filled.
- **End the day** — `Space` or the End Day button. Crops grow, water drains, the calendar turns.
- **Pause** — `P` or `Esc` pauses the game (the garden waits for you).

Golden Hour look: warm amber light, long soft shadows, a fenced garden with a stone path, a scarecrow, a rain barrel and a compost bin — the same garden in every season, always at sunset. Every bed carries two bars: moisture (blue) over soil (brown).

## Structure

- `game/garden.js` — bed grid + growth stages + plant drawing
- `game/crops.js` — crop payoff schedules + season-star pricing
- `game/water.js` — water / soil carry between days
- `game/season.js` — season calendar + season rewards + Golden Hour palettes + weather forecast
- `game/inventory.js` — seeds + harvest basket + Sell All + coins
- `game/hud.js` — top bar, day text, CAN meter, right panel (year calendar / weather / market order / star crop / selected bed), tool belt, gardener, screens
- `game/audio.js` — WebAudio synthesis (no audio files)
- `game/main.js` — game loop, input, pause, market order, staged screenshots

All art is drawn in canvas; all sound is synthesised with WebAudio. No external assets, no network requests.

## License

MIT — see [LICENSE](LICENSE).
