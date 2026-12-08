import type { IconName } from "./Icon";

type Pathway = {
  id: string;
  label: string;
  icon: IconName;
  title: string;
  description: string;
  exams: [string, string, string][];
  guidance: [string, string, string];
  goal: string;
  lesson: string;
  study: string;
  review: string;
  topic: string;
  question: string;
  answers: string[];
  correct: number;
  explanation: string;
};

export const pathways: Pathway[] = [
  {
    id: "entrance",
    label: "Entrance",
    icon: "cap",
    title: "University entrance",
    description:
      "Work backwards from the course you want. Engineering, medicine and university programmes use different papers. Choose a guide before you build your subject list.",
    exams: [
      ["JEE Main", "jee_main", "Engineering degrees"],
      ["NEET UG", "neet", "Medicine and dentistry"],
      ["CUET UG", "cuet", "Undergraduate programmes"],
    ],
    guidance: [
      "Which course do you want to enter? Shortlist two programmes, then check the subjects each one accepts. That gives you a subject list you can use this week.",
      "For the circuits sample, draw one series circuit and one parallel circuit. Label where the current splits before you reach for a formula.",
      "Keep a line in your notebook for the error: diagram, formula or units. Tomorrow, solve the same question with new values.",
    ],
    goal: "Learn to recognise a parallel circuit and estimate its resistance before calculating.",
    lesson: "Look for shared connection points.",
    study:
      "Two resistors in parallel share a voltage. Add their reciprocal resistances, then invert the sum to find the equivalent resistance.",
    review:
      "Sketch the branches from memory. Check whether your result is smaller than the smallest branch resistance.",
    topic: "Physics · Circuits",
    question:
      "A 6 Ω resistor and a 3 Ω resistor are connected in parallel. What is their equivalent resistance?",
    answers: ["9 Ω", "4.5 Ω", "2 Ω"],
    correct: 2,
    explanation:
      "In parallel, conductances add. 1/R = 1/6 + 1/3 = 1/2, so R = 2 Ω. The result is smaller than either resistor.",
  },
  {
    id: "psc",
    label: "PSC",
    icon: "landmark",
    title: "State public service",
    description:
      "Start with the state you want to serve. Open its commission guide, choose a post and check which state-history, language and general studies papers it requires.",
    exams: [
      ["Kerala PSC", "kerala_psc", "Kerala state services"],
      ["TNPSC", "tnpsc", "Tamil Nadu state services"],
      ["APPSC", "appsc", "Andhra Pradesh state services"],
    ],
    guidance: [
      "Pick a state and a post first. Write the notification number beside the syllabus so you can check that your practice matches the recruitment.",
      "For a first polity session, draw a table with a rural and an urban column. Add the institution, its level and the constitutional part to each.",
      "Close the book, write the two constitutional parts from memory, and explain which body you would approach for a local issue.",
    ],
    goal: "Distinguish rural and urban local government before attempting polity questions.",
    lesson: "Pair each institution with its constitutional part.",
    study:
      "Part IX covers Panchayats. Part IXA covers municipalities. Make a two-column note for rural and urban bodies.",
    review:
      "Write the two parts side by side and name a body in each. Try recalling the pair tomorrow without the note.",
    topic: "Indian polity",
    question: "Which part of the Constitution of India deals with Panchayats?",
    answers: ["Part IX", "Part IXA", "Part XI"],
    correct: 0,
    explanation:
      "Part IX covers Panchayats, the institutions of rural self-government. Part IXA covers municipalities, the urban counterpart.",
  },
  {
    id: "banking",
    label: "Banking",
    icon: "bank",
    title: "Banking careers",
    description:
      "Compare officer recruitment at SBI, participating public-sector banks and the RBI. Use the guide for your chosen post to separate timed aptitude practice from later selection stages.",
    exams: [
      ["SBI PO", "sbi_po", "Probationary officers"],
      ["IBPS PO", "ibps_po", "Bank officer recruitment"],
      ["RBI Grade B", "rbi_grade_b", "Central banking careers"],
    ],
    guidance: [
      "Decide which post you want to apply for. Compare one SBI recruitment with one IBPS recruitment, then record the stages for your chosen post.",
      "Make a small balance table with an opening amount, interest and closing amount for each year. This makes compounding errors easy to spot.",
      "Mark the line where your result went wrong. Was it choosing the principal, calculating the rate, or reporting the balance as interest? Repeat just that step.",
    ],
    goal: "Separate the amount in the account from the interest it earned.",
    lesson: "Track the balance at the end of each year.",
    study:
      "Compound interest uses the new balance as the principal for the next period. Subtract the original deposit to isolate the interest.",
    review:
      "Work the same deposit using simple interest. Compare the second year in each calculation and explain the difference.",
    topic: "Quantitative aptitude",
    question:
      "A deposit of ₹10,000 earns 10% interest compounded annually. How much interest has it earned after two years?",
    answers: ["₹2,000", "₹2,100", "₹12,100"],
    correct: 1,
    explanation:
      "The first year earns ₹1,000. The second earns 10% of ₹11,000, or ₹1,100. Total interest is ₹2,100.",
  },
  {
    id: "defence",
    label: "Defence",
    icon: "shield",
    title: "Defence officer entry",
    description:
      "Explore NDA for an entry route after school, or compare graduate routes through CDS and AFCAT. Each guide distinguishes the written examination from the selection stages that follow.",
    exams: [
      ["NDA & NA", "nda", "Officer training after school"],
      ["UPSC CDS", "upsc_cds", "Graduate officer entry"],
      ["AFCAT", "afcat", "Air Force officer entry"],
    ],
    guidance: [
      "Start with your education stage. Compare the NDA route after school with graduate entries such as CDS and AFCAT, then read the guide for your target.",
      "Draw a right triangle and move the marked angle to the other end. Say the names of the three sides aloud each time.",
      "Try a new sine ratio, sketch it, and find the tangent. Record whether the difficulty was the geometry or simplifying the fraction.",
    ],
    goal: "Use one right triangle to move between sine, cosine and tangent.",
    lesson: "Label the sides relative to the angle.",
    study:
      "Sine compares the opposite side with the hypotenuse. Use Pythagoras to recover the adjacent side, then divide opposite by adjacent for tangent.",
    review:
      "Redraw the triangle with the other acute angle marked. Work out which sides swap roles.",
    topic: "NDA mathematics",
    question: "If θ is acute and sin θ = 3/5, what is tan θ?",
    answers: ["4/5", "5/3", "3/4"],
    correct: 2,
    explanation:
      "Use a right triangle with opposite side 3 and hypotenuse 5. Its adjacent side is 4, so tan θ = opposite / adjacent = 3/4.",
  },
  {
    id: "ssc",
    label: "SSC",
    icon: "pen",
    title: "Central government recruitment",
    description:
      "Compare graduate-level CGL, higher-secondary CHSL and technical JE recruitment. Start with the posts that match your qualification, then check their papers and skill tests.",
    exams: [
      ["SSC CGL", "ssc_cgl", "Graduate-level posts"],
      ["SSC CHSL", "ssc_chsl", "Higher-secondary posts"],
      ["SSC JE", "ssc_je", "Junior engineering roles"],
    ],
    guidance: [
      "Compare the post lists for CGL, CHSL and JE. Use your qualification and the kind of work you want to narrow the list to one recruitment.",
      "Write down a distance and a time with their units. Work out the speed, then change only the units and redo the calculation.",
      "Try the reverse journey: convert your speed back to metres per second and recover the original distance. If it differs, inspect the units first.",
    ],
    goal: "Convert a speed from metres per second to kilometres per hour accurately.",
    lesson: "Keep the units beside every number.",
    study:
      "Divide metres by seconds first. Multiply by 3.6 to convert metres per second into kilometres per hour.",
    review:
      "Reverse the conversion on a fresh example. If the units fail to cancel, check which way the conversion factor belongs.",
    topic: "Arithmetic · Speed",
    question:
      "A train covers 180 metres in 9 seconds. What is its speed in kilometres per hour?",
    answers: ["72 km/h", "20 km/h", "64.8 km/h"],
    correct: 0,
    explanation:
      "Divide distance by time to get 20 metres per second. Multiply by 3.6 to convert to kilometres per hour, giving 72 km/h.",
  },
];
