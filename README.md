# littleCity

**[Open the site](https://blacksaphir.github.io/littleCity/)**

An isometric pixel city in the browser. Each house stands for a recurring daily or weekly task, or a group of them, and each theme is a district.

![A small isometric city with lit windows and people in the streets](docs/screenshot.png)

You can build up to 10 houses with 1 to 8 tasks each, split tasks into subtasks, edit and delete them, and zoom the city.

## Two cities

The toolbar switches between "Green town" and "Neon city", a night city inspired by cyberpunk games.

![The neon city with glowing signs, wet streets and palms of light](docs/screenshot-neon.png)

Each city has its own houses, tasks and themes, and starts empty. Everything works the same in both, but the neon city has its own buildings (Capsules, Megablock, Noodle bar, Corpo tower and Clinic), streets, people, pets and street furniture, and drones instead of birds. The page opens the city that was open last.

"Themes", "Backup" and "Delete city" only affect the city that is shown.

## Themes

Each theme is a district with its own name and colour, which shows on its grass and pavements. Its houses stand along side streets off a bending main street, with gardens, trees and ponds between them. The town plan is worked out from the houses and themes, and changes with them. A city can have up to 6 themes, and their names must differ. New cities start with Work, Free time and Health; "Themes" in the toolbar adds, renames, recolours and deletes them.

Choose a house's theme when you build it, or later in its panel. Houses without a theme stand in "Unassigned", a district that appears only while it has houses. Deleting a theme moves its houses there, with all their tasks.

## Daily and weekly progress

Tick a task in a house's panel when it is done. Each finished task lights more of the house's 8 windows, and the house is fully lit only when all its tasks are done. Unticking a task turns its lights off again.

Daily tasks reset at midnight, weekly tasks at midnight before Monday, both in the device's local time. An open page updates by itself. Nothing has to run for this: a task stores the start date of the day or week in which it was finished, and counts as done only while that period lasts. Changing how often a task repeats clears its tick.

A task can have up to 8 subtasks, such as "Math" and "Programming" for "Learning". Add them when you build the house, or when you add or edit a task. Each has its own box and repeats with its task. The task is done when all its subtasks are; ticking the task itself ticks all of them. Finished subtasks can already light some windows.

## Deleting the city

"Delete city" in the toolbar deletes all houses, tasks and themes, after asking, and starts a new city. It cannot be undone, so export the city first to keep a copy. The button is off while the city is still new.

## Backup

"Backup" in the toolbar exports the city as a file, `littlecity-<date>.json`, and imports such a file again, also on another device. The neon city's file is called `littlecity-neon-<date>.json`. Both cities use the same format, so a file from one can be imported into the other; each building then becomes its counterpart there. An import replaces the whole city that is shown, after asking; the two are not merged. A file that is damaged or not a littleCity backup changes nothing.

The file is plain text and contains the names of all houses, tasks and themes. It has the same format as the saved data.

## Storage and its limits

The cities are saved in the browser's `localStorage`: the green town under the key `littlecity.v1`, the neon city under `littlecity.neon.v1`. `littlecity.world` holds which one was open last. There is no account and no server.

- It exists only in this browser on this device. Clearing the website data deletes it, so export a backup now and then.
- Other open tabs show changes right away.
- Data that cannot be read is copied to `littlecity.backup.<time in seconds>` (`littlecity.neon.backup.…` for the neon city), and a new city is started.
- If saving fails, a message appears. The city keeps working, but changes are lost when the page closes.

## Setup

Requires a current Node.js version (developed with Node 26).

```sh
npm install
npx playwright install chromium firefox webkit   # only needed for the end-to-end tests
npm run dev
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) in Chromium, Firefox and WebKit against a fresh build |
| `npm run build` | Static files in `dist/` |
| `npm run preview` | Serves `dist/` locally |

## Checks before commits and pushes

Git hooks in `.githooks/` run [gitleaks](https://gitleaks.io/) on the staged changes before every commit, and on all new commits before every push. If it finds a secret, or is not installed, the commit or push stops. Install it with `brew install gitleaks`; `npm install` switches the hooks on.

A push also stops if the author or committer of a new commit does not use a GitHub noreply address. To search commit messages and changes for your private address as well, store it in your clone; it is not pushed:

```sh
git config hooks.privateEmail you@example.com
```

## Serving the built files

`npm run build` writes a complete static site to `dist/`. Copy the contents of that folder to any web host; a subfolder works too. No server code is needed.

Every push to `main` publishes the site to GitHub Pages with `.github/workflows/pages.yml`, if the type check, unit tests and build succeed.

Opening `dist/index.html` directly from disk does not work, because browsers load the script only over HTTP. To try the build locally, use `npm run preview`.

Each web address has its own saved city, so moving the site to another address starts with an empty one. Use an export to take a city along.

## Structure

- `src/model.ts` - data types, limits and all changes to the city
- `src/worlds.ts` - the two cities
- `src/periods.ts` - days and weeks, and whether a task is done
- `src/storage.ts` - loads, checks, backs up and saves the city
- `src/layout.ts` - plans the town: districts, plots, streets, trees and ponds; converts tiles to screen positions and depth
- `src/walkers.ts` - how many humans the town has, and their random routes along the streets
- `src/pets.ts` - a cat and a dog that roam the streets
- `src/birds.ts` - flocks that cross the sky now and then
- `src/ducks.ts` - ducks that swim on the ponds, and a golden one that moves from pond to pond
- `src/sprites/` - draws houses, trees, ground, humans and animals as plain pixel buffers; `image.ts` turns them into images. `neon-houses.ts` and `neon-props.ts` hold the neon city's buildings and street furniture; the other files hold both looks
- `src/views/` - city, humans, pets, ducks, sky, animation loop, panel, dialogs, backup files, messages and toolbar
- `src/main.ts` - connects state, storage and views
- `tests/unit/`, `tests/e2e/`

There is no UI framework and there are no runtime dependencies. Everything outside `views/`, `main.ts` and `sprites/image.ts` works without a browser.

House images ignore the pointer. A button clipped to the house's outline takes clicks and keyboard focus, so transparent sprite corners never block the house behind. Humans and animals ignore the pointer and are hidden from screen readers. If the system asks for reduced motion, humans, pets and ducks keep still and no birds fly. Everything pauses while the page is hidden.
