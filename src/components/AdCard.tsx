import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AD_UNITS } from '../lib/config';
import { useColors } from '../lib/theme';
import { Button } from './ui';

type Ads = typeof import('react-native-google-mobile-ads');

/** Expo Go doesn't contain Google's ad code, so there the app simply has no ads. */
const ads: Ads | null = (() => {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return null;
  try {
    return require('react-native-google-mobile-ads') as Ads;
  } catch {
    return null;
  }
})();

const practice = Updates.channel !== 'production';
const unitFor = (spot: keyof typeof AD_UNITS) => AD_UNITS[spot] || (practice ? ads?.TestIds.BANNER : undefined);

let starting: Promise<boolean> | null = null;

/** Asks for consent where the law requires it, then starts AdMob. True if ads may be shown. */
function start(): Promise<boolean> {
  starting ??= (async () => {
    if (!ads) return false;
    try {
      const real = Object.values(AD_UNITS).some(Boolean);
      const info = await ads.AdsConsent.gatherConsent().catch(() => ads.AdsConsent.getConsentInfo());
      // The practice ids have no consent form set up, and need none.
      if (real && !info.canRequestAds) return false;
      await ads.default().setRequestConfiguration({ maxAdContentRating: ads.MaxAdContentRating.T });
      await ads.default().initialize();
      return true;
    } catch {
      starting = null;
      return false;
    }
  })();
  return starting;
}

/** One ad, clearly marked. Takes no space unless an ad has loaded. */
export function AdCard({ spot }: { spot: keyof typeof AD_UNITS }) {
  const c = useColors();
  const [ok, setOk] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const unit = unitFor(spot);
  useEffect(() => {
    if (!unit) return;
    let gone = false;
    start().then((x) => !gone && setOk(x));
    return () => {
      gone = true;
    };
  }, [unit]);
  if (!ads || !unit || !ok) return null;
  return (
    <View style={{ alignItems: 'center', gap: 6, marginVertical: loaded ? 4 : 0 }}>
      {loaded && <Text style={{ color: c.muted, fontSize: 12 }}>Ad</Text>}
      <ads.BannerAd unitId={unit} size={ads.BannerAdSize.MEDIUM_RECTANGLE} onAdLoaded={() => setLoaded(true)} onAdFailedToLoad={() => setLoaded(false)} />
    </View>
  );
}

/** Lets people change their ad consent, where the law gives them that choice. */
export function AdChoices() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!ads) return;
    start()
      .then(() => ads.AdsConsent.getConsentInfo())
      .then((i) => setShow(i.privacyOptionsRequirementStatus === ads.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED))
      .catch(() => {});
  }, []);
  return show && ads ? <Button ghost label="Ad choices" onPress={() => void ads.AdsConsent.showPrivacyOptionsForm().catch(() => {})} /> : null;
}
