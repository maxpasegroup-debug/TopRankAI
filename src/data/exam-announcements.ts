// Only include dates published by the conducting body. List non-consecutive
// sittings explicitly. Some annual calendars specify only the start date.
export type ExamAnnouncement = {
  code: string;
  name: string;
  stage: string;
  sourceUrl: string;
  dates: string[];
  startOnly?: boolean;
};

const upsc = "https://upsc.gov.in/uploads/2026/06/Calendar-Year-2027-Engl-200526.pdf";
const psc = "https://www.keralapsc.gov.in/sites/default/files/2026-12/after_confirmation_january.pdf";
const pscDecember = "https://www.keralapsc.gov.in/sites/default/files/2026-10/after_confirmation_december.pdf";
const icai = "https://resource.cdn.icai.org/94359exam-aps6372-stu-iff-jan2027.pdf";

function announcement(code: string, name: string, stage: string, sourceUrl: string, ...dates: string[]): ExamAnnouncement {
  return { code, name, stage, sourceUrl, dates };
}

function kerala(stage: string, date: string, source = psc, ...extra: string[]) {
  return announcement("KERALA_PSC", "Kerala PSC", stage, source, date, ...extra);
}

// Checked against the linked notices on 14 December 2026.
export const examAnnouncements: ExamAnnouncement[] = [
  announcement("UGC_NET", "UGC NET", "December session", "https://nta.ac.in/Download/Notice/Notice_20261119125453.pdf",
    "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21"),
  kerala("Dairy Extension Officer", "2026-12-15", pscDecember + "#page=10"),
  kerala("Electrician Grade II · Printing", "2026-12-15", pscDecember + "#page=10"),
  kerala("Driver, Forest Driver and Driver cum Office Attendant · Common test", "2026-12-16", pscDecember + "#page=10"),
  kerala("Tradesman · Computer Hardware Maintenance", "2026-12-17", pscDecember + "#page=12"),
  kerala("Assistant Manager (Production) Grade II", "2026-12-17", pscDecember + "#page=12"),
  kerala("Junior Assistant, Cashier and related posts · Main, 382/2025", "2026-12-19", pscDecember + "#page=13"),
  kerala("Divisional Accounts Officer · Kerala Water Authority, Main", "2026-12-21", pscDecember + "#page=13", "2026-12-22"),
  announcement("CSIR_UGC_NET", "Joint CSIR–UGC NET", "December session", "https://nta.ac.in/Download/Notice/Notice_20261120161527.pdf",
    "2026-12-19", "2026-12-22", "2026-12-27"),
  announcement("SNAP", "SNAP", "Test 2", "https://www.snaptest.org/how-to-register-for-snaptest", "2026-12-19"),
  announcement("SNAP", "SNAP", "Test 3", "https://www.snaptest.org/how-to-register-for-snaptest", "2026-12-26"),
  announcement("NID_DAT", "NID DAT", "B.Des prelims", "https://admissions.nid.edu/NIDA2027MP/download/BDES_IntegratedPathway_AdmissionsHandbook2027_28.pdf#page=31", "2026-12-20"),

  announcement("CA_INTERMEDIATE", "CA Intermediate", "Group I", icai, "2027-01-02", "2027-01-04", "2027-01-06"),
  announcement("CA_INTERMEDIATE", "CA Intermediate", "Group II", icai, "2027-01-08", "2027-01-10", "2027-01-12"),
  announcement("CA_FOUNDATION", "CA Foundation", "January session", icai, "2027-01-03", "2027-01-05", "2027-01-07", "2027-01-09"),
  announcement("XAT", "XAT", "Management entrance", "https://xatonline.in/", "2027-01-03"),
  announcement("UPSC_GEO_SCIENTIST", "UPSC Combined Geo-Scientist", "Prelims", upsc, "2027-01-10"),
  announcement("NIFT_ENTRANCE", "NIFT Entrance", "Entrance examination", "https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/10/20261016429881227.pdf#page=2", "2027-01-10"),
  kerala("Assistant Director of National Savings · Main", "2027-01-12"),
  announcement("CEED", "CEED", "Postgraduate design", "https://www.ceed.iitb.ac.in/2027/", "2027-01-17"),
  announcement("UCEED", "UCEED", "Undergraduate design", "https://www.uceed.iitb.ac.in/2027/faq.html", "2027-01-17"),
  kerala("Reporter Grade II · Malayalam dictation and transcription", "2027-01-18"),
  announcement("JEE_MAIN", "JEE Main", "Session 1", "https://nta.ac.in/Download/Notice/Notice_20261127124848.pdf",
    "2027-01-20", "2027-01-21", "2027-01-22", "2027-01-23", "2027-01-24", "2027-01-28"),
  kerala("Station Officer (Trainee) · Fire and Rescue Services", "2027-01-20"),
  kerala("Assistant Engineer (Electrical) · Housing Board", "2027-01-21"),
  kerala("Police and Armed Police Sub Inspector (Trainee) · Main", "2027-01-23"),
  kerala("Junior Clerk · Co-operative societies and Housefed", "2027-01-27"),
  kerala("Assistant · KSCARD Bank, Muslim NCA", "2027-01-27"),
  kerala("Cath Lab Technician Grade II", "2027-01-28"),
  kerala("Secretary · Local Self Government Institutions, by transfer", "2027-01-28"),
  kerala("Assistant Professor in Neurosurgery", "2027-01-28"),
  kerala("Assistant Executive Engineer (Electrical) · Housing Board", "2027-01-28"),
  kerala("Secretariat Assistant · Special recruitment for ST", "2027-01-30"),
  announcement("UPSC_ESE", "UPSC Engineering Services", "Prelims", upsc, "2027-01-31"),
  announcement("AISSEE", "AISSEE", "Sainik Schools · Classes VI and IX", "https://nta.ac.in/Download/Notice/Notice_20261210140310.pdf", "2027-01-31"),

  announcement("GATE", "GATE", "Paper-specific sessions", "https://gate2027.iitm.ac.in/important_dates",
    "2027-02-06", "2027-02-07", "2027-02-13", "2027-02-14", "2027-02-20", "2027-02-21"),
  announcement("CMAT", "CMAT", "Management entrance", "https://nta.ac.in/Download/Notice/Notice_20261123210726.pdf", "2027-02-11"),
  announcement("IIT_JAM", "IIT JAM", "Morning and afternoon sessions", "https://jam.iitkgp.ac.in/test-schedule.html", "2027-02-14"),
  kerala("Junior Instructor (Mechanic Tractor) · Revised date", "2027-02-18"),
  kerala("Fisheries Extension Officer · Revised date", "2027-02-25"),

  announcement("JEE_MAIN", "JEE Main", "Session 2", "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=6",
    "2027-04-02", "2027-04-03", "2027-04-04", "2027-04-05", "2027-04-06", "2027-04-07"),
  announcement("NDA", "NDA & NA", "Written exam I", upsc, "2027-04-11"),
  announcement("UPSC_CDS", "Combined Defence Services", "CDS I", upsc, "2027-04-11"),
  announcement("JEE_ADVANCED", "JEE Advanced", "IIT entrance", "https://jeeadv.ac.in/", "2027-05-23"),
  announcement("UPSC_CSE", "UPSC Civil Services", "Prelims", upsc, "2027-05-23"),
  announcement("UPSC_IFOS", "Indian Forest Service", "Civil Services prelims", upsc, "2027-05-23"),
  announcement("UPSC_ESE", "UPSC Engineering Services", "Main", upsc, "2027-06-18"),
  { ...announcement("UPSC_IES_ISS", "UPSC IES / ISS", "Economic and Statistical Services", upsc, "2027-06-18"), startOnly: true },
  { ...announcement("UPSC_GEO_SCIENTIST", "UPSC Combined Geo-Scientist", "Main", upsc, "2027-06-19"), startOnly: true },
  announcement("UPSC_CAPF_AC", "UPSC CAPF", "Assistant Commandants", upsc, "2027-07-04"),
  announcement("UPSC_CMS", "UPSC Combined Medical Services", "Written exam", upsc, "2027-07-18"),
  { ...announcement("UPSC_CSE", "UPSC Civil Services", "Main", upsc, "2027-08-20"), startOnly: true },
  announcement("NDA", "NDA & NA", "Written exam II", upsc, "2027-09-19"),
  announcement("UPSC_CDS", "Combined Defence Services", "CDS II", upsc, "2027-09-19"),
  { ...announcement("UPSC_IFOS", "Indian Forest Service", "Main", upsc, "2027-11-21"), startOnly: true },
];
