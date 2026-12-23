---
date: 2026-12-23T12:31:28.772157+00:00
git_commit: "none (not a git repository)"
branch: "none (not a git repository)"
topic: "Pixel city of recurring tasks"
tags: [plan, city, tasks, themes, sprites, storage]
status: complete
---

# PLAN: Pixel city of recurring tasks

Build a website that shows an isometric pixel city. Each house is a daily/weekly task or a task group, and each theme (such as Work or Free time) is a district.

## Acceptance Criteria

- The city shows up to 10 houses, grouped into labelled theme districts.
- Clicking a house, or focusing it and pressing Enter, opens its panel. Transparent sprite corners do not open that house.
- The user can add, edit and delete houses and their daily/weekly tasks.
- The user can assign each house to a theme, and add, rename, recolour and delete themes.
- Each finished task lights more windows. The house is fully lit only when all its tasks are done.
- Daily tasks reset at local midnight and weekly tasks on Monday at local midnight, without a reload.
- The city is still there after a reload.
- A few humans walk the streets and pass correctly in front of and behind houses.

## Technical Key Decisions and Tradeoffs

1. **House model:** every house holds 1 to 8 tasks.
   - Why: "Meet friends" (one task) and "Gym" (a group) then work the same way.
   - Impact: a new house starts with one task that copies its name. The last task cannot be deleted.
2. **Resets:** a task stores the start date of the period in which it was finished. It counts as done only if that is the current period.
   - Why: nothing has to run at midnight for the data to be right, even if the site was closed for weeks.
   - Impact: a timer only refreshes the display. Changing a task's frequency clears its done state.
3. **Windows:** every house style has 8 windows; lit windows = `ceil(8 * done / total)`.
   - Why: with at most 8 tasks, each finished task always lights at least one more window.
4. **Themes:** at most 6, plus "Unassigned", which appears only when it has houses.
   - Why: keeps the city a manageable size.
   - Impact: deleting a theme moves its houses to Unassigned.
5. **Storage:** `localStorage` in one browser, behind a small storage module.
   - Why: no account or server needed; sync can replace the module later.
   - Impact: clearing website data deletes the city.
6. **Rendering:** HTML/CSS/SVG in the browser, as the research concludes.
   - Impact: images ignore the pointer; a real button, clipped to the house outline, takes clicks and focus.
7. **Artwork:** code produces plain pixel buffers, then a hidden canvas turns them into images.
   - Why: pixel buffers can be tested without a browser.
8. **Stack:** Vite, TypeScript, Vitest and Playwright, with no UI framework and no runtime dependencies.
   - Impact: the build output is static files that any web host can serve.

## Current State

The project contains only the research report. There is no code, package setup or git repository. Node 26.15.1 is installed and meets the requirements of the current tool versions.

## Desired End State

```
+--------------------------------------+-----------------+
|   WORK             FREE TIME         | Gym          [x]|
|    /\   /\           /\   /\         | Theme [Health v]|
|   |__| |__|         |__| |__|        | [x] Legs   week |
|        o  (walking humans)  o        | [ ] Cardio day  |
|   HEALTH  /\                         | + Add task      |
| [+ House] [Themes]    Zoom 1x 2x 3x  | [Edit] [Delete] |
+--------------------------------------+-----------------+
On a phone, the panel becomes a sheet at the bottom.
```

```
user action -> state change -> save to localStorage
                    |
                    +-> layout (districts, plots, streets) -> city view
                    +-> panel view
```

## Abstractions and Code Reuse

Everything is new. Logic is kept free of browser calls so it can be unit tested.

- `src/`
  - `main.ts` - connects state, views and timers
  - `model.ts` - `City`, `House`, `Task`, `Theme` types, limits and state changes
  - `periods.ts` - `periodKey`, `isDone`, `nextMidnight`
  - `storage.ts` - `loadCity`, `saveCity`, validation and backup
  - `layout.ts` - districts, plots, streets, `toScreen`, `depthOf`
  - `sprites/` - pixel buffers for houses, ground and humans; canvas conversion
  - `views/` - city, panel, dialogs and toolbar
  - `walkers.ts` - street paths and movement
- `tests/unit/`, `tests/e2e/`

```ts
type Frequency = 'daily' | 'weekly'
interface Task  { id: string; name: string; frequency: Frequency; doneIn: string | null } // '2026-12-21'
interface House { id: string; name: string; style: number; themeId: string | null; tasks: Task[] }
interface Theme { id: string; name: string; color: string }
interface City  { version: 1; houses: House[]; themes: Theme[] }
```

## Logging & Observability

No analytics or remote logging. Storage problems show a message on the page and one console warning without task names:
`[littleCity] Saved data could not be read; backup kept as littlecity.backup.1766493088`

## Implementation

### Phase 1: Clickable city

Dependencies: None

Shows a sample city that can be zoomed and explored by mouse, touch or keyboard.

**Tasks**:
- [x] Set up `package.json`, strict TypeScript, Vite, Vitest, Playwright and `.gitignore`, with scripts `dev`, `typecheck`, `test`, `test:e2e` and `build`
- [x] Add the types and a sample city to `model.ts`, with themes Work, Free time and Health
- [x] Add `layout.ts`: 32x16 px tiles, 2x2-tile house plots, one-tile streets, up to 4 plots per district row, districts packed into two columns
- [x] Add 5 house styles and ground tiles in `sprites/`, each house with 8 windows and a click outline
- [x] Add the city view: per house, one wrapper ordered by depth that contains the image and the clipped button
- [x] Draw hover and focus highlights as a separate outline, because clipping the button also cuts off its focus ring
- [x] Draw district names in an unscaled layer so text stays readable at every zoom
- [x] Add 1x/2x/3x zoom, scrolling for large cities, and a default of 1x on narrow screens and 2x otherwise
- [x] Add a read-only house panel that closes with its button or Escape and returns focus to the house
- [x] Write a README covering setup, scripts and structure

**Automated Verification**:
- [x] Unit: no plots overlap with 10 houses and 6 themes plus Unassigned, or with all houses in one district
- [x] Unit: every style has exactly 8 windows and an outline inside its sprite
- [x] E2E: click and Enter both open the right panel; Escape returns focus
- [x] E2E: clicking a transparent corner does not open that house, and a house behind it can be clicked there
- [x] E2E: images have whole-number scales at all zoom steps
- [x] `npm run typecheck && npm test && npm run test:e2e && npm run build` passes

**Manual Verification**:
- [x] The 5 house styles look good and distinct, and pixels are crisp at 1x, 2x and 3x

### Phase 2: Houses and tasks

Dependencies: Phase 1

Replaces the sample city with the user's own saved city.

**Tasks**:
- [x] Add state changes for adding, editing and deleting houses and tasks, enforcing 10 houses and 1 to 8 tasks
- [x] Trim names, reject empty ones, limit them to 40 characters, and always display them as plain text
- [x] Create IDs without `crypto.randomUUID`, which is unavailable when testing on a phone over plain HTTP
- [x] Add `storage.ts` with key `littlecity.v1`; validate on load and copy unreadable data to a backup key before starting fresh
- [x] Show a message if saving fails, and keep the city usable
- [x] Reload the state when another tab changes it
- [x] Add the house dialog: name, style preview and first task's frequency
- [x] Add task editing to the panel, and a confirmation before deleting a house
- [x] Start new users with the three themes, no houses and a short "Build your first house" hint
- [x] Disable "+ House" at 10 houses and say why
- [x] Describe storage and its limits in the README

**Automated Verification**:
- [x] Unit: limits, name rules, valid load, corrupt load with backup, and failed save
- [x] E2E: add, edit and delete a house and task; each result survives a reload
- [x] E2E: a name containing HTML appears as plain text
- [x] E2E: a change in one tab appears in a second tab
- [x] `npm run typecheck && npm test && npm run test:e2e && npm run build` passes

### Phase 3: Themes

Dependencies: Phase 2

Lets the user organise the city into districts.

**Tasks**:
- [x] Add state changes for assigning houses and for adding, renaming, recolouring and deleting themes, enforcing 6 themes and unique names
- [x] Add a theme choice to the house dialog and panel, including Unassigned
- [x] Add the themes dialog with 8 preset colours that keep district names readable
- [x] Tint each district's ground in its theme colour; show an empty plot for themes without houses
- [x] Confirm theme deletion and say how many houses will move to Unassigned
- [x] Keep the panel open and scroll the house into view when it moves to another district
- [x] Describe themes in the README

**Automated Verification**:
- [x] Unit: deleting a theme keeps all its houses and tasks; limits and unique names hold
- [x] E2E: change a house's theme, see it in the new district, reload, and find it still there
- [x] E2E: add, rename and delete a theme; its house moves to Unassigned
- [x] `npm run typecheck && npm test && npm run test:e2e && npm run build` passes

**Manual Verification**:
- [x] Districts are easy to tell apart, and dialogs and panel are comfortable on a phone

### Phase 4: Daily and weekly progress

Dependencies: Phase 2 (theme features are not needed)

Makes the city show what is done.

**Tasks**:
- [x] Add `periods.ts` using local calendar dates; a weekly period is named after its Monday
- [x] Add task checkboxes to the panel; unticking a task turns its lights off again
- [x] Draw house sprites with 0 to 8 lit windows, and cache the images
- [x] Add progress to each house button's accessible name, such as "Gym, 1 of 3 tasks done"
- [x] Refresh at the next local midnight and whenever the page becomes visible again
- [x] Describe resets in the README

**Automated Verification**:
- [x] Unit: midnight, Sunday to Monday, year change, and both clock changes in the `Europe/Berlin` time zone
- [x] Unit: for 1 to 8 tasks, each finished task lights more windows, and only full completion lights all 8
- [x] E2E: tick a task, see lit windows, reload, and find them still lit
- [x] E2E: with a controlled clock, daily tasks reset at midnight on an open page while weekly tasks stay done until Monday
- [x] `npm run typecheck && npm test && npm run test:e2e && npm run build` passes

**Manual Verification**:
- [x] Lit and unlit windows are easy to tell apart at 1x zoom

### Phase 5: City life

Dependencies: Phase 1 (works with any layout)

Adds humans walking around on their own.

**Tasks**:
- [x] Add 3 human colour variants with a walk cycle for each direction
- [x] Add `walkers.ts`: 4 humans choose random routes along street centre lines, at positions rounded to whole art pixels
- [x] Update each human's depth from their ground position, compared with the centre of each house's plot
- [x] Put humans back on a street when the layout changes
- [x] Make humans ignore the pointer and hide them from screen readers
- [x] Show them standing still if reduced motion is set, and pause them while the page is hidden
- [x] Finish the README with a screenshot and instructions for serving the built files

**Automated Verification**:
- [x] Unit: over a long simulated walk, humans never leave the streets, including after layout changes
- [x] Unit: humans on each side of a house get the correct depth
- [x] E2E: a house can be clicked while a human stands in front of it
- [x] E2E: humans do not move when reduced motion is set
- [x] `npm run typecheck && npm test && npm run test:e2e && npm run build` passes

**Manual Verification**:
- [x] Walking looks natural, and humans pass houses without flickering or cutting through them

## Not Included

Accounts, sync between devices, reminders, streaks or history, dragging houses, sound, and hosting. Browser zoom and fractional screen scaling can still make some pixels uneven; the research found no option that avoids this.

## Implementation Notes

During implementation, document user feedback, problems, and decisions here.

**Phase 1**
- The directory is now a git repository without commits; nothing has been committed.
- Browser tests run against the built site, because Vite 8 refuses a second dev server for the same project.
- Districts fill the width of their column. Spare plots are drawn as small parks with a pond, kept flat so they need no depth.
- District labels sit at the outer edges without covering windows: left column behind the back edge, right column on the front street beside the outermost house (moved there after user feedback that "Free time" was too far from its house). They are at most 22px high, because districts can be only 24px apart at 1x.

**Phase 2**
- If unreadable data cannot be backed up either, it is left untouched and saving is switched off with a message.
- The sample city now exists only for tests, in `tests/sample.ts`.

**Phase 3**
- "Unassigned" is reserved: no theme can take that name.
- Streets are tinted as well as grass, because most of a district's ground is street. Streets shared by two districts take the colour of one of them.
- Themes without houses show a brown building plot; other spare plots stay parks.
- Panel and themes dialog share `views/inline-editor.ts` for their forms.

**Phase 4**
- An open page checks for a new day at midnight and at least once a minute, because timers stop while a computer sleeps. It is drawn again only when the day has changed.

**Phase 5**
- Humans turn round only where a street ends. After a layout change they stay where they are if that is still a street, and otherwise move to the nearest one.
- The pictures of the walk cycle follow the distance walked, not a CSS animation, so feet and movement stay in step.

## References

- `docs/agents/research/2026-12-23-pixel-art-city-rendering-options.md`
