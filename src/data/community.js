import { ASSETS } from './assets';
import { FLAVORS } from './flavors';
import { buildDesktopWallLayout, buildMobileWallLayout } from '../lib/communityLayout';

// Editable wall captions (8 total; mobile collage uses the first 5)
export const COMMUNITY_CAPTIONS = [
  {
    text: 'Ekdum superhero vibes',
    bg: '#0B0B0B',
    color: '#FFF3D6',
  },
  {
    text: 'Bhai, Fokus kar',
    bg: '#FF3B30',
    color: '#FFF3D6',
  },
  {
    text: 'Ek sip. Bas.',
    bg: '#7B2FF7',
    color: '#FFF3D6',
  },
  {
    text: 'Kiwi lemon > sab kuch',
    bg: '#FFF3D6',
    color: '#7A0F0B',
  },
  {
    text: 'Fokus paglu',
    bg: '#0B0B0B',
    color: '#FFF3D6',
  },
  {
    text: 'Thanda thanda',
    bg: '#FF3B30',
    color: '#FFF3D6',
  },
  {
    text: 'No added sugar, full attitude',
    bg: '#7B2FF7',
    color: '#FFF3D6',
  },
  {
    text: 'Group chat approved',
    bg: '#FFF3D6',
    color: '#7A0F0B',
  },
];

// Three flavor bottle stickers
const COMMUNITY_BOTTLES = FLAVORS.map((flavor) => ({
  flavorId: flavor.id,
  dropColor: flavor.colors.drop,
  asset: flavor.bottle,
}));

// Six fruit stickers (existing fruit PNGs only, zero splash PNGs)
const COMMUNITY_FRUITS = [
  ASSETS.fruits.kiwiLemon.kiwiSlice,
  ASSETS.fruits.mangoPineapple.mangoCube,
  ASSETS.fruits.strawberryWatermelon.strawberryWhole,
  ASSETS.fruits.kiwiLemon.lemonWedge,
  ASSETS.fruits.mangoPineapple.pineappleRing,
  ASSETS.fruits.strawberryWatermelon.watermelonWedge,
];

export const COMMUNITY_DESKTOP_ITEMS = buildDesktopWallLayout({
  people: ASSETS.community.people.slice(0, 5),
  posts: ASSETS.community.posts.slice(0, 8),
  bottles: COMMUNITY_BOTTLES,
  fruits: COMMUNITY_FRUITS,
  captions: COMMUNITY_CAPTIONS,
});

export const COMMUNITY_MOBILE_ITEMS = buildMobileWallLayout({
  people: ASSETS.community.people.slice(0, 3),
  posts: [
    ASSETS.community.posts[0],
    ASSETS.community.posts[3],
    ASSETS.community.posts[6],
    ASSETS.community.posts[7],
    ASSETS.community.posts[4],
  ],
  bottles: [COMMUNITY_BOTTLES[0], COMMUNITY_BOTTLES[2]],
  fruits: [COMMUNITY_FRUITS[0], COMMUNITY_FRUITS[1], COMMUNITY_FRUITS[2]],
  captions: COMMUNITY_CAPTIONS.slice(0, 5),
});
