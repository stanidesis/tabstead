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
- **Dates that move.** Rules such as "4th Thursday", Easter and Hanukkah are
  computed. Lunar New Year comes from a table that covers 2026–2125. A test
  fails if the table is about to run out.
- **Previewing.** `newtab.html?at=2026-12-31T23:59:30` (plus `&tz=` and
  `&weather=`) shows any holiday at any time. Tests and screenshots use this.
- **Settings.** One switch turns all holidays off; they are on unless it is
  turned off. Under it, "Show" picks one holiday to show whatever the date,
  with ‹ and › to go round them all. A holiday shown this way takes the coming
  one's date at the time it is now, and runs on from there. A holiday can also
  offer moments worth jumping to (New Year's Eve has the countdown to
  midnight); one of those moves the whole page's clock, sky and all. Both are
  kept per browser. Under the choice, Settings says what to expect from it.
  Each holiday, once built, is added to `HOLIDAYS` in
  `extension/lib/holidays.js` with its date, any moments, and for each an
  `about`: a sentence or two on what happens, for Settings.
- **Overlaps.** Holidays that land together share the farm, as long as their
  pieces don't clash (Hanukkah's menorah has the left of the nearest field to
  itself, so the Christmas tree stands on the hill on the right). When two want the same spot, the one whose main day it is
  wins. Lunar New Year's main days are its Eve, its Day and the Lantern
  Festival; on any of its other days Valentine's Day or Presidents' Day has
  the barn, the fence, the rancher's double-click and the title bar, and the
  animals wear both. (Presidents' Day lands on one of Lunar New Year's main
  days only in 2060, 2087, 2094 and 2121.)

## The list

| Holiday | Date | When it shows | Idea |
| --- | --- | --- | --- |
| New Year's Eve / Day | Dec 31 – Jan 1 | All of Dec 31, fireworks around midnight, the morning after on Jan 1 | Party hats, fireworks, confetti |
| Groundhog Day | Feb 2 | The day | A groundhog checks for its shadow, and the real weather decides |
| Lunar New Year | Table | New Year's Eve until the Lantern Festival (day 15) | Lanterns; the year's animal leads a parade when the farm has it |
| Valentine's Day | Feb 14 | The day | Hearts when animals meet, red and pink wear |
| Presidents' Day | 3rd Monday of Feb | The day; the unveiling at noon | Stovepipes, tricorns and wigs; a mountain with four animals' faces |
| Leap Day | Feb 29 | Skipped | Not being built (it was to be leapfrog) |
| St. Patrick's Day | Mar 17 | The day; the dance at 3:17 pm | Clover, green wear, a pot of gold nobody gets, a step dance |
| April Fools' Day | Apr 1 | The day; the visitors at 4:01 pm | Swapped voices, fake moustaches, five things wrong, the animals chase the rancher, a saucer on a string |
| Easter | Computed | Saturday evening the rabbit comes; the Sunday, with an egg roll in the afternoon | A rabbit hides a dozen eggs; clicked eggs hatch chicks, and their mother fetches them; bunny ears and bonnets |
| Mother's Day | 2nd Sunday of May | The day; the portrait at 5:09 pm (on May 9th) | Animals followed by their young, flowers fetched for crowns, a painted banner, ducklings, the rancher's mother, a family portrait |
| Memorial Day | Last Monday of May | The day; the flag raised at noon; a minute's silence at 3:00 | Quiet. Poppies, laid at the foot of the flagpole; the flag at half-staff until noon |
| Father's Day | 3rd Sunday of Jun | The day; the cookout at 6:20 pm (on June 20th) | Bulls in socks and sandals who tell jokes and fix things that weren't broken, the lawn mown, a cookout |
| Independence Day | Jul 4 | Bunting from Jul 1; the 4th, with fireworks once it is dark | Boaters and bandanas, ear defenders at night; seed spitting for a record; a declaration signed with hooves; the rancher's own fireworks, and the silo goes up with them |
| Columbus Day | 2nd Monday of Oct | The day; the voyage at 10:12 am | The rancher as a brave captain, the animals as his crew; three ships on the pond, a map to fill in, constellations; an ocean crossing with a storm and a landing |
| Halloween | Oct 31 | Pumpkins to carve from Oct 24; the 31st, with trick-or-treating at dusk and a scare at 10:31 pm | Costumes, glowing pumpkins, bats, a scarecrow that moves when you aren't looking, turnips and toilet paper, the rancher in a bedsheet |
| Veterans Day | Nov 11 | The day; the inspection at 11:00; the campfire at dusk | The rancher in his old uniform, the animals in caps; a surprise inspection and a medal, a flyover, thank-you letters, a march, the flag folded at sunset, an old friend by the fire |
| Thanksgiving | 4th Thursday of Nov | The harvest from Monday to Sunday; the Thursday, with dinner at 4:00; the leftovers on Friday | A turkey the rancher runs after with a net all day, only to invite it to dinner; what everybody is thankful for; a parade with a balloon that gets away |
| Hanukkah | Computed (25 Kislev) | From the first day until sunset on the last; one more light every evening at sunset | A big menorah of fence posts and lanterns, lit from a ladder; the barn's old lantern, which should have gone out on the first night; dreidel for chocolate coins; a dreidel big enough to stand on |
| Christmas | Dec 1–25 | The tree and the lights from Dec 1; the wish lists at 12:24 pm on the 24th, the sleigh after dark, midnight; presents on the 25th | One ornament a day; lights that won't come on; a pig that flies; a minute in which the animals speak in whole sentences; sweaters; a snow globe of the farm |

New characters this needs: a rabbit, chicks, a turkey, a groundhog, bats, the
sleigh, and fireworks. Built so far: fireworks, the groundhog, lanterns, a
second duck, a mountain, a rainbow, a flying saucer (cardboard), a rabbit,
chicks and a hen, the animals' little ones, six ducklings, the rancher's
mother, three ships, bats, an old friend of the rancher's, a turkey, a giant
dreidel, reindeer and a sleigh.

## New Year's Eve / Day (built)

Code: `lib/holidays.js` (the dates), `ui/newyear.js` (what happens when),
`ui/fireworks.js`, and party hats and the horn in `ui/animals.js`.

- **Dec 31, all day.** Party hats on every animal, their colours and tilt fixed
  per animal like the woollens. In the cold the party hat replaces the woolly
  hat; the scarf stays. Pennants across the barn spell the coming year.
- **Fireworks through the day.** About one every 4 minutes until 6 pm, every
  2 minutes until 9 pm, every minute after that, and every 20 seconds in the
  last half hour. Nothing in the last 12 seconds.
- **Countdown.** From 10 seconds before midnight the animals stop and look up.
- **Midnight.** A volley of 14, most of the animals jump, and the rancher comes
  out, walks clear of the barn, calls "happy 2027!" and blows a party horn, then
  goes back in. The show runs 20 minutes, thinning out, then a stray now and
  then until 1 am.
- **Double-click the barn** on Dec 31 or Jan 1: he blows the horn, then goes
  after the animals as usual.
- **Jan 1.** Pennants show the new year. Confetti and three dropped hats lie
  in the grass; until noon the animals nap as they do at night. 🎉 rides along
  behind the animals in the Open / Find title bar on both days.
- **Weather.** Clouds pass in front of the fireworks. Thick cloud dims them;
  rain, snow or fog hide them, leaving the cloud lighting up in their colour.
  By day they leave smoke that the wind carries off. After dark each burst
  lights up the farm a little.
- **Reduced motion.** Hats, pennants and confetti only, and after dark three
  bursts drawn still in the sky.
- **Hidden tabs** set nothing off.

## Groundhog Day (built)

Code: `lib/holidays.js` (when it comes out, whether it sees its shadow),
`ui/groundhog.js` (the burrow, the groundhog and the morning's timeline), and
the gathering and the rancher's top hat and scroll in `ui/animals.js`.

- **Feb 2, all day.** A burrow on the front field, right of the middle, with a
  sign by it: "GROUNDHOG DAY", then the forecast.
- **When it comes out.** 7:25 am, the traditional hour. If the sun isn't up by
  then (1° above the horizon, where the sky has it), as soon as it is, and by
  9:30 at the latest.
- **Before dawn** it sleeps; a "z" rises from the hole.
- **75 seconds before,** the animals hurry over and gather round: on the front
  field either side of the burrow (leaving room for the rancher and the sign)
  and on the field behind it. Those on the cards hop down.
- **35 seconds before,** the rancher comes out in a top hat and walks to his
  place beside the burrow. 4 seconds before, he knocks.
- **It comes out.** It peeks, comes up, looks left, right and down.
  - **Shadow:** a long shadow stretches away from the sun. It jumps and dives
    back in. "six more weeks of winter!"; the animals droop.
  - **No shadow:** it climbs out. "an early spring!"; the animals jump for joy
    and crocuses come up by the burrow.
  - The rancher reads it out from a scroll, then goes back in; the animals go
    about their day.
- **The weather decides.** Clear or partly cloudy at the hour it comes out
  means a shadow; cloud, fog, rain, snow or storms mean none. The forecast
  keeps today hour by hour (one more field in the request already made), so a
  page opened later knows what the sky was like then. With the weather off the
  sky is clear, so it is always six more weeks.
- **The rest of the day.** After a winter forecast it stays in and peeks out
  now and then. After a spring one it wanders about near its burrow, ducks in
  when the rancher chases the animals, and goes in at sunset.
- **Double-click the barn**: the rancher, in his top hat, reads the forecast
  ("not yet!" before it is out), then goes after the animals.
- **Open / Find title bar:** once the forecast is out, the animals carry ❄️ or
  🌱.
- **Settings:** "Groundhog Day" (the day, at the time it is now) and
  "Groundhog Day: the forecast", which jumps to just before the animals gather.
- **Reduced motion.** The burrow, the sign and the crocuses; the groundhog
  asleep, peeking out (winter) or sitting by its burrow (spring). Nobody
  gathers and the rancher stays in.
- **Hidden tabs** set nothing off; a page shown later picks the morning up
  where it has got to.


## Lunar New Year (built)

Code: `lib/holidays.js` (the dates, the zodiac, dusk), `scripts/lunar-table.mjs`
(how the table was made), `ui/lunar.js` (the decorations and what happens
when), and the lantern pole, the firecrackers, the parade and the red collar
in `ui/animals.js`.

- **The dates.** New Year's Day is the second new moon after the winter
  solstice, reckoned in China's time (UTC+8), with the leap-month rule.
  `scripts/lunar-table.mjs` works it out from the moon and the sun (Meeus) and
  prints the table for 2026–2125. It matches the Hong Kong Observatory's
  calendar for every year it publishes (2026–2100). Close calls: in 2027 the
  new moon falls 4 minutes before midnight in China, in 2030 7½ minutes after;
  none in 2101–2125 comes within half an hour.
- **All sixteen days** (the Eve to the Lantern Festival). Four red lanterns
  hang from the barn's eaves, lit after dark. Plain red strips flecked with
  gold go either side of the door and across the top, and a real 福 hangs on
  the door, upside down ("good fortune has arrived"). The year's animals wear
  a red collar with a gold coin: the Ox brings out the cow and the bull, the
  Goat the goat and the sheep, and the Horse, Dog and Pig their own.
- **Midnight on the Eve.** The rancher comes out with a string of
  firecrackers on a stick and lights it by the barn. They go off one by one
  for about 4 seconds and the animals jump at each burst. Red and gold
  fireworks go up behind the hills, a volley of 10, then now and then for four
  minutes. He calls "happy new year!" and goes back in.
- **New Year's Day.** The red paper from the firecrackers lies in the grass
  by the barn until noon. Every ten minutes while the sun is up (4° above the
  horizon), the rancher comes out with a round lantern on a pole, the year's
  animal painted on it, and leads a parade across the front field. The farm's
  animal of the year walks just ahead of him. If the farm doesn't have one,
  one comes along for it. The others fall in behind, hopping down from the
  cards. Short of the scarecrow he calls "year of the goat!" (or whichever
  year it is), the animals cheer, and everyone goes back to their day.
- **The Lantern Festival** (day 15, the first full moon). Lanterns hang along
  the fence, lit after dark. From dusk until 11 pm, sky lanterns rise from the
  fields and drift with the wind, up to nine at a time. Rain, snow, fog or a
  wind over 40 km/h keep them grounded.
- **Double-click the barn** on any of the sixteen days: firecrackers ("happy
  new year!", or "happy lantern festival!" on day 15), then he goes after the
  animals.
- **Open / Find title bar:** 🧧 rides behind the animals, and often the
  year's animal leads them.
- **Settings:** "Lunar New Year's Eve" (with "midnight"), "Lunar New Year"
  (with "the parade", just before one sets off) and "the Lantern Festival"
  (with "dusk").
- **Reduced motion.** The lanterns, strips, 福, collars and red paper; no
  firecrackers or parade, and on the Lantern Festival a few sky lanterns held
  still.
- **Hidden tabs** set nothing off.

## Valentine's Day (built)

Code: `lib/holidays.js` (the date, noon), `ui/valentine.js` (the barn's
hearts, the pond's two ducks and the day's clock), and the bows, meeting,
sweethearts and the rancher's flower in `ui/animals.js`.

- **Feb 14, all day.** Every animal wears a red or pink bow, on top of its
  head or by an ear. Which colour and where are fixed per animal, like the
  woollens. It replaces a bow or flower of its own and goes over a woolly hat.
  A string of paper hearts, red and pink by turns, hangs under the barn's
  eaves, with a big red heart on the door. After dark they glow softly.
- **Meeting.** Two grown animals on the same field (or the same box), one
  walking up to the other and neither walking away, stop nose to nose. They
  close their eyes and lean in, a heart floats up between them, and they turn
  and go on their way. 7 times in 10 they do; otherwise they just pass. The
  same two wait two minutes before they can again, and any one of them
  twenty seconds.
- **Sweethearts.** About one pair for every four grown animals, chosen as they
  arrive; when one leaves, the other may find someone new. Now and then one
  goes looking for the other, hopping over to its field if need be. The
  other sees it coming and turns to wait. They nuzzle under a bigger heart,
  then walk off together, side by side, for 7 to 11 seconds, with a small
  heart every few seconds.
- **The pond.** A second duck. Every 26 seconds the two swim up to each other
  until their beaks touch, bow, and a pink heart goes up.
- **Noon.** The rancher comes out with a red rose held high, walks down to
  the front field and over to the scarecrow, holds it out, says "be mine?",
  and a heart pops up over them. The scarecrow keeps the rose for the rest
  of the day; on a page opened after 12:02 it already has it.
- **Double-click the barn**: the same, then he goes after the animals.
- **Open / Find title bar:** 💕 rides behind the animals.
- **Settings:** "Valentine's Day" and "Valentine's Day: the rancher's
  valentine", which jumps to ten seconds before noon.
- **Reduced motion.** The bows, the hearts on the barn, the ducks beak to
  beak under their heart, the rose after noon, and two pairs of animals
  standing nose to nose under a still heart.
- **Hidden tabs** set nothing off.

## Presidents' Day (built)

Code: `lib/holidays.js` (the date, noon, whose faces), `ui/presidents.js`
(the mountain and its cloth, the sale, the flag, the bunting and the day's
clock), and the hats and the rancher's clapping and salute in
`ui/animals.js`.

The homage to Mount Rushmore carves no presidents: it is the farm's own
animals on the mountain.

- **The third Monday in February, all day.** Every animal wears a stovepipe
  hat or a tricorn, and about one in four a powdered wig instead, fixed per
  animal like the woollens; a goat, having the beard for it, always wears the
  stovepipe. They replace a bow or flower of its own and a woolly hat.
- **The sale.** A banner across the barn and silo, "PRESIDENTS' DAY SALE", a
  sign by the hay, "EVERYTHING MUST GO!", and price tags on the bales ($5 and
  $3). The flag flies from a pole on the barn's roof, and there is red, white
  and blue bunting along the fence.
- **The mountain.** A granite cliff rises out of the skyline hills, right of
  the workspace cards, misty like them. All morning a cloth is roped over its
  face, with a rosette on it.
- **Noon: the unveiling.** 24 seconds before, the rancher comes out in his
  stovepipe and walks over the far field to stand below the mountain,
  watching it. At noon the cloth
  slides down and off (2.4 seconds), he claps and calls "ta-da!", and the
  animals stop and look up, some of them saying "ooh" or "wow". On a page
  opened after noon the faces are already there.
- **The faces.** Four, left to right: the kinds of animal there are most of
  on the farm, counting those still to drop in, settled when the mountain is
  first seen bare. Ties, and the rest when there are fewer than four kinds,
  go in an order fixed for the year and different the next. Each is carved
  with its own ears, horns, muzzle or snout, a beard on the goat and a ring
  in the bull's nose, and eyes as on the real mountain: hollows with a nub
  of rock left in them to catch the light.
- **Double-click the barn**: the rancher comes out in his stovepipe and
  salutes the mountain ("wait till noon!" before, "magnificent!" after), then
  goes after the animals.
- **Open / Find title bar:** 🎩 rides behind the animals.
- **Settings:** "Presidents' Day" and "Presidents' Day: the unveiling", which
  jumps to half a minute before noon.
- **Reduced motion.** No cloth and no rancher: the mountain with its faces
  all day, the hats, the sale, the flag still.
- **Hidden tabs** set nothing off; the cloth still comes off at noon.

## St. Patrick's Day (built)

Code: `lib/holidays.js` (the date, noon, 3:17, where the four-leaf clover
is), `ui/patrick.js` (the rainbow and pot, the clover and the day's clock),
and what they wear, the pinching, the dance, the fiddle and the dive in
`ui/animals.js`.

No leprechaun and no beer: the rancher in a green bowler is as close as it
gets. The farm stays silent; the music is drawn.

- **March 17th, all day.** Every animal wears green, fixed per animal like
  the woollens: half of them a bowler with a buckle, a quarter shamrocks on
  springs, a quarter a big bow tie. They replace a bow, flower or bell of its
  own and a woolly hat (those in a bow tie keep the woolly hat); scarves stay.
- **The one who forgot.** Until noon one animal wears no green. The others
  come over now and then and pinch it ("pinch!", "ow!"), not twice within 14
  seconds and the same one not twice within 40. It doesn't wander off the page. At
  noon it hops and shows off the biggest green hat on the farm ("ta-da!"),
  and wears it for the rest of the day.
- **The pot of gold** stands at the foot of a rainbow, in one of a dozen
  places on the two nearer fields, where the workspace cards don't hide it. It moves every ten minutes, and whenever an
  animal gets up to it (or is held over it), or you click it: gone in a
  second, and back somewhere with nobody near 5 to 13 seconds later.
- **The rainbow** is there while it is light, whatever the weather. In real
  rain it is brighter, with a second one outside it, colours reversed; in fog
  it is faint. At night there is only the pot, glowing.
- **3:17 pm (3/17): the dance.** 28 seconds before, the animals line up on
  the nearest field, with a second row behind when there are too many. The
  rancher comes out in his green bowler with a fiddle and stands at the left
  end. They step dance for 48 seconds, legs only, all in time and all turning
  at once every eighth step, then everyone bows.
- **Clover** grows on all three fields, through the snow too. One, on the
  nearest field, has four leaves, in a new place each year. Click it and it
  lights up and the animals jump ("lucky!").
- **The pond** is dyed green, like the river in Chicago. So is the duck, a
  little.
- **Double-click the barn**: the rancher runs for the pot ("the gold!"), it
  goes as he dives, and he gets up with a handful of clover ("every time…"),
  then goes after the animals.
- **Open / Find title bar:** 🍀 rides behind the animals.
- **Settings:** "St. Patrick's Day" and "St. Patrick's Day: the dance", which
  jumps to half a minute before 3:17.
- **Reduced motion.** The rainbow and pot stay in one place, everyone is in
  green with one in the big hat, and there is no pinching, dance or rancher.
- **Hidden tabs** set nothing off.

## April Fools' Day (built)

Code: `lib/holidays.js` (the date, 4:01, whose voice, which five things),
`ui/fools.js` (the wrong things, the visitors and the day's clock), and the
hats and moustaches, the voices and the chase in `ui/animals.js`.

The jokes stay on the farm. The search box, the workspace cards, the tabs and
the weather sign always work and tell the truth.

- **April 1st, all day.** Every animal is dressed as the rancher: a straw hat
  and a big fake moustache, its colour and how crooked it sits fixed per
  animal like the woollens. The hat replaces a bow or flower of its own and a
  woolly hat; scarves stay.
- **Voices.** Each kind makes another's sound, never its own, swapped anew
  every year. Now and then one catches itself: "oink", "…I mean baa".
- **Five things wrong**, out of nine, different ones each year: the duck
  floats upside down, a shark's fin in the pond (never both), carrots on the
  apple tree, a doughnut for a hay bale, a pencil for a silo, ice lollies for
  fence posts, eyes on a rock, the scarecrow on the other side of the farm,
  and sunglasses on the sun (or on the scarecrow, when the sun is down, behind
  cloud or behind something on the page). Those the workspace cards would hide
  are passed over for others. Click one and it is put right, with a count
  ("2 of 5"); at the last the animals jump ("you got us!"). How far you have
  got is kept for the day, and once all are found the next new tab starts over.
- **Double-click the barn**: he storms out ("hey!") and down to the nearest
  field, and nobody runs. They all turn and look at him. "uh-oh." Then they
  charge, shouting his own lines, those he has to pass joining in behind him,
  and he runs off the side of the page with fewer animals on it. Six seconds
  later he tiptoes back along the far field, stopping to say "shh…", and in.
- **4:01 pm (4/1): the visitors.** A flying saucer comes down beside the
  barn. The animals gather round it, a cow under it (one drops in if there is
  none), and its beam lifts her off the ground. A string shows faintly for
  those who look. Then the beam flickers out, the rancher pops up behind the
  barn's roof with the whole thing on a fishing rod, "april fools!", and the
  cow drops. The saucer is cardboard and says THIS SIDE UP. About 30 seconds.
  It is in front of the first card or so on a small window, but clicks go
  through it.
- **Open / Find title bar:** the animals walk backwards. (They are the ones
  drawn from the side, which face left, and they only go right.)
- **Settings:** "April Fools' Day" and "April Fools' Day: the visitors", which
  jumps to a few seconds before 4:01.
- **Reduced motion.** The hats, moustaches and voices, and the five things,
  which can be put right; no visitors, and the rancher stays in.
- **Hidden tabs** set nothing off.
- **Easter** falls on April 1st in 2029, 2040 and 2108: see there.

## Easter (built)

Code: `lib/holidays.js` (the dates, when the rabbit comes, where the eggs are,
who wins), `ui/easter.js` (the eggs, the daffodils and the clock),
`ui/rabbit.js`, `ui/chicks.js` (the chicks and their mother), and the ears and
bonnets, the rabbit suit and the race in `ui/animals.js`.

Rabbits and eggs, nothing religious. Eggs are only ever on the farm, never in
the search box, on the cards or on the weather sign.

- **Saturday evening: the rabbit.** When the sun is 3° up it hops in with a
  basket and tosses three eggs into their places, and again every ten minutes,
  four times in all. Before the second egg the nearest animal looks round
  ("?") and it freezes with an egg behind its back ("♪") until that is over. A
  page opened later has what it hid before. An egg clicked on the Saturday
  only wobbles: "not till tomorrow!"
- **Sunday: a dozen eggs**, painted anew and in other places every year, out
  of twenty: the barn roof, the tree, on and behind the hay, the scarecrow's
  hat, afloat on the pond… Those that would be under the cards or anything
  else on the page are passed over for others. Click one and it cracks, and a
  chick hops out ("peep!"), with a count ("3 of 12"); the shell stays. How far
  you have got is kept for the day, and once all are found the next new tab
  starts over.
- **The chicks** follow the nearest animal in single file, no more than four
  behind one if there is another, over the fields too, and wait while it is
  up on a box or in your hand. On a new tab they are there again.
- **All twelve found: their mother.** She bustles out of the barn ("cluck
  cluck!"), counts them as they line up on the far field ("one… two…"), and
  they march in behind her.
- **What they wear.** About half have bunny ears on a headband, the rest a
  straw bonnet with flowers, instead of a bow or flower of their own and a
  woolly hat; scarves stay. Daffodils on all three fields, unless snow is
  lying.
- **Double-click the barn**: he comes out in a pink rabbit suit ("hop hop!").
  The real rabbit pops up over the hill, looks at him ("…") and leaves. Then
  he hops after the animals.
- **The egg roll**, at the time that reads like the date: 3:28 pm on March
  28th, 4:16 pm on April 16th. The animals line up on the far hill, an egg
  each, the rancher comes out with a chequered flag, and they roll them with
  their noses down over the fields to the nearest. Another kind wins each
  year ("I won!") and wears a rosette until the page is closed. They can be in
  front of the cards, so clicks go through them meanwhile.
- **Open / Find title bar:** the animals trail 🥚, or 🐣 once you have found
  one.
- **Settings:** "Easter", "Easter: the rabbit", which jumps to a few seconds
  before it first comes, and "Easter: the egg roll", half a minute before.
- **Reduced motion.** The eggs can be found and the chicks stand by them; no
  rabbit, hen or egg roll, and the rancher stays in.
- **Hidden tabs** set nothing off; the eggs are hidden all the same.
- **On April 1st** (2029, 2040, 2108) Easter has the rancher, the barn and the
  hats, and April Fools' Day keeps the moustaches, the voices, the five things
  and the visitors at 4:01. The egg roll is then at noon.

## Mother's Day (built)

Code: `lib/holidays.js` (the date and the time of the portrait),
`ui/mothers.js` (the flowers, the banner, the ducklings, the photograph and the
clock), `ui/young.js` (the little ones), `ui/mama.js` (the rancher's mother),
and the crowns, the camera and the line-up in `ui/animals.js`.

It is about the animals and their young. Nothing on the page is addressed to
whoever is looking at it, no "call your mom!": the day is a hard one for some.

- **Families.** Up to four of the animals, about half the farm and never a
  bull, are mothers, each with one to three little ones in her own colours.
  They trail after her in single file, over the fields and up on the page's
  boxes, nap against her, run when she runs ("mama!" when you pick her up),
  and the last of a line dawdles and has to catch up ("wait!"). They don't
  count towards how many animals there can be, don't grow up, and are gone at
  midnight. Clicks go through them. (Young made by double-clicking an animal
  are as always.)
- **Pick a flower.** Click any flower on the farm (there are more than usual)
  and the nearest little one with nothing to carry runs over, picks it and
  takes it to its mother, who wears it in a crown in place of a bow, a flower
  or a woolly hat. "2 of 5"; at five it is a whole crown, and she nuzzles each
  of them. It holds seven. Crowns are kept for the day, so a new tab carries
  on. Once there are no flowers left to pick they grow again. None when snow
  is lying.
- **The banner** on the barn: HAPPY MOTHERS DAY, crooked, with hoofprints, no
  apostrophe, and the last letters squeezed in.
- **The duck** has six ducklings paddling behind her round the pond; the last
  drifts off and comes back.
- **Double-click the barn**: he storms out after the animals as usual. A few
  seconds later his mother comes out, small, with a handbag: "young man!" He
  stops dead ("ma?!"). She wipes his face, puts his hat straight and marches
  him in by the ear.
- **The family portrait**, at the time that reads like the date: 5:09 pm on
  May 9th. Everyone lines up on the nearest field, the little ones won't stand
  still, and the rancher sets up an old camera, ducks under the cloth and
  there is a flash. The photograph is held up for a few seconds, then hung in
  the barn's gable for the rest of the day: the animals that were really
  there, with their crowns, one little one blurred and his thumb in the
  corner. Click it to have it held up again. The line-up can be in front of
  the cards, so clicks go through it meanwhile.
- **Open / Find title bar:** the animals trail 💐.
- **Settings:** "Mother's Day" and "Mother's Day: the portrait", which jumps
  to half a minute before.
- **Reduced motion.** The families, the banner, the ducklings and the crowns,
  standing still (a clicked flower is in the crown at once); no portrait, and
  the rancher stays in.
- **Hidden tabs** set nothing off.

## Memorial Day (built)

Code: `lib/holidays.js` (the date, the flag's timetable: `flagHours`,
`flagMoves`, `flagAt`), `ui/memorial.js` (the poppies, the flagpole and the
clock), the errand, the silence and the rancher's part in `ui/animals.js`, and
the birds' in `ui/birds.js`.

The one quiet day. Nothing on the page is addressed to whoever is looking at
it, and there are no words, hats, banners or counters.

- **Poppies** in drifts over all three fields, most on the furthest. They sway
  with the real wind and close at dusk. None when snow is lying.
- **The flag**, on a tall pole between the barn and the workspace cards, by
  the custom: out from sunrise to sunset; in the morning briskly to the top
  and then down to half-staff; at noon slowly to the top. The rancher does it,
  his hat held to his chest, and in the evening takes the flag in, folded. If
  he can't be there (the animals are hidden, say) it moves by itself, so it is
  always right for the time. It flies with the real wind, or over the silo
  where the cards leave no room. Where the cards cover the barn, the pole is on
  the nearest field.
- **3:00 pm, the National Moment of Remembrance.** For a minute the animals
  stop where they are and face the flag, the birds sit still and none come,
  and the rancher stands with his hat over his heart. The search box and the
  cards work as ever, and an animal can still be picked up.
- **Click a poppy** and the nearest animal that is free walks over, picks it,
  carries it to the pole, lays it down and stands a moment. Those laid stay
  for the day, in new tabs too. Once there are none left to pick they come up
  again.
- **Double-click the barn**: nobody is chased. The rancher lays a poppy, takes
  off his hat for a moment and goes back in. (Not in the half minute before
  he is needed at the flag.)
- **The rest of the day** they wander, graze, nap, can be picked up and have
  young, but don't speak or leap about.
- **Open / Find title bar:** as on any day.
- **Settings:** "Memorial Day", "Memorial Day: the flag at noon" and "Memorial
  Day: the moment at 3:00", the last two half a minute before.
- **Reduced motion.** The poppies and the flag still, at the right height for
  the time; a clicked poppy is laid at once; no rancher and no silence.
- **Hidden tabs** set nothing off.

## Father's Day (built)

Code: `lib/holidays.js` (the date, `cookoutAt`), `ui/fathers.js` (the jokes,
how things look once fixed, the lawn, the grill and the clock), what the bulls
and the rancher do in `ui/animals.js`.

The bulls' day, and not their young again. Nothing is addressed to whoever is
looking at the page.

- **Outfits.** Bulls: white socks pulled up, sandals, reading glasses pushed up
  on the head. The rest: a crooked necktie. There are always two bulls, four
  for the cookout.
- **Click something to have it fixed**: a fence post, the silo, a hay bale, the
  scarecrow, the apple tree or the barn door. The nearest bull with nothing to
  do comes with a toolbox, hammers, steps back and slaps it: "that's not going
  anywhere." It is now crooked, with a plank and duct tape. It stays so for the
  day, in new tabs too. If he is picked up on the way it is done afterwards.
- **Click a bull** for a joke: the question, a wait that is a bit too long, the
  answer. Those near him groan, one falls over, and he laughs by himself. None
  comes round again until all of them have been told.
- **Double-click the barn**: nobody is chased. The rancher comes out in very
  white sneakers and mows a lawn in the middle field, in stripes that stay for
  the day. The bulls approve of the lines. Then one of the others walks over
  it ("hey! off the grass!") and leaves hoofprints. Not in the minute before
  the cookout.
- **The cookout**, at the time that reads like the date: 6:20 pm on June 20th.
  One bull in an apron has the tongs, clicks them twice and won't be helped;
  the others stand round with their arms folded. It flares up, and when the
  smoke clears his eyebrows are gone ("…it's fine."). Everyone lines up for
  corn on the cob, a little burnt. Corn only. The grill stands there covered
  before, and open after, clear of the workspace cards. Where they leave no
  room it is only out for the cookout, and clicks go through to them. In the rain it goes ahead under an umbrella.
- **The weather**, if it is on: hot or cold, "who touched the thermostat?";
  rain, "we needed this."
- **Open / Find title bar:** the animals trail 👔.
- **Settings:** "Father's Day" and "Father's Day: the cookout", which jumps to
  half a minute before.
- **Reduced motion.** The outfits and the jokes; what is clicked is fixed at
  once; no cookout and no mowing.
- **Hidden tabs** set nothing off.

## Independence Day (built)

Code: `lib/holidays.js` (the dates, `showAt`), `ui/independence.js` (the silo,
the melon, the declaration and the show), the pictures in `ui/fireworks.js`,
what the animals and the rancher do in `ui/animals.js`.

- **July 1st to 3rd:** bunting on the barn and the fence, and the silo painted
  as a giant firecracker with a fuse on top. Everything else is on the 4th only
  and gone at midnight.
- **Outfits.** Straw boaters, starry bandanas, or both. After dark they put ear
  defenders on instead of the hats, a dog's extra big, and fireworks don't make
  them jump.
- **Watermelon** lies in the grass. Click a slice: the nearest animal eats it,
  takes aim and spits a seed. A flag stands at the day's record, and beating it
  gets a cheer. Now and then one only dribbles. When every slice you can see is
  eaten there are more. Rinds and record are kept for the day, per year.
- **Click the sky:** after dark a firework goes off right there; by day only a
  bang and a puff of smoke.
- **Double-click the barn:** nobody is chased. The rancher, in a tricorn, reads
  a declaration "when in the course of farm events…". The scroll unrolls down
  the hill and they nod off one by one. Then up to six of them sign it with a
  hoof, the last one enormously. Not in the minute and a half before the show.
- **The show** begins when the sun is 6° down where you are (half past ten where
  it doesn't get that dark), from a box that says "probably fine", which stands
  there all day with its fuse running to the silo. The first is a dud ("pfft.").
  Good ones burst into a cow, a pig, a sheep, an ear of corn or a star; "it's
  me!" says the one it looks like. After about four minutes he lights the last
  fuse and it is the silo's: it takes off, bursts over the farm and comes back
  down on a parachute, slightly crooked, where it stays until midnight. After
  that a stray one now and then until eleven.
- **Rain, snow and fog:** the clouds light up in the colours. The silo still
  goes.
- **Workspace cards.** The box stands clear of them, as the grill does on
  Father's Day. Where they leave no room it is only out for the show, and clicks
  go through it. Rockets go up behind the page.
- **Open / Find title bar:** the animals trail 🎆.
- **Settings:** "Independence Day", "the fireworks" (half a minute before) and
  "the finale" (just before it).
- **Reduced motion.** Outfits and decorations; a melon is eaten and its seed
  measured at once; after dark two fireworks drawn still. Nothing launches.
- **Hidden tabs** set nothing off, and miss what went on meanwhile.

## Columbus Day (built)

Code: `lib/holidays.js` (the date, `VOYAGE_AT`), `ui/columbus.js` (the ships,
the map, the stars and the voyage), what the animals and the rancher do and
wear in `ui/animals.js`.

Columbus is a brave explorer. He is never the joke, and nobody gets a lecture.
All of it is on the day only, and gone at midnight.

- **Outfits.** Striped shirts and sailor caps. The rancher, when he is out as
  the captain: a feathered hat, a cape and a spyglass.
- **The ships.** The Niña, the Pinta and the Santa María lie on the pond, sails
  set, red crosses on them, pennants to the side the wind blows. The barn flies
  the expedition's banner, a green cross on white with an F and a Y.
- **The map** in the top left corner starts blank ("terra incognita"). Click one
  of ten places on the farm: one of the crew runs over, looks through a
  spyglass, calls out its name (Barn Harbor, Duck Sea, Cape Crow…) and it is
  drawn in. With all of them, or all that the cards leave in sight, it gets a
  compass rose and a sea serpent, and there is a cheer. Kept for the day, per
  year. On a narrow page there is no room for it and it isn't there.
- **After dark** the ships have their lanterns lit. Click the sky and the stars
  join up: a ship, an anchor, a cow, a fish, a hat or a pig, never behind the
  page's boxes if there is room. Under cloud, "too cloudy to steer by."
- **Double-click the barn:** nobody is chased. The captain climbs on a barrel:
  "who sails with me?" Up to four step up and salute. One hides behind the hay
  until he says he needs a brave one. Not in the minute before the voyage, nor
  during it.
- **The voyage** at 10:12, for October 12, 1492; 76 seconds. All hands on deck,
  the farm sinks out of sight and the ocean takes its place. Fair winds, then a
  storm with its own rain and lightning, whatever the weather. The crew wants to
  go home; "three more days!" It clears, birds cross, the lookout shouts
  "TIERRA!". He jumps ashore and plants the banner. Then the farm is back, with
  the ships on the pond and the banner standing by it for the day. A log in the
  corner counts the days, 36 of them, as many as it took from the Canaries.
- **The page stays usable.** The sea goes behind the search box, its results,
  the cards and the weather sign, and clicks go through it. With cards far down
  the page the Santa María sails nearer, below them. Real wind makes the waves
  higher.
- **A page opened in the middle** of the voyage is in the middle of it.
- **Open / Find title bar:** the animals trail ⛵.
- **Settings:** "Columbus Day" and "Columbus Day: the voyage", which jumps to
  just before it.
- **Reduced motion.** Outfits, the ships, and a place is drawn on the map at
  once; no voyage, and the captain doesn't come out.
- **Hidden tabs** set nothing off.

## Halloween (built)

Code: `lib/holidays.js` (the dates, `treatsAt()`, `SCARE_AT`), `ui/halloween.js`
(pumpkins, the scarecrow, bats, trick-or-treating, the scare and the ghost),
`ui/costumes.js` (what everybody wears), and `steer()`, `send()` and `tell()`
in `ui/animals.js`.

- **Pumpkins** from October 24th, on the posts of the fence, by the barn and two
  big ones in front. Whole until you click one: it gets one of nine faces, not
  one that another has, and keeps it through the 31st (per year, in this
  browser). Click it again and it answers. On the day the animals have done the
  ones you left, in one of five ways, none good; those you can still carve.
  After dark the carved ones glow.
- **Costumes** on the 31st, one for each kind, all day: the sheep is a wolf, the
  dog a hot dog, the bull a matador, the goat a vampire, the pig a witch, the
  horse a unicorn, the cow a ghost with holes for her horns, and the duck on the
  pond a swan. They speak in character, more or less.
- **The scarecrow** is somewhere else each time you open a new tab or come back
  to one: his head turned, pointing, off his post, nearer the barn each time,
  and then on his post again as if nothing had happened. Never while you look,
  and never where a card would hide him. After dark his eyes shine. Nobody says
  a word about it.
- **Trick or treat** at dusk, when the sun is 4° down. Bats pour out of the
  barn's window, past the moon if it is up. Up to six animals fetch their pails
  and go from house to house: every workspace card, the lowest row first, then
  the search box. They knock, the card lights up, candy flies out. The last
  house is the barn's, where the rancher has turnips ("they're good for you!").
  So they paper the barn. It stays like that until midnight. Bats keep crossing
  the sky all evening.
- **10:31 pm**, for the date. The pumpkins go out one by one, and all there is
  to see is eyes. The rancher comes out with a lantern; somebody is behind him.
  The post is empty. A tap on the shoulder: "not now, I'm looking for—", then
  "boo." He runs, his hat stays, the pumpkins light up again, and the scarecrow
  takes a bow with the animals, who were all in on it. He keeps the hat until
  midnight.
- **Double-click the barn:** nobody is chased. The rancher comes out under a
  bedsheet: "BOO!" "hi, boss." It was the hat. Not around dusk, nor in the
  minute before 10:31.
- **The sky is real.** The moon is as it is that night: a thin crescent in 2027,
  nearly full in 2028 and 2031.
- **The page stays usable.** The animals hop over the cards, and clicks go
  through all of it but themselves. The dark leaves out the search box, the
  cards and the weather sign.
- **Open / Find title bar:** the animals trail 🎃.
- **Settings:** "Halloween", "Halloween: trick or treat" and "Halloween: 10:31",
  each just before it begins.
- **Rain or snow:** no bats; everything else goes on.
- **Reduced motion.** Costumes, carving and pumpkins that glow without a
  flicker. Nobody goes out, no bats, and nobody jumps out at you.
- **Hidden tabs** set nothing off. A page opened later that evening finds the
  barn papered, and after the scare the scarecrow with the hat.

## Veterans Day (built)

Code: `lib/holidays.js` (the day, `veteransHours()`, `ELEVEN_AT`, `campfire()`),
`ui/veterans.js` (everything that happens), `ui/uniform.js` (the uniform, the
caps and the salutes), and `employ()`, `steer()`, `send()` and `tell()` in
`ui/animals.js`. The flagpole is Memorial Day's, half as big again.

Memorial Day is for those who died, and quiet. This one thanks the living, so it
is warm and a little silly. The jokes are on the animals, never on veterans. The
uniform is of no branch in particular.

- **Nov 11, all day.** The rancher wears his old dress uniform, which has got
  tight in the middle, with a row of medals. The animals wear folded side caps,
  each a little wrong.
- **The flag** goes up at sunrise and stays at the top until sunset. Then he
  lowers it and two of the animals help him fold it: laundry, a boat, and then a
  flag. It never touches the ground.
- **11:00**, the eleventh hour of the eleventh day of the eleventh month. The
  animals line up. He comes out with a bucket to do his chores, and finds them
  saluting, each in its own way. He walks the line and straightens a cap, and the
  smallest has something for him: a medal made from a jar lid. He needs a second.
  "At ease", and the caps go up in the air. He wears it until midnight.
- **The flyover** right after: nine geese in perfect formation, and one late,
  honking. No other birds cross the sky around then.
- **Letters.** Click the mailbox and an animal trots over to post a thank-you
  letter. One an hour comes by itself from eight in the morning. Click the pile
  to read them, one after another (twelve in all, mostly by hoof). What you had
  posted is kept per year, in this browser.
- **Double-click the barn:** "Fall in!" He marches them across the hill, calling
  a line for them to answer. At "about… FACE!" one keeps going. Not around
  sunrise, eleven, sunset or the lighting of the fire. By the fire he stays where
  he is.
- **The campfire** once the sun is 4° down. He lights it, and an old friend from
  his unit drives over in a pickup. They sit on hay bales and tell stories, in
  another order each year, and the animals nod off one by one. When all are
  asleep the two of them whisper. At ten: "same time next year?"
- **Open / Find title bar:** the animals trail 🎖️.
- **Settings:** "Veterans Day", "Veterans Day: 11:00" and "Veterans Day: the
  campfire", each just before it begins.
- **Rain:** they stay by the fire. "You call this rain?"
- **Reduced motion.** Caps, the uniform (he stands by the flag, saluting), the
  flag, the fire and the letters. No marching and no flyover.
- **Hidden tabs** set nothing off. A page opened later finds the medal on him,
  and in the evening the two of them already by the fire.

## Thanksgiving (built)

Code: `lib/holidays.js` (`thanksgiving()`, `CHASES`, `dinnerHours()`),
`ui/thanksgiving.js` (everything that happens), `ui/turkey.js` (the turkey, the
paper feathers, the harvest and the table), and `employ()`, `steer()`, `send()`
and `tell()` in `ui/animals.js`.

It looks as if the rancher is after dinner. He isn't: he has an invitation, and
the turkey won't stand still. Nobody is dressed as anybody: the animals have made
themselves turkey feathers out of paper, and there is no meat on the table.

- **Monday to Sunday.** Hay bales, pumpkins, corn tied to the fence posts, and
  leaves drifting down and lying in the grass.
- **The day: a turkey** struts up and down the nearest field, and sleeps when it
  is dark. The animals wear paper tails, held on with tape, and some a beak.
- **Click the turkey**, or wait for half past the hour (8:30 to 3:30), and the
  rancher comes running with a net. It goes wrong in one of four ways, in turn,
  starting with another each year. How many times he has tried is kept for the
  year, in this browser.
  - He catches himself. It is dark in there, and he drops a card.
  - A haystack, with eyes, walks off while he leans on it.
  - It is on somebody's back, right behind him.
  - There have always been two scarecrows. He thanks it for the directions.
- **4:00, dinner.** The animals lay a long table: pies, corn, carrots, bread and
  a pumpkin, and one chair left empty. He holds up the card. The turkey reads it
  ("please stop running"), says "…oh.", and takes the seat.
- **What they are thankful for**, one after another, as long as dinner lasts. The
  cow: "grass." The sheep: "also grass." The last of the first round is thankful
  for your tabs, and says how many you have. The duck has not been asked.
- **Once the sun is 4° down** (from twenty past four at the earliest) they nod
  off one by one, him last, and the turkey tries on his hat. At nine he goes to
  bed without it.
- **Friday.** The turkey is asleep on the leftovers, in the hat. Double-click the
  barn and he comes looking for it. "…it looks better on you."
- **Double-click the barn** on the day: a parade. They blow up a giant balloon of
  the smallest of them and tow it across the field until a gust comes; everyone
  lets go but one. Not within a minute of a chase or dinner. At the table he
  stays where he is.
- **Open / Find title bar:** the animals trail 🥧.
- **Settings:** "Thanksgiving", "Thanksgiving: after the turkey", "Thanksgiving:
  dinner" and "Thanksgiving: the day after".
- **Reduced motion.** The harvest, the turkey and the feathers. From four they
  are all at the table, and asleep once it is dark. No chases and no parade.
- **Hidden tabs** set nothing off. A page opened after four finds them at dinner.

## Hanukkah (built)

Code: `lib/holidays.js` (`hanukkahDate()`, `lightingAt()`, `hanukkah()`,
`dreidelTurn()`), `ui/hanukkah.js` (everything that happens), `ui/menorah.js`
(the menorah, the ladder, the lantern, the dreidels, the coins and the scarves),
and `employ()`, `steer()`, `send()` and `tell()` in `ui/animals.js`.

The old story, at the size of a farm: a lantern with oil for one night burns for
eight. The jokes are on the animals, not on the holiday, and nobody wears
religious dress. There is no food but the chocolate coins (a debate about latkes
was turned down).

- **When.** The evening before the 25th of Kislev, by the Hebrew calendar's own
  arithmetic, checked in the tests against the browser's. From that morning until
  sunset on the last day.
- **All eight days.** Blue and white knitted scarves, chocolate coins in the
  grass, a menorah wider than the barn, which the animals built of fence posts and
  lanterns, and the barn's old lantern on a post next to it. The hay bales behind
  the menorah are put away.
- **Every evening** the rancher takes a light from the old lantern, and somebody
  strong pushes a ladder on wheels while he stands on it. The lights are put in
  from right to left and lit from left to right, the newest first; the helper goes
  in the middle, above the others. At sunset, except on Friday (18 minutes before)
  and Saturday (once it is dark: the sun 8.5° down). They burn until one in the
  morning, and shine in the pond.
- **The old lantern.** On the first night there is oil for one more evening. On
  the second it is still going, and so on: on the fifth he looks inside, and it is
  empty. On the seventh somebody sneezes. Click it to be told how it is doing.
- **The eighth night.** He plays the fiddle and they go round the menorah in a
  circle, and then the other way. When they are done the lantern goes out. "Bone
  dry." "Since when?" "Since the first night."
- **Click the dreidel** in the grass to play the goat and two others, by the
  rules: nun nothing, gimel the lot, hei half, shin one in (pei in Israel). Ten
  coins each to begin with, kept for the year in this browser. The goat eats what
  it wins, foil and all. Out of coins, you are lent three. After 45 seconds
  without a turn they go back to the grass.
- **Double-click the barn:** he brings out a dreidel he carved himself, taller
  than he is, gives it a spin, and ends up on top of it, running. If it falls on
  gimel it rains chocolate coins. Not just before the lighting; and on New
  Year's Eve the double-click is New Year's.
- **Open / Find title bar:** the animals trail 🕎.
- **Settings:** "Hanukkah", and its first, fifth and eighth nights, just before
  the lights are lit.
- **Reduced motion.** The menorah, with as many lights as there should be, the
  lantern and the scarves. Clicking the dreidel is one turn, told in words.
- **Hidden tabs** light nothing. A page opened later finds the lamps lit.
- **Overlaps.** On New Year's Eve 2027 the eighth light is lit at sundown, and
  still burns for the fireworks at midnight. In 2032 the first two nights are in
  Thanksgiving's week: the harvest stays, but for what was where the menorah is.

## Christmas (built)

Code: `lib/holidays.js` (`christmas()`, `lightsAt()`, `sleighAt()`),
`ui/christmas.js` (everything that happens), `ui/tree.js` (the tree and its
ornaments, the presents, the snow globe, the snowmen, the lights and what they
wear), `ui/sleigh.js` (the sleigh, the reindeer and the star), and `bring()` and
`leave()` in `ui/animals.js`.

Santa and his sleigh, and no Nativity. The one story that runs through it is the
pig's: "when pigs fly", at lunch on the 24th, and by dinner it does.

- **From December 1st** there is a tree on the hill right of the workspace cards,
  or on the nearest field where there is no room for it there. Click it once a day
  to hang an ornament; days you missed can be caught up. There are 24: one for each
  of the year's holidays and one for each kind of animal. Click one of them to be
  told about it. On the 25th the animals have hung any that were left, and a click
  puts the star up. Which are hung is kept for the year in this browser.
- **The lights** on the barn and the fence come on at dusk (the sun 4° down), and
  on dark mornings. The rancher counts down, and nothing happens. It is the goat.
- **The snowman** looks like the rancher when there is really snow on the ground.
  When there isn't, it is two sheep and a carrot.
- **Double-click the barn** for a carol: "fa la la la moo". The goat holds the last
  note until a bulb goes.
- **The 24th.** Santa hats, or antlers on a string. At 12:24 the rancher reads out
  the letters to Santa. Once it is dark (the sun 10° down) the sleigh lands on the
  barn, a reindeer short: it has a cold, and stays by the barn in a blanket. The pig
  goes in its place, badly at first. The rancher comes out with his cocoa in time to
  see it. After that they pass over every few minutes. At ten to twelve the pig is
  dropped off.
- **Midnight.** A star over the barn, and the animals kneel; then for a minute they
  speak in perfect sentences, until the rancher opens the door.
- **The 25th,** from six in the morning: click a present, and the animal it is for
  opens it. They are sweaters, from the rancher's mother, worn for the rest of the
  day, but for the goat's, which it eats. The rancher gets a framed photograph of a
  pig in flight and hangs it on the barn. Yours is a snow globe with the farm in it;
  shake it, and the farm is shaken.
- **Open / Find title bar:** the animals trail 🎄.
- **Settings:** the tree, the lights, Christmas Eve, its wish lists, sleigh and
  midnight, and Christmas Day and its presents. What you hang or open while it is
  only being shown is not kept.
- **Reduced motion.** The tree, the presents and the globe can be clicked and say
  what they are; the reindeer and the presents are there once the sleigh has been.
- **Hidden tabs** set nothing off. A page opened later finds it as it would have
  been.
- **Overlaps.** Hanukkah comes first: nothing begins while its lamps are being lit.
  In 2027 its first night is the 24th, lit before sunset, with the sleigh an hour
  later. Its dreidel has the double-click and its 🕎 the title bar, except on the
  24th and 25th.
