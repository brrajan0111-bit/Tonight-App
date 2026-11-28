# Tonight

A phone app (Android and iPhone) that learns what you like and tells you which movie or series to watch tonight, and where to stream it in your country.

Built with Expo (React Native) and Expo Router.

## What's in this version

- **Onboarding quiz:** country, your streaming apps, languages, genres, mood, and 10 quick ratings. Each answer seeds your taste profile.
- **For You feed:** movies and series ranked by how well they match your taste, with a one-line reason and the services that carry each one. Filters for Movies, Series, On my services, Under 2 hours and language.
- **Pick one for me:** choose your time and mood and get one title from apps you already pay for. Free users get 3 a day.
- **Skip with a reason:** already seen, not my kind, not on my apps, or not tonight. Only "not my kind" counts against your taste.
- **Title page:** plot, cast, rating, and where to stream, rent or buy in your country.
- **Watchlist, Search and Profile** (your taste, quiz answers, history).
- **Premium screen and ad slot:** placeholders. Store billing and a real ad network are added before launch.
- Everything is saved on the phone, so your taste survives restarts.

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
| `npm test` | Run the recommendation logic tests |
| `npm run typecheck` | Type-check the code |

Code layout: screens live in `src/app/` (Expo Router), shared UI in `src/components/`, and the recommendation logic, data and storage in `src/lib/` (`taste.ts` is the scoring, `store.tsx` holds app state, `tmdb.ts` loads live data).
