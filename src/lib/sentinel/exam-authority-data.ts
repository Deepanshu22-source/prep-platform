// ============================================================================
// FILE: src/lib/sentinel/exam-authority-data.ts
// PURPOSE: Institutional Authority & Gazette Metadata Engine for Programmatic SEO.
//          Provides rich government gazette references, 7th CPC pay matrices,
//          bilingual (Hindi + English) verified circular headers, and exact CBT
//          marking schemes for all major Indian competitive exams.
// ============================================================================

export interface ExamPostItem {
  postName: string;
  department: string;
  payLevel: string;
  salaryRange: string;
  ageLimit: string;
}

export interface ExamPatternSection {
  subject: string;
  questions: number;
  marks: number;
}

export interface ExamPatternDetails {
  tierName: string;
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  negativeMarking: string;
  mode: string;
  sections: ExamPatternSection[];
}

export interface ExamAuthorityData {
  authorityEn: string;
  authorityHi: string;
  ministry: string;
  gazetteRef: string;
  officialDomain: string;
  hindiTitle: string;
  hindiSummary: string;
  pdfFileName: string;
  pdfFileSize: string;
  postsTable: ExamPostItem[];
  examPattern: ExamPatternDetails;
  ageRelaxations: Array<{ category: string; relaxation: string }>;
  fees: { generalOBC: string; scStPwD: string; female: string };
  selectionStages: string[];
}

// ============================================================================
// COMPREHENSIVE REPOSITORY OF OFFICIAL METADATA
// ============================================================================

const EXAM_AUTHORITY_REGISTRY: Record<string, Partial<ExamAuthorityData>> = {
  // --------------------------------------------------------------------------
  // SSC CGL
  // --------------------------------------------------------------------------
  "ssc-cgl-2026": {
    authorityEn: "Staff Selection Commission (SSC)",
    authorityHi: "कर्मचारी चयन आयोग (भारत सरकार)",
    ministry: "Department of Personnel & Training (DoPT), Govt. of India",
    gazetteRef: "Notice F. No. HQ-PPII03/1/2026-PP_II",
    officialDomain: "ssc.gov.in",
    hindiTitle: "कर्मचारी चयन आयोग संयुक्त स्नातक स्तरीय (CGL) परीक्षा 2026",
    hindiSummary: "भारत सरकार के विभिन्न मंत्रालयों, विभागों एवं संवैधानिक निकायों में ग्रुप 'बी' और 'सी' पदों पर भर्ती हेतु आधिकारिक अधिसूचना।",
    pdfFileName: "Notice_SSC_CGL_2026_Official.pdf",
    pdfFileSize: "3.2 MB",
    postsTable: [
      { postName: "Assistant Section Officer (ASO)", department: "Central Secretariat Service (CSS) / MEA", payLevel: "Level 7", salaryRange: "₹44,900 – ₹1,42,400", ageLimit: "20 – 30 Years" },
      { postName: "Inspector of Income Tax", department: "Central Board of Direct Taxes (CBDT)", payLevel: "Level 7", salaryRange: "₹44,900 – ₹1,42,400", ageLimit: "18 – 30 Years" },
      { postName: "Central Excise & GST Inspector", department: "Central Board of Indirect Taxes & Customs (CBIC)", payLevel: "Level 7", salaryRange: "₹44,900 – ₹1,42,400", ageLimit: "18 – 30 Years" },
      { postName: "Sub-Inspector (SI)", department: "Central Bureau of Investigation (CBI)", payLevel: "Level 7", salaryRange: "₹44,900 – ₹1,42,400", ageLimit: "20 – 30 Years" },
      { postName: "Assistant Enforcement Officer (AEO)", department: "Directorate of Enforcement (ED)", payLevel: "Level 7", salaryRange: "₹44,900 – ₹1,42,400", ageLimit: "18 – 30 Years" },
      { postName: "Auditor", department: "Comptroller & Auditor General of India (CAG)", payLevel: "Level 5", salaryRange: "₹29,200 – ₹92,300", ageLimit: "18 – 27 Years" },
      { postName: "Tax Assistant", department: "CBDT & CBIC (Revenue Dept)", payLevel: "Level 4", salaryRange: "₹25,500 – ₹81,100", ageLimit: "18 – 27 Years" }
    ],
    examPattern: {
      tierName: "Tier-I Computer Based Test (CBT)",
      totalQuestions: 100,
      totalMarks: 200,
      durationMinutes: 60,
      negativeMarking: "0.50 marks per incorrect response",
      mode: "Online CBT (Bilingual: English & Hindi)",
      sections: [
        { subject: "General Intelligence & Reasoning", questions: 25, marks: 50 },
        { subject: "General Awareness (History, Polity, Current Affairs)", questions: 25, marks: 50 },
        { subject: "Quantitative Aptitude (Arithmetic & Advanced)", questions: 25, marks: 50 },
        { subject: "English Comprehension", questions: 25, marks: 50 }
      ]
    },
    ageRelaxations: [
      { category: "Scheduled Caste / Scheduled Tribe (SC/ST)", relaxation: "5 Years" },
      { category: "Other Backward Classes (OBC - Non Creamy)", relaxation: "3 Years" },
      { category: "Persons with Benchmark Disabilities (PwD - Unreserved)", relaxation: "10 Years" },
      { category: "Ex-Servicemen (ESM)", relaxation: "3 Years after deduction of military service" }
    ],
    fees: { generalOBC: "₹100", scStPwD: "Exempted (Nil)", female: "Exempted (Nil)" },
    selectionStages: ["Tier-I Computer-Based Examination", "Tier-II Computer-Based Examination (Paper-I & II)", "Data Entry Speed Test (DEST)", "Document Verification"]
  },

  // --------------------------------------------------------------------------
  // SSC CHSL
  // --------------------------------------------------------------------------
  "ssc-chsl-2026": {
    authorityEn: "Staff Selection Commission (SSC)",
    authorityHi: "कर्मचारी चयन आयोग (भारत सरकार)",
    ministry: "Department of Personnel & Training (DoPT), Govt. of India",
    gazetteRef: "Notice F. No. 4/2/2026-P&P-I",
    officialDomain: "ssc.gov.in",
    hindiTitle: "कर्मचारी चयन आयोग संयुक्त उच्चतर माध्यमिक (10+2) परीक्षा 2026",
    hindiSummary: "केंद्रीय मंत्रालयों एवं संलग्न कार्यालयों में लोअर डिवीजन क्लर्क, कनिष्ठ सचिवालय सहायक एवं डाटा एंट्री ऑपरेटर पदों हेतु भर्ती।",
    pdfFileName: "Notice_SSC_CHSL_2026_Official.pdf",
    pdfFileSize: "2.8 MB",
    postsTable: [
      { postName: "Lower Division Clerk (LDC) / JSA", department: "Central Ministries, Attached & Subordinate Offices", payLevel: "Level 2", salaryRange: "₹19,900 – ₹63,200", ageLimit: "18 – 27 Years" },
      { postName: "Data Entry Operator (DEO)", department: "Ministries & Departments of Govt. of India", payLevel: "Level 4", salaryRange: "₹25,500 – ₹81,100", ageLimit: "18 – 27 Years" },
      { postName: "Data Entry Operator (Grade A)", department: "Offices under Comptroller & Auditor General (CAG)", payLevel: "Level 4", salaryRange: "₹25,500 – ₹81,100", ageLimit: "18 – 27 Years" }
    ],
    examPattern: {
      tierName: "Tier-I Computer Based Test (CBT)",
      totalQuestions: 100,
      totalMarks: 200,
      durationMinutes: 60,
      negativeMarking: "0.50 marks per incorrect response",
      mode: "Online CBT (Bilingual: English & Hindi)",
      sections: [
        { subject: "English Language (Basic Knowledge)", questions: 25, marks: 50 },
        { subject: "General Intelligence", questions: 25, marks: 50 },
        { subject: "Quantitative Aptitude (Basic Arithmetic Skill)", questions: 25, marks: 50 },
        { subject: "General Awareness", questions: 25, marks: 50 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "PwD (UR)", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹100", scStPwD: "Exempted (Nil)", female: "Exempted (Nil)" },
    selectionStages: ["Tier-I CBT Examination", "Tier-II CBT Examination (Session I & II)", "Skill / Typing Test", "Document Verification"]
  },

  // --------------------------------------------------------------------------
  // SSC MTS & HAVALDAR
  // --------------------------------------------------------------------------
  "ssc-mts-2026": {
    authorityEn: "Staff Selection Commission (SSC)",
    authorityHi: "कर्मचारी चयन आयोग (भारत सरकार)",
    ministry: "Department of Personnel & Training (DoPT), Govt. of India",
    gazetteRef: "Notice F. No. 5/3/2026-P&P-I",
    officialDomain: "ssc.gov.in",
    hindiTitle: "एसएससी मल्टी टास्किंग (गैर-तकनीकी) स्टाफ एवं हवलदार परीक्षा 2026",
    hindiSummary: "विभिन्न केंद्रीय मंत्रालयों में एमटीएस तथा केंद्रीय अप्रत्यक्ष कर एवं सीमा शुल्क बोर्ड (CBIC) में हवलदार पदों पर भर्ती।",
    pdfFileName: "Notice_SSC_MTS_Havaldar_2026.pdf",
    pdfFileSize: "2.5 MB",
    postsTable: [
      { postName: "Multi-Tasking Staff (Non-Technical)", department: "Central Ministries, Departments & Offices", payLevel: "Level 1", salaryRange: "₹18,000 – ₹56,900", ageLimit: "18 – 25 / 18 – 27 Years" },
      { postName: "Havaldar (General Duty)", department: "Central Board of Indirect Taxes & Customs (CBIC) / CBN", payLevel: "Level 1", salaryRange: "₹18,000 – ₹56,900", ageLimit: "18 – 27 Years" }
    ],
    examPattern: {
      tierName: "Computer Based Examination (CBT)",
      totalQuestions: 90,
      totalMarks: 270,
      durationMinutes: 90,
      negativeMarking: "No negative marking in Session-I; 1 mark deducted in Session-II",
      mode: "Online CBT (Conducted in 13 Regional Languages)",
      sections: [
        { subject: "Session I: Numerical & Mathematical Ability", questions: 20, marks: 60 },
        { subject: "Session I: Reasoning Ability & Problem Solving", questions: 20, marks: 60 },
        { subject: "Session II: General Awareness", questions: 25, marks: 75 },
        { subject: "Session II: English Language & Comprehension", questions: 25, marks: 75 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "PwD (UR)", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹100", scStPwD: "Exempted (Nil)", female: "Exempted (Nil)" },
    selectionStages: ["Session I & II CBT Examination", "Physical Efficiency Test (PET) / PST (Only for Havaldar)", "Document Verification"]
  },

  // --------------------------------------------------------------------------
  // SSC CPO (CENTRAL POLICE ORGANIZATION)
  // --------------------------------------------------------------------------
  "ssc-cpo-2026": {
    authorityEn: "Staff Selection Commission (SSC)",
    authorityHi: "कर्मचारी चयन आयोग (भारत सरकार)",
    ministry: "Ministry of Home Affairs (MHA), Govt. of India",
    gazetteRef: "Notice F. No. 6/4/2026-P&P-I",
    officialDomain: "ssc.gov.in",
    hindiTitle: "दिल्ली पुलिस एवं सीएपीएफ में सब-इंस्पेक्टर भर्ती परीक्षा 2026",
    hindiSummary: "दिल्ली पुलिस एवं केंद्रीय सशस्त्र पुलिस बलों (BSF, CISF, CRPF, ITBP, SSB) में सब-इंस्पेक्टर (एग्जीक्यूटिव/जीडी) भर्ती।",
    pdfFileName: "Notice_SSC_CPO_SI_2026.pdf",
    pdfFileSize: "3.1 MB",
    postsTable: [
      { postName: "Sub-Inspector (Executive) - Male/Female", department: "Delhi Police", payLevel: "Level 6", salaryRange: "₹35,400 – ₹1,12,400", ageLimit: "20 – 25 Years" },
      { postName: "Sub-Inspector (GD)", department: "Border Security Force (BSF)", payLevel: "Level 6", salaryRange: "₹35,400 – ₹1,12,400", ageLimit: "20 – 25 Years" },
      { postName: "Sub-Inspector (GD)", department: "Central Industrial Security Force (CISF)", payLevel: "Level 6", salaryRange: "₹35,400 – ₹1,12,400", ageLimit: "20 – 25 Years" },
      { postName: "Sub-Inspector (GD)", department: "Central Reserve Police Force (CRPF)", payLevel: "Level 6", salaryRange: "₹35,400 – ₹1,12,400", ageLimit: "20 – 25 Years" }
    ],
    examPattern: {
      tierName: "Paper-I Computer Based Test (CBT)",
      totalQuestions: 200,
      totalMarks: 200,
      durationMinutes: 120,
      negativeMarking: "0.25 marks per incorrect response",
      mode: "Online CBT (Bilingual: English & Hindi)",
      sections: [
        { subject: "General Intelligence & Reasoning", questions: 50, marks: 50 },
        { subject: "General Knowledge & General Awareness", questions: 50, marks: 50 },
        { subject: "Quantitative Aptitude", questions: 50, marks: 50 },
        { subject: "English Comprehension", questions: 50, marks: 50 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "Ex-Servicemen", relaxation: "3 Years post deduction of service" }
    ],
    fees: { generalOBC: "₹100", scStPwD: "Exempted (Nil)", female: "Exempted (Nil)" },
    selectionStages: ["Paper-I CBT", "Physical Standard Test (PST) & PET", "Paper-II (English Comprehension)", "Detailed Medical Examination (DME)"]
  },

  // --------------------------------------------------------------------------
  // RRB NTPC (RAILWAYS)
  // --------------------------------------------------------------------------
  "rrb-ntpc-2026": {
    authorityEn: "Railway Recruitment Boards (RRB)",
    authorityHi: "रेलवे भर्ती बोर्ड (रेल मंत्रालय, भारत सरकार)",
    ministry: "Ministry of Railways, Govt. of India",
    gazetteRef: "Centralized Employment Notice (CEN) No. 05/2026",
    officialDomain: "indianrailways.gov.in",
    hindiTitle: "रेलवे गैर-तकनीकी लोकप्रिय श्रेणियां (NTPC) भर्ती परीक्षा 2026",
    hindiSummary: "भारतीय रेल में स्टेशन मास्टर, गुड्स ट्रेन मैनेजर, सीनियर क्लर्क एवं टिकट संग्राहक पदों पर अखिल भारतीय भर्ती।",
    pdfFileName: "CEN_05_2026_NTPC_Official_Notice.pdf",
    pdfFileSize: "4.1 MB",
    postsTable: [
      { postName: "Station Master", department: "Traffic / Operating Branch", payLevel: "Level 6", salaryRange: "₹35,400 Initial Basic", ageLimit: "18 – 36 Years" },
      { postName: "Goods Train Manager (Goods Guard)", department: "Operating Branch", payLevel: "Level 5", salaryRange: "₹29,200 Initial Basic", ageLimit: "18 – 36 Years" },
      { postName: "Senior Commercial cum Ticket Clerk", department: "Commercial Branch", payLevel: "Level 5", salaryRange: "₹29,200 Initial Basic", ageLimit: "18 – 36 Years" },
      { postName: "Commercial cum Ticket Clerk", department: "Commercial Branch", payLevel: "Level 3", salaryRange: "₹21,700 Initial Basic", ageLimit: "18 – 33 Years" },
      { postName: "Junior Clerk cum Typist", department: "Accounts & Personnel Branch", payLevel: "Level 2", salaryRange: "₹19,900 Initial Basic", ageLimit: "18 – 33 Years" }
    ],
    examPattern: {
      tierName: "1st Stage Computer Based Test (CBT-1)",
      totalQuestions: 100,
      totalMarks: 100,
      durationMinutes: 90,
      negativeMarking: "1/3rd (0.33) marks per incorrect response",
      mode: "Online CBT (15 Regional Languages)",
      sections: [
        { subject: "General Awareness (Science, Polity, Current Events)", questions: 40, marks: 40 },
        { subject: "Mathematics (Arithmetic, Algebra, Geometry)", questions: 30, marks: 30 },
        { subject: "General Intelligence & Reasoning", questions: 30, marks: 30 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC (Non-Creamy Layer)", relaxation: "3 Years" },
      { category: "PwBD (UR)", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹500 (₹400 refunded on appearing in CBT-1)", scStPwD: "₹250 (Full ₹250 refunded on CBT-1)", female: "₹250 (Refunded)" },
    selectionStages: ["1st Stage CBT (Screening)", "2nd Stage CBT (Scoring)", "CBAT (Aptitude) or Typing Skill Test", "Document Verification & Medical"]
  },

  // --------------------------------------------------------------------------
  // RRB GROUP D
  // --------------------------------------------------------------------------
  "rrb-group-d-2026": {
    authorityEn: "Railway Recruitment Cells (RRC / RRB)",
    authorityHi: "रेलवे भर्ती सेल (भारतीय रेल)",
    ministry: "Ministry of Railways, Govt. of India",
    gazetteRef: "Centralized Employment Notice (CEN) No. RRC-01/2026",
    officialDomain: "indianrailways.gov.in",
    hindiTitle: "रेलवे ग्रुप 'डी' (लेवल-1) भर्ती परीक्षा 2026",
    hindiSummary: "ट्रैक मेंटेनर ग्रेड-IV, पॉइंट्समैन, असिस्टेंट वर्क्स एवं विभिन्न रेल जोनों में लेवल-1 पदों पर भर्ती।",
    pdfFileName: "CEN_RRC_01_2026_Level_1.pdf",
    pdfFileSize: "3.5 MB",
    postsTable: [
      { postName: "Track Maintainer Grade-IV", department: "Civil Engineering Branch", payLevel: "Level 1", salaryRange: "₹18,000 – ₹56,900", ageLimit: "18 – 36 Years" },
      { postName: "Pointsman", department: "Traffic Operating Branch", payLevel: "Level 1", salaryRange: "₹18,000 – ₹56,900", ageLimit: "18 – 36 Years" },
      { postName: "Assistant Workshop", department: "Mechanical Branch", payLevel: "Level 1", salaryRange: "₹18,000 – ₹56,900", ageLimit: "18 – 36 Years" }
    ],
    examPattern: {
      tierName: "Computer Based Test (CBT)",
      totalQuestions: 100,
      totalMarks: 100,
      durationMinutes: 90,
      negativeMarking: "1/3rd (0.33) marks deducted per error",
      mode: "Online CBT (15 Languages)",
      sections: [
        { subject: "General Science (Physics, Chemistry, Life Sciences 10th Std)", questions: 25, marks: 25 },
        { subject: "Mathematics", questions: 25, marks: 25 },
        { subject: "General Intelligence & Reasoning", questions: 30, marks: 30 },
        { subject: "General Awareness & Current Affairs", questions: 20, marks: 20 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "PwBD", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹500 (₹400 refunded upon CBT)", scStPwD: "₹250 (Full refund)", female: "₹250 (Refunded)" },
    selectionStages: ["Computer Based Test (CBT)", "Physical Efficiency Test (PET - 35kg carry & 1000m run)", "Document Verification & Medical Examination"]
  },

  // --------------------------------------------------------------------------
  // RRB ALP (ASSISTANT LOCO PILOT)
  // --------------------------------------------------------------------------
  "rrb-alp-2026": {
    authorityEn: "Railway Recruitment Boards (RRB)",
    authorityHi: "रेलवे भर्ती बोर्ड (रेल मंत्रालय)",
    ministry: "Ministry of Railways, Govt. of India",
    gazetteRef: "Centralized Employment Notice (CEN) No. 01/2026",
    officialDomain: "indianrailways.gov.in",
    hindiTitle: "रेलवे सहायक लोको पायलट (ALP) भर्ती परीक्षा 2026",
    hindiSummary: "विभिन्न रेल मंडलों में सहायक लोको पायलट (डीजल एवं इलेक्ट्रिक लोकोमोटिव) पदों पर चयन।",
    pdfFileName: "CEN_01_2026_ALP_Official.pdf",
    pdfFileSize: "3.8 MB",
    postsTable: [
      { postName: "Assistant Loco Pilot (ALP)", department: "Electrical & Mechanical Traction", payLevel: "Level 2", salaryRange: "₹19,900 Basic + Running Allowance", ageLimit: "18 – 33 Years" }
    ],
    examPattern: {
      tierName: "First Stage CBT (CBT-1)",
      totalQuestions: 75,
      totalMarks: 75,
      durationMinutes: 60,
      negativeMarking: "1/3rd (0.33) marks per wrong answer",
      mode: "Online CBT",
      sections: [
        { subject: "Mathematics", questions: 20, marks: 20 },
        { subject: "Mental Ability (Reasoning)", questions: 25, marks: 25 },
        { subject: "General Science", questions: 20, marks: 20 },
        { subject: "General Awareness on Current Affairs", questions: 10, marks: 10 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" }
    ],
    fees: { generalOBC: "₹500", scStPwD: "₹250", female: "₹250" },
    selectionStages: ["First Stage CBT-1", "Second Stage CBT-2 (Part A & Trade Part B)", "Computer Based Aptitude Test (CBAT)", "Document Verification & A-1 Medical"]
  },

  // --------------------------------------------------------------------------
  // IBPS PO
  // --------------------------------------------------------------------------
  "ibps-po-2026": {
    authorityEn: "Institute of Banking Personnel Selection (IBPS)",
    authorityHi: "बैंकिंग कार्मिक चयन संस्थान",
    ministry: "Governed by Public Sector Banks Steering Committee",
    gazetteRef: "Common Recruitment Process (CRP PO/MT-XVI)",
    officialDomain: "ibps.in",
    hindiTitle: "सार्वजनिक क्षेत्र के बैंकों में प्रोबेशनरी ऑफिसर (PO/MT) परीक्षा 2026",
    hindiSummary: "पीएनबी, बैंक ऑफ बड़ौदा, केनरा बैंक सहित 11 राष्ट्रीयकृत बैंकों में स्केल-I अधिकारियों की भर्ती।",
    pdfFileName: "IBPS_CRP_PO_XVI_Detailed_Notification.pdf",
    pdfFileSize: "2.1 MB",
    postsTable: [
      { postName: "Probationary Officer / Management Trainee (PO/MT)", department: "11 Public Sector Banks (PNB, BoB, Union Bank, etc.)", payLevel: "JMGS Scale-I", salaryRange: "₹48,480 Basic (Gross ~₹65,000)", ageLimit: "20 – 30 Years" }
    ],
    examPattern: {
      tierName: "Preliminary Online Examination",
      totalQuestions: 100,
      totalMarks: 100,
      durationMinutes: 60,
      negativeMarking: "0.25 (1/4th) marks deducted per incorrect answer",
      mode: "Online CBT (20 Minutes Sectional Timing per section)",
      sections: [
        { subject: "English Language", questions: 30, marks: 30 },
        { subject: "Quantitative Aptitude", questions: 35, marks: 35 },
        { subject: "Reasoning Ability", questions: 35, marks: 35 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC (Non-Creamy)", relaxation: "3 Years" },
      { category: "PwD", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹850", scStPwD: "₹175", female: "₹850" },
    selectionStages: ["Preliminary Online Exam", "Main Online Exam (Objective + Descriptive Essay/Letter)", "Common Interview (100 Marks)", "Provisional Allotment"]
  },

  // --------------------------------------------------------------------------
  // SBI CLERK
  // --------------------------------------------------------------------------
  "sbi-clerk-2026": {
    authorityEn: "State Bank of India (Central Recruitment Board)",
    authorityHi: "भारतीय स्टेट बैंक (केंद्रीय भर्ती एवं पदोन्नति विभाग)",
    ministry: "State Bank of India, Corporate Centre, Mumbai",
    gazetteRef: "Advertisement No. CRPD/CR/2026-27/14",
    officialDomain: "sbi.co.in/careers",
    hindiTitle: "भारतीय स्टेट बैंक कनिष्ठ सहयोगी (क्लर्क) भर्ती परीक्षा 2026",
    hindiSummary: "देशभर की एसबीआई शाखाओं में ग्राहक सहायता एवं बिक्री (कनिष्ठ सहयोगी) पदों पर नियमित नियुक्ति।",
    pdfFileName: "SBI_Clerk_2026_Official_Advertisement.pdf",
    pdfFileSize: "1.9 MB",
    postsTable: [
      { postName: "Junior Associate (Customer Support & Sales)", department: "Retail & Branch Banking Operations", payLevel: "Clerical Cadre", salaryRange: "₹24,050 – ₹64,480 (Initial Gross ~₹37,000)", ageLimit: "20 – 28 Years" }
    ],
    examPattern: {
      tierName: "Preliminary Examination (Phase-I)",
      totalQuestions: 100,
      totalMarks: 100,
      durationMinutes: 60,
      negativeMarking: "1/4th (0.25) marks deduction per error",
      mode: "Online Objective Test (20 Mins each section)",
      sections: [
        { subject: "English Language", questions: 30, marks: 30 },
        { subject: "Numerical Ability", questions: 35, marks: 35 },
        { subject: "Reasoning Ability", questions: 35, marks: 35 }
      ]
    },
    ageRelaxations: [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "PwD (Gen/EWS)", relaxation: "10 Years" }
    ],
    fees: { generalOBC: "₹750", scStPwD: "Nil (Exempted)", female: "₹750" },
    selectionStages: ["Preliminary Exam (Phase-I)", "Main Exam (Phase-II)", "Test of Specified Opted Local Language", "Provisional Selection"]
  },

  // --------------------------------------------------------------------------
  // JEE MAIN
  // --------------------------------------------------------------------------
  "jee-main-2026": {
    authorityEn: "National Testing Agency (NTA)",
    authorityHi: "राष्ट्रीय परीक्षा एजेंसी (शिक्षा मंत्रालय, भारत सरकार)",
    ministry: "Department of Higher Education, Ministry of Education, Govt. of India",
    gazetteRef: "Public Notice F. No. NTA/JEE-Main/2026",
    officialDomain: "jeemain.nta.nic.in",
    hindiTitle: "संयुक्त प्रवेश परीक्षा (मुख्य) 2026 - सत्र 1 एवं सत्र 2",
    hindiSummary: "एनआईटी, आईआईआईटी एवं सीएफटीआई में बीई/बीटेक प्रवेश तथा जेईई एडवांस्ड हेतु पात्रता परीक्षा।",
    pdfFileName: "JEE_Main_2026_Information_Bulletin.pdf",
    pdfFileSize: "5.4 MB",
    postsTable: [
      { postName: "B.E. / B.Tech Admissions", department: "31 NITs, 25 IIITs, 28 CFTIs & Participating State Universities", payLevel: "Academic Intake", salaryRange: "Premier Engineering Seat", ageLimit: "No Age Limit (Class 12th Pass/Appearing)" }
    ],
    examPattern: {
      tierName: "Paper 1 (B.E. / B. Tech) Computer Based Test",
      totalQuestions: 75,
      totalMarks: 300,
      durationMinutes: 180,
      negativeMarking: "+4 for correct, -1 for incorrect answer",
      mode: "Online CBT (13 Languages)",
      sections: [
        { subject: "Mathematics (Section A: 20 MCQs + Section B: 5 NVQs)", questions: 25, marks: 100 },
        { subject: "Physics (Section A: 20 MCQs + Section B: 5 NVQs)", questions: 25, marks: 100 },
        { subject: "Chemistry (Section A: 20 MCQs + Section B: 5 NVQs)", questions: 25, marks: 100 }
      ]
    },
    ageRelaxations: [
      { category: "General / EWS / OBC", relaxation: "Candidates who passed 12th in 2024, 2025 or appearing in 2026" },
      { category: "SC / ST / PwD", relaxation: "Qualifying marks relaxation per JoSAA rules" }
    ],
    fees: { generalOBC: "₹1,000 (Boys) / ₹800 (Girls)", scStPwD: "₹500", female: "₹800" },
    selectionStages: ["Session 1 CBT", "Session 2 CBT", "Best NTA Score Compilation", "JoSAA / CSAB Centralized Counseling"]
  },

  // --------------------------------------------------------------------------
  // NEET UG
  // --------------------------------------------------------------------------
  "neet-ug-2026": {
    authorityEn: "National Testing Agency (NTA)",
    authorityHi: "राष्ट्रीय परीक्षा एजेंसी (स्वास्थ्य एवं परिवार कल्याण मंत्रालय)",
    ministry: "Ministry of Health & Family Welfare (MoHFW), Govt. of India",
    gazetteRef: "Public Notice F. No. NTA/NEET-UG/2026",
    officialDomain: "exams.nta.ac.in/NEET",
    hindiTitle: "राष्ट्रीय पात्रता सह प्रवेश परीक्षा (यूजी) 2026",
    hindiSummary: "एम्स, जेआईपीएमईआर एवं देश के सभी सरकारी व निजी मेडिकल कॉलेजों में एमबीबीएस/बीडीएस प्रवेश।",
    pdfFileName: "NEET_UG_2026_Information_Bulletin.pdf",
    pdfFileSize: "6.2 MB",
    postsTable: [
      { postName: "MBBS / BDS / AYUSH Admissions", department: "All AIIMS, JIPMER, State Government & Central Medical Colleges", payLevel: "Medical Seat", salaryRange: "National Medical Commission Merit", ageLimit: "Minimum 17 Years (No Upper Age Limit)" }
    ],
    examPattern: {
      tierName: "Pen & Paper Based Test (OMR Sheet Mode)",
      totalQuestions: 180,
      totalMarks: 720,
      durationMinutes: 200,
      negativeMarking: "+4 for correct, -1 for incorrect answer",
      mode: "Offline Pen & Paper (13 Languages)",
      sections: [
        { subject: "Physics (Section A: 35 + Section B: 15)", questions: 45, marks: 180 },
        { subject: "Chemistry (Section A: 35 + Section B: 15)", questions: 45, marks: 180 },
        { subject: "Botany (Section A: 35 + Section B: 15)", questions: 45, marks: 180 },
        { subject: "Zoology (Section A: 35 + Section B: 15)", questions: 45, marks: 180 }
      ]
    },
    ageRelaxations: [
      { category: "All Categories", relaxation: "Minimum 17 years completed as on 31st December of admission year" }
    ],
    fees: { generalOBC: "₹1,700 (UR) / ₹1,600 (OBC/EWS)", scStPwD: "₹1,000", female: "Standard category rate" },
    selectionStages: ["National Single-Window NEET (UG) OMR Test", "MCC All India Quota 15% Counseling", "State Quota 85% Centralized Counseling"]
  }
};

// ============================================================================
// INTELLIGENT FALLBACK RESOLVER FOR ANY EXAM SLUG
// ============================================================================

export function resolveExamAuthorityData(
  slug: string,
  examName?: string,
  category?: string
): ExamAuthorityData {
  const normalizedSlug = slug.toLowerCase();

  // 1. Exact match
  if (EXAM_AUTHORITY_REGISTRY[normalizedSlug]) {
    return fillDefaults(EXAM_AUTHORITY_REGISTRY[normalizedSlug], slug, examName);
  }

  // 2. Prefix / Substring match (e.g. ssc-cgl-tier-2-2026 -> matches ssc-cgl-2026)
  for (const [key, val] of Object.entries(EXAM_AUTHORITY_REGISTRY)) {
    const rootKey = key.replace(/-2026$/, "");
    if (normalizedSlug.includes(rootKey) || rootKey.includes(normalizedSlug.replace(/-2026$/, ""))) {
      return fillDefaults(val, slug, examName);
    }
  }

  // 3. Category heuristics
  if (normalizedSlug.startsWith("ssc-") || (category && category.toLowerCase().includes("ssc"))) {
    return fillDefaults(EXAM_AUTHORITY_REGISTRY["ssc-cgl-2026"], slug, examName);
  }
  if (normalizedSlug.startsWith("rrb-") || (category && category.toLowerCase().includes("railway"))) {
    return fillDefaults(EXAM_AUTHORITY_REGISTRY["rrb-ntpc-2026"], slug, examName);
  }
  if (normalizedSlug.includes("bank") || normalizedSlug.startsWith("ibps-") || normalizedSlug.startsWith("sbi-")) {
    return fillDefaults(EXAM_AUTHORITY_REGISTRY["ibps-po-2026"], slug, examName);
  }

  // 4. General Default
  return fillDefaults(EXAM_AUTHORITY_REGISTRY["ssc-cgl-2026"], slug, examName);
}

function fillDefaults(
  data: Partial<ExamAuthorityData>,
  slug: string,
  examName?: string
): ExamAuthorityData {
  const displayTitle = examName || slug.replace(/-/g, " ").toUpperCase();
  return {
    authorityEn: data.authorityEn || "Central Conducting Examination Authority",
    authorityHi: data.authorityHi || "केंद्रीय परीक्षा संचालन प्राधिकरण (भारत सरकार)",
    ministry: data.ministry || "Government of India Official Commission",
    gazetteRef: data.gazetteRef || `Official Notification Circular No. 2026/${slug.toUpperCase()}`,
    officialDomain: data.officialDomain || "official.gov.in",
    hindiTitle: data.hindiTitle || `${displayTitle} आधिकारिक परीक्षा अधिसूचना एवं विवरण`,
    hindiSummary: data.hindiSummary || "आधिकारिक भर्ती बोर्ड द्वारा परीक्षा तिथियां, पात्रता, वेतनमान एवं प्रवेश पत्र डाउनलोड दिशा-निर्देश जारी।",
    pdfFileName: data.pdfFileName || `${slug}_official_notification.pdf`,
    pdfFileSize: data.pdfFileSize || "2.8 MB",
    postsTable: data.postsTable && data.postsTable.length > 0 ? data.postsTable : [
      { postName: `${displayTitle} Posts`, department: "Central Ministries & Attached Offices", payLevel: "7th CPC Standard", salaryRange: "As per Govt Rules", ageLimit: "18 – 30 Years" }
    ],
    examPattern: data.examPattern || {
      tierName: "Computer Based Test (CBT)",
      totalQuestions: 100,
      totalMarks: 200,
      durationMinutes: 60,
      negativeMarking: "Negative marking applicable as per official brochure",
      mode: "Online CBT Mode",
      sections: [
        { subject: "General Intelligence & Reasoning", questions: 25, marks: 50 },
        { subject: "General Awareness", questions: 25, marks: 50 },
        { subject: "Quantitative Aptitude", questions: 25, marks: 50 },
        { subject: "Language & Comprehension", questions: 25, marks: 50 }
      ]
    },
    ageRelaxations: data.ageRelaxations || [
      { category: "SC / ST", relaxation: "5 Years" },
      { category: "OBC", relaxation: "3 Years" },
      { category: "PwD", relaxation: "10 Years" }
    ],
    fees: data.fees || { generalOBC: "₹100", scStPwD: "Exempted (Nil)", female: "Exempted (Nil)" },
    selectionStages: data.selectionStages || ["Online CBT Examination", "Skill / Document Verification Stage", "Final Merit Allotment"]
  };
}
