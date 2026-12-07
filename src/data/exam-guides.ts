import type { DirectoryRecord } from "./exam-directory";

/** Editorial guidance, not a course catalogue or a live notification feed.
 * Sources and maintenance rules: docs/exam-guide-sources.md.
 * Preparation availability must always come from the published database catalogue.
 */
export type ExamGuide = {
  audience: string;
  outcome: string;
  scopeNote: string;
  contentLevel: "exam" | "family" | "category";
  reviewedAt: string;
  stages: { title: string; body: string }[];
  syllabus: { title: string; topics: string[] }[];
  studyPlan: { title: string; body: string }[];
  faqs: { q: string; a: string }[];
  sources: { title: string; url: string }[];
  keyFacts: { label: string; value: string }[];
  relatedCodes: string[];
};

type Pair = [string, string];
type Subject = [string, string[]];
type GuideContent = Omit<ExamGuide, "scopeNote" | "contentLevel" | "reviewedAt">;
type GuideInput = {
  audience: string;
  outcome: string;
  stages: Pair[];
  syllabus: Subject[];
  studyPlan: Pair[];
  faqs: Pair[];
  sources?: Pair[];
  keyFacts?: Pair[];
  relatedCodes: string[];
};

const content = (guide: GuideInput): GuideContent => ({
  audience: guide.audience,
  outcome: guide.outcome,
  stages: guide.stages.map(([title, body]) => ({ title, body })),
  syllabus: guide.syllabus.map(([title, topics]) => ({ title, topics })),
  studyPlan: guide.studyPlan.map(([title, body]) => ({ title, body })),
  faqs: guide.faqs.map(([q, a]) => ({ q, a })),
  sources: (guide.sources ?? []).map(([title, url]) => ({ title, url })),
  keyFacts: (guide.keyFacts ?? []).map(([label, value]) => ({ label, value })),
  relatedCodes: guide.relatedCodes,
});

/** Category guides explain the field, not a shared syllabus for every exam in it. */
const categoryGuides: Record<string, GuideContent> = {
  "civil-services-psc": content({
    audience: "Aspirants exploring administration, public service and state commission recruitment.",
    outcome: "Understand the service or post you want, then build preparation around its own notification and syllabus.",
    stages: [["Choose a service or post", "Civil services, specialist recruitment and state commission examinations have different entry requirements. Start with the exact notification."], ["Understand the selection route", "A screening test, descriptive mains, interview or skill assessment may apply. Map only the stages listed for your post."], ["Prepare for the state context", "For state services, check the place of regional history, geography, language and administration in the syllabus."]],
    syllabus: [["General studies foundations", ["Indian history and the freedom movement", "Constitution, governance and public institutions", "Geography, economy, environment and science"]], ["State and regional knowledge", ["State history and social reform", "Local geography, economy and administration", "Regional language where prescribed"]], ["Exam-specific skills", ["Reasoning and quantitative aptitude where prescribed", "Essay or descriptive answers for relevant mains papers", "Optional or specialist subjects where prescribed"]]],
    studyPlan: [["Build a syllabus map", "Separate national, state and post-specific topics. Use the official syllabus as your checklist."], ["Connect news with concepts", "Keep short notes explaining why a development matters to governance, the economy or society."], ["Practise the actual response format", "Use objective questions for screening papers and structured timed answers for descriptive papers."]],
    faqs: [["Is every PSC examination a civil services exam?", "No. A commission can recruit for administrative, technical, teaching and other posts through separate notifications."], ["Can I reuse UPSC preparation for a state PSC?", "Some general studies topics overlap, but state content, language requirements and selection stages need a separate plan."]],
    relatedCodes: ["KERALA_PSC", "UPSC_CSE", "TNPSC", "UPPSC"],
  }),
  "central-recruitment": content({
    audience: "Candidates considering graduate, school-level, technical or uniformed posts through central recruitment.",
    outcome: "Match your qualification and preferred work to the relevant SSC examination before building a practice routine.",
    stages: [["Match the post and qualification", "CGL, CHSL, MTS, JE and other SSC examinations serve different posts. Read the post-wise requirements."], ["Map written and skill assessments", "Computer-based papers may be followed by typing, data entry, trade or physical assessments, depending on the examination."], ["Prepare your preferences", "Check post preferences, document requirements and any physical or medical standards before selection stages close."]],
    syllabus: [["Aptitude foundations", ["Arithmetic and quantitative problem solving", "Verbal and non-verbal reasoning", "Data interpretation where prescribed"]], ["Language and awareness", ["Reading comprehension and grammar", "General awareness and current events", "Computer knowledge where prescribed"]], ["Role-specific preparation", ["Engineering subjects for technical posts", "Typing or data-entry accuracy where required", "Translation, stenography or physical tests where required"]]],
    studyPlan: [["Diagnose accuracy first", "Solve a short mixed set and identify whether errors come from concepts, calculation or reading."], ["Train by section", "Use timed sets for the exact sections in your examination; keep an error notebook."], ["Start skill work early", "Build typing, computer or technical skills alongside written preparation when your post requires them."]],
    faqs: [["Does SSC use one pattern for every exam?", "No. Tiers, subjects and additional assessments vary by examination and post."], ["Is a written score the last step?", "Not always. Qualifying skill tests, document checks and post-specific standards can still apply."]],
    relatedCodes: ["SSC_CGL", "SSC_CHSL", "SSC_MTS", "SSC_JE"],
  }),
  defence: content({
    audience: "Candidates exploring officer training and other uniformed service entry routes.",
    outcome: "Choose an entry route that fits your educational stage and service preference, then prepare for its full selection process.",
    stages: [["Select the entry route", "NDA, CDS, AFCAT and other service entries differ in education, age windows and service choices."], ["Prepare for the prescribed assessments", "Written tests and interviews or selection-board assessments depend on the route. Do not assume the same process for every service."], ["Check service standards", "Read the official medical and physical requirements early, along with document and final-merit conditions."]],
    syllabus: [["Written-test foundations", ["English comprehension and usage", "General knowledge and current affairs", "Mathematics or quantitative aptitude where prescribed"]], ["Technical and reasoning areas", ["Science relevant to the selected entry", "Reasoning or aptitude where specified", "Branch-specific technical subjects where required"]], ["Beyond the written paper", ["Communication and clear self-expression", "Awareness of the chosen service", "Official selection-board and medical instructions"]]],
    studyPlan: [["Choose one primary route", "Use its notification to set your subject list and understand service-specific requirements."], ["Balance subject practice", "Alternate calculation, language and general knowledge work instead of neglecting a weaker paper."], ["Prepare for the complete process", "Develop communication and teamwork through everyday activities while preparing for the written examination."]],
    faqs: [["Are NDA and CDS interchangeable?", "No. They are distinct examinations with different entry conditions and paper structures."], ["Does passing the written test guarantee selection?", "No. Further assessments, medical fitness, merit and vacancies apply according to the entry route."]],
    relatedCodes: ["NDA", "UPSC_CDS", "AFCAT", "UPSC_CAPF_AC"],
  }),
  "banking-insurance": content({
    audience: "Candidates exploring banking operations, officer roles, specialist posts and financial-sector recruitment.",
    outcome: "Identify the institution and role first; aptitude overlap does not mean all banking examinations share a pattern.",
    stages: [["Choose the institution and role", "Public-sector bank, regional rural bank, regulator and insurance recruitment have different responsibilities and requirements."], ["Prepare for each test stage", "Preliminary and main examinations are common in some routes; specialist or descriptive papers depend on the notification."], ["Check the final assessments", "Interview, personality, language or document checks may apply. Follow the route-specific instructions."]],
    syllabus: [["Core aptitude", ["Quantitative aptitude and data interpretation", "Reasoning and puzzle-based problem solving", "English comprehension and usage"]], ["Financial awareness", ["Banking terminology and institutions", "Economic and financial developments", "Role-specific awareness"]], ["Specialist or applied skills", ["Professional knowledge for specialist posts", "Written communication where assessed", "Computer or local-language requirements where prescribed"]]],
    studyPlan: [["Establish calculation fluency", "Practise percentages, ratios and estimation before increasing speed in mixed data sets."], ["Review every reasoning set", "Compare the time spent with the method used; learn when to move on."], ["Link awareness to the role", "Explain financial developments in plain language and practise concise writing when your examination includes it."]],
    faqs: [["Does an IBPS application cover SBI recruitment?", "No. SBI runs its own recruitment processes and applications."], ["Do all bank posts include interviews?", "No. Final stages differ between officer, customer-service and specialist roles."]],
    relatedCodes: ["IBPS_PO", "SBI_PO", "RBI_GRADE_B", "IBPS_CSA"],
  }),
  railways: content({
    audience: "Candidates exploring railway operations, technical, non-technical and support roles.",
    outcome: "Use the exact Centralised Employment Notice to identify your post, test stages and railway medical standard.",
    stages: [["Identify the CEN and post", "RRB NTPC, ALP, JE and other recruitments have separate notices and qualification requirements."], ["Map the required tests", "Computer-based stages may be accompanied by aptitude, typing, trade or physical tests, depending on the role."], ["Complete verification", "Documents and the medical standard assigned to the post matter alongside examination performance."]],
    syllabus: [["Common foundations to check", ["Mathematics and everyday numerical problems", "General intelligence and reasoning", "General awareness and science where prescribed"]], ["Technical routes", ["Engineering or trade knowledge for the selected post", "Basic science and engineering where listed", "Professional subjects for specialist recruitment"]], ["Additional assessments", ["Typing for applicable non-technical posts", "Aptitude tests for designated safety-related roles", "Physical tests only where notified"]]],
    studyPlan: [["Read the post table", "Note the qualification, medical category and every assessment required for your preferred role."], ["Separate common and specialist topics", "Give technical or professional subjects their own revision time."], ["Use the right previous paper", "Practise the same recruitment and stage, rather than treating every railway question paper as equivalent."]],
    faqs: [["Do all railway posts have a physical test?", "No. Physical, aptitude and typing requirements depend on the recruitment and post."], ["Is RRB NTPC the same as RRB JE?", "No. They recruit for different roles and use different subject requirements."]],
    relatedCodes: ["RRB_NTPC", "RRB_ALP", "RRB_JE", "RRB_GROUP_D"],
  }),
  "engineering-technology": content({
    audience: "Students exploring undergraduate engineering or graduates considering advanced technical study.",
    outcome: "Distinguish school-level entrance preparation from graduate engineering examinations and choose the correct paper.",
    stages: [["Choose the degree level", "JEE and institution entrance tests serve different routes from graduate-level examinations such as GATE."], ["Check paper and subject requirements", "Match the selected paper to your intended programme and accepted qualifying subjects."], ["Follow the admission process", "A score is followed by the relevant counselling or institute application. Check those requirements separately."]],
    syllabus: [["Undergraduate science routes", ["Mathematics concepts and applications", "Physics modelling and numerical problems", "Physical, inorganic and organic chemistry"]], ["Graduate engineering routes", ["Chosen engineering discipline", "Mathematics as specified for the test paper", "General aptitude where included"]], ["Problem-solving habits", ["Units, dimensions and estimation", "Diagrams, graphs and interpretation", "Multi-step reasoning and verification"]]],
    studyPlan: [["Match the syllabus to your programme", "Create a chapter checklist from the selected exam, not a generic engineering topic list."], ["Move from examples to mixed problems", "Explain the concept first, solve independently, then combine chapters under time limits."], ["Maintain a mistake log", "Separate conceptual gaps from calculation and selection errors; revisit them each week."]],
    faqs: [["Does JEE Main alone lead to every IIT programme?", "IIT admission routes have their own requirements; JEE Advanced is a distinct examination for the relevant undergraduate route."], ["Are GATE and JEE at the same level?", "No. They serve different educational stages and use different syllabi."]],
    relatedCodes: ["JEE_MAIN", "JEE_ADVANCED", "GATE", "GATE_CS"],
  }),
  "medical-health": content({
    audience: "Students and qualified health professionals exploring the next stage of medical or allied-health education.",
    outcome: "Choose the examination for your course and qualification level; undergraduate and postgraduate health routes differ substantially.",
    stages: [["Identify the intended course", "Medicine, dentistry, nursing, pharmacy and other health programmes can have distinct entrance routes."], ["Confirm qualification and registration rules", "Graduate entry routes can require a recognised degree, professional registration and internship completion."], ["Plan for counselling", "Entrance results and seat allocation are separate steps. Check the applicable national, state or institute process."]],
    syllabus: [["School-level science routes", ["Physics and chemistry where prescribed", "Biology and its applications", "Programme-specific subject requirements"]], ["Postgraduate professional routes", ["Core undergraduate professional subjects", "Clinical reasoning for relevant medical examinations", "Discipline-specific knowledge for dental, pharmacy or other courses"]], ["Preparation skills", ["Concept recall and diagram interpretation", "Numerical or case-based reasoning as appropriate", "Accurate reading of questions and options"]]],
    studyPlan: [["Use the right level of material", "Keep school science preparation separate from postgraduate professional revision."], ["Connect related topics", "Build links between mechanisms, observations and applications rather than memorising isolated answers."], ["Review errors by subject", "Return to the underlying concept and retry a similar problem after a gap."]],
    faqs: [["Are NEET UG and NEET PG the same examination?", "No. NEET UG is an undergraduate entrance route; NEET PG is for eligible medical graduates seeking postgraduate study."], ["Does a qualifying score guarantee a seat?", "No. Admission also depends on counselling, rank, eligibility, preferences and available seats."]],
    relatedCodes: ["NEET", "NEET_PG", "INI_CET", "NEET_MDS"],
  }),
  management: content({
    audience: "Applicants considering postgraduate management and business education.",
    outcome: "Choose target programmes, identify the tests they accept and prepare for both the test and institute selection.",
    stages: [["Build a programme shortlist", "Check each institution's accepted examinations, eligibility and application process."], ["Prepare for your chosen test", "CAT, XAT, CMAT and other tests differ in sections, timing and question formats."], ["Prepare for institute selection", "Interviews, written tasks and profile evaluation depend on the institute; a test score is one part of admission."]],
    syllabus: [["Verbal and reading skills", ["Comprehension and inference", "Argument structure", "Clear written expression"]], ["Numerical and logical skills", ["Arithmetic and algebra foundations", "Data interpretation", "Logical arrangements and problem solving"]], ["Test-specific areas to check", ["Decision-making where included", "General awareness where included", "Business or innovation topics where included"]]],
    studyPlan: [["Take a section diagnostic", "Use it to allocate time to weak foundations before chasing a mock-test score."], ["Learn to select questions", "Practise identifying manageable sets and tracking time without rushing every question."], ["Analyse each mock", "Review skipped questions, avoidable errors and alternative methods before taking another test."]],
    faqs: [["Does every management institute accept CAT?", "No. Accepted tests and selection policies are specific to the institution and programme."], ["Is a percentile an admission offer?", "No. Shortlisting and final selection depend on the institution's published process."]],
    relatedCodes: ["CAT", "XAT", "CMAT", "MAT"],
  }),
  law: content({
    audience: "School-leavers and graduates exploring undergraduate or postgraduate legal education.",
    outcome: "Start with your intended law programme and its admission route, then prepare for the appropriate level of legal reasoning.",
    stages: [["Choose the programme level", "Five-year undergraduate, three-year graduate-entry and postgraduate law programmes use different routes."], ["Check the accepted test", "CLAT and AILET, for example, serve different admission processes. Verify the programme's requirements."], ["Complete counselling or selection", "Track the institution's applications, preferences and document checks after the entrance result."]],
    syllabus: [["Undergraduate aptitude", ["Reading and language comprehension", "Critical reasoning and inference", "Current affairs and numerical interpretation where prescribed"]], ["Legal reasoning", ["Applying a stated rule to a new situation", "Distinguishing facts from assumptions", "Understanding arguments and exceptions"]], ["Postgraduate law routes", ["Constitutional law and jurisprudence where listed", "Core undergraduate law subjects", "Reading judgments and statutory extracts"]]],
    studyPlan: [["Read for structure", "After a passage, identify the claim, supporting evidence and the author's conclusion."], ["Apply the supplied rule", "For aptitude passages, solve the stated scenario without importing assumptions."], ["Review passages under time limits", "Track accuracy by question type and practise numerical sets when they are part of your test."]],
    faqs: [["Does undergraduate legal reasoning require a law degree?", "Undergraduate aptitude tests and postgraduate law tests assess different levels. Read the selected examination's syllabus."], ["Does CLAT cover every law college?", "No. Institutions can use other tests or their own admissions processes."]],
    relatedCodes: ["CLAT", "AILET", "AIBE"],
  }),
  "design-architecture": content({
    audience: "Students interested in design, fashion, visual communication, architecture or the built environment.",
    outcome: "Choose a programme first, then balance observation, creative practice and the specific test's academic requirements.",
    stages: [["Separate design and architecture routes", "UCEED, NID, NIFT and NATA assess different combinations of abilities for different programmes."], ["Map each assessed component", "Check whether aptitude, drawing, creative tasks, mathematics or a later practical assessment is included."], ["Check institute admissions", "Portfolio, studio, interview or counselling requirements must come from the selected programme's rules."]],
    syllabus: [["Visual and spatial thinking", ["Form, proportion and perspective", "Spatial transformations", "Observation of everyday objects and environments"]], ["Creative communication", ["Communicating an idea through sketches", "Composition and visual storytelling", "Design problem solving"]], ["Exam-specific knowledge", ["Mathematics for applicable architecture routes", "Design or environmental awareness where specified", "Material, colour and practical skills where assessed"]]],
    studyPlan: [["Keep an observation journal", "Sketch common objects and explain how their form supports their use."], ["Practise against a brief", "Solve small design problems with a clear audience, constraint and time limit."], ["Review the test format", "Balance hands-on work with objective questions in the proportions your selected test requires."]],
    faqs: [["Does every design entrance test require the same drawing paper?", "No. Components vary considerably between examinations and programmes."], ["Is a portfolio always required?", "No. Follow the published requirements of the institution and admission stage."]],
    relatedCodes: ["UCEED", "NIFT_ENTRANCE", "NATA", "NID_DAT"],
  }),
  "teaching-research": content({
    audience: "Aspiring school teachers, university teachers and research candidates.",
    outcome: "Distinguish teacher eligibility, recruitment, assistant-professor eligibility and research admission before choosing an examination.",
    stages: [["Choose the teaching or research level", "School teacher eligibility and subject-based higher-education examinations serve different purposes."], ["Match subject and qualification", "Select the appropriate school stage or postgraduate subject and verify the qualification rules."], ["Check the next application", "An eligibility result may be followed by a separate recruitment or research-admission process."]],
    syllabus: [["School teaching routes", ["Child development and pedagogy", "Language learning and comprehension", "School subjects for the selected level"]], ["Higher-education routes", ["Teaching and research aptitude where included", "Reasoning, interpretation and communication", "Postgraduate subject knowledge"]], ["Research preparation", ["Conceptual depth in the discipline", "Reading and explaining evidence", "Methods and analysis appropriate to the field"]]],
    studyPlan: [["Prepare for the correct outcome", "Record whether your examination awards eligibility, a score or access to a later recruitment stage."], ["Connect concepts to examples", "For pedagogy, use classroom situations; for subject tests, explain the reasoning behind an answer."], ["Revise in mixed sets", "Combine core subject revision with aptitude or pedagogy practice as required."]],
    faqs: [["Does passing CTET itself appoint me as a teacher?", "No. Recruitment and appointment remain separate processes with their own eligibility checks."], ["Are CTET and UGC NET interchangeable?", "No. They concern different education levels and different eligibility purposes."]],
    relatedCodes: ["CTET", "UGC_NET", "CSIR_UGC_NET", "KERALA_KTET"],
  }),
  "university-admissions": content({
    audience: "Students comparing university courses and undergraduate or postgraduate science pathways.",
    outcome: "Work backwards from the course you want to the entrance paper and subject combination it accepts.",
    stages: [["Shortlist courses and universities", "Compare programme content, qualifying subjects and the accepted entrance route."], ["Select the correct paper", "CUET, JAM, IISER and institute examinations do not share one syllabus or admission system."], ["Apply for admission separately", "Follow each university's counselling, preferences or admissions registration after the examination."]],
    syllabus: [["Course-aligned subjects", ["Language or domain papers where required", "School-level science for relevant undergraduate tests", "Degree-level subject knowledge for postgraduate routes"]], ["Analytical foundations", ["Quantitative reasoning where included", "Interpreting graphs and evidence", "Applying concepts to unfamiliar problems"]], ["Programme-specific preparation", ["The exact subject code's syllabus", "Required combination of entrance papers", "Any institute-specific second-stage assessment"]]],
    studyPlan: [["Create a course-to-paper map", "Record each course's accepted test and required subjects before registering."], ["Study by syllabus unit", "Prioritise gaps in the selected paper rather than preparing unrelated domains."], ["Track admission steps", "Keep test registration and university admission tasks in separate checklists."]],
    faqs: [["Does one entrance registration apply to every university?", "Not necessarily. Universities can require a separate admissions registration."], ["Can any subject combination lead to any course?", "No. Course eligibility and accepted paper combinations must match the university's rules."]],
    relatedCodes: ["CUET", "CUET_PG", "IIT_JAM", "IISER_IAT"],
  }),
  "state-entrance": content({
    audience: "Students exploring engineering, pharmacy, management and other professional courses through state entrance routes.",
    outcome: "Identify the state, course and test group that fit your plans, then understand both entrance and counselling requirements.",
    stages: [["Choose state and course", "A state testing authority can run different examinations for different programme levels."], ["Check the subject group", "Mathematics, biology or other paper combinations depend on the course and examination."], ["Follow state counselling", "Domicile, category, qualifying marks and seat-allocation rules can differ from rules for taking the test."]],
    syllabus: [["Science and technical groups", ["Physics and chemistry where prescribed", "Mathematics or biology for the selected group", "The state authority's published syllabus"]], ["Graduate-entry groups", ["Quantitative aptitude where included", "Language and reasoning where included", "Programme-specific undergraduate knowledge"]], ["Admission preparation", ["Course and college preference research", "Eligibility and document checklist", "Counselling steps for the selected state"]]],
    studyPlan: [["Select the exact test group", "Use the current prospectus to choose the relevant subjects and programme."], ["Map overlap with school or degree work", "Reuse core concepts, then practise the state examination's question style."], ["Keep a counselling checklist", "Track documents and official instructions alongside academic preparation."]],
    faqs: [["Does being allowed to take the test guarantee state-quota eligibility?", "No. Admission and quota conditions must be checked separately."], ["Do all state CETs have the same syllabus?", "No. Subjects, levels and patterns vary by examination and programme."]],
    relatedCodes: ["KEAM", "MHT_CET", "WBJEE", "KCET"],
  }),
  agriculture: content({
    audience: "Students considering agriculture, veterinary and allied-science education or research.",
    outcome: "Choose your degree level and discipline first; undergraduate, postgraduate and research admissions use different subject requirements.",
    stages: [["Select a discipline and level", "Agriculture, horticulture, allied sciences and veterinary courses have distinct qualifying requirements."], ["Identify the accepted examination", "Use the university or ICAR prospectus to find the relevant paper and subject group."], ["Plan for course allocation", "Check counselling eligibility, specialisation choices and document requirements for the intended programme."]],
    syllabus: [["Undergraduate foundations", ["The science subject combination required for admission", "Biology, chemistry or mathematics where prescribed", "Course-specific entrance content"]], ["Postgraduate specialisation", ["Core knowledge from the relevant undergraduate discipline", "Applied concepts in the selected subject group", "Official paper-specific syllabus"]], ["Research routes", ["Advanced discipline knowledge", "Research concepts where assessed", "Programme and supervisor requirements where applicable"]]],
    studyPlan: [["Choose the correct subject group", "Compare your qualification with the permitted subjects before beginning a specialist plan."], ["Connect concepts to applications", "Use examples from crops, soils, production systems or your selected discipline."], ["Practise the relevant level", "Keep undergraduate science questions separate from postgraduate specialisation practice."]],
    faqs: [["Is there one examination for every agriculture programme?", "No. Accepted tests and subject combinations vary by institution, level and course."], ["Can I choose any postgraduate specialisation?", "Admission depends on the relevant degree and subject requirements in the prospectus."]],
    relatedCodes: ["ICAR_AIEEA_PG", "ICAR_AICE_PHD"],
  }),
  hospitality: content({
    audience: "Students interested in hotel management, hospitality operations and service-focused careers.",
    outcome: "Understand the entrance route and the course behind it, including service aptitude and communication.",
    stages: [["Explore the programme", "Review the hospitality degree, participating institutions and the official entrance requirements."], ["Prepare for the entrance test", "For NCHM JEE, follow the published subject areas and use its official bulletin for the current scheme."], ["Plan for counselling", "Compare institutions and complete the separate seat-allocation process and document checks."]],
    syllabus: [["Numerical and analytical work", ["Numerical ability", "Analytical aptitude", "Reasoning and logical deduction"]], ["Communication and awareness", ["English language", "General knowledge and current affairs", "Reading and understanding instructions"]], ["Service aptitude", ["Responding to service situations", "Understanding guest needs", "Professional judgement within the prescribed test"]]],
    studyPlan: [["Build daily reading practice", "Read varied short passages and summarise their meaning clearly."], ["Practise service scenarios", "Explain why a response is considerate, practical and appropriate to the situation."], ["Balance the sections", "Combine numerical drills with language and awareness so one area does not dominate your study time."]],
    faqs: [["Is hospitality preparation only general knowledge?", "No. The entrance can also assess numerical, reasoning, language and service-aptitude skills."], ["Is the entrance result the final admission step?", "No. The applicable counselling and institutional admission conditions still apply."]],
    relatedCodes: ["NCHM_JEE"],
  }),
  professional: content({
    audience: "Students and graduates considering accountancy, company-secretarial, cost-accounting or other professional qualifications.",
    outcome: "Understand the complete qualification pathway, including examinations, practical training and registration requirements.",
    stages: [["Check your entry route", "Foundation and direct-entry routes depend on the professional body and your qualification."], ["Plan examination levels", "Each body defines its own stages, subject groups, exemptions and progression rules."], ["Include practical requirements", "Training, skills modules and membership conditions may be separate from passing examinations."]],
    syllabus: [["Financial and business foundations", ["Accounting and financial reporting where prescribed", "Business economics and quantitative foundations", "Commercial context and analysis"]], ["Law and compliance", ["Business and company law for the chosen qualification", "Taxation and compliance where prescribed", "Ethics and professional responsibility"]], ["Advanced professional work", ["Audit, cost or management accounting as applicable", "Case-based application", "Practical training and prescribed skills modules"]]],
    studyPlan: [["Map the full qualification", "Note examination levels, training milestones and registration validity before setting a study schedule."], ["Use current institute material", "Keep amendments and the applicable syllabus version aligned with your attempt."], ["Practise written application", "Work through numerical cases and reasoned explanations, then review against the institute's guidance."]],
    faqs: [["Does passing the first level complete the qualification?", "No. Further examinations, training and professional-body requirements can apply."], ["Can I use old tax or law material unchanged?", "Check the amendments and syllabus applicable to your examination attempt before relying on it."]],
    relatedCodes: ["CA_FOUNDATION", "CS_EXECUTIVE", "CMA_FOUNDATION"],
  }),
  "school-entrance": content({
    audience: "School students and families comparing admissions to residential or specialist schools.",
    outcome: "Choose the school and entry class, then build an age-appropriate plan around that entrance test.",
    stages: [["Choose the school and class", "Entrance rules differ for the institution, entry class and admission year."], ["Confirm eligibility and test language", "Check age, schooling, residence and language requirements in the prospectus."], ["Complete admission checks", "The school may require document verification or other prescribed admission steps after the result."]],
    syllabus: [["Numerical foundations", ["Arithmetic at the prescribed school level", "Number sense and word problems", "Accuracy with familiar concepts"]], ["Language and reasoning", ["Reading comprehension", "Language skills for the selected test", "Mental ability where prescribed"]], ["Class-specific subjects", ["Science or social studies where included", "The exact entry-class syllabus", "Understanding the test's response format"]]],
    studyPlan: [["Keep practice manageable", "Use short sessions and familiar examples to build confidence."], ["Read and explain", "Ask the learner to explain the question before solving it, especially in word problems."], ["Introduce timed practice gradually", "Begin with accuracy and move to complete papers after the format feels familiar."]],
    faqs: [["Is the same entrance used for every entry class?", "No. Eligibility and papers can differ by class and school."], ["Should preparation replace regular school learning?", "Use the published syllabus to connect preparation with schoolwork and maintain a sustainable routine."]],
    relatedCodes: ["AISSEE", "JNVST"],
  }),
  "state-recruitment": content({
    audience: "Candidates exploring state and union-territory department, police, judicial and other recruitment routes.",
    outcome: "Locate the responsible recruiting body and exact post notification before choosing your subjects or preparing for extra tests.",
    stages: [["Identify the recruiting authority", "Recruitment may be run by a commission, board, department or court rather than one common state examination."], ["Read the post-specific scheme", "Written papers, law or technical subjects, language tests and physical assessments differ by post."], ["Check final requirements", "Verify documents, experience and any notified medical, physical or professional-registration conditions."]],
    syllabus: [["State context where specified", ["State history, geography and administration", "Regional language requirements", "Current affairs relevant to the role"]], ["General recruitment skills", ["Reasoning and quantitative aptitude where included", "Language comprehension", "General awareness"]], ["Professional or practical requirements", ["Law subjects for judicial recruitment", "Technical subjects for specialist roles", "Skill or physical assessments only where notified"]]],
    studyPlan: [["Use the exact advertisement", "Record the post code, qualification and selection stages rather than following a generic state-exam plan."], ["Separate general and specialist study", "Allocate time according to the notified syllabus and subject weightage."], ["Prepare for later stages early", "Keep documents ready and schedule any required skills practice alongside written study."]],
    faqs: [["Is a state recruitment family one examination?", "No. It groups related notifications, each with its own application and selection process."], ["Do police and judicial recruitment share a syllabus?", "No. The role, qualification and assessment requirements are fundamentally different."]],
    relatedCodes: ["STATE_POLICE", "JUDICIAL_SERVICES"],
  }),
};

const specificGuides: Record<string, GuideContent & { scopeNote?: string; contentLevel?: "exam" | "family" }> = {
  KERALA_PSC: {
    ...content({
      audience: "Aspirants exploring Kerala government posts through Kerala PSC.",
      outcome: "Find the qualification-level or post-specific route that fits you, then prepare from that notification's syllabus.",
      keyFacts: [["Guide type", "Commission exam family"], ["State", "Kerala"], ["First decision", "Choose your post and category number"]],
      stages: [["Find your notification", "Use the post name and category number to check qualification, age conditions and application requirements."], ["Check the applicable examination", "The syllabus library includes 10th-level, Plus Two-level and degree-level common preliminary routes, alongside post-specific examinations."], ["Follow the post's next stage", "Mains, practical or physical tests, interviews and verification apply only where the recruitment notice requires them."]],
      syllabus: [["Common general-knowledge areas", ["History, geography, economy and civic institutions", "Kerala history and social reform", "Science and current affairs"]], ["Aptitude and languages", ["Arithmetic and mental ability where listed", "English", "Malayalam, Tamil or Kannada as prescribed"]], ["Post-specific depth", ["The selected qualification-level syllabus", "Technical or professional subjects for specialist posts", "Separate mains syllabus where published"]]],
      studyPlan: [["Save the exact syllabus", "Write the category number beside your topic checklist. Avoid mixing another post's syllabus into your plan."], ["Build Kerala knowledge steadily", "Connect regional history, geography and reform movements with broader general studies."], ["Use the correct previous papers", "Choose papers matching the level and post, and keep a notebook for language and calculation mistakes."]],
      faqs: [["Is Kerala PSC a single exam?", "No. Kerala PSC conducts recruitment for many posts. The notification and category number determine your route."], ["Does every post have prelims and mains?", "No. Follow the selection scheme for the specific post; common preliminary examinations do not cover every recruitment."], ["Which syllabus should I begin with?", "Start with the exact post's published syllabus. Use a common qualification-level syllabus only when the notification places your post under it."]],
      sources: [["Kerala PSC syllabus library", "https://www.keralapsc.gov.in/index.php/syllabus1"], ["Kerala PSC notifications and examination updates", "https://www.keralapsc.gov.in/"]],
      relatedCodes: ["UPSC_CSE", "TNPSC", "KPSC_KARNATAKA"],
    }),
    contentLevel: "family",
    scopeNote: "Kerala PSC is a family of recruitments. These are common preparation areas, not a single syllabus or an announcement of an open vacancy. Use the post's category number to confirm every requirement.",
  },
  NDA: content({
    audience: "School-level aspirants exploring the National Defence Academy and Naval Academy officer-entry route.",
    outcome: "Prepare for both written papers while understanding the selection-board and service requirements that follow.",
    keyFacts: [["Written papers", "Mathematics + General Ability Test"], ["Written total", "900 marks"], ["Standard paper duration", "2½ hours each"]],
    stages: [["Written examination", "Mathematics carries 300 marks; the General Ability Test carries 600. Both papers use objective questions."], ["SSB assessment", "Candidates shortlisted from the written examination proceed to the prescribed intelligence and personality assessment."], ["Medical standards and final merit", "Final selection also depends on the relevant service standards, merit, preferences and vacancies."]],
    syllabus: [["Mathematics", ["Algebra, matrices and determinants", "Trigonometry, coordinate geometry and vectors", "Calculus, statistics and probability"]], ["GAT: English", ["Grammar and vocabulary", "Reading comprehension", "Usage and cohesion"]], ["GAT: general knowledge", ["Physics, chemistry and general science", "History, geography and social studies", "Current events"]]],
    studyPlan: [["Build reliable mathematics", "Revise a concept, solve it without notes, then practise mixed timed questions."], ["Keep both GAT parts active", "Combine daily reading with short science and general-knowledge revision."], ["Review two-paper stamina", "Practise both papers and analyse errors. Follow the instructions for negative marking rather than guessing a universal mark per question."]],
    faqs: [["Can I prepare only for mathematics?", "No. GAT is a separate paper carrying 600 of the 900 written marks."], ["Is the SSB the same as another written test?", "No. It assesses intelligence and personality through the prescribed selection-board process."], ["Is eligibility identical for every wing?", "No. Check the current notice's service-specific education requirements and date-of-birth window."]],
    sources: [["UPSC NDA & NA examination", "https://cms.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2026/"], ["UPSC scheme and syllabus", "https://upsc.gov.in/uploads/2026/07/Notific-NDA-NA-I-2025-Engl-11122024F-1.pdf"]],
    relatedCodes: ["UPSC_CDS", "AFCAT", "UPSC_CAPF_AC"],
  }),
  UPSC_CSE: content({
    audience: "Candidates exploring the Indian civil services through UPSC's Civil Services Examination.",
    outcome: "Build an integrated plan for preliminary screening, descriptive mains and the personality test.",
    keyFacts: [["Prelims", "Two objective papers"], ["Mains", "Descriptive papers"], ["Final assessment", "Written mains + personality test"]],
    stages: [["Preliminary screening", "General Studies I and General Studies II are compulsory. Paper II is qualifying; preliminary marks do not enter the final merit total."], ["Main written examination", "The scheme includes essay, general studies and optional-subject papers, alongside qualifying language papers."], ["Personality test", "Candidates meeting the mains standard proceed to the interview/personality test. Final ranking uses the prescribed mains and interview marks."]],
    syllabus: [["Preliminary general studies", ["History, geography and polity", "Economy, environment and science", "National and international current events"]], ["CSAT foundations", ["Comprehension", "Reasoning and analytical ability", "Basic numeracy and data interpretation"]], ["Main examination", ["Essay and General Studies I–IV", "Selected optional subject", "Qualifying language papers as applicable"]]],
    studyPlan: [["Connect prelims and mains", "Use the same topic notes for factual revision and for explaining causes, consequences and alternatives."], ["Keep CSAT in the routine", "Diagnose comprehension and numeracy early; a qualifying paper still requires deliberate preparation."], ["Write and review", "Practise concise answers and essays, checking whether you addressed the question rather than simply recalled facts."]],
    faqs: [["Do preliminary marks count towards the final rank?", "No. Prelims is the screening stage for admission to mains."], ["Is CSAT optional?", "No. Both preliminary papers are compulsory. General Studies II has a qualifying threshold specified in the rules."], ["Should optional-subject preparation wait until after prelims?", "Build a realistic integrated schedule; optional papers require their own sustained study and answer practice."]],
    sources: [["UPSC examination structure and FAQs", "https://www.upsc.gov.in/about-us/divisions/examination/"], ["UPSC CSE 2026 scheme and syllabus", "https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf"]],
    relatedCodes: ["KERALA_PSC", "UPPSC", "TNPSC", "UPSC_IFOS"],
  }),
  SSC_CGL: content({
    audience: "Graduates exploring the central-government posts covered by SSC CGL.",
    outcome: "Prepare for Tier I and Tier II together while checking post-specific papers, skills and eligibility.",
    keyFacts: [["Selection papers", "Tier I and Tier II"], ["Tier I sections", "Reasoning, awareness, quant, English"], ["Post requirements", "Check the CGL notice"]],
    stages: [["Tier I", "The screening paper covers reasoning, general awareness, quantitative aptitude and English comprehension."], ["Tier II", "Paper I includes mathematics, reasoning, English, general awareness, computer knowledge and a data-entry component. Additional papers depend on the post."], ["Post allocation and checks", "Preferences, qualifying conditions and document or post-specific requirements remain important after the written stages."]],
    syllabus: [["Mathematical abilities", ["Arithmetic and number systems", "Algebra, geometry and trigonometry", "Statistics and data interpretation"]], ["Reasoning and language", ["Verbal and non-verbal reasoning", "Grammar and vocabulary", "Reading comprehension"]], ["Awareness and applied skills", ["General awareness and science", "Computer knowledge", "Data-entry practice and any required specialist paper"]]],
    studyPlan: [["Prepare beyond Tier I", "Include computer knowledge and the applicable Tier II subjects from the start."], ["Measure accuracy by topic", "Separate conceptual, calculation and reading errors, then revisit the weakest category."], ["Practise the notified timing", "Read the current notice before simulating section timings and negative marking."]],
    faqs: [["Does every CGL candidate take the same additional paper?", "No. Additional papers and qualification requirements depend on the posts being considered."], ["Can I ignore the data-entry component?", "No. Read the qualifying and exemption rules applicable to your candidature and preferred posts."]],
    sources: [["SSC CGL 2026 official notification", "https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf"], ["SSC examination schemes", "https://ssc.gov.in/for-candidates/scheme-of-examination"]],
    relatedCodes: ["SSC_CHSL", "SSC_MTS", "SSC_SELECTION_POST"],
  }),
  JEE_MAIN: {
    ...content({
      audience: "Students exploring undergraduate engineering through JEE Main Paper 1.",
      outcome: "Build balanced physics, chemistry and mathematics preparation, then plan the relevant engineering admission route.",
      keyFacts: [["Guide focus", "Paper 1: B.E. / B.Tech."], ["Subjects", "Physics, chemistry, mathematics"], ["Mode", "Computer-based test"]],
      stages: [["Choose the right paper", "Paper 1 is the B.E./B.Tech. route. Architecture and planning use different papers and components."], ["Take the entrance examination", "Paper 1 tests mathematics, physics and chemistry using multiple-choice and numerical-answer questions."], ["Follow the admission route", "Use the relevant counselling process. Eligibility for JEE Advanced is a separate question governed by its own rules."]],
      syllabus: [["Mathematics", ["Algebra and functions", "Calculus and coordinate geometry", "Vectors, three-dimensional geometry, probability and statistics"]], ["Physics", ["Mechanics and thermal physics", "Electricity, magnetism and optics", "Modern physics and experimental skills"]], ["Chemistry", ["Physical chemistry concepts and calculations", "Inorganic chemistry", "Organic chemistry and practical principles"]]],
      studyPlan: [["Align with the published syllabus", "Mark completed, weak and unstarted units; do not rely on an old chapter list."], ["Alternate depth and speed", "Solve carefully first, then use mixed timed sets to improve selection and execution."], ["Review all three subjects", "Keep a compact formula and mistake notebook and revisit it between full papers."]],
      faqs: [["Is this the architecture paper?", "No. This guide focuses on Paper 1. B.Arch. and B.Planning have their own papers and subject combinations."], ["Does a JEE Main score itself complete admission?", "No. Counselling, eligibility and institute requirements must also be satisfied."]],
      sources: [["JEE Main 2027 information bulletin", "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf"], ["JEE Main 2027 syllabus", "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf"]],
      relatedCodes: ["JEE_ADVANCED", "KEAM", "WBJEE", "NATA"],
    }),
    scopeNote: "This guide covers JEE Main Paper 1 (B.E./B.Tech.). Paper 2A and Paper 2B have different architecture and planning requirements. Confirm the bulletin for your examination year.",
  },
  JEE_ADVANCED: content({
    audience: "Eligible candidates pursuing the JEE Advanced route to participating IIT undergraduate programmes.",
    outcome: "Develop deeper problem-solving across physics, chemistry and mathematics and prepare to complete both papers.",
    keyFacts: [["Papers", "Paper 1 and Paper 2"], ["Subjects in each", "Physics, chemistry, mathematics"], ["Standard duration", "3 hours per paper"]],
    stages: [["Confirm Advanced eligibility", "Review the current eligibility rules and the applicable route from JEE Main before registering."], ["Complete both papers", "Both papers are compulsory. Each contains physics, chemistry and mathematics and assesses reasoning and analysis."], ["Follow admission requirements", "Rank, programme eligibility and the applicable counselling process determine the next step."]],
    syllabus: [["Physics", ["Mechanics and thermal physics", "Electricity and magnetism", "Optics and modern physics"]], ["Chemistry", ["Physical chemistry", "Inorganic chemistry", "Organic chemistry"]], ["Mathematics", ["Algebra, trigonometry and geometry", "Differential and integral calculus", "Vectors, probability and statistics"]]],
    studyPlan: [["Explain the model before calculating", "Sketch, list assumptions and identify the concepts a multi-step problem combines."], ["Use varied question formats", "Practise careful option selection and numerical responses; read each paper's marking instructions."], ["Review full-day performance", "Build a realistic two-paper routine, then revisit unresolved questions without time pressure."]],
    faqs: [["Can I take only one paper?", "No. Appearing in both papers is compulsory under the published scheme."], ["Is the marking pattern identical every year?", "Do not assume it is. The question paper's instructions specify the marking for each section."]],
    sources: [["JEE Advanced 2026 information brochure and syllabus", "https://jeeadv.ac.in/documents/IBEnglish_2026_1.pdf"], ["JEE Advanced official examination portal", "https://jeeadv.ac.in/"]],
    relatedCodes: ["JEE_MAIN", "IISER_IAT", "NEST"],
  }),
  NEET: content({
    audience: "Students exploring undergraduate medical and related admissions through NEET UG.",
    outcome: "Prepare physics, chemistry and biology together and understand the separate counselling stage.",
    keyFacts: [["Level", "Undergraduate entrance"], ["Subjects", "Physics, chemistry, biology"], ["Biology areas", "Botany and zoology"]],
    stages: [["Confirm the UG route", "Check the current bulletin's qualifying subjects and eligibility conditions for your intended course."], ["Take NEET UG", "The paper assesses physics, chemistry and biology. Use the official syllabus and bulletin for the applicable scheme."], ["Apply through counselling", "Follow the appropriate national, state or institution counselling route; a score is not an admission offer."]],
    syllabus: [["Biology", ["Cell biology, diversity and structural organisation", "Plant and human physiology", "Genetics, reproduction, biotechnology and ecology"]], ["Physics", ["Mechanics and thermal physics", "Electricity, magnetism and optics", "Modern physics and experimental skills"]], ["Chemistry", ["Physical chemistry", "Inorganic chemistry", "Organic chemistry and practical principles"]]],
    studyPlan: [["Make biology active", "Recall diagrams, processes and comparisons without looking, then check the details."], ["Keep numerical work regular", "Practise physics and physical chemistry in small daily sets rather than leaving them for full mocks."], ["Review the reason for each error", "Distinguish memory gaps, incorrect concepts, calculation slips and misread options."]],
    faqs: [["Is NEET UG the same as NEET PG?", "No. NEET PG is a separate postgraduate route for eligible medical graduates."], ["Does qualifying guarantee an MBBS seat?", "No. Rank, eligibility, preferences, counselling rules and available seats determine admission."]],
    sources: [["NEET UG 2026 information bulletin and syllabus", "https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf"], ["NEET UG official notices", "https://neet.nta.nic.in/"]],
    relatedCodes: ["NEET_PG", "AIAPGET", "INI_CET"],
  }),
  NEET_PG: content({
    audience: "Eligible medical graduates exploring postgraduate medical education through NEET PG.",
    outcome: "Organise revision across undergraduate medical knowledge and clinical applications while checking internship and registration requirements.",
    keyFacts: [["Level", "Postgraduate medical entrance"], ["Academic foundation", "MBBS knowledge areas"], ["Conducting body", "NBEMS"]],
    stages: [["Confirm professional eligibility", "Review the recognised qualification, medical registration and session-specific internship requirements."], ["Take the computer-based examination", "Prepare from the MBBS-level knowledge areas specified by the bulletin and follow its timing and navigation instructions."], ["Follow PG counselling", "Apply through the relevant counselling route for the courses and institutions covered by NEET PG."]],
    syllabus: [["Foundational sciences", ["Anatomy", "Physiology", "Biochemistry"]], ["Disease mechanisms and prevention", ["Pathology, microbiology and pharmacology", "Forensic medicine", "Community medicine"]], ["Clinical integration", ["Medicine and allied subjects", "Surgery and allied subjects", "Obstetrics, gynaecology and paediatrics"]]],
    studyPlan: [["Connect subjects through cases", "Link basic mechanisms with presentation, investigation and management principles in your revision."], ["Review images and mistakes", "Revisit missed clinical or visual questions and identify the discriminating clue."], ["Practise the current interface rules", "Use the official demo and bulletin to understand section timing before a full simulated paper."]],
    faqs: [["Can a school student take NEET PG instead of NEET UG?", "No. NEET PG requires the medical qualifications and other conditions specified by NBEMS."], ["Does NEET PG cover every postgraduate medical admission?", "No. Some institutions and programmes use separate routes; verify the intended programme."]],
    sources: [["NBEMS NEET PG examination information", "https://natboard.edu.in/viewnbeexam?exam=neetpg"], ["NBEMS postgraduate examination notices", "https://natboard.edu.in/allnotice?NBEMSNOTICE=neet"]],
    relatedCodes: ["INI_CET", "NEET_MDS", "NEET_SS"],
  }),
  IBPS_PO: content({
    audience: "Candidates exploring probationary-officer and management-trainee roles in participating public-sector banks.",
    outcome: "Build aptitude, financial awareness and communication skills for the successive IBPS PO assessments.",
    keyFacts: [["Written stages", "Preliminary and main examinations"], ["Later assessments", "Personality test and interview"], ["Recruitment", "Participating banks"]],
    stages: [["Preliminary examination", "Build speed and accuracy in English, quantitative aptitude and reasoning for the preliminary stage."], ["Main examination", "Prepare the main examination's aptitude, awareness and English requirements, including the prescribed descriptive component."], ["Personality test and interview", "The current CRP process includes a personality test before the interview. Follow the current notification and candidate instructions."]],
    syllabus: [["Quantitative and reasoning work", ["Arithmetic and data interpretation", "Logical puzzles and arrangements", "Reasoning and analytical questions"]], ["Language", ["English comprehension and usage", "Clear written expression", "Descriptive English as prescribed"]], ["Financial awareness", ["Banking and economic developments", "Financial institutions and terminology", "General awareness relevant to the main examination"]]],
    studyPlan: [["Improve calculation fluency", "Use short daily arithmetic drills and explain the setup of each data-interpretation problem."], ["Prepare for mains early", "Add financial awareness and writing to the routine before the preliminary result."], ["Review selection decisions", "Analyse which questions or sets consumed time and practise explaining banking concepts aloud."]],
    faqs: [["Is this the recruitment route for every bank?", "No. It concerns the participating banks in the specific IBPS common recruitment process."], ["Is the personality test optional?", "The CRP PO/MT XVI notice makes participation mandatory before interview. Read the instructions for your own recruitment cycle."]],
    sources: [["IBPS PO/MT XVI recruitment notices", "https://www.ibps.in/index.php/management-trainees-xvi/"], ["IBPS PO XVI personality-test notice", "https://www.ibps.in/wp-content/uploads/NOTICE-FOR-PERSONALITY-TEST_CRP-PO-XVI.pdf"], ["IBPS PO XVI detailed scheme", "https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf"]],
    relatedCodes: ["SBI_PO", "RBI_GRADE_B", "IBPS_RRB_SCALE_I"],
  }),
  CAT: content({
    audience: "Graduates and eligible final-year students considering management programmes that accept CAT.",
    outcome: "Build balanced performance across the three CAT sections and plan each institution's admission process.",
    keyFacts: [["Sections", "VARC, DILR and QA"], ["Outcome", "Scores and percentiles"], ["Admission", "Institute-specific selection"]],
    stages: [["Choose programmes and apply", "Check programme eligibility and whether separate institute applications are required."], ["Take CAT", "The test reports performance in verbal ability and reading comprehension, data interpretation and logical reasoning, and quantitative ability."], ["Follow institute shortlisting", "Institutes use their own admission policies and subsequent selection stages; CAT does not itself award a place."]],
    syllabus: [["VARC preparation", ["Reading comprehension and inference", "Understanding arguments", "Paragraph structure and verbal reasoning"]], ["DILR preparation", ["Interpreting tables and charts", "Logical arrangements and constraints", "Selecting and solving multi-question sets"]], ["QA preparation", ["Arithmetic", "Algebra and number properties", "Geometry and quantitative problem solving"]]],
    studyPlan: [["Read and summarise daily", "Identify the main claim and the author's reasoning instead of only increasing reading speed."], ["Practise choosing a set", "For DILR, compare difficulty and solve a manageable set accurately before moving on."], ["Use mocks as feedback", "Review every attempt, skip and time sink. Maintain a section-specific improvement plan."]],
    faqs: [["Is CAT a fixed chapter-by-chapter syllabus?", "The named sections define the test areas. The preparation topics here are an editorial study map, not an official exhaustive syllabus."], ["Does a high overall percentile guarantee an IIM offer?", "No. Institutes apply their own shortlisting and final-selection criteria."]],
    sources: [["CAT official examination and admissions information", "https://iimcat.ac.in/"], ["CAT section names and score reporting", "https://iimcat.ac.in/per/g01/pub/756/ASM/WebPortal/1/PDF/Scoring_and_Equating_Process.pdf"]],
    relatedCodes: ["XAT", "CMAT", "MAT", "SNAP"],
  }),
  CLAT: {
    ...content({
      audience: "Students exploring five-year integrated undergraduate law programmes at participating National Law Universities.",
      outcome: "Develop passage-based comprehension, reasoning and numerical interpretation for UG CLAT.",
      keyFacts: [["Guide focus", "Undergraduate CLAT"], ["Published 2027 scheme", "120 questions · 2 hours"], ["Core skill", "Comprehension and reasoning"]],
      stages: [["Confirm the undergraduate route", "UG CLAT serves the relevant five-year law programmes. PG CLAT has a separate law-subject syllabus."], ["Take the entrance examination", "The published UG scheme covers five subject areas through passage-based and numerical questions."], ["Complete counselling", "Follow the Consortium's preferences, seat allocation and document requirements for participating universities."]],
      syllabus: [["Reading and awareness", ["English language", "Current affairs including general knowledge"]], ["Reasoning", ["Legal reasoning from supplied principles", "Logical reasoning and argument analysis"]], ["Quantitative techniques", ["Interpreting numerical information", "Ratios, algebra and mensuration", "Statistical estimation at the prescribed level"]]],
      studyPlan: [["Read for evidence", "Distinguish what the passage says from what you already know about the subject."], ["Apply rules carefully", "Translate a legal principle into a short rule, then test it against each fact in the scenario."], ["Keep numeracy in the routine", "Practise extracting relevant values from short sets before performing calculations."]],
      faqs: [["Do I need prior legal knowledge for UG legal reasoning?", "The official syllabus says prior law knowledge is not required for that section; apply the principles supplied in the passage."], ["Can I use this guide for CLAT PG?", "No. PG CLAT assesses undergraduate law subjects and has a separate syllabus."], ["Does CLAT cover NLU Delhi's usual admission route?", "Check AILET and NLU Delhi's own admissions requirements separately."]],
      sources: [["CLAT 2027 UG syllabus", "https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-syllabus.html"], ["CLAT 2027 UG question format", "https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-question-format.html"], ["CLAT 2027 admissions FAQs", "https://consortiumofnlus.ac.in/clat-2027/FAQs.html"]],
      relatedCodes: ["AILET", "AIBE"],
    }),
    scopeNote: "This guide is for UG CLAT. It uses the published 2027 syllabus and format; postgraduate CLAT has different subject requirements.",
  },
  GATE: content({
    audience: "Candidates exploring graduate-level technical study, research and other opportunities that accept a GATE score.",
    outcome: "Choose the correct GATE paper and prepare its subject syllabus alongside General Aptitude.",
    keyFacts: [["Common component", "General Aptitude"], ["Subject component", "Selected test-paper syllabus"], ["Mode", "Computer-based test"]],
    stages: [["Choose your test paper", "Check programme requirements and the permitted combinations before selecting one or two papers."], ["Take GATE", "The scheme uses multiple-choice, multiple-select and numerical-answer questions, with paper-specific subject requirements."], ["Apply to the intended opportunity", "Admission, financial assistance or recruitment follows the relevant institution's or employer's separate process."]],
    syllabus: [["General Aptitude", ["Verbal aptitude", "Quantitative aptitude", "Analytical and spatial aptitude"]], ["Selected technical or academic paper", ["The official syllabus for your paper code", "Engineering mathematics where included", "Mandatory and optional sections where applicable"]], ["Question formats", ["Single-answer multiple choice", "Multiple-select questions", "Numerical-answer problems"]]],
    studyPlan: [["Use the revised syllabus", "GATE 2027 publishes revised paper syllabi. Compare your notes with the selected paper's current document."], ["Build conceptual links", "Solve numerical problems with units and assumptions, then explain why the method applies."], ["Practise by response type", "Treat MCQ, MSQ and numerical-answer instructions separately; do not assume one marking rule for all questions."]],
    faqs: [["Does every GATE paper have the same subject syllabus?", "No. General Aptitude is common, while the subject syllabus and some section choices depend on the paper code."], ["Does qualifying GATE guarantee admission or employment?", "No. The relevant institution or employer sets its own selection requirements."]],
    sources: [["GATE 2027 test papers and revised syllabi", "https://gate2027.iitm.ac.in/exam_papers_and_syllabus"], ["GATE 2027 question-paper pattern", "https://gate2027.iitm.ac.in/question_paper_pattern"]],
    relatedCodes: ["GATE_CS", "IIT_JAM", "UGC_NET"],
  }),
  CUET: {
    ...content({
      audience: "Students exploring undergraduate programmes at universities participating in CUET UG.",
      outcome: "Select the papers required by your target courses and prepare each selected language, domain or aptitude subject.",
      keyFacts: [["Level", "Undergraduate admission"], ["Paper choice", "Course-dependent combination"], ["Admission decision", "Participating university"]],
      stages: [["Choose courses before papers", "Read each university's programme eligibility and accepted CUET subject combination."], ["Take the selected tests", "The syllabus library separates language papers, domain subjects and the General Aptitude Test."], ["Apply to universities", "Complete the relevant university's admissions or counselling process after the score is available."]],
      syllabus: [["Language papers", ["The selected language's official syllabus", "Reading and language skills", "Vocabulary and comprehension where prescribed"]], ["Domain subjects", ["The subject code required by the course", "Published units for that domain", "Concepts and applications within those units"]], ["General Aptitude Test, if required", ["The official aptitude syllabus", "Reasoning and numerical preparation", "General awareness where prescribed"]]],
      studyPlan: [["Build a course-to-subject checklist", "Compare universities before finalising your exam papers."], ["Revise domain units systematically", "Use the official subject PDF and practise questions from one unit before mixing topics."], ["Track two application processes", "Keep examination registration and university admission tasks separate in your plan."]],
      faqs: [["Must every candidate take the same domain subjects?", "No. Your subject choices need to satisfy your intended programmes' admission requirements."], ["Is the General Aptitude Test required for every course?", "Do not assume so. Check the specific university and programme requirements."], ["Does a CUET application automatically apply to every university?", "No. Follow each university's separate admissions instructions."]],
      sources: [["CUET UG 2026 subject syllabus library", "https://cuet.nta.nic.in/cuetug-2026-syllabus/"], ["CUET UG official information", "https://cuet.nta.nic.in/"]],
      relatedCodes: ["CUET_PG", "IIT_JAM", "IISER_IAT"],
    }),
    scopeNote: "This guide covers CUET UG. The required papers depend on the university and course. CUET PG uses separate paper codes and syllabi.",
  },
  CTET: content({
    audience: "Aspiring teachers considering eligibility for primary or upper-primary teaching roles.",
    outcome: "Choose the correct school stage and prepare subject knowledge together with pedagogy.",
    keyFacts: [["Paper I", "Classes I–V"], ["Paper II", "Classes VI–VIII"], ["Purpose", "Teacher eligibility"]],
    stages: [["Choose the relevant paper", "Paper I concerns classes I–V; Paper II concerns classes VI–VIII. Candidates seeking both levels take both papers."], ["Prepare content and pedagogy", "Study child development, the language papers and the subject areas for the selected school stage."], ["Follow recruitment separately", "A CTET result does not appoint a teacher. Recruiting authorities verify eligibility under their own rules."]],
    syllabus: [["Shared foundations", ["Child development and pedagogy", "Language I", "Language II"]], ["Paper I subject areas", ["Mathematics", "Environmental studies", "How children learn these subjects"]], ["Paper II subject choice", ["Mathematics and science, or social studies/social science", "Subject content for the selected option", "Subject-specific pedagogy"]]],
    studyPlan: [["Connect theory to a classroom", "Use examples of learners' mistakes and ask which teaching response would support understanding."], ["Study content and teaching together", "Pair a subject topic with how it might be explained or assessed at the relevant school stage."], ["Practise both language papers", "Keep comprehension and language pedagogy in the weekly routine rather than treating them as an afterthought."]],
    faqs: [["Do I need both papers?", "The official scheme requires both when seeking eligibility for both classes I–V and VI–VIII."], ["Does CTET qualification guarantee a teaching job?", "No. Appointment is governed by the recruiting organisation's requirements and selection process."], ["Is pedagogy limited to the child-development section?", "No. The prescribed language and subject sections also include pedagogical aspects."]],
    sources: [["CTET September 2026 information bulletin", "https://ctet.nic.in/document/ctet-sept-2026-information-bulletin/"], ["CTET bulletin: scheme and detailed syllabus", "https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf"]],
    relatedCodes: ["KERALA_KTET", "TN_TET", "UGC_NET"],
  }),
};

// CS must be a separate guide: a generic GATE overview cannot stand in for its syllabus.
specificGuides.GATE_CS = {
  ...specificGuides.GATE,
  audience: "Candidates selecting the Computer Science and Information Technology paper in GATE.",
  outcome: "Build a connected understanding of computation, software and computer systems alongside mathematics and aptitude.",
  keyFacts: [{ label: "Paper code", value: "CS" }, { label: "Paper", value: "Computer Science & Information Technology" }, { label: "Common component", value: "General Aptitude" }],
  syllabus: [
    { title: "Mathematical and theoretical foundations", topics: ["Engineering mathematics and discrete structures", "Algorithms and data structures", "Theory of computation and compiler concepts"] },
    { title: "Computer systems", topics: ["Digital logic and computer organisation", "Operating systems", "Computer networks"] },
    { title: "Software and data", topics: ["Programming concepts", "Databases", "General Aptitude alongside the CS syllabus"] },
  ],
  studyPlan: [
    { title: "Follow prerequisite chains", body: "Connect discrete mathematics to algorithms and theory; connect organisation to operating systems." },
    { title: "Trace and explain", body: "Work through small programs, data structures, schedules and network examples by hand." },
    { title: "Audit the current CS syllabus", body: "Use the revised 2027 CS document as the final checklist. Treat this topic map as orientation, not the complete syllabus." },
  ],
  relatedCodes: ["GATE", "IIT_JAM", "UGC_NET"],
};

const codeAliases: Record<string, string> = { UPSC_NDA: "NDA", NEET_UG: "NEET", CUET_UG: "CUET" };

/**
 * Resolve a substantive guide for every directory record, without database access.
 * Render `scopeNote` beside syllabus/stages so category guidance is never presented
 * as a verified individual exam pattern. Source links are optional reference actions;
 * the product's primary preparation/admission navigation remains internal.
 */
export function getExamGuide(exam: Pick<DirectoryRecord, "code" | "name" | "category" | "kind" | "authority" | "officialUrl"> & Partial<Pick<DirectoryRecord, "state" | "summary">>): ExamGuide {
  const code = codeAliases[exam.code.toUpperCase()] ?? exam.code.toUpperCase();
  const specific = specificGuides[code];
  const base = specific ?? categoryGuides[exam.category] ?? categoryGuides["university-admissions"];
  const contentLevel = specific?.contentLevel ?? (specific ? "exam" : "category");
  const scopeNote = specific?.scopeNote ?? (specific
    ? "A preparation overview based on the official sources below. Check the notification for your examination year for the complete syllabus, eligibility, timings and selection rules."
    : exam.kind === "family"
      ? `${exam.name} groups multiple recruitments or admission routes. The areas below explain the wider field; each notification has its own subjects, stages and requirements.`
      : `These are preparation themes for this category, not a verified paper pattern for ${exam.name}. Confirm the exact subjects and stages in the official notification from ${exam.authority}.`);
  const officialSource = { title: `${exam.authority}: official information`, url: exam.officialUrl };
  const sources = base.sources.length ? base.sources : [officialSource];
  return {
    ...base,
    contentLevel,
    scopeNote,
    reviewedAt: "2026-12-07",
    sources,
    keyFacts: base.keyFacts.length ? base.keyFacts : [
      { label: "Conducting body", value: exam.authority },
      { label: "Coverage", value: exam.state ?? "National / institution-specific" },
      { label: "Guide type", value: exam.kind === "family" ? "Exam family" : exam.kind === "qualification" ? "Professional qualification" : "Category preparation guide" },
    ],
    relatedCodes: base.relatedCodes.filter((related) => related !== code),
  };
}
