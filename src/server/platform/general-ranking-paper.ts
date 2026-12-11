import { createHash } from "node:crypto";
import type { MarkedWeeklyQuestion } from "@/shared/sunday-exam";

// The first choice is the key in the editorial bank. Both questions and choices
// are ordered independently for each sitting before the paper is frozen.
const generalItems = [
  [
    "Which line divides Earth into the Northern and Southern Hemispheres?",
    "Equator",
    "Prime meridian",
    "Tropic of Cancer",
    "Arctic Circle",
  ],
  [
    "Which ocean lies between eastern Africa and western Australia?",
    "Indian Ocean",
    "Pacific Ocean",
    "Atlantic Ocean",
    "Arctic Ocean",
  ],
  [
    "Which mountain range separates much of the Indian subcontinent from the Tibetan Plateau?",
    "Himalayas",
    "Alps",
    "Andes",
    "Urals",
  ],
  [
    "On a map with north at the top, which direction is halfway between south and east?",
    "Southeast",
    "Southwest",
    "Northeast",
    "Northwest",
  ],
  [
    "Which continent contains the Sahara?",
    "Africa",
    "Asia",
    "Australia",
    "South America",
  ],
  ["Which river flows through Paris?", "Seine", "Thames", "Rhine", "Danube"],
  [
    "What does a contour line on a topographic map connect?",
    "Points at equal elevation",
    "Places with equal rainfall",
    "Cities of equal population",
    "Rivers with equal flow",
  ],
  [
    "Which country contains the city of Kyoto?",
    "Japan",
    "China",
    "Vietnam",
    "Thailand",
  ],
  [
    "Which rock forms when lava cools and solidifies?",
    "Igneous rock",
    "Sedimentary rock",
    "Metamorphic rock",
    "Limestone from shells",
  ],
  [
    "Which imaginary line is at zero degrees longitude?",
    "Prime meridian",
    "Equator",
    "International Date Line",
    "Tropic of Capricorn",
  ],
  [
    "Which Indian city is home to the Gateway of India?",
    "Mumbai",
    "New Delhi",
    "Chennai",
    "Kolkata",
  ],
  [
    "In which present-day country did the ancient Olympic Games originate?",
    "Greece",
    "Italy",
    "Egypt",
    "Spain",
  ],
  [
    "What is the name of the lower house of India's Parliament?",
    "Lok Sabha",
    "Rajya Sabha",
    "Vidhan Parishad",
    "Gram Sabha",
  ],
  [
    "Which document begins its preamble with ‘We, the people of India’?",
    "The Constitution of India",
    "The Indian Evidence Act",
    "The Indian Independence Act",
    "The Charter Act",
  ],
  [
    "Which instrument measures atmospheric pressure?",
    "Barometer",
    "Anemometer",
    "Hygrometer",
    "Thermometer",
  ],
  [
    "Which gas do plants take in during photosynthesis to make sugars?",
    "Carbon dioxide",
    "Oxygen",
    "Helium",
    "Nitrogen",
  ],
  ["What is the SI unit of electric current?", "Ampere", "Volt", "Ohm", "Watt"],
  [
    "Which organ pumps blood around the human body?",
    "Heart",
    "Lung",
    "Liver",
    "Kidney",
  ],
  [
    "What changes when water freezes into ice?",
    "Its physical state",
    "Its chemical formula",
    "The number of oxygen atoms in a molecule",
    "The identity of its elements",
  ],
  [
    "Which planet lies between Earth and Jupiter?",
    "Mars",
    "Venus",
    "Mercury",
    "Saturn",
  ],
  [
    "Which part of a flowering plant usually absorbs water from soil?",
    "Roots",
    "Petals",
    "Anthers",
    "Fruit",
  ],
  [
    "Which material is strongly attracted to a typical classroom magnet?",
    "Iron",
    "Glass",
    "Copper",
    "Wood",
  ],
  [
    "Which movement produces Earth's day and night?",
    "Rotation about its axis",
    "Orbit around the Sun",
    "Motion of the Moon",
    "Expansion of its atmosphere",
  ],
  [
    "Which of these is an example of an inclined plane?",
    "A ramp",
    "A cogwheel",
    "A pulley",
    "A spring",
  ],
  [
    "What process turns water vapour into liquid droplets?",
    "Condensation",
    "Evaporation",
    "Melting",
    "Sublimation",
  ],
  [
    "Which instrument separates white light into a spectrum by refraction?",
    "A glass prism",
    "A plane mirror",
    "A tuning fork",
    "A compass",
  ],
  [
    "Which component stores the electrical energy in a charged battery primarily as another form of energy?",
    "Its chemical system",
    "Its plastic case",
    "Its label",
    "Its external wire",
  ],
  [
    "What is the basic unit of life?",
    "Cell",
    "Tissue",
    "Organ",
    "Organ system",
  ],
  [
    "Which word most nearly means ‘concise’?",
    "Brief",
    "Vague",
    "Elaborate",
    "Frequent",
  ],
  [
    "Which word is the opposite of ‘expand’?",
    "Contract",
    "Extend",
    "Enlarge",
    "Broaden",
  ],
  [
    "Choose the correctly spelled word.",
    "Necessary",
    "Neccessary",
    "Necesary",
    "Neccesary",
  ],
  [
    "Which sentence uses the past tense?",
    "Mira walked home.",
    "Mira walks home.",
    "Mira will walk home.",
    "Mira is walking home.",
  ],
  [
    "Which word names a person who writes a play?",
    "Playwright",
    "Conductor",
    "Curator",
    "Cartographer",
  ],
  [
    "Choose the correct plural of ‘criterion’.",
    "Criteria",
    "Criteries",
    "Criterias",
    "Criteriones",
  ],
  [
    "Which word links two ideas that contrast?",
    "However",
    "Therefore",
    "Furthermore",
    "Consequently",
  ],
  [
    "Which sentence uses an apostrophe for possession?",
    "The dog's collar is red.",
    "The dogs are running.",
    "The dog is barking.",
    "The dogs ran home.",
  ],
  [
    "Complete the analogy. A thermometer measures temperature. A clock measures what?",
    "Time",
    "Speed",
    "Mass",
    "Distance",
  ],
  [
    "Which word means ‘able to be heard’?",
    "Audible",
    "Edible",
    "Visible",
    "Legible",
  ],
  [
    "Four books are arranged by title. Which title comes first alphabetically?",
    "Beacon",
    "Birch",
    "Boulder",
    "Breeze",
  ],
  [
    "Which word describes a statement that can be tested by observation?",
    "Empirical",
    "Fictional by definition",
    "Unobservable",
    "Metaphorical by definition",
  ],
  [
    "A meeting must happen after lunch and before a workshop. Which order works?",
    "Lunch, meeting, workshop",
    "Meeting, lunch, workshop",
    "Workshop, lunch, meeting",
    "Lunch, workshop, meeting",
  ],
  [
    "All blue folders are labelled. Some labelled folders are empty. Which statement must be true?",
    "Every blue folder has a label.",
    "All empty folders are blue.",
    "Some blue folders must be empty.",
    "All labelled folders are blue.",
  ],
  [
    "A bag contains only red and blue counters, with at least three of each. How many blind draws guarantee a matching pair?",
    "3",
    "2",
    "4 are always necessary",
    "6 are always necessary",
  ],
  [
    "In a code each letter advances one place in the alphabet. Which is the code for MAP?",
    "NBQ",
    "LBP",
    "NBR",
    "MAQ",
  ],
  [
    "You face west, turn right, then make a half-turn. Which direction are you facing?",
    "South",
    "North",
    "East",
    "West",
  ],
  [
    "Which pair has the same relationship as ‘page to book’?",
    "Brick to wall",
    "Author to novel",
    "Key to lock",
    "Pen to ink",
  ],
  [
    "A train leaves before a bus. The bus leaves before a ferry. Which leaves last?",
    "Ferry",
    "Train",
    "Bus",
    "They leave together",
  ],
  [
    "Which figure has exactly three lines of symmetry?",
    "Equilateral triangle",
    "Square",
    "Non-square rectangle",
    "Regular pentagon",
  ],
  [
    "Which measure is the middle value of an ordered data set with an odd number of values?",
    "Median",
    "Range",
    "Mean",
    "Mode",
  ],
  [
    "What does the denominator of a fraction specify?",
    "The number of equal parts in one whole",
    "The number of parts selected",
    "The difference between two parts",
    "The value of the whole in metres",
  ],
  [
    "Which set contains only prime numbers?",
    "2, 3, 5",
    "1, 2, 3",
    "3, 6, 9",
    "5, 7, 10",
  ],
  [
    "If both dimensions of a rectangle double, its area is multiplied by what?",
    "4",
    "2",
    "6",
    "8",
  ],
  [
    "Which unit is appropriate for the capacity of a water bottle?",
    "Millilitres",
    "Millimetres",
    "Square metres",
    "Grams per litre",
  ],
  [
    "A fair six-sided die is rolled once. What is the chance of an even result?",
    "One half",
    "One third",
    "One sixth",
    "Two thirds",
  ],
  ["Which number is closest to one third?", "0.33", "0.30", "0.36", "0.40"],
  ["Which fraction is equivalent to 0.75?", "3/4", "2/3", "4/5", "7/10"],
] as const;

export function generalRankingPaper(
  day: string,
  reviewed: MarkedWeeklyQuestion[] = [],
): MarkedWeeklyQuestion[] {
  const key = (salt: string) =>
    createHash("sha256")
      .update(day + "/" + salt)
      .digest("hex");
  const order = <T>(
    items: readonly T[],
    identity: (item: T) => string,
    salt: string,
  ) =>
    items
      .map((item) => ({ item, sort: key(salt + identity(item)) }))
      .sort((a, b) => a.sort.localeCompare(b.sort))
      .map((x) => x.item);
  const n = (parseInt(key("quantity").slice(0, 5), 16) % 30) + 8;
  const arithmetic: string[][] = [
    [
      "A van travels at 60 km/h for " +
        n +
        " minutes. How far does it travel, in kilometres?",
      String(n),
    ],
    [
      "A notebook costs ₹" +
        n +
        ". What is the cost in rupees of seven notebooks?",
      String(7 * n),
    ],
    [
      "Which number follows " +
        n +
        ", " +
        (n + 4) +
        ", " +
        (n + 8) +
        ", " +
        (n + 12) +
        " if the same step continues?",
      String(n + 16),
    ],
    [
      "A rectangle is " +
        n +
        " cm long and 5 cm wide. What is its perimeter in centimetres?",
      String(2 * (n + 5)),
    ],
    [
      "A class collects " +
        5 * n +
        " tokens and shares them equally among five teams. How many tokens does one team get?",
      String(n),
    ],
    ["What is 20% of " + 10 * n + "?", String(2 * n)],
    [
      "What is the mean of " + (n - 3) + ", " + n + " and " + (n + 3) + "?",
      String(n),
    ],
    [
      "A bag has " +
        n +
        " red beads and twice as many blue beads. How many beads are there altogether?",
      String(3 * n),
    ],
    [
      "A cyclist rides " +
        3 * n +
        " km in three hours. What is the average speed in km/h?",
      String(n),
    ],
    [
      "Two consecutive integers sum to " +
        (2 * n + 1) +
        ". What is the larger integer?",
      String(n + 1),
    ],
  ].map(([q, value]) => [
    q,
    value,
    ...[-3, 2, 5].map((i) => String(Number(value) + i)),
  ]);
  const make = ([
    text,
    answer,
    ...rest
  ]: readonly string[]): MarkedWeeklyQuestion => {
    const id = "gr-" + key(text).slice(0, 18);
    const choices = order([answer, ...rest], (x) => x, text).map((value) => ({
      id: key(text + value).slice(0, 16),
      text: value,
    }));
    return {
      id,
      text,
      choices,
      correctId: choices.find((c) => c.text === answer)!.id,
    };
  };
  const seen = new Set<string>();
  const questions = [
    ...reviewed.slice(0, 30),
    ...arithmetic.map(make),
    ...order(generalItems, (x) => x[0], "editorial").map(make),
  ]
    .filter((q) => {
      const text = q.text.trim().toLowerCase();
      if (seen.has(text)) return false;
      seen.add(text);
      return true;
    })
    .slice(0, 50);
  return order(questions, (q) => q.id, "paper");
}
