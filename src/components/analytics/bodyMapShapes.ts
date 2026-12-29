import type { MuscleGroup } from '../../types/exercise';

/**
 * Outlines for the body map, drawn on a 200 × 380 canvas. Each shape is the
 * figure's left half (x up to 100); the right half is the same shape mirrored,
 * so every muscle is drawn on both sides. Shapes without a muscle are body
 * parts (head, hands, knees, feet) that are always shown in the base colour.
 */
export interface BodyShape {
  d: string;
  muscle?: MuscleGroup;
  /** Drawn once on the centre line instead of mirrored */
  centred?: boolean;
}

const HEAD = 'M100,8 C111,8 118,17 118,30 C118,43 110,52 100,52 C90,52 82,43 82,30 C82,17 89,8 100,8 Z';
const HAND = 'M50,184 C45,192 44,204 47,214 C50,220 57,219 59,212 L62,198 L60,184 Z';
const ELBOW = 'M57,134 C55,137 55,140 56,143 L67,143 C68,140 68,137 67,134 Z';
const KNEE = 'M76,266 C75,272 76,278 78,282 L91,282 C93,278 93,272 92,266 Z';
const FOOT = 'M76,350 L90,350 C93,358 96,366 93,372 L73,372 C70,364 72,356 76,350 Z';

const SIDE_DELT = 'M70,68 C58,68 49,78 49,92 C49,96 51,98 54,98 C54,86 60,76 72,70 Z';

export const FRONT_SHAPES: BodyShape[] = [
  { d: HEAD, centred: true },
  { d: 'M90,50 L110,50 L112,62 C106,65 94,65 88,62 Z', muscle: 'neck', centred: true },
  { d: 'M88,60 C84,64 78,67 72,69 L84,70 C88,68 90,65 90,61 Z', muscle: 'traps' },
  { d: SIDE_DELT, muscle: 'side-delts' },
  { d: 'M72,70 C61,76 55,86 55,98 L66,94 C67,85 71,78 79,72 Z', muscle: 'front-delts' },
  { d: 'M81,71 L99,71 L99,85 L71,88 C71,80 75,74 81,71 Z', muscle: 'upper-chest' },
  { d: 'M71,90 L99,87 L99,99 L74,102 C71,98 70,94 71,90 Z', muscle: 'mid-chest' },
  { d: 'M75,104 L99,101 L99,110 C90,114 81,112 77,108 Z', muscle: 'lower-chest' },
  { d: 'M57,100 C53,110 53,122 57,132 L67,132 C69,121 68,108 66,96 Z', muscle: 'biceps' },
  { d: ELBOW },
  { d: 'M56,145 C52,156 50,168 50,182 L56,182 C57,168 59,156 62,145 Z', muscle: 'brachioradialis' },
  { d: 'M63,145 C63,157 61,170 58,182 L62,182 C66,170 69,157 68,145 Z', muscle: 'forearms' },
  { d: HAND },
  { d: 'M88,114 L99,114 L99,140 L87,140 C86,131 86,122 88,114 Z', muscle: 'upper-abs' },
  { d: 'M87,142 L99,142 L99,174 C94,174 90,170 88,163 C87,156 86,149 87,142 Z', muscle: 'lower-abs' },
  { d: 'M77,112 C80,115 83,115 85,114 C84,130 84,148 86,162 C81,157 77,148 76,138 C75,129 75,120 77,112 Z', muscle: 'obliques' },
  { d: 'M75,156 C71,168 69,180 69,194 L76,188 C78,178 81,170 85,166 Z', muscle: 'abductors' },
  { d: 'M77,190 C71,206 71,236 76,264 L91,264 C94,242 94,214 93,186 C88,178 82,180 77,190 Z', muscle: 'quads' },
  { d: 'M95,180 L99,178 L99,238 C96,236 95,228 94,218 C94,206 94,192 95,180 Z', muscle: 'adductors' },
  { d: KNEE },
  { d: 'M77,285 C71,300 72,322 78,346 L88,346 C92,322 92,300 90,285 Z', muscle: 'calves' },
  { d: FOOT },
];

export const BACK_SHAPES: BodyShape[] = [
  { d: HEAD, centred: true },
  { d: 'M90,50 L110,50 L111,58 C105,61 95,61 89,58 Z', muscle: 'neck', centred: true },
  { d: 'M89,57 C86,63 80,67 72,69 C82,72 90,76 99,90 L99,57 Z', muscle: 'traps' },
  { d: SIDE_DELT, muscle: 'side-delts' },
  { d: 'M72,70 C61,76 55,86 55,98 L66,94 C67,86 71,79 78,74 Z', muscle: 'rear-delts' },
  { d: 'M80,75 C88,79 94,85 99,93 L99,108 L91,106 C86,96 82,86 80,75 Z', muscle: 'rhomboids' },
  { d: 'M78,77 C80,90 85,100 90,108 L82,118 C75,110 71,98 70,86 C72,81 75,78 78,77 Z', muscle: 'lats-upper' },
  { d: 'M83,120 L91,110 L92,150 C85,145 80,136 78,126 Z', muscle: 'lats-lower' },
  { d: 'M93,110 L99,110 L99,158 L93,158 C92,142 92,126 93,110 Z', muscle: 'erector-spinae' },
  { d: 'M57,100 C53,110 53,122 57,132 L67,132 C69,121 68,108 66,96 Z', muscle: 'triceps' },
  { d: ELBOW },
  { d: 'M56,145 C52,157 50,169 50,182 L60,182 C63,170 67,158 68,145 Z', muscle: 'forearms' },
  { d: HAND },
  { d: 'M77,150 C80,153 86,156 92,158 L80,166 C77,162 76,156 77,150 Z', muscle: 'abductors' },
  { d: 'M80,168 L93,160 L99,162 L99,198 C92,202 84,200 79,194 C76,186 76,176 80,168 Z', muscle: 'glutes' },
  { d: 'M79,200 C74,220 74,244 78,264 L92,264 C94,244 94,222 95,202 C89,204 84,203 79,200 Z', muscle: 'hamstrings' },
  { d: 'M97,202 L99,201 L99,240 C97,236 96,224 97,202 Z', muscle: 'adductors' },
  { d: KNEE },
  { d: 'M77,285 C71,300 72,322 78,346 L89,346 C94,322 95,300 90,285 Z', muscle: 'calves' },
  { d: FOOT },
];
