/**
 * Campus maps. Staff edit the places on each map on the site, under Places.
 * Add another campus by adding its picture to public/maps and another entry here.
 */
export type CampusMap = {
  id: string;
  name: string;
  image: string;
  /** The picture's size in map units, which place positions use. */
  width: number;
  height: number;
  /** Where the osprey starts. */
  start: { x: number; y: number };
};

export const campusMaps: CampusMap[] = [
  {
    id: "galloway",
    name: "Galloway",
    image: "/maps/galloway.webp",
    width: 1650,
    height: 1275,
    start: { x: 1190, y: 530 },
  },
];

export const findMap = (id: string) => campusMaps.find((map) => map.id === id);
