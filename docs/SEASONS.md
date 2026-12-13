# Seasonal pets: the next 24 months

One season at a time, roughly one a month. Each season has two (sometimes three) pets in year 1 and two different pets in year 2, then it repeats. Everyone gets **one free seasonal egg per season**; members (and season-pass buyers) get both. A pet a lot of kids love can be added to that season's `encore` list in `play/seasons.json` so it comes back every year.

**Releases are automatic.** Each season opens at local midnight on its start date and closes after its end date, using the phone's own clock. The first time a player opens Pufflings during a new season, an announcement pops up: the new eggs wobble, hatch, and reveal who's inside. Seasonal pets stay hidden from the Pet Book (and from mystery eggs and the website's "coming next" list) until a player hatches one, so each season is a surprise.

The schedule lives in `play/seasons.json`. A pet only appears once its art exists, so draw each pair about a month ahead. The admin page shows this same timeline with "needs art" flags.

| Month | Season | Pets | Art |
|---|---|---|---|
| Dec 2026 | 🎄 Holiday (year 1) | **Reindeer**, Snow Fox | ✅ both drawn |
| Jan 2027 | ⛄ Snow Days (year 1) | **Franky** (snowman), Snowy Owl | ✅ both drawn |
| Feb 2027 | 💝 Valentine's | Lovebird, Heart Bunny | ✅ both drawn |
| Mar 1–19, 2027 | 🍀 Lucky Days | Lucky Ladybug, Clover Sprite | ✅ both drawn |
| Mar 20 – Apr 2027 | 🌷 Spring | Lamb, Chick, **Phoenix** | ✅ all drawn |
| May – mid-Jun 2027 | 🌼 Garden | Bumblebee, Butterfly | ✅ both drawn |
| mid-Jun – Aug 2027 | 🌊 Summer | Sea Turtle, Axolotl, **Nessie** | ✅ all drawn |
| Sep 2027 | 🍎 Back to School | Bookworm, Hedgehog | ✅ both drawn |
| Oct 2027 | 🎃 Halloween | Batling, Pumpkit | ✅ both drawn |
| Nov 2027 | 🍂 Harvest | Turkey Chick, Red Squirrel, **Sasquatch** | ✅ all drawn |
| Dec 2027 | 🎄 Holiday (year 2) | Polar Bear, Gingerbread Pup | ✅ both drawn |
| Jan 2028 | ⛄ Snow Days (year 2) | Arctic Hare, Frost Sprite | ✅ both drawn |
| Feb 2028 | 💝 Valentine's (year 2) | Honey Bear, Lovebug | ✅ both drawn |
| Mar 1–19, 2028 | 🍀 Lucky Days (year 2) | Lucky Cat, Clover Snail | ✅ both drawn |
| Mar 20 – Apr 2028 | 🌷 Spring (year 2) | Duckling, Spring Fawn | ✅ both drawn |
| May – mid-Jun 2028 | 🌼 Garden (year 2) | Dragonfly, Pond Frog | ✅ both drawn |
| mid-Jun – Aug 2028 | 🌊 Summer (year 2) | Dolphin, Crab | ✅ both drawn |
| Sep 2028 | 🍎 Back to School (year 2) | Raccoon, Chipmunk | ✅ both drawn |
| Oct 2028 | 🎃 Halloween (year 2) | Ghost Pup, Cornlet | ✅ both drawn |
| Nov 2028 | 🍂 Harvest (year 2) | Harvest Mouse, Moose Calf | ✅ both drawn |

Franky hatches already named Franky (kids can rename him). Then December 2028 starts over with year 1 (Reindeer and Snow Fox), plus any encore pets.

## Making pets yourself

The **pet editor** (`editor.html`, linked from the admin page) can paint any pet, recolor coats, add coats, and create brand-new pets. Set a new pet's group to Seasonal and add its key to `play/seasons.json`, or leave it 🤫 Secret so only an owner pass can hatch it.

## Each new pet needs (when drawn with the generator)

1. Art: add it to `tools/make_pets.py` (three normal coats, the three fruit coats, and one signature coat with its special food), run it, and copy `pets/` into `play/pets/`.
2. In `play/app.js`: its special food in `FOODS` (if new), a habitat in `HABITAT_FOR`, and two boredom activities in `SPECIES_ACTS`.
3. Bump `VERSION` in `play/sw.js` and add the new PNGs to `ASSETS`.

All pets are original designs. Avoid look-alikes of famous characters (no red-nosed reindeer, no top-hat snowman, no famous bunnies or bears).
