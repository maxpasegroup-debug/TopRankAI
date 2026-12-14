export type IntroQuestion = { subject: string; text: string; options: string[]; correct: number; explanation: string };

// Original fixed samples. The answer key stays on the server until a subscriber opens a submitted result.
export const topics = {
  "Quantitative aptitude": [
    { text: "A shop buys 24 notebooks for ₹360 and sells them for ₹18 each. What is the profit as a percentage of cost?", options: ["12%","16%","20%","24%"], correct: 2, explanation: "Each notebook costs ₹15. The ₹3 profit is one fifth of its cost." },
    { text: "A group averages 18 points over four rounds. What score in round five would bring the average to 20?", options: ["22","24","26","28"], correct: 3, explanation: "Five rounds must total 100 points. The first four total 72." },
    { text: "Two taps fill a tank individually in 12 and 24 minutes. How long do they take together?", options: ["6 min","8 min","9 min","18 min"], correct: 1, explanation: "Their rates add to 3/24 of the tank per minute." },
  ],
  "Reasoning": [
    { text: "Every red file is archived. Some archived files are signed. Which conclusion must follow?", options: ["Some red files are signed","Every signed file is red","Every red file is archived","No archived file is red"], correct: 2, explanation: "Only the first premise guarantees a relation for every red file. The signed files may be a different subset." },
    { text: "In a queue, Kavya is ninth from the front and sixth from the back. How many people are in the queue?", options: ["14","15","16","13"], correct: 0, explanation: "Add both positions and subtract one because Kavya was counted twice." },
    { text: "An arrow initially points west. It turns 90° clockwise and then 180° anticlockwise. Where does it point?", options: ["East","North","West","South"], correct: 3, explanation: "It first points north. A half-turn from north points south." },
  ],
  "Reading and language": [
    { text: "Which sentence uses the verb that agrees with its subject?", options: ["The list of topics are long.","The list of topics is long.","The topics in the list is many.","Each of the lists have topics."], correct: 1, explanation: "The subject of the correct sentence is the singular noun “list”." },
    { text: "A notice says “Applications received after noon will be considered next week.” Which application must wait until next week?", options: ["One received at 9 am","One prepared at 1 pm yesterday and received at 10 am today","One received today at 12:15 pm","One received at 11:59 am"], correct: 2, explanation: "The notice sets the cutoff by receipt time. 12:15 pm is after noon." },
    { text: "Choose the word closest in meaning to “brief” in “The chair requested a brief summary.”", options: ["Concise","Tentative","Formal","Spoken"], correct: 0, explanation: "A brief summary expresses its main points in few words." },
  ],
  "Civics": [
    { text: "A village wants residents on its electoral roll to discuss a local project together. Which body includes all these registered voters?", options: ["Rajya Sabha","Gram Sabha","State Cabinet","Finance Commission"], correct: 1, explanation: "The Gram Sabha consists of those registered on the electoral rolls of the village concerned." },
    { text: "Which pair belongs to the Union Parliament of India?", options: ["Lok Sabha and Rajya Sabha","Legislative Assembly and High Court","Finance Commission and Cabinet","Gram Sabha and Lok Sabha"], correct: 0, explanation: "The Lok Sabha and Rajya Sabha are Parliament’s two Houses." },
    { text: "Who chairs a joint sitting of both Houses of Parliament when the Speaker of the Lok Sabha is present?", options: ["President","Prime Minister","Chairman of the Rajya Sabha","Speaker of the Lok Sabha"], correct: 3, explanation: "The Speaker of the Lok Sabha presides over a joint sitting." },
  ],
  "Physics": [
    { text: "A cart accelerates uniformly from 2 m/s to 8 m/s in 3 s. How far does it travel?", options: ["9 m","15 m","18 m","24 m"], correct: 1, explanation: "Average speed is (2 + 8)/2 = 5 m/s. In three seconds it travels 15 m." },
    { text: "Two 6 Ω resistors are connected in parallel across 3 V. What is the total current?", options: ["0.25 A","0.5 A","1 A","2 A"], correct: 2, explanation: "The equivalent resistance is 3 Ω, so I = V/R = 1 A." },
    { text: "A wave travels at 300 m/s and has a wavelength of 0.75 m. What is its frequency?", options: ["225 Hz","300 Hz","375 Hz","400 Hz"], correct: 3, explanation: "Frequency equals wave speed divided by wavelength, giving 400 Hz." },
  ],
  "Chemistry": [
    { text: "A 250 mL solution contains 0.050 mol of dissolved glucose. What is its molarity?", options: ["0.0125 M","0.20 M","0.50 M","5.0 M"], correct: 1, explanation: "Divide 0.050 mol by 0.250 L to obtain 0.20 mol/L." },
    { text: "Two neutral atoms have the same proton count but different neutron counts. They are what?", options: ["Isotopes","Ions of different elements","Identical nuclides","Structural isomers"], correct: 0, explanation: "Atomic number fixes the element. Different neutron counts give different isotopes." },
    { text: "In a sealed container at equilibrium, what is equal for a reversible reaction?", options: ["Masses of all species","Reactant and product concentrations","Forward and reverse reaction rates","Numbers of product and reactant molecules"], correct: 2, explanation: "At dynamic equilibrium the forward and reverse rates are equal." },
  ],
  "Biology": [
    { text: "A plant cell is placed in a solution with a higher water potential than its cell sap. Which change is expected first?", options: ["Water leaves by osmosis","Water enters by osmosis","The cell wall dissolves","The nucleus divides"], correct: 1, explanation: "Water moves across the selectively permeable membrane toward the lower water potential." },
    { text: "In a cross Aa × aa with complete dominance, what fraction of offspring is expected to express the recessive trait?", options: ["One quarter","Three quarters","All","One half"], correct: 3, explanation: "The first parent produces A and a gametes equally. The second supplies only a, so half the offspring are aa." },
    { text: "Which pairing correctly matches a process to its site in a plant cell?", options: ["Glycolysis – nucleus","Light reactions – mitochondrial matrix","Calvin cycle – chloroplast stroma","Translation – cell wall"], correct: 2, explanation: "The Calvin cycle fixes carbon dioxide in the chloroplast stroma." },
  ],
  "Mathematics": [
    { text: "If f(x) = x² − 6x + 11, what is its minimum value for real x?", options: ["2","3","9","11"], correct: 0, explanation: "Completing the square gives (x − 3)² + 2." },
    { text: "A bag holds three black and two white counters. Two are drawn without replacement. What is the probability that both are white?", options: ["4/25","1/10","1/5","2/5"], correct: 1, explanation: "Multiply the successive probabilities 2/5 and 1/4 to get 1/10." },
    { text: "For nonzero real x, the derivative of x² + 4/x is zero when which equation holds?", options: ["x² = 2","x³ = 4","x³ = 2","x = 4"], correct: 2, explanation: "Set 2x − 4/x² equal to zero, then multiply by x² to obtain 2x³ = 4." },
  ],
  "Human anatomy": [
    { text: "A red blood cell returns from the body through the superior vena cava. Which chamber does it enter next?", options: ["Left atrium","Right ventricle","Left ventricle","Right atrium"], correct: 3, explanation: "Both venae cavae empty into the right atrium." },
    { text: "Which structure carries urine from a kidney to the urinary bladder?", options: ["Ureter","Urethra","Renal vein","Collecting duct directly"], correct: 0, explanation: "Each ureter connects a renal pelvis to the bladder." },
    { text: "In which part of a nephron does fluid first enter the tubular space after filtration?", options: ["Loop of Henle","Bowman’s capsule","Distal tubule","Collecting duct"], correct: 1, explanation: "Filtrate crosses the glomerular filtration barrier into the space within Bowman’s capsule." },
  ],
  "Nursing fundamentals": [
    { text: "A chart lists an intake of 1.25 L. How many millilitres should a student record?", options: ["125 mL","1,025 mL","1,250 mL","12,500 mL"], correct: 2, explanation: "One litre is 1,000 millilitres. Multiply 1.25 by 1,000." },
    { text: "Which entry records an observation separately from interpretation?", options: ["“Probably anxious.”","“Doing well.”","“Seems much better.”","“Radial pulse counted 76 beats in one minute.”"], correct: 3, explanation: "The last entry reports what was measured and gives the observation period." },
    { text: "During a mock handover a student uses SBAR. What does the B stand for?", options: ["Balance","Background","Baseline dose","Bed number"], correct: 1, explanation: "SBAR stands for Situation, Background, Assessment and Recommendation." },
  ],
  "Data interpretation": [
    { text: "In a sample of 50, the median of an ordered numerical variable lies between which two positions, inclusive?", options: ["24 and 25","25 and 26","26 and 27","49 and 50"], correct: 1, explanation: "For an even sample, the median averages the values at n/2 and n/2 + 1." },
    { text: "A rate falls from 8% to 6%. What is the relative reduction?", options: ["2%","14%","25%","33⅓%"], correct: 2, explanation: "The drop is two percentage points. Dividing by the original 8% gives 25%." },
    { text: "A survey recruits volunteers through one sports club to estimate fitness across a city. Which concern is clearest?", options: ["Selection bias","Too many categories","Double blinding","Lossless compression"], correct: 0, explanation: "Club volunteers may differ systematically from the city population." },
  ],
  "Pedagogy": [
    { text: "A teacher uses a brief exit question to decide what to reteach tomorrow. What is the main purpose?", options: ["Certification","Ranking schools","Formative assessment","Recording attendance"], correct: 2, explanation: "The response informs the next teaching decision while learning is in progress." },
    { text: "A pupil solves a problem with a prompt. What best tests whether the skill now transfers independently?", options: ["Repeat the prompt word for word","Ask a peer to solve it","Show the completed answer","Offer a new comparable problem without hints"], correct: 3, explanation: "A different problem without support tests independent application." },
    { text: "A child says that a longer row always contains more counters. Which activity best checks this idea?", options: ["Read the definition of length","Rearrange the same counters and ask the child to count again","Ask the child to memorise the answer","Remove some counters secretly"], correct: 1, explanation: "Rearranging the same set isolates spacing while preserving number." },
  ],
  "Legal reasoning": [
    { text: "Apply this given rule: “A pass is valid only if it is signed and dated.” Which pass satisfies both conditions?", options: ["Signed yesterday, with yesterday’s date written on it","Signed with a blank date","Dated but unsigned","Stamped with neither a signature nor a date"], correct: 0, explanation: "The rule requires both conditions. Only the first pass has both." },
    { text: "Under the fictional rule “An appeal must arrive within ten days, counting the day after notice as day one,” notice is given on 4 May. Which is day ten?", options: ["12 May","13 May","14 May","15 May"], correct: 2, explanation: "5 May is day one. Counting nine more days gives 14 May." },
    { text: "Which statement is an inference rather than a direct observation?", options: ["The receipt shows 9:05","The register has two signatures","The box weighs 4 kg on the scale","The sender intended to mislead the recipient"], correct: 3, explanation: "Intent is inferred from evidence. The other statements describe directly observable features." },
  ],
  "Design and space": [
    { text: "On a plan at 1:200 scale a wall measures 45 mm. How long is the real wall?", options: ["0.9 m","4.5 m","9 m","90 m"], correct: 2, explanation: "45 × 200 gives 9,000 mm, which is 9 m." },
    { text: "Which feature helps a reader distinguish two lines in a chart when printed in greyscale?", options: ["Two equally bright shades of red","A solid line for one and a dashed line for the other","A larger blank margin only","Removing the legend"], correct: 1, explanation: "Line patterns remain distinguishable when hue information disappears." },
    { text: "A transparent square tile has one dot at its upper-left corner. After a 90° clockwise rotation about its centre, where is the dot?", options: ["Upper right","Lower right","Lower left","Upper left"], correct: 0, explanation: "A quarter clockwise turn moves the upper-left corner to the upper-right corner." },
  ],
  "Accounting": [
    { text: "A business buys equipment for cash. Ignoring tax, what happens immediately to total assets?", options: ["They double","They increase by the cost","They decrease by the cost","They stay the same"], correct: 3, explanation: "Cash decreases by the same amount that equipment increases." },
    { text: "Opening inventory is ₹8,000, purchases are ₹24,000 and closing inventory is ₹5,000. What is cost of goods sold?", options: ["₹21,000","₹27,000","₹29,000","₹37,000"], correct: 1, explanation: "Opening inventory plus purchases less closing inventory gives ₹27,000." },
    { text: "A product sells for ₹150 and has variable cost ₹90 per unit. With fixed costs of ₹12,000, how many units break even?", options: ["80","134","200","300"], correct: 2, explanation: "Contribution is ₹60 per unit. Divide fixed costs by contribution per unit." },
  ],
  "School arithmetic": [
    { text: "A class shares 96 pencils equally among 12 tables. How many pencils does each table get?", options: ["6","8","10","12"], correct: 1, explanation: "Divide 96 by 12 to get 8." },
    { text: "A rectangle is 9 cm long and 4 cm wide. What is its perimeter?", options: ["13 cm","18 cm","26 cm","36 cm"], correct: 2, explanation: "Add the four sides, or calculate 2 × (9 + 4)." },
    { text: "A trip starts at 8:45 am and ends 50 minutes later. What time does it end?", options: ["9:25 am","9:30 am","9:45 am","9:35 am"], correct: 3, explanation: "After 15 minutes it is 9:00 am. Another 35 minutes gives 9:35 am." },
  ],
  "Agricultural science": [
    { text: "Which field practice most directly reduces the speed of runoff on a slope?", options: ["Ploughing straight downhill","Contour cultivation","Removing all ground cover","Compacting the surface"], correct: 1, explanation: "Rows along contour lines interrupt the downhill flow of water." },
    { text: "Which soil fraction generally contains the smallest particles?", options: ["Sand","Gravel","Clay","Silt"], correct: 2, explanation: "Clay particles are smaller than silt, sand and gravel." },
    { text: "Why assign crop treatments randomly to plots in a field experiment?", options: ["To remove the need for measurements","To guarantee identical plots","To ensure the biggest yield","To reduce systematic differences between treatment groups"], correct: 3, explanation: "Randomisation helps prevent pre-existing plot differences from consistently favouring one treatment." },
  ],
  "Hospitality": [
    { text: "A hotel sells 54 of 72 available rooms for one night. What is its occupancy rate?", options: ["75%","72%","54%","80%"], correct: 0, explanation: "Divide occupied rooms by available rooms and multiply by 100." },
    { text: "A guest reports that a reserved room is noisy. Which response best starts service recovery?", options: ["Promise a refund before checking","Acknowledge the concern and clarify what the guest needs","Blame the previous shift","End the conversation"], correct: 1, explanation: "Acknowledging and clarifying the problem allows staff to offer a suitable remedy." },
    { text: "At a reception desk, four guests are served every six minutes at a steady pace. How many are served in half an hour?", options: ["10","18","20","24"], correct: 2, explanation: "Half an hour contains five six-minute periods, so 5 × 4 guests are served." },
  ],
  "Kerala geography": [
    { text: "The Palakkad Gap is a pass through which mountain range?", options: ["Eastern Ghats","Satpura Range","Aravalli Range","Western Ghats"], correct: 3, explanation: "The Palakkad Gap cuts across the Western Ghats between Kerala and Tamil Nadu." },
    { text: "Which water body lies immediately west of Kerala’s coast?", options: ["Bay of Bengal","Arabian Sea","Gulf of Kutch","Palk Strait"], correct: 1, explanation: "Kerala lies on India’s southwest coast along the Arabian Sea." },
    { text: "Which of these rivers flows east from Kerala towards the Kaveri basin?", options: ["Bharathapuzha","Periyar","Kabini","Pamba"], correct: 2, explanation: "The Kabini flows east into Karnataka and joins the Kaveri." },
  ],
  "Earth science": [
    { text: "Which rock forms when limestone undergoes metamorphism?", options: ["Marble","Basalt","Granite","Sandstone"], correct: 0, explanation: "Heat and pressure recrystallise limestone to form marble." },
    { text: "Closely spaced contour lines on a topographic map usually indicate what?", options: ["A deep ocean trench only","A steep slope","Uniform rainfall","A political boundary"], correct: 1, explanation: "A large elevation change over a short horizontal distance indicates a steep slope." },
    { text: "Which earthquake waves can travel through liquids?", options: ["S waves only","Neither P nor S waves","P waves","Both P and S body waves"], correct: 2, explanation: "Compressional P waves travel through liquids. Shear S waves require a material with shear rigidity." },
  ],
  "Dental science": [
    { text: "Which adult tooth tissue covers the anatomical crown?", options: ["Cementum","Pulp","Dentine only","Enamel"], correct: 3, explanation: "Enamel covers the anatomical crown and cementum covers the root." },
    { text: "What is the usual number of teeth in a complete primary dentition?", options: ["16","20","28","32"], correct: 1, explanation: "There are five teeth per quadrant across four quadrants." },
    { text: "Which primary sensory nerve supplies the mandibular teeth through its inferior alveolar branch?", options: ["Trigeminal nerve","Facial nerve","Hypoglossal nerve","Vagus nerve"], correct: 0, explanation: "The inferior alveolar nerve is a branch of the mandibular division of the trigeminal nerve." },
  ],
  "Pharmacy": [
    { text: "A 2% w/v laboratory solution contains how many grams of solute per 100 mL of final solution?", options: ["0.2 g","2 g","20 g","200 g"], correct: 1, explanation: "Percentage weight per volume expresses grams in 100 mL of final solution." },
    { text: "Which formulation test measures the rate at which a substance enters solution under defined conditions?", options: ["Friability","Hardness","Dissolution","Flow angle"], correct: 2, explanation: "Dissolution testing measures release into solution over time." },
    { text: "Which term describes the time for a first-order concentration to decrease by half?", options: ["Lag time","Mean residence time","Shelf volume","Half-life"], correct: 3, explanation: "A first-order half-life is the interval required for concentration to fall to half its starting value." },
  ],
} satisfies Record<string, Omit<IntroQuestion, "subject">[]>;
