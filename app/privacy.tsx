import { InfoPage } from '@/components/InfoPage';
import { SUPPORT_EMAIL } from '@/lib/catalog';

export default function Privacy() {
  return (
    <InfoPage title="Privacy policy" updated="30 November 2026"
      intro="Passify Market is part of Passify, run by TTR Foundry and built by Africode Studios. This page explains what we collect, why, and the control you have over it."
      blocks={[
        { h: 'What we collect', icon: 'document-text-outline', list: [
          'Your name, school email address and password (stored encrypted; we can\'t see it).',
          'Anything you choose to add: a profile photo, programme, year of study and a short bio.',
          'Your listings and their photos, your messages, saved items, reviews and reports.',
          'A push notification token for your phone, if you allow notifications.',
          'Basic technical logs (such as errors) needed to keep the service running.',
        ] },
        { h: 'Who can see what', icon: 'eye-outline', list: [
          'Other signed-in members see your name, photo, programme, bio, listings, reviews and rating. Your email address is not shown on your profile.',
          'Messages are visible only to the two people in the conversation.',
          'Moderators can see reports, listings and profiles. They can\'t read chats; if you report a message, a copy of that one message is attached to the report.',
          'People who aren\'t signed in can\'t see anything on Passify Market.',
        ] },
        { h: 'What we don\'t do', icon: 'ban-outline', list: [
          'We don\'t sell your data or show you third-party ads.',
          'We don\'t handle payments or see your MoMo details.',
          'We don\'t track your location.',
        ] },
        { h: 'Where it\'s stored', icon: 'server-outline', p:
          'Data is stored with Supabase on servers in the European Union (Ireland). Photos are stored there too. Data is sent over encrypted connections.' },
        { h: 'Your choices', icon: 'options-outline', list: [
          'Edit your profile at any time.',
          'Turn notifications on or off in Settings.',
          'Block members you don\'t want to deal with.',
          'Delete your account in Settings. This permanently deletes your profile, listings, messages and reviews.',
        ] },
        { h: 'Your rights', icon: 'scale-outline', p:
          `Under Ghana's Data Protection Act, 2012 (Act 843) you can ask what data we hold about you, ask us to correct it, or ask us to delete it. Write to ${SUPPORT_EMAIL} and we'll reply within 30 days.` },
      ]} />
  );
}
