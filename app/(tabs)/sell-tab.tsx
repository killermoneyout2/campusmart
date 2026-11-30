import { Redirect } from 'expo-router';

// The Sell tab button opens the /sell modal; this route only exists to hold its place.
export default function SellTab() {
  return <Redirect href="/sell" />;
}
