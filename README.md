# Chained to a God

You and a Greek god are chained together. One of you goes into the pit.

Climb Mount Olympus one god at a time, from Dionysus to Zeus. Walk away to pull the chain, wrap it around a column for leverage, let it go slack and dash to fling your opponent, and plant your feet when he charges. Nine gods, nine arenas, short rounds.

**Play it:** [vedantvats.itch.io/chained-to-a-god](https://vedantvats.itch.io/chained-to-a-god) (browser, desktop and phone)

> **Status: development stopped.** Testers beat every god in two tries or fewer, and three fixes didn't solve it. I wrote up what happened and why: [postmortem](https://vedant-vats.github.io/chained-to-a-god/postmortem/).

## Controls

| | Keyboard | Phone (landscape) |
|---|---|---|
| Move | WASD or arrows | drag on the left side |
| Brace (plant your feet) | Space | BRACE button |
| Whip dash | Shift | DASH button |
| Use pickup (Reel, Swap, Stake) | E | USE button |
| Retry / next god | R | tap the banner |
| Back to the climb | Esc | temple button |
| Music / all sound | B / M | speaker buttons |

## Design notes

- **The chain is the whole game.** It is a Verlet rope that wraps around columns and wears them down under tension. Bodies have momentum, so yanks, slack and timing matter more than raw speed.
- **Every god changes the arena, not the enemy.** The opponent plays the same way in all nine rounds. Difficulty comes from the twist of each arena: spilled wine (slick floor, stumbling), gusts, orbiting columns, breathing pits, a war cry that makes him charge twice as often, lightning, and a chain that shortens fast against Kratos.
- **Arenas are point-symmetric**, so neither side starts with an advantage and a round can be judged fairly.
- **The enemy** uses a small utility AI: it picks a spot past a pit, finds a path around columns (A* on a 20 px grid), leads your movement, charges with a visible red tell, and reads your dash.
- **Pickups** (Reel, Swap, Stake) drop into the arena, and the enemy uses them too.
- Attempts per god are saved locally so playtest feedback can be matched with where players got stuck.

## Run it

No dependencies and no build step. The game is plain ES modules and a canvas, so it needs a local web server (opening `index.html` directly will not load modules):

```
npm start        # serves http://localhost:8000
npm test         # logic tests (node --test, Node 20+)
```

To produce a single self-contained HTML file (for itch.io, for example):

```
python3 scripts/bundle.py game.html
```

## Layout

```
src/config.js    all tuning values and the nine rounds
src/rope.js      chain physics and column wrapping
src/physics.js   bodies, momentum, brace, dash
src/game.js      round rules, results, events
src/enemy.js     the enemy's decisions
src/pickups.js   pickups
src/twists.js    per-god arena twists
src/draw.js      rendering (red-figure pottery look)
src/menu.js      the climb menu
src/touch.js     phone controls
src/sound.js, src/music.js   synthesized sound and music (WebAudio, no audio files)
test/            logic tests
```

## Credits

Code and design by Vedant Vats. Display font: Cinzel (SIL Open Font License), loaded from Google Fonts. All sound and music are generated in the browser.

## License

MIT, see [LICENSE](LICENSE).
