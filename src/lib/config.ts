/**
 * Premium and ads stay hidden until Google Play billing and AdMob are
 * connected. While this is false everyone gets unlimited picks and no ads,
 * so testers never see a price or an empty ad space.
 */
export const PREMIUM_READY = false;

/** Shown in the privacy policy. Must be set before the policy goes online. */
export const SUPPORT_EMAIL = '';

export const PRIVACY_URL = 'https://brrajan0111s-team-tonight-app.expo.app/privacy';

/**
 * Premium prices shown in the app. Must match the prices set in the stores,
 * which convert the dollar price to each country's own currency.
 */
export const PRICES = { india: { month: '₹49', year: '₹399' }, elsewhere: { month: '$1.49', year: '$11.99' } };
