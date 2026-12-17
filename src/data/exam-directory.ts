// Public discovery metadata only. Preparation is enabled solely by the published database catalogue.
// Sources and scope: docs/exam-directory.md
export type DirectoryRecord = {
  code: string; name: string; category: string; summary: string; authority: string; officialUrl: string;
  state?: string; kind: "exam" | "family" | "qualification"; aliases?: string[];
};

export const directoryCategories = [
  {
    "slug": "civil-services-psc",
    "name": "Civil services & PSC"
  },
  {
    "slug": "central-recruitment",
    "name": "SSC & central recruitment"
  },
  {
    "slug": "defence",
    "name": "Defence & uniformed services"
  },
  {
    "slug": "banking-insurance",
    "name": "Banking & insurance"
  },
  {
    "slug": "railways",
    "name": "Railways"
  },
  {
    "slug": "engineering-technology",
    "name": "Engineering & technology"
  },
  {
    "slug": "medical-health",
    "name": "Medical & health"
  },
  {
    "slug": "management",
    "name": "Management"
  },
  {
    "slug": "law",
    "name": "Law"
  },
  {
    "slug": "design-architecture",
    "name": "Design & architecture"
  },
  {
    "slug": "teaching-research",
    "name": "Teaching & research"
  },
  {
    "slug": "university-admissions",
    "name": "University & science"
  },
  {
    "slug": "state-entrance",
    "name": "State entrance tests"
  },
  {
    "slug": "agriculture",
    "name": "Agriculture & veterinary"
  },
  {
    "slug": "hospitality",
    "name": "Hospitality & travel"
  },
  {
    "slug": "professional",
    "name": "Professional qualifications"
  },
  {
    "slug": "school-entrance",
    "name": "School entrance"
  },
  {
    "slug": "state-recruitment",
    "name": "State & UT recruitment"
  }
] as const;

export const directoryRecords: DirectoryRecord[] = [
  {
    "code": "AGNIVEERVAYU",
    "name": "Agniveervayu",
    "category": "defence",
    "summary": "Selection for the Agniveervayu intake through the notified Air Force recruitment process.",
    "authority": "Indian Air Force",
    "officialUrl": "https://agnipathvayu.cdac.in/",
    "kind": "exam"
  },
  {
    "code": "AIIMS_NORCET",
    "name": "AIIMS NORCET",
    "category": "medical-health",
    "summary": "Nursing Officer Recruitment Common Eligibility Test.",
    "authority": "All India Institute of Medical Sciences",
    "officialUrl": "https://www.aiimsexams.ac.in/",
    "kind": "exam"
  },
  {
    "code": "AIIMS_NURSING",
    "name": "AIIMS nursing entrance examinations",
    "category": "medical-health",
    "summary": "Entrance examinations for nursing programmes as notified by AIIMS.",
    "authority": "All India Institute of Medical Sciences",
    "officialUrl": "https://www.aiimsexams.ac.in/",
    "kind": "family"
  },
  {
    "code": "AFCAT",
    "name": "Air Force Common Admission Test",
    "category": "defence",
    "summary": "Officer entry to notified Flying and Ground Duty branches of the Indian Air Force.",
    "authority": "Indian Air Force",
    "officialUrl": "https://careerairforce.gov.in/afcat-entry",
    "kind": "exam"
  },
  {
    "code": "AIAPGET",
    "name": "All India AYUSH Post Graduate Entrance Test",
    "category": "medical-health",
    "summary": "Entrance examination for postgraduate Ayurveda, Unani, Siddha and Homoeopathy programmes.",
    "authority": "National Testing Agency",
    "officialUrl": "https://exams.nta.ac.in/AIAPGET/",
    "kind": "exam"
  },
  {
    "code": "AIBE",
    "name": "All India Bar Examination",
    "category": "law",
    "summary": "Professional examination for the certificate of practice under the applicable Bar Council rules.",
    "authority": "Bar Council of India",
    "officialUrl": "https://www.allindiabarexamination.com/",
    "kind": "exam"
  },
  {
    "code": "AILET",
    "name": "All India Law Entrance Test",
    "category": "law",
    "summary": "An entrance route to law programmes at participating institutions.",
    "authority": "National Law University Delhi",
    "officialUrl": "https://nationallawuniversitydelhi.in/",
    "kind": "exam"
  },
  {
    "code": "AISSEE",
    "name": "All India Sainik Schools Entrance Examination",
    "category": "school-entrance",
    "summary": "Entrance test for admission to the school classes covered by the current Sainik Schools bulletin.",
    "authority": "National Testing Agency",
    "officialUrl": "https://exams.nta.nic.in/sainik-school-society/",
    "kind": "exam"
  },
  {
    "code": "AP_EAPCET",
    "name": "Andhra Pradesh EAPCET",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "APSCHE",
    "officialUrl": "https://cets.apsche.ap.gov.in/",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "APPSC",
    "name": "Andhra Pradesh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Andhra Pradesh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Andhra Pradesh Public Service Commission",
    "officialUrl": "https://psc.ap.gov.in/",
    "state": "Andhra Pradesh",
    "kind": "family",
    "aliases": [
      "Andhra Pradesh PCS",
      "APPSC"
    ]
  },
  {
    "code": "AP_TET",
    "name": "Andhra Pradesh Teacher Eligibility Test",
    "category": "teaching-research",
    "authority": "School Education Department Andhra Pradesh",
    "officialUrl": "https://aptet.apcfss.in/",
    "summary": "Teacher eligibility examination in Andhra Pradesh.",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_ECET",
    "name": "AP ECET",
    "category": "state-entrance",
    "summary": "Common entrance test for notified lateral-entry engineering and pharmacy admissions.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_EDCET",
    "name": "AP EdCET",
    "category": "state-entrance",
    "summary": "Entrance test for participating Bachelor of Education programmes.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_ICET",
    "name": "AP ICET",
    "category": "state-entrance",
    "summary": "Integrated common entrance test for participating MBA and MCA programmes.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_LAWCET",
    "name": "AP LAWCET / PGLCET",
    "category": "state-entrance",
    "summary": "Entrance tests for participating undergraduate and postgraduate law programmes.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_PGCET",
    "name": "AP PGCET",
    "category": "state-entrance",
    "summary": "Entrance test for participating postgraduate programmes.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "AP_PGECET",
    "name": "AP PGECET",
    "category": "state-entrance",
    "summary": "Postgraduate engineering common entrance test.",
    "authority": "Andhra Pradesh State Council of Higher Education",
    "officialUrl": "https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx",
    "state": "Andhra Pradesh",
    "kind": "exam"
  },
  {
    "code": "ARMY_CEE",
    "name": "Army Common Entrance Examination",
    "category": "defence",
    "summary": "Written selection for notified Army recruiting categories, including Agniveer entries.",
    "authority": "Indian Army",
    "officialUrl": "https://joinindianarmy.nic.in/",
    "kind": "exam"
  },
  {
    "code": "ARUNACHAL_PSC",
    "name": "Arunachal Pradesh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Arunachal Pradesh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Arunachal Pradesh Public Service Commission",
    "officialUrl": "https://appsc.gov.in/",
    "state": "Arunachal Pradesh",
    "kind": "family",
    "aliases": [
      "Arunachal Pradesh PCS",
      "ARUNACHAL PSC"
    ]
  },
  {
    "code": "ASSAM_PSC",
    "name": "Assam PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Assam Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Assam Public Service Commission",
    "officialUrl": "https://apsc.nic.in/",
    "state": "Assam",
    "kind": "family",
    "aliases": [
      "Assam PCS",
      "ASSAM PSC"
    ]
  },
  {
    "code": "BPSC",
    "name": "Bihar PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Bihar Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Bihar Public Service Commission",
    "officialUrl": "https://bpsc.bihar.gov.in/",
    "state": "Bihar",
    "kind": "family",
    "aliases": [
      "Bihar PCS",
      "BPSC"
    ]
  },
  {
    "code": "BITSAT",
    "name": "BITS Admission Test",
    "category": "engineering-technology",
    "summary": "Admission test for integrated first-degree programmes at participating BITS campuses.",
    "authority": "BITS Pilani",
    "officialUrl": "https://www.bitsadmission.com/",
    "kind": "exam"
  },
  {
    "code": "CA_FINAL",
    "name": "CA Final",
    "category": "professional",
    "summary": "Final-stage examination in the chartered accountancy qualification route.",
    "authority": "Institute of Chartered Accountants of India",
    "officialUrl": "https://www.icai.org/",
    "kind": "qualification"
  },
  {
    "code": "CA_FOUNDATION",
    "name": "CA Foundation",
    "category": "professional",
    "summary": "Foundation-stage examination in the chartered accountancy qualification route.",
    "authority": "Institute of Chartered Accountants of India",
    "officialUrl": "https://www.icai.org/",
    "kind": "qualification"
  },
  {
    "code": "CA_INTERMEDIATE",
    "name": "CA Intermediate",
    "category": "professional",
    "summary": "Intermediate-stage examination in the chartered accountancy qualification route.",
    "authority": "Institute of Chartered Accountants of India",
    "officialUrl": "https://www.icai.org/",
    "kind": "qualification"
  },
  {
    "code": "UPSC_CAPF_AC",
    "name": "Central Armed Police Forces (Assistant Commandants)",
    "category": "defence",
    "summary": "A selection route for defence or uniformed-service roles. Entry requirements depend on the notified post.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "CTET",
    "name": "Central Teacher Eligibility Test",
    "category": "teaching-research",
    "summary": "Teacher eligibility examination for the school levels covered by the CTET bulletin.",
    "authority": "Central Board of Secondary Education",
    "officialUrl": "https://ctet.nic.in/",
    "kind": "exam"
  },
  {
    "code": "CGPSC",
    "name": "Chhattisgarh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Chhattisgarh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Chhattisgarh Public Service Commission",
    "officialUrl": "https://psc.cg.gov.in/",
    "state": "Chhattisgarh",
    "kind": "family",
    "aliases": [
      "Chhattisgarh PCS",
      "CGPSC"
    ]
  },
  {
    "code": "CMA_FINAL",
    "name": "CMA Final",
    "category": "professional",
    "summary": "Final-stage examination in the cost and management accountancy qualification route.",
    "authority": "Institute of Cost Accountants of India",
    "officialUrl": "https://icmai.in/",
    "kind": "qualification"
  },
  {
    "code": "CMA_FOUNDATION",
    "name": "CMA Foundation",
    "category": "professional",
    "summary": "Foundation-stage examination in the cost and management accountancy qualification route.",
    "authority": "Institute of Cost Accountants of India",
    "officialUrl": "https://icmai.in/",
    "kind": "qualification"
  },
  {
    "code": "CMA_INTERMEDIATE",
    "name": "CMA Intermediate",
    "category": "professional",
    "summary": "Intermediate-stage examination in the cost and management accountancy qualification route.",
    "authority": "Institute of Cost Accountants of India",
    "officialUrl": "https://icmai.in/",
    "kind": "qualification"
  },
  {
    "code": "COAST_GUARD_CGCAT",
    "name": "Coast Guard CGCAT",
    "category": "defence",
    "summary": "Selection for notified Assistant Commandant entries.",
    "authority": "Indian Coast Guard",
    "officialUrl": "https://joinindiancoastguard.cdac.in/",
    "kind": "exam"
  },
  {
    "code": "COAST_GUARD_CGEPT",
    "name": "Coast Guard CGEPT",
    "category": "defence",
    "summary": "Selection for notified Navik and Yantrik entries.",
    "authority": "Indian Coast Guard",
    "officialUrl": "https://joinindiancoastguard.cdac.in/",
    "kind": "exam"
  },
  {
    "code": "UPSC_CDS",
    "name": "Combined Defence Services Examination",
    "category": "defence",
    "summary": "A selection route for defence or uniformed-service roles. Entry requirements depend on the notified post.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "UPSC_CMS",
    "name": "Combined Medical Services Examination",
    "category": "medical-health",
    "summary": "An examination route for medical education or recruitment.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "COMEDK_UGET",
    "name": "COMEDK UGET",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "COMEDK",
    "officialUrl": "https://www.comedk.org/",
    "state": "Karnataka",
    "kind": "exam"
  },
  {
    "code": "CAT",
    "name": "Common Admission Test",
    "category": "management",
    "summary": "An entrance route to management programmes at participating institutions.",
    "authority": "Indian Institutes of Management",
    "officialUrl": "https://iimcat.ac.in/",
    "kind": "exam"
  },
  {
    "code": "CEETA_PG",
    "name": "Common Engineering Entrance Test and Admissions PG",
    "category": "state-entrance",
    "summary": "Admission test for the postgraduate engineering programmes covered by the notification.",
    "authority": "Anna University",
    "officialUrl": "https://tancet.annauniv.edu/",
    "state": "Tamil Nadu",
    "kind": "exam"
  },
  {
    "code": "CEED",
    "name": "Common Entrance Examination for Design",
    "category": "design-architecture",
    "summary": "Design entrance examination used for participating postgraduate design admissions.",
    "authority": "Indian Institute of Technology Bombay",
    "officialUrl": "https://www.ceed.iitb.ac.in/",
    "kind": "exam"
  },
  {
    "code": "CLAT",
    "name": "Common Law Admission Test",
    "category": "law",
    "summary": "An entrance route to law programmes at participating institutions.",
    "authority": "Consortium of National Law Universities",
    "officialUrl": "https://consortiumofnlus.ac.in/",
    "kind": "exam"
  },
  {
    "code": "CMAT",
    "name": "Common Management Admission Test",
    "category": "management",
    "summary": "An entrance route to management programmes at participating institutions.",
    "authority": "National Testing Agency",
    "officialUrl": "https://exams.nta.ac.in/CMAT/",
    "kind": "exam"
  },
  {
    "code": "CUET_PG",
    "name": "Common University Entrance Test PG",
    "category": "university-admissions",
    "summary": "Admission to postgraduate programmes at participating universities.",
    "authority": "National Testing Agency",
    "officialUrl": "https://nta.gov.in/exams/",
    "kind": "exam"
  },
  {
    "code": "CSEET",
    "name": "Company Secretary Executive Entrance Test",
    "category": "professional",
    "summary": "Entrance examination for the Company Secretary qualification route, subject to current exemptions.",
    "authority": "Institute of Company Secretaries of India",
    "officialUrl": "https://www.icsi.edu/",
    "kind": "qualification"
  },
  {
    "code": "CS_EXECUTIVE",
    "name": "CS Executive",
    "category": "professional",
    "summary": "Executive-stage examinations in the Company Secretary qualification route.",
    "authority": "Institute of Company Secretaries of India",
    "officialUrl": "https://www.icsi.edu/",
    "kind": "qualification"
  },
  {
    "code": "CS_PROFESSIONAL",
    "name": "CS Professional",
    "category": "professional",
    "summary": "Professional-stage examinations in the Company Secretary qualification route.",
    "authority": "Institute of Company Secretaries of India",
    "officialUrl": "https://www.icsi.edu/",
    "kind": "qualification"
  },
  {
    "code": "CUET",
    "name": "CUET UG",
    "category": "university-admissions",
    "authority": "National Testing Agency",
    "officialUrl": "https://cuet.nta.nic.in/",
    "summary": "Common entrance examination for undergraduate admissions at participating universities.",
    "kind": "exam"
  },
  {
    "code": "DNB_PDCET",
    "name": "DNB PDCET",
    "category": "medical-health",
    "summary": "Entrance examination for post-diploma DNB courses.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "DSSSB",
    "name": "DSSSB recruitment examinations",
    "category": "state-recruitment",
    "summary": "Post-specific recruitment examinations for departments and bodies of the Government of NCT of Delhi.",
    "authority": "Delhi Subordinate Services Selection Board",
    "officialUrl": "https://dsssb.delhi.gov.in/",
    "state": "Delhi",
    "kind": "family"
  },
  {
    "code": "UPSC_ESE",
    "name": "Engineering Services Examination",
    "category": "civil-services-psc",
    "summary": "A recruitment examination for public-service roles. Services, selection stages and eligibility depend on the examination notification.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "FET",
    "name": "Fellowship Entrance Test",
    "category": "medical-health",
    "summary": "Entrance examination for NBEMS fellowship programmes.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "GOA_PSC",
    "name": "Goa PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Goa Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Goa Public Service Commission",
    "officialUrl": "https://gpsc.goa.gov.in/",
    "state": "Goa",
    "kind": "family",
    "aliases": [
      "Goa PCS",
      "GOA PSC"
    ]
  },
  {
    "code": "GATE",
    "name": "Graduate Aptitude Test in Engineering",
    "category": "engineering-technology",
    "summary": "An entrance or qualifying examination for engineering and technology programmes.",
    "authority": "GATE organising institute",
    "officialUrl": "https://gate2027.iitm.ac.in/",
    "kind": "exam"
  },
  {
    "code": "GPAT",
    "name": "Graduate Pharmacy Aptitude Test",
    "category": "medical-health",
    "summary": "Entrance examination for admission to participating postgraduate pharmacy programmes.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "GUJCET",
    "name": "Gujarat Common Entrance Test",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "Gujarat Secondary and Higher Secondary Education Board",
    "officialUrl": "https://gujcet.gseb.org/",
    "state": "Gujarat",
    "kind": "exam"
  },
  {
    "code": "GPSC",
    "name": "Gujarat PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Gujarat Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Gujarat Public Service Commission",
    "officialUrl": "https://gpsc.gujarat.gov.in/",
    "state": "Gujarat",
    "kind": "family",
    "aliases": [
      "Gujarat PCS",
      "GPSC"
    ]
  },
  {
    "code": "HPSC",
    "name": "Haryana PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Haryana Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Haryana Public Service Commission",
    "officialUrl": "https://hpsc.gov.in/",
    "state": "Haryana",
    "kind": "family",
    "aliases": [
      "Haryana PCS",
      "HPSC"
    ]
  },
  {
    "code": "HPPSC",
    "name": "Himachal Pradesh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Himachal Pradesh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Himachal Pradesh Public Service Commission",
    "officialUrl": "https://hppsc.hp.gov.in/",
    "state": "Himachal Pradesh",
    "kind": "family",
    "aliases": [
      "Himachal Pradesh PCS",
      "HPPSC"
    ]
  },
  {
    "code": "IBPS_CSA",
    "name": "IBPS Customer Service Associate",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "IBPS_PO",
    "name": "IBPS Probationary Officer / Management Trainee",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "IBPS_RRB",
    "name": "IBPS Regional Rural Banks recruitment",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "family"
  },
  {
    "code": "IBPS_RRB_OFFICE_ASSISTANT",
    "name": "IBPS RRB Office Assistant",
    "category": "banking-insurance",
    "summary": "Recruitment for multipurpose office assistant posts in participating Regional Rural Banks.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "IBPS_RRB_SCALE_I",
    "name": "IBPS RRB Officer Scale I",
    "category": "banking-insurance",
    "summary": "Recruitment for officer scale I posts in participating Regional Rural Banks.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "IBPS_RRB_SCALE_II_III",
    "name": "IBPS RRB Officer Scale II & III",
    "category": "banking-insurance",
    "summary": "Recruitment for notified specialist and senior officer posts in Regional Rural Banks.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "IBPS_SPL",
    "name": "IBPS Specialist Officer",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "Institute of Banking Personnel Selection",
    "officialUrl": "https://www.ibps.in/",
    "kind": "exam"
  },
  {
    "code": "ICAR_AICE_PHD",
    "name": "ICAR AICE JRF/SRF PhD",
    "category": "agriculture",
    "summary": "Entrance examination for doctoral agricultural programmes and notified fellowship selection.",
    "authority": "National Testing Agency / Indian Council of Agricultural Research",
    "officialUrl": "https://exams.nta.ac.in/ICAR/",
    "kind": "exam"
  },
  {
    "code": "ICAR_AIEEA_PG",
    "name": "ICAR AIEEA PG",
    "category": "agriculture",
    "summary": "Entrance examination for participating postgraduate agricultural programmes.",
    "authority": "National Testing Agency / Indian Council of Agricultural Research",
    "officialUrl": "https://exams.nta.ac.in/ICAR/",
    "kind": "exam"
  },
  {
    "code": "IPMAT_INDORE",
    "name": "IIM Indore IPM Aptitude Test",
    "category": "management",
    "summary": "Entrance test for the Integrated Programme in Management at IIM Indore.",
    "authority": "Indian Institute of Management Indore",
    "officialUrl": "https://iimidr.ac.in/",
    "kind": "exam"
  },
  {
    "code": "IPMAT_ROHTAK",
    "name": "IIM Rohtak IPM Aptitude Test",
    "category": "management",
    "summary": "Entrance test for the Integrated Programme in Management at IIM Rohtak.",
    "authority": "Indian Institute of Management Rohtak",
    "officialUrl": "https://www.iimrohtak.ac.in/",
    "kind": "exam"
  },
  {
    "code": "IISER_IAT",
    "name": "IISER Aptitude Test",
    "category": "university-admissions",
    "summary": "Admission test for IISER programmes and other participating programmes listed in the current brochure.",
    "authority": "IISER Admissions",
    "officialUrl": "https://www.iiseradmission.in/",
    "kind": "exam"
  },
  {
    "code": "UPSC_IES_ISS",
    "name": "Indian Economic Service / Indian Statistical Service",
    "category": "civil-services-psc",
    "summary": "A recruitment examination for public-service roles. Services, selection stages and eligibility depend on the examination notification.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "UPSC_IFOS",
    "name": "Indian Forest Service Examination",
    "category": "civil-services-psc",
    "summary": "A recruitment examination for public-service roles. Services, selection stages and eligibility depend on the examination notification.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "IMU_CET",
    "name": "Indian Maritime University Common Entrance Test",
    "category": "university-admissions",
    "summary": "Entrance examination for the maritime programmes covered by the IMU admission notification.",
    "authority": "Indian Maritime University",
    "officialUrl": "https://www.imu.edu.in/",
    "kind": "exam"
  },
  {
    "code": "ISI_ADMISSION",
    "name": "Indian Statistical Institute Admission Test",
    "category": "university-admissions",
    "summary": "Admission tests for the programmes listed in the ISI admission notice.",
    "authority": "Indian Statistical Institute",
    "officialUrl": "https://www.isical.ac.in/~admission/",
    "kind": "exam"
  },
  {
    "code": "INI_CET",
    "name": "INI CET",
    "category": "medical-health",
    "summary": "Admission to notified postgraduate medical programmes at participating Institutes of National Importance.",
    "authority": "All India Institute of Medical Sciences",
    "officialUrl": "https://www.aiimsexams.ac.in/",
    "kind": "exam"
  },
  {
    "code": "INI_SS",
    "name": "INI SS",
    "category": "medical-health",
    "summary": "Admission to notified super-speciality courses at participating Institutes of National Importance.",
    "authority": "All India Institute of Medical Sciences",
    "officialUrl": "https://www.aiimsexams.ac.in/",
    "kind": "exam"
  },
  {
    "code": "JKPSC",
    "name": "Jammu and Kashmir PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Jammu and Kashmir Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Jammu and Kashmir Public Service Commission",
    "officialUrl": "https://jkpsc.nic.in/",
    "state": "Jammu and Kashmir",
    "kind": "family",
    "aliases": [
      "Jammu and Kashmir PCS",
      "JKPSC"
    ]
  },
  {
    "code": "JNVST",
    "name": "Jawahar Navodaya Vidyalaya Selection Test",
    "category": "school-entrance",
    "summary": "School admission selection tests conducted under Navodaya Vidyalaya Samiti.",
    "authority": "Navodaya Vidyalaya Samiti",
    "officialUrl": "https://navodaya.gov.in/",
    "kind": "exam"
  },
  {
    "code": "JEE_ADVANCED",
    "name": "JEE Advanced",
    "category": "engineering-technology",
    "authority": "Joint Admission Board / organising IIT",
    "officialUrl": "https://jeeadv.ac.in/",
    "summary": "Entrance examination for undergraduate programmes at the Indian Institutes of Technology.",
    "kind": "exam"
  },
  {
    "code": "JEE_MAIN",
    "name": "JEE Main",
    "category": "engineering-technology",
    "authority": "National Testing Agency",
    "officialUrl": "https://jeemain.nta.nic.in/",
    "summary": "Entrance examination for undergraduate engineering and architecture-related admissions.",
    "kind": "exam"
  },
  {
    "code": "JPSC",
    "name": "Jharkhand PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Jharkhand Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Jharkhand Public Service Commission",
    "officialUrl": "https://www.jpsc.gov.in/",
    "state": "Jharkhand",
    "kind": "family",
    "aliases": [
      "Jharkhand PCS",
      "JPSC"
    ]
  },
  {
    "code": "IIT_JAM",
    "name": "Joint Admission Test for Masters",
    "category": "university-admissions",
    "summary": "An entrance route to participating higher-education programmes.",
    "authority": "JAM organising institute",
    "officialUrl": "https://jam.iitkgp.ac.in/",
    "kind": "exam"
  },
  {
    "code": "CSIR_UGC_NET",
    "name": "Joint CSIR-UGC NET",
    "category": "teaching-research",
    "summary": "An eligibility or selection route for teaching and research.",
    "authority": "National Testing Agency / CSIR",
    "officialUrl": "https://csirnet.nta.ac.in/",
    "kind": "exam"
  },
  {
    "code": "JIPMAT",
    "name": "Joint Integrated Programme in Management Admission Test",
    "category": "management",
    "summary": "Entrance test for participating integrated management programmes.",
    "authority": "National Testing Agency",
    "officialUrl": "https://nta.gov.in/exams/",
    "kind": "exam"
  },
  {
    "code": "KCET",
    "name": "Karnataka Common Entrance Test",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "Karnataka Examinations Authority",
    "officialUrl": "https://cetonline.karnataka.gov.in/kea/",
    "state": "Karnataka",
    "kind": "exam"
  },
  {
    "code": "DCET",
    "name": "Karnataka Diploma CET",
    "category": "state-entrance",
    "summary": "Entrance test for diploma-holder lateral-entry admissions.",
    "authority": "Karnataka Examinations Authority",
    "officialUrl": "https://cetonline.karnataka.gov.in/kea/",
    "state": "Karnataka",
    "kind": "exam"
  },
  {
    "code": "KARNATAKA_PGCET",
    "name": "Karnataka PGCET",
    "category": "state-entrance",
    "summary": "Entrance examinations for notified postgraduate professional programmes.",
    "authority": "Karnataka Examinations Authority",
    "officialUrl": "https://cetonline.karnataka.gov.in/kea/",
    "state": "Karnataka",
    "kind": "exam"
  },
  {
    "code": "KPSC_KARNATAKA",
    "name": "Karnataka PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Karnataka Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Karnataka Public Service Commission",
    "officialUrl": "https://kpsc.kar.nic.in/",
    "state": "Karnataka",
    "kind": "family",
    "aliases": [
      "Karnataka PCS",
      "KPSC KARNATAKA"
    ]
  },
  {
    "code": "KEAM",
    "name": "Kerala Engineering Entrance Examination",
    "category": "state-entrance",
    "summary": "Entrance examination for the engineering admission streams specified in the Kerala entrance bulletin.",
    "authority": "Commissioner for Entrance Examinations Kerala",
    "officialUrl": "https://cee.kerala.gov.in/",
    "state": "Kerala",
    "kind": "exam"
  },
  {
    "code": "KLEE",
    "name": "Kerala Law Entrance Examination",
    "category": "state-entrance",
    "summary": "Entrance examinations for notified law courses in Kerala.",
    "authority": "Commissioner for Entrance Examinations Kerala",
    "officialUrl": "https://cee.kerala.gov.in/",
    "state": "Kerala",
    "kind": "exam"
  },
  {
    "code": "KERALA_PSC",
    "name": "Kerala PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Kerala Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Kerala Public Service Commission",
    "officialUrl": "https://www.keralapsc.gov.in/",
    "state": "Kerala",
    "kind": "family",
    "aliases": [
      "Kerala PCS",
      "KERALA PSC"
    ]
  },
  {
    "code": "KERALA_KTET",
    "name": "Kerala Teacher Eligibility Test",
    "category": "teaching-research",
    "authority": "Kerala Pareeksha Bhavan",
    "officialUrl": "https://ktet.kerala.gov.in/",
    "summary": "Teacher eligibility examination for relevant school-teaching categories.",
    "state": "Kerala",
    "kind": "exam"
  },
  {
    "code": "KMAT_KERALA",
    "name": "KMAT Kerala",
    "category": "state-entrance",
    "summary": "Management admission test for participating institutions in Kerala.",
    "authority": "Commissioner for Entrance Examinations Kerala",
    "officialUrl": "https://cee.kerala.gov.in/",
    "state": "Kerala",
    "kind": "exam"
  },
  {
    "code": "KVS_RECRUITMENT",
    "name": "KVS recruitment examinations",
    "category": "teaching-research",
    "summary": "Recruitment examinations for teaching and non-teaching posts when notified by KVS.",
    "authority": "Kendriya Vidyalaya Sangathan",
    "officialUrl": "https://kvsangathan.nic.in/",
    "kind": "family"
  },
  {
    "code": "LADAKH_SSSB",
    "name": "Ladakh subordinate services examinations",
    "category": "state-recruitment",
    "summary": "Recruitment examinations for notified subordinate-service posts in Ladakh.",
    "authority": "Ladakh Subordinate Services Staff Selection Board",
    "officialUrl": "https://lssssb.ladakh.gov.in/",
    "state": "Ladakh",
    "kind": "family"
  },
  {
    "code": "LIC_AAO",
    "name": "LIC AAO",
    "category": "banking-insurance",
    "summary": "Recruitment for Assistant Administrative Officer posts in notified generalist and specialist streams.",
    "authority": "Life Insurance Corporation of India",
    "officialUrl": "https://licindia.in/careers",
    "kind": "exam"
  },
  {
    "code": "LIC_ADO",
    "name": "LIC Apprentice Development Officer",
    "category": "banking-insurance",
    "summary": "Recruitment for Apprentice Development Officer posts when notified by LIC.",
    "authority": "Life Insurance Corporation of India",
    "officialUrl": "https://licindia.in/careers",
    "kind": "exam"
  },
  {
    "code": "MPPSC",
    "name": "Madhya Pradesh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Madhya Pradesh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Madhya Pradesh Public Service Commission",
    "officialUrl": "https://mppsc.mp.gov.in/",
    "state": "Madhya Pradesh",
    "kind": "family",
    "aliases": [
      "Madhya Pradesh PCS",
      "MPPSC"
    ]
  },
  {
    "code": "MAH_BED_CET",
    "name": "MAH BEd CET",
    "category": "state-entrance",
    "summary": "Entrance test for notified teacher education programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MAH_BHMCT_CET",
    "name": "MAH BHMCT CET",
    "category": "state-entrance",
    "summary": "Entrance test for participating hotel management and catering technology programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MAH_LLB_3",
    "name": "MAH LLB 3-year CET",
    "category": "state-entrance",
    "summary": "Entrance test for three-year law programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MAH_LLB_5",
    "name": "MAH LLB 5-year CET",
    "category": "state-entrance",
    "summary": "Entrance test for five-year integrated law programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MAH_MBA_CET",
    "name": "MAH MBA/MMS CET",
    "category": "state-entrance",
    "summary": "Entrance test for participating MBA and MMS programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MAH_MCA_CET",
    "name": "MAH MCA CET",
    "category": "state-entrance",
    "summary": "Entrance test for participating MCA programmes.",
    "authority": "State Common Entrance Test Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MHT_CET",
    "name": "Maharashtra Common Entrance Test",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "State CET Cell Maharashtra",
    "officialUrl": "https://cetcell.mahacet.org/",
    "state": "Maharashtra",
    "kind": "exam"
  },
  {
    "code": "MPSC",
    "name": "Maharashtra PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Maharashtra Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Maharashtra Public Service Commission",
    "officialUrl": "https://mpsc.gov.in/",
    "state": "Maharashtra",
    "kind": "family",
    "aliases": [
      "Maharashtra PCS",
      "MPSC"
    ]
  },
  {
    "code": "MAT",
    "name": "Management Aptitude Test",
    "category": "management",
    "summary": "An entrance route to management programmes at participating institutions.",
    "authority": "All India Management Association",
    "officialUrl": "https://www.aima.in/",
    "kind": "exam"
  },
  {
    "code": "MET",
    "name": "Manipal Entrance Test",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "Manipal Academy of Higher Education",
    "officialUrl": "https://www.manipal.edu/mu/admission/indian-students/online-entrance-exam.html",
    "state": "Karnataka",
    "kind": "exam"
  },
  {
    "code": "MANIPUR_PSC",
    "name": "Manipur PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Manipur Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Manipur Public Service Commission",
    "officialUrl": "https://mpscmanipur.gov.in/",
    "state": "Manipur",
    "kind": "family",
    "aliases": [
      "Manipur PCS",
      "MANIPUR PSC"
    ]
  },
  {
    "code": "MEGHALAYA_PSC",
    "name": "Meghalaya PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Meghalaya Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Meghalaya Public Service Commission",
    "officialUrl": "https://mpsc.meghalaya.gov.in/",
    "state": "Meghalaya",
    "kind": "family",
    "aliases": [
      "Meghalaya PCS",
      "MEGHALAYA PSC"
    ]
  },
  {
    "code": "MIZORAM_PSC",
    "name": "Mizoram PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Mizoram Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Mizoram Public Service Commission",
    "officialUrl": "https://mpsc.mizoram.gov.in/",
    "state": "Mizoram",
    "kind": "family",
    "aliases": [
      "Mizoram PCS",
      "MIZORAM PSC"
    ]
  },
  {
    "code": "NABARD_GRADE_A",
    "name": "NABARD Grade A",
    "category": "banking-insurance",
    "summary": "Recruitment for Assistant Manager posts in notified NABARD services.",
    "authority": "NABARD",
    "officialUrl": "https://www.nabard.org/careers-notices1.aspx?cid=693&id=26",
    "kind": "exam"
  },
  {
    "code": "NPSC",
    "name": "Nagaland PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Nagaland Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Nagaland Public Service Commission",
    "officialUrl": "https://npsc.nagaland.gov.in/",
    "state": "Nagaland",
    "kind": "family",
    "aliases": [
      "Nagaland PCS",
      "NPSC"
    ]
  },
  {
    "code": "NATA",
    "name": "National Aptitude Test in Architecture",
    "category": "design-architecture",
    "summary": "An entrance or aptitude examination for design or architecture programmes.",
    "authority": "Council of Architecture",
    "officialUrl": "https://www.nata.in/",
    "kind": "exam"
  },
  {
    "code": "NCET",
    "name": "National Common Entrance Test",
    "category": "university-admissions",
    "summary": "Admission to the four-year Integrated Teacher Education Programme at participating institutions.",
    "authority": "National Testing Agency",
    "officialUrl": "https://nta.gov.in/exams/",
    "kind": "exam"
  },
  {
    "code": "NDA",
    "name": "National Defence Academy and Naval Academy Examination",
    "category": "defence",
    "summary": "A selection route for defence or uniformed-service roles. Entry requirements depend on the notified post.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "NEST",
    "name": "National Entrance Screening Test",
    "category": "university-admissions",
    "summary": "Admission test for integrated science programmes at NISER and UM-DAE CEBS.",
    "authority": "NISER and UM-DAE CEBS",
    "officialUrl": "https://www.nestexam.in/",
    "kind": "exam"
  },
  {
    "code": "NAVY_AGNIVEER_MR",
    "name": "Navy Agniveer MR",
    "category": "defence",
    "summary": "Selection for the notified Matric Recruit Agniveer intake.",
    "authority": "Indian Navy",
    "officialUrl": "https://www.joinindiannavy.gov.in/",
    "kind": "exam"
  },
  {
    "code": "NAVY_AGNIVEER_SSR",
    "name": "Navy Agniveer SSR",
    "category": "defence",
    "summary": "Selection for the notified Senior Secondary Recruit Agniveer intake.",
    "authority": "Indian Navy",
    "officialUrl": "https://www.joinindiannavy.gov.in/",
    "kind": "exam"
  },
  {
    "code": "NCHM_JEE",
    "name": "NCHM JEE",
    "category": "hospitality",
    "summary": "An entrance route to hospitality and hotel-management programmes.",
    "authority": "National Testing Agency / NCHMCT",
    "officialUrl": "https://exams.nta.ac.in/NCHM-JEE/",
    "kind": "exam"
  },
  {
    "code": "NEET_MDS",
    "name": "NEET MDS",
    "category": "medical-health",
    "summary": "Entrance examination for postgraduate dental study.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "NEET_PG",
    "name": "NEET PG",
    "category": "medical-health",
    "summary": "Entrance examination for postgraduate medical courses covered by the NBEMS notification.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "NEET_SS",
    "name": "NEET SS",
    "category": "medical-health",
    "summary": "Entrance examination for notified super-speciality medical courses.",
    "authority": "National Board of Examinations in Medical Sciences",
    "officialUrl": "https://natboard.edu.in/",
    "kind": "exam"
  },
  {
    "code": "NEET",
    "name": "NEET UG",
    "category": "medical-health",
    "authority": "National Testing Agency",
    "officialUrl": "https://neet.nta.nic.in/",
    "summary": "Undergraduate medical entrance examination for participating medical and allied admissions.",
    "kind": "exam"
  },
  {
    "code": "NIACL_AO",
    "name": "NIACL Administrative Officer",
    "category": "banking-insurance",
    "summary": "Recruitment for notified Administrative Officer posts.",
    "authority": "New India Assurance",
    "officialUrl": "https://www.newindia.co.in/recruitment/list",
    "kind": "exam"
  },
  {
    "code": "NIACL_ASSISTANT",
    "name": "NIACL Assistant",
    "category": "banking-insurance",
    "summary": "Recruitment for assistant posts when notified by New India Assurance.",
    "authority": "New India Assurance",
    "officialUrl": "https://www.newindia.co.in/recruitment/list",
    "kind": "exam"
  },
  {
    "code": "NID_DAT",
    "name": "NID Design Aptitude Test",
    "category": "design-architecture",
    "summary": "An entrance or aptitude examination for design or architecture programmes.",
    "authority": "National Institute of Design",
    "officialUrl": "https://admissions.nid.edu/",
    "kind": "exam"
  },
  {
    "code": "NIFT_ENTRANCE",
    "name": "NIFT Entrance Examination",
    "category": "design-architecture",
    "summary": "An entrance or aptitude examination for design or architecture programmes.",
    "authority": "National Institute of Fashion Technology",
    "officialUrl": "https://exams.nta.ac.in/NIFT/",
    "kind": "exam"
  },
  {
    "code": "NIMCET",
    "name": "NIT MCA Common Entrance Test",
    "category": "university-admissions",
    "summary": "Admission test for MCA programmes at participating NITs.",
    "authority": "Participating National Institutes of Technology",
    "officialUrl": "https://nimcet.admissions.nic.in/",
    "kind": "exam"
  },
  {
    "code": "NMAT",
    "name": "NMAT by GMAC",
    "category": "management",
    "summary": "Management admission test used by participating business schools in India and other countries.",
    "authority": "Graduate Management Admission Council",
    "officialUrl": "https://www.mba.com/exams/nmat",
    "kind": "exam"
  },
  {
    "code": "NVS_RECRUITMENT",
    "name": "NVS recruitment examinations",
    "category": "teaching-research",
    "summary": "Recruitment examinations for teaching and non-teaching posts when notified by NVS.",
    "authority": "Navodaya Vidyalaya Samiti",
    "officialUrl": "https://navodaya.gov.in/",
    "kind": "family"
  },
  {
    "code": "OJEE",
    "name": "Odisha Joint Entrance Examination",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "OJEE Committee",
    "officialUrl": "https://ojee.nic.in/",
    "state": "Odisha",
    "kind": "exam"
  },
  {
    "code": "OPSC",
    "name": "Odisha PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Odisha Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Odisha Public Service Commission",
    "officialUrl": "https://www.opsc.gov.in/",
    "state": "Odisha",
    "kind": "family",
    "aliases": [
      "Odisha PCS",
      "OPSC"
    ]
  },
  {
    "code": "PPSC",
    "name": "Punjab PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Punjab Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Punjab Public Service Commission",
    "officialUrl": "https://www.ppsc.gov.in/",
    "state": "Punjab",
    "kind": "family",
    "aliases": [
      "Punjab PCS",
      "PPSC"
    ]
  },
  {
    "code": "RRB_ALP",
    "name": "Railway Recruitment Board Assistant Loco Pilot",
    "category": "railways",
    "summary": "A recruitment route for notified railway posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://www.rrbcdg.gov.in/",
    "kind": "exam"
  },
  {
    "code": "RRB_GROUP_D",
    "name": "Railway Recruitment Board Group D",
    "category": "railways",
    "summary": "A recruitment route for notified railway posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://www.rrbcdg.gov.in/",
    "kind": "exam"
  },
  {
    "code": "RRB_JE",
    "name": "Railway Recruitment Board Junior Engineer",
    "category": "railways",
    "summary": "A recruitment route for notified railway posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://www.rrbcdg.gov.in/",
    "kind": "exam"
  },
  {
    "code": "RRB_NTPC",
    "name": "Railway Recruitment Board NTPC",
    "category": "railways",
    "summary": "A recruitment route for notified railway posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://www.rrbcdg.gov.in/",
    "kind": "exam"
  },
  {
    "code": "RPSC",
    "name": "Rajasthan PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Rajasthan Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Rajasthan Public Service Commission",
    "officialUrl": "https://rpsc.rajasthan.gov.in/",
    "state": "Rajasthan",
    "kind": "family",
    "aliases": [
      "Rajasthan PCS",
      "RPSC"
    ]
  },
  {
    "code": "RBI_ASSISTANT",
    "name": "RBI Assistant",
    "category": "banking-insurance",
    "summary": "Recruitment for assistant posts at the Reserve Bank of India.",
    "authority": "Reserve Bank of India",
    "officialUrl": "https://opportunities.rbi.org.in/",
    "kind": "exam"
  },
  {
    "code": "RBI_GRADE_B",
    "name": "RBI Grade B",
    "category": "banking-insurance",
    "summary": "Recruitment for notified Grade B officer streams at the Reserve Bank of India.",
    "authority": "Reserve Bank of India",
    "officialUrl": "https://opportunities.rbi.org.in/",
    "kind": "exam"
  },
  {
    "code": "RPF_CONSTABLE",
    "name": "RPF Constable",
    "category": "railways",
    "summary": "Recruitment to constable posts in the Railway Protection Force.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "RPF_SI",
    "name": "RPF Sub-Inspector",
    "category": "railways",
    "summary": "Recruitment to sub-inspector posts in the Railway Protection Force.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "RRB_ISOLATED",
    "name": "RRB Isolated Categories",
    "category": "railways",
    "summary": "Recruitment for notified specialist and isolated railway posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "RRB_PARAMEDICAL",
    "name": "RRB Paramedical",
    "category": "railways",
    "summary": "Recruitment for railway nursing and other notified paramedical posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "RRB_SECTION_CONTROLLER",
    "name": "RRB Section Controller",
    "category": "railways",
    "summary": "Recruitment for railway section controller posts.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "RRB_TECHNICIAN",
    "name": "RRB Technician",
    "category": "railways",
    "summary": "Recruitment for notified railway technician categories.",
    "authority": "Railway Recruitment Boards",
    "officialUrl": "https://rrbsecunderabad.gov.in/cen-lists/",
    "kind": "exam"
  },
  {
    "code": "SBI_JA",
    "name": "SBI Junior Associate (Customer Support & Sales)",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "State Bank of India",
    "officialUrl": "https://sbi.bank.in/web/careers",
    "kind": "exam"
  },
  {
    "code": "SBI_PO",
    "name": "SBI Probationary Officer",
    "category": "banking-insurance",
    "summary": "A recruitment route for notified banking or insurance positions.",
    "authority": "State Bank of India",
    "officialUrl": "https://sbi.bank.in/web/careers",
    "kind": "exam"
  },
  {
    "code": "SEBI_GRADE_A",
    "name": "SEBI Grade A",
    "category": "banking-insurance",
    "summary": "Recruitment for Assistant Manager posts across notified SEBI streams.",
    "authority": "Securities and Exchange Board of India",
    "officialUrl": "https://www.sebi.gov.in/sebiweb/about/AboutAction.do?doVacancies=yes",
    "kind": "exam"
  },
  {
    "code": "SIKKIM_PSC",
    "name": "Sikkim PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Sikkim Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Sikkim Public Service Commission",
    "officialUrl": "https://spsc.sikkim.gov.in/",
    "state": "Sikkim",
    "kind": "family",
    "aliases": [
      "Sikkim PCS",
      "SIKKIM PSC"
    ]
  },
  {
    "code": "SRMJEEE",
    "name": "SRM Joint Engineering Entrance Examination",
    "category": "engineering-technology",
    "summary": "Engineering admission test for participating SRM institutions.",
    "authority": "SRM Institute of Science and Technology",
    "officialUrl": "https://www.srmist.edu.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_CGL",
    "name": "SSC Combined Graduate Level Examination",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_CHSL",
    "name": "SSC Combined Higher Secondary Level Examination",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_JHT",
    "name": "SSC Combined Hindi Translators",
    "category": "central-recruitment",
    "summary": "Recruitment for Hindi translation posts in central government organisations.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_GD",
    "name": "SSC Constable (GD) Examination",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_JE",
    "name": "SSC Junior Engineer Examination",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_MTS",
    "name": "SSC Multi-Tasking Staff Examination",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_SELECTION_POST",
    "name": "SSC Selection Post",
    "category": "central-recruitment",
    "summary": "Recruitment for post-specific vacancies at matriculation, higher-secondary and graduate levels.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_STENOGRAPHER",
    "name": "SSC Stenographer Grade C and D",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "SSC_CPO",
    "name": "SSC Sub-Inspector in Delhi Police and CAPFs",
    "category": "central-recruitment",
    "summary": "A recruitment examination for notified central-government posts.",
    "authority": "Staff Selection Commission",
    "officialUrl": "https://ssc.gov.in/",
    "kind": "exam"
  },
  {
    "code": "JUDICIAL_SERVICES",
    "name": "State judicial service examinations",
    "category": "state-recruitment",
    "authority": "Respective High Court / state recruiting authority",
    "officialUrl": "https://www.doj.gov.in/",
    "summary": "A family of state-specific judicial recruitment examinations. The competent High Court or commission publishes each examination’s eligibility, selection process and vacancies.",
    "kind": "family"
  },
  {
    "code": "STATE_POLICE",
    "name": "State police recruitment examinations",
    "category": "state-recruitment",
    "authority": "Respective state police recruitment authority",
    "officialUrl": "https://www.india.gov.in/",
    "summary": "A family of state-specific police recruitment examinations. Constable, sub-inspector and other posts have separate notifications, eligibility and selection stages.",
    "kind": "family"
  },
  {
    "code": "SNAP",
    "name": "Symbiosis National Aptitude Test",
    "category": "management",
    "summary": "Entrance test for participating Symbiosis postgraduate management programmes.",
    "authority": "Symbiosis International University",
    "officialUrl": "https://www.snaptest.org/",
    "kind": "exam"
  },
  {
    "code": "TANCET",
    "name": "Tamil Nadu Common Entrance Test",
    "category": "state-entrance",
    "summary": "Entrance test for participating MBA and MCA programmes.",
    "authority": "Anna University",
    "officialUrl": "https://tancet.annauniv.edu/",
    "state": "Tamil Nadu",
    "kind": "exam"
  },
  {
    "code": "TNPSC",
    "name": "Tamil Nadu PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Tamil Nadu Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Tamil Nadu Public Service Commission",
    "officialUrl": "https://www.tnpsc.gov.in/",
    "state": "Tamil Nadu",
    "kind": "family",
    "aliases": [
      "Tamil Nadu PCS",
      "TNPSC"
    ]
  },
  {
    "code": "TN_TET",
    "name": "Tamil Nadu Teacher Eligibility Test",
    "category": "teaching-research",
    "authority": "Tamil Nadu Teachers Recruitment Board",
    "officialUrl": "https://www.trb.tn.gov.in/",
    "summary": "Teacher eligibility examination in Tamil Nadu.",
    "state": "Tamil Nadu",
    "kind": "exam"
  },
  {
    "code": "TG_EAPCET",
    "name": "Telangana EAPCET",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "TGCHE",
    "officialUrl": "https://eapcet.tgche.ac.in/",
    "state": "Telangana",
    "kind": "exam"
  },
  {
    "code": "TGPSC",
    "name": "Telangana PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Telangana Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Telangana Public Service Commission",
    "officialUrl": "https://www.tgpsc.gov.in/",
    "state": "Telangana",
    "kind": "family",
    "aliases": [
      "Telangana PCS",
      "TGPSC"
    ]
  },
  {
    "code": "TIFR_GS",
    "name": "TIFR Graduate School admissions",
    "category": "university-admissions",
    "summary": "Selection examinations for notified graduate research programmes.",
    "authority": "Tata Institute of Fundamental Research",
    "officialUrl": "https://www.tifr.res.in/",
    "kind": "exam"
  },
  {
    "code": "TPSC",
    "name": "Tripura PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Tripura Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Tripura Public Service Commission",
    "officialUrl": "https://tpsc.tripura.gov.in/",
    "state": "Tripura",
    "kind": "family",
    "aliases": [
      "Tripura PCS",
      "TPSC"
    ]
  },
  {
    "code": "UGC_NET",
    "name": "UGC NET",
    "category": "teaching-research",
    "summary": "An eligibility or selection route for teaching and research.",
    "authority": "National Testing Agency",
    "officialUrl": "https://ugcnet.nta.ac.in/",
    "kind": "exam"
  },
  {
    "code": "UCEED",
    "name": "Undergraduate Common Entrance Examination for Design",
    "category": "design-architecture",
    "summary": "An entrance or aptitude examination for design or architecture programmes.",
    "authority": "Indian Institute of Technology Bombay",
    "officialUrl": "https://www.uceed.iitb.ac.in/",
    "kind": "exam"
  },
  {
    "code": "UPSC_CSE",
    "name": "UPSC Civil Services Examination",
    "category": "civil-services-psc",
    "summary": "A recruitment examination for public-service roles. Services, selection stages and eligibility depend on the examination notification.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "UPSC_GEO_SCIENTIST",
    "name": "UPSC Combined Geo-Scientist",
    "category": "civil-services-psc",
    "summary": "Recruitment to notified geoscience services and posts.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "UPSC_EPFO",
    "name": "UPSC EPFO recruitment",
    "category": "civil-services-psc",
    "summary": "Recruitment tests for notified posts in the Employees’ Provident Fund Organisation.",
    "authority": "Union Public Service Commission",
    "officialUrl": "https://www.upsc.gov.in/active-examinations/",
    "kind": "exam"
  },
  {
    "code": "UPPSC",
    "name": "Uttar Pradesh PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Uttar Pradesh Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Uttar Pradesh Public Service Commission",
    "officialUrl": "https://uppsc.up.nic.in/",
    "state": "Uttar Pradesh",
    "kind": "family",
    "aliases": [
      "Uttar Pradesh PCS",
      "UPPSC"
    ]
  },
  {
    "code": "UKPSC",
    "name": "Uttarakhand PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the Uttarakhand Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "Uttarakhand Public Service Commission",
    "officialUrl": "https://psc.uk.gov.in/",
    "state": "Uttarakhand",
    "kind": "family",
    "aliases": [
      "Uttarakhand PCS",
      "UKPSC"
    ]
  },
  {
    "code": "VITEEE",
    "name": "VIT Engineering Entrance Examination",
    "category": "engineering-technology",
    "summary": "Engineering admission test for participating VIT campuses.",
    "authority": "Vellore Institute of Technology",
    "officialUrl": "https://viteee.vit.ac.in/",
    "kind": "exam"
  },
  {
    "code": "WBJEE",
    "name": "West Bengal Joint Entrance Examination",
    "category": "state-entrance",
    "summary": "An admission route to participating programmes. Course coverage and counselling rules depend on the current admission bulletin.",
    "authority": "West Bengal Joint Entrance Examinations Board",
    "officialUrl": "https://wbjeeb.nic.in/",
    "state": "West Bengal",
    "kind": "exam"
  },
  {
    "code": "WBPSC",
    "name": "West Bengal PSC examinations",
    "category": "civil-services-psc",
    "summary": "Recruitment examinations conducted by the West Bengal Public Service Commission. This overview groups the commission’s exam notifications; it is not a single paper or an open-vacancy announcement.",
    "authority": "West Bengal Public Service Commission",
    "officialUrl": "https://psc.wb.gov.in/",
    "state": "West Bengal",
    "kind": "family",
    "aliases": [
      "West Bengal PCS",
      "WBPSC"
    ]
  },
  {
    "code": "XAT",
    "name": "Xavier Aptitude Test",
    "category": "management",
    "summary": "An entrance route to management programmes at participating institutions.",
    "authority": "XLRI Jamshedpur",
    "officialUrl": "https://xatonline.in/",
    "kind": "exam"
  }
];
