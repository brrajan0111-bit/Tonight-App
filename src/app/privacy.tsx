import { ScrollView, Text, View } from 'react-native';
import { Heading } from '../components/ui';
import { SUPPORT_EMAIL } from '../lib/config';
import { useColors } from '../lib/theme';

const SECTIONS: [string, string][] = [
  ['What stays on your phone', 'Your country, apps, languages, ratings, skips and saved titles are stored on your phone. Tonight has no accounts and does not ask for your name, email or location.'],
  [
    'Ads',
    "Tonight is free and shows ads from Google AdMob. To choose, show and measure ads and to prevent fraud, Google may collect your internet address (which can suggest your general area), your device's advertising ID, how you interact with the app and ads, and crash and performance information. We never give Google your ratings, searches or saved titles. You can reset or delete the advertising ID in your phone's settings, under Google, then Ads. Where the law requires it, we ask for your consent first, and you can change your answer on the About page.",
  ],
  [
    'What the app sends',
    'To find titles, the app asks our server for movie and series details. Those requests include what you type in search, your country and languages, and the titles we need to look up, which can include ones you rated or saved. They are not linked to your name. Our server passes them to TMDB, the movie database we use.',
  ],
  [
    'Who else is involved',
    'Expo hosts our server and delivers app updates. Like any website, it receives your internet address, and the app gives it a random ID for your installation. Posters usually load directly from TMDB, which then also receives your internet address. We do not sell your data.',
  ],
  ['Links to other apps', 'Streaming services and trailers on YouTube open outside Tonight. Their own privacy policies apply there.'],
  ['Children', 'Tonight is not made for children under 13.'],
  ['Deleting your data', 'In the app, open My taste, then About and data credits, then Reset the app. Uninstalling the app also removes it.'],
  ['Changes', 'If this policy changes, for example when accounts are added, we will update this page before the change takes effect.'],
];

/** Also published on the web, because Google Play needs a public link to it. */
export default function Privacy() {
  const c = useColors();
  const body = { color: c.text, fontSize: 16, lineHeight: 25 } as const;
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 24, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
      <View style={{ gap: 6 }}>
        <Heading size={30}>Privacy policy</Heading>
        <Text style={{ color: c.muted, fontSize: 15 }}>Tonight: What to Watch. Updated 2 January 2027.</Text>
      </View>
      {SECTIONS.map(([title, text]) => (
        <View key={title} style={{ gap: 6 }}>
          <Heading size={19}>{title}</Heading>
          <Text style={body}>{text}</Text>
        </View>
      ))}
      {SUPPORT_EMAIL !== '' && (
        <View style={{ gap: 6 }}>
          <Heading size={19}>Contact</Heading>
          <Text style={body}>Questions or requests: {SUPPORT_EMAIL}</Text>
        </View>
      )}
    </ScrollView>
  );
}
