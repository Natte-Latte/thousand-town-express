# Thousand Town Express

An idle train game. One train travels between 1,000 real towns in the United States, picks people up, and drops them off where they are going. Fares pay for new cars, faster engines and decorations. Tap Walk to stroll through the train.

Open `index.html` in a browser to play. There is nothing to build.

- `data.js`: towns, tracks and state outlines
- `core.js`: the rules (people, fares, routes, prices, time away)
- `paint.js`: repaints every drawing with palette-knife strokes, in the background
- `draw.js`, `cars.js`, `view.js`: the art, the train, and the moving picture
- `map.js`, `ui.js`: the map, menus, saving and sound

Town data: the 1,000 largest US cities (2013 estimates) from plotly/datasets. State outlines: PublicaMundi/MappingAPI.
