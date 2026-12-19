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
