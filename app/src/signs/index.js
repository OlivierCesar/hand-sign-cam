// Register signs here. A sign module exports: id, label, score(hand) -> 0..1, anchor(hand) -> {x,y}, optional pair (two hands).
import * as crossedFingers from './crossed-fingers.js';
import * as twoIndex from './two-index.js';
export const signs = [crossedFingers, twoIndex];
