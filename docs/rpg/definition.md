# Uma Cyberpunk's RPG · the definition

> **Status: 26 December 2026. The battle spec for the new game.** Its rules are code in
> [`packages/rules/battle`](../../packages/rules/battle/README.md), tested in CI, and the README there says what's built of each
> section and what isn't. The fight's screen, the Hangar and the bridge are in [the app](../../apps/web/src/battle/README.md),
> and [Operations](../operations.md) and [the bridge](../bridge.md) have pages of their own. The
> owner accepted every call here on 25 December, and section 18 says where each of the four calls of taste can still be
> changed. Every number is a first number, settled by playing. Visual page, with things to try:
> [previews/definition.html](previews/definition.html).

**Where the canon differs, it wins.** Two places do so far, both in `games/cyberpunk/power.md`. There are always five on the
board, except in her opening and Shift change, the builder's board on the dev page, which has three seats; so a chapter's rescue is
the cage car: Shift change's platform with all five
([Operations](../operations.md)). And the Captain gives two Orders a mission, so there's no
third, and no Uplink: five capitals send the ship five rooms, and none of them is a relay's
([#220](https://github.com/luismlorenzana/uma-cyberpunk/issues/220), [#396](https://github.com/luismlorenzana/uma-cyberpunk/issues/396)).

## The short answer

**You're the Captain of the Homestretch. You send five Heroines in rigs down to a place that isn't free yet, and you win
by taking the enemy's rigs apart, piece by piece, from the right side.**

| | |
|---|---|
| **The one idea** | **Where you stand is what you hit.** Attack from her gun side and you hit her gun arm. Get behind her and you hit the Core. Front Mission's parts and Triangle Strategy's facing become one rule |
| **The best moment** | Her cannon arm is glowing. It fires in two turns. You get someone round to that side, break the arm, and the shot never comes |
| **The choice that never goes away** | Spend Charge now for a stronger move, or hold it to answer on their turn |
| **The reason to be careful** | What you break, you can't take home |
| **On the phone** | Five of yours against five to eight. Two or three taps a turn. Eight to twelve minutes |
| **The first five minutes** | A four-turn limit, a two-turn win and a real loss (section 5) |
| **The ship** | A ship is a rig you stand inside: same parts, same breaks. What you break from the bridge isn't there when you land |

## 1. Why the old game's battles didn't feel good

This was measured in the old game before it went offline. I played its first mission's opening turns by hand at 844×390 and
opened a finale board. Then I had its own AI play all 172 ground boards four times each, on both sides, and ran the 14 ship sorties with every order and power split
repeated from start to finish. The wins below are the AI's; a person would do at least as well.

| What a player feels | What I found |
|---|---|
| **You can't lose** | The squad wins 99% of battles, and someone's rig breaks about once in four |
| **You don't have to play** | All 52 "hold" missions are won, every time, by pressing Wait. The 45 rescues and 5 hack missions end in round one. That's 102 of 172 missions over before the fight starts |
| **Everyone is the same woman** | All 200 Heroines have the same five stats, 3 in each. Only the five roles differ |
| **A Queen is a guard** | Every named foe is built like her own guards: the same rigs, stats a little below yours, no move of her own |
| **Hits are pinpricks** | An average hit does 5, against a rig with about 100 across its parts. A limb breaks once in 12 attacks, and which one is luck |
| **The ground is flat** | No board goes above height 1, and 61 of 172 are completely flat. 149 have no barrel, pipe, door or terminal. The rules for all of them exist |
| **Slow hands** | Five taps to attack, four just to move. The forecast is seven lines of percentages, and its button was cut off at the bottom of the screen |
| **Nothing to look at** | A forest floor, glowing blank cards for foes, and an attack scene of two empty cards with names on them. No sound |
| **The bridge is a form** | Six buttons, three drop-downs and Execute. 9 of the 14 sorties are won by giving one order over and over |

**What's good is underneath.** The rules are seeded and replay exactly. The forecast uses the same functions as the
result. Clocks, four-part rigs, Charge, Crossfire, Cover, spreading fire and an AI that scores its turns are all there and
tested. The missions never ask you to use them. So this is a new game built from those bones, not a new set of bones.

## 2. What we take from other games

What this game takes from Front Mission and Triangle Strategy, and from six more.

| Game | What it does | What we take | What we leave |
|---|---|---|---|
| **Front Mission** 1, 3, 4, 5 | Four-part machines you build. A lost arm loses its weapon, a lost body ends the fight, limbs mend free afterwards. Links: up to four pilots attack or defend together | Parts, weight, the hangar, salvage, links, jobs, the side-on attack | Random targeting, slow turns, setting links up in menus |
| **Triangle Strategy** | Height, facing, attacks from behind that always crit, an ally on the far side joining in, turns by speed, ground that burns and conducts | The board as the puzzle, the turn strip, follow-ups from position, chains of terrain | Hour-long battles, a camera you have to keep turning |
| **BATTLETECH** | Which side you're on decides which parts you can hit. A mech off balance is open to called shots | Side decides part. This is the heart of the design | Heat, ammo and tonnage sums |
| **Into the Breach** | Every enemy attack is shown before it lands, and your own choices never roll dice | Big attacks announced on the board, and a forecast that is a promise | Announcing everything: here only the big ones |
| **Fire Emblem Engage** | The right hit "breaks" a foe and stops her countering | Breaking a part spills her Charge, so she can't answer | The weapon triangle |
| **FTL** | Two ships shoot at each other's systems with too little power for everything | The bridge: aim at systems, never enough power | Real time |
| **Phantom Brigade** | Win without wrecking the machine and you salvage more of it | What you break, you can't take home | The simulation |
| **Final Fantasy Tactics** (the 2025 version) | A turn strip that shows where an action will put you, undo a move, fast-forward | All three | Long spell timers |

## 3. The campaign, as a loop

```mermaid
flowchart LR
  brief[Briefing: 30 seconds] --> squad[Her party's five]
  squad --> hangar[Hangar, if you want]
  hangar --> bridge[Bridge approach: 3 minutes, some missions]
  bridge --> drop[Choose where to land]
  drop --> fight[The mission: 8 to 12 minutes]
  fight --> debrief[Debrief: salvage, pay, moments]
  debrief --> ship[The ship: what the freed place gives]
  ship --> brief
```

| Step | What you do | What it decides |
|---|---|---|
| **Briefing** | Read one screen: the pack's line for it, the objective, and what it costs in Morale ([Operations](../operations.md#before-and-after)) | Who to bring: "two levels up", "a door that needs hacking" |
| **Squad** | Her party's five, or for a pair her party and then her sister party's; tap two to swap their seats ([Operations](../operations.md)). Nobody is ever too tired to go | Roles, partners, whose perks are lit |
| **Hangar** | Swap parts, or press **Ready** and go. Each of them starts in the rig she last went out in, kept by her soul id | How each of them plays |
| **Bridge approach** | Some missions start in space | What's missing from the board below |
| **Landing** | Drop five on the marked tiles; you see the whole board first. Every board has two landings, each a set of marked tiles: one a seat to start with, one more at each of the crew level's eight landing steps (section 10), and two more with the Flight deck (`landing.ts`) | Who reaches which side |
| **Mission** | The battle | |
| **Debrief** | Pick two parts from what you left whole, each one by itself. See what it paid into the ship's stores, and what happened that they'll talk about later | Next rigs, next scenes |
| **Ship** | A freed place sends something: a workshop, a gun, a flight deck | What you can order from the bridge |

**Three kinds of mission:**

| Kind | Length | What it is |
|---|---|---|
| **Short** | 2 to 5 minutes | One board, one clear job. The first fight is the shortest. A chapter's road is one, and contracts are these too: optional, repeatable, a new twist each time |
| **Standard** | 8 to 12 minutes | One board that changes halfway. A first-act chapter's objective, every people's lead fight among them |
| **Operation** | 18 to 25 minutes, with a stop between parts | A chapter from the second act on: its road, a bridge approach where a ship's over its objective, and its objective's one or two boards. Damage carries over, and you get one repair stop. Capitals, Heralds and Queens, and both of a pair's linked boards |

- **Every action saves.** Close the app mid-turn and come back to the same turn. The briefing's choices save as each is made:
  who's in which seat, where they land and which marked tile each is dropped on, and what the Hangar's put on them (`rpg/brief`), so closing the game there loses none of
  them ([#397](https://github.com/luismlorenzana/uma-cyberpunk/issues/397)).
- **No fight costs a day**, and no rig waits days for repairs. Between missions every limb mends free, and nothing's charged for a
  broken Core: what a fight pays and wears is the ship's stores' to settle, and they're measured over three months
  ([the ship](../ship.md#the-pace)).

### What carries

**An Operation is a chapter from the second act on** (`operationOf`): a capital's, a node's, the crossing and the expedition.
Its road, the sortie over its objective where there is one, and its objective's board or boards are one Operation, and
damage carries inside it (RG20). The first act's chapters are Standard missions, and nothing carries out of them.
[#322](https://github.com/luismlorenzana/uma-cyberpunk/issues/322) built it.

| From one of its boards to the next | |
|---|---|
| **A part that broke** | Comes in **cracked**, at half its full, by slot, whatever's fitted there now: it works, and it goes sooner |
| **A Core that broke** | She comes in on her feet, at half her Core |
| **Her Charge** | What she had left, never more than she'd have started with. Her first turn adds to it, as anybody's does |
| **Anything short of a break** | Mends. Only a break is worth carrying, and you can see one |

- **Who it carries for:** whoever fights again in the Operation. Her party fights the road and then the objective's first
  board, so what they broke on the road comes with them. On a pair's two linked boards nobody's on both, so the second five
  come in whole, and the first five's work reaches them as the linked board's own changes ([Operations](../operations.md)).
- **A road that's lost is fought again,** as any fight is, so only a won road's breaks go on. A board that's lost carries
  nothing, and whatever came into it, a stop's full Charge too, waits as it was for the next try
  ([#388](https://github.com/luismlorenzana/uma-cyberpunk/issues/388)). The save keeps them from the end of one board to the start
  of the next, and drops them as soon as a fight outside the Operation begins.
- **Why half, and not broken:** carrying every break as broken took too much. Of the roads a careful player won, a capital's
  Herald fell from 65 in 100 to 35; even at a quarter, an outer Queen fell from 66 to 37 and the gate from 85 to 38. At half,
  every objective measured stays at least half as winnable as fresh, and the stop's best choice gets it back to within ten
  points (below).

**One repair stop an Operation**, at a seam between its parts, taken on the next board's briefing. Once it's taken, at
either kind of seam, it's gone: a stop at every seam would make carrying damage cost nothing.

| The stop | Where | What it does |
|---|---|---|
| **The ship's** | Between the bridge and a board | The hull's mended, so no Order's lost to it, and the time it takes is spent, so the landing isn't early any more ([the bridge](../bridge.md#the-repair-stop)) |
| **The ground's: mend two parts** | Between two of its boards | Two cracked parts of your choice, whole again |
| **The ground's: stand someone up** | | Whoever's Core broke comes in with it whole |
| **The ground's: full Charge** | | Everybody goes into the next board with three, the most anybody holds |

**The simulator says so** (its `OP` mode: `OP=<road>,<objective>`). A careful player, a good choice 85 times in 100, 100 Operations
each; of the roads won, how often the objective's won. Act III and IV with a crew grown as far as those acts' tests have it
(level 12, rank 3 in every role):

| The road, then the objective | Roads won | Fresh | With what carried | Mend two | Stand one up | Full Charge |
|---|---|---|---|---|---|---|
| The roofs, then `capital-nacre` (no crew grown) | 78 | 51 | 36 | 30 | 43 | 36 |
| The sweep at Mark 3, then `queen-arclight-outer` | 91 | 60 | 53 | 48 | 53 | 51 |
| The relay at Mark 3, then the approach | 79 | 70 | 53 | 60 | 57 | 74 |
| The sweep at Mark 3, then the gate | 91 | 77 | 43 | 45 | 70 | 56 |

So which choice is best depends on the board and on who broke what: standing up the Deck at the gate, full Charge before the
approach. A test holds the capital's line in CI: what carried keeps it at least half as winnable, and the best choice within
a fifth of fresh.

### What the ship gains

| From a freed place | The ship gets | You feel it as |
|---|---|---|
| **A yard** | Workshop | The next Mark of parts (section 8) |
| **A clinic** | Med bay | The Order **Pull her out** |
| **A gun platform** | Battery | The Order **Strike from orbit** |
| **A flight field** | Flight deck | The Order **Drop a wall**, and two more marked tiles on every landing |
| **A power station** | Reactor | One more Power each round on the bridge |

**Which place gives which** ([#302](https://github.com/luismlorenzana/uma-cyberpunk/issues/302)): the canon doesn't say, so it's
the order they're freed in. Each capital freed sends the ship one room: the first the Battery, then the Med bay, the Flight deck, the
Workshop and the Reactor (`ROOMS_FREED`). There's no Uplink, and no swap mid-mission: the canon keeps the Captain at two Orders, and
the Flight deck's part in a fight is Drop a wall (section 12) and its landing tiles ([#396](https://github.com/luismlorenzana/uma-cyberpunk/issues/396)).
They're worked out from the story each time, so the save keeps nothing extra, and the ship's bridge lists them. The Workshop makes every
part of every rig a Mark better, up to the fourth; the Flight deck adds two marked tiles to each landing, so a seat can go on either
flank.

### Where they come down

**Every board has two landings** ([#396](https://github.com/luismlorenzana/uma-cyberpunk/issues/396), `landing.ts`). The first is where
the board starts the five; the second is the board's own other landing where it was made with one, and otherwise the first turned over to
the other flank, across the middle that doesn't run between them and their foes, each seat on the open tile nearest her mirrored one. The
briefing names each by its side and shows the whole board with the chosen landing's marked tiles lit.

| | Marked tiles on each landing |
|---|---|
| **At the first crew level** | Five: one a seat, where the landing starts her |
| **At each landing step of the crew level** | One more, eight in all by level 20: the open tile nearest the landing |
| **With the Flight deck** | Two more |

- **An open tile** is on the board, with nothing blocking it, no cover, nobody on it at the start, no cable or anything lying on it, and
  more than two tiles from any of them.
- **Each of the five is dropped on a marked tile,** never two on one; tap one of them on the board, then a marked tile, and tap another of
  yours to swap them. Whoever isn't moved comes down where the landing starts her. A drop off the marked tiles is refused by the rules.
- **The landing is kept with the fight** (its terms), so a saved fight plays back from where they came down.
- **The bands are measured with the five where the first landing starts them,** which is where every board started them before, so no
  band moved.

### When the ten go together

Act III sends ten. Ten turns before anything changes is too slow on a phone, and the old game's ten-seat battles averaged
35 player turns or more. So **the ten are two fives on two linked boards**: one five opens the way, the other goes in. What
the first five manage changes the second board: the gate is open or it isn't, the lights are out or they aren't. You always
play five.

## 4. A battle, moment by moment

### The turn

One at a time, in the order on the strip across the top. A turn is **move, act, face**, in two or three taps:

| You tap | What happens |
|---|---|
| **An enemy** | She walks to the best tile to hit from, as a ghost. The forecast opens on the enemy's body: which parts, how much, what breaks |
| **Another tile** | The ghost moves there, and the forecast changes with the side she's on |
| **Strike** | It happens exactly as shown. She ends facing whoever she hit; drag from her to turn her |

Just moving is a tile and **End turn**. Any move can be undone until you strike.

### No dice

**What the forecast shows is what happens.** No misses, no lucky crits. In the old game a 75% shot that missed wasted a tenth of the
mission, and a random limb can't be planned for. With five units and ten minutes, every turn has to count. Cover, height and
facing change how much a hit does, never whether it lands. The burst still plays out shot by shot, on the parts you were
told.

The seed decides nothing inside a fight: two seeds play the same. A contract's foes and salvage follow its twist, which is how often
it's been won, and the AI settles its ties by the order it weighs them in
([#399](https://github.com/luismlorenzana/uma-cyberpunk/issues/399)).

### Where you stand is what you hit

| You're on her… | You can hit | Damage | Her shield | Her counter |
|---|---|---|---|---|
| **Front** | Any part the weapon reaches | Full | Halves it | Yes |
| **Left or right** | That arm, and her Legs. Once that arm is broken: her Core | +25% | Only on the shield's own side | Yes |
| **Back** | Core and Legs | +50% | No | No |

So a fight has an order to it: come from the side to take the gun, then use the hole, or skip the arms and get behind her.

### What a break does

**Any broken part spills her Charge,** so she can't answer until she's earned it back. Then:

| Part | What changes |
|---|---|
| **Weapon arm** | That weapon is gone. If it was winding up a big attack, the attack is cancelled. That side of her Core is open |
| **Shield arm** | No Guard, no Cover. That side of her Core is open |
| **Legs** | She moves one tile, can't climb, and her turns come a quarter later |
| **Core** | **Rig Break.** She kneels |

Both sides play by this. When it's your Heroine's rifle arm, she fights on with what's left, and the way back is a Med.

**On paper:** a rifle does 10, and a crew arm has 12. From the front that's two shots. From the side it's 12 and one shot
breaks it. A guard's Core has 18: a blade from behind does 21.

### Height, cover and pushing

| Rule | |
|---|---|
| **Height** | Four levels. Each level above her is +25%, up to +50%; below her is −25%. Long weapons reach one tile further for each level |
| **Cover** | Real things: a crate, a low wall, a parked loader. A shot that crosses one does half. It breaks after 10 damage at the first Mark, and 12, 15 and 18 at the next three, as the Mark table goes (`COVER_HP`); a barrel or a pipe keeps its own. Two levels up, or the other side, and it doesn't help her. A hover never uses it |
| **Pushing** | Mauls, shields and blasts push. Off a ledge is 6 to the Legs for each level. Into someone, 4 to both |
| **Zones** | Walking next to a standing foe stops you. A Thruster can learn to ignore it |

### Charge: spend it or hold it

Three pips, one more each turn, shown on the ring at her feet, theirs too. **Hold:** a turn of moving or nothing at all earns one
extra; a turn that works a terminal, a job, a signature, a Collar or a barrel earns none, which is what the bands were measured with.
If she stayed where she was as well, her next turn comes a quarter sooner.

| Spend it on your turn | Or hold it for theirs (one pip each) |
|---|---|
| Her weapon's charged move (1) | **Counter:** hit back when she's hit from the front or side |
| Her role's action (1 to 3: Lock on a Herald is 3, as the Tech table has it) | **Cover:** step in front of the crewmate beside her, with a shield arm |
| Her signature (3) | **Crossfire:** join a crewmate's attack, on your turns too |

An empty ring means nobody answers. You can see that on every foe before you choose one.

### Crossfire

When one of yours attacks, up to two others join if they hold a Charge and can reach that enemy from where they stand. Each
hits **from her own side**, for half damage. So someone waiting behind a guard turns your frontal attack into a hit on the
Core. That one rule replaces the old game's two kinds of link. The forecast shows each joiner as a chip; tap one to keep her Charge.
**Partners** hit at full (section 10).

### Tech

A Deck's hacks work every time and cost Charge by rank. She needs no line of sight.

| Hack | Cost | Does |
|---|---|---|
| **Jam** | 1 | Spills a foe's Charge |
| **Lock** | 1 a guard, 2 a Lieutenant, 3 a Herald | One arm is off until her next turn: no shield, no answer, no joining in. A big attack held in it waits until she's had that turn. A Queen can't be locked |
| **Take over** | 1 | A machine is yours for its next turn; a turret, which can't walk, for the mission |
| **Terminals** | 1 | Doors, lifts, cranes, lights, airlocks. Anybody beside one can throw it; a Deck does it from where she is |

### Ground that changes

| Ground | Does | Comes from |
|---|---|---|
| **Oil** | Nothing, until it's lit | Barrels |
| **Fire** | 6 to the Legs of whoever ends there; spreads over all the oil at once; burns three rounds | Flamers, blasts, live wires on oil |
| **Water** | Puts fire out, carries current | Pipes, sprinklers, the sea |
| **Live** | 6 to the Core of whoever enters or ends there; runs through all the water and grating it touches | Cut cables, terminals |
| **Smoke** | Shots through it do half, and so do shots at whoever's in it. With cover as well it's still half. Clears after two rounds | Smoke, a drowned fire |
| **Vacuum** | On ships: an open airlock drags everyone in its line two tiles toward it | Airlock terminals |

**What sets it off:**

| Thing | What happens |
|---|---|
| **A barrel or a pipe** | It's cover that holds something. Strike it, or wear it down, and it runs out over its own tile and the four beside it |
| **A blast** | A shell, a scattergun's Blast or a big attack lights any oil it lands on, and wears barrels and pipes down as well, by its power. A scattergun's Blast lights the oil under her, and wears a barrel or a pipe beside her down by half its power, 4 (`BLAST_WEAR`): at its whole power a capital's barrel went at once, and Far Meridian's Herald with it, eight in eight for a careful player |
| **A cable** | Whoever throws it, it's live for a round. One that was cut before you came is live all the time. It only does something if there's water or grating beside it |

**What a terminal does,** once each:

| Terminal | Does |
|---|---|
| **Door** | Shut, it's a wall. Opened, it isn't there |
| **Lift** | Takes its tiles to another level, with whoever's on them |
| **Crane** | Drops its load: 14 to the Core of whoever's under it, and it stays wherever nobody was |
| **Lights** | Off for a round. No gun reaches past two tiles, theirs or yours |
| **Airlock** | Drags its whole line two tiles toward it, the nearest first. Anchors and heavy rigs stay put |

Some are theirs to throw as well, and a foe does it when it hurts you more than it hurts them: from the second act on, every terminal
on their half of the board, past the middle line between the five and them, is theirs too (`theirs`), except a terminal a Deck works for
the goal and a contract's. Today that's the gate's lights and the approach's cable; re-measured with them theirs, every board stayed in
its band, so none is kept the crew's (`ours`). Hovers feel none of the ground, an airlock's vacuum included; smoke is air, not ground, and
halves a shot at a hover as at anyone. The forecast paints the whole chain before you light it. Every board has at least one, and
it's there to be used on purpose, by both sides, except the opening and Shift change, which show only what they teach.

### Big attacks

Only big attacks are announced. The tiles are marked, the part that will fire glows, and it sits on the turn strip as its
own card. Three ways out: leave the tiles, break that part, or push her so it lands on her own side. Ordinary foes just act;
tap one to see how far she reaches and whom she'd go for.

## 5. The first five minutes

A new game has to give you a fight you could have lost by minute five, against a foe you can see
([the roadmap's bar](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md)). A normal mission
is far too long for that. Here you have **four moving turns**. A coordinated pair can win in two.
Holding in place brings a unit back sooner, but the deadline still fires if you keep waiting.

| By | Check from a new save |
|---|---|
| **2:00** | A choice answered in the scene |
| **5:00** | A win, with a loss possible on the same board |
| **8:00** | Her page |
| **20:00** | A calendar with something to do together today |

**It shows only what it teaches** ([#381](https://github.com/luismlorenzana/uma-cyberpunk/issues/381)): who to strike, and from where. So
the first fight keeps its objective, its count, which side you strike from and what breaks, and leaves out what later fights teach: the
answer line, the Charge small print on Hold, the number on a crewmate joining in, and the count's word once it's won. Its winning turn plays
its end as a tap would hurry it. On the golden pack, three runs from a new save each win it by minute 4.9 (it was 5.0 to 5.1), and no
wait of the game's runs over a reader's time by more than a third of a second on any step before it.

### The last lift

A freight lift is stuck halfway with people in it. A machine is turning its cannon on them. She has
pulled two rigs out of the cargo, a rifle and a blade, and the port's crane hand takes the second one. You're a voice in her
ear, a long way off.

| | |
|---|---|
| **The board** | 7 × 6, a ledge along the back. It all fits on the screen |
| **You want** | The cannon arm broken. The fight ends that second |
| **You lose** | If the count runs out: it fires after the second round, your fourth turn |
| **The machine** | Cannon arm 19, glowing. A plate covers its front, so hits from there do half. It never answers |
| **The soldier** | Core 18, each arm 8, Legs 10, one Charge, a gun and a shield. She's standing in your way |

**The two-turn route.** From (1, 3) break the guard's right arm. That stops the answer, draws the guard clear
and puts the rifle in range to join. The blade has seven movement points to go around the crate to (3, 1).
Select the objective to preview its exposed side. You can still change the tile, aim or hold a partner back.
The blade does 17 and the rifle joins for 2. Withhold that charge and the forecast leaves 2.
Taking out the guard first still works in four turns and can bring home a shield.

The hum stops, the cannon's card drops off the strip, and the lift starts to move. That's the best moment in the game, and
you've had it by minute five.

**It can be lost, and I checked.** Tests play this board on the real rules every time the code changes:

| Someone who… | |
|---|---|
| Only waits | Loses |
| Runs at the cannon | Loses |
| Shoots it from the front | Loses |
| Ignores the soldier | Loses |
| Taps at random | Almost never wins |
| Makes a good choice 7 turns in 10 | Wins about half the time, first try |
| Uses the flank and a join | Wins on turn two of four |

Use the shared phone clock from the title through the end of the fight. See [the opening](../story.md#phone-pace).
The short board is pinned in the save. Unversioned starts and unfinished saves keep the original six-turn board.

### How it teaches

1. **By showing.** The first tap on anyone draws the damage on her body. No pages, no pop-ups, nothing to dismiss.
2. **Nothing is locked.** You can do the wrong thing from the first turn. The forecast already told you it was a poor one.
3. **One short line on the radio** the first time something matters, eight words at most, and play never stops for it. The words
   are hers, from her story; a line of hers over eight words is skipped, and her next of that kind plays (`radio.ts`). When it has
   none for a moment, nobody speaks.
4. **A hint only if you need it.** After a poor turn, or once the obvious way has stopped winning, the tile that wins glows.
5. **Losing teaches Rewind.** The count runs out, the picture freezes, and you're offered the turn that mattered. The lift
   drops a floor and holds. Nobody's hurt. The game looks ahead every turn, so the one it offers can still be won, and if
   you slip too far she tells you before the cannon does.
6. **Two new words:** Core, written on her body, and Charge, the lights at her feet. Everything else waits.

It never plays twice, and it can be brought back: **Show the first fight's lesson**, on the Chapters screen once the first opening's
won, makes the next opening teach again, once ([#398](https://github.com/luismlorenzana/uma-cyberpunk/issues/398)). Settings is the
shared engine's sheet and takes no game's rows, so the switch sits on the game's own screen in the menu. Start another Heroine's opening
later and her fight has no lesson and a different set-up: **the last lift turned over** (`MIRRORED_LIFT`), the lift on the right and the
soldier's shield on her other arm, every tile, facing, arm and part left for right. The call: the smallest change that's another
set-up and keeps the two-turn answer, turned over (`opening.test.ts`). A lesson brought back plays on the board it teaches on.

**Any of the 200 can be first.** The rigs come out of the cargo, so her role doesn't matter yet; she gets her own when she's
aboard. The board is dressed for her home system: the port is lit as her home is (`lookOf`), and turned over with the lift when it is.
Every foe is a drawn figure, simple shapes at worst, never an empty ring.

### One new thing at a time

In the order play runs (RG27). Her opening is one fight, the last lift: the canon ends her Errand with it
(`games/cyberpunk/battle.md`, "The acts in Operations", and RG25). Operations open once her party's chat is done
(`pages/bonds.md`), so every fight after it is a chapter's, with all five: the strike, then the freed
([Operations](../operations.md#the-first-releases-boards)).

| | Length | What's new |
|---|---|---|
| **The last lift** | About 2 minutes | Sides, facing, Charge |
| **Debrief** | 20 seconds | What it paid, and what came home. On the two-turn route the soldier's still standing, so nothing's left whole to keep |
| **The Hangar** | 1 minute, at the sweep's briefing | The whole rig: five slots, and the Chip once it's open, and what they weigh against what each of them can carry. Whatever you kept from a fight is on the shelf, for whoever you give it to |
| **The sweep** | 8 to 12 minutes | All five, on three levels. **Spending** Charge on a charged move, Cover, and your two Orders. More of them by round three |
| **The dry lock** | 10 minutes | Holding something. Pushing, and a shot down a line. A board that changes |
| **The roofs** | 8 to 12 minutes | Reaching a place. A terminal that opens a door |
| **The cage car** | 8 to 12 minutes | Opening a Collar, and walking her out. The goal says how: from right behind her, two Charge |
| **The relay** | 8 to 12 minutes | The Deck's job: working a terminal while the others cover her |
| **A contract** | 5 minutes | Oil, water and live wires. What weight does. Once somebody's aboard |
| **The picket** | 3 minutes | The bridge, once a pair's aboard |

**Shift change and its bench aren't in a chapter.** They were written for a second fight inside her Errand, before the
canon gave the Errand one fight. Each lesson they held comes in the table above: the Hangar does the bench's job, the
sweep teaches the charged move and Cover, and the cage car is Shift change's platform at another hour, with all five, where
the Collar's first met. Shift change stays built and tested, as the cage car's first form and a board for the
section below's tests, and no chapter sends it.

### Shift change: the cage car's first form

A platform at two in the morning. Four guards, and a dockhand in a Collar who's being marched to a cage car. You have three,
because short missions before the Reunion don't need five (RG28). No chapter sends it (above): the cage car is this platform
with all five, and what follows still holds there.

| | |
|---|---|
| **The board** | 10 × 7. A ledge and a footbridge along the back, a crate, a drum, a container. Your skiff on the left, the car on the right |
| **You want** | Her Collar open, and her on the skiff |
| **You lose** | If she's marched into the car (four of her turns, and the arrows on the floor show each one), if she's hurt, or if all three of yours are down |
| **What changes** | In round three the next shift arrives: two more guards, from the car's end. You can't clear the platform, so you have to leave it |
| **Worth a detour** | A case on the ledge by the car, with a pair of runner Legs. Fetching it costs somebody two or three turns |

**What each part of it asks:**

| | The rule | The question |
|---|---|---|
| **The Collar** | It opens from right behind her, for two Charge and the whole turn. They come in with none, so somebody has to save | Who holds back, while the others do the work? |
| **The escort** | One guard stands where it opens, and won't leave | Break her gun arm first, and her Core is open from that side |
| **A charged move** | One Charge. **Pin** keeps a foe where she is for a turn. **Lunge** goes two tiles further, past anyone. **Hose** hits whoever's beside her too | Spend it now, or keep it for the Collar? |
| **Cover** | Whoever wears the shield arm steps in front of a crewmate beside her and takes it at half. One Charge. Nobody joins and nobody answers | Who stands next to whom? |
| **Walking her out** | Free, she carries nothing, moves three and is every guard's first choice | Who goes with her, and who stays to slow them? |

She never chooses while the Collar's on: she follows the arrows, strikes only what's straight in front of her, and stops
behind anyone in the way, theirs or yours. Her Core can't be your target, and nobody joins a strike on her.

**Tests play this one too,** with each of the three wearing the shield arm:

| Someone who… | |
|---|---|
| Only waits | Loses |
| Runs at her back and never fights | Loses |
| Fights whoever's nearest and forgets her | Loses |
| Taps at random | Never won in 60 tries |
| Makes a good choice 4 turns in 5 | Won 59 of 78, before taking any turn back. In 49 of them she walked to the skiff |
| Looks ahead | Wins in 11 turns, with all three standing |

Those wins took 15 of your turns on average, and an 11-turn one has about 40 seconds of animation in it. The rest is
you thinking, so 3 to 4 minutes is my estimate, not a measurement: nobody has timed a person yet.

### The dry lock: the strike's objective

A hauler against the quay with its gate down, and half a port trying to get aboard. All five of yours, a fight after the sweep,
where the five and the Orders were first.

| | |
|---|---|
| **The board** | 11 × 7. A quay on two levels along the back and the left, and the empty bottom of the lock. The gate is on the left |
| **You want** | The gate still standing after five rounds, when the hauler leaves |
| **You lose** | If the gate comes down, or all five of yours do |
| **The Lieutenant** | A cannon arm, aimed straight down the lock at the gate. It fires late in round three, and one hit is enough |
| **What changes** | In round three the water gate opens. The lock floods, and three boarders land behind you, beside the gate |
| **The ground** | A crane with a load over their lane, and a cable over the water. Each works once, for one Charge |

**There are four ways to beat the cannon, and that's the lesson:**

| | |
|---|---|
| **Break the arm** | From her cannon side. It takes 18 |
| **Shove her** | While she's aiming she doesn't walk or turn. A maul or a scattergun moves her off the row, and the line goes with her |
| **Say something** | "Hold that thought" buys a round. You've two Orders, and using both on it still isn't enough |
| **Drive her off** | At half her Core she breaks off and leaves, and takes the shot with her |

**What it asks, exactly** (the Orders came at the sweep, and are here for the cannon):

| Rule | |
|---|---|
| **Pushing** | A blast is one tile and a launch is two, straight away from whoever did it. Off a ledge is 6 to the Legs a level. Into somebody is 4 to both. A wall or a step up stops her |
| **A shot down a line** | Hits everyone on it at once, theirs and yours |
| **Orders** | Two, free, given with any of your turns. The strip shows what one would do, and you can take it back until she moves |
| **The cable** | 6 to the Core of everyone in the water, then of anyone who steps in it for a round. That includes yours |
| **The crane** | 14 to the Core of whoever's under it. Wherever nobody was, the load stays and closes the lane |

**Tests play it, as they do the others:**

| Someone who… | |
|---|---|
| Only waits, or only runs at the Lieutenant, or fights whoever's nearest | Loses |
| Only gives Orders | Loses |
| Taps at random | Won 1 of 160 |
| Makes a good choice 17 turns in 20 | Won 55 of 80, before taking any turn back |
| The same, and says "Hold that thought" in time | Won 60 of 80 |
| Looks ahead | Wins, in 22 of your turns |

That's with everybody in the rig she comes in, and it's the three in four I want from a careful player on Standard (section
14). Rewinds and hints aren't in those numbers. About 25 turns should be 8 to 10 minutes. That's an estimate.

**Where it sits in the story:** the strike's objective, her party's first chapter in Act I ([Operations](../operations.md)).
It was once the last beat of her Errand; the canon gives the Errand one fight, so her Errand ends at the last lift instead,
with her keeping the part and asking who you are, not asking to come aboard. The ship reaches her home at the end of Act I.
That night she calls back, and the Life track takes over. The crane hand is from her port, isn't one of her five, and stays
behind.

## 6. Missions that ask for something

**A mission has one objective, from the canon's seven** (`games/cyberpunk/battle.md`, "A mission"). Each is a goal the rules
know; [Operations](../operations.md#the-seven-objectives) has when each is won and lost, and the first release's boards. An
older list of six (Break, Hold, Rescue, Take, Cut, Cross) was written here before the canon's, and is gone: Take and Cut were
never built, and the rest are the canon's under its own names.

| The canon's objective | Goal | What you want | What changes halfway |
|---|---|---|---|
| **Defeat all** | `clear` | Nobody of theirs left standing, and nobody still coming | More of them arrive by round three |
| **Defeat the leader** | `beat` | She kneels, or leaves | Her big attack, and her way at half Core |
| **Free the leader** | `rescue` | Her Collar open, from right behind her, and her walked out | Her guards turn from you to her, and the next shift arrives |
| **Reach** | `reach` | One of yours on the place, with nobody of theirs beside her | A terminal opens the short way |
| **Hold** | `hold` | It's still standing when the count ends | A second way in opens |
| **Escort** | `escort` | She gets to the way out, unhurt | She only walks, and she's every foe's first choice |
| **Hack** | `hack` | The terminal worked enough times, by a Deck beside it | Whoever's working it is who they go for |

Her opening's goal is the eighth, and only hers: `cancel`, break one part before the count lands. It's a short fight's
shape (section 5), not a mission's objective.

**Six rules every mission passes before it ships,** checked by tests:

1. A squad that only waits loses.
2. A squad that only runs at the goal loses.
3. At least a quarter of the board is off the ground floor, over two levels or more.
4. There's one piece of ground worth using.
5. Something changes by round three.
6. There's a second thing worth wanting: a crate, a cable to save, a guard to leave whole. Missing it costs nothing but itself.

**Boards:** made by hand, and used many ways (other side, other hour, other job, another trick), instead of 172 thin ones. Boards
are built like a stage, high at the back and low at the front, so nobody hides behind a wall. It's 65 boards on 35 maps: 22 maps carry
one board each, and the rest two to five (`boards.test.ts`). Each is dressed as the place it's fought in, a system's home, capital,
Reach or node, or the Concord, but for the three opening boards, which build their own scenes
([Every place as itself](../foes.md#every-place-as-itself)).

### Twists

**Every party meets a shared board its own way** ([#324](https://github.com/luismlorenzana/uma-cyberpunk/issues/324)). All forty
parties fight the first act's boards, and the twenty pairs share the third act's. A wave is ten parties, one sister pair from every
system (the canon's `games/cyberpunk/index.md`, "Four waves"), so a twist goes two ways, and no two parties of a wave meet a board the
same way:

| By | The twist |
|---|---|
| **The system it's fought in** | Three tiles of that place's trouble between the two sides, on the ground, where nobody starts or stands beside and nothing's used: water at `nacre`, fire at `cindervale`, smoke at `far-meridian`, oil at `virelai`. The first release's system, `arclight`, has the board as it was built |
| **Which party of its sister pair** | The second party, the one whose number is the higher, meets the arrivals from the other side: each on its own row, mirrored, as high as before. Where they came in pairs, the one who came first now comes from the other side. On a board where none of them can, they come half a round sooner |

- **Only a party's and a pair's chapters are twisted** (`twistable`): a home's and the game's own are fought once a game, on their own
  boards. A pair's chapter is twisted by its system alone, since one pair of a wave is from each.
- **Fire keeps two tiles from anything holding oil.** Beside the sweep's barrel it turned the board into a fuse, and the board fell from
  29 won in 40 to 20.
- **Water's as it is,** and changes the fight only where a board has current or fire. Live from the start, or with a junction to throw,
  it swung boards out of their band both ways: the sweep to 13 in 40, the approach to 39.
- **It's in the fight's terms,** so a replay is exact, and the save keeps it with the fight.

**The bands hold.** The careful player, a good choice 85 times in 100, 40 fights each; the third act's with a crew at level 12, rank 3,
and the far side with the gate's lock worked, as their own tests have it. Every board stays between a half and nine in ten, as its own
test asks:

| Board | As built | Second party | Water | Fire | Smoke | Oil |
|---|---|---|---|---|---|---|
| The sweep | 29 | 30 | 29 | 28 | 28 | 29 |
| The dry lock | 26 | 34 | 26 | 26 | 26 | 26 |
| The roofs | 31 | 34 | 31 | 32 | 33 | 31 |
| The cage car | 30 | 30 | 30 | 29 | 30 | 30 |
| The relay | 32 | 34 | 32 | 32 | 32 | 31 |
| The challenge | 28 | 29 | 28 | 28 | 29 | 28 |
| The last way | 27 | 27 | 27 | 32 | 34 | 26 |
| The sweep at Mark 3 | 35 | 35 | 35 | 35 | 35 | 35 |
| The gate | 29 | 33 | 29 | 31 | 34 | 30 |
| The far side | 37 | 37 | 37 | 34 | 35 | 36 |
| The relay at Mark 3 | 31 | 35 | 31 | 31 | 32 | 31 |
| The approach | 34 | 34 | 34 | 33 | 34 | 34 |
| The conductor | 28 | 29 | 28 | 31 | 26 | 28 |

The second party's arrivals make the dry lock, the gate and the third act's relay a little easier, and smoke the last way: in band, and
noted for the day people play it. A test in CI plays each of the first act's boards as a whole wave meets it, all ten twists.

### Each wave

**Each of the four waves meets a board its own way** ([#356](https://github.com/luismlorenzana/uma-cyberpunk/issues/356)). A twist
reads the system and which of its sister pair the party is, so the ten parties of a wave meet a board ten ways; and the canon has four
waves, so a system's party in the second, third or fourth used to meet each board exactly as the first did. Now the twist reads its wave
too (`waveOf`, ten parties a wave; a pair's chapter reads its parties'), and each wave adds one thing:

| Wave | Parties | It adds |
|---|---|---|
| **The first** | 1 to 10 | Nothing: the twist as it is |
| **The second** | 11 to 20 | The arrivals come half a round sooner (`WAVE_SOONER`), never before the fight starts. Every shared board has arrivals |
| **The third** | 21 to 30 | The system's trouble twice over: six tiles of it, the next three nearest the middle as well. At `arclight`, which has none, the second wave's addition |
| **The fourth** | 31 to 40 | The second's and the third's |

- **A whole round sooner was too much:** it took the dry lock to 17 in 40 and the sweep to 24. Half a round keeps every board in band.
- **The trouble was to be mirrored** onto the other half, but on the sweep no mirrored tile was free; the next nearest the middle always is.
- **It's in the fight's terms,** like the twist, so a replay is exact.

**The bands hold.** The careful player, a good choice 85 times in 100, meeting each board as a whole wave does: its ten twists, four
fights each, 40 a board and wave; the third act's with a crew at level 12, rank 3, and the far side with the gate's lock worked. Won, of
40:

| Board | The first wave | The second | The third | The fourth |
|---|---|---|---|---|
| The sweep | 32 | 24 | 29 | 24 |
| The dry lock | 29 | 29 | 29 | 29 |
| The roofs | 36 | 34 | 36 | 35 |
| The cage car | 29 | 31 | 32 | 31 |
| The relay | 30 | 32 | 30 | 33 |
| The challenge | 29 | 22 | 28 | 22 |
| The last way | 25 | 26 | 27 | 27 |
| The sweep at Mark 3 | 36 | 35 | 37 | 35 |
| The gate | 33 | 30 | 34 | 29 |
| The far side | 39 | 33 | 33 | 31 |
| The relay at Mark 3 | 33 | 27 | 31 | 27 |
| The approach | 34 | 36 | 35 | 36 |
| The conductor | 30 | 28 | 31 | 27 |

The second wave's arrivals make the sweep and the challenge harder (24 and 22 in 40), and the far side, easiest of all as built, comes
down towards the rest. A test in CI plays each of the first act's boards as the third and fourth waves meet it, the forty fights each
above, between 45 and 97 in 100 as the twists' own test asks.

## 7. Who you fight

Each rank asks a different question. **[Who you fight](../foes.md) has the numbers,** each people's way and what becomes
of them.

| Rank | How she fights | What you learn to do |
|---|---|---|
| **Mutes** (machines) | Each runs one order you can read off it: guard this, march there, shoot the nearest. Never hold Charge, never answer | Use them: walk them into things, take them over |
| **The Chorus** (soldiers) | Together. While their **lead voice** stands, those near each other earn an extra Charge, so they answer more | Find the lead voice. Break any part of her and they all spill their Charge |
| **Lieutenant** | One big attack with a countdown, in one arm. At half Core she breaks off and leaves | Break the arm in time. **She remembers which one:** in Act III she comes back with that part rebuilt heavier, and another one lighter |
| **Herald** | Conducts: every other turn one of the Chorus moves again. At half Core she drops her armour and gets fast | Cut her off from them, then change your plan |
| **Queen** | Her rig is part of the board, two or three tiles wide. Arms and Legs are places to climb and stand on; the Core is up there | Take the board from her a piece at a time. She comes apart into light |
| **The Collared** | A person, made to fight. She goes where the Collar takes her, and you can see where. Her Core can't be your target | Get behind her with two Charge saved, open the Collar, walk her out |

**Ten peoples, ten habits.** Each of the enemy's peoples brings one habit to every one of her units, so a system feels like
itself. The canon's `games/cyberpunk/foes.md` settles nine: packs of three · floods the floor · burns it · leaves a decoy · picks
one of you to duel · charges in a line and freezes it · can't be seen until she hits · shrugs off her first break · shuts
every way out but one. The tenth the book set ([who you fight](../foes.md)): she comes in on the flank you aren't watching.

**The AI** keeps the old game's scorer: she rates every sensible turn with the forecast's own numbers. New: each rank and habit
weighs things its own way, and none of them knows anything you don't.

## 8. Building a rig

The old game's nine slots and "best for her role" button meant nobody needed to open the Hangar. The new rig has **six slots, and an
arm is its weapon**: break the arm, lose the gun, no explanation needed.

| Slot | Choices, to start | The trade |
|---|---|---|
| **Left arm, right arm** | Rifle, machine gun, scattergun, blade, maul, flamer, shield; a lance takes both | What you hit, how far, and what's lost with that side |
| **Core** | Frame, light, plated, reactor | Health against weight. The reactor starts with a Charge and is the weakest |
| **Legs** | Walkers, runners, anchors, hovers | Runners are fast and thin. Anchors can't be pushed and shoot a tile further. Hovers ignore the ground and can't use cover |
| **Back unit** | Bulwark, Thruster, Launcher, Deck, Med | **This is her job** |
| **Chip** | One learned skill from another job, one that isn't her role (section 10) | It weighs nothing |

**Every arm hits differently:**

| Arm | Range | What it hits | Power | Charged move |
|---|---|---|---|---|
| **Rifle** | 2–4 | One part you choose, of those she's showing | 10 | **Pin:** she can't move next turn |
| **Machine gun** | 1–3 | Every part she's showing | 5 each | **Hose:** a second target beside her |
| **Scattergun** | 1–2 | Two parts next to each other | 8 each | **Blast:** pushes her one tile |
| **Blade** | 1 | One part you choose | 14 | **Lunge:** two tiles in a line first |
| **Maul** | 1 | Legs or Core | 12 | **Launch:** pushes her two tiles |
| **Flamer** | 1–2, a cone: the tile in front and the three beyond | Everyone's Legs, yours too, and it lights the ground. Nobody can step in front of it | 6 | **Sweep:** eight tiles, not four |
| **Lance** (both arms) | 1–2, along a row | One part each on two foes. Either arm breaking ends it | 16 | **Run through:** ends behind them, if there's room, so neither can answer |
| **Shield** | – | Halves hits from the front and its own side, and can Cover | – | **Bash:** pushes one tile. It's an act of its own |
| **Launcher** (back) | 3–6, over walls | Core and Legs on five tiles | 6 each | Three shots a mission, one Charge each |

**Weight is the real choice.** Every part has a weight, and she carries what her Power allows. What's left over decides how
she moves:

| Class | Of what she can carry | She gets | She pays |
|---|---|---|---|
| **Light** | Up to 60% | Turns come sooner, +1 Move, climbs two levels | Thin parts |
| **Medium** | Up to 85% | – | – |
| **Heavy** | Up to 100% | Can't be pushed, her Cover costs nothing once a round | Turns come later, −1 Move |

**The parts,** and what they weigh. She carries 15, a little more as the crew's level goes up (section 10), and more or less by her
Power. The Hangar weighs each rig against her own carry, as the fight does, so it never lets her take what the fight would refuse.

| Slot | Parts, with their weight |
|---|---|
| **Arms** | Blade 2 · rifle, machine gun, scattergun, shield 3 · maul, flamer, lance 4 |
| **Core** | Light 2 (24) · frame 3 (30) · reactor 4 (22, and a Charge) · plated 5 (40). In brackets, what it takes |
| **Legs** | Walkers 2 · runners 2 · hovers 3 · anchors 4 |
| **Back** | Thruster, Deck, Med 2 · Bulwark 3 · Launcher 4 |

There's only so many of each. Give somebody a part that's on somebody else and they swap. The runners from Shift change and
the arms you leave whole turn up on the shelf.

**What the unit on her back does in a fight:**

| Back unit | Job | Charge |
|---|---|---|
| **Bulwark** | Puts a wall on a tile beside her. It halves what crosses it, for 10 | 1 |
| **Thruster** | Climbs or drops three levels in a step | – |
| **Launcher** | Three shells a mission: Core and Legs, on five tiles, over anything, yours too | 1 |
| **Deck** | Spills a foe's Charge from four tiles off, and throws switches from there | 1 |
| **Med** | Mends 10 on a part of whoever's beside her, even a broken one; or stands somebody up at a quarter | 1, or 2 |

**The flamer and the lance** came later, measured the same way over 120 fights each. As the five come it's 63%. A flamer on one of them
wins 55% to 68%, and a lance 53% to 68%, but for one: take the blade off whoever leaps, and it's 23% and 35%. All
flamers win one in ten, because nothing they do stops a cannon.

**No rig is the answer.** I had the game's own player fight the dry lock 200 times in each of 21 set-ups, making a good
choice three turns in four. They won between 61% and 79% of the time, and 68% as they come. All light Cores won most, but
left 1.7 of the five kneeling instead of 1; a shield on Paper Static did as well without that. Two hundred fights can still
be off by six points or so.

**Three swaps, three different Heroines:**

| Same woman, one part | Before | After |
|---|---|---|
| Runners for anchors | A rifle that circles to the open side | A perch: she climbs once and covers half the board |
| Shield arm for a second gun | Holds a doorway and saves someone | Two weapons, and nobody beside her is safe |
| Thruster for a Deck | Jumps the wall and lands behind them | Opens the wall's door and turns its gun round |

**Salvage: what you break, you can't take home.** After a mission you keep two parts from the foes you brought down, out of
the parts still whole, each one by itself: two rifles left whole are two to choose from. A Lieutenant's arm is one of a kind. So "break the cannon now" and "get behind her and keep the
cannon" are both right, on different days. When more than two are left whole, the debrief lists them and you choose the two;
the first two are chosen for you until you change them, so closing the game there loses nothing. Whatever was fetched on the
board, the second thing worth wanting (RG9), comes home besides. Until 30 December every whole arm came home by itself, and
there was nothing to choose ([#322](https://github.com/luismlorenzana/uma-cyberpunk/issues/322)).

**Two things to count:** credits and parts. Parts come in four **Marks**, one an act, each about a fifth stronger: 1, 1.2, 1.45
and 1.75 times the first, in what they take and how hard they hit. Foes follow the same table, and so does whatever falls,
burns or blows up, so a fight is as many hits long as it was and numbers stay small enough to add up in your head.

## 9. Two hundred Heroines, none of them the same

No hand-made kits. Each one is five short facts in data, and the rules do the rest:

| Fact | From | Choices |
|---|---|---|
| **Her role** | The party register, 40 of each. She can learn others | 5 |
| **Her stats** | Speed, Stamina, Power, Guts, Wit, from 1 to 5. Fifteen between them for everybody, with one above the rest and one below | Many |
| **Her habit** | One passive, about how she likes to fight | 20 |
| **Her signature** | A **shape** and a **twist**, with her name for it, her colour and her art | 10 × 10 |
| **Her people** | Her party, her sister party, her ties | Hers |

| The five stats | The one thing each does | A point either side of 3 | At 5 |
|---|---|---|---|
| **Speed** | How soon her turn comes round | 4% | |
| **Stamina** | How much every part can take | 6% | |
| **Power** | How much she can carry | 1 | |
| **Guts** | What she takes when she Covers | 10% | She survives one Core break with 1 left |
| **Wit** | How far her hacks reach | A tile | She starts with two Charge |

Whoever can't carry what a seat comes in gets the nearest rig she can: a lighter Core first, then walkers, then one arm fewer.

**Signatures** cost three Charge, so about two a mission. "Line, then delay" is a shot through a row of foes that pushes
their turns back. "Swap, then shelter" trades places with someone in trouble and leaves a wall behind.

| Shapes | Twists |
|---|---|
| Line · cone · ring around her · leap · throw · swap places · pull · push · mark · field | Harder on arms · harder on Legs · ignores shield and cover · spills Charge · burns · soaks · she acts sooner · they act later · leaves cover · mends a crewmate |

**All 100 play,** and a test plays every one.

| Shape | What it does | | Twist | What it adds |
|---|---|---|---|---|
| **Line** | 18 to everyone in a row of six tiles | | **They act later** | Half a round later |
| **Leap** | Lands beside a foe up to five tiles off, over anything, for 20 | | **Harder on arms** | Half as much again if it hits an arm. The other shapes: 9 to each arm |
| **Swap** | Changes places with a crewmate up to five tiles off | | **Shelter** | Leaves a wall between them and the nearest foe |
| **Mark** | One foe takes half as much again from everyone, for a round | | **Spills Charge** | Empties theirs, so they can't answer |
| **Field** | Everyone in nine tiles, centred up to three away | | **Mends** | 10 on every damaged part |
| **Cone** | 16 to everyone in the eight tiles in front | | **Harder on Legs** | Half as much again if it hits the Legs, and it goes for them. The other shapes: 9 to them |
| **Ring** | 16 to everyone round her, corners too | | **Bare** | No shield, cover or smoke is any use to them for a round, starting with this |
| **Throw** | Somebody beside her, onto any free tile within three: 14 to the Legs, and 6 more a level | | **Burns** | The floor under them is on fire |
| **Pull** | Somebody straight ahead, up to five tiles off, to right in front of her with her back turned: 14 to the Legs | | **Soaks** | Water runs out all round them, and they can't move next turn |
| **Push** | 12 to somebody beside her, and three tiles away | | **She acts sooner** | Half a round sooner |

- It takes the whole turn, but she can move first. All three pips go, so she can't answer until she's charged again.
- A twist with nobody to land on lands on whoever's beside her, or beside whoever she did it with. So a Swap that spills
  Charge empties the foes at both ends, and no pair is a dud.
- **Its button is a band over her card,** with her name for it, and it's only there when she's full. Tapping it lights who it
  can reach. The panel says what will happen to whom, from the turn itself, like every forecast. If nothing she could point it
  at would do anything, the band is dim and says why, and an aim that would waste it can't be picked.
- **Then its moment:** one second of her across the whole screen, in her colour. Nothing else in a fight does that.

**Are they worth three Charge?** For somebody who thinks ahead, yes: over 48 fights at the dry lock, that player won 92% with
them and 77% without, with half as many of the crew kneeling. For a player who only looks at this turn it's 69% either way,
because three small moves are worth about as much. That's the trade I want. Those players hardly ever choose Last call or Got
your number, and never try Behind me, so what those three are worth is for a person to say.

**Habits,** four of each kind:

| Moving | Hitting | Holding | Timing | Ground |
|---|---|---|---|---|
| +1 Move on her first turn | More from above | One free Cover | A Wait brings her back even sooner | Fire doesn't touch her |
| +1 Move starting beside a crewmate | More on a foe who hasn't moved | Counters from behind too | Acts sooner after a break | Shoots through smoke |
| Climbs one level more | More for each crewmate beside the target | Starts with one more Charge | Acts first in round one | Live floors charge her |
| +2 Move under half Core | More on an unhurt part | Keeps her Charge when a part breaks | Acts next when her partner kneels | Doors and lifts cost nothing |

**What each habit is worth.** At the dry lock, one of the five with any of them wins between 59% and 72% of the time, for the player
who's right three turns in four. With none it's 62%. Acting sooner after a break is the best of them, on whoever has the
blade. One reads badly: if all five start with a Charge more, that player spends it early and wins less.

| Habit | Exactly |
|---|---|
| More from above, on a foe who hasn't moved, on an unhurt part | 15%, 20%, 20% |
| More for each crewmate beside the target | 10% each |
| A Wait brings her back even sooner | In 60% of her usual time, where everybody else takes 75% |
| Acts sooner after a break | A fifth of a round |
| One free Cover | Once a mission |
| Live floors charge her | A Charge, and no harm |

**The rules that keep them apart,** checked over all 200 by `checkCast`: no two share both a signature and a habit, and the five
in a party have five different shapes. It also checks everybody's stats, that there are 40 of each role, and that a party is five.
**Her page says how she fights** ([#428](https://github.com/luismlorenzana/uma-cyberpunk/issues/428), `HowSheFights.tsx`): a tab on her
page, beside her dates, with her sheet as the fight reads it once it's checked. It shows her role and what her unit does, the rank she's
reached in her own job, her five stats and what each does, her habit, and her signature by its name, its shape and its twist. A party
whose sheets the check takes out shows that she fights in her seat's own rig until her sheet is ready.

**No sheet reaches a fight unchecked** ([#409](https://github.com/luismlorenzana/uma-cyberpunk/issues/409), `checkedCast` in
`apps/web/src/battle/going.ts`): the game runs it over the pack's sheets once a library, logs every rule a sheet breaks, and a party with a
sheet at fault, or two of its five on one shape, fights on its seats' own sheets. A party still short of sheets isn't at fault (whoever
has none fights on her seat's own anyway), and the cast's roles belong to no party, so neither takes anybody out. The call: never block
the live game on a pack's fault. Before a release, the pack build runs the same check
([uma-platform #540](https://github.com/luismlorenzana/uma-platform/issues/540), on #276's packs). The question I'd test it with: *would you bring her instead of someone else with her role, and
can you say why in one sentence?*

## 10. Levels, jobs and partners

| Grows | Whose | How | What it gives |
|---|---|---|---|
| **Crew level**, 1–20 | Everyone's at once | Story missions won, one each: a chapter's fight, never a contract, which can be taken again and again, and never a sortie | Mostly room: a marked landing tile eight times (section 3, "Where they come down"), one more of every kind of spare on the Hangar's shelf five times (levels 3, 6, 11, 13 and 18), one more to carry four times. Rarely health: 1 on every part, twice. New Orders come from the ship (section 12) |
| **Job rank**, 1–5 | Hers, in each job | Going on missions in it, won or lost: 3, 7, 12 and 18 of them. Her own job goes half as fast again, and those on the ship earn half: each of a sortie's four, half a mission in her own job | One skill a rank |
| **Partner rank**, 0–3 | A pair's | Going on missions together: 2, 6 and 12 of them | 1: Crossfire for each other at full · 2: once a mission, a free Cover · 3: a pair move of their own |

**One crew level, because there are 200 of them.** A favourite you meet in Act III fights beside the first five that same
day, and her job ranks start at a floor that rises with the acts: 1, 1, 2, then 3. Nobody grinds and nobody's left behind.

**Jobs are the Back unit.** Any Heroine can wear any of them. Her story role is where she's quickest to learn.

| Rank | Bulwark | Thruster | Launcher | Deck | Med |
|---|---|---|---|---|---|
| **1** | **Wall:** put up cover beside her | **Jump:** over anything, three levels | **Watch:** the first to enter her cone is hit | **Jam** and terminals | **Mend:** 10 on a part |
| **2** | Covers from two tiles away | Ignores zones | One tile further if she didn't move | **Lock** | **Raise:** stand someone up |
| **3** | Bash costs nothing | Harder for each level she drops | Her rifle goes through to the next | **Take over** | Moves two after a Mend |
| **4** | Can't be flanked if she didn't move | Moves two after a break | More from height | Two tiles further | Gives a Charge |
| **5** | **Not today:** takes a crewmate's Rig Break on herself | **Drop in:** lands behind anyone she can see | **Call it:** any part, from any side | **Blackout:** no foe answers for a round | **Field bay:** mends whoever ends beside her |

**Where a skill needed a number,** this is it:

| Skill | Exactly |
|---|---|
| **Covers from two tiles away** | Only for a blow that would break something. Covering everything from there got her broken first, and the crew won less with it than without |
| **Can't be flanked** | From either side she's hit as if from the front, shield and all, until she moves. From behind she's still open |
| **Not today** | Once a mission, from anywhere: the blow lands on her own Core |
| **Harder for each level she drops** | A quarter a level, on the strike she makes that turn |
| **Moves two after a break, or a Mend** | Two more tiles, once she's done it |
| **Drop in** | One Charge, up to six tiles, and she can still strike. Not at somebody hidden in smoke |
| **Watch** | One Charge and the turn. It covers what's in front of her, as far as her gun reaches, until her next turn, for one shot. If that takes the arm somebody was about to strike with, or spills the Charge she needed, all she's done is walk |
| **Her rifle goes through** | To the next foe behind, two tiles on at most |
| **More from height** | 40% a level, up to 80% |
| **Call it** | One Charge, on top of the shot |
| **Blackout** | Two Charge. Nobody of theirs answers, joins or Covers |
| **Gives a Charge** | To whoever she's just mended or stood up |
| **Field bay** | 5 on the worst part of whoever ends her turn beside her |

**What ranks are worth:** at the dry lock, the player who's right three turns in four wins 49% with everybody at rank 1 and 82% at
rank 5. The first rank doesn't have Raise yet, which is most of what rank 2 adds.

**A pair move** is both of them at once, from where they stand, on the same part of one foe. Each hits half as hard again,
nobody Covers her and nobody answers. It takes a Charge each, once a mission.

Partner rank counts missions, nothing else. It never moves a romance tier, and a tier never moves it.

**How it's kept, and how it reaches a fight** ([#301](https://github.com/luismlorenzana/uma-cyberpunk/issues/301)). The save keeps only
counts (`crew` in `rpg`, `crewbook.ts`): story missions won, each Heroine's missions in each job, each pair's missions together, the
pairs who've made their move, and the skill in each one's Chip. Every story fight is built from them as it begins:

| | From | In the fight |
|---|---|---|
| **Crew level** | One a story mission won | Everyone's, with what each level gives |
| **Her ranks** | Her missions in each job, with the act's floor under them | The skills of the job on her back, as far as she's got |
| **The job she practises** | The seat she fights in: its rig's back unit | A mission there, won or lost; half as much again in her own role |
| **Partners** | Missions with each of the others going | Crossfire at full, the free Cover, the pair move, by rank |
| **Her sheet** | The pack's `sheet/<soul id>`: her role, stats, habit and signature | Her speed, how much her parts take, what she carries, her habit and her own signature. Whoever has none fights on the seat's own |
| **The Chip** | Opens once she has a second rank in a job that isn't her role, with the act's floor under her ranks; she picks one skill she's learned in a job that isn't her role, in the Hangar. The Hangar offers exactly what the save takes (`chipsFor`, `canChip`) | That skill, wherever the rigs can change |

The briefing shows the crew's level and each Heroine's habit. All of it survives a reload, because it's counts.

## 11. What a bond does here

The Life track owns the tier, the bar and whether a perk is lit: Friend above 0, Trusted above 25, Dating above 50, True Love
above 75, the same in all three games. This is what each does in a battle, once a mission unless it says otherwise:

| Tier | Perk | In the battle |
|---|---|---|
| **Friend** | **Got you** | She takes the blow that would have broken the Core of the crewmate beside her, no Charge and no shield needed. And she follows up on a crewmate's hit: she joins it for nothing, with no Charge, whether or not she'd join otherwise, from wherever she can reach. Each once a mission |
| **Trusted** | **Your turn** | At the end of her turn she picks who goes next, wherever that woman was on the strip |
| **Dating** | **In step** | While it's lit, all mission: she starts with one more Charge, and each part takes 2 more |
| **True Love** | **Resonance** | You call her name, and it's one of your two Orders. She acts now with full Charge, and everyone in reach joins her, partners or not, whatever Charge they have left |

**Friend has both halves of the canon's** (`games/cyberpunk/power.md`: she follows up on a friend's hit, or covers someone
about to fall). Only the cover played until 30 December. The follow-up is a join, so it's on the forecast before you commit,
it keeps the join's rules (nobody joins a strike that's already broken something, or one on somebody being made to do it), and
it doesn't spend the cover: each is once a mission. Measured with all five Friend, 100 fights each, a player who chooses well
85 times in 100, before and after: the sweep 74 to 80 won, the dry lock 70 to 67, the cage car 81 to 85. A small lift, inside
the three in four a careful player should win (section 14), and Friend is the first tier, so nearly every crew has it lit.

**Morale** is her bar. The briefing says what the mission will cost by its kind (section 3): 10 for a short one (a chapter's road, a
contract), 15 for a standard one (a first-act objective), and 25 for each board of an Operation's objective, the same win or lose
([#394](https://github.com/luismlorenzana/uma-cyberpunk/issues/394), `kinds.test.ts`). It comes off afterwards, so what you see at the briefing is what you fight with, and no perk goes out
mid-battle. Resonance costs 20 more, and the button says so. With no Morale she fights at her base, never below it. A chapter's
road and objective together cost a first-act five 25 each and an Operation's 35, the finales' too; on a pair's two linked boards the
first five pay 35 and the second five 25. It refills at this game's own pace, passed to Life:
a talk 5, a meal 10, supper 15, a hand 15, ashore 30, and her night to full ([Morale aboard](../life.md#morale-aboard),
[#325](https://github.com/luismlorenzana/uma-cyberpunk/issues/325)).

**The battle never works a bond out.** It reads which perks are lit from uma-engine's `BondView`
([the shared contract](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/contracts.md)), and plays through
its `prepare`, `step` and `result` (`contract.ts`).

**One to watch when people play:** with "In step" on all five, foes have 13% less Core left after a round at the dry lock, and
after three rounds the crew has 16% more of theirs. Yet the simulator's players win it no more often. They spend the Charge going
forward, and the boarders get the gate. If people do the same, the perk wants another shape.

**What we hand back** is the contract's `BattleReport`. A moment says what kind it was, who did it (`by`) and for `whom` or
against which `foe`; never a line. Life turns them into scenes:

| `kind` | When |
|---|---|
| `covered` | She took a hit that would have broken someone |
| `carried` · `raised` | She walked someone out, or stood them up |
| `last-standing` | The other four were kneeling and she finished it |
| `disarmed` | She broke a big attack with a turn to spare: a turn's time, 100, or more still on its countdown (`SPARE_TURN`); breaking it on its last tick is no moment |
| `knelt` | Her rig broke, and who was closest |
| `resonance` | You called her name |
| `first-pair` | Their first pair move |
| `opened` | She opened a Collar, from behind ([#406](https://github.com/luismlorenzana/uma-cyberpunk/issues/406)) |
| `signature` | She used her signature |

## 12. Your part: the Captain's Orders

You're a voice first and a bridge later, never on the field. You have **two Orders a mission,** every mission, contracts too
(`kinds.test.ts`), given on any of your turns, free. Until the ship reaches her at the end of Act I, you have the two that need only a voice:

| Order | From | Does |
|---|---|---|
| **Go now** | Your voice, from the start | Someone's next turn comes at once |
| **Hold that thought** | Your voice, from the start | A big attack's countdown is a round longer |
| **Strike from orbit** | Battery | Marks nine tiles; 14 to the Core a round later, on anyone |
| **Drop a wall** | Flight deck | Cover on three clear tiles in a row. It's there before whoever's turn it is moves |
| **Pull her out** | Med bay | Someone kneeling stands at a quarter, beside your landing |
| **Call her name** | Her True Love | Resonance |

## 13. The bridge

**The enemy ship is a rig, side on, with parts you already understand.** Rounds, not clocks: they show what they'll do, you
give orders, it all plays out in one five-second shot. Five rounds, about three minutes. **The picket is playable.**

| | |
|---|---|
| **Your ship** | Three sides, each with its own shield (10) and a station behind it. A hull (36). Engineering sits in the middle |
| **Power** | Five a round. It's never enough |
| **Their ship** | Bow guns 18, stern guns 15, hangar 18, relay 12, engines 18 |
| **Their plan** | The bow guns hit the side you show, the stern guns the next one round. In rounds one and three the hangar sends fighters, and in rounds two and four she runs |

**You give an order by touching what it's about,** so there are only four buttons:

| Touch | Station | Order | Power |
|---|---|---|---|
| A part of hers | Guns | **Fire** at it, twice a round at most | 2 a shot |
| The fighters | Guns | **Flak:** all of them, gone | 1 |
| A side of yours | Shields | **Raise** it by 8 | 1 |
| A station that's out | Engineering | **Mend** it, in time to use it | 1 |
| Engineering | Engineering | **Reroute:** two more Power next round | 2 |
| *Turn* | Helm | Another side to them | 1 |
| *Close in* | Helm | A step nearer | 2 |

- **Breaking works as it does on the ground.** Yours goes first, so a gun that breaks this round doesn't fire this round, and
  its card on the plan is crossed out while you're still choosing. Their relay aims both guns, so losing it makes them weaker.
- **Distance** is far, near or alongside. Your shots do 6, 9, then 12, and their guns gain a quarter each step as well.
- **When a shot gets through a shield,** the station behind it is out until it's mended. Fighters go past every shield.
- **Alongside, you land.** After five rounds near, you jump for it. After five rounds far, she's gone.

**What you break up there is gone down here,** and a list on the screen says so the whole time:

| Broken from the bridge | On the dry lock below | If you leave it |
|---|---|---|
| **Bow guns** | Nothing falls on your landing | Shells on marked tiles in rounds one and two, 12 to the Core |
| **Relay** | No turrets | Two turrets on the ledge, awake |
| **Hangar** | No second wave | Two more of them in round two |
| **Stern guns** | Nothing falls on the gate | The gate takes 7, twice, near the end |
| **Engines** | The Lieutenant stays, so her arms are there to salvage | At half her Core she leaves |

| How you came down | |
|---|---|
| **By round three** | There's less of it left to hold, and you choose the gate or the ledge |
| **Your hull below half** | One Order fewer |
| **You had to jump** | Nobody has any Charge |
| **You never got there** | Go back to any round, start again, or go down anyway: everything's been mended, one Order, no Charge |

**It's a choice, and the simulator says so.** I searched the ways through it, and played it with the game's own players:

| | |
|---|---|
| Any three of the five, with a clean landing | Always possible, all ten ways |
| Four | Only for an expert, and only if the engines are one of them |
| All five | I never found a way |
| Reaching her by round three | Possible with none, one or two broken |
| Someone who only closes in, only fires, only raises shields, or does nothing | Sunk, or left behind |
| Random orders | Land about one time in twelve, nearly always the hard way |

Then the dry lock, 200 fights each, by a player who makes a good choice three turns in four:

| Broken above | Wins below |
|---|---|
| Nothing | 42% |
| Three of the five | 55% to 87%. The hangar is worth most |
| Nothing, but quick | 53% |
| Relay and engines, and quick | 62% by the gate, 77% on the ledge |
| Bow guns, relay, engines, but you jumped | 52%, down from 55% |
| *On foot, with no ship above (section 5)* | *68%* |

So rushing in and taking her apart are both plans, and the ledge is only a good idea once the turrets are gone.

**Three things I tried and dropped,** because nothing ever made them worth a button: bracing all three sides (raising two is
better), pulling away (she does that for you), and the keel as a target on a picket (it would be one order, over and over).
The keel is for ships that stay and fight: Capitals and up.

**Who's at each station counts now,** by her job, one of her stats and what's lit between you (a sortie spends Morale like a short
mission and reports back like a ground fight), and each capital has a keel ship that stays and fights,
flown before its Herald, with the Operation's one repair stop before the board below ([the bridge](../bridge.md)). **Still to
come:** her habit counting at a station.

## 14. Losing, difficulty and never dying

- **Nobody dies**. At Core 0 she kneels. A Med or an Order can stand her up; after two rounds the ship lifts her out,
  and she's at dinner.
- **Rewind.** The game replays exactly, so you can go back to the start of any of your turns. This is the net under "no
  dice": a mistake is a thing you learn from, not twenty minutes gone.
- **A lost mission** offers: rewind, start again, or back to the ship. You keep what you earned and any parts you'd already
  salvaged in that Operation.
- **Foes:** the Collared go free, and so does anybody of the ten peoples. Only the Choir itself ends, its machines and its ten
  Queens, and they come apart into light.

| | Story | Standard | Hard |
|---|---|---|---|
| **Rewinds** | As many as you like | 3 a mission | 1 |
| **Foes** | They don't gang up on the hurt | They do what they'd do | They hold Charge for you, and finish the hurt |
| **Big attacks** | A round longer to answer | As written | As written, and each leader's comes once more: a Lieutenant's big attack, a capital Herald's, and a Queen's song |
| **On the board** | Fewer guards | As written | One more group, and every foe comes in with a Charge more |

Never more health on the enemy. Change it at any briefing. Her opening has no briefing, so it's always Standard. The pick is kept
in the save (`rpg.difficulty`), and every fight after it is on it until it's changed.

**What a named foe remembers** (RG11) is kept the same way: the first part you broke of each, by her slot (`rpg.scars`). Only the
first: whatever else you break of her later, that's what she's rebuilt heavier, and only a fight with somebody coming back reads it.

**How far apart they are,** for a careful player on her first try, and nobody wins any of them by waiting:

| | Story | Standard | Hard |
|---|---|---|---|
| **The dry lock** | 91% | 74% | 53% |
| **Shift change** | 98% | 72% | 63% |

**What Standard should feel like,** measured with the simulator and then by hand: a careful player wins first time about three
times in four, someone kneels in about one mission in two, and a squad that only waits always loses.

## 15. On the phone

### What you can read without touching anything

| Question | Where the answer is |
|---|---|
| Who's next? | The strip at the top: eight faces, big attacks between them |
| Who can answer? | Charge pips on the ring at her feet |
| Which way is she facing? | The notch in the ring, and her body |
| What's broken? | It's missing from her figure, and dark on the small four-part figure above her |
| How high is that? | Lit edges, and the level written on the tile while you're choosing |
| Where is it dangerous? | Hatched tiles for a big attack, with its countdown |

**One picture of a rig, everywhere:** four blocks for Core, arms and Legs. It's over her head, on her card, in the forecast, and
in the Hangar, at what the rig she's being given would give her. On the bridge your ship is drawn the same way, four blocks: its
three shields round its hull. The forecast draws the damage on it; no lists of percentages.

### The screen

| | 844×390 | 667×375 |
|---|---|---|
| **Tile under the thumb** | About 56 × 40 points | About 50 × 36, with a tap going to the nearest sensible tile |
| **Top** | The turn strip, eight | Six |
| **Bottom left** | Her card: rig, Charge, Morale | The same, smaller |
| **Bottom right** | Four buttons at most: Strike, her charged move, the other arm, Hold. Anything more she's learned goes in a row above them. Her job is on her card | The same |
| **Top right** | Pause: go on, take a turn back, start again, how fast it plays, the settings, or come back to it later | The same |

**Held to [one feel](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ux.md):** nothing you press is under 44 points,
even a part on the forecast's figure, and no word is under 10 pixels. The words grow with the player's text size until the
picture's full. With less movement on, nothing shakes, sways or pulses, and the camera cuts instead of diving.

### The camera

Low perspective, about 40 degrees, on the shared HD-2D stage. **It doesn't spin.** Boards are built for one view, whatever
stands in front fades, a pinch gives two sizes, and a two-finger pull tips it into a flat plan with the heights written on.
Turning a full circle is what Triangle Strategy does, and it's lovely, but on a phone it's a third hand, and every board
would need four good sides instead of one.

**Built** ([#307](https://github.com/luismlorenzana/uma-cyberpunk/issues/307), `apps/web/src/battle/view.ts`): two fingers spread
go nearer in and pinch back to the whole board, from the same angle; two fingers pulled down tip it straight down into the flat plan,
with a height on every raised tile, and pulled up leave it. A trackpad's pinch does the same. A strike's dive comes back to whichever
it was.

### The hit

The attack happens **on the board**, not on a separate screen: the camera drops down beside them, everything behind goes
soft, and it lasts about a second.

| Moment | What you get |
|---|---|
| **A hit** | A freeze of a twentieth of a second, the part flashes, the number jumps off that part |
| **A break** | A longer freeze, sparks, the arm falls and stays on the tile, a clang, her pips go out one by one |
| **A Crossfire** | The camera swings through each joiner; each has a line |
| **A big attack cancelled** | The glow dies, her card falls off the strip |
| **A Rig Break** | Silence for a beat, then she kneels. A foe's visor goes dark: she puts down what she was carrying, gets up and goes home. A machine comes apart into light |
| **A signature or Resonance** | The only full-screen moments: her picture, her colour, her name for it |

Speeds: full, quick (the opening default and the default after a win), off. Enemy turns play faster, and one tap skips to yours.

### The moments that need a sound

**Sound is off for now,** on the owner's word: no music, no effects, and no button for either. The shell has the one switch that
turns it all back on, for all three games (uma-engine's `SOUND_ON`). While it's off, no audio is ever opened. The list below waits
for that day.

**So everything a sound would say is on the screen as well:**

| Moment | What you see |
|---|---|
| **The count is close** | The goal turns red and throbs, the cannon glows harder, and its card on the strip pulses |
| **A break** | "Gun arm breaks" over her head, a bigger number, sparks, and the arm comes off |
| **Held Charge** | "+1 Charge" over her head, and another light at her feet |
| **Somebody comes in** | "Joins in", "Answers" or "Cover" over whoever it is |

The engine plays them and Stand-in Art makes them. Where Farm and Quest have the same moment, the name is the same. A break
is always the loudest thing in the mix, and a Rig Break is the only silence. Held Charge is three notes in F minor, and the
fight music is in F minor too, so holding sounds right. Everything must still make sense with the sound off. An iPhone web
app can't vibrate, so the freeze and the sound carry the weight.

| Moment | Names | What it's like |
|---|---|---|
| **Music** | `music.fight` in three layers: calm, someone's in trouble, a big attack is counting · `music.won` · `music.lost` · `music.bridge` · `music.deck` | Engines and a low synth; layers join and leave on the beat |
| **Your turn** | `turn.yours` · `tile.pick` · `turn.confirm` · `rewind` | Two soft notes; a click; a latch; tape running back |
| **Moving** | `step.light` · `step.heavy` · `climb` · `land` | Servos, and weight you can hear |
| **Charge** | `charge.1` `charge.2` `charge.3` (one sound, three pitches) · `charge.spill` | A rising note for each one held; all of them falling at once |
| **Attacks** | `shot.rifle` · `shot.burst` · `shot.scatter` · `swing.blade` · `swing.maul` · `flame` · `launch` | One each, so you know the weapon with your eyes shut |
| **Hits** | `hit.arm` · `hit.legs` · `hit.core` · `hit.dull` (shield, plate or cover) | Thin metal, hinge, deep bell, a thud that says "wrong side" |
| **Breaks** | `break.arm` · `break.legs` · `kneel` · `stand` | A crack, then the part landing; silence, then one knee; power coming back |
| **Answers** | `join` · `cover` · `counter` | Quick, bright, over the top of the attack |
| **Big attacks** | `foe.windup` (climbs each turn) · `foe.blow` · `foe.cancel` | A hum you want to stop; the blow; the hum cut dead |
| **Ground** | `fire.catch` · `water.burst` · `live.arc` · `push` · `fall` · `airlock` | |
| **Tech** | `jam` · `lock` · `takeover` · `door` · `collar.open` | |
| **People** | `radio.open` · `order` · `signature` · `resonance` | A channel clicking open before every line |
| **The bridge** | `ship.fire` · `ship.shield` · `ship.break` · `ship.alongside` | The same family, bigger and further away. The bridge plays only these and the shared ones, never the ground's; [the bridge](../bridge.md#its-sounds) says when |
| **After** | `salvage` · `part.fit` | |

**If only ten can be first:** `music.fight`, `radio.open`, `charge.1`–`charge.3`, `shot.rifle`, `swing.blade`, `hit.arm`,
`hit.dull`, `break.arm`, `foe.windup`, `foe.cancel`. Six more finish the first mission: `hit.core`, `kneel`, `charge.spill`,
`foe.blow`, `rewind`, `music.won`.

## 16. What I keep, change and drop

| | Keep | Change | Drop |
|---|---|---|---|
| **Engine** | The seed, replays and frozen inputs. Clocks. Maps and heights. Line of fire. Spreading terrain. The AI's scorer. Forecast and result from the same functions | Attacks (side decides part), Charge (always something to spend it on), Crossfire (one rule), objectives, the turn's taps | Hit chance, crits, chance skills, Aim at −25% |
| **Rig** | Four parts, Capacity against load, Rig Break, Hold on | Nine slots to six; an arm is its weapon; weight sets speed | Coats and resistances: weaknesses are the Farm's and Quest's |
| **Extras** | Cover, bond perks, Orders, pair moves, salvage | Orders become your main voice in a fight | Items, meals, cohesion, strain, bench calls, laser ranks, fire modes, the link toggle |
| **Ship** | Four stations, power, protecting something, cutters | Rounds with shown plans and parts to break | Allocating by drop-down, drills, fuel and provisions as a gate |
| **Canon's words** | Rig, Core, Charge, Crossfire, Cover, Tech, Collar, Rig Break, Resonance, Morale, the five Back units | – | – |

**The canon says the same** of the four that were new when this was written: Tech isn't a roll, Act III's ten fight as two
fives, Trusted hands on a turn, and her Errand ends in a short fight with you as a voice on her channel.

**The package** is [`packages/rules/battle`](../../packages/rules/battle/README.md). The seed, the map, movement, sight, the
timeline, spreading ground and the AI's frame came from the old engine. Attacks, rigs, Charge, objectives and the bridge are
new.

## 17. What plays now

The rules of every piece below are in `packages/rules/battle`. The fights on the ground, the bench and the signatures play in
[the app](../../apps/web/src/battle/README.md), where a page for whoever's building it opens every one. So do the Hangar and the bridge:
the Hangar between missions, and the bridge from the ship ([the bridge](../bridge.md)).

| Piece | What it is |
|---|---|
| **Five Heroines, invented names** | **Brass Kettle**, Bulwark: *swap, then shelter*. **Tin Comet**, Thruster: *leap, then harder on arms*. **Night Ferry**, Launcher: *line, then they act later*. **Paper Static**, Deck: *mark, then spills Charge*. **Sunday Rain**, Med: *field, then mends*. Their own names for them: Behind me, Falling star, Last call, Got your number, Breathing room |
| **The first fight: The last lift** (four turns) · **playable** | Section 5, exactly: Night Ferry and the port's crane hand, the lesson, the hints, the rewind, and a foe you can see |
| **The dry lock** (standard) · **playable** | Section 5: all five hold a hauler's gate for five rounds. Two levels, a crane, a cable, a water gate that opens behind you, and a Lieutenant with a cannon arm |
| **The bench** (one tap) · **playable** | Who wears the shield arm you kept, or the spare if you broke it. Any of the three can win with it |
| **Shift change** (short) · **playable** | Section 5: Night Ferry, Tin Comet and Brass Kettle against four guards, then six. Get behind a Collared dockhand, open it, walk her out |
| **The bridge: The picket** · **playable** | One patrol ship over the lock, five rounds. What you leave whole is waiting in the dry lock: shells, turrets, a second wave |
| **The Hangar** · **playable** | Before the dry lock: all five, five slots each, 18 kinds of part (6 arms, 4 Cores, 3 Legs, 5 backs), and what they weigh |
| **Signatures** · **playable** | All ten shapes and ten twists, at three Charge, each with its moment |
| **The lead fights** · **playable** | [Who you fight](../foes.md): a board for every people's Lieutenant (the challenge, the last way and eight more), one for every pair's Herald with both Lieutenants back (the conductor and nineteen more), and the last foes; whoever the story sends is the one on the board |
| **Everything she can learn** · **playable** | All 25 skills, the Chip, partners, and what's between you. Each is a button on her card or beside Strike, and only while the rules would take it |
| **Every Order, and calling her name** · **playable** | The three that need one of the ship's rooms, and the one that needs her, wait for those |

**Done means:** from a new save to the first win in under five minutes, by the clock; every rule replays from its seed; the
lazy squad and the rushing squad both lose, on every board; a turn is three taps or
fewer; it holds 30 frames a second at both sizes; the first load stays under 180 KB; and
it's been played start to finish by hand, twice, and enjoyed the second time.

### Who takes what's left

| Packet | What |
|---|---|
| [#222](https://github.com/luismlorenzana/uma-cyberpunk/issues/222) | The rest of the rules, for all 200 Heroines |
| [#223](https://github.com/luismlorenzana/uma-cyberpunk/issues/223) | The fight on the phone, and its first fights |
| [#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225) | Missions, their objectives and the linked boards |
| [#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226) | The bridge |
| [uma-platform #283](https://github.com/luismlorenzana/uma-platform/issues/283) | Her bar, her perks, and what a battle hands back |
| [uma-platform #276](https://github.com/luismlorenzana/uma-platform/issues/276) | Her sheet, and the radio calls |
| [uma-platform #280](https://github.com/luismlorenzana/uma-platform/issues/280) | The pictures |
| [uma-platform #253](https://github.com/luismlorenzana/uma-platform/issues/253) | Sound, parked until after launch |

## 18. The calls

| Id | Call |
|---|---|
| **RG1** | A new package from the old engine's bones |
| **RG2** | Where you stand decides which part you hit |
| **RG3** | No dice: the forecast is what happens |
| **RG4** | Any break spills her Charge; breaking a glowing part cancels its attack |
| **RG5** | Always five on the board. The ten are two fives on two linked boards |
| **RG6** | Charge is spent or held, and everyone's is visible |
| **RG7** | Crossfire: up to two joiners, each from her own side, half damage, partners full |
| **RG8** | Only big attacks are announced |
| **RG9** | Six mission rules, tested with a squad that waits and a squad that rushes |
| **RG10** | Hand-made boards used many ways: 65 on 35 maps |
| **RG11** | Each enemy rank asks its own question; each people has one habit; Lieutenants come back changed by the part you broke |
| **RG12** | Six slots; an arm is its weapon; the Back unit is the job |
| **RG13** | Weight decides how soon she acts |
| **RG14** | What you break, you can't take home |
| **RG15** | A Heroine is five facts in data; a check keeps all 200 apart |
| **RG16** | One crew level; job ranks and partner ranks are hers |
| **RG17** | Four perks: Got you, Your turn, In step, Resonance. Morale is paid at the debrief |
| **RG18** | The Captain gives two Orders a mission |
| **RG19** | The bridge uses the rig's language, and what breaks there is missing on the ground |
| **RG20** | No fatigue, no repair days, no items; damage carries only inside an Operation |
| **RG21** | Rewinds, three difficulties, never more enemy health |
| **RG22** | One fixed view with a flat plan; the attack plays on the board |
| **RG23** | Two or three taps a turn; four buttons at most |
| **RG24** | Every moment that needs a sound has a name; a break is the loudest and a Rig Break is the only silence |
| **RG25** | The first fight ends her Errand: four turns, two against two, over by minute five, and it can be lost. You're a voice on her channel, and she ends it by asking who you are |
| **RG26** | It teaches by showing: one thing a turn, nothing locked, two new words. Losing teaches Rewind |
| **RG27** | One new thing a mission after that |
| **RG28** | A short mission before the Reunion can field fewer than five. Shift change has three, so each one's job is plain; no chapter sends it now, since every fight after her opening is a chapter's with all five (section 5) |
| **RG29** | A Collar opens from right behind her, for two Charge and the whole turn. While it holds she can be read: a route on the floor, a strike only at what's straight ahead, and nobody joins against her |
| **RG30** | Cover ends the exchange. Whoever has the shield arm takes it on her front, at half, and nobody joins or answers |
| **RG31** | A rescue is won by walking out. More guards come in round three, so clearing the board isn't the way |
| **RG32** | One arm at a bench before a mission: Shift change's, which no chapter sends. In the story the Hangar does its job (section 5) |
| **RG33** | No music or sound for now, behind one switch. Every moment has to read without it |
| **RG34** | An Order goes with a turn, so it can be taken back until she moves, and the strip shows what it would do |
| **RG35** | A shot down a line holds its aim: she doesn't walk or turn. A push takes the line with her, and it hits whoever's on it |
| **RG36** | A push hurts the Legs: 6 a level, 4 for a bump. Once those are gone, it's the Core |
| **RG37** | Each thing on the board can be set off once, from beside it, for one Charge. It doesn't care whose side you're on |
| **RG38** | Signatures come after the Hangar, in a step of their own |
| **RG39** | If she'll answer, that's the first thing the forecast says and the biggest, and the harm is drawn on your own rig. A charged move is a button beside Strike |
| **RG40** | Five slots to start: the Chip waits for job ranks |
| **RG41** | She carries 15. Up to 9 is light, up to 12 is medium, more is heavy |
| **RG42** | There's only so many of each part. Taking one that's on somebody else is a swap, and nobody's left unable to fight |
| **RG43** | A job costs Charge and takes the turn. It's a button on her own card, so Strike stays where it is |
| **RG44** | Five shapes and five twists to start. The rest come with the first Heroine who needs one |
| **RG45** | A signature takes all three Charge and the whole turn, after moving |
| **RG46** | No pair is a dud: a twist with nobody to land on lands on whoever's beside them |
| **RG47** | Its button is only there when she's full, over her card, with her own name for it. It's dim while there's nothing for it to do from where she'd stand |
| **RG48** | On the bridge you touch what the order's about. Power is the only limit: five a round |
| **RG49** | A picket can't be taken whole: any three of five parts, four for an expert |
| **RG50** | Alongside is a landing, near is a jump, far is turning back |
| **RG51** | Being quick means less to hold and a choice of landing. Jumping costs everyone's Charge, and a hull under half costs an Order |
| **RG52** | No Brace, no pulling away, and no keel on a picket |

### Four calls of taste

Settled: the owner accepted all four picks on 25 December. Each one lives in a single place, so changing it later is small.

| | Being built | The other way | What tips it | Where to change it |
|---|---|---|---|---|
| **1. Dice (RG3)** | None | Front Mission's bursts, with each shot rolling where it lands | Do you enjoy the gamble, or does a miss just annoy you? | `packages/rules/battle/luck.ts`, one function |
| **2. The ten (RG5)** | Two fives, two boards | All ten on one, 20 minutes or more | Is seeing all ten together worth the slower turns? | The mission's list of seats |
| **3. The camera (RG22)** | One good view | Quarter turns, as in Triangle Strategy | Is turning the board part of the pleasure? | `apps/web/src/battle/view.ts` |
| **4. Levels (RG16)** | One for the whole crew | Each her own, so favourites pull ahead | Do you want to raise one woman, or have all 200 ready? | One table, with the Hangar |

## Sources

**Front Mission:** [parts](https://jiangsheng.readthedocs.io/en/latest/games/frontmission/mechanics/parts.html) ·
[3: tips](https://fantasyanime.com/squaresoft/fm_tips.htm) · [4: review](https://rpgamer.com/review/front-mission-4-review/)
· [4: links](https://en.wikipedia.org/wiki/Front_Mission_4) ·
[5](https://en.wikipedia.org/wiki/Front_Mission_5:_Scars_of_the_War) ·
[1st Remake](https://www.nintendolife.com/reviews/switch-eshop/front-mission-1st-remake)
**Triangle Strategy:** [battle guide](https://nintendolife.com/guides/triangle-strategy-tips-and-battle-tactics-walkthrough-tactical-points-phases-kudos-quietuses-guide)
· [follow-ups](https://www.touchtapplay.com/how-to-use-follow-up-attacks-in-triangle-strategy/) ·
[Nintendo's tips](https://www.nintendo.com/en-ca/whatsnew/tips-for-getting-started-with-triangle-strategy/)
**Others:** [BATTLETECH](https://www.pcgamer.com/battletech-guide/) ·
[Into the Breach](https://gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-) ·
[Fire Emblem Engage](https://www.sportskeeda.com/esports/break-mechanic-fire-emblem-engage-how-work-use) ·
[FTL](https://www.gamespot.com/reviews/ftl-faster-than-light-review/1900-6396645/) ·
[Phantom Brigade](https://www.gamenguides.com/phantom-brigade-how-to-salvage) ·
[Final Fantasy Tactics](https://gameinformer.com/review/final-fantasy-tactics-the-ivalice-chronicles/a-historic-undertaking)
**Ours:** the canon's `pages/combat.md` and `games/cyberpunk/`.
