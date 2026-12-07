# Exam guide content and source review

Reviewed on 7 December 2026. Implementation: `src/data/exam-guides.ts`.

## Content contract

`getExamGuide(directoryRecord)` is a pure data resolver. It returns an audience, intended outcome, scope note, three or more process steps, grouped study areas, a practical study plan, FAQs, official references, key facts and related directory codes. It has no database access and cannot enable preparation, enrolment or applications.

There are 18 distinct category guides and dedicated guides for Kerala PSC, NDA, UPSC CSE, SSC CGL, JEE Main, JEE Advanced, NEET UG, NEET PG, IBPS PO, CAT, UG CLAT, GATE, GATE CS, CUET UG and CTET. Historic codes `UPSC_NDA`, `NEET_UG` and `CUET_UG` resolve to the corresponding current guide.

- `contentLevel: "exam"` identifies a dedicated guide. A short topic map is still not the complete official syllabus.
- `contentLevel: "family"` is used for Kerala PSC. It explicitly distinguishes common qualification-level examinations and post-specific recruitments.
- `contentLevel: "category"` is an orientation guide for the wider field. Its process steps and study themes must not be presented as a verified selection scheme for the individual record.
- Render `scopeNote` near the guide content. The fallback text names the exam and conducting authority so readers know precisely what has not been individually verified.
- Actual preparation availability must come from `DirectoryExam.preparation`, never from guide presence, a related code or the number of directory entries.
- `reviewedAt` records this editorial review. It does not certify that applications are open or that the page is a live notification service.

The guide deliberately omits age windows, application deadlines, vacancies, fees and cutoff predictions. Those change by cycle and require an ongoing notification workflow. Quantitative facts are limited to a small number of explicitly sourced paper structures. They are labelled with the relevant published cycle where appropriate.

## Research: what a useful exam page contains

The [Testbook NDA syllabus page](https://testbook.com/upsc-nda/syllabus) organises subject breakdowns, examination pattern, preparation advice and FAQs around a clear exam identity. The [Unacademy NDA syllabus page](https://unacademy.com/content/nda/notification/syllabus/) uses an overview, paper-level syllabus and practice guidance. These were reviewed for information architecture only; no prose or images were copied.

Some competitor pages contained conflicting or outdated NDA facts. Their age, eligibility, marking and selection claims were not adopted. Official examination bodies remain the authority for factual content.

Applied page structure: identify the reader and destination; show the relevant process; give concrete subject groups; explain how to start; answer decisions that commonly cause confusion; keep source material available without turning the primary action into an external link. This addresses the former pages' empty overview and circular preparation action.

## Primary references

| Guide | References and content checked |
| --- | --- |
| Kerala PSC | [Syllabus library](https://www.keralapsc.gov.in/index.php/syllabus1), including common preliminary and post-specific main papers; [commission portal](https://www.keralapsc.gov.in/) for notification-based recruitment. A family is not one examination. |
| NDA | [UPSC NDA I 2026 examination page](https://cms.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2026/) and [official published scheme and syllabus](https://upsc.gov.in/uploads/2026/07/Notific-NDA-NA-I-2025-Engl-11122024F-1.pdf). Mathematics/GAT, 300/600 marks and standard 2½-hour papers; no age-window claim is copied from the older scheme document. |
| UPSC CSE | [UPSC examination FAQs](https://www.upsc.gov.in/about-us/divisions/examination/) and [2026 notice](https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf). Preliminary screening versus final merit, qualifying GS II, descriptive mains and personality test. |
| SSC CGL | [CGL 2026 notice](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf) and [SSC scheme page](https://ssc.gov.in/for-candidates/scheme-of-examination). Tier I, Tier II components and post-dependent additional requirements. No old fixed section timing is hard-coded. |
| JEE Main | [2027 information bulletin](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf) and [2027 syllabus](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf), linked from [NTA's documents index](https://jeemain.nta.nic.in/documents/). Guide is expressly Paper 1; Paper 2A/2B are different routes. |
| JEE Advanced | [Official 2026 brochure](https://jeeadv.ac.in/documents/IBEnglish_2026_1.pdf). Both papers compulsory, three subjects in each, standard duration and variable marking instructions. |
| NEET UG | [NTA 2026 bulletin and syllabus](https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf), linked from [NTA NEET](https://neet.nta.nic.in/). UG science subject areas and distinction between examination and counselling. |
| NEET PG | [NBEMS examination information](https://natboard.edu.in/viewnbeexam?exam=neetpg), accessible through the [NBEMS mirror](https://webdisk.natboard.edu.in/viewnbeexam?exam=neetpg), and [current NBEMS notices](https://natboard.edu.in/allnotice?NBEMSNOTICE=neet). MBBS, registration and session-specific internship conditions. The subject groups are an editorial MBBS revision map; no historical question distribution is presented as current. |
| IBPS PO | [CRP PO/MT XVI notice index](https://www.ibps.in/index.php/management-trainees-xvi/), [2026 detailed notification](https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf), and [personality-test notice](https://www.ibps.in/wp-content/uploads/NOTICE-FOR-PERSONALITY-TEST_CRP-PO-XVI.pdf). Preliminary/main tests, main descriptive paper and mandatory personality-test participation before interview. |
| CAT | [Official CAT portal](https://iimcat.ac.in/) and [official section/score reporting document](https://iimcat.ac.in/per/g01/pub/756/ASM/WebPortal/1/PDF/Scoring_and_Equating_Process.pdf). The latter is an archived 2023 document, used only for the established section names; it is not a source for 2026 timing, counts or admission criteria. The portal was unavailable to the research fetch. Topic groups are explicitly preparation themes, not an official exhaustive syllabus. |
| UG CLAT | [2027 UG syllabus](https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-syllabus.html), [2027 question format](https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-question-format.html), [admissions FAQs](https://consortiumofnlus.ac.in/clat-2027/FAQs.html). Five areas, passage-based reasoning, published 120-question/two-hour format. [PG syllabus](https://consortiumofnlus.ac.in/clat-2027/pg-syllabus.html) confirms the different postgraduate law focus. |
| GATE / GATE CS | [2027 test papers and revised syllabus index](https://gate2027.iitm.ac.in/exam_papers_and_syllabus) and [2027 paper pattern](https://gate2027.iitm.ac.in/question_paper_pattern). Common aptitude, paper-specific content, MCQ/MSQ/NAT distinction. The CS topic map is not presented as the complete revised syllabus. |
| CUET UG | [2026 syllabus index](https://cuet.nta.nic.in/cuetug-2026-syllabus/) and [NTA CUET information](https://cuet.nta.nic.in/). Language/domain/aptitude choices, university-dependent programme requirements and separate university admission. CUET PG never inherits the UG guide. |
| CTET | [September 2026 bulletin page](https://ctet.nic.in/document/ctet-sept-2026-information-bulletin/) and [linked official PDF](https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf). Paper I classes I–V, Paper II VI–VIII, pedagogy and subject options. The PDF metadata retains an old filename, but its actual cover and contents state September 2026. Qualification is not appointment. |

The other records link to their own authority URL from `exam-directory.ts`. Their category guides deliberately avoid asserting an individual examination's marks, stages, eligibility or full syllabus. General study plans are editorial recommendations, not quoted rules or a promise of success.

## Maintenance and verification

When updating a dedicated guide, read the new official notification and corrigenda, update its source URL, and revise the review date. Do not silently carry numeric patterns into a later cycle. In particular, GATE 2027 explicitly announces revised syllabi, and the IBPS PO process includes a personality assessment.

`tests/platform/exam-guides.test.ts` verifies usable content and HTTPS references across every directory record, distinct coverage of all 18 categories, honest fallback classification, valid related-exam codes, and the important family/UG/PG/subject-paper distinctions. Tests do not claim to verify the external sites' current facts or link availability.
