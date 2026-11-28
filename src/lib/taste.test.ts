import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_TITLES } from './sampleData.ts';
import { nudge, pickOne, rankFeed, reason, seedWeights, formatLength, moodFromGenres } from './taste.ts';
import type { Profile } from './types.ts';

const profile: Profile = {
  country: 'India',
  services: ['Netflix'],
  languages: ['Hindi', 'English'],
  subtitlesOk: true,
  genres: ['Thriller', 'Crime', 'Drama'],
  avoid: ['Horror'],
  moods: ['Gripping'],
  shortOnly: false,
};
const none = { ratings: {}, hidden: [] };

test('feed puts liked genres above avoided ones', () => {
  const w = seedWeights(profile);
  const feed = rankFeed(SAMPLE_TITLES, w, profile, none);
  const thriller = feed.findIndex((t) => t.genres.includes('Thriller'));
  const horror = feed.findIndex((t) => t.genres.includes('Horror'));
  assert.ok(thriller >= 0);
  assert.ok(horror === -1 || horror > thriller);
});

test('liking a title raises its genres', () => {
  const w = seedWeights(profile);
  const coco = SAMPLE_TITLES.find((t) => t.title === 'Coco')!;
  const after = nudge(w, coco, 3);
  assert.equal(after.genre.Animation, 3);
  assert.equal(w.genre.Animation, undefined, 'original weights are not changed');
});

test('rated and hidden titles leave the feed', () => {
  const w = seedWeights(profile);
  const first = rankFeed(SAMPLE_TITLES, w, profile, none)[0];
  const feed = rankFeed(SAMPLE_TITLES, w, profile, { ratings: { [first.id]: 3 }, hidden: [] });
  assert.ok(!feed.some((t) => t.id === first.id));
});

test('pick only returns titles on my services and within time', () => {
  const w = seedWeights(profile);
  const t = pickOne(SAMPLE_TITLES, w, profile, none, { maxMinutes: 120, mood: null, exclude: [] });
  assert.ok(t);
  assert.ok(t.stream.includes('Netflix'));
  assert.ok(t.runtime <= 120);
});

test('pick returns null when nothing fits', () => {
  const w = seedWeights(profile);
  const t = pickOne(SAMPLE_TITLES, w, { ...profile, services: [] }, none, { maxMinutes: null, mood: null, exclude: [] });
  assert.equal(t, null);
});

test('reason names a loved title with shared genres', () => {
  const w = seedWeights(profile);
  const drishyam = SAMPLE_TITLES.find((t) => t.title === 'Drishyam')!;
  const talvar = SAMPLE_TITLES.find((t) => t.title === 'Talvar')!;
  assert.equal(reason(talvar, w, [drishyam]), 'Because you loved Drishyam');
});

test('length and mood helpers', () => {
  const panchayat = SAMPLE_TITLES.find((t) => t.title === 'Panchayat')!;
  assert.equal(formatLength(panchayat), '4 seasons · 35m episodes');
  assert.equal(moodFromGenres(['Comedy']), 'Light and fun');
  assert.equal(moodFromGenres(['Sci-Fi', 'Drama']), 'Mind-bending');
});
