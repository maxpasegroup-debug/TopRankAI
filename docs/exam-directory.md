# Public exam directory

The public catalogue combines a curated discovery registry with the existing **published** preparation catalogue. Discovery records never publish database exams, generate questions or enable unsupported registration choices.

## Scope
- 181 curated records across 18 categories, plus published preparation entries not already represented. The current catalogue produces 182 unique entries.
- Commission families cover all 28 states plus Jammu and Kashmir. Families are explicitly labelled: a commission is not one universal paper.
- National recruitment and admission tests, selected state/institution entrance tests, teaching/eligibility exams, and clearly labelled professional qualifications.
- This is a growing discovery directory, **not an exhaustive list of every vacancy or institution test in India**. No entry implies that applications are currently open.
- No guessed paper patterns, dates, eligibility limits or preparation access are attached to overview-only records.

## Internal navigation
Every entry links to its own /exams/[code] page. Published exams retain their syllabus, paper pattern and preparation experience. Overview-only entries explain the purpose, conducting body, current TopRank availability and next research steps, with related internal links.

Official authority references are secondary, explicitly external links opening a new tab. They never replace an entry's internal destination. Legacy NDA, JAM, NEET UG and CUET UG codes resolve to canonical entries. Historic category URLs remain compatible.

Search matches words in names, abbreviations, categories, states and available subjects. Category changes preserve search and state filters. Pagination resets on filter changes and retains filters on page changes. Search submissions scroll to results. The preparation filter shows only published preparation.

The Prepare button passes a validated published exam to registration. Invalid or overview-only codes cannot create a selectable preparation option. Registration retains existing age rules, account validation and consent.

## Source review, 7 December 2026
Names and authority links start from the project's draft registry and are expanded from conducting bodies. Current dates and application status are deliberately not reproduced. Authority references are stored beside each record in src/data/exam-directory.ts.

Key primary sources reviewed:
- [UPSC active examinations](https://www.upsc.gov.in/active-examinations/)
- [UPSC state public service commission directory](https://cms.upsc.gov.in/state-public-service-commissions/)
- [NTA examinations](https://nta.gov.in/exams/)
- [SSC examination schemes](https://ssc.gov.in/for-candidates/scheme-of-examination)
- [IBPS](https://www.ibps.in/)
- [Railway recruitment notifications](https://rrbsecunderabad.gov.in/cen-lists/)
- [NBEMS](https://natboard.edu.in/)
- [AIIMS exam calendar](https://www.aiimsexams.ac.in/landingpage/key-dates)
- [SBI careers](https://sbi.bank.in/web/careers)
- [RBI recruitment](https://opportunities.rbi.org.in/)
- [Indian Air Force AFCAT entry](https://careerairforce.gov.in/afcat-entry)
- [Maharashtra CET Cell](https://cetcell.mahacet.org/cetcell/)
- [Andhra Pradesh entrance tests](https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx)
- [IISER admissions](https://www.iiseradmission.in/)
- [GATE 2027 organising institute](https://www.iitm.ac.in/happenings/press-releases-and-coverages/iit-madras-announces-dates-syllabus-revision-new-paper)
- [JAM 2027](https://jam.iitkgp.ac.in/)

The inherited JAM 2027 URL incorrectly pointed to IIT Bombay. The directory now uses the official IIT Kharagpur domain. Annual organising-institute links require review when the next exam cycle launches.

## Validation
Targeted tests cover unique codes, valid categories, internal destinations, separation of discovery/preparation, abbreviation search, combined filters, pagination, legacy aliases and validated registration preselection. The browser walkthrough checks homepage → search → NDA details → registration review without accepting terms or creating a production account.
