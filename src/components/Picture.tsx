import { Image } from 'expo-image';
import { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';
import { API_BASE, IMG } from '../lib/tmdb';

/**
 * Some networks block TMDB's picture site, often by never answering. So the
 * first picture is preceded by a quick check, and if that fails every picture
 * comes through our server instead.
 */
let blocked = false;
let checking = false;
let checkedAt = 0;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

async function check() {
  if (!API_BASE || blocked || checking || Date.now() - checkedAt < 30000) return;
  checking = true;
  const probe = async (url: string, ms: number) => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), ms);
    const ok = await fetch(url, { signal: stop.signal }).then((r) => r.ok, () => false);
    clearTimeout(timer);
    return ok;
  };
  const small = '/w92/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg';
  // Only switch if our server can do better; otherwise the phone is just offline.
  if (!(await probe(IMG + small, 4000)) && (await probe(`${API_BASE}/api/img?p=${small}`, 10000))) {
    blocked = true;
    listeners.forEach((f) => f());
  }
  checkedAt = Date.now();
  checking = false;
}

/** A poster or backdrop that fills its parent. */
export function Picture({ url, label, top }: { url?: string; label?: string; top?: boolean }) {
  const viaServer = useSyncExternalStore(subscribe, () => blocked, () => blocked);
  useEffect(() => void check(), []);
  const source = viaServer && url?.startsWith(IMG) ? `${API_BASE}/api/img?p=${url.slice(IMG.length)}` : url;
  return <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={top ? 'top' : 'center'} transition={200} recyclingKey={url} accessibilityLabel={label} onError={() => void check()} />;
}
