// 图标集：物品/工具/建筑使用写实厚涂位图（art_icons.js，内嵌 WebP），其余 UI 符号使用内联 SVG
import { ART_ICONS } from './art_icons.js';

const P = {
  wl: '#e0a45f', wm: '#c07b3e', wd: '#7c4a22', wo: '#59361a',
  ll: '#8fd05a', lm: '#5cb043', ld: '#2f7a32',
  pl: '#f2fbff', pm: '#c9e6f7', pb: '#3d8ee0', po: '#2a63a8',
  ml: '#b9c4cc', mm: '#8e9aa3', md: '#5b666e', rust: '#b4633a',
  fish: '#7cc0e2', fishd: '#3d80a8', cook: '#e09a55', cookd: '#a85f2c',
  red: '#c9485f', redd: '#8e2c44', sand: '#d9b877', sandd: '#a9824c',
  water: '#52bdf0', waterd: '#2b7fb8', white: '#ffffff', ink: '#2a2118',
};

function wrap(inner, extra = '') {
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;
}

export const ICONS = {
  plank: wrap(`
    <rect x="2.2" y="7.2" width="19.6" height="9.6" rx="2" fill="${P.wl}" stroke="${P.wo}" stroke-width="1.3" transform="rotate(-8 12 12)"/>
    <path d="M4.5 10.2 C8 9 12 9.6 15 8.8 M5 13.8 C9 12.6 14 13.4 19 12" stroke="${P.wd}" stroke-width="1" opacity=".65" transform="rotate(-8 12 12)"/>
    <circle cx="17.2" cy="10.6" r="0.8" fill="${P.wd}" opacity=".7" transform="rotate(-8 12 12)"/>
  `),
  plastic: wrap(`
    <rect x="9" y="2.6" width="6" height="3.2" rx="1.2" fill="${P.pb}" stroke="${P.po}" stroke-width="1.2"/>
    <path d="M9.6 5.8 h4.8 l1.6 3.1 v10.3 a2 2 0 0 1 -2 2 h-4 a2 2 0 0 1 -2 -2 v-10.3 z" fill="${P.pl}" stroke="${P.po}" stroke-width="1.3"/>
    <path d="M8.4 11.4 h7.2 v5.2 h-7.2 z" fill="${P.pb}" opacity=".9"/>
    <path d="M10 12.6 h4 M10 14.4 h4 M10 16.2 h2.6" stroke="${P.pl}" stroke-width="1" opacity=".9"/>
  `),
  palm_leaf: wrap(`
    <path d="M3 20 C7 13 12 8 21 4 C18 10 15 14 10 17 C7.5 18.5 5 19.5 3 20 Z" fill="${P.lm}" stroke="${P.ld}" stroke-width="1.3"/>
    <path d="M4.2 18.8 C8.5 13.2 13.6 8.8 19.8 5.2" stroke="${P.ld}" stroke-width="1.2" fill="none"/>
    <path d="M8 14.6 L10.8 14.2 M10.4 11.8 L13.4 11 M13.2 9 L16.2 8" stroke="${P.ll}" stroke-width="1.1"/>
  `),
  scrap: wrap(`
    <path d="M5 8.5 L12.5 4.5 L19.5 8 L20.5 14.5 L15 20 L7 19 L3.8 13.5 Z" fill="${P.mm}" stroke="${P.md}" stroke-width="1.3"/>
    <circle cx="11.8" cy="12" r="2.6" fill="${P.md}"/>
    <circle cx="11.8" cy="12" r="1.1" fill="${P.ml}"/>
    <path d="M5.2 15.5 C7 14.8 8 15.8 7.2 17.2 M15.5 5.4 C17 5 18.2 6 17.6 7.2" stroke="${P.rust}" stroke-width="1.4"/>
  `),
  stone: wrap(`
    <path d="M4 15.5 L6 9.8 L11 7.2 L15.5 9.4 L16.5 15 L12.5 18.5 L6.8 18.2 Z" fill="${P.ml}" stroke="${P.md}" stroke-width="1.3"/>
    <path d="M10.6 8.2 L12 12 L9.6 14.8 M12 12 L15 11.2" stroke="${P.md}" stroke-width="1" opacity=".8"/>
    <path d="M15.8 17.5 L17.4 14.2 L20.6 15 L21 18.6 L18 20.4 L15.4 19.4 Z" fill="${P.mm}" stroke="${P.md}" stroke-width="1.2"/>
  `),
  rope: wrap(`
    <circle cx="12" cy="12" r="7.4" stroke="${P.sand}" stroke-width="3.4"/>
    <circle cx="12" cy="12" r="7.4" stroke="${P.sandd}" stroke-width="1" stroke-dasharray="2 2.6"/>
    <circle cx="12" cy="12" r="3.4" stroke="${P.sand}" stroke-width="3.2"/>
    <path d="M16.8 17.4 C18.6 18.4 20 19.8 20.6 21.4" stroke="${P.sandd}" stroke-width="2.2"/>
  `),
  raw_fish: wrap(`
    <path d="M3.5 12 C6 8 10.5 6.8 14.4 8.4 C16.8 9.4 18.6 10.8 19.6 12 C18.6 13.2 16.8 14.6 14.4 15.6 C10.5 17.2 6 16 3.5 12 Z" fill="${P.fish}" stroke="${P.fishd}" stroke-width="1.3"/>
    <path d="M19.6 12 L22.4 8.4 L21.6 12 L22.4 15.6 Z" fill="${P.fish}" stroke="${P.fishd}" stroke-width="1.2"/>
    <circle cx="7" cy="11.2" r="1" fill="${P.ink}"/>
    <path d="M10 9.8 C11.6 10.4 12.6 11.2 13 12" stroke="${P.fishd}" stroke-width="1.1" opacity=".7"/>
  `),
  cooked_fish: wrap(`
    <path d="M3.5 12 C6 8 10.5 6.8 14.4 8.4 C16.8 9.4 18.6 10.8 19.6 12 C18.6 13.2 16.8 14.6 14.4 15.6 C10.5 17.2 6 16 3.5 12 Z" fill="${P.cook}" stroke="${P.cookd}" stroke-width="1.3"/>
    <path d="M19.6 12 L22.4 8.4 L21.6 12 L22.4 15.6 Z" fill="${P.cook}" stroke="${P.cookd}" stroke-width="1.2"/>
    <circle cx="7" cy="11.2" r="1" fill="${P.ink}"/>
    <path d="M9.6 8.6 L8.4 15.4 M12.4 8.2 L11.2 15.8 M15.2 8.8 L14 15.2" stroke="${P.cookd}" stroke-width="1.2" opacity=".75"/>
  `),
  potato: wrap(`
    <path d="M5 14.5 C4.2 10.5 7.4 7 12.2 7.4 C16.8 7.8 20 11 19.4 14.4 C18.8 17.8 15 19.2 11 18.6 C8 18.2 5.5 17 5 14.5 Z" fill="${P.sand}" stroke="${P.sandd}" stroke-width="1.4"/>
    <circle cx="9" cy="11.6" r=".8" fill="${P.sandd}"/><circle cx="14.4" cy="10.8" r=".8" fill="${P.sandd}"/><circle cx="12.8" cy="15" r=".8" fill="${P.sandd}"/><circle cx="16" cy="14" r=".6" fill="${P.sandd}"/>
  `),
  cooked_potato: wrap(`
    <path d="M5 14.5 C4.2 10.5 7.4 7 12.2 7.4 C16.8 7.8 20 11 19.4 14.4 C18.8 17.8 15 19.2 11 18.6 C8 18.2 5.5 17 5 14.5 Z" fill="${P.cook}" stroke="${P.cookd}" stroke-width="1.4"/>
    <path d="M8 10.6 L9 17.4 M12.4 8.6 L13 18 M16 10 L15 16.6" stroke="${P.cookd}" stroke-width="1.2" opacity=".7"/>
    <path d="M9 5 C8.2 4 9.8 3 9 2 M13.4 5 C12.6 4 14.2 3 13.4 2" stroke="${P.white}" stroke-width="1.2" opacity=".85"/>
  `),
  beet: wrap(`
    <path d="M12 8 C8 8 5.6 10.8 6.4 14.2 C7.2 17.8 10 20.4 12 21 C14 20.4 16.8 17.8 17.6 14.2 C18.4 10.8 16 8 12 8 Z" fill="${P.red}" stroke="${P.redd}" stroke-width="1.3"/>
    <path d="M12 8 C12 6 12.6 4.4 14.2 3.4 M12 8 C11 6 9.6 4.8 7.8 4.4 M12 8.2 C13 6.4 15 5.4 17.2 5.4" stroke="${P.ld}" stroke-width="1.6"/>
    <path d="M12 12 C11 14.6 11 16.8 12 19" stroke="${P.redd}" stroke-width="1" opacity=".6"/>
  `),
  cooked_beet: wrap(`
    <path d="M12 8 C8 8 5.6 10.8 6.4 14.2 C7.2 17.8 10 20.4 12 21 C14 20.4 16.8 17.8 17.6 14.2 C18.4 10.8 16 8 12 8 Z" fill="${P.cookd}" stroke="${P.wo}" stroke-width="1.3"/>
    <path d="M9 10.6 L8.4 17.8 M12.4 8.6 L12.4 20 M15.6 10.4 L16 17.4" stroke="${P.wo}" stroke-width="1.2" opacity=".65"/>
    <path d="M12 8 C12.2 5.6 13.4 4 15.4 3.2 M12 8 C10.4 5.8 9 4.8 7 4.8" stroke="${P.ld}" stroke-width="1.5"/>
  `),
  mango: wrap(`
    <path d="M12.4 6.4 C16.6 5.4 20.4 8.6 19.8 13.4 C19.2 18 15.2 20.6 11.2 19.4 C7 18.2 4.4 14.6 5.4 10.6 C6 8.2 8.6 7.2 12.4 6.4 Z" fill="#f6a83c" stroke="#b96a1c" stroke-width="1.4"/>
    <path d="M12.6 6.2 C12.4 4.6 13.4 3.2 15.4 2.8 C15.8 4.6 14.8 6 13 6.6" fill="${P.ll}" stroke="${P.ld}" stroke-width="1.1"/>
    <path d="M8.2 10.6 C8.6 9.4 9.6 8.8 10.8 8.6" stroke="#ffe2a6" stroke-width="1.2" opacity=".9"/>
  `),
  coconut: wrap(`
    <circle cx="12" cy="13" r="8.2" fill="#93613a" stroke="#5d3c20" stroke-width="1.4"/>
    <circle cx="12" cy="13" r="4.2" fill="#fff6e2" stroke="#5d3c20" stroke-width="1.1"/>
    <path d="M12 13 C13.6 8.2 16.4 5.4 19.6 4" stroke="#4db7ee" stroke-width="2"/>
    <circle cx="8.2" cy="8.6" r=".6" fill="#5d3c20"/><circle cx="15.4" cy="9.4" r=".6" fill="#5d3c20"/>
  `),
  raw_shark: wrap(`
    <path d="M4 14 C5 9.4 9.4 6.6 14.2 7.2 C17.6 7.6 20.4 10 20 13.4 C19.6 17 16 19.6 11.4 19.4 C7.6 19.2 4.8 17 4 14 Z" fill="#c96a72" stroke="#7f3642" stroke-width="1.4"/>
    <path d="M8 11 C10.4 10 13 10.4 15.6 9.6 M7 14.6 C10 13.6 13.6 14.2 17 13" stroke="#f2c3c7" stroke-width="1.5" opacity=".85"/>
    <path d="M6.4 16.6 C9.6 15.8 13 16.4 16.4 15.6" stroke="#7f3642" stroke-width="1.1" opacity=".6"/>
  `),
  cooked_shark: wrap(`
    <path d="M4 14 C5 9.4 9.4 6.6 14.2 7.2 C17.6 7.6 20.4 10 20 13.4 C19.6 17 16 19.6 11.4 19.4 C7.6 19.2 4.8 17 4 14 Z" fill="${P.cook}" stroke="${P.cookd}" stroke-width="1.4"/>
    <path d="M7.4 10.6 L8.6 17.8 M11.4 8.4 L12.4 19 M15.6 8.6 L16.6 17.6" stroke="${P.cookd}" stroke-width="1.3" opacity=".75"/>
    <path d="M16.4 4 C16 2.8 17.4 2.2 17 1.2 M19 5 C18.6 3.8 20 3.2 19.6 2.2" stroke="${P.white}" stroke-width="1.1" opacity=".8"/>
  `),
  fresh_water: wrap(`
    <path d="M7 4.6 h10 l-1.2 14.2 a2 2 0 0 1 -2 1.8 h-3.6 a2 2 0 0 1 -2 -1.8 Z" fill="#e8f8ff" stroke="${P.waterd}" stroke-width="1.4"/>
    <path d="M8 9.4 h8 l-.9 9.4 a1.2 1.2 0 0 1 -1.2 1.1 h-3.8 a1.2 1.2 0 0 1 -1.2 -1.1 Z" fill="${P.water}"/>
    <path d="M9.4 12.4 C10.4 12 11 12.6 12 12.4 C13 12.2 13.6 11.8 14.6 12.2" stroke="#c8f0ff" stroke-width="1.1"/>
  `),
  hook: wrap(`
    <circle cx="16.4" cy="5.6" r="2.2" stroke="${P.ml}" stroke-width="1.8"/>
    <path d="M16.4 7.8 L10.4 15.2 C8 18 4.4 17.4 3.8 14 C3.6 12.6 4.4 11.6 5.6 11.2" stroke="${P.ml}" stroke-width="2.4"/>
    <path d="M3.8 14 L2.2 12.4 M5.6 11.2 L4.6 9.4" stroke="${P.ml}" stroke-width="2"/>
    <path d="M15 5.4 L13.6 6.2" stroke="${P.mm}" stroke-width="2"/>
    <path d="M16.4 4 L18 2.2" stroke="${P.sand}" stroke-width="2.2"/>
  `),
  rod: wrap(`
    <path d="M4 20.6 L17.6 5.2" stroke="#8a5a30" stroke-width="2.2"/>
    <path d="M4.8 19.8 L8.6 15.6" stroke="#5d3a1c" stroke-width="3.4"/>
    <circle cx="9.2" cy="14.4" r="1.6" fill="${P.ml}" stroke="${P.md}" stroke-width="1.1"/>
    <path d="M17.6 5.2 C19.4 8.2 19.6 11.8 18.6 14.6" stroke="#dfe9ee" stroke-width="1"/>
    <circle cx="18.6" cy="15.4" r="1.7" fill="${P.red}" stroke="${P.redd}" stroke-width="1"/>
    <path d="M18 16.8 L18.6 18.4" stroke="${P.redd}" stroke-width="1.1"/>
  `),
  spear: wrap(`
    <path d="M4 20.4 L17.4 6.2" stroke="#9a6634" stroke-width="2.4"/>
    <path d="M15.4 4.4 L20.4 3.2 L19.4 8.2 Z" fill="${P.ml}" stroke="${P.md}" stroke-width="1.3"/>
    <path d="M14.6 8 L16.6 10" stroke="${P.sand}" stroke-width="2.2"/>
    <path d="M6 16.4 L8 18.4" stroke="${P.sand}" stroke-width="2"/>
  `),
  hammer: wrap(`
    <path d="M4.6 20 L13.4 10.8" stroke="#9a6634" stroke-width="2.6"/>
    <path d="M9.6 7.4 L15.4 2.8 L20.6 8 L19 10.6 L16.6 9.2 L12.4 12.6 Z" fill="${P.mm}" stroke="${P.md}" stroke-width="1.4"/>
    <path d="M13 6.4 L16.4 4.2" stroke="${P.ml}" stroke-width="1.2"/>
  `),
  foundation: wrap(`
    <rect x="2.6" y="4" width="18.8" height="16" rx="2" fill="${P.wl}" stroke="${P.wo}" stroke-width="1.3"/>
    <path d="M2.6 10 h18.8 M2.6 16 h18.8 M10.2 4 v16" stroke="${P.wd}" stroke-width="1.4"/>
    <path d="M5 6.6 h4.6 M12.4 12.4 h6 M5 18.4 h4.6" stroke="${P.wm}" stroke-width="1" opacity=".7"/>
  `),
  net: wrap(`
    <path d="M4 5 h16 v14 h-16 z" stroke="${P.sandd}" stroke-width="2.2" fill="none"/>
    <path d="M4 5 L20 19 M20 5 L4 19 M12 5 L4 13 M12 5 L20 13 M4 11 L12 19 M20 11 L12 19" stroke="${P.sand}" stroke-width="1.3"/>
    <path d="M9.4 17.6 C10 19.4 12 19.8 13.2 18.2" stroke="${P.ml}" stroke-width="1.6"/>
  `),
  purifier: wrap(`
    <path d="M8 3.6 h8 v3.2 l1.4 2.4 v10 a1.8 1.8 0 0 1 -1.8 1.8 h-7.2 a1.8 1.8 0 0 1 -1.8 -1.8 v-10 l1.4 -2.4 z" fill="#e9f8ff" stroke="${P.po}" stroke-width="1.4"/>
    <path d="M8.6 12.6 h6.8 v5.6 a1.2 1.2 0 0 1 -1.2 1.2 h-4.4 a1.2 1.2 0 0 1 -1.2 -1.2 z" fill="${P.water}"/>
    <path d="M12 14.4 C13 15.6 13.4 16.4 13.4 17 C13.4 18 12.8 18.6 12 18.6 C11.2 18.6 10.6 18 10.6 17 C10.6 16.4 11 15.6 12 14.4 Z" fill="${P.pl}" opacity=".9"/>
    <path d="M15.4 12 C16.4 12.4 17 13.2 17 14.2" stroke="${P.waterd}" stroke-width="1.4"/>
  `),
  grill: wrap(`
    <path d="M4.4 9.6 h15.2 l-1.6 6.2 h-12 z" fill="${P.md}" stroke="${P.ink}" stroke-width="1.3"/>
    <path d="M6.4 9.6 l1 6 M9.2 9.6 l.4 6 M12 9.6 v6 M14.8 9.6 l-.4 6 M17.6 9.6 l-1 6" stroke="${P.ml}" stroke-width="1.1"/>
    <path d="M6.4 15.8 L4.6 21 M17.6 15.8 L19.4 21 M12 15.8 V21" stroke="${P.wd}" stroke-width="1.8"/>
    <path d="M9 7.6 C10.2 6.6 9 5.4 10.2 4.2 M13 7.4 C14.2 6.4 13 5.2 14.2 4" stroke="${P.cook}" stroke-width="1.5"/>
  `),
  heart: wrap(`<path d="M12 20.4 C6.4 16.4 3.2 13.4 3.2 9.8 C3.2 7.2 5.2 5.4 7.6 5.4 C9.4 5.4 11 6.4 12 8 C13 6.4 14.6 5.4 16.4 5.4 C18.8 5.4 20.8 7.2 20.8 9.8 C20.8 13.4 17.6 16.4 12 20.4 Z" fill="#e8545c" stroke="#9e2b33" stroke-width="1.5"/>`),
  hunger: wrap(`
    <path d="M15.6 4.2 C18.8 4.4 21 7.2 20.6 10.4 C20.2 13.6 17.4 15.8 14.4 15.6 L9.4 20.2 C8.6 21 7.2 20.8 6.6 19.8 C6 18.8 6.2 17.6 7.2 17 L11.4 13.6 C11 10.6 12.6 5.2 15.6 4.2 Z" fill="#d98a48" stroke="#8a4a20" stroke-width="1.5"/>
    <circle cx="17" cy="8" r="1" fill="#8a4a20"/><path d="M16.8 3.4 C18 2.4 19.8 2.6 20.8 3.6" stroke="#f3e2c4" stroke-width="2"/>
  `),
  thirst: wrap(`<path d="M12 3.2 C15.6 8 18.6 11.2 18.6 14.8 C18.6 18.6 15.6 21 12 21 C8.4 21 5.4 18.6 5.4 14.8 C5.4 11.2 8.4 8 12 3.2 Z" fill="#4fb6ee" stroke="#236d9e" stroke-width="1.5"/><path d="M9 14.6 C9 16 9.6 17 10.8 17.6" stroke="#c9efff" stroke-width="1.5"/>`),
  sun: wrap(`<circle cx="12" cy="12" r="4.6" fill="#ffd25a" stroke="#c98a1e" stroke-width="1.5"/><path d="M12 2.4 V4.8 M12 19.2 V21.6 M2.4 12 H4.8 M19.2 12 H21.6 M5.2 5.2 L6.9 6.9 M17.1 17.1 L18.8 18.8 M18.8 5.2 L17.1 6.9 M6.9 17.1 L5.2 18.8" stroke="#ffd25a" stroke-width="2"/>`),
  moon: wrap(`<path d="M19.6 14.6 C18.2 18.4 14.2 20.6 10.2 19.6 C6.2 18.6 3.6 14.8 4.4 10.8 C5.2 6.8 8.8 4 12.8 4.6 C10.2 6.6 9.4 10 10.8 12.8 C12.2 15.6 15.8 16.6 19.6 14.6 Z" fill="#dfe9ff" stroke="#7c8fb8" stroke-width="1.5"/>`),
  backpack: wrap(`
    <path d="M7 9 C7 6.4 9.2 4.6 12 4.6 C14.8 4.6 17 6.4 17 9 V19 a1.6 1.6 0 0 1 -1.6 1.6 H8.6 A1.6 1.6 0 0 1 7 19 Z" fill="#c98a4b" stroke="#7a4a22" stroke-width="1.5"/>
    <path d="M9.4 4.8 C9.4 3.4 10.4 2.6 12 2.6 C13.6 2.6 14.6 3.4 14.6 4.8" stroke="#7a4a22" stroke-width="1.5"/>
    <rect x="9" y="11.4" width="6" height="4.6" rx="1.2" fill="#e8b877" stroke="#7a4a22" stroke-width="1.3"/>
  `),
  craft: wrap(`
    <path d="M4 20 L11 13 M13.4 10.6 L20 4" stroke="#9a6634" stroke-width="2.6"/>
    <path d="M10.4 6.8 L14.8 2.8 L21 7 L18.6 11 L15.6 9.4 L12.2 12.4 Z" fill="${P.mm}" stroke="${P.md}" stroke-width="1.4"/>
    <path d="M5.6 14.8 L7.8 17" stroke="${P.sand}" stroke-width="2.2"/>
  `),
  menu: wrap(`<path d="M4 7 H20 M4 12 H20 M4 17 H20" stroke="#fff4de" stroke-width="2.6"/>`),
  /* ---- Raft 官方 HUD 状态徽章剪影（深棕单色） ---- */
  r_thirst: wrap(`<path d="M12 2.6 C15.4 7.4 18.4 10.7 18.4 14.3 C18.4 18.1 15.6 20.8 12 20.8 C8.4 20.8 5.6 18.1 5.6 14.3 C5.6 10.7 8.6 7.4 12 2.6 Z" fill="#5a3a1c"/><path d="M9 15.2 C9 16.8 9.8 18 11.2 18.6" stroke="#d8bf90" stroke-width="1.5" stroke-linecap="round" fill="none"/>`),
  r_hunger: wrap(`<path d="M16.4 4 C19.9 4.9 21.7 8.5 20.3 11.8 C18.9 15.1 15.2 16.5 12.4 15.3 C11.8 15 11.3 14.7 10.9 14.3 L7.5 17.5 C7.9 18.1 7.7 19.1 6.9 19.7 C5.9 20.4 4.4 20.1 3.6 19.1 C2.8 18.1 2.9 16.7 3.9 15.9 C4.5 15.4 5.3 15.3 5.9 15.5 L9.3 12.1 C8.7 9.5 10.3 5.3 13.4 4.3 C14.4 4 15.4 3.9 16.4 4 Z" fill="#5a3a1c"/><circle cx="5.5" cy="17.9" r="1.1" fill="#d8bf90"/><circle cx="7.3" cy="19.2" r="1.1" fill="#d8bf90"/>`),
  r_heart: wrap(`<path d="M12 20.4 C6.2 16.3 3 13.2 3 9.6 C3 7 5 5.2 7.5 5.2 C9.4 5.2 11 6.2 12 7.9 C13 6.2 14.6 5.2 16.5 5.2 C19 5.2 21 7 21 9.6 C21 13.2 17.8 16.3 12 20.4 Z" fill="#5a3a1c"/><path d="M6 9.6 C6.6 8.2 8 7.8 9.2 8.2" stroke="#d8bf90" stroke-width="1.4" stroke-linecap="round" fill="none"/>`),
  /* ---- Raft 制作界面左侧分类页签图标（米色剪影） ---- */
  cg_all: wrap(`<rect x="3.4" y="3.4" width="7.6" height="7.6" rx="1.4" fill="#f0e0b8"/><rect x="13" y="3.4" width="7.6" height="7.6" rx="1.4" fill="#f0e0b8"/><rect x="3.4" y="13" width="7.6" height="7.6" rx="1.4" fill="#f0e0b8"/><rect x="13" y="13" width="7.6" height="7.6" rx="1.4" fill="#f0e0b8"/>`),
  cg_tool: wrap(`<path d="M4 20 L12.2 11.8" stroke="#f0e0b8" stroke-width="2.8" stroke-linecap="round"/><path d="M10.4 6.4 L15.2 2.2 L21.2 8.2 L17.8 11.6 L15.4 9.4 L12.8 12 Z" fill="#f0e0b8"/>`),
  cg_res: wrap(`<path d="M4 19.4 C5 11 10.2 4.8 20 4 C19 13 13.8 18.4 5.6 19.6 Z" fill="#f0e0b8"/><path d="M6 18 C9.4 12.8 13.2 9 18 6" stroke="#845732" stroke-width="1.6" stroke-linecap="round" fill="none"/>`),
  close: wrap(`<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.6"/>`),
  lock: wrap(`<rect x="5.4" y="10.4" width="13.2" height="9.6" rx="2" fill="${P.mm}" stroke="${P.md}" stroke-width="1.5"/><path d="M8.4 10.4 V8 C8.4 5.8 10 4 12 4 C14 4 15.6 5.8 15.6 8 V10.4" stroke="${P.md}" stroke-width="1.8"/><circle cx="12" cy="15" r="1.4" fill="${P.md}"/>`),
  play: wrap(`<path d="M7.4 4.6 L19.6 12 L7.4 19.4 Z" fill="#ffd77a" stroke="#b9772a" stroke-width="1.6"/>`),
  settings: wrap(`<circle cx="12" cy="12" r="3.2" fill="${P.ml}" stroke="${P.md}" stroke-width="1.4"/><path d="M12 2.8 V5.2 M12 18.8 V21.2 M2.8 12 H5.2 M18.8 12 H21.2 M5.4 5.4 L7.1 7.1 M16.9 16.9 L18.6 18.6 M18.6 5.4 L16.9 7.1 M7.1 16.9 L5.4 18.6" stroke="${P.ml}" stroke-width="2.2"/>`),
  help: wrap(`<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.4 9.4 C9.4 7.8 10.6 6.8 12.2 6.8 C13.8 6.8 15 7.8 15 9.2 C15 11.4 12 11.4 12 13.8" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="17.2" r="1.2" fill="currentColor"/>`),
  sound: wrap(`<path d="M4 9.6 H7.6 L12.4 5.4 V18.6 L7.6 14.4 H4 Z" fill="#e8d1a8" stroke="#8a6a3e" stroke-width="1.4"/><path d="M15.4 9 C16.6 10.4 16.6 13.6 15.4 15 M17.8 6.6 C20.2 9.4 20.2 14.6 17.8 17.4" stroke="#e8d1a8" stroke-width="1.6"/>`),
  trash: wrap(`<path d="M5 7 H19 M9.4 7 V4.8 h5.2 V7 M6.6 7 l1 12.2 a1.6 1.6 0 0 0 1.6 1.4 h5.6 a1.6 1.6 0 0 0 1.6 -1.4 l1 -12.2" stroke="currentColor" stroke-width="1.8"/><path d="M10 11 V17 M14 11 V17" stroke="currentColor" stroke-width="1.6"/>`),
};

export function icon(name) {
  const art = ART_ICONS[name];
  if (art) return `<img class="ic" src="${art}" alt="" draggable="false">`;
  return ICONS[name] || ICONS.help;
}

export function itemIcon(key) {
  if (ITEMS_KEY_ICON[key]) return icon(ITEMS_KEY_ICON[key]);
  return icon(key);
}
const ITEMS_KEY_ICON = {};