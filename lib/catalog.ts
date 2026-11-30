// Categories, conditions and display helpers shared across screens.
import type { CategoryKey, Condition, Listing, PriceType, ReportReason } from '@/types/database';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const CATEGORIES: { key: CategoryKey; label: string; icon: IconName; tint: string }[] = [
  { key: 'textbooks',   label: 'Textbooks',          icon: 'book-outline',          tint: '#3A5FCD' },
  { key: 'notes',       label: 'Notes & past work',  icon: 'document-text-outline', tint: '#C48A00' },
  { key: 'electronics', label: 'Electronics',        icon: 'phone-portrait-outline', tint: '#6B4FD8' },
  { key: 'clothing',    label: 'Clothing',           icon: 'shirt-outline',         tint: '#D2457A' },
  { key: 'hostel',      label: 'Hostel & rooms',     icon: 'bed-outline',           tint: '#1A9E6E' },
  { key: 'services',    label: 'Services & tutoring', icon: 'school-outline',       tint: '#0E8FA8' },
  { key: 'food',        label: 'Food & snacks',      icon: 'fast-food-outline',     tint: '#E0632A' },
  { key: 'events',      label: 'Events & tickets',   icon: 'ticket-outline',        tint: '#B5398C' },
  { key: 'other',       label: 'Other',              icon: 'pricetag-outline',      tint: '#7A6A55' },
];

export const categoryOf = (k: CategoryKey) => CATEGORIES.find((c) => c.key === k) ?? CATEGORIES[CATEGORIES.length - 1];

export const CONDITIONS: { key: Condition; label: string; hint: string }[] = [
  { key: 'new',      label: 'New',      hint: 'Unused, in original packaging' },
  { key: 'like_new', label: 'Like new', hint: 'Used once or twice, no marks' },
  { key: 'good',     label: 'Good',     hint: 'Used, works perfectly, light wear' },
  { key: 'fair',     label: 'Fair',     hint: 'Visible wear, still works' },
];

export const conditionLabel = (c: Condition | null) => CONDITIONS.find((x) => x.key === c)?.label ?? null;

export const REPORT_REASONS: { key: ReportReason; label: string }[] = [
  { key: 'scam',       label: 'Scam or asking to pay first' },
  { key: 'prohibited', label: 'Item not allowed on campus' },
  { key: 'offensive',  label: 'Offensive or inappropriate' },
  { key: 'harassment', label: 'Harassment or threats' },
  { key: 'spam',       label: 'Spam or duplicate' },
  { key: 'other',      label: 'Something else' },
];

const ghs = new Intl.NumberFormat('en-GH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatPrice(l: Pick<Listing, 'price' | 'price_type' | 'kind'>): string {
  if (l.price_type === 'free') return 'Free';
  if (l.price == null) return l.kind === 'wanted' ? 'Any budget' : '—';
  const base = `GH₵${ghs.format(Number(l.price))}`;
  if (l.kind === 'wanted') return `Budget ${base}`;
  return base;
}

export const priceTypeLabel = (p: PriceType) =>
  p === 'negotiable' ? 'Negotiable' : p === 'free' ? 'Free' : 'Fixed price';

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function chatTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString())
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export const SCHOOL_DOMAINS = ['student.lancaster.edu.gh', 'lancaster.edu.gh'];
export const isSchoolEmail = (email: string) => {
  const e = email.trim().toLowerCase();
  return SCHOOL_DOMAINS.some((d) => e.endsWith('@' + d));
};

export const SUPPORT_EMAIL = 'hello@ttrfoundry.com';
