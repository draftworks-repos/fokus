import { ASSETS } from './assets';
import { FLAVORS_BY_ID } from './flavors';
import { buildFooterPilePieces } from '../lib/footerPile';

export const FOOTER_META = {
  copyright: '© 2026 Fokus',
  credit: 'Site by draftworks.in',
};

export const FOOTER_COPY = {
  statement: 'STAY FOKUSED.',
  tagline: 'Zero added sugar. Full attitude.',
};

export const FOOTER_COLOR_CYCLE = [
  FLAVORS_BY_ID['kiwi-lemon'].colors.bg, // #35D03B
  FLAVORS_BY_ID['mango-pineapple'].colors.bg, // #FFC21A
  FLAVORS_BY_ID['strawberry-watermelon'].colors.bg, // #FF3B30
];

export const FOOTER_LINK_GROUPS = [
  {
    id: 'shop',
    title: 'Shop',
    links: [
      { id: 'shop-kiwi', label: 'Kiwi Lemon', flavorId: 'kiwi-lemon', target: '#flavors' },
      {
        id: 'shop-mango',
        label: 'Mango Pineapple',
        flavorId: 'mango-pineapple',
        target: '#flavors',
      },
      {
        id: 'shop-berry',
        label: 'Strawberry Watermelon',
        flavorId: 'strawberry-watermelon',
        target: '#flavors',
      },
      { id: 'shop-pack', label: 'Build a pack', target: '#build-pack' },
    ],
  },
  {
    id: 'know',
    title: 'Know',
    links: [
      { id: 'know-inside', label: 'Andar kya hai?', target: '#inside' },
      { id: 'know-gang', label: 'The Gang', target: '#community' },
      { id: 'know-top', label: 'Wapas upar', isBubbleTag: true, action: 'scrollTop' },
    ],
  },
  {
    id: 'find-us',
    title: 'Find us',
    links: [
      {
        id: 'find-ig',
        label: 'Instagram @letsfokus',
        href: 'https://instagram.com/letsfokus',
        external: true,
      },
      { id: 'find-where', label: 'Where to buy', href: '#' },
      { id: 'find-contact', label: 'Contact', href: 'mailto:hello@example.com' },
    ],
  },
];

const KIWI_DROP = FLAVORS_BY_ID['kiwi-lemon'].colors.drop;
const MANGO_DROP = FLAVORS_BY_ID['mango-pineapple'].colors.drop;
const BERRY_DROP = FLAVORS_BY_ID['strawberry-watermelon'].colors.drop;
const CREAM_DROP = '#FFF3D6';

// 18 unique existing webp assets in exact required cycle
export const FOOTER_PILE_CATALOG = [
  { key: 'kiwi-whole', shape: 'circle', dropColor: KIWI_DROP, asset: ASSETS.fruits.kiwiLemon.kiwiWhole },
  { key: 'kiwi-half', shape: 'circle', dropColor: KIWI_DROP, asset: ASSETS.fruits.kiwiLemon.kiwiHalf },
  { key: 'kiwi-slice', shape: 'circle', dropColor: KIWI_DROP, asset: ASSETS.fruits.kiwiLemon.kiwiSlice },
  { key: 'lemon-wedge', shape: 'wedge', dropColor: KIWI_DROP, asset: ASSETS.fruits.kiwiLemon.lemonWedge },
  { key: 'lemon-slice', shape: 'circle', dropColor: KIWI_DROP, asset: ASSETS.fruits.kiwiLemon.lemonSlice },
  { key: 'mango-half', shape: 'circle', dropColor: MANGO_DROP, asset: ASSETS.fruits.mangoPineapple.mangoHalf },
  { key: 'mango-cube', shape: 'chamfered', dropColor: MANGO_DROP, asset: ASSETS.fruits.mangoPineapple.mangoCube },
  { key: 'pineapple-ring', shape: 'circle', dropColor: MANGO_DROP, asset: ASSETS.fruits.mangoPineapple.pineappleRing },
  { key: 'pineapple-chunk', shape: 'chamfered', dropColor: MANGO_DROP, asset: ASSETS.fruits.mangoPineapple.pineappleChunk },
  { key: 'strawberry-whole', shape: 'circle', dropColor: BERRY_DROP, asset: ASSETS.fruits.strawberryWatermelon.strawberryWhole },
  { key: 'strawberry-half', shape: 'circle', dropColor: BERRY_DROP, asset: ASSETS.fruits.strawberryWatermelon.strawberryHalf },
  { key: 'watermelon-slice', shape: 'circle', dropColor: BERRY_DROP, asset: ASSETS.fruits.strawberryWatermelon.watermelonSlice },
  { key: 'watermelon-wedge', shape: 'wedge', dropColor: BERRY_DROP, asset: ASSETS.fruits.strawberryWatermelon.watermelonWedge },
  { key: 'ice-cube-01', shape: 'chamfered', dropColor: CREAM_DROP, asset: ASSETS.waterIce.iceCube01 },
  { key: 'ice-cube-02', shape: 'chamfered', dropColor: CREAM_DROP, asset: ASSETS.waterIce.iceCube02 },
  { key: 'ice-cube-03', shape: 'chamfered', dropColor: CREAM_DROP, asset: ASSETS.waterIce.iceCube03 },
  { key: 'mint-leaf-01', shape: 'leaf', dropColor: CREAM_DROP, asset: ASSETS.mint.leaf01 },
  { key: 'mint-leaf-02', shape: 'leaf', dropColor: CREAM_DROP, asset: ASSETS.mint.leaf02 },
];

export const FOOTER_DESKTOP_PILE = buildFooterPilePieces(FOOTER_PILE_CATALOG, {
  count: 28,
  minSize: 56,
  maxSize: 120,
  litCount: 8,
  seed: 20260619,
});

export const FOOTER_MOBILE_PILE = buildFooterPilePieces(FOOTER_PILE_CATALOG, {
  count: 18,
  minSize: 36,
  maxSize: 80,
  litCount: 8,
  seed: 20260623,
});
