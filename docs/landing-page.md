# Landing page

How `/` chooses what to show, and where the signed-out page lives.

## Which page `/` shows

`src/app/page.tsx` is a server component. It asks `createClient()` from `src/lib/supabase/server.ts` for the user and renders:

- a signed-in visitor: `LanguagePicker` (`src/app/LanguagePicker.tsx`), the language grid with `UserMenu` and `Footer`;
- a signed-out visitor: `LandingPage` (`src/app/LandingPage.tsx`).

`src/middleware.ts` is not involved. It still sends signed-out visitors who open `/learn/<code>` to `/login?next=/learn/<code>`, which is why the landing page's language links go straight to `/learn/<code>`.

## Where things live

- Copy: in `LandingPage.tsx`, one `<section>` per topic. Section order: hero, lessons (`id="lessons"`, the target of "See how it works"), practice, progress ("Get better each time"), languages, then a one-line copyright footer ("© <current year> Medai Engineering", the `app-footer` classes, no link). The languages section is the closing action and renders `SUPPORTED_LANGUAGES` from `src/lang-app/config.ts`, so a new language appears without a copy edit.
- Layout: sections with a preview (lessons, practice, progress) use `.landing-section-media`, two columns above 720 px, alternating sides. The hero and the languages heading (on desktop) are centred.
- Previews: `PlanPreview`, `FeedbackPreview` and `ScorePreview` in `LandingPage.tsx`. They are static, `aria-hidden` markup with Spanish example content, built from the app's own classes (`.exercise-card`, `.prompt-text`, `.translation-result`, `FeedbackBand`, `.score-card`, `.areas`). `FeedbackPreview` illustrates the practice section with a wrong translation: the learner's answer with `.result-wrong`, then the `FeedbackBand` ("Not quite" and the answer), then the tutor's comment, inset to line up with the band's text. Only `.landing-plan*` and `.landing-comment` are new.
- Styles: the "Landing page" block at the end of `src/app/globals.css`. It follows `docs/theme.md`: tokens, 6 px and 14 px radii, `.btn-primary` and `.btn-secondary`. The h1 uses `.home-title`, so it stays at 24 px.
- Tests: `src/app/page.test.tsx`.

## Copy rules

The landing copy must not say:

- which script (native or romanised) vocabulary shows by default; `docs/theme.md` and `src/lang-app/system-prompt.ts` disagree;
- how many items are due, or any strength or mastery indicator on vocabulary (`docs/practice-mode.md`, `docs/theme.md`);
- anything about spoken or dialect forms, offline use, mobile apps, pricing, user numbers or testimonials.

No emojis. The copy does not describe answer checking as matching, and does not use internal names for the vocabulary view or the language being learned. The practice section claims only what `docs/practice-strategy.md` ("Research behind it") supports: "research-backed strategies", with no study, number, interval or named technique. It must keep matching `docs/adr/0001` and `docs/adr/0002`: code picks the practice items, the tutor grades each answer.

## Pitfalls

- The score preview shows area titles only; areas have no detail text in the preview.
- Do not import interactive card components into the previews; they pull in client state.
