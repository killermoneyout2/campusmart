import { useWindowDimensions } from 'react-native';
import { space } from '@/lib/theme';

export const MAX_CONTENT = 1100;

// Two columns on phones, more on tablets and the web; returns card width too.
export function useGrid() {
  const { width } = useWindowDimensions();
  const content = Math.min(width, MAX_CONTENT);
  const columns = content >= 1000 ? 4 : content >= 680 ? 3 : 2;
  const gap = space.md;
  const pad = space.lg;
  const cardWidth = Math.floor((content - pad * 2 - gap * (columns - 1)) / columns);
  return { columns, gap, pad, cardWidth, content, sidePad: Math.max(0, (width - content) / 2) };
}
