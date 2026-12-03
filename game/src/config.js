// Track and race constants for Ember Ridge Grand Prix. One job: the numbers
// every other module agrees on, so a tweak here retunes the whole game.

/** Fixed step the world advances in; several per slow frame, none per fast one. */
export const STEP = 1 / 60;
/** Laps that win the race. */
export const LAPS = 3;
/** Cars on the grid, player included. */
export const CAR_COUNT = 4;
/** World size the track is drawn in; the renderer scales it to the canvas. */
export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1000;
/** Half the asphalt width, in world units. */
export const ROAD_HALF_WIDTH = 46;
/** How far past the asphalt a car may run before the wall stops it. */
export const RUNOFF = 30;
/** Player top speed, world units per second (~190 km/h on the readout). */
export const PLAYER_TOP_SPEED = 520;
/** Rivals' top speeds: each plays differently, the quickest on the straights. */
export const RIVAL_TOP_SPEEDS = [495, 480, 465];
/** Rival names, colours and driving styles, told apart by silhouette and pace. */
export const RIVALS = [
  { name: 'Vex', color: '#e5484d', accent: '#ffd166', skill: 0.95, aggression: 0.9 },
  { name: 'Mara', color: '#3a86ff', accent: '#ffffff', skill: 0.91, aggression: 0.7 },
  { name: 'Juno', color: '#f4a259', accent: '#2b2d42', skill: 0.87, aggression: 0.55 },
];
/** The player's car. */
export const PLAYER = { name: 'You', color: '#06d6a0', accent: '#073b4c' };
/** World units per second shown as one km/h on the speed readout. */
export const SPEED_TO_KMH = 0.36;
/** localStorage key for the best lap. */
export const BEST_KEY = 'ember-ridge-best-lap-ms';
/** The track's centreline, a closed loop. The start/finish straight runs
 *  along the bottom; the loop climbs to a hairpin at the top right, dives
 *  through an S in the middle, and sweeps back down the left side. */
export const CONTROL_POINTS = [
  [250, 780], [600, 820], [950, 800], [1250, 760], [1420, 620],
  [1440, 420], [1300, 280], [1050, 230], [800, 260], [620, 380],
  [480, 300], [330, 240], [220, 420], [180, 620],
];
