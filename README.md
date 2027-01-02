# Tonight

A phone app (Android and iPhone) that learns what you like and tells you which movie or series to watch tonight, and where to stream it in your country.

Built with Expo (React Native) and Expo Router.

## What's in this version

- **Quick start:** pick your apps and languages, then tap posters of titles you love. The wall reshapes around each tap.
- **Tonight:** one best match with the reason for it, then rows such as "Because you loved 3 Idiots", "Ready on your apps", "Hidden gems" and "Something different". Filter by movies, series or mood.
- **Swipe:** right to save, left if it's not for you, or say you've seen it. Every answer trains the predictions.
- **Pick for me:** choose your time and mood and get one title from apps you already pay for.
- **Title page:** match, reasons, trailer, plot, where to stream, rent or buy, and more like it.
- **Search** covers the whole TMDB catalogue. **My list** sorts what you saved by match and by app.
- **My taste** shows what the app has learned and how often its guesses were right.
- **Free, paid for by ads:** one AdMob card on Tonight and one on the title page. Set the ids in `src/lib/config.ts` and `app.json`; until then test builds show Google's practice ads.
- Everything is saved on the phone. Data from the first version carries over.

## How it predicts what you'll like

It all runs on the phone (`src/lib/engine.ts`) and blends:

1. **Viewers alike:** "also liked" links between titles, trusted only when something else backs them up.
2. **Movie DNA:** themes, director, cast, genre, language and era compared with each favourite. Rare traits count for more.
3. **Your own model:** a small Bayesian logistic regression trained on every like and dislike. It also knows what it is unsure about, which decides the cards in Swipe.
4. **Quality and reach**, compared within each language.

`src/lib/tmdb.ts` first finds about 180 titles worth scoring, starting from the user's favourites.

`npm run compare` checks it against the first version on real titles: it hides one favourite of 12 made-up viewers at a time and sees whether each version finds it. On 27 December 2026 the hidden title reached the top 10 in 40 of 72 tries, up from 22. The blend was adjusted using these same viewers, so treat this as a sanity check, not as accuracy for real people.

## Try it on your phone

1. Install **Expo Go** from the Play Store or App Store.
2. On a computer with Node.js 20 or newer, run:

   ```bash
   npm install
   npx expo start
   ```

3. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

## Live movie data

Without a key the app uses a built-in sample catalogue of 34 titles. To switch to live data from TMDB:

1. Create a free account at themoviedb.org, then go to Settings, API, and copy the **API Read Access Token**.
2. Create a file named `.env.local` in this folder containing:

   ```
   EXPO_PUBLIC_TMDB_TOKEN=your_token_here
   ```

3. Restart `npx expo start`.

Note that an `EXPO_PUBLIC_` value is built into the app, so anyone with the app could read it. That's fine for testing; before public launch the TMDB calls move behind our own server (Step 3).

TMDB's free tier is for non-commercial use. A commercial licence is needed before public launch, and the app must show the TMDB and JustWatch credits (already on the About screen).

## For developers

| Command | What it does |
| --- | --- |
| `npm start` | Start the dev server |
| `npm test` | Run the prediction and saved-data tests |
| `npm run compare` | Compare predictions with the first version (needs the TMDB token) |
| `npm run typecheck` | Type-check the code |

Code layout: screens live in `src/app/` (Expo Router), shared UI in `src/components/`, and logic in `src/lib/` (`engine.ts` predicts, `rows.ts` lays out the home screen, `state.ts` is what gets saved, `store.tsx` ties them to React, `tmdb.ts` loads live data).
