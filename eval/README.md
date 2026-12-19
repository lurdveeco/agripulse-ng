# Accuracy check

Result on 19 December 2026: **12 of 15 correct (80%)** with `gemini-3.1-flash-lite`.

- 13 photos are from the [PlantVillage dataset](https://github.com/spMohanty/PlantVillage-Dataset), 1 is from Wikimedia Commons and 1 is Itiola's own. Links are in `photos.json`.
- The PlantVillage photos are the first files in each folder, chosen before any results were seen.
- Each photo was asked once, with no retries. A failed or rejected answer would count as wrong.
- `scripts/eval.mjs` uses the app's own prompt, schema, parser and `validateDiagnosis`, and calls Gemini directly, so nothing is added to the public radar.
- Full answers are in `raw-answers.json`.

Limits:

- 15 photos is a small set. It covers maize and tomato only, with no clearly labelled cassava mosaic photo found on Wikimedia Commons.
- PlantVillage photos are single leaves on a plain background, and Gemini may have seen this public dataset in training. Real farm photos may score lower.
- The photos were sent as they are. The app would also re-save each one as a JPEG of at most 1024 px.

Run it again:

```
node scripts/eval.mjs --fetch
node scripts/eval.mjs --env supabase/functions/.env
```

`own-maize-fall-armyworm-1.jpg` is not in the repository. Add it to `eval/photos/` by hand.
