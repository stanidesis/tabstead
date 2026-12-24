# Holidays on the farm

On certain days the new tab page's farm dresses up for the occasion: new
characters, things the animals wear, and animations. This file records what was
decided. Each holiday gets its own design section before it is built.

## Ground rules

- **The date is local.** A holiday follows the page's time zone, the same one
  the sky uses, so midnight on New Year's Eve is your midnight.
- **Lead-ups where they fit.** Some holidays start early or happen at a set time
  of day; see the table. Things that belong to the night, like fireworks and
  the sleigh, wait for the sky to be dark, which the sky code already knows.
- **Real weather.** Holidays decorate whatever weather is really happening. No
  made-up snow for Christmas. With weather turned off in Settings, the farm
  keeps its usual clear sky.
- **Reduced motion.** For those who ask for it, decorations still show, but
  nothing flies, bursts or startles the animals.
- **Dates that move.** Rules such as "4th Thursday" and Easter are computed.
  Lunar New Year and Hanukkah come from tables that cover 2026–2125. A test
  fails if a table is about to run out.
- **Previewing.** `newtab.html?at=2026-12-31T23:59:30` (plus `&tz=` and
  `&weather=`) shows any holiday at any time. Tests and screenshots use this.
- **Overlaps.** Holidays that land together share the farm, as long as their
  pieces don't clash (Hanukkah's menorah sits in the barn window under the
  Christmas lights). When two want the same spot, the one whose main day it is
  wins.

## The list

| Holiday | Date | When it shows | Idea |
| --- | --- | --- | --- |
| New Year's Eve / Day | Dec 31 – Jan 1 | All of Dec 31, fireworks around midnight, the morning after on Jan 1 | Party hats, fireworks, confetti |
| Groundhog Day | Feb 2 | The day | A groundhog checks for its shadow, and the real weather decides |
| Lunar New Year | Table | New Year's Eve until the Lantern Festival (day 15) | Lanterns; the year's animal leads a parade when the farm has it |
| Valentine's Day | Feb 14 | The day | Hearts when animals meet, red and pink wear |
| Presidents' Day | 3rd Monday of Feb | The day | Stovepipe and tricorn hats |
| Leap Day | Feb 29 | The day | The animals play leapfrog |
| St. Patrick's Day | Mar 17 | The day | Clover, green wear, a rainbow with a pot of gold |
| April Fools' Day | Apr 1 | The day | Animals swap sounds; the animals chase the rancher |
| Easter | Computed | Saturday evening the rabbit arrives; eggs on Sunday | A rabbit hides eggs; clicked eggs hatch chicks |
| Mother's Day | 2nd Sunday of May | The day | Animals followed by their young; flowers |
| Memorial Day | Last Monday of May | The day | No characters. Poppies; the flag at half-staff until noon |
| Father's Day | 3rd Sunday of Jun | The day | Animals followed by their young |
| Independence Day | Jul 4 | Bunting from Jul 1; fireworks at dusk on the 4th | Bunting on barn and fence, fireworks, 🎆 in the parade |
| Columbus Day | 2nd Monday of Oct | The day | A toy sailboat on the pond, paper sailor hats |
| Halloween | Oct 31 | Jack-o'-lanterns from Oct 24; costumes on the 31st | Costumes, lit pumpkins on the fence, bats across the moon, the scarecrow dressed up |
| Veterans Day | Nov 11 | The day | Quiet: the flag on the barn, no characters |
| Thanksgiving | 4th Thursday of Nov | Hay bales and pumpkins all week; the turkey on the day | A turkey the rancher can never catch |
| Hanukkah | Table | Eight nights; a new candle is lit at sunset each evening | A menorah in the barn window |
| Christmas Eve / Day | Dec 24–25 | Barn lights from Dec 1; the tree decorated from Dec 15; the sleigh on the night of the 24th | Santa hats, lights, a decorated tree, a sleigh across the sky |

New characters this needs: a rabbit, chicks, a turkey, a groundhog, bats, the
sleigh, and fireworks.

## Still open

- An off switch in Settings (proposed: one switch, on by default).
