# The square of eight: any call after any other

_Status: 🧪 draft (2026-12-28), exploratory, no ADR. Code: `src/square.ts`. This is the first of [call-model.md](call-model.md)'s
Layer 2: a set is where its eight dancers are, and the formation is recognised from that._

## Places

`SquareSet` gives each dancer (`"1b"`, `"1g"` … `"4g"`) a place on the grid the definitions draw, two units between neighbours, and a
facing in degrees. Couple 1 is at the bottom facing `+y`. Nothing here is a body or a metre: a consumer with bodies puts its own
distances on the grid. The eight spots of a squared set are also the eight places on a Right and Left Grand circle, in order.

## Formations

`formationOf(set)` recognises twenty-eight: squared set, 1/4 boxes of either hand, inverted lines with the ends in or out, inverted square, out-facing square, Eight Chain Thru, Trade By, Double Pass Thru,
Completed Double Pass Thru, facing lines, lines facing out, parallel waves, two-faced lines and columns (each right- or left-handed), 1/4 and 3/4 tags (each by either hand), tidal waves and tidal two-faced lines (each by either hand), and the Right and Left Grand circle, whichever way round they are and
whoever is where. Anything else is `null`, and a call that would end there isn't danced. A tidal one is eight in one line, so the grid goes out to 7 each way. Boxes come next.

## Calls

`dance(set, call)` gives the steps of a call from wherever everybody is: who gives which hand to whom, over which beats, and where
that leaves all eight. `callsNow(set)` is every standard call from here (CALLERLAB's charts, by `callsFrom`). `wayHome(set)` is the
fewest calls that get everybody home.

| Call | From | Notes |
|---|---|---|
| Pass Thru, Dosado | anyone face to face | heads, sides, centers, outsides or everyone |
| Dosado on the Grand circle | whoever they're facing: partners after an Allemande Left, corners after an Allemande Right | everyone |
| Star Thru | a boy facing a girl | |
| Square Thru 1–4 | normal couples facing | each four turns in to its own middle |
| Right and Left Thru | normal couples facing; right-hand waves, boys on the ends | from a wave, as if they had stepped back to face (Ocean Wave Rule) |
| Partner Trade, California Twirl | couples | the twirl needs him on the left |
| Allemande Left | squared set, circle, Eight Chain Thru, Trade By, lines facing out, left-hand waves with the girls on the ends | normal couples. From a Trade By the centers turn who they face and the outsides the one beside them; from a wave, who they have by the left hand |
| Right and Left Grand | the circle, or home; half-sashayed couples in an Eight Chain Thru, Trade By or lines facing out; right-hand waves with the boys in the center | with who they face, or the one beside them if they face nobody, or who they have by the right. From home they face their partner first |
| Step to a Wave | Eight Chain Thru; the centers of a Double Pass Thru or Trade By | right hands; each lane makes room for two side by side. The centers make one wave across the set, a 1/4 or 3/4 tag |
| Allemande Left in the Alamo Style | wherever an Allemande Left goes from | the Alamo ring, boys facing in, with the corner by the left and the next one by the right |
| Swing Thru, Left Swing Thru, Allemande Left, Allemande Right, Balance | the Alamo ring | all eight as one ring. With the boys facing out, an Allemande goes half round further to come out |
| Touch a Quarter | the Grand circle | the Alamo ring, girls facing in |
| Balance | waves, tidal waves | nobody ends up anywhere else |
| Step to a Wave | facing lines | a right-hand tidal wave |
| Forward and Back | everybody, the heads or the sides from a squared set or a circle; facing lines | everybody where they were. Eight beats |
| Right Hand Star, Left Hand Star | the heads, sides, boys or girls from a squared set or a circle; everybody from an Eight Chain Thru or facing lines; the centers of a Double Pass Thru or a Trade By | `count` quarters, two beats each, all four if it isn't said. Facing couples end as facing couples, turned that far; boys or girls end that far round the square. Offered from half way round |
| Promenade, for the heads or the sides | squared set, circle | `count` quarters round the outside, four beats each, all four if it isn't said. After a quarter or three quarters they're behind the others: a Double Pass Thru |
| Promenade, for everybody | squared set; left-hand two-faced lines with normal couples in order | home |
| Circle Left or Right, in fours | Eight Chain Thru (each four); the heads or the sides from a square or a circle; the centers of a Double Pass Thru, a Trade By and inverted lines | halfway, three quarters or all the way. In `legalNow` only. Said to everybody from lines it's all eight |
| Arm Turn, with a partner or a corner | squared set, circle, the Grand circle facing them; a corner by the left also from an Eight Chain Thru, a Trade By and lines facing out | `with` says who. Partner by the right, or corner by either hand, on to the other of the two. Partner by the left isn't settled, so it's refused. In `legalNow` only |
| Swing, Courtesy Turn | Eight Chain Thru, where he's facing a girl; and a Courtesy Turn from the Grand circle | to normal couples facing the middle: facing lines, or a squared set. In `legalNow` only |
| Left Step to a Wave, Left Touch a Quarter, Left Dosado | wherever the right-handed one starts from facing dancers; a Left Dosado from left-hand waves too, and not right-hand | `way: "left"` on the same id. In `legalNow` only |
| Dosado to a Wave | Eight Chain Thru, facing lines, right-hand waves and tidal wave; the centers of a Double Pass Thru or a Trade By | six beats, to a right-hand wave. In `legalNow` only |
| Recycle, Swing Thru, Left Swing Thru (centers) | 1/4 and 3/4 tags of either hand | the wave in the middle |
| Trade, Arm Turn | columns | by the hand they have across the column |
| Scoot Back (everybody), further | left-hand waves, columns, 1/4 tags | by the hand they have. In a column it's each end's four. From a 1/4 tag it's up, half round and back, to a 3/4 tag |
| Centers In, further | Eight Chain Thru | to inverted lines, ends in |
| Cast Off 3/4, Run, Trade, U-Turn Back and more | inverted lines | two of each line cast off by the right and two by the left, to the other kind of inverted lines. Centers Run or U-Turn Back is one way out |
| Touch a Quarter (heads or sides) | squared set, circle | to a right-hand 1/4 box. In `legalNow` only. Not with four boys or four girls, who'd have nobody to run round |
| Run (boys or girls), Circulate, Trade, Scoot Back, Arm Turn (centers) | 1/4 boxes | the four in the box, by the hand they have. The boys' or the girls' Run is the way out: to an Eight Chain Thru if they were facing in, and a Double Pass Thru if they were facing out |
| Arm Turn | waves and tidal waves by the hand they have, the centers of waves by the other, and the Alamo ring by either | `way` is the hand, and `count` quarters: half, three quarters (everybody in waves only) or all the way |
| Ladies In, Men Sashay | a circle, boys on their partners' left | `who` is whoever steps in: the girls, or the boys for Men In, Ladies Sashay. The others go one place on, the way the circle was going, which `legalNow` takes from `last` |
| Grand Square | squared set | `who` is the heads or the sides, whichever turn to face their partner first. 32 beats, and where they began |
| Weave the Ring | where a Right and Left Grand goes from, but not a wave | the same with no hands |
| Wrong Way Grand | the Grand circle with the boys clockwise | the Grand, the other way round for each |
| Swing | the Grand circle either way, with whoever they're facing; a squared set or a circle, with their partner, or `with` their corner. On the Grand circle `with` only fits if it's who he's facing | a squared set, each boy where he was with her on his right |
| Wrong Way Promenade | as a Promenade from a squared set or a circle | clockwise |
| Star Promenade | straight after a Left Hand Star by the boys, or a Right Hand Star by the girls | each boy to his own home with the girl beside him; the wrong way round if it's the girls'. `legalNow` needs `last` for it, as `callsNow` does for a Sweep |
| Single File Promenade | everybody from a squared set or a circle, or the boys or the girls from a squared set | home. Legal, and not on a chart by itself |
| Circle Left, Circle Right | squared set, circle, facing lines | `count` quarters, four beats each, all four if it isn't said. Ends in an infacing circle, which isn't home even where a square would be |
| anything the heads or the sides do from a square | circle | the Circle Rule: they straighten up to a square first (`startOf`), and it's danced from there |
| Allemande Right | the Grand circle, and an Eight Chain Thru or right-hand waves that a Right and Left Grand could start from | with whoever that Grand would start with. Everybody ends on the circle facing the other way, boys clockwise, and an Allemande Left can follow. Half a turn only |
| Single Circle to a Wave | wherever a Step to a Wave goes from | half round to the left by both hands, and the same wave with each two the other way round in it |
| Touch a Quarter | Eight Chain Thru, facing lines | to parallel waves, and to columns |
| Swing Thru | right-hand waves, Eight Chain Thru; the centers of a right-hand tag, Double Pass Thru or Trade By | from facing couples they step to a wave first (Facing Couples Rule) |
| Run (boys, girls, centers or ends) | waves, two-faced lines, columns, lines, tidal waves and lines | round the one beside them in their own half |
| Trade (boys, girls, centers or ends) | waves, any lines, tidal waves and lines, a tag's center wave | any two in each four: by the hand if they have one, as a Partner Trade side by side, and else over whoever's between. Only two next to each other in the middle is on the charts |
| Extend | Double Pass Thru, 1/4 tags, waves, 3/4 tags | on to the next of these, and out of the last to a Completed Double Pass Thru |
| Double Pass Thru | Double Pass Thru, right-hand 1/4 tag | three passes: the centers, everybody, the other four |
| Trade By | Trade By, right-hand 3/4 tag | the couples facing out normal. The centers pass, or go on out of their wave, while the outsides trade |
| Zoom | Double Pass Thru, before and after | only before is on the charts |
| Pass the Ocean | heads, sides; facing lines | normal couples. Heads or sides make a tag |
| Slide Thru | wherever there's a Star Thru, normal couples; two boys on the left of each facing line; heads or sides half-sashayed | |
| Pass to the Center, Dive Thru | Eight Chain Thru | normal couples in the center |
| Left Square Thru 1–4 | normal couples facing; heads or sides | |
| Left Swing Thru | left-hand waves, Eight Chain Thru | |
| Ferris Wheel, Couples Trade | two-faced lines | |
| Lead Right, Lead Left | heads or sides at home | normal couples |
| Veer Left, Veer Right | Eight Chain Thru; the two-faced line the other one makes | normal couples |
| Box the Gnat | a boy facing a girl |  |
| Half Sashay, Rollaway | couples | normal couples. They end the same |
| U-Turn Back | anywhere but the circle | anybody, if it leaves a formation we name |
| Courtesy Turn, Wheel Around | couples facing out; Wheel Around the centers of a Double Pass Thru too | normal couples |
| Ladies Chain | heads or sides, facing lines, an Eight Chain Thru, centers | normal couples. `girls` from home is Four Ladies Chain |
| Flutterwheel, Reverse Flutterwheel | any facing couples | whoever's on the right leads, or for a Reverse on the left. Standard with normal couples, from a square or facing lines |
| Sweep a Quarter | straight after a Flutterwheel, Reverse Flutterwheel, Wheel and Deal or another Sweep; the centers after a Ferris Wheel | see below |
| Chain Down the Line | right-hand two-faced lines, left-hand waves | girls in the center |
| Circle to a Line | Eight Chain Thru | normal couples |
| First Couple Go Left, Next Couple Go Right (`way` for the other) | Completed Double Pass Thru | normal couples |
| Cloverleaf | Completed Double Pass Thru; whoever's facing out of an inverted square or a Trade By | four go behind the ones who stood still, who move up; out of a Trade By they go to the empty sides, and the centers back to theirs |
| Separate, around 1 or 2 (`count`) | whoever's facing out of an inverted square; the outsides of a Trade By, around 1 | to a line, or `into: "middle"` for normal couples in an inverted square |
| Split Two | the centers of an Eight Chain Thru | |
| Bend the Line | two-faced lines, lines facing out | normal couples only from lines facing out |
| Wheel and Deal | two-faced lines of either hand, lines facing out or in, tidal two-faced lines | any couples, and standard with normal ones. From lines facing one way the couple on the right end in front |
| Circulate: Boys, Girls | waves, two-faced lines | all four on the ends or all four in the centers (`"0"`, `"1/2"`) |
| Circulate: Ends (`outsides`), Centers | waves, two-faced lines | |
| Circulate: All Eight | two-faced lines; right-hand waves, boys on the ends; columns, not GGBB or BBGG | from columns it's Column Circulate |
| Couples Circulate (`couples`) | two-faced lines | ends where All Eight does |
| Hinge | waves, columns, tidal waves | a quarter by the hand they have. Parallel waves stay parallel waves; columns make a tidal wave, and it makes columns |
| Couples Hinge | two-faced lines, tidal ones | normal couples. Side by side comes out end to end, and the other way about |
| Scoot Back | right-hand waves; the centers of left-hand waves or right-hand two-faced lines | for everybody, those facing out are all boys or all girls |
| Recycle | waves, right-hand tidal waves | the boys on the ends of a right-hand wave, the girls on a left-hand one's |
| Spin the Top | right-hand waves, right-hand tidal waves | boys in the center of each wave |
| Cast Off 3/4 | waves, columns, lines facing out or in | not two boys and then two girls. From lines each couple goes away from the middle of theirs |
| Fold (boys, girls, `outsides`, centers) | waves, two-faced lines, lines facing out | boys or girls when they're all the ends, or all facing out of a right-hand wave |
| Cross Fold | centers of waves; ends of right-hand waves or lines facing out | centers all boys or all girls; boys on the ends of the waves; in lines, two boys on the left of two girls |
| Cross Run (centers) | waves | centers all boys or all girls, but not boys in right-hand waves |
| Centers In | Completed Double Pass Thru | |
| Tag the Line, and `face` in, out, left or right | right-hand two-faced lines, lines facing out | a quarter in to the middle of their own line, and all the way past. The last quarter has no beats of its own |
| Half Tag | right-hand two-faced lines; lines facing out with two boys or two girls in each couple | right-hand waves |
| Quarter Tag, Three-Quarter Tag | right-hand two-faced lines, couples all normal or all half-sashayed; lines facing out, two boys on the left of two girls; for the quarter, left-hand waves with the boys or the girls in the center | the charts have these as in use, and not yet standard |
| Promenade (home) | the circle | to the boy's home; all the way round if he's there |
| Turn Thru, Left Turn Thru | Eight Chain Thru, facing lines, waves and tidal waves of that hand, the Grand circle; the centers of a tag of that hand, a Double Pass Thru or a Trade By; heads or sides | four beats, each in their own place facing away. In `legalNow` only, as are the rest of these |
| Walk and Dodge | parallel waves, columns; the centers of a 1/4 box; Boys Walk, Girls Dodge (or the other way about) from facing lines or an Eight Chain Thru with each of them facing the other | four beats |
| Eight Chain Thru | itself, and right-hand waves | by 1 to 8 hands: two beats for a right hand and three for a left with the Courtesy Turn |
| Spin Chain Thru | parallel waves; Eight Chain Thru, stepping up first | sixteen beats, to the same waves |
| Dixie Style to a Wave | facing lines, Double Pass Thru, Eight Chain Thru; heads or sides | six beats, to left-hand waves, a tidal wave or a 1/4 tag |
| Do Paso | squared set, circle, the Grand circle facing their partners | twelve beats, to a square |
| Walk Around the Corner | squared set, circle, the Grand circle facing their corners | eight beats, to the Grand circle facing their partners |
| See Saw | the Grand circle facing their partners | eight beats, to it facing their corners |
| Allemande Thar | wherever an Allemande Left goes; the Grand circle facing their partners, without the Allemande | twelve beats or six, to a thar |
| Wrong Way Thar | the same | to a wrong way thar |
| Slip the Clutch | either thar | two beats, each a quarter on, to the same |
| Anything from a thar, with `on` | either thar, its star 1, 2 or 3 quarters further round | the same call from there. Kept with a call, never offered |
| Promenade, Wrong Way Promenade, Single File Promenade, `into: "walking"` | squared set, circle; the first from the Grand circle too | four beats, a quarter round and still going. `legalNow` only, as are the next three |
| The same without it | the same kind of promenade | home |
| Backtrack | single file, either way round | two beats, to the other |
| Backtrack (boys or girls) | any promenade that's keeping on walking, boys and girls by turns | two beats, to two circles |
| Whatever the Grand circle has, and Allemande Left | two circles, with whoever they're passing | as from there |
| Wheel Around, Reverse Wheel Around, U-Turn Back | couples promenading, either way round; the last from single file too | to the other way round |
| Shoot the Star, and full around | either thar | four beats or six, to the Grand circle |
| Allemande Left; Allemande Right | a thar; a wrong way thar | six beats, half round the one they have by the arm |

- **Circulate** is one place on: straight ahead, or for somebody facing out with no place ahead, half round to the other side, facing
  back in. Ends stay ends and centers stay centers, except in a column. It's refused if anyone would land on somebody standing still.
  Its step has no pairs: `alone` says who moves by themselves. Couples Circulate has its couples in `pairs`, the one on the left first.
- **The Ocean Wave Rule** is only used where the charts list a call by it: Right and Left Thru from right-hand waves, and that and Pass Thru from a right-hand
  tidal wave. Pass Thru and Square Thru from parallel waves aren't standard, and aren't danced.
- **After a Fold or a Cross Fold** the set is offset, and the next call would close it up. `after` is the formation it closes up to.
- **Squared Set Convention:** heads or sides who don't finish facing the couples who stood still go back to the squared set spots. So do the
  centers of a Double Pass Thru or a Trade By who finish facing across the set, as after a Square Thru 4 or a Star Thru: the empty spots are theirs.
  CALLERLAB's call leaves them in the middle; backing out is ours.
- **Heads are whoever stands where couples 1 and 3 do**, not a dancer's number: after a corner progression a girl is in another couple.
- **Three the charts don't list** are offered as standard: Extend from any 3/4 tag, not only when it leaves normal couples, because some of the others lead nowhere else; a Grand from home ("face your partner"), and the couples facing in on an
  inverted square doing what they could from a squared set.
- `dance` also does calls that can be danced but aren't standard, such as Centers Partner Trade from an Eight Chain Thru, for whoever asks by name.

## Two things at once

A step can say what the others do meanwhile, in `also`: a list of parts, each with its figure, hand, pairs and `alone`. They share the step's beats, and nobody is
in two parts. Whoever the call's name is about is in the step itself: the centers passing in a Trade By, with the outsides' trade in `also`.

## Standard, and legal

What's above is mostly what the charts have, which is what `callsNow` gives, and hints and ways home use. `legalNow` gives everything `dance` does from here, by CALLERLAB's 2026 definitions, whoever's in the couples unless a call says. The starts it adds are in
journals [65](../journal/2026-12-29-18-where-a-call-can-start-65.md), [67](../journal/2026-12-29-20-by-side-and-not-by-sex-67.md) and [70](../journal/2026-12-29-23-more-of-what-is-legal-70.md).

## A call that goes on from the last

Sweep a Quarter circles the way the call before it was turning, and is improper after one that wasn't. Nothing in a set says which, so `dance` puts who can sweep, and
which way, in `sweeps` on what it returns, and `callsNow(set, last)` offers it when it's given that. Without `last` it's never there, so no way home uses it.

## What's checked

From home these calls reach 16,512 different positions. The tests go through every one: each has something to call next, none is more
than six calls from home, a call for everybody ends where [standard-applications.md](standard-applications.md) says, and every
Circulate keeps the formation. Random walks check that nobody shares a spot and that each step carries on from the last.

How to read a set's formation, arrangement, sequence and relationship, and how far it is to an Allemande Left, is in [fasr.md](fasr.md).

`wayHome` looks first at the positions that could be nearest home, and at one of each four that are turns of each other. How near they could be is
worked out from the calls, the first time it's asked for: the same square with the girls not told apart has far fewer positions, so the distance of
every one is known, and nobody can be nearer than that. `toAllemande` does the same without telling the boys apart either. The tests check that the way found
is the shortest, on one in 37. On a desktop the first answer takes about a sixth of a second, and the rest about 15 ms, 50 at most.

That check found some of our endings wrong. Touch a Quarter from an Eight Chain Thru ends in parallel waves, not columns.
A half-sashayed Star Thru turns the other way out. Two were swapped: a Square Thru 4 from facing
lines ends in a Trade By, and from an Eight Chain Thru in lines facing out.
