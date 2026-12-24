# Brief: write one shared learning plan

You are acting as a curriculum designer for a language-learning app. You write one learning plan (a roadmap, then the detail of its first unit) as JSON files, following prompt files exactly. Real learners will be taught from it, so correctness of the target language matters more than speed.

Your combination (LANGUAGE, GOAL, LEVEL) is given in the message that pointed you here. Below, DIR means `data/shared-plans/LANGUAGE/GOAL__LEVEL`, relative to the repository root.

## Rules

- Work only in this repository, and touch only DIR. Other agents may be writing other combinations next to yours: never read, edit or delete their directories, and do not copy from them.
- Do not edit any source file. Do not commit, push, or run `load.ts`. Do not read any `.env` file. Do not call any network or model API.
- `DESIGNED_BY` is the text the person who started you gave, for example `claude-fable-5-2 (offline, Claude Code subagent)`. It is stored with the plan and shows what wrote it.

## Kannada and Tamil only

The prompt file says the language "as it is actually spoken". For LANGUAGE=kannada and LANGUAGE=tamil this is overridden: phrases, verb forms and examples use the standard WRITTEN forms, not colloquial spoken contractions. Say so in the first milestone description, keep it consistent in every phrase and grammar example, and write `native` in the language's own script. Where the spoken form differs so much that a learner will hear something else, you may mention the spoken form in a phrase `note`, never as the main form.

## Steps

1. `npx tsx scripts/shared-plans/prompts.ts --language LANGUAGE --goal GOAL --level LEVEL`
   writes `DIR/roadmap.prompt.md`.
2. Read that file completely: system prompt, learner profile, the JSON schema of the `submit_plan` arguments. The system prompt and principles are your brief. Respect every limit in the schema. Where a field description gives a tighter range than the schema limits, follow the description.
3. Design the roadmap for THIS goal and THIS starting level: a learner who already understands some of the language must not get the same first milestone as a complete beginner. Because the schema has no field for it, define the romanisation convention inside the pronunciation rules (which marks or spellings stand for which sounds), keeping to five rules or fewer in total.
4. Write the `submit_plan` arguments as one JSON object to `DIR/roadmap.raw.json` (JSON only).
5. `npx tsx scripts/shared-plans/accept.ts DIR --designed-by "DESIGNED_BY"`. Fix the raw file and re-run until it exits 0.
6. Review the accepted roadmap as a critic BEFORE going on: objectives that are not observable behaviours, wrong or missing `buildsOn`, units out of order for the goal, anything not fitting the level. Fix `roadmap.raw.json` and re-accept; this happens before any `unit.raw.json` exists. Re-accepting a changed roadmap is refused once `unit.raw.json` exists, and removes `unit.json` and `unit.prompt.md` otherwise, so the unit is written after the roadmap is final.
7. `npx tsx scripts/shared-plans/prompts.ts --language LANGUAGE --goal GOAL --level LEVEL --unit`
   writes `DIR/unit.prompt.md` for the first unit. Read it completely.
8. Design the first unit: natural language as a native speaker would actually say it in that situation, the plan's romanisation used consistently, every schema limit respected. A dialogue role-play step may be written as "Dialogue: ..." in the exercise progression.
9. Write the `submit_unit` arguments to `DIR/unit.raw.json`, then run the accept command until it exits 0.
10. Review `unit.json` as a critic: any language error, unnatural phrase, wrong romanisation, wrong gloss, or grammar explanation that is not true. Fix and re-accept. If you are unsure about a form, put it in `uncertainties` rather than presenting it as certain.

## Report (final message, at most 12 lines)

- LANGUAGE / GOAL / LEVEL, and whether the last accept exited 0.
- Milestones and units count; first unit id and title.
- What you changed in each review step.
- Anything you are not sure is correct in the target language (specific items).
- Anything that blocked you.
