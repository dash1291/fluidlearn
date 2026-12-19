# Theme

How the app looks: colours, type, radii, buttons and exercise cards. Read it before changing any of them. Nearly all of it lives in one stylesheet, `src/app/globals.css`, and the components only pick class names.

## Where it is defined

| Concept | File and name |
|---|---|
| Colour tokens | `src/app/globals.css`, `@theme` block (`--color-surface`, `--color-card`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-hover`, `--color-accent-tint`, `--color-user-bubble`, `--color-completed`, `--color-correct`, `--color-correct-bg`, `--color-wrong`, `--color-wrong-bg`) |
| Faded opacity | `--faded` in `:root` |
| Shadow | `--elevation` in `:root`; used by `.vocab-panel` and `.exercise-card-active` only |
| Display font variable | `--font-display` in `:root`, fed by `--font-fraunces` |
| Fraunces loading | `src/app/layout.tsx`, `const fraunces`, applied as `className={fraunces.variable}` on `<html>` |
| Display font uses | `.lesson-card .exercise-title`, `.flashcard-word`, `.home-title`, `.score-total` |
| Button families | `globals.css`, "Buttons: one family". Primary: the selector group `.btn-primary, .send-button, .search-submit`. Secondary: the group starting `.btn-secondary, .vocab-button, .search-toggle, .search-close, .user-menu-signout, .back-link, .progress-action, .btn-rating-again, .btn-rating-hard, .btn-rating-good, .btn-rating-easy`. A new button joins one of these groups, in the base, hover and (primary) disabled rules |
| Icon-only rule | the group `.send-button, .search-submit, .search-toggle` with `font-size: 0; width: 40px; padding: 0` under the comment "Icon-only buttons rendered by @fluid/ui". Only for `@fluid/ui`-rendered buttons: it hides the label and relies on the `::before` mask, so never use it in fluidapp-owned markup. Sign out also uses the mask (`UserMenu.tsx` has no inline `.btn-icon`), so it is not the model for a new owned button; Back, Vocabulary and Start over are |
| Exercise entrance wrapper | `.exercise-wrapper` div that `AgentView` (`node_modules/@fluid/ui/src/ui/AgentView.tsx`) puts around each card |
| Option classes | `optionClass()` in `src/lang-app/tools/components/optionClass.ts` |
| Button icons | `.btn-icon` (inline SVG, used in `LearnHeader.tsx`, `VocabularyPanel.tsx`, `PracticeClient.tsx`); `--icon` custom property plus `::before` mask for `.send-button`, `.search-submit`, `.search-toggle`, `.user-menu-signout` |
| Mode switch | `.mode-switch`, `.mode-part`, `.mode-part.on` in `globals.css`; markup in `src/app/learn/[language]/ModeSwitch.tsx` |
| Right/wrong band | `FeedbackBand` in `src/lang-app/tools/components/FeedbackBand.tsx`; styles `.feedback-band`, `.feedback-correct`, `.feedback-wrong` |
| Card class helper | `cardClass(submitted, extra?)` in `FeedbackBand.tsx` |
| Completed-card style | `.exercise-card` (completed look); `.exercise-card-active` adds the card background, border and `--elevation` |
| Card fade-in | `.exercise-wrapper` with `@keyframes card-in`; guarded by `@media (prefers-reduced-motion: reduce)` |
| ChoicePrompt chip | `.choice-chip`, rendered by `ChoicePrompt.tsx` once submitted |
| App colours outside CSS | `src/app/layout.tsx` `themeColor`, `src/app/manifest.ts` `theme_color` and `background_color`, `src/app/icon.svg`, PNGs in `public/icons` |

## The rules

- Colours come from the `@theme` tokens. Components use classes, not colour literals. The exceptions are in Pitfalls.
- Type scale is 13, 15, 18 and 24 px. 16 px is used only on the four text inputs (`.vocab-search`, `.chat-input`, `.translation-input`, `.search-input`), see Pitfalls. `font-size: 0` is used only for the icon-only buttons. `html, body` is 15 px.
- Radii are 6 px (buttons, inputs, options, chips, feedback band, vocabulary items) and 14 px (cards, bubbles, the drawer's left corners, language cards). 9999 px is for chips and the progress bar only: `.progress-track`, `.progress-fill`, `.summary-note-label`. Round dots (`.dot-flashing`, `.option-letter`) use 50%.
- Brand teal (`--color-accent`, with `-hover` and `-tint`) marks: primary action buttons, focus rings (`:focus-visible` and the focused inputs), the active mode tab (`.mode-part.on`), the selected option (`.option-selected`) and placed chips (`.word-chip-placed`). `.lesson-card` also uses it for its 3 px left border.
- One shadow, `--elevation`, for the active exercise card and the vocabulary drawer. Nothing else casts a shadow.
- Faded or disabled content uses `opacity: var(--faded)` (0.65), never a literal opacity. Inline styles in `LearningPlanCard.tsx` use `var(--faded)` too.
- Cards fade in over 150 ms (`card-in`). With `prefers-reduced-motion: reduce` the fade and the waiting dots' animation are off.
- Every exercise card shows right/wrong through `FeedbackBand`. Do not write a new correct/wrong block.
- A submitted card has the completed look (`--color-completed`, transparent border, no shadow). The active card adds `exercise-card-active`; `cardClass(submitted)` does both.
- A submitted `ChoicePrompt` collapses to the `.choice-chip` line "You chose: ...".
- Decision 2026-12-19: romanised target-language text is the default on purpose, because many learners prefer transliteration. Do not add native script by default.
- Decision 2026-12-19: the vocabulary drawer has no per-entry strength or mastery indicator and no "Practise these" action.
- Decision 2026-12-19: Search and Send are icon-only buttons. Back, Vocabulary, Sign out and Start over show an icon next to their label. Every button and the Learn/Practice switch use the 6 px radius; there are no pill-shaped buttons.

## Pitfalls

- Send, Search (toggle and submit) and the conversation toolbar are rendered by `AgentView` in `@fluid/ui` (`node_modules/@fluid/ui/src/ui/AgentView.tsx`). Style them from `globals.css` only. Their icons are a CSS mask on `::before`, and the label is hidden with `font-size: 0` so it stays the accessible name. Because the markup is not ours they cannot get a `title` tooltip, and the toolbar cannot move into the header without a change in `@fluid/ui`.
- The Sign out icon (`.user-menu-signout`, markup in `src/app/components/UserMenu.tsx`) is also a CSS mask, so it follows `currentColor` but cannot be swapped from the component.
- Text inputs stay at 16 px: iOS Safari zooms the page on focus below 16 px.
- `PracticeScoreCard.tsx` draws an SVG chart with `fontSize="10"` in viewBox units, outside the CSS type scale, and hardcodes the hexes `#e5e5e3`, `#5e5e59`, `#1a1a18` and `#ffffff` (the `--color-border`, `--color-text-muted`, `--color-text` and card values). Changing those tokens does not change the chart.
- The app icons (`public/icons/icon-192.png`, `icon-512.png`, `public/icons/icon.svg` and `src/app/apple-icon.png`, which Next.js serves as the iOS home-screen icon) are generated by hand from the brand colour. `src/app/icon.svg`, `themeColor` in `layout.tsx` and `theme_color` in `manifest.ts` repeat `#0e6b5c`, and `background_color` in `manifest.ts` repeats `#f8f8f7`. After changing the accent, edit the fill in `src/app/icon.svg`, then regenerate:

  ```
  cp src/app/icon.svg public/icons/icon.svg
  rsvg-convert -w 192 -h 192 public/icons/icon.svg -o public/icons/icon-192.png
  rsvg-convert -w 512 -h 512 public/icons/icon.svg -o public/icons/icon-512.png
  rsvg-convert -w 180 -h 180 src/app/icon.svg -o src/app/apple-icon.png
  ```
- `PronunciationDrill.tsx` still uses Tailwind utility and colour classes (`text-gray-500`, `text-red-500`, `flex items-center`). Do not copy it as a model for a new card.
- `.user-menu-signout::before` has `margin-right: 6px`, meant for an icon next to a label. In an icon-only button it would push the icon off-centre.
- `.btn-primary` and `.mode-part.on` set `color: #fff` directly; there is no token for text on accent.
- Signed-out `/learn/*` redirects to `/login`, so checking Learn and Practice visually needs a signed-in browser, or a throwaway preview page that is deleted afterwards.

## How to extend it

Add an exercise card (model: `FillBlank.tsx`). Registering a card and wiring its grading and verdict is not styling: see `src/lang-app/tools/registry.ts` and `docs/practice-mode.md`.

1. No wrapper or entrance animation: `AgentView` puts each card in `.exercise-wrapper`, which carries the fade-in.
2. Return a fragment: `<div className={cardClass(submitted)}>` (from `./FeedbackBand`), then `<FeedbackBand>` as its sibling, shown when `submitted && !skipped && verdict` (`useCardVerdict(toolCallId)`, `skipped` from `isSkipped(result)` in `@fluid/ui`).
3. Use the existing prompt, option and button classes (`.exercise-card-header`, `.exercise-label`, `.question-text`, `.fill-sentence`, `.options-list` with `optionClass()`, `.btn-primary`); open the model card for the rest.
4. Classes a card sets itself for its submitted state: right `.blank-correct`, `.result-correct`, `.word-chip-correct`, `.option-correct`; wrong `.blank-wrong`, `.result-wrong`, `.word-chip-wrong`, `.option-wrong`; skipped `.blank-skipped`, `.result-skipped`; submitted without a verdict `.blank-submitted`, `.result-submitted`; dimmed `.option-disabled`, `.word-chip-disabled`.
5. A new class is built from the tokens, the 13/15/18/24 sizes and the 6/14 radii, and goes in `globals.css`. Under `max-width: 480px` `.exercise-card` has padding 14px and gap 12px; check the card there.

Add an icon button:

1. In markup fluidapp owns, use an inline SVG with `className="btn-icon"` and `aria-hidden="true"` (as in `LearnHeader.tsx`), and give an icon-only button an `aria-label` or `title`. Add the class to a selector group of the button family.
2. An icon-only button also needs `width: 40px` and `padding: 0` (to override the secondary group's padding) and `margin-right: 0` on its `.btn-icon`. The CSS mask method is only for markup fluidapp does not own (Send, Search) and Sign out; see Pitfalls for `.user-menu-signout::before`.
3. Header buttons go in `.learn-header-right` in `LearnHeader.tsx`, not in `UserMenu` (it also renders on the home page). Under `max-width: 480px` `.learn-header-right` and `.learn-header-left` get `flex: 1 1 0`, so check the header at 480px.

Change a colour: edit the token in the `@theme` block of `globals.css`, then prove no old literal remains. For the brand colour there are three values, `--color-accent` (`#0e6b5c`), `--color-accent-hover` (`#0a5a4d`) and `--color-accent-tint` (`#e6f1ee`). The hover and tint values live only in `@theme`; nothing else repeats them.

```
grep -rniE "0e6b5c|0a5a4d|e6f1ee" src public
```

The hit list should be only the `@theme` block plus the places named in Pitfalls (`src/app/icon.svg`, `public/icons/icon.svg`, `manifest.ts`, `layout.tsx`), which you update by hand. For other tokens, grep the old hex the same way (`PracticeScoreCard.tsx` repeats `#e5e5e3`, `#5e5e59`, `#1a1a18`).

The grep cannot see PNG pixels. Check all three PNGs after regenerating; each must print the new colour as `srgba(r,g,b,1)` at (50,50):

```
magick public/icons/icon-192.png -format "%[pixel:p{50,50}]\n" info:
```

Repeat for `public/icons/icon-512.png` and `src/app/apple-icon.png`.
