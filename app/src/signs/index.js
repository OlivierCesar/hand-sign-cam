// Register signs here. A sign module exports: id, label, score(hand) -> 0..1, anchor(hand) -> {x,y}.
import * as crossedFingers from './crossed-fingers.js';
import * as horns from './horns.js';
export const signs = [crossedFingers, horns];
