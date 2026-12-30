# Campus map

Staff edit places on the site, under **Places**. See [Writing trails](admin-guide.md) for how.

**The starting text is a draft.** It comes from Stockton's public pages, checked on 2026-12-30, but nobody at the university has confirmed it for this game. Room numbers and offices move, so check those first. The table shows where the starting text came from; it isn't updated when staff edit a place.

## Places and sources

| Place | What the game says | Source |
|---|---|---|
| Campus Center | Admissions, bookstore, food court, coffee house, game room, theatre. Opened May 7, 2011; 154,000 square feet | Directory; building history |
| Arts and Sciences Building | Classrooms and faculty offices. Designed by Michael Graves; opened April 1996 | Directory; building history |
| John F. Scarpa Health Sciences Center | School of Health Sciences; physical and occupational therapy labs; simulation suite with mock patient rooms | Directory; academic quad |
| West Quad | Health Services (room 108) and classrooms | Directory |
| Sports Center | Athletics and Recreation; fitness center. Opened May 2000 with a new running track | Directory; building history |
| Townsend Residential Life Center | Event space. Opened April 1987; later named for Ann F. Townsend | Building history; Galloway venues |
| The Lodge at Lakeside | Market, sub shop, Residential Life offices. Opened 1988 | Directory; building history |
| Unified Science Center 1 | School of Natural Sciences and Mathematics; labs. Dedicated September 18, 2013; 66,350 square feet | Directory; building history |
| Unified Science Center 2 | Teaching and research labs. Greenhouse with three temperature zones | Academic quad |
| Building 71 | Campus Police, near Building 70 (Facilities and Operations) | Directory |

- Directory: https://stockton.edu/maps/documents/stocktonmap.pdf
- Building history: https://stockton.edu/news/2022/fifty-year-history-in-buildings.html
- Academic quad: https://www.stockton.edu/facilities-construction/academic-quad.html
- Galloway venues: https://stockton.edu/event-services/galloway-venues.html

Building 71 isn't drawn on the parking map. The project owner confirmed that it is next to Facilities (Building 70).

## Change the map or the places

- **Names, text, clues, photos, and positions:** on the site, under **Places**.
- **Start a new site with these ten places:** run `npm run content:starter` once. They arrive as drafts, so staff can check each one and publish it. Test setups add them already published.
- **Move or add buildings in the Galloway picture:** change `scripts/campus-maps/galloway.mjs`, then run `node scripts/campus-maps/paint.mjs galloway`. It needs Chromium: run `npx playwright install chromium` once first.
- **Use a different picture:** put it in `public/maps`, then update the map's entry in `src/content/campus-maps.ts` and move the pins on the site.
- **Add another campus:** add another entry to the list in `src/content/campus-maps.ts`. It then appears under **Places**, ready for staff to fill in, and players get a choice of campus.

Before publishing, the site checks that places are far enough apart, that clues don't give away names, and that photos are described.

The picture is simplified for a game. It isn't suitable for finding your way or for accessibility routes.
