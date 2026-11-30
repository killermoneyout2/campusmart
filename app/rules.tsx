import { InfoPage } from '@/components/InfoPage';
import { SUPPORT_EMAIL } from '@/lib/catalog';

export default function Rules() {
  return (
    <InfoPage title="Community rules" updated="30 November 2026"
      intro="Passify Market is a marketplace for the Lancaster University Ghana community. By using it you agree to these rules and to the university's own code of conduct."
      blocks={[
        { h: 'Who can use Passify Market', icon: 'school-outline', p:
          'Current students and staff with a Lancaster University Ghana email address. One account per person. Don\'t share your account.' },
        { h: 'What you can\'t sell', icon: 'close-circle-outline', list: [
          'Alcohol, tobacco, vapes, drugs or prescription medicine.',
          'Weapons, including knives and anything made to look like a weapon.',
          'Stolen goods, counterfeit items, or anything you don\'t own.',
          'Completed assignments, exam answers, or anything else that breaks the university\'s academic integrity rules. Your own notes and study guides are fine.',
          'Accounts, passwords, SIM cards registered to someone else, or personal data.',
          'Animals, and anything illegal in Ghana.',
        ] },
        { h: 'Be honest', icon: 'checkmark-circle-outline', list: [
          'Use your own photos and describe the condition accurately, including faults.',
          'Only list things you actually have and are ready to sell.',
          'Mark items as reserved or sold when they are, so others don\'t waste a trip.',
        ] },
        { h: 'Be respectful', icon: 'people-outline', p:
          'No harassment, threats, discrimination, or sexual content, in listings, profiles or chats. Don\'t spam, and don\'t post the same item over and over (use "Bump" once a day instead).' },
        { h: 'Deals are between members', icon: 'swap-horizontal-outline', p:
          'Passify Market helps you find and talk to each other. Payments happen directly between members, by MoMo or cash; Passify Market never holds money and isn\'t a party to the sale. Follow the safety tips.' },
        { h: 'Moderation', icon: 'shield-half-outline', p:
          'Moderators can remove listings and suspend accounts that break these rules. Moderators can\'t read your chats; when you report a message, they see only that message. Serious cases may be passed to the university.' },
        { h: 'Questions', icon: 'mail-outline', p: `Write to ${SUPPORT_EMAIL}.` },
      ]} />
  );
}
