import type { Icon as IllusName } from './data';

interface SvgProps { viewBox: number; strokeWidth: number; body: string; className?: string }
// `body` always comes from the constant tables below (never user data), so injecting it as markup is safe.
const Svg = ({ viewBox, strokeWidth, body, className }: SvgProps) => (
  <svg className={className} viewBox={`0 0 ${viewBox} ${viewBox}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: body }} />
);

const U = {
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>', 'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>', sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4v6M7 14v6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  swap: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>',
  wheelchair: '<circle cx="10" cy="4.5" r="1.8"/><path d="M10 8v6h5l3 5M7 12.5a5 5 0 105.5 6"/>', route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 000-6h-4a3 3 0 010-6h6"/>',
  cup: '<path d="M5 9h12v5a5 5 0 01-5 5h-2a5 5 0 01-5-5zM17 10h2a2 2 0 010 4h-2M8 3v3M12 3v3"/>', bus: '<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3"/>',
  door: '<path d="M7 21V4h10v17M4 21h16M14 12h.01"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  smoke: '<path d="M3 18h13v3H3zM19 18v3M19 14c0-2 2-2 2-4M15 12c0-2 2-2 2-4"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>', toilet: '<circle cx="12" cy="5" r="2"/><path d="M9 21v-7l-2-2V9h10v3l-2 2v7M12 14v7"/>',
  building: '<path d="M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
} as const;
const I: Record<IllusName, string> = {
  straight: '<path d="M50 90V22M26 46L50 20L74 46"/>', left: '<path d="M90 50H22M46 26L20 50L46 74"/>', right: '<path d="M10 50H78M54 26L80 50L54 74"/>',
  'turn-left': '<path d="M72 90V52H24M46 30L24 52L46 74"/>', 'turn-right': '<path d="M28 90V52H76M54 30L76 52L54 74"/>',
  cross: '<path d="M14 62H86M14 78H86M50 50V12M30 32L50 10L70 32" stroke-dasharray="14 8"/>', door: '<path d="M30 88V14H70V88M18 88H82"/><circle cx="60" cy="52" r="3"/>',
  turnstile: '<path d="M18 88V24H82V88M50 80V44M32 60L50 40L68 60"/><rect x="86" y="46" width="6" height="16"/>',
  'stairs-up': '<path d="M12 86H34V64H56V42H78V20H92"/><path d="M20 40L34 26L48 40"/>', 'stairs-down': '<path d="M8 20H22V42H44V64H66V86H88"/><path d="M62 30L76 44L90 30"/>',
  lift: '<rect x="24" y="14" width="52" height="72"/><path d="M38 40L50 28L62 40M38 60L50 72L62 60"/>', arrive: '<circle cx="50" cy="50" r="36"/><path d="M32 52L45 66L70 36"/>',
};

export type IconName = keyof typeof U;
/** Small UI icon (24x24 grid). */
export const Ico = ({ name }: { name: IconName }) => <Svg viewBox={24} strokeWidth={2} body={U[name]} />;
/** Large instruction illustration (100x100 grid). */
export const Illus = ({ name }: { name: IllusName }) => <Svg viewBox={100} strokeWidth={4.5} body={I[name]} />;
