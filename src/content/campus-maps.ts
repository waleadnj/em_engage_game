/**
 * Campus maps and the places on them. The picture and the places are separate, so a new picture
 * only needs new positions. Add another campus by adding another entry.
 *
 * DRAFT TEXT: written from Stockton's public pages, listed in docs/campus-map.md. The university
 * needs to confirm it before students see it.
 */
export type Place = {
  id: string;
  name: string;
  /** Where to land, in map units from the top left. */
  x: number;
  y: number;
  /** What's there. */
  about: string;
  funFact: string;
  /** Describes the place without naming it. */
  clue: string;
};

export type CampusMap = {
  id: string;
  name: string;
  image: string;
  width: number;
  height: number;
  /** Where the osprey starts. */
  start: { x: number; y: number };
  places: Place[];
};

export const campusMaps: CampusMap[] = [
  {
    id: "galloway",
    name: "Galloway",
    image: "/maps/galloway.webp",
    width: 1650,
    height: 1275,
    start: { x: 1190, y: 530 },
    places: [
      {
        id: "campus-center",
        name: "Campus Center",
        x: 1140,
        y: 797,
        about: "Admissions, the bookstore, a food court, a coffee house, a game room and a theatre, all in one building.",
        funFact: "It opened on Commencement Day, May 7, 2011, and covers 154,000 square feet.",
        clue: "You're here for a visit and need the Admissions office. You could also have lunch and see a show without going outside.",
      },
      {
        id: "arts-sciences",
        name: "Arts and Sciences Building",
        x: 1398,
        y: 764,
        about: "Classrooms and faculty offices at the east end of the main academic buildings.",
        funFact: "It was designed by the renowned architect Michael Graves and opened in April 1996.",
        clue: "A famous architect, Michael Graves, designed this one. Look at the end of the academic buildings.",
      },
      {
        id: "health-sciences",
        name: "John F. Scarpa Health Sciences Center",
        x: 1296,
        y: 980,
        about: "Home of the School of Health Sciences, with labs for physical and occupational therapy.",
        funFact: "Its simulation suite has mock patient rooms, so students can practice caring for simulated patients.",
        clue: "You want to practice caring for patients in rooms where nobody is really sick.",
      },
      {
        id: "west-quad",
        name: "West Quad",
        x: 886,
        y: 826,
        about: "Health Services and classrooms.",
        funFact: "Health Services is on the first floor, in room 108.",
        clue: "You wake up with a sore throat. Which building has Health Services?",
      },
      {
        id: "sports-center",
        name: "Sports Center",
        x: 957,
        y: 966,
        about: "Athletics and Recreation, plus a fitness center.",
        funFact: "It opened in May 2000. The same project gave the campus a new running track.",
        clue: "Athletics and Recreation has its home here, right beside the stadium.",
      },
      {
        id: "trlc",
        name: "Townsend Residential Life Center (TRLC)",
        x: 655,
        y: 846,
        about: "An event space tucked between Oak Hall and Pine Hall.",
        funFact: "It opened in April 1987 as the Residential Life Center and was later named for Ann F. Townsend.",
        clue: "This event space was named for Ann F. Townsend. Look in the middle of a ring of residence halls.",
      },
      {
        id: "lodge",
        name: "The Lodge at Lakeside",
        x: 1095,
        y: 384,
        about: "The Market at the Lodge, Lakeside Street Subs and Residential Life offices.",
        funFact: "It opened in 1988 as a social space for students and faculty.",
        clue: "You're on the far side of Lake Fred, near the apartments, and you want a sub.",
      },
      {
        id: "usc1",
        name: "Unified Science Center 1",
        x: 1106,
        y: 924,
        about: "The School of Natural Sciences and Mathematics, with science labs and classrooms.",
        funFact: "It was dedicated on September 18, 2013, and covers 66,350 square feet.",
        clue: "Two science centers stand in a row. Find the older one, closer to the Campus Center.",
      },
      {
        id: "usc2",
        name: "Unified Science Center 2",
        x: 1156,
        y: 1022,
        about: "Teaching and research labs, including physics, organic chemistry, and anatomy and physiology.",
        funFact: "Its greenhouse has three temperature zones.",
        clue: "Somewhere in this building, plants are growing in three different climates.",
      },
      {
        id: "building-71",
        name: "Building 71",
        x: 1568,
        y: 264,
        about: "Campus Police.",
        funFact: "Its neighbor is Building 70, home of Facilities and Operations.",
        clue: "You need to talk to Campus Police in person. Look across the road from the housing, at the edge of campus.",
      },
    ],
  },
];

export const findMap = (id: string) => campusMaps.find((map) => map.id === id);
