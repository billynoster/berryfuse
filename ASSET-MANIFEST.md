# Asset manifest

Berry Fuse pre-launch site. Paths are from the site root. Do not invent packaging or stock photography. Drop a file at the replacement path and point the catalog `cutout` field at it.

## In the site today

| File | Pixels | Placement |
| --- | --- | --- |
| `public/brand/H2.svg` | viewBox 512×321 | Header and footer wordmark only |
| `public/brand/Swirl.svg` | viewBox 174×156 | Favicon and small decoration |
| `public/brand/F1.svg`, `F5.svg`, `S5.svg` and their stack/side traces | various | Not used in the interface |
| `public/products/cans/blackberry-lime.webp` | 1080×1350 | Studio photo, opaque cream field. Not placed on flavor colors |
| `public/products/cans/strawberry-hibiscus.webp` | 1080×1350 | Same |
| `public/products/cans/blueberry-lemon.webp` | 1080×1350 | Same |
| `public/products/cans/raspberry-peach.webp` | 1080×1350 | Same |
| `public/products/cans/cranberry-orange.webp` | 1080×1350 | Same |
| `public/products/cans/black-cherry-raspberry.webp` | 1080×1350 | Same |
| `public/products/vintage-orchard.webp` | 1774×887 | Earlier lineup reference. Not used as a hero |
| `public/products/transparent/{slug}.webp` | 500×1120, alpha | Cards, flavor pages, the poll, and the narrow homepage row |
| `public/products/transparent/{slug}.png` | interchange master | Not displayed. Kept beside the WebP |
| `public/hero/02-orchard-1920.webp` | 1920×1080 | Homepage hero. Preloaded from 1024px up |
| `public/hero/02-orchard-2880.webp` | 2880×1620 | Homepage hero, wider screens |
| `public/hero/01-lineup-1920.webp` | 1920×1080 | Flavors page hero |
| `public/hero/01-lineup-2880.webp` | 2880×1620 | Flavors page hero, wider screens |
| `public/hero/03-motion-1920.webp` | 1920×1080 | Our story hero |
| `public/hero/03-motion-2880.webp` | 2880×1620 | Our story hero, wider screens |

The studio WebPs stay in `public/products/cans/`. They are not placed on flavor colors. The transparent WebPs are the cans on cards, detail pages, and the poll. PNG files are the interchange masters and are not requested by the pages.

Homepage copy sits in the open left of the orchard photo. Fruit in that photo begins near 33% of the width, so the text column is 32% and lines up with the page grid.

Until those files exist, each placement keeps an empty slot with `data-can-slot` set to the WebP path. Flavor-colored panels stand in on the hero and the build-your-six band. They are not can illustrations.

| Replacement | Pixels | Placement |
| --- | --- | --- |
| `public/hero/desktop.webp` | 2880×1620 | Desktop hero, if a composed plate is approved |
| `public/hero/mobile.webp` | 1200×1500 | Mobile hero plate |
| `public/products/studio/{slug}.webp` | 1600×2000 | Straight studio frame once a background matches the page |
| `public/products/ingredients/{slug}.webp` | — | Ingredient stills. None are approved |
| `public/products/lifestyle/{slug}.webp` | — | Lifestyle stills. None are approved |
| `public/story/berries-daylight.webp` | 2400×1600 | Optional story still. The story page uses the motion hero until this exists |
| `public/build-your-six/carrier.webp` | — | Six-pack carrier for the homepage band |
| `public/og/berry-fuse.webp` | 1200×630 | Social share image |

`public/brand/` already holds the approved marks. No further logo files are required for this pass.
