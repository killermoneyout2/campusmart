// Alerts and confirmations that work on phones and on the web
// (React Native's Alert does nothing in a browser).
import { Alert, Platform } from 'react-native';

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') { window.alert(message ? `${title}\n\n${message}` : title); return; }
  Alert.alert(title, message);
}

export function confirm(title: string, message: string, opts: { confirm?: string; destructive?: boolean } = {}): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: opts.confirm ?? 'OK', style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// A short list of choices (action sheet). On the web, falls back to a numbered prompt.
export function choose(title: string, options: { label: string; destructive?: boolean; run: () => void }[]) {
  if (Platform.OS === 'web') {
    const pick = window.prompt(`${title}\n\n${options.map((o, i) => `${i + 1}. ${o.label}`).join('\n')}\n\nType a number:`);
    const n = Number(pick) - 1;
    if (options[n]) options[n].run();
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({ text: o.label, style: o.destructive ? 'destructive' as const : 'default' as const, onPress: o.run })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
