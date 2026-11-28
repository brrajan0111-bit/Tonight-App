import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchTarget } from './deeplinks.ts';

test('known service gets a search link with the title encoded', () => {
  const t = watchTarget('Netflix', 'Zindagi Na Milegi Dobara');
  assert.equal(t?.url, 'https://www.netflix.com/search?q=Zindagi%20Na%20Milegi%20Dobara');
});

test('unknown service falls back to the where-to-watch page', () => {
  assert.equal(watchTarget('Movie Sphere+', 'X', 'https://example.org/w')?.url, 'https://example.org/w');
  assert.equal(watchTarget('Movie Sphere+', 'X'), null);
});
