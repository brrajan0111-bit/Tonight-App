import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBrain, diversify, isOnMyServices, matchPercent, pickOne, rank, reasons, teachingDeck } from './engine.ts';
import { formatLength } from './format.ts';
import { moodsOf } from './moods.ts';
import { buildHome } from './rows.ts';
import { SAMPLE_TITLES } from './sampleData.ts';
import { applyRating, applySkip, doneIds, INITIAL, migrateV1, picksLeft, toggleSaved, toSignals } from './state.ts';
import type { Profile, Signal, Title } from './types.ts';

const profile: Profile = { country: 'India', services: ['Netflix'], languages: ['Hindi', 'English'], subtitlesOk: true, avoid: ['Horror'], shortOnly: false };
const by = (name: string) => SAMPLE_TITLES.find((t) => t.title === name)!;
const like = (name: string): Signal => ({ t: by(name), y: 1, w: 1.6 });
const hate = (name: string): Signal => ({ t: by(name), y: 0, w: 1.3 });
const setup = (signals: Signal[], p = profile) => {
  const brain = buildBrain(SAMPLE_TITLES, signals, p);
  return { brain, ranked: rank(SAMPLE_TITLES, brain, p, new Set(signals.map((s) => s.t.id))) };
};
const place = (ranked: { t: Title }[], name: string) => ranked.findIndex((r) => r.t.title === name);

test('loving a title lifts the ones like it, not just its genre', () => {
  const { ranked } = setup([like('Panchayat')]);
  assert.ok(place(ranked, 'Gullak') < 4);
  assert.ok(place(ranked, 'Gullak') < place(ranked, 'Oppenheimer'));
});

test('different favourites give a different feed', () => {
  const a = setup([like('Interstellar')]).ranked[0].t.id;
  const b = setup([like('Panchayat')]).ranked[0].t.id;
  assert.notEqual(a, b);
});

test('disliking a title pushes its neighbours down', () => {
  const before = setup([like('3 Idiots')]).brain.predict(by('Dune: Part Two')).p;
  const after = setup([like('3 Idiots'), hate('Interstellar')]).brain.predict(by('Dune: Part Two')).p;
  assert.ok(after < before);
});

test('genres to avoid and unwanted languages never show', () => {
  const { ranked } = setup([like('Drishyam')], { ...profile, subtitlesOk: false });
  assert.ok(ranked.length > 0);
  assert.ok(ranked.every((r) => !r.t.genres.includes('Horror') && profile.languages.includes(r.t.language)));
});

test('reasons only claim links that exist', () => {
  const signals = [like('3 Idiots')];
  const { brain } = setup(signals);
  for (const t of SAMPLE_TITLES.filter((x) => x.title !== '3 Idiots')) {
    const p = brain.predict(t);
    const said = reasons(t, p, brain, [by('3 Idiots')]);
    assert.ok(said.length > 0);
    if (said.some((r) => r.text.includes('3 Idiots'))) assert.ok(p.twin!.strength >= 0.3);
  }
});

test('works with nothing to learn from, and with odd data', () => {
  const { ranked } = setup([]);
  assert.ok(ranked.every((r) => Number.isFinite(r.p) && Number.isFinite(r.unsure)));
  const bare: Title = { ...by('Coco'), id: 'movie:0', keywords: [], directors: [], people: [], recs: [], genres: [], votes: 0, rating: 0, year: 0 };
  assert.ok(Number.isFinite(buildBrain([bare], [like('Coco')], profile).predict(bare).p));
  assert.equal(rank([], buildBrain([], [], profile), profile, new Set()).length, 0);
  assert.equal(matchPercent(1), 98);
});

test('home shows each title once', () => {
  const signals = [like('3 Idiots'), like('Panchayat'), like('Drishyam')];
  const { brain, ranked } = setup(signals);
  const home = buildHome(ranked, brain, profile, signals.map((s) => s.t), { kind: 'all', mood: null });
  const ids = [home.hero!.t.id, ...home.rows.flatMap((r) => r.items.map((i) => i.t.id))];
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(home.rows.every((r) => r.items.length >= 3));
});

test('swipe deck and varied lists have no repeats', () => {
  const { brain, ranked } = setup([like('3 Idiots')]);
  for (const list of [teachingDeck(ranked, brain, 8), diversify(ranked, brain, (r) => r.p, 8)]) {
    assert.equal(list.length, 8);
    assert.equal(new Set(list.map((r) => r.t.id)).size, 8);
  }
});

test('pick for me respects apps, time, mood and what was already shown', () => {
  const { ranked } = setup([like('3 Idiots')]);
  const o = { maxMinutes: 120, mood: null, exclude: [] };
  const first = pickOne(ranked, profile, o)!;
  assert.ok(isOnMyServices(first.t, profile) && first.t.runtime <= 120);
  assert.notEqual(pickOne(ranked, profile, { ...o, exclude: [first.t.id] })?.t.id, first.t.id);
  assert.equal(pickOne(ranked, { ...profile, services: [] }, o), null);
});

test('skips: only "not my kind" teaches, "not tonight" comes back', () => {
  const t = by('Coco');
  const taste = applySkip(INITIAL, t, 'taste', '2026-01-01');
  assert.deepEqual(toSignals(taste).map((s) => s.y), [0]);
  const later = applySkip(INITIAL, t, 'later', '2026-01-01');
  assert.equal(toSignals(later).length, 0);
  assert.ok(doneIds(later, '2026-01-01').has(t.id));
  assert.ok(!doneIds(later, '2026-01-02').has(t.id));
});

test('ratings outweigh saves, and guesses are scored once', () => {
  const t = by('Coco');
  let s = toggleSaved(INITIAL, t);
  assert.equal(toSignals(s)[0].w, 0.5);
  s = applyRating(s, t, 3, 0.8);
  s = applyRating(s, t, -2, 0.9);
  assert.equal(toSignals(s).length, 1);
  assert.deepEqual(s.guesses.map((g) => g.right), [true]);
});

test('free picks run out and refill the next day', () => {
  const s = { ...INITIAL, picks: { day: '2026-01-01', used: 3 } };
  assert.equal(picksLeft(s, '2026-01-01', true), 0);
  assert.equal(picksLeft(s, '2026-01-02', true), 3);
  assert.equal(picksLeft(s, '2026-01-01', false), Infinity);
});

test('version 1 data carries over with real ids', () => {
  const s = migrateV1({ onboarded: true, ratings: { 'movie:2': 3, 'movie:11': 0, 'movie:1': 1, 'series:31': 3 }, watchlist: ['movie:14'] });
  assert.equal(s.ratings[by('3 Idiots').id], 3);
  assert.equal(Object.keys(s.ratings).length, 3, 'a title they had not seen is suggested again');
  assert.deepEqual(s.watchlist, [by('Coco').id]);
  assert.equal(s.onboarded, true);
  assert.equal(migrateV1({ onboarded: true, ratings: { 'movie:2': 3 } }).onboarded, false);
});

test('length and mood helpers', () => {
  assert.equal(formatLength(by('Panchayat')), '4 seasons · 35m episodes');
  assert.equal(formatLength({ ...by('Coco'), runtime: 0 }), '');
  assert.equal(moodsOf(['Comedy'], [])[0], 'Light and fun');
  assert.ok(moodsOf(['Sci-Fi', 'Drama'], ['time travel', 'dream']).includes('Mind-bending'));
  assert.equal(moodsOf([], []).length, 1);
});
