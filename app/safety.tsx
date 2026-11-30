import { InfoPage } from '@/components/InfoPage';

export default function Safety() {
  return (
    <InfoPage title="Safety tips"
      intro="Everyone on Passify Market has a verified Lancaster University Ghana email, but it's still worth being careful."
      blocks={[
        { h: 'Meet on campus, in daylight', icon: 'location-outline', list: [
          'Choose a busy spot: the library entrance, the cafeteria, the main reception.',
          'Avoid meeting in hostels or off campus for a first deal.',
          'Tell a friend where you\'re going if the item is valuable.',
        ] },
        { h: 'See it before you pay', icon: 'eye-outline', list: [
          'Check the item works and matches the photos before handing over money.',
          'For phones and laptops, check they\'re not locked to someone else\'s account.',
          'Never pay or send MoMo in advance for something you haven\'t seen.',
        ] },
        { h: 'Pay safely', icon: 'cash-outline', list: [
          'Cash or MoMo at the meetup is the safest way.',
          'Check the MoMo confirmation arrives before the seller leaves (or before you hand over the item, if you\'re selling).',
          'Never share your MoMo PIN or a verification code, even with someone who says they\'re from Passify Market. We will never ask.',
        ] },
        { h: 'Keep the chat in the app', icon: 'chatbubbles-outline', p:
          'If something goes wrong, messages inside Passify Market help moderators understand what happened. Be wary of anyone who pushes to move to another app straight away.' },
        { h: 'Report anything that feels off', icon: 'flag-outline', p:
          'Use "Report" on a listing, a profile or in a chat. Moderators review every report, and the other person isn\'t told who reported them. If you feel unsafe, contact campus security first.' },
      ]} />
  );
}
