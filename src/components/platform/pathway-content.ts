import type { IconName } from "./Icon";

type Pathway = {
  id: string;
  label: string;
  icon: IconName;
  title: string;
  description: string;
  exams: [string, string][];
  stamp: string;
  year: number;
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
      ["JEE Main", "jee_main"],
      ["NEET UG", "neet"],
      ["CUET UG", "cuet"],
    ],
    stamp: "University of Roorkee, 150th anniversary",
    year: 1997,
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
      ["Kerala PSC", "kerala_psc"],
      ["TNPSC", "tnpsc"],
      ["APPSC", "appsc"],
    ],
    stamp: "National Academy of Administration, Mussoorie",
    year: 2009,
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
      ["SBI PO", "sbi_po"],
      ["IBPS PO", "ibps_po"],
      ["RBI Grade B", "rbi_grade_b"],
    ],
    stamp: "State Bank of India, bicentenary commemorative issue",
    year: 2005,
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
      ["NDA & NA", "nda"],
      ["UPSC CDS", "upsc_cds"],
      ["AFCAT", "afcat"],
    ],
    stamp: "National Defence Academy, golden jubilee",
    year: 1999,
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
      ["SSC CGL", "ssc_cgl"],
      ["SSC CHSL", "ssc_chsl"],
      ["SSC JE", "ssc_je"],
    ],
    stamp: "National Archives building, New Delhi",
    year: 1992,
    topic: "Arithmetic · Speed",
    question:
      "A train covers 180 metres in 9 seconds. What is its speed in kilometres per hour?",
    answers: ["72 km/h", "20 km/h", "64.8 km/h"],
    correct: 0,
    explanation:
      "Divide distance by time to get 20 metres per second. Multiply by 3.6 to convert to kilometres per hour, giving 72 km/h.",
  },
];
