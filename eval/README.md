# Accuracy check

Result on 19 December 2026: **23 of 30 correct (77%)** with `gemini-3.1-flash-lite`.

| Crop | Correct |
| --- | --- |
| Maize | 10 of 13 |
| Tomato | 8 of 9 |
| Cassava | 5 of 8 |

All 7 wrong answers hit the 90% confidence cap. For 6 of them the app also said "Could also be" and asked the farmer to
confirm; for 4 of those, the right disease was in that list. The other miss is the serious one: a cassava leaf with
bacterial blight was called healthy, with no warning. The app adds "Could also be" to every disease it names, right or
wrong, so the warning does not single out the wrong answers.

## Earlier runs on the same day

- **First check, 15 photos:** 12 of 15.
- **First version of the "Could also be" prompt, 30 photos:** 21 of 30. One photo timed out, and a healthy maize leaf was
  called Maize Streak Virus.
- **Comparison, 30 photos:** the old prompt got 22 of 30. The new prompt without its named example diseases got 23 of 30,
  so the examples were removed. The result at the top is a fresh run after that change.

Because the prompt was changed after seeing these photos, the score may be slightly flattering. Differences of 1 or 2
photos are within normal run-to-run variation.

## How it was done

- 20 photos are from the [PlantVillage dataset](https://github.com/spMohanty/PlantVillage-Dataset), 8 cassava photos are from the test part of the iCassava 2019 dataset ([Hugging Face copy](https://huggingface.co/datasets/dpdl-benchmark/cassava)), 1 is from Wikimedia Commons and 1 is Itiola's own. Links are in `photos.json`.
- The PlantVillage and iCassava photos are the first ones listed for each disease, chosen before any results were seen.
- Each photo was asked once, with no retries. A failed or rejected answer would count as wrong.
- `scripts/eval.mjs` uses the app's own prompt, schema, parser and `validateDiagnosis`, and calls Gemini directly, so nothing is added to the public radar.
- Full answers are in `raw-answers.json`.

Limits:

- 30 photos is a small set, with only 2 photos for each cassava class.
- PlantVillage photos are single leaves on a plain background, and Gemini may have seen these public datasets in training. Real farm photos may score lower.
- The photos were sent as they are. The app would also re-save each one as a JPEG of at most 1024 px.

Run it again:

```
node scripts/eval.mjs --fetch
node scripts/eval.mjs --env supabase/functions/.env
```

`own-maize-fall-armyworm-1.jpg` is not in the repository. Add it to `eval/photos/` by hand.
