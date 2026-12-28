// The morphing photo shapes of the story: spots of a Bengal's coat (see spots.ts), with the same number of points each, so their paths have
// the same commands and GSAP can tween one into another.
import { spotPath } from '../spots';

// Fuller than the kittens' spots (a rounded square under the wobble, not a circle): these frames hold whole cats, whose ears and paws must
// stay in. `wobble` is how far each of the 12 points of the edge stands out (+) or in (-), as a share of the radius.
const POINTS = 12;
const spot = (wobble: number[]) =>
  spotPath(
    Array.from({ length: POINTS }, (_, i) => {
      const a = (i / POINTS) * Math.PI * 2;
      const squareness = (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (-1 / 3);
      return 0.47 * squareness * (1 + wobble[i]);
    }),
    [1, 1],
    0,
  );
export const bigShapes = [
  spot([0.02, -0.03, -0.06, 0.01, 0.04, 0.02, -0.02, -0.07, 0.03, 0.04, -0.01, -0.04]),
  spot([-0.02, 0.03, 0.01, -0.05, -0.01, 0.04, 0.03, -0.02, -0.06, 0.01, 0.04, 0.02]),
  spot([0.04, 0.01, -0.02, 0.04, -0.02, -0.06, 0.02, 0.03, -0.01, -0.05, 0.02, 0.04]),
];
export const smallShapes = [
  spot([-0.04, 0.02, 0.04, 0.02, -0.08, -0.02, 0.04, 0.01, -0.05, 0.02, 0.04, -0.02]),
  spot([0.03, -0.06, 0.02, 0.04, 0.01, -0.03, -0.07, 0.03, 0.04, -0.02, -0.04, 0.02]),
  spot([0.01, 0.04, -0.04, -0.02, 0.04, 0.03, -0.01, -0.06, 0.02, 0.04, -0.07, 0.01]),
];
