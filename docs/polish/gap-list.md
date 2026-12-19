# Gap list — screenshots vs. mockups (assets/mockups)

Screenshots: 1920x1080, headed Chrome on DISPLAY=:0, `node scripts/shots.mjs`.
Round 1 → `docs/polish/before/`, final round → `docs/polish/after/`.

## Round 1

| # | Screen | Gap vs. mockup | Fix |
|---|---|---|---|
| 1 | All | Numbers that start with "+" render reversed ("110+", "5,870+") because every text used RTL | RTL only for strings that contain Hebrew |
| 2 | Menu | Play arrow points left (◀); mockup has a ▶ play mark left of the word | use ▶ |
| 3 | Menu | Logo keeps a purple matte rim from the cut-out | run the logo through the same defringe pass as the atlas |
| 4 | Game (all) | Visible gaps between bricks; mockup bricks touch (2–4px) | draw bricks slightly larger than the cell (art has transparent margins); collision box stays on the cell |
| 5 | Game (all) | Paddle and ball much smaller than in the mockups (paddle ~480px, ball ~64px) | paddle 280px collision / ~300px art, ball 52px |
| 6 | Game HUD | Hearts overlap the "חיים:" label | move label right, hearts run left from it |
| 7 | Game HUD | Ring sits half outside the bar with a grey blob behind it | extend the bar so the ring sits inside its right end, drop the blob |
| 8 | Snow | Aurora bands have hard wavy edges | softer curtain texture (vertical + horizontal falloff) |
| 9 | Snow | Background seam can peek next to the ice pillars during the Ken Burns zoom | snow background is scaled so the seams land exactly under the pillars, zoom without horizontal drift |
| 10 | World select | Hard brightness steps inside each panel (overlapping darkening layers) | one darkening layer per panel, exact panel width |
| 11 | World select | "נעול" text covers the level nodes; two-digit numbers crowd the node | lock text under the world title; bigger nodes |
| 12 | Pause | Pause icon hidden behind the title; last button touches the frame | icon beside the title; taller card |
| 13 | Complete | Game HUD and ball still visible behind the overlay; mockup shows only the world | hide HUD, balls and paddle on win |
| 14 | Complete | Small "תפריט" / "שוב" buttons too narrow, text squeezed | wider buttons, labels like the mockup ("תפריט", "התחל מחדש") |
| 15 | Complete | Time bonus far larger than the level score | 20 points per second under par |
| 16 | Game over | Last button touches the bottom frame | taller card, tighter spacing |
| 17 | Settings | Quality segments squashed; big empty area at the bottom of the panel | bigger segments, shorter panel |

## Round 2

| # | Screen | Gap vs. mockup | Fix |
|---|---|---|---|
| 18 | Complete / Game over | HUD bar was still faded in under the card | `hidePlayfield()` hides HUD, timers, balls, paddle and capsules before the overlay opens |
| 19 | Settings | Segment labels used the same font size as the row titles and clipped | smaller segment font, toggle labels "פעיל / כבוי" |

## Round 3

| # | Screen | Gap vs. mockup | Fix |
|---|---|---|---|
| 20 | Settings | Quality segments still small and low-contrast | taller segments, larger labels |
| 21 | Complete | "התחל מחדש" label crowded under its icon | wider and taller small buttons, larger label |

## Gaps that remain (and why)

| Gap | Why it stays |
|---|---|
| Each mockup shows a different paddle per world | the asset pack has one paddle (plus laser/wide/sticky variants); drawing new ones in code is not allowed |
| HUD bar in the mockups is cream (desert) or ice (snow) | the HUD art is grey stone; tint can only darken it, not turn grey into cream/ice |
| Level nodes in the mockups are round medallions | there is no round medallion asset; nodes use button_small |
| No globe icon on "בחירת עולם" | the pack has no globe icon; the star icon is used |
| Settings panel is slightly soft | the panel is button_small stretched by nine-slice; there is no panel asset |
| Star art keeps a faint pink halo | it is baked into the star image; the defringe pass removes most of it |
| Military explosive brick has no "נפיצה" label in the mockup style | the brick art has no label; added text would be an imitation of art |
| Coins, shop and achievements in some mockups | removed on purpose by the task |
| Level 40 can end fast | explosive chains clear large areas; kept because chains are the point of the level |
