// Game name: a brand name, the same in every language.
export const GAME_NAME = 'Seed & Destroy';

// Game version, shown on the start screen. Bump together with CHANGELOG.md.
export const VERSION = '0.84.0';

// Supabase backend (ZR-24). The publishable key is meant to be public: what a
// player may do is enforced by row level security and the server functions.
// Public web address of the game: links made in the Android app (the
// privacy page) point here, not to the app's own local pages (ZR-40). The
// site lives in the public repository proqltc-prog/seed-and-destroy (ZR-45).
export const WEB_URL = 'https://proqltc-prog.github.io/seed-and-destroy/';
// The app on Google Play (ZR-82): friend invites point here, never to the
// web version, so an invited friend installs the app.
export const APP_ID = 'be.proqltc.seedanddestroy';
export const APP_STORE_URL = ''; // the iPhone app, once it is in the App Store (ZR-153)
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${APP_ID}`;
export const BACKEND_URL = 'https://cmmgsnkvqcvjsxldflvo.supabase.co';
export const BACKEND_KEY = 'sb_publishable_n0s3szVue9P5xeMQm-gB_w_qddLZc4J';

// Logical canvas size; the canvas is scaled for high-DPI screens.
// The terms (ZR-165): the version shown, written down when the player accepts,
// and the oldest accepted version that still counts. Raise TERMS_ASK_FROM only
// for a new text that needs a new agreement.
export const TERMS_VERSION = '1.3';
export const TERMS_ASK_FROM = '1.3';

export const W = 360;
export const H = 640;

// Physics and level settings.
export const GRAVITY = 1500; // px/s²
export const SWIM = -430; // impulse on tap
export const SPEED_START = 150; // scroll speed at the start of a run (px/s)
export const SPEED_MAX = 150; // highest scroll speed: the same as the start, a fixed speed like Flappy Bird (ZR-63, was 260)
export const SPEED_RAMP_SCORE = 100; // score at which the highest speed is reached
export const GATE_W = 64;
export const GATE_SPACING = 210;
export const GATE_MAX_STEP = 170; // a new opening is at most this far above or below the previous one (ZR-61)
// Gate openings vary at random (big, small, big ...) around an average that
// shrinks with the score. The minimum keeps every opening comfortably passable
// (the cell is 26 px high).
export const GAP_MEAN_START = 190; // average opening at score 0
export const GAP_MEAN_END = 155; // average opening once the game is hard
export const GAP_SHRINK_SCORE = 60; // score at which the average reaches GAP_MEAN_END
export const GAP_VARIATION = 35; // openings vary up to this much around the average
export const GAP_MIN = 130; // never smaller than this
// Variety in a run (ZR-114). Every ZONE_GATES gates the run enters the next
// of ZONE_COUNT zones (colours, decor and walls; no names on screen); the
// colours change over ZONE_FADE seconds. From MOVING_MIN_SCORE a gate can
// move: its opening slides MOVING_AMP up and down over MOVING_PERIOD seconds.
// From VALVE_MIN_SCORE a gate can be a valve: its opening widens and narrows
// by VALVE_AMP over VALVE_PERIOD seconds, never below GAP_MIN. Never two
// special gates in a row, none in a new player's first run.
export const ZONE_GATES = 25;
export const ZONE_COUNT = 5;
export const ZONE_FADE = 2;
export const MOVING_MIN_SCORE = 15;
export const MOVING_CHANCE = 0.25;
export const MOVING_AMP = 40;
export const MOVING_PERIOD = 2.5;
export const VALVE_MIN_SCORE = 30;
export const VALVE_CHANCE = 0.2;
export const VALVE_AMP = 30;
export const VALVE_PERIOD = 2.4;
// Floaters (white blood cells, fungi, pills, rings) come at most every
// FLOATER_EVERY gates (ZR-114); rival sperm cells as before.
export const FLOATER_EVERY = 3;
export const GAP_MAX = 230; // never larger than this

// A readable screen (ZR-137): the calmer picture of a weapon boost fades in
// and out over CALM_FADE seconds (src/calm.js); "N to go" shows for the last
// RECORD_NEAR points before the record (src/ghost.js).
export const CALM_FADE = 0.2;
export const RECORD_NEAR = 10;

// Hearts (lives). Since ZR-128 every heart beyond the player's own cell is a
// buddy swimming behind the player: 3 hearts = the player + 2 buddies.
export const START_HEARTS = 3;
export const MAX_HEARTS = 4; // pickups never raise hearts above this (3 buddies)
export const INVULNERABLE_TIME = 1.5; // seconds without damage after a hit
export const HEART_PICKUP_MIN_SCORE = 25; // pickups only appear once the game is harder
export const HEART_PICKUP_CHANCE = 0.03; // chance per new gate below RICH_SCORE, while below MAX_HEARTS (ZR-36)
export const HEART_PICKUP_CHANCE_DEEP = 0.03; // chance per new gate after gate RULE_FROM (ZR-140)
export const HEART_PICKUP_CHANCE_LATE = 0.06; // chance per new gate from RICH_SCORE on
export const PICKUP_R = 11;

// Enemies: rival sperm cells (fat and thin) and white blood cells.
// One may appear in the space after a new gate; touching one costs a heart.
export const ENEMY_MIN_SCORE = 3; // no enemies during the first gates
export const ENEMY_RAMP_SCORE = 80; // score at which enemies are most frequent and fastest
export const ENEMY_CHANCE_START = 0.35; // chance per new gate at ENEMY_MIN_SCORE
export const ENEMY_CHANCE_MAX = 0.8; // chance per new gate from ENEMY_RAMP_SCORE on
export const ENEMY_MARGIN = 50; // keep enemies this far from the top and bottom
export const WBC_SHARE = 0.35; // share of up-and-down floaters (white blood cells and, later, the foes below)
export const FAT_SHARE = 0.15; // share of fat sperm cells among all enemies (ZR-62, was 0.35); the rest are thin
export const WBC_R = 16;
// More variety among the up-and-down floaters (ZR-37): playful and a bit
// educational. They take the place of a white blood cell, so the number of
// enemies stays the same. Each kind joins from its score on with a weight;
// the white blood cell always has weight 1, so later the mix gets richer.
export const FLOATERS = [
  { kind: 'fungus', minScore: 20, weight: 0.6, r: 16 },
  { kind: 'pill', minScore: 40, weight: 0.5, r: 14 },
  { kind: 'ring', minScore: 60, weight: 0.5, r: 15 },
];
export const FAT_R = 15;
export const THIN_R = 8;
export const FAT_SWIM = 30; // own swimming speed: fat ones drift back faster
export const THIN_SWIM = 70;
// Pushing rival sperm cells (ZR-110): bumping into one costs no heart. A thin
// one shoots away at PUSH_THIN px/s and spins one full turn; a fat one slides
// only PUSH_FAT px/s and the player bounces off it at FAT_BOUNCE px/s
// (up or down, away from it). The push slows down by PUSH_DRAG per second;
// for BUMP_TIME seconds the same cell cannot be bumped again.
export const PUSH_THIN = 600;
export const PUSH_FAT = 110;
export const FAT_BOUNCE = 180; // a light bounce, well under a swim tap (was 380, too hard for the owner)
export const PUSH_DRAG = 3;
export const PUSH_SIDE = 0.8; // the push is at least this much up or down (ZR-110)
export const BUMP_TIME = 0.4;
// Bowling and splat (ZR-117): a thin rival still flying faster than
// FLING_MIN px/s after a push destroys every floater it hits ("STRIKE!",
// paid like a weapon kill) and sticks flat to the first gate wall it hits
// ("SPLAT!"): for SPLAT_TIME seconds it moves with the wall, slides
// SPLAT_SLIDE px down a side wall and fades out at the end; it is harmless
// meanwhile. The comic words pop up for COMIC_TIME seconds.
export const FLING_MIN = 200;
export const SPLAT_TIME = 1.1;
export const SPLAT_SLIDE = 26;
export const COMIC_TIME = 0.9;
export const COMIC_MARGIN = 50; // a comic word starts at least this far inside the screen
export const COMIC_LETTER = 6; // ...and at least this much per letter, for the long ones (ZR-132)
export const COMIC_WIDTH = 200; // px: a longer word gets smaller letters
// Cartoon walls (ZR-119): a gate wobbles like jelly for JELLY_TIME seconds
// after the player bumps into it or a rival splats against it.
export const JELLY_TIME = 0.5;
export const WBC_AMPLITUDE = 70; // white blood cells move this far up and down
export const WBC_OMEGA_START = 1.2; // up-and-down speed (rad/s) at the start
export const WBC_OMEGA_MAX = 3.5; // up-and-down speed from ENEMY_RAMP_SCORE on
export const PUFF_EVERY_MIN = 1.5; // fat ones puff every 1.5 to 3.5 seconds
export const PUFF_EVERY_RANGE = 2;
export const PUFF_TIME = 0.7; // a puff stays visible this long

// Start animation before every run (ZR-38): a group of sperm cells sets off
// together, the player breaks out ahead, and the egg (the goal) shows on the
// right before it moves off screen. A tap skips it.
export const LAUNCH_TIME = 2.2; // seconds until the run starts
export const LAUNCH_GROUP = 6; // sperm cells in the group besides the player
export const LAUNCH_BREAKOUT = 0.9; // seconds until the player breaks out
export const LAUNCH_EGG_LEAVE = 1.3; // seconds until the egg starts to move off
export const EGG_X = 285;
export const EGG_R = 36;

// Game over: a group of fast sperm cells overtakes the player, then a big
// fat one arrives late. The results do not wait for the fat one (ZR-136).
export const OVERTAKE_GROUP = 5; // cells in the fast group
export const OVERTAKE_GROUP_SPEED = 416; // px/s (30% faster since ZR-136, was 320)
export const OVERTAKE_FAT_DELAY = 0.5; // seconds before the fat one arrives (was 1.6)
export const OVERTAKE_FAT_SPEED = 170; // px/s
export const OVERTAKE_FAT_R = 22;
// The end of a run (ZR-136), see src/results.js. All in seconds.
export const DYING_TIME = 0.35; // taps do nothing: the last panic tap
export const ENDING_TIME = 1.4; // the scene is over; a tap skips it earlier
export const AD_NOTICE = 0.6; // the word "Ad" before an interstitial opens
export const AD_OPEN_MAX = 3; // an ad that did not open by then is given up
export const RESULT_LOCK = 0.25; // the buttons of the results wait this long
export const AD_LOCK = 0.5; // ... and this long after an ad

// Credits: earned in play, spent in the store (ZR-144, was 2). A run of
// RUN_FINISH_GATES gates or more pays RUN_FINISH_CREDITS on top.
export const CREDITS_PER_GATE = 3;
export const RUN_FINISH_GATES = 5;
export const RUN_FINISH_CREDITS = 10;

// Rewarded ads (ZR-14/15, AdMob in the Android app): a watched ad pays
// AD_REWARD credits, at most AD_DAILY per day and one every AD_COOLDOWN
// (ZR-67); the server holds the rule.
// Test builds (testers, website) always show Google's test ads, so nobody
// clicks live ads while testing (AdMob policy). Only the Play Store build is
// switched to live ads: `npm run android -- --release` sets AD_LIVE (ZR-46).
export const AD_REWARD = 200; // was 100 (ZR-109)
export const AD_DAILY = 4; // was 10 (ZR-147)
// Doubling the credits of the run that just ended (ZR-147): from
// AD_DOUBLE_MIN credits, at most AD_DOUBLE_MAX extra, AD_DOUBLE_DAILY a day.
export const AD_DOUBLE_MIN = 60;
export const AD_DOUBLE_MAX = 400;
export const AD_DOUBLE_DAILY = 4;
export const AD_COOLDOWN = 30 * 60 * 1000; // ms between two credit videos (ZR-67)
export const AD_CONTENT_RATING = 'ParentalGuidance'; // no ads with a higher rating (ZR-149)
export const AD_LIVE = false;
// The iPhone app only asks for ads that are not personalised (ZR-153): `npm run ios` switches this off.
export const AD_PERSONAL = true;
export const AD_TEST_UNIT = 'ca-app-pub-3940256099942544/5224354917';
export const AD_LIVE_UNITS = {
  credits: 'ca-app-pub-8394022188610476/2178261066', // "Credits filmpje": 10 a day, one per 30 min, +200 credits
  interstitial: 'ca-app-pub-8394022188610476/6342419089', // "Game over" interstitial (ZR-127)
  revive: 'ca-app-pub-8394022188610476/5190701126', // "Revive": one extra life per run (ZR-69)
};
// Google's test unit for interstitials, used by every build except the Play Store build.
export const AD_TEST_INTERSTITIAL = 'ca-app-pub-3940256099942544/1033173712';
// Interstitial (ZR-127, replaces the 10-runs limit of ZR-43): a full-screen
// ad between the end of a run and its results (ZR-136; never after "Again"),
// at most every INTERSTITIAL_EVERY game overs and INTERSTITIAL_PLAY seconds of
// real play, at least INTERSTITIAL_GAP after the last ad of any kind, at most
// INTERSTITIAL_DAILY per day, not after a new record, and never before the
// player finished INTERSTITIAL_FIRST_RUNS runs. A watched video starts the
// counts again, so who watches by choice sees fewer of these.
export const INTERSTITIAL_EVERY = 5;
export const INTERSTITIAL_GAP = 4 * 60 * 1000; // ms (was 3 minutes, ZR-136)
export const INTERSTITIAL_PLAY = 180; // seconds
export const INTERSTITIAL_DAILY = 8;
export const INTERSTITIAL_FIRST_RUNS = 10;
// Store rating (ZR-134): asked after a new record, never before the player
// finished REVIEW_FIRST_RUNS runs, and only once (ZR-160). While the store's
// window loads, taps wait at most REVIEW_HOLD, so it does not open in the
// middle of the next run.
export const REVIEW_FIRST_RUNS = 10;
export const REVIEW_HOLD = 2000; // ms
// Google's consent window and its ad choices load and open in one step that
// cannot be stopped (ZR-165). While it loads, taps wait at most WINDOW_HOLD,
// so it does not open in the middle of a run.
export const WINDOW_HOLD = 4000; // ms
// Revive (ZR-69): once per run, after the last heart, a video continues the
// run where it ended. The player has REVIVE_DECIDE_TIME seconds to choose;
// after the revive the cell has 1 heart, is invulnerable for
// REVIVE_INVULNERABLE seconds and enemies within REVIVE_CLEAR_RADIUS vanish.
export const REVIVE_DECIDE_TIME = 10;
export const REVIVE_INVULNERABLE = 2;
export const REVIVE_CLEAR_RADIUS = 160;
// Not offered after a failed start or more than a few times a day (ZR-136).
export const REVIVE_MIN_GATES = 10;
export const REVIVE_DAILY = 8;
// Streak bonus (ZR-23): gates in a row without losing a heart earn extra
// credits, STREAK_BONUS per gate after STREAK_START, twice that after
// STREAK_DOUBLE and three times after STREAK_TRIPLE (ZR-144). The server caps
// the bonus of a run with the same rule.
export const STREAK_START = 10;
export const STREAK_DOUBLE = 20;
export const STREAK_TRIPLE = 50;
export const STREAK_BONUS = 1;

// Mystery boxes: a green boost box starts the active boost, a red weapon box
// the active weapon (ZR-36). The game does not pause. Below RICH_SCORE boxes
// and hearts are rare; from there on, when the game is fast and busy, boost
// boxes and hearts come more often.
export const RICH_SCORE = 100;
export const MYSTERY_MIN_SCORE = 5; // no boxes during the first gates
export const BOOST_BOX_CHANCE = 0.03; // chance per new gate below RICH_SCORE, when no box is on screen
export const BOOST_BOX_CHANCE_DEEP = 0.04; // after gate RULE_FROM (ZR-140)
export const BOOST_BOX_CHANCE_LATE = 0.07; // from RICH_SCORE on
export const WEAPON_BOX_CHANCE = 0.13; // chance per new gate, at any score (0.03 before ZR-128, 0.1 before ZR-131)
export const MYSTERY_R = 15;

// Boost effects
export const SHIELD_TIME = 5; // seconds of invulnerability (boost-shield)
export const DOUBLE_TIME = 20; // seconds of double score (boost-double)

// Weapon effects. `gates`: how many gates it can destroy; `time`: seconds.
// Weapon times since ZR-65, 60% longer since ZR-128 and a quarter longer again since ZR-131. No weapon removes gate walls any more: the rockets blast the opening
// wider (ZR-77); the sword, the guns and the laser destroy flying objects only (ZR-55, ZR-76).
export const WEAPON_FX = {
  'weapon-sword': { kind: 'melee', time: 10, gates: 0, reach: 70 },
  'weapon-handgun': { kind: 'gun', time: 10, gates: 0, fireEvery: 0.3, spread: 0 },
  'weapon-standard': { kind: 'gun', time: 16, gates: 0, fireEvery: 0.45, spread: 0, pellets: 3, fan: 170 }, // shotgun (ZR-54)
  'weapon-minigun': { kind: 'gun', time: 16, gates: 0, fireEvery: 0.07, spread: 90 },
  // Rockets (ZR-77): `rockets` shots, at most one per `every` s, each at the next wall within
  // `range` px; the hit widens that opening by `widen` and a shockwave of `blast` px destroys enemies.
  // `into`: how far past the edge of the opening the rocket hits the wall (ZR-81).
  'weapon-missile': { kind: 'missile', time: 24, gates: 0, rockets: 6, every: 1, range: 260, widen: 0.6, blast: 110, into: 24 },
  // Chain laser (ZR-78): after a 0.5 s charge-up, every `every` s a zap hits the nearest enemy
  // ahead and jumps to the nearest enemy within `chainRange` px, `chain` enemies at most.
  'weapon-laser': { kind: 'laser', time: 20, gates: 0, charge: 0.5, every: 0.5, chain: 3, chainRange: 150 },
};
// Where shots leave each held weapon (ZR-72): the end of the barrel, the tip
// of the launcher or of the laser gun. Offsets from the cell centre; rx and ry
// add that many cell radii (the guns sit at the front of the cell, the
// launcher on its shoulder).
export const WEAPON_MUZZLE = {
  'weapon-handgun': { x: 13, y: 3, rx: 1, ry: 0 },
  'weapon-standard': { x: 22, y: 4, rx: 1, ry: 0 },
  'weapon-minigun': { x: 22, y: 6, rx: 1, ry: 0 },
  'weapon-missile': { x: 27, y: -2.5, rx: 0, ry: -1 },
  'weapon-laser': { x: 17, y: 4, rx: 1, ry: 0 },
};
export const BULLET_SPEED = 600; // px/s
export const MISSILE_SPEED = 520; // px/s
export const BURST_TIME = 0.4; // seconds a destroyed thing keeps flashing
// Floaters (ZR-111): they laugh for LAUGH_TIME seconds after the player lost
// a heart, and a destroyed obstacle plays a WRECK_TIME animation, of the weapon that hit it (ZR-130).
export const LAUGH_TIME = 1.5;
// Play first (ZR-112): a new player's first run starts right after the
// language. The hand stays until TUTORIAL_TAPS taps; each tip shows once,
// for TIP_TIME seconds.
export const TUTORIAL_TAPS = 3;
export const TIP_TIME = 2.5;
export const WRECK_TIME = 0.6;
// Impact effects (ZR-73): sparks and debris fly apart and fade in SPARK_TIME;
// a destroyed enemy flashes white for FLASH_TIME. At most SPARK_MAX pieces
// at once, so older phones stay smooth.
export const SPARK_TIME = 0.4;
export const FLASH_TIME = 0.15;
export const SPARK_MAX = 120;
export const SPARK_DRAG = 3; // per second: pieces slow down as they fly
export const ZAP_TIME = 0.25; // seconds a chain-laser bolt keeps glowing (ZR-78)
// The colour of the pieces per kind of enemy or floater.
export const DEBRIS_COLORS = {
  thin: '#dfe7f2', fat: '#ffd9a8', wbc: '#f4f7ff', fungus: '#9be36b', pill: '#ff6f9c', ring: '#c483ff', // the ring looks like a bacterium (ZR-123)
};
// Extra credits (ZR-64): a heart while all hearts are full, and every enemy
// destroyed by a weapon, together at most WEAPON_CREDITS_MAX per weapon boost.
// The most per run is in src/credits.js. Halved in ZR-144: gates pay more now.
export const HEART_FULL_CREDITS = 15;
export const KILL_CREDITS = 5;
export const WEAPON_CREDITS_MAX = 50;
export const BUDDY_KILL_CREDITS = 1; // an enemy destroyed by a buddy or by its revenge (ZR-128)
export const POPUP_TIME = 0.9; // seconds a "+10" stays on screen
export const POPUP_RISE = 40; // px a popup floats up during that time

// Buddies (ZR-128): small cells behind the player, one per heart beyond the
// player's own. BUDDY_SLOTS: where each one swims, [dx, dy] from the player's
// path (two wingmen, then rows further back); later buddies go further back.
export const BUDDY_SLOTS = [[-40, -34], [-40, 34], [-82, 0], [-82, -58], [-82, 58], [-122, -30], [-122, 30]];
export const BUDDY_SCALE = 0.68; // size of a buddy compared with the player's cell
export const BUDDY_SPACE = 28; // px a buddy keeps from the others
export const BUDDY_HUNT = 120; // px up or down from the path an armed buddy goes for a target
export const BUDDY_WALL = 10; // px a buddy stays inside an opening
// A buddy's weapon during a weapon boost: seconds between shots and the kind of
// shot. Never the sword; any of these, owned or not.
export const BUDDY_GUNS = {
  'weapon-handgun': { every: 0.8, shot: 'aimed' },
  'weapon-standard': { every: 1.3, shot: 'fan' },
  'weapon-minigun': { every: 0.16, shot: 'spray' },
  'weapon-missile': { every: 2, shot: 'rocket' },
  'weapon-laser': { every: 1.6, shot: 'zap', range: 260 },
};
export const BUDDY_AIM_MAX = 260; // px/s: the steepest up or down a buddy aims a bullet
export const REVENGE_RADIUS = 95; // px around the player: a lost buddy destroys the floaters there
export const ANGEL_TIME = 2.6; // seconds a lost buddy floats up as an angel
export const ANGEL_TUMBLE = 0.45; // seconds it tumbles before it becomes an angel
// The weapon boost brings more action (ZR-128): a wave of obstacles when it
// starts, a new one every BOOST_STREAM_EVERY (+ random BOOST_STREAM_RANGE) s,
// and an obstacle after almost every gate.
export const BOOST_WAVE = 6; // obstacles in the wave at most, one after each gate ahead
export const BOOST_WAVE_RIVALS = 4; // rivals from the front when the gates ahead hold fewer
export const BOOST_STREAM_EVERY = 0.55;
export const BOOST_STREAM_RANGE = 0.4;
export const BOOST_ENEMY_CHANCE = 0.95; // chance of an obstacle after a gate during the boost, at least
export const BOOST_ENEMY_SCORE = 13; // obstacles in the boost are picked as if the score were at least this
// Buddies talk (ZR-128): a speech bubble stays SAY_TIME s; after a line the
// others wait TALK_PAUSE s, except at important moments; now and then a line
// without a reason every IDLE_MIN + random IDLE_RANGE s.
export const SAY_TIME = 1.6;
export const SAY_LETTER = 0.04; // seconds longer per letter after the first SAY_SHORT, to read a long quote (ZR-132)
export const SAY_SHORT = 16;
// A buddy comments on something that comes into view every SEE_EVERY + random
// SEE_RANGE s; with a weapon SEE_ARMED of those remarks are about the hunt.
export const SEE_EVERY = 4.5;
export const SEE_RANGE = 4;
export const SEE_ARMED = 0.5;
export const PUSH_TALK = 0.5; // this part of the pushes gets a comment: not every time the same kind of joke
export const TALK_PAUSE = 2.2;
export const IDLE_MIN = 7;
export const IDLE_RANGE = 6;
export const MILESTONE = 10; // every so many gates one buddy shouts the number
export const CLOSE_CALL = 5; // px: passing a wall closer than this is a close call
export const TRICK_MIN = 6; // a buddy loops every TRICK_MIN + random TRICK_RANGE s
export const TRICK_RANGE = 9;
export const TRICK_TIME = 0.7;
// The big comic word on a push or bounce: a bounce off a fat rival BAM_FAT of
// the time, a push BAM_PUSH; never two within BAM_PAUSE s; the rare word at
// most once per BAM_RARE_PAUSE s.
export const BAM_FAT = 0.5;
export const BAM_PUSH = 0.25;
export const BAM_PAUSE = 1.5;
export const BAM_RARE = 0.15;
export const BAM_RARE_PAUSE = 20;
export const BAM_TIME = 0.9;

// Slipstream (ZR-138): passing a wall within SLIP_WALL px pays SLIP_CREDITS,
// within SLIP_WALL_TIGHT px SLIP_CREDITS_TIGHT; an obstacle that costs a
// heart within SLIP_OBSTACLE px pays SLIP_CREDITS. At least SLIP_PAUSE s apart.
export const SLIP_WALL = 10;
export const SLIP_WALL_TIGHT = 5;
export const SLIP_OBSTACLE = 8;
export const SLIP_CREDITS = 3;
export const SLIP_CREDITS_TIGHT = 6;
export const SLIP_PAUSE = 0.4;
// Roles of the buddies (ZR-139): the scout pulls boxes and lost buddies
// within SCOUT_REACH px at SCOUT_SPEED px/s; the guardian takes one bounce
// off a fat rival per GUARD_PAUSE s.
export const SCOUT_REACH = 60;
export const SCOUT_SPEED = 220;
export const GUARD_PAUSE = 20;
// Super boxes (ZR-139): a mystery box is one with SUPER_CHANCE, and always
// after SUPER_SURE - 1 ordinary ones. On top of the chosen boost or weapon it
// gives more time (or rockets), credits, or a short shield.
export const SUPER_CHANCE = 0.2;
export const SUPER_SURE = 6;
export const SUPER_LONGER = 0.45; // shares of the three surprises
export const SUPER_LOOT = 0.35; // the rest is the shield
export const SUPER_TIME = 1.3;
export const SUPER_ROCKETS = 2;
export const SUPER_CREDITS = 15;
export const SUPER_SHIELD = 3;

// The extra rules after gate RULE_FROM (ZR-140): a new one every RULE_EVERY
// gates, two at once after gate RULE_PAIRS_FROM, announced for RULE_NOTICE s.
// A gate is special with RULE_CHANCE, at least RULE_REST plain ones apart.
export const RULE_FROM = 100;
export const RULE_PAIRS_FROM = 200;
export const RULE_EVERY = 25;
export const RULE_NOTICE = 1.5;
export const RULE_CHANCE = 0.75;
export const RULE_REST = 2;
// The current moves rivals and obstacles CURRENT_SPEED px/s up or down and
// turns every CURRENT_TIME s.
export const CURRENT_SPEED = 35;
export const CURRENT_TIME = 4;
// A tilting gate swings at most TILT_MAX to each side in TILT_PERIOD s; its
// opening is TILT_ROOM px wider.
export const TILT_MAX = (19 * Math.PI) / 180;
export const TILT_PERIOD = 3;
export const TILT_ROOM = 20;
// A shadow gate is SHADOW_ALPHA solid beyond SHADOW_FAR px from the player
// and fully solid from SHADOW_NEAR px.
export const SHADOW_ALPHA = 0.35;
export const SHADOW_FAR = 220;
export const SHADOW_NEAR = 110;

export const BUBBLE_COUNT = 26;
export const MAX_DPR = 3;
export const MAX_DT = 1 / 30;
