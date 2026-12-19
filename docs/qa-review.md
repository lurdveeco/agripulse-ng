# QA review (F8)

Date: 19 December 2026. Commit reviewed: `571c31b`.

**Fixed since the review (19 December 2026):** C1, C3, H1, H4, H5 (rain only), H9 and M15. C2 is partly fixed. Itiola chose the first six; M15 is the same problem as C1. Everything else is still open. The evidence column describes the app before the fixes.

How it was checked:

- **Reproduced**: I ran the app's real code and saw the problem. Network calls were faked or the app was in Offline demo, so no test reports were sent to the public radar.
- **Code**: found by reading the code, not triggered.

Layout was checked at 360 px (local build), 390 px and 1366 px (live site).

## Critical

| # | Problem | Evidence | Suggested fix |
|---|---|---|---|
| C1 | **A healthy leaf gets a spray plan.** The plan says "Problem: Healthy on your maize", then "Buy", "Mix" and "spray now". For the two healthy tomato photos Gemini's answer included mancozeb and copper hydroxide, which the app would print as things to buy and spray. | Reproduced | If healthy, show "No spray needed" in the plan, SMS, cure tabs, invoice and spray banner. **Fixed:** Healthy leaves show "No spray needed" in the plan, SMS, cure tabs, KPIs, spray banner and phone menu, with no invoice or label check. A "healthy" answer below 60% confidence is treated as unclear. |
| C2 | **Wrong diagnoses look certain.** All 3 misses in the accuracy check came back at 90-95% confidence, so the "below 60%" safety branch never ran. One fungal disease was called a virus and given an insecticide. | Reproduced | Show the second most likely disease, ask the farmer to confirm symptoms, and say "AI estimate, confirm before buying". **Partly fixed:** photo confidence is capped at 90%, and the app names up to 2 look-alike diseases and asks the farmer to confirm first. A sick leaf called healthy still gets no warning. |
| C3 | **"Sent to LGA extension desk" sends nothing.** The button makes no network call. Below 40% confidence the report is not saved anywhere, but the receipt says "Received" and "desk notified", and the plan says an officer will check. | Reproduced | Save low-confidence reports for the officer view, or change the words to "Not sent: show this to your extension officer". **Fixed:** The fake button is gone. The app says "Received" only when the report was saved online; otherwise it says "Not sent" and tells the farmer to show the leaf to an extension officer. |

## High

| # | Problem | Evidence | Suggested fix |
|---|---|---|---|
| H1 | **No harvest wait for uploaded photos.** The "Wait N days before harvest" line only appears for the 3 samples. | Reproduced | Ask Gemini for `phi_days`; if it is missing, print "Check the label for days to wait before harvest". **Fixed:** The plan and the cure card now say "Check the label for how many days to wait before harvest". Gemini is still not asked for the number of days. |
| H2 | **AI-chosen chemicals and doses are not checked.** Any chemical or dose Gemini returns is shown under a tab labelled "NAFDAC-registered". The only check is that there are 3 or more steps. | Code | Check against a short approved list with dose ranges; otherwise show "Ask an agro-dealer". |
| H3 | **The label guard ignores strength.** Emamectin 5% passes as a match for advice written for 1.9%, about 2.6 times the active ingredient at the same dose. Mixtures that contain the recommended ingredient also pass. | Reproduced | Compare concentration and warn when it differs or when there is a second ingredient. |
| H4 | **"SAFE TO SPRAY NOW" shows when the diagnosis is unclear.** The plan on the same page says "do not spray yet". | Reproduced | Hide the green banner when confidence is low or the leaf is healthy. **Fixed:** The banner says "Do not spray yet" when the diagnosis is unclear and "No spray needed" when the leaf is healthy. The phone menu does the same. |
| H5 | **Missing rain data counts as 0% rain.** The app then says it is safe to spray. | Reproduced | Treat missing rain, wind or temperature as unsafe or unknown. **Fixed:** Missing rain data shows as unknown and can never be rated safe. Missing wind or temperature is still read as 0. |
| H6 | **Offline weather can say "safe to spray now".** The estimate is a fixed dry-season pattern for Kwara, used on any date and for Lagos and Kano too. | Code | Never show "safe now" from an estimate; say "Check the sky, weather not live". |
| H7 | **Anyone can post fake outbreaks or use up the Gemini quota.** `analyze-farm` takes ready-made answers with no photo, and there is no sign-in or rate limit. | Code | Accept only the 3 known sample IDs, and add a rate limit per IP. |
| H8 | **Demo reports look like real ones on the live radar.** Saved sample runs are stored with `sample = false`. At least 4 of the 20 reports not marked as samples exactly match a built-in sample answer. Every Judge Demo run adds more. | Reproduced | Set `sample = true` when the source is a preset, and clean up the existing rows. |
| H9 | **Money "protected" by spraying a virus.** Cassava Mosaic shows "Spend ₦6,000, protect ₦231,000, 38.5× return", while the app says no spray cures it. | Reproduced | Hide the return figure for viruses. **Fixed:** The return line is hidden for viruses and the tile now says "Crop value at risk". |

## Medium

| # | Problem | Evidence | Suggested fix |
|---|---|---|---|
| M1 | "DELAY SPRAYING, SAVE ₦6,250" appears on a clear night with 0% rain. Nothing would have washed off. | Reproduced | Count the saving only when rain is the reason for waiting. |
| M2 | Returns assume the spray saves 100% of the loss, giving figures such as 46× and 80×. | Reproduced | Apply a stated effectiveness, such as 60-70%, and label it an estimate. |
| M3 | A dose such as "2 tablespoons" gives 0 packs, ₦0 and a 96× return, and the plan says the problem is not confirmed. | Reproduced | Show "Ask the dealer for the amount" and hide the costs. |
| M4 | The invoice orders both the chemical and the organic product, but the plan says "or". | Code | Let the farmer choose one before making the invoice. |
| M5 | The crop stays on Maize after a photo upload. Forgetting to change it gives Gemini and the prices the wrong crop. | Reproduced | Ask "Which crop is this?" after each upload. |
| M6 | Changing the crop while a sample is selected is ignored: choosing Cassava still runs Maize. | Reproduced | Lock the crop box on samples, or clear the sample when the crop changes. |
| M7 | A farm size of -5, 0 or blank is silently treated as 1 acre. | Reproduced (-5) | Show an error and stop the run. |
| M8 | Above 500 hectares the dose is capped without saying so, but the text and crop value use the full size. | Reproduced | Show "Maximum 500 hectares" at the input. |
| M9 | One plot is told to spray a full 15 L knapsack, about 1.6 times the planned rate. | Reproduced | Show part loads, such as "about 9 L with 12 ml". |
| M10 | With no chemical recommended, the sample good label shows "Wrong active ingredient… the plan recommends ." The card says only expiry and NAFDAC number are checked. | Reproduced | Skip the ingredient check when the recommended list is empty. |
| M11 | Expiry dates such as "12 MAR 2027", "MAR 27" and "03/27" are called unreadable, so an expired "12 MAR 2024" is not flagged as expired. | Reproduced | Support day-month-year text and two-digit years. |
| M12 | "Matches recommendation" in green can read as "genuine". The app only checks that a NAFDAC number is printed. | Code | Add "This does not prove the product is genuine". |
| M13 | The label photo button can open only the camera on phones, the same fault fixed for leaf photos. An unreadable image fails with no message. | Code | Add "Choose photo" and an error message. |
| M14 | Virus advice is written for cassava. Maize Streak Virus gets "replant clean resistant stems", and the Chemical tab blames whitefly. | Reproduced (plan) | Word the advice by crop and insect. |
| M15 | Healthy leaves get the receipt "low confidence, desk notified" and the lesson "Spot Healthy early". | Reproduced | Add a separate receipt and lesson for healthy leaves. **Fixed:** Healthy leaves get "No report needed" and the lesson "Check your crop every week". |
| M16 | Your own repeat runs count as other farms in "N reports within 30 km". | Code | Remember this device's report IDs and leave them out. |
| M17 | Outbreak counts need an exact name match, so "Fall armyworm" and "Fall Armyworm" count separately. | Code | Map names to one standard list before saving. |
| M18 | "Re-check reminder saved" never reminds anyone. The saved date is not read again. | Code | Show due re-checks on opening, or say "Note the date". |
| M19 | "Next 48 hours" covers today and tomorrow only, about 28 hours if you run it at 20:00. | Code | Request 3 forecast days. |
| M20 | On a 360 px phone the diagnosis starts about 5 screens down and the plan about 10. | Reproduced | Collapse Agent Brain after a run and move the plan up. |
| M21 | Light mode text is hard to read outdoors: green is about 2.4:1 and gold about 2.0:1 against the background. The guideline is 4.5:1. | Reproduced | Use darker green and gold in light mode. |
| M22 | Photos go to Google Gemini and notes are stored, but the farmer is not told. | Code | Add one line by the photo button. |

## Low

| # | Problem | Evidence | Suggested fix |
|---|---|---|---|
| L1 | Choosing Yorùbá or Hausa changes few labels; most cards stay in English. | Code | Translate card titles and buttons first. |
| L2 | Gemini writes messages in 4 languages that no screen shows, which adds waiting time. | Code | Remove `messages` from the request, or show them. |
| L3 | Lesion labels overlap on the cassava sample. | Reproduced | Number the boxes and list the names below. |
| L4 | The "Live" badge shows whenever keys are set, even if Supabase is down. | Code | Base it on the last successful call. |
| L5 | Hanging up the feature phone while it is loading brings the result screen back. | Code | Ignore results after hanging up. |
| L6 | Spray safety steps leave out eye protection, though the invoice sells goggles. | Code | Add goggles to the steps. |
| L7 | Typing while the microphone is listening can be overwritten. | Code | Add speech to the latest note text. |
| L8 | The accuracy table needs sideways scrolling on phones. | Reproduced | Stack the rows as cards on small screens. |

## What passed

- No page-level sideways scrolling at 360, 390 or 1366 px, including with a 99,999 acre farm.
- No buttons smaller than 40 px on the main page at 360 px.
- Private notes and label checks cannot be read with the public key (both returned 401).
- The Judge Demo steps through all 10 steps at 360 px in Offline demo.

## Not covered

- Real phones, the real camera, voice typing and read aloud.
- The correctness of the Yorùbá and Hausa text, which needs a native speaker.
- Pesticide doses against official NAFDAC labels, which needs an agronomist.
- Loading speed: the site opened in the browser, but direct requests from this laptop to Vercel timed out several times. I did not find the cause.
