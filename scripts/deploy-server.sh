#!/bin/sh
# Puts the server (movie data, posters, privacy page) live on EAS Hosting.
# Needs EXPO_TOKEN and the TMDB token in EXPO_PUBLIC_TMDB_TOKEN. EAS skips
# secret variables when deploying, so the token goes through a temporary,
# git-ignored file and is never part of the app.
set -e
cd "$(dirname "$0")/.."
HOST=https://brrajan0111s-team-tonight-app.expo.app
trap 'rm -f .env.production.local' EXIT
rm -rf dist
EXPO_PUBLIC_TMDB_TOKEN= EXPO_PUBLIC_API_BASE=$HOST npx expo export --platform web
if grep -rqF "$EXPO_PUBLIC_TMDB_TOKEN" dist; then echo "Token found in the build, stopping." >&2; exit 1; fi
(umask 077; printf 'TMDB_TOKEN=%s\n' "$EXPO_PUBLIC_TMDB_TOKEN" > .env.production.local)
EXPO_PUBLIC_TMDB_TOKEN= npx eas-cli@latest deploy --prod --environment production --non-interactive
