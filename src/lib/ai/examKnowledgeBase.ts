export interface ExamDocumentSpec {
  id: string;
  label: string;
  spec: string;
  categoryNote?: string;
}

export interface OfficialExamDossier {
  slug: string;
  shortName: string;
  officialTitle: string;
  conductingBody: string;
  officialPortal: string;
  officialPortalUrl: string;
  aliases: RegExp;
  eligibility: {
    education: string;
    ageLimit: string;
    ageRelaxation: string;
    attemptsAndNationality: string;
  };
  feeAndRefund: {
    generalObcEws: string;
    scStFemalePwbd: string;
    refundOrPaymentTip: string;
  };
  examPattern: string;
  requiredDocuments: ExamDocumentSpec[];
  applicationSteps: string[];
  rejectionTraps: string[];
}

export const OFFICIAL_EXAM_DOSSIERS: OfficialExamDossier[] = [
  {
    slug: "rrb-ntpc",
    shortName: "RRB NTPC",
    officialTitle:
      "Railway Recruitment Board — Non-Technical Popular Categories (CEN Graduate & Undergraduate)",
    conductingBody: "Railway Recruitment Boards (Ministry of Railways)",
    officialPortal: "rrbapply.gov.in",
    officialPortalUrl: "https://www.rrbapply.gov.in",
    aliases:
      /\b(railway\s*ntpc|rrb\s*ntpc|ntpc|station\s*master|goods\s*train\s*manager|railway\s*clerk|cen\s*05|cen\s*06)\b|रेलवे\s*एनटीपीसी|एनटीपीसी|स्टेशन\s*मास्टर/i,
    eligibility: {
      education:
        "Two separate notifications: (1) Undergraduate Posts (Jr Clerk cum Typist, Accounts Clerk, Trains Clerk, Commercial cum Ticket Clerk): 12th (10+2) pass with min 50% marks for UR/EWS (pass marks only for SC/ST/PwBD or Graduates). (2) Graduate Posts (Station Master, Goods Train Manager, Chief Commercial cum Ticket Supervisor, Jr Account Assistant, Sr Clerk): Bachelor's Degree in any stream from a recognized university on or before the closing date.",
      ageLimit:
        "Undergraduate (12th level): 18 to 30 years (up to 33 years when CEN special relaxation applies). Graduate level: 18 to 33 years (up to 36 years when CEN special relaxation applies).",
      ageRelaxation:
        "OBC (Non-Creamy Layer): +3 years | SC / ST: +5 years | PwBD: +10 years (+13 OBC, +15 SC/ST) | Ex-Servicemen: service + 3 years.",
      attemptsAndNationality:
        "Indian Citizen (or Nepal/Bhutan/eligible categories per CEN). No fixed cap on number of attempts as long as within age limit. Medical visual acuity standards (A-2 for Station Master/Goods Train Manager; B-2/C-2 for clerical posts) apply.",
    },
    feeAndRefund: {
      generalObcEws:
        "₹500 (₹400 is REFUNDED directly to your bank account after you appear in CBT-1).",
      scStFemalePwbd:
        "₹250 for SC, ST, Ex-Servicemen, Female, Transgender, Minorities & EBC (Full ₹250 REFUNDED after appearing in CBT-1).",
      refundOrPaymentTip:
        "CRITICAL: Enter YOUR OWN or parent's bank account & IFSC code during form filling — never let a cyber cafe enter their bank account, otherwise your ₹400/₹250 refund after CBT-1 goes to them!",
    },
    examPattern:
      "CBT-1 (100 Qs, 90 mins: GA 40, Maths 30, Reasoning 30) → CBT-2 (120 Qs, 90 mins: GA 50, Maths 35, Reasoning 35) → CBAT (for Station Master) / Typing Skill Test (30 WPM English or 25 WPM Hindi) → Document Verification & Medical. Negative marking: -1/3 mark per wrong answer.",
    requiredDocuments: [
      {
        id: "ntpc-aadhaar",
        label: "Aadhaar Card (Linked with Mobile OTP)",
        spec: "Strongly recommended on rrbapply.gov.in for instant e-KYC & smooth exam-centre biometric entry.",
      },
      {
        id: "ntpc-10th",
        label: "Class 10th (Matric) Marksheet / Certificate",
        spec: "Proof of Date of Birth & exact spelling of Candidate/Father/Mother name (PDF, 50–500 KB).",
      },
      {
        id: "ntpc-qual",
        label: "12th Marksheet OR Graduation Degree / Provisional",
        spec: "Final result must be declared ON or BEFORE the application closing date (appearing final-year students without final result by closing date are NOT eligible).",
      },
      {
        id: "ntpc-photo",
        label: "Recent Color Passport Photograph",
        spec: "35mm × 45mm, plain white/light background, clear face & ears visible, NO cap/tinted glasses, JPG 30–70 KB (keep 12 physical copies for CBT/DV).",
      },
      {
        id: "ntpc-sign",
        label: "Scanned Running-Hand Signature",
        spec: "Black or blue ink on white paper in running handwriting (NEVER sign in ALL CAPITAL LETTERS), JPG 30–70 KB.",
      },
      {
        id: "ntpc-caste",
        label: "Category Certificate (SC / ST / OBC-NCL / EWS)",
        spec: "Central Govt format. OBC-NCL must be valid for current financial year; SC/ST must upload certificate PDF even to claim free train travel pass.",
        categoryNote: "Reserved Categories",
      },
      {
        id: "ntpc-bank",
        label: "Personal Bank Passbook / Account + IFSC",
        spec: "Account holder name, Account Number, and IFSC required inside form for automatic ₹400 / ₹250 CBT-1 fee refund.",
      },
    ],
    applicationSteps: [
      "Visit official portal rrbapply.gov.in and click 'Apply -> Create an Account' (One-Time Registration).",
      "Verify mobile number & email via OTP and complete Aadhaar verification so name/DOB match 10th marksheet.",
      "Select the active CEN notification (Graduate or Undergraduate) and choose ONE Regional RRB carefully (cannot be changed after submission).",
      "Enter 10th, 12th/Graduation details and arrange Post Preferences in priority order based on medical standard (A-2 vs C-2).",
      "Upload color photo (white background, 30–70 KB), running-hand signature (30–70 KB), and SC/ST train-pass PDF if applicable.",
      "Enter YOUR personal Bank Account & IFSC for CBT-1 fee refund, pay ₹500/₹250 via UPI/Card, and download the submitted application PDF.",
    ],
    rejectionTraps: [
      "Signing in BLOCK CAPITAL LETTERS or uploading a selfie/dark-glasses/colored-background photo causes instant form rejection.",
      "Applying with 'Appearing' status — RRB strictly requires final 12th/Graduation passing certificate/marksheet dated on or before the form closing date.",
      "Letting a cyber cafe operator fill their own bank account/IFSC, losing your ₹400/₹250 refund after CBT-1.",
    ],
  },
  {
    slug: "rrb-group-d",
    shortName: "RRB Group D (Level-1)",
    officialTitle:
      "Railway Recruitment Board — Level-1 Posts (Track Maintainer, Pointsman, Assistant)",
    conductingBody: "Railway Recruitment Boards (RRC / RRB)",
    officialPortal: "rrbapply.gov.in",
    officialPortalUrl: "https://www.rrbapply.gov.in",
    aliases:
      /\b(railway\s*group\s*d|rrb\s*group\s*d|group\s*d|rrc\s*level\s*1|track\s*maintainer)\b|ग्रुप\s*डी|रेलवे\s*ग्रुप\s*डी/i,
    eligibility: {
      education:
        "10th Pass OR ITI from NCVT/SCVT recognized institution OR National Apprenticeship Certificate (NAC) granted by NCVT (check exact post-wise technical vs 10th eligibility in active CEN).",
      ageLimit: "18 to 33 years (check active CEN for any 3-year one-time relaxation).",
      ageRelaxation:
        "OBC-NCL: +3 years | SC/ST: +5 years | PwBD: +10 to +15 years.",
      attemptsAndNationality:
        "Indian Citizen. Physical Efficiency Test (PET) is mandatory after CBT (Male: 35 kg weight for 100m in 2 mins + 1000m run in 4m 15s; Female: 20 kg for 100m in 2 mins + 1000m in 5m 40s).",
    },
    feeAndRefund: {
      generalObcEws: "₹500 (₹400 refunded after appearing in CBT).",
      scStFemalePwbd: "₹250 (Full ₹250 refunded after appearing in CBT).",
      refundOrPaymentTip:
        "Always fill your own Bank Account & IFSC for automatic CBT fee refund.",
    },
    examPattern:
      "Single CBT (100 Qs, 90 mins: General Science 25, Maths 25, Reasoning 30, GA & Current Affairs 20; -1/3 negative marking) → Physical Efficiency Test (PET) → Document Verification & Medical.",
    requiredDocuments: [
      {
        id: "gd-aadhaar",
        label: "Aadhaar Card + Active Mobile & Email",
        spec: "For rrbapply.gov.in OTP & biometric verification.",
      },
      {
        id: "gd-10th-iti",
        label: "Class 10th Certificate + ITI / NAC Certificate (if applicable)",
        spec: "Must be issued on or before closing date of notification.",
      },
      {
        id: "gd-photo-sign",
        label: "Passport Photo (White BG) & Running Signature",
        spec: "JPG 30–70 KB each; no cap, glasses, or capital-letter signature.",
      },
      {
        id: "gd-caste-bank",
        label: "Central Caste / EWS Certificate & Personal Bank Details",
        spec: "Central format OBC-NCL/SC/ST/EWS + personal IFSC for ₹400/₹250 refund.",
      },
    ],
    applicationSteps: [
      "Create/login to One-Time Account on rrbapply.gov.in with Aadhaar OTP.",
      "Choose Level-1 CEN notification and select ONE Railway Zone.",
      "Fill 10th / ITI / NAC qualification and rank post preferences.",
      "Upload white-background photo & running signature (30–70 KB).",
      "Fill personal bank account for refund, pay ₹500/₹250, and save confirmation PDF.",
    ],
    rejectionTraps: [
      "Blurry photo, selfie, or ALL-CAPS signature.",
      "State-format OBC certificate instead of Central Govt OBC-NCL format.",
    ],
  },
  {
    slug: "ssc-cgl",
    shortName: "SSC CGL",
    officialTitle:
      "Staff Selection Commission — Combined Graduate Level Examination",
    conductingBody: "Staff Selection Commission (SSC)",
    officialPortal: "ssc.gov.in",
    officialPortalUrl: "https://ssc.gov.in",
    aliases: /\b(ssc\s*cgl|cgl|income\s*tax\s*inspector|aso\s*css)\b|एसएससी\s*सीजीएल|सीजीएल/i,
    eligibility: {
      education:
        "Bachelor's Degree in any discipline from a recognized university (final-year students MAY apply ONLY if their final result is declared on or before the crucial cutoff date specified in the notice, usually Aug 1). JSO requires 60% in 12th Maths or Statistics in Graduation.",
      ageLimit:
        "18–27 years, 20–30 years, or 18–30 / 18–32 years depending on post (e.g., ASO in CSS: 20–30 yrs; Inspector/Auditor: 18–30 or 18–27 yrs; JSO: up to 32 yrs).",
      ageRelaxation:
        "OBC-NCL: +3 years | SC/ST: +5 years | PwBD (Unreserved): +10 years (OBC +13, SC/ST +15) | Ex-Servicemen: +3 years after military service deduction.",
      attemptsAndNationality:
        "Citizen of India / Nepal / Bhutan. Unlimited attempts within the post's age limit.",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (Male — General / OBC / EWS).",
      scStFemalePwbd:
        "₹0 — Completely FREE (Exempted for ALL Women candidates of all categories, SC, ST, PwBD, and Ex-Servicemen).",
      refundOrPaymentTip:
        "Pay online via BHIM UPI / NetBanking before the fee deadline; unpaid forms remain incomplete.",
    },
    examPattern:
      "Tier-1 Qualifying (100 Qs, 200 Marks, 60 mins: Reasoning 25, GA 25, Quant 25, English 25; +2 / -0.50) → Tier-2 Merit (Session I: Maths+Reasoning 180M, English+GA 315M, Computer 60M qualifying + DEST Data Entry Speed Test; -1 negative mark in Tier-2).",
    requiredDocuments: [
      {
        id: "cgl-otr",
        label: "SSC One-Time Registration (OTR) on ssc.gov.in",
        spec: "New ssc.gov.in OTR ID (old ssc.nic.in registration does NOT work on the new portal).",
      },
      {
        id: "cgl-10th-grad",
        label: "Class 10th Roll No./Marksheet & Graduation Details",
        spec: "Exact 10th board, roll number, passing year, and graduation passing status before crucial date.",
      },
      {
        id: "cgl-live-photo",
        label: "LIVE Webcam / mySSC App Photograph (New Rule!)",
        spec: "SSC no longer accepts old studio JPG uploads — you must capture a LIVE photo via webcam or mySSC Android app in good lighting, plain background, NO spectacles/cap!",
      },
      {
        id: "cgl-sign",
        label: "Scanned Signature (10–20 KB JPG)",
        spec: "Dimension ~4.0 cm × 2.0 cm (or per portal crop), horizontal, clear black/blue ink, NOT miniature or blurred.",
      },
      {
        id: "cgl-cat",
        label: "Central OBC-NCL / EWS / SC / ST / PwBD Certificate",
        spec: "EWS must be valid for the exact financial year of notification; OBC must be Central List Non-Creamy Layer.",
        categoryNote: "Reserved Categories",
      },
    ],
    applicationSteps: [
      "Complete One-Time Registration (OTR) on ssc.gov.in using Aadhaar, 10th Roll Number, mobile OTP, and email OTP.",
      "Log in, open 'Combined Graduate Level Examination', and select 3 preferred Exam Cities.",
      "Enter highest qualification and confirm Graduation completion on/before the crucial cutoff date.",
      "Capture your LIVE photograph via laptop webcam or the official 'mySSC' mobile app (remove spectacles, stand against a plain bright wall).",
      "Upload clear signature JPG (10–20 KB), preview every field carefully, pay ₹100 (if Male UR/OBC/EWS), and download Application Status PDF.",
    ],
    rejectionTraps: [
      "Wearing spectacles/glasses during SSC Live Photo capture or capturing in a dark/tilted frame — #1 cause of SSC form rejection!",
      "Uploading a tiny/blurry signature placed sideways in a large blank white page.",
      "Final-year graduation result published even 1 day AFTER SSC's crucial cutoff date leads to rejection at Document Verification.",
    ],
  },
  {
    slug: "ssc-chsl",
    shortName: "SSC CHSL (10+2)",
    officialTitle:
      "Staff Selection Commission — Combined Higher Secondary (10+2) Level Examination",
    conductingBody: "Staff Selection Commission (SSC)",
    officialPortal: "ssc.gov.in",
    officialPortalUrl: "https://ssc.gov.in",
    aliases: /\b(ssc\s*chsl|chsl|10\+2\s*ldc|deo\s*jsa)\b|सीएचएसएल|एसएससी\s*सीएचएसएल/i,
    eligibility: {
      education:
        "12th Standard (10+2) pass from a recognized Board/University (for DEO in CAG/Consumer Affairs: 12th pass in Science stream with Mathematics).",
      ageLimit: "18 to 27 years.",
      ageRelaxation: "OBC-NCL: +3 years | SC/ST: +5 years | PwBD: +10 to +15 years.",
      attemptsAndNationality: "Indian Citizen; unlimited attempts up to age limit.",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (Male UR/OBC/EWS).",
      scStFemalePwbd: "₹0 (Exempted for all Women, SC, ST, PwBD, ExSM).",
      refundOrPaymentTip: "Fee is non-refundable; verify 'Payment Status: Completed' on ssc.gov.in.",
    },
    examPattern:
      "Tier-1 Qualifying (100 Qs, 200 Marks, 60 mins; +2 / -0.50) → Tier-2 Merit + Skill/Typing Test.",
    requiredDocuments: [
      {
        id: "chsl-otr",
        label: "ssc.gov.in OTR + Aadhaar",
        spec: "Active OTR ID linked with 10th board roll number.",
      },
      {
        id: "chsl-12th",
        label: "Class 10th & Class 12th Marksheet",
        spec: "12th result declared on or before crucial cutoff date.",
      },
      {
        id: "chsl-photo-sign",
        label: "Live Webcam/mySSC Photo + Scanned Signature (10–20 KB)",
        spec: "No spectacles in live photo; horizontal running signature.",
      },
      {
        id: "chsl-cat",
        label: "Central OBC-NCL / EWS / SC / ST Certificate",
        spec: "Central list format.",
        categoryNote: "Reserved Categories",
      },
    ],
    applicationSteps: [
      "Register OTR on ssc.gov.in with 10th Roll No. and Aadhaar.",
      "Open CHSL (10+2) form, pick 3 exam centres and typing medium (English/Hindi).",
      "Enter 12th passing details.",
      "Capture Live Photo (no glasses, plain lit wall) via webcam/mySSC app & upload signature (10–20 KB).",
      "Pay ₹100 (if applicable) and download confirmation PDF.",
    ],
    rejectionTraps: [
      "Spectacles or dim lighting in SSC Live Photo.",
      "Choosing wrong Typing Test medium (English vs Hindi) during online form.",
    ],
  },
  {
    slug: "ssc-gd",
    shortName: "SSC GD Constable",
    officialTitle:
      "SSC Constable (GD) in CAPFs (BSF, CISF, CRPF, SSB, ITBP, AR) & SSF",
    conductingBody: "Staff Selection Commission (SSC)",
    officialPortal: "ssc.gov.in",
    officialPortalUrl: "https://ssc.gov.in",
    aliases: /\b(ssc\s*gd|gd\s*constable|capf\s*constable|bsf|cisf|crpf)\b|एसएससी\s*जीडी|जीडी\s*कांस्टेबल/i,
    eligibility: {
      education: "Class 10th (Matriculation) pass from a recognized Board.",
      ageLimit: "18 to 23 years.",
      ageRelaxation:
        "OBC-NCL: +3 years | SC/ST: +5 years | Ex-Servicemen: +3 years. NCC 'C' Certificate: 5% bonus marks ('B': 3%, 'A': 2%).",
      attemptsAndNationality:
        "Indian Citizen (Domicile/PRC of declared state mandatory!). Physical Standard (PST): Height Male 170 cm / Female 157 cm (relaxed for ST & Hill areas); Male Chest 80 cm + 5 cm expansion.",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (Male UR/OBC/EWS).",
      scStFemalePwbd: "₹0 (Exempted for all Women, SC, ST, ExSM).",
      refundOrPaymentTip: "Fill Force Preference (CISF, SSF, BSF, CRPF, etc.) very carefully!",
    },
    examPattern:
      "CBT in 13 Regional Languages (80 Qs, 160 Marks, 60 mins: Reasoning 20, GK 20, Maths 20, English/Hindi 20; +2 / -0.25) → PET (Male 5 km in 24 mins; Female 1.6 km in 8.5 mins) & PST → Medical.",
    requiredDocuments: [
      {
        id: "gd-10th",
        label: "10th Matriculation Marksheet & Certificate",
        spec: "Issued before crucial cutoff date.",
      },
      {
        id: "gd-domicile",
        label: "State Domicile / Permanent Resident Certificate (PRC)",
        spec: "MANDATORY for SSC GD because cutoffs & vacancies are State/Border/Naxal-district wise!",
      },
      {
        id: "gd-livephoto",
        label: "Live Photo (ssc.gov.in / mySSC) + Signature (10–20 KB)",
        spec: "Plain background, no cap or glasses.",
      },
      {
        id: "gd-ncc-caste",
        label: "Central Caste / EWS Certificate & NCC Certificate (if claimed)",
        spec: "Annexure-VI/VII/VIII formats per SSC notice.",
        categoryNote: "If Applicable",
      },
    ],
    applicationSteps: [
      "Complete OTR on ssc.gov.in.",
      "Select CBT Question Paper Language (Hindi, English, or any of 13 regional languages).",
      "Select exact Domicile State & District (verify border/militancy district code carefully).",
      "Enter Force Preference codes (A to H, e.g., CISF, SSF, CRPF, BSF) in priority order.",
      "Capture Live Photo, upload signature, pay ₹100 (if applicable), and save PDF.",
    ],
    rejectionTraps: [
      "Mismatch between claimed Domicile State/District in form and actual Domicile Certificate at DV.",
      "Random Force Preference order (cannot be changed after form closes).",
    ],
  },
  {
    slug: "upsc-cse",
    shortName: "UPSC CSE (IAS / IPS)",
    officialTitle: "UPSC Civil Services Examination (IAS, IPS, IFS & Central Services)",
    conductingBody: "Union Public Service Commission (UPSC)",
    officialPortal: "upsconline.nic.in",
    officialPortalUrl: "https://upsconline.nic.in",
    aliases: /\b(upsc\s*cse|upsc\s*ias|ias|ips|ifs|civil\s*services)\b|यूपीएससी|आईएएस|आईपीएस/i,
    eligibility: {
      education:
        "Bachelor's Degree in any stream from a recognized university (Final-year appearing candidates ARE eligible to apply for Prelims; proof of passing required before Mains/DAF).",
      ageLimit: "21 to 32 years (as on August 1 of the exam year).",
      ageRelaxation:
        "OBC-NCL: up to 35 years (+3) | SC/ST: up to 37 years (+5) | PwBD: up to 42 years (+10).",
      attemptsAndNationality:
        "Attempts Cap: General/EWS = 6 attempts | OBC = 9 attempts | SC/ST = Unlimited up to age 37 | PwBD (Gen/OBC/EWS) = 9 attempts. (Appearing in even 1 Prelims paper counts as 1 attempt; merely filling the form does NOT count as an attempt).",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (Prelims).",
      scStFemalePwbd: "₹0 (Exempted for Female, SC, ST, PwBD).",
      refundOrPaymentTip: "Exam centres are allotted on a 'First-Apply-First-Allot' ceiling — apply early to get your home city!",
    },
    examPattern:
      "Prelims (GS-I 200M merit + CSAT 200M 33% qualifying; -1/3 negative) → Mains Written (9 Papers: Qualifying Indian Lang + English, Essay, GS 1–4, Optional 1–2 = 1750M) → Personality Interview (275M) = 2025 Total.",
    requiredDocuments: [
      {
        id: "upsc-otr",
        label: "UPSC OTR on upsconline.nic.in + Photo ID PDF",
        spec: "Aadhaar / Voter ID / Passport / PAN / Driving Licence PDF (20–300 KB) — carry the SAME original ID to exam hall.",
      },
      {
        id: "upsc-photo",
        label: "Recent Photo WITH Candidate Name & Date Printed Below!",
        spec: "Taken within last 10 days of form start, Name & Date of Photo clearly printed at bottom, face covers 3/4th frame, JPG 20–300 KB (350×350 to 1000×1000 px).",
      },
      {
        id: "upsc-sign",
        label: "Scanned Signature (JPG 20–300 KB)",
        spec: "350×350 to 1000×1000 pixels in black ink on white paper.",
      },
      {
        id: "upsc-grad-cat",
        label: "Degree / Appearing Proof & OBC-NCL / EWS / SC / ST Certificate",
        spec: "Certificates must be issued before Prelims closing date as per UPSC rules.",
      },
    ],
    applicationSteps: [
      "Register OTR on upsconline.nic.in and verify mobile/email.",
      "Prepare your recent photograph (<10 days old) with your Full Name & Photo Date printed clearly at the bottom.",
      "Fill Part-I (Qualification, Optional Subject for Mains, Indian Language medium, Attempts count).",
      "Upload Photo (with Name+Date), Signature, and Photo ID PDF (350–1000 px, 20–300 KB).",
      "Pay ₹100 (if applicable), select Prelims & Mains centres early before seats fill up, and submit.",
    ],
    rejectionTraps: [
      "Uploading an old photo WITHOUT Candidate Name & Date printed on it, or face occupying less than 3/4th of the image.",
      "Choosing wrong Optional Subject or Mains Medium in Prelims form (UPSC rarely allows changes later).",
    ],
  },
  {
    slug: "ibps-sbi-bank",
    shortName: "IBPS / SBI Bank PO & Clerk",
    officialTitle: "IBPS PO / Clerk & SBI PO / Junior Associates Recruitment",
    conductingBody: "IBPS & State Bank of India",
    officialPortal: "ibpsonline.ibps.in / sbi.co.in",
    officialPortalUrl: "https://www.ibps.in",
    aliases:
      /\b(ibps\s*po|ibps\s*clerk|sbi\s*po|sbi\s*clerk|bank\s*po|bank\s*clerk|banking\s*exam)\b|बैंक\s*पीओ|एसबीआई\s*पीओ|आईबीपीएस/i,
    eligibility: {
      education:
        "Bachelor's Degree in any discipline from a recognized university (IBPS normally requires final degree result declared on/before registration closing date; SBI PO often allows final-year appearing subject to cutoff date proof). Basic computer literacy required.",
      ageLimit: "PO: 20 to 30 years (SBI PO: 21 to 30 years) | Clerk: 20 to 28 years.",
      ageRelaxation: "OBC-NCL: +3 years | SC/ST: +5 years | PwBD: +10 years.",
      attemptsAndNationality:
        "SBI PO has a Career Attempts Cap (General/EWS: 4 Mains attempts, OBC: 7, SC/ST: No cap). IBPS PO/Clerk has no separate attempt cap within age limit.",
    },
    feeAndRefund: {
      generalObcEws: "₹850 (IBPS) / ₹750 (SBI PO — Male & Female General/OBC/EWS).",
      scStFemalePwbd: "₹175 (IBPS SC/ST/PwBD) / ₹0 (SBI SC/ST/PwBD).",
      refundOrPaymentTip: "Fee is non-refundable; keep e-receipt PDF for Prelims exam day.",
    },
    examPattern:
      "Prelims (100 Qs, 60 mins with strict 20-min sectional timers: English 30, Quant 35, Reasoning 35; -0.25 negative) → Mains (Objective + Descriptive Letter/Essay for PO) → Interview (for PO only; Clerk has no interview, only Local Language Proficiency Test).",
    requiredDocuments: [
      {
        id: "bank-photo-sign",
        label: "Passport Photo (20–50 KB) + Live Webcam Capture + Signature (10–20 KB)",
        spec: "Signature strictly in BLACK INK, NOT in capital letters!",
      },
      {
        id: "bank-thumb",
        label: "Left Thumb Impression (20–50 KB JPG)",
        spec: "Blue or black ink pad on white paper (240×240 px).",
      },
      {
        id: "bank-decl",
        label: "Handwritten Self-Declaration (50–100 KB JPG)",
        spec: "Must be written in YOUR OWN handwriting in BLACK INK in English ONLY (NOT capital letters): 'I, (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid...'",
      },
      {
        id: "bank-grad-cat",
        label: "Graduation Marksheet (% conversion) & Category Certificate",
        spec: "CGPA must be converted to exact percentage using your university's official formula.",
      },
    ],
    applicationSteps: [
      "Open ibps.in or sbi.co.in/web/careers and click 'New Registration' for your 11-digit Registration No. & Password.",
      "Upload Photo (20–50 KB), capture live webcam photo, and upload Black-Ink Signature (10–20 KB).",
      "Fill Graduation exact percentage (convert CGPA accurately) and rank Bank Preferences (for IBPS).",
      "Upload Left Thumb Impression (20–50 KB) and Black-Ink Handwritten Declaration (50–100 KB).",
      "Pay application fee online and print both the Application Form and Fee e-Receipt.",
    ],
    rejectionTraps: [
      "Writing the Handwritten Declaration or Signature in ALL CAPITAL LETTERS or BLUE ink (IBPS strictly mandates BLACK INK for signature & declaration!).",
      "Swapping the Left Thumb and Signature upload slots.",
    ],
  },
  {
    slug: "jee-main",
    shortName: "JEE Main",
    officialTitle: "Joint Entrance Examination (Main) — B.E. / B.Tech / B.Arch",
    conductingBody: "National Testing Agency (NTA)",
    officialPortal: "jeemain.nta.nic.in",
    officialPortalUrl: "https://jeemain.nta.nic.in",
    aliases: /\b(jee\s*main|jee\s*mains|iit\s*jee|nta\s*jee)\b|जेईई\s*मेन|जेईई/i,
    eligibility: {
      education:
        "Passed Class 12th (or appearing in current exam year) with Physics, Mathematics, and one of Chemistry/Biotechnology/Biology/Technical Vocational subject. Only 3 consecutive years allowed (passing Class 12 in previous 2 years or appearing this year). For NIT/IIIT/GFTI JoSAA admission: 75% aggregate in Class 12 (65% for SC/ST/PwD) OR Top 20 percentile of board.",
      ageLimit: "No age limit to appear in JEE Main.",
      ageRelaxation: "N/A (Institute-specific rules if any).",
      attemptsAndNationality:
        "Up to 2 sessions per year (January & April — best NTA percentile of both sessions counts) for max 3 consecutive years.",
    },
    feeAndRefund: {
      generalObcEws: "₹1000 (Male Gen) / ₹900 (Male EWS/OBC-NCL) / ₹800 (Female Gen/OBC/EWS).",
      scStFemalePwbd: "₹500 (SC / ST / PwD / Third Gender).",
      refundOrPaymentTip: "You can apply for Session 1 alone first and add Session 2 later, or pay for both together.",
    },
    examPattern:
      "B.E./B.Tech Paper 1: 75 Questions, 300 Marks, 180 mins (Physics 25, Chemistry 25, Mathematics 25 — each has 20 MCQs + 5 mandatory Numerical Value questions; +4 / -1).",
    requiredDocuments: [
      {
        id: "jee-id",
        label: "Aadhaar / DigiLocker / APAAR ID / Passport",
        spec: "Ensure Aadhaar name & DOB match Class 10th marksheet before registration.",
      },
      {
        id: "jee-photo",
        label: "Recent Passport Photo (80% Face Visibility, White BG)",
        spec: "JPG 10–300 KB, both ears clearly visible, no mask/spectacles glare.",
      },
      {
        id: "jee-sign",
        label: "Scanned Signature (10–50 KB JPG)",
        spec: "Running handwriting on white paper.",
      },
      {
        id: "jee-cat-pwd",
        label: "Class 10th Certificate + PwD / UDID / Category Details",
        spec: "Keep Central OBC-NCL / Gen-EWS certificate ready (issued after April 1 for JoSAA counselling).",
      },
    ],
    applicationSteps: [
      "Visit jeemain.nta.nic.in and complete Online Registration via Aadhaar / DigiLocker authentication.",
      "Fill personal, Class 10th & Class 12th school/board details and select 4 preferred exam cities.",
      "Upload recent white-background photograph (80% face) and signature JPGs.",
      "Pay NTA examination fee via UPI/NetBanking and verify 'Confirmation Page' generation.",
      "Download Confirmation Page PDF and keep 6 identical passport photos for exam day & JoSAA.",
    ],
    rejectionTraps: [
      "Assuming fee deduction = submission — your JEE form is NOT submitted until the 'Confirmation Page' with Application Number downloads!",
      "Mismatch between Aadhaar name/DOB and Class 10th board certificate.",
    ],
  },
  {
    slug: "neet-ug",
    shortName: "NEET (UG)",
    officialTitle: "National Eligibility cum Entrance Test (UG) — MBBS / BDS / AYUSH",
    conductingBody: "National Testing Agency (NTA)",
    officialPortal: "neet.nta.nic.in",
    officialPortalUrl: "https://neet.nta.nic.in",
    aliases: /\b(neet\s*ug|neet|mbbs\s*entrance|nta\s*neet)\b|नीट|नीट\s*यूजी/i,
    eligibility: {
      education:
        "Passed or appearing in Class 12th with Physics, Chemistry, Biology/Biotechnology, and English individually. Minimum PCB aggregate: 50% for General/EWS, 40% for OBC-NCL/SC/ST, 45% for Gen-PwBD.",
      ageLimit:
        "Minimum 17 years on or before December 31 of the admission year. NO upper age limit!",
      ageRelaxation: "No upper age cap for any category.",
      attemptsAndNationality: "Unlimited attempts; Indian Citizens, NRIs, OCIs, PIOs eligible.",
    },
    feeAndRefund: {
      generalObcEws: "₹1700 (General) / ₹1600 (General-EWS & OBC-NCL).",
      scStFemalePwbd: "₹1000 (SC / ST / PwBD / Third Gender).",
      refundOrPaymentTip: "Select correct Qualifying Examination Code (Code 01 for Class 12 appearing; Code 02 for droppers/12th passed).",
    },
    examPattern:
      "Pen & Paper OMR Mode: 180 compulsory MCQs (Physics 45, Chemistry 45, Biology 90 = 720 Marks; +4 / -1).",
    requiredDocuments: [
      {
        id: "neet-photos",
        label: "Passport Photo (10–200 KB) AND Postcard Size Photo 4×6 inch (10–200 KB)",
        spec: "BOTH taken on white background with Candidate Name & Date of Photo printed at bottom (80% face, ears visible).",
      },
      {
        id: "neet-fingers",
        label: "Left AND Right Hand Fingers & Thumb Impressions (10–200 KB JPG)",
        spec: "All 10 fingers + thumbs stamped clearly with blue ink on a single white sheet!",
      },
      {
        id: "neet-sign-10th",
        label: "Running Signature (4–30 KB JPG) + Class 10th Certificate PDF (50–300 KB)",
        spec: "Signature NOT in capital letters.",
      },
      {
        id: "neet-address-cat",
        label: "Present/Permanent Address Proof PDF + Category / PwBD Certificate",
        spec: "Aadhaar/Domicile/Passport PDF (50–300 KB) + Central OBC-NCL/EWS.",
      },
    ],
    applicationSteps: [
      "Register on neet.nta.nic.in using Aadhaar / APAAR ID and active personal mobile/email.",
      "Choose accurate Qualifying Code (Code 01 if appearing in 12th; Code 02 if passed 12th) and paper medium.",
      "Upload Passport Photo, 4×6 Postcard Photo (both with Name & Date), Signature, and all 10 Fingers & Thumb Impression.",
      "Upload Class 10th certificate, address proof, and category PDF.",
      "Pay fee and download Confirmation Page (save extra physical Postcard 4×6 photos for Admit Card paste!).",
    ],
    rejectionTraps: [
      "Uploading only Left Thumb instead of ALL Left + Right hand fingers & thumbs.",
      "Forgetting to print physical 4×6 inch Postcard photos from the exact same file — mandatory to paste on NEET Admit Card Proforma!",
    ],
  },
  {
    slug: "upsc-nda-cds",
    shortName: "UPSC NDA & CDS",
    officialTitle: "UPSC National Defence Academy (NDA & NA) & Combined Defence Services (CDS)",
    conductingBody: "Union Public Service Commission (UPSC)",
    officialPortal: "upsconline.nic.in",
    officialPortalUrl: "https://upsconline.nic.in",
    aliases: /\b(upsc\s*nda|\bnda\b|upsc\s*cds|\bcds\b|ima\s*ota\s*afa)\b|एनडीए|सीडीएस/i,
    eligibility: {
      education:
        "NDA: Class 12th pass/appearing (Army Wing: any stream; Air Force & Naval Wings: 12th with Physics & Mathematics mandatory). CDS: Graduation (IMA/OTA: any degree; Indian Naval Academy: Engineering degree; Air Force Academy: Degree with Physics & Maths at 10+2 OR B.E./B.Tech).",
      ageLimit:
        "NDA: Unmarried Male & Female born within UPSC's exact 16.5 to 19.5 years date window. CDS: 19–24 yrs (IMA/INA), 20–24 yrs (AFA), 19–25 yrs (OTA).",
      ageRelaxation: "No upper-age category relaxation in NDA or CDS.",
      attemptsAndNationality:
        "Unmarried status mandatory for NDA, IMA, INA, AFA. SSB 5-day Intelligence & Personality Interview + Armed Forces Medical after written exam.",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (NDA) / ₹200 (CDS — Male Gen/OBC/EWS).",
      scStFemalePwbd: "₹0 (Exempted for all Female candidates, SC, ST, and Wards of JCOs/NCOs/ORs).",
      refundOrPaymentTip: "Apply early on upsconline.nic.in before preferred exam city capacity freezes.",
    },
    examPattern:
      "NDA Written (Maths 300M + GAT 600M = 900M + SSB 900M; -1/3 negative) | CDS Written (English 100M, GK 100M, Elementary Maths 100M for IMA/INA/AFA; OTA has English + GK = 200M).",
    requiredDocuments: [
      {
        id: "def-otr-id",
        label: "UPSC OTR + Original Photo ID PDF (20–300 KB)",
        spec: "Aadhaar / School ID / Passport / Voter ID PDF.",
      },
      {
        id: "def-photo",
        label: "Recent Photo (<10 days old) WITH Name & Date Printed",
        spec: "Face must cover 3/4th of frame, JPG 20–300 KB (350–1000 px).",
      },
      {
        id: "def-sign-edu",
        label: "Scanned Signature (20–300 KB) + 10th / 12th / Degree Details",
        spec: "Black ink signature on white paper.",
      },
    ],
    applicationSteps: [
      "Complete OTR on upsconline.nic.in.",
      "Prepare recent photograph with Full Name & Date of Photo printed at bottom.",
      "Select Wing/Academy preference order (Army, Navy, Air Force / IMA, INA, AFA, OTA).",
      "Upload Photo, Signature, and Photo ID PDF (20–300 KB).",
      "Pay ₹100/₹200 (if applicable) and pick exam city.",
    ],
    rejectionTraps: [
      "Uploading photograph without printed Candidate Name & Photo Date or face smaller than 3/4th frame.",
      "Selecting Air Force/Navy wing in NDA without having Physics & Mathematics in Class 12.",
    ],
  },
  {
    slug: "ssc-mts",
    shortName: "SSC MTS & Havaldar",
    officialTitle: "SSC Multi-Tasking (Non-Technical) Staff & Havaldar (CBIC & CBN)",
    conductingBody: "Staff Selection Commission (SSC)",
    officialPortal: "ssc.gov.in",
    officialPortalUrl: "https://ssc.gov.in",
    aliases: /\b(ssc\s*mts|\bmts\b|havaldar\s*cbic)\b|एसएससी\s*एमटीएस|एमटीएस/i,
    eligibility: {
      education: "Class 10th (Matriculation) pass from a recognized Board on or before crucial cutoff date.",
      ageLimit: "18–25 years (MTS & Havaldar CBN) | 18–27 years (Havaldar CBIC & select MTS posts).",
      ageRelaxation: "OBC-NCL: +3 years | SC/ST: +5 years | PwBD: +10 to +15 years.",
      attemptsAndNationality:
        "Havaldar posts additionally require Physical Efficiency Test (Walking: Male 1600m in 15 mins; Female 1 km in 20 mins) & Height/Chest standards.",
    },
    feeAndRefund: {
      generalObcEws: "₹100 (Male Gen/OBC/EWS).",
      scStFemalePwbd: "₹0 (Exempted for all Women, SC, ST, PwBD, ExSM).",
      refundOrPaymentTip: "Session-I has NO negative marking; Session-II (GA + English) carries -1 negative mark and decides final merit!",
    },
    examPattern:
      "Single-day CBT in 13 Regional Languages: Session-I (Maths 20Q + Reasoning 20Q, 45m, NO negative marking) + Session-II (GA 25Q + English 25Q = 150 Marks, 45m, +3 / -1 merit-deciding).",
    requiredDocuments: [
      {
        id: "mts-otr-10th",
        label: "ssc.gov.in OTR + Class 10th Marksheet",
        spec: "Exact 10th roll number & passing date.",
      },
      {
        id: "mts-livephoto-sign",
        label: "Live Webcam / mySSC Photo + Signature (10–20 KB)",
        spec: "No spectacles/cap in live photo; clear horizontal signature.",
      },
      {
        id: "mts-cat",
        label: "Central OBC-NCL / EWS / SC / ST Certificate",
        spec: "Central list format.",
        categoryNote: "If Applicable",
      },
    ],
    applicationSteps: [
      "Log in to ssc.gov.in using OTR ID.",
      "Choose CBT regional language and 3 exam centres.",
      "Fill State/Post Preference codes carefully (enter 'X' only after all desired states!).",
      "Capture Live Photo (no glasses) & upload signature (10–20 KB).",
      "Pay ₹100 (if applicable) and download Application PDF.",
    ],
    rejectionTraps: [
      "Wearing glasses in SSC Live Photo capture.",
      "Filling only 1–2 State Preferences instead of ranking all acceptable states.",
    ],
  },
  {
    slug: "rrb-alp-tech",
    shortName: "RRB ALP & Technician",
    officialTitle: "Railway Recruitment Board — Assistant Loco Pilot (ALP) & Technician",
    conductingBody: "Railway Recruitment Boards (RRB)",
    officialPortal: "rrbapply.gov.in",
    officialPortalUrl: "https://www.rrbapply.gov.in",
    aliases: /\b(rrb\s*alp|assistant\s*loco\s*pilot|rrb\s*technician|loco\s*pilot)\b|लोको\s*पायलट|एएलपी/i,
    eligibility: {
      education:
        "ALP: 10th + ITI (NCVT/SCVT in specified trades) OR 10th + Act Apprenticeship OR 3-year Engineering Diploma / B.E./B.Tech (Electrical, Mechanical, Electronics, Automobile). Technician Gr-III: 10th + ITI (or 10+2 Physics & Maths for S&T); Technician Gr-I Signal: B.Sc (Physics/Electronics/CS/IT) or 3-yr Diploma/B.Tech.",
      ageLimit: "ALP: 18–30 years | Technician: 18–33 years (Gr-III) & 18–36 years (Gr-I Signal), subject to active CEN relaxation.",
      ageRelaxation: "OBC-NCL: +3 years | SC/ST: +5 years.",
      attemptsAndNationality:
        "STRICT A-1 Medical Vision Standard mandatory for ALP (6/6 vision WITHOUT glasses & NO Lasik surgery allowed!).",
    },
    feeAndRefund: {
      generalObcEws: "₹500 (₹400 refunded after appearing in CBT-1).",
      scStFemalePwbd: "₹250 (Full ₹250 refunded after appearing in CBT-1).",
      refundOrPaymentTip: "Enter YOUR personal bank account & IFSC for the ₹400/₹250 CBT-1 refund.",
    },
    examPattern:
      "ALP: CBT-1 (75Q, 60m) → CBT-2 (Part A 100Q merit + Part B 75Q Trade qualifying) → CBAT Psycho Test (no negative) → DV & A-1 Medical.",
    requiredDocuments: [
      {
        id: "alp-aadhaar-10th",
        label: "Aadhaar Card + Class 10th Marksheet",
        spec: "For rrbapply.gov.in e-KYC & DOB proof.",
      },
      {
        id: "alp-iti-deg",
        label: "ITI (NCVT/SCVT) / NAC / Diploma / B.Tech Certificate",
        spec: "Final result dated on or before CEN closing date.",
      },
      {
        id: "alp-photo-sign-bank",
        label: "White-BG Photo (30–70 KB), Running Signature & Bank IFSC",
        spec: "No glasses/cap; personal bank details for fee refund.",
      },
    ],
    applicationSteps: [
      "Create/login to rrbapply.gov.in One-Time Account with Aadhaar OTP.",
      "Select ONE Regional RRB and verify A-1 vision eligibility (no spectacles/Lasik for ALP).",
      "Enter 10th + ITI/Diploma/Engineering trade details and CBT-2 Part-B exam trade.",
      "Upload photo & running signature (30–70 KB) and enter personal bank account for refund.",
      "Pay ₹500/₹250 and download application PDF.",
    ],
    rejectionTraps: [
      "Applying for ALP despite wearing spectacles or having Lasik eye surgery (disqualified in A-1 Railway Medical).",
      "ALL-CAPS signature or cyber-cafe bank account in refund slot.",
    ],
  },
  {
    slug: "cuet-ctet",
    shortName: "CUET (UG) & CTET",
    officialTitle: "NTA CUET (UG) University Entrance & CBSE Central Teacher Eligibility Test (CTET)",
    conductingBody: "NTA (exams.nta.ac.in/CUET-UG) & CBSE (ctet.nic.in)",
    officialPortal: "cuet.nta.nic.in / ctet.nic.in",
    officialPortalUrl: "https://exams.nta.ac.in",
    aliases: /\b(cuet\s*ug|\bcuet\b|ctet|teacher\s*eligibility)\b|सीयूईटी|सीटीईटी/i,
    eligibility: {
      education:
        "CUET (UG): Class 12th passed or appearing (check target university's exact Domain + Language + General Test subject mapping!). CTET: Paper-I (Class 1–5): 12th + D.El.Ed / B.El.Ed (passed or appearing); Paper-II (Class 6–8): Graduation/12th + B.Ed / D.El.Ed / B.A.B.Ed (passed or appearing).",
      ageLimit: "No upper age limit for either CUET (UG) or CTET.",
      ageRelaxation: "CTET Qualifying Cutoff: 60% (90/150) for General; 55% (82/150) typically relaxed for OBC/SC/ST/PwD. CTET certificate validity is LIFETIME.",
      attemptsAndNationality: "Unlimited attempts; NO negative marking in CTET (0 negative)!",
    },
    feeAndRefund: {
      generalObcEws: "CTET: ₹1000 (1 Paper) / ₹1200 (Both Papers) | CUET UG: ~₹1000 up to 3 subjects.",
      scStFemalePwbd: "CTET: ₹500 (1 Paper) / ₹600 (Both) for SC/ST/Diff-Abled.",
      refundOrPaymentTip: "In CUET UG, always add DU/BHU/JNU's required Language + General Test + Class 12 Domain subjects — missing 1 mandatory domain disqualifies you in CSAS counselling!",
    },
    examPattern:
      "CUET UG: CBT (+5 / -1 negative marking) | CTET: Offline OMR 150 MCQs, 150 Marks, 150 mins (+1 / 0 NO negative marking).",
    requiredDocuments: [
      {
        id: "cc-id",
        label: "Aadhaar / DigiLocker + Class 10th / 12th / B.Ed-D.El.Ed Details",
        spec: "Exact name/DOB match with 10th certificate.",
      },
      {
        id: "cc-photo-sign",
        label: "Passport Photo (10–200 KB White BG) & Signature (4–30 KB)",
        spec: "80% face visibility, JPG format.",
      },
      {
        id: "cc-cat",
        label: "Category / PwBD Certificate PDF (if applicable)",
        spec: "50–300 KB PDF.",
      },
    ],
    applicationSteps: [
      "Visit official portal (cuet.nta.nic.in or ctet.nic.in) and complete New Registration.",
      "Select exact Subject Combination (for CUET) or Paper-I / Paper-II & Language-I / Language-II (for CTET).",
      "Choose 4 preferred exam cities.",
      "Upload white-background photo and running signature JPGs.",
      "Pay fee online and download the Confirmation Page PDF.",
    ],
    rejectionTraps: [
      "In CUET UG: Not selecting General Test or Language required by Delhi University / BHU.",
      "In CTET: Confusing Language-I vs Language-II booklet sections on the OMR sheet in the exam hall.",
    ],
  },
  {
    slug: "up-police-upprpb",
    shortName: "UP Police Constable & UP SI",
    officialTitle:
      "Uttar Pradesh Police Recruitment & Promotion Board (UPPRPB) — Civil Police Constable & Sub-Inspector",
    conductingBody: "UPPRPB, Lucknow (Govt. of Uttar Pradesh)",
    officialPortal: "uppbpb.gov.in",
    officialPortalUrl: "https://uppbpb.gov.in",
    aliases:
      /\b(up\s*police|upprpb|uppbpb|up\s*constable|up\s*si|daroga\s*bharti|uttar\s*pradesh\s*police)\b|यूपी\s*पुलिस|उत्तर\s*प्रदेश\s*पुलिस|यूपी\s*दरोगा|सिपाही\s*भर्ती/i,
    eligibility: {
      education:
        "UP Police Constable: Class 12th (Intermediate / 10+2) passed from a recognized board on or before form closing date. UP Police SI (Sub-Inspector): Bachelor's Degree (Graduation) in any stream from a recognized university (appearing candidates are NOT eligible). Preferential (0 extra marks, tie-breaker only): DOEACC/NIELIT 'O' Level, Territorial Army 2 yrs, or NCC 'B' Certificate.",
      ageLimit:
        "Constable: Male 18–22 years, Female 18–25 years (plus special cycle relaxation when notified by UP Govt). Sub-Inspector (SI): 21–28 years.",
      ageRelaxation:
        "STRICTLY FOR UTTAR PRADESH DOMICILE ONLY: OBC / SC / ST of UP: +5 years (requires valid UP Niwas Praman Patra + UP Jati Praman Patra). Out-of-state candidates compete in Unreserved (General / UR) with 0 age/cutoff relaxation.",
      attemptsAndNationality:
        "Indian Citizen; unlimited attempts within age limit. Physical Standards (PST/PET): Male Gen/OBC/SC Height ≥ 168 cm (ST ≥ 160 cm), Running 4.8 km in 25 mins (SI: 28 mins); Female Gen/OBC/SC Height ≥ 152 cm (ST ≥ 147 cm), Running 2.4 km in 14 mins (SI: 16 mins).",
    },
    feeAndRefund: {
      generalObcEws: "₹400 (Constable & SI standard UPPRPB application fee; check active notification for category concessions).",
      scStFemalePwbd: "₹400 (or category-specific fee per active UPPRPB vigyapti; non-refundable once submitted).",
      refundOrPaymentTip:
        "Complete UPPRPB One-Time Registration (OTR) & DigiLocker document linking BEFORE paying fee, and wait 24–48 hrs before double-paying if UPI status shows pending.",
    },
    examPattern:
      "Constable: 150 Qs, 300 Marks, 120 mins (+2 / -0.5 negative marking: General Knowledge 38, General Hindi 37, Numerical & Mental Ability 38, Reasoning/IQ 37) → DV/PST → PET. UP SI: 160 Qs, 400 Marks, 120 mins (General Hindi, Basic Law/Constitution & GK, Numerical Ability, Mental Aptitude/Reasoning — 40 Qs each; qualifying minimums apply).",
    requiredDocuments: [
      {
        id: "upp-10-12",
        label: "Class 10th & 12th Marksheet / Certificate (+ Graduation for SI)",
        spec: "Must be issued on or before application closing date; upload via DigiLocker link or 20–100 KB PDF/JPG.",
      },
      {
        id: "upp-domicile",
        label: "UP Domicile Certificate (निवास प्रमाण पत्र — Niwas Praman Patra)",
        spec: "Issued by UP Tehsildar/SDM (e-District UP verifiable); mandatory to claim UP OBC/SC/ST/EWS reservation & +5 yr age relaxation.",
        categoryNote: "UP Reserved Categories",
      },
      {
        id: "upp-caste",
        label: "UP OBC / SC / ST / EWS Certificate (जाति / EWS प्रमाण पत्र)",
        spec: "UP State Govt format! For UP OBC & EWS, check exact issue-date window specified in the active UPPRPB notification (typically current financial year after 1 April).",
        categoryNote: "UP Reserved Categories",
      },
      {
        id: "upp-photo-sign",
        label: "Color Passport Photo (20–50 KB White/Light Grey BG) & Black-Ink Signature (5–20 KB)",
        spec: "Both ears visible, mouth closed, no dark glasses/cap; running-hand signature on white paper.",
      },
      {
        id: "upp-aadhaar",
        label: "Aadhaar Card (Mobile Linked for OTP & Biometric e-KYC)",
        spec: "Name and Date of Birth must match Class 10th High School certificate 100%.",
      },
    ],
    applicationSteps: [
      "Visit official portal uppbpb.gov.in and complete One-Time Registration (OTR) with Aadhaar & 10th certificate details.",
      "Open the active Constable / SI Recruitment link and fetch 10th, 12th, Domicile & Caste certificates via DigiLocker (or manual scan upload).",
      "Enter exact certificate numbers, issuing authority (Tehsildar/SDM), and issue dates for UP Niwas & Caste/EWS.",
      "Upload white-background photo (20–50 KB) and black-ink signature (5–20 KB).",
      "Pay ₹400 via UPI/NetBanking and save final submitted Application Printout PDF.",
    ],
    rejectionTraps: [
      "Uploading an old UP OBC or EWS certificate issued outside the financial-year cutoff window specified in the UPPRPB vigyapti (converts you to General/UR or disqualifies you if over UR age!).",
      "Uploading a Central Govt OBC certificate instead of the Uttar Pradesh State Govt OBC format for UP state reservation.",
      "Mismatch in spelling of Candidate/Father name between Aadhaar and UP Board / CBSE 10th marksheet.",
    ],
  },
  {
    slug: "uppsc-upsssc",
    shortName: "UPPSC (PCS / RO-ARO) & UPSSSC (PET / Lekhpal)",
    officialTitle:
      "Uttar Pradesh Public Service Commission (PCS, RO/ARO) & UPSSSC (PET, Rajasva Lekhpal, Junior Assistant)",
    conductingBody: "UPPSC, Prayagraj (uppsc.up.nic.in) & UPSSSC, Lucknow (upsssc.gov.in)",
    officialPortal: "uppsc.up.nic.in / upsssc.gov.in",
    officialPortalUrl: "https://uppsc.up.nic.in",
    aliases:
      /\b(uppsc|up\s*pcs|ro\s*aro|ro\/aro|upsssc|\bpet\s*exam\b|upsssc\s*pet|up\s*lekhpal|rajasva\s*lekhpal|vdo\s*exam)\b|यूपीपीएससी|पीसीएस|आरओ\s*एआरओ|यूपीएसएसएससी|लेखपाल/i,
    eligibility: {
      education:
        "UPPSC PCS & RO/ARO: Bachelor's Degree from a recognized university (ARO also requires 'O' Level / recognized Computer Diploma + 25 WPM Hindi typing). UPSSSC PET: Minimum Class 10th (High School) pass (12th / Graduation + NIELIT CCC required for downstream Mains like Junior Assistant / VDO / Lekhpal per post rules).",
      ageLimit:
        "UPPSC PCS & RO/ARO: 21 to 40 years | UPSSSC PET & Lekhpal: 18 to 40 years.",
      ageRelaxation:
        "UP Domicile OBC / SC / ST / Skilled Players / State Govt Employees: +5 years (up to 45 years) | PwBD of UP: +15 years (up to 55 years).",
      attemptsAndNationality:
        "Indian Citizen; no fixed cap on attempts up to maximum age limit (40 yrs UR, 45 yrs UP reserved).",
    },
    feeAndRefund: {
      generalObcEws: "UPPSC Prelims: ₹125 (UR/OBC/EWS) | UPSSSC PET: ₹185 (UR/OBC).",
      scStFemalePwbd: "UPPSC Prelims: ₹65 (SC/ST of UP), ₹25 (PwBD) | UPSSSC PET: ₹95 (SC/ST), ₹25 (PwBD).",
      refundOrPaymentTip:
        "MANDATORY FOR UPPSC: Generate your UPPSC OTR Number on otr.pariksha.nic.in at least 72 hours before applying — you CANNOT submit PCS or RO/ARO forms without a verified OTR number!",
    },
    examPattern:
      "UPPSC PCS Prelims: GS Paper-I (150 Qs, 200 Marks, -1/3 negative; decides merit) + CSAT Paper-II (100 Qs, 200 Marks, 33% qualifying) → Mains → Interview. RO/ARO Prelims: GS (140 Qs) + General Hindi (60 Qs) = 200 Marks (-1/3 negative) → Mains (no interview!). UPSSSC PET: 100 Qs, 100 Marks, 120 mins (-1/4 negative; score valid 3 years / per latest UPSSSC rule for Mains shortlisting).",
    requiredDocuments: [
      {
        id: "up-otr",
        label: "Verified UPPSC OTR Number (otr.pariksha.nic.in)",
        spec: "Mandatory prerequisite for all UPPSC exams (PCS, RO/ARO, BEO, LT Grade).",
      },
      {
        id: "up-acad",
        label: "10th, 12th & Graduation Marksheets (+ NIELIT 'O' Level / CCC if applicable)",
        spec: "Keep NIELIT CCC / 'O' Level certificate dated on or before form closing date for ARO, VDO & Junior Assistant.",
      },
      {
        id: "up-niwas-jati",
        label: "UP Domicile (निवास) & UP Category / EWS Certificate (e-District Verified)",
        spec: "Required for UP state vertical/horizontal reservation (including UP Female 20% horizontal quota rules).",
        categoryNote: "UP Domicile Candidates",
      },
      {
        id: "up-photo",
        label: "Composite Photo + Running Signature Image (UPPSC OTR Spec, ~35–50 KB)",
        spec: "Clear light background photo with signature directly below per OTR template.",
      },
    ],
    applicationSteps: [
      "For UPPSC: Complete One-Time Registration (OTR) at otr.pariksha.nic.in and wait for OTR number generation.",
      "Log in at uppsc.up.nic.in (or upsssc.gov.in for PET/Mains), authenticate via OTR / PET Registration Number + OTP.",
      "Verify educational & UP domicile/category details and check special post qualifications ('O' Level / CCC).",
      "Pay ₹125/₹185 online via SBI MOPS / UPI and download final Application Form PDF.",
    ],
    rejectionTraps: [
      "Waiting until the last day to register UPPSC OTR — OTR server verification can take 24–72 hours under heavy load.",
      "Ticking 'Yes' for 'O' Level in ARO without holding a recognized 'O' Level / equivalent Government-notified computer qualification dated before form closing.",
      "Missing UPSSSC PET Exam — almost all Group-C UP jobs (Lekhpal, Junior Assistant, VDO, Cane Supervisor) shortlist strictly from valid PET percentiles.",
    ],
  },
];

export function resolveExamDossierFromText(
  text: string,
  fallbackExamName?: string
): {
  dossier: OfficialExamDossier | null;
  explicitlyMentionedInText: boolean;
} {
  const clean = (text || "").trim();
  for (const d of OFFICIAL_EXAM_DOSSIERS) {
    if (d.aliases.test(clean)) {
      return { dossier: d, explicitlyMentionedInText: true };
    }
  }
  if (fallbackExamName) {
    for (const d of OFFICIAL_EXAM_DOSSIERS) {
      if (d.aliases.test(fallbackExamName)) {
        return { dossier: d, explicitlyMentionedInText: false };
      }
    }
  }
  return { dossier: null, explicitlyMentionedInText: false };
}

/**
 * Deterministic check for pure subject/academic problem-solving doubts
 * so Exam Guide stays 100% strictly scoped to official exam rules, eligibility,
 * documents, notifications, and application workflows.
 */
export function detectAcademicSubjectDoubt(message: string): boolean {
  const m = (message || "").trim();
  if (!m) return false;

  // If the message clearly asks about exam eligibility, age, documents, form, fee, pattern, syllabus, dates, admit card, result, cutoff, state domicile, or career exam choice -> NOT an academic doubt!
  if (
    /\b(eligib|age\s*limit|relaxation|document|certificate|obc|ews|sc\/st|caste|domicile|state\s*quota|other\s*state|delhi|uttar\s*pradesh|\bup\b|bihar|rajasthan|haryana|photo|signature|thumb|fee|refund|form|apply|application|registration|otr|portal|notification|notice|admit\s*card|result|cutoff|cut-off|vacancy|vacancies|selection\s*chance|success\s*rate|which\s*exam|best\s*exam|target\s*exam|post|salary|medical|physical|pst|pet|pattern|negative\s*mark|syllabus|exam\s*date)\b|पात्रता|योग्यता|उम्र|आयु|डॉक्यूमेंट|दस्तावेज|प्रमाण\s*पत्र|जाति|निवास|डोमिसाइल|दिल्ली|यूपी|बिहार|ओबीसी|फोटो|हस्ताक्षर|सिग्नेचर|फीस|रिफंड|फॉर्म|आवेदन|रजिस्ट्रेशन|अप्लाई|नोटिफिकेशन|एडमिट\s*कार्ड|रिजल्ट|कटऑफ|वैकेंसी|चांस|कौन\s*सा\s*एग्जाम|पोस्ट|सैलरी|सिलेबस|पैटर्न/i.test(
      m
    )
  ) {
    return false;
  }

  // Detect math equations, formulas, numerical word problems, or academic chapter concept requests
  const hasMathEquation =
    /[=+\-*/^]{2,}|\b(sin|cos|tan|cot|sec|cosec|log|lim|integral|derivative|matrix|determinant|triangle|circle|radius|chord|hypotenuse|quadratic|polynomial)\b|√|∫|∑|\d+\s*[+\-*/=]\s*\d+/i.test(
      m
    );

  const hasAcademicProblemKeywords =
    /\b(solve\s+this|find\s+the\s+value|calculate|derivation|compound\s+interest|simple\s+interest|profit\s+and\s+loss|cost\s+price|selling\s+price|time\s+and\s+work|train\s+crosses|boat\s+and\s+stream|ohm'?s\s+law|newton'?s\s+(?:first\s+|second\s+|third\s+)?law|thermodynamics|molarity|oxidation|photosynthesis|mitosis|syllogism|blood\s+relation|coding\s+decoding|synonym|antonym|active\s+passive)\b|सवाल\s+हल|मान\s+ज्ञात|चक्रवृद्धि\s+ब्याज|साधारण\s+ब्याज|लाभ\s+और\s+हानि|समय\s+और\s+कार्य|ओम\s+का\s+नियम|न्यूटन\s+का\s+नियम|प्रकाश\s+संश्लेषण/i.test(
      m
    );

  return hasMathEquation || hasAcademicProblemKeywords;
}

// ============================================================================
// PERSONALIZED STATE / DOMICILE, VACANCY BENCHMARK & SYLLABUS-OVERLAP ADVISOR
// ============================================================================

export const CAREER_ADVISOR_INTENT_REGEX =
  /\b(which\s+exam\s+(?:should|can)\s+i|best\s+exam\s+for\s+me|other\s+exam|backup\s+exam|alternative\s+exam|state\s+quota|other\s+state|domicile|selection\s+(?:chance|ratio|percentage|rate)|success\s+(?:rate|percentage|ratio)|vacancy\s+(?:low|kam|less|ratio|comparison)|from\s+(?:delhi|up|uttar\s+pradesh|bihar|rajasthan|mp|madhya\s+pradesh|haryana|maharashtra|bengal|tamil\s+nadu|gujarat|punjab)|delhi\s+(?:se|ka|wale|candidate)|up\s+(?:se|ka|wale)|bihar\s+(?:se|ka|wale)|kaunsa\s+exam\s+target)\b|कौन[\s-]*सा\s+एग्जाम|किस\s+परीक्षा\s+की\s+तैयारी|दिल्ली\s+से|दिल्ली\s+वालों|यूपी\s+से|बिहार\s+से|दूसरे\s+राज्य|अन्य\s+राज्य|वैकेंसी\s+कम|सिलेक्शन\s+चांस|सक्सेस\s+परसेंटेज/i;

export interface RecommendedOverlapExam {
  examName: string;
  syllabusOverlapPct: number;
  typicalCycleVacancies: string;
  seatToApplicantRatio: string;
  whyFitForStudent: string;
  libraryUrl: string;
  examGuideUrl: string;
}

export interface StateCareerExamAdvice {
  studentState: string;
  targetExam: string;
  domicileQuotaRule: string;
  targetVacancyBenchmark: string;
  competitionRatioNote: string;
  recommendedExams: RecommendedOverlapExam[];
}

const STATE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Delhi (NCT)", regex: /\b(delhi|new\s*delhi|ncr|dilli)\b|दिल्ली/i },
  {
    label: "Uttar Pradesh",
    regex: /\b(uttar\s*pradesh|\bu\.?p\.?\s*(?:se|ka|wale|state|domicile)|lucknow|prayagraj|kanpur|varanasi|gorakhpur|noida)\b|उत्तर\s*प्रदेश|यूपी/i,
  },
  { label: "Bihar", regex: /\b(bihar|patna|gaya|muzaffarpur)\b|बिहार/i },
  { label: "Rajasthan", regex: /\b(rajasthan|jaipur|kota|jodhpur)\b|राजस्थान/i },
  { label: "Haryana", regex: /\b(haryana|gurugram|rohtak|hisar)\b|हरियाणा/i },
  {
    label: "Madhya Pradesh",
    regex: /\b(madhya\s*pradesh|bhopal|indore|gwalior)\b|मध्य\s*प्रदेश/i,
  },
  {
    label: "Maharashtra",
    regex: /\b(maharashtra|mumbai|pune|nagpur)\b|महाराष्ट्र/i,
  },
  {
    label: "West Bengal",
    regex: /\b(west\s*bengal|kolkata|bengal)\b|पश्चिम\s*बंगाल|বাংলা/i,
  },
  {
    label: "Tamil Nadu",
    regex: /\b(tamil\s*nadu|chennai)\b|तमिलनाडु|தமிழ்நாடு/i,
  },
];

export function detectStudentStateFromText(
  text: string,
  fallbackState?: string | null
): string {
  const clean = (text || "").trim();
  for (const s of STATE_PATTERNS) {
    if (s.regex.test(clean)) return s.label;
  }
  if (fallbackState && fallbackState.trim()) {
    for (const s of STATE_PATTERNS) {
      if (s.regex.test(fallbackState)) return s.label;
    }
    return fallbackState.trim();
  }
  return "All-India (General / Central Pool)";
}

export function buildStateAndCareerExamAdvice(params: {
  rawMessage: string;
  targetExam: string;
  savedUserState?: string | null;
}): StateCareerExamAdvice {
  const studentState = detectStudentStateFromText(
    params.rawMessage,
    params.savedUserState
  );
  const examLower = `${params.targetExam} ${params.rawMessage}`.toLowerCase();
  const isDelhi = studentState.startsWith("Delhi");
  const isUP = studentState === "Uttar Pradesh";
  const isUpStateExam =
    /\b(up\s*police|upprpb|upsssc|uppsc|lekhpal|ro\/aro)\b|यूपी\s*पुलिस/i.test(
      examLower
    );
  const isSscGd = /\b(ssc\s*gd|gd\s*constable)\b/i.test(examLower);
  const isRailway = /\b(rrb|railway|ntpc|group\s*d|alp)\b/i.test(examLower);
  const isBanking = /\b(ibps|sbi|bank|rbi)\b/i.test(examLower);

  let domicileQuotaRule =
    "Central All-India Merit Rule: SSC (CGL/CHSL/CPO/MTS), RRB Railways, and UPSC allocate seats on All-India / Regional Zone merit — Central OBC-NCL, EWS, SC, and ST certificates are valid regardless of your home state.";
  if (isUpStateExam && !isUP) {
    domicileQuotaRule = `Cross-State Domicile Alert (${studentState} → UP State Exam): Non-UP domicile candidates ARE eligible for UP Police / UPPSC / UPSSSC, but compete strictly in Unreserved (General / UR) seats without UP category age or cutoff relaxation.`;
  } else if (isUpStateExam && isUP) {
    domicileQuotaRule =
      "UP Domicile Advantage: With a valid UP Niwas Praman Patra + UP Caste/EWS certificate, you qualify for full Uttar Pradesh horizontal & vertical category reservation and +5 yr age relaxation.";
  } else if (isSscGd && isDelhi) {
    domicileQuotaRule =
      "State/UT Vacancy Quota Alert (Delhi NCT in SSC GD): SSC GD allots vacancies State/UT-wise by domicile — Delhi UT typically has a much smaller state seat quota and higher cutoff than large states; pairing All-India merit exams dramatically improves seat volume.";
  } else if (isDelhi) {
    domicileQuotaRule =
      "Delhi (NCT) Strategic Advantage: Prioritize All-India Open Merit & Delhi-cadre exams (SSC CGL/CHSL, SSC CPO Delhi Police SI, RRB Northern Railway Zone, DSSSB) where seats are not restricted by small UT population quotas.";
  }

  const targetVacancyBenchmark = isUpStateExam
    ? "UP Police Constable: ~60,244 seats (~48L applicants) | UP SI: ~9,534 seats (~12–15L applicants)"
    : isSscGd
    ? "SSC GD Constable: ~26,000–46,000 seats (~45–50L applicants; allotted State/UT-wise)"
    : isRailway
    ? "RRB NTPC (Grad + UG): ~11,558 seats (~1.2 Cr applicants) | RRB Group D: ~32,438+ seats"
    : isBanking
    ? "IBPS + SBI Clerk & PO Combined: ~18,000–24,000 annual seats (~18–25L active test-takers)"
    : "SSC CGL: ~14,582–17,727 seats (~30–34L applicants) | SSC CHSL: ~3,700+ seats";

  const competitionRatioNote = isUpStateExam
    ? "Historical Seat-to-Applicant Ratio: ~1.25% (Constable) / ~0.75% (SI) — high volume, rewards Hindi + Reasoning accuracy."
    : isBanking
    ? "Historical Seat-to-Applicant Ratio: ~1.0%–1.4% (among the best conversion ratios in India due to fast 6-month annual IBPS/SBI cycles!)."
    : isRailway
    ? "Historical Seat-to-Applicant Ratio: ~0.25%–0.5% overall (~40–55% actual CBT attendance; ₹400/₹250 fee refunded on appearing!)."
    : "Historical Seat-to-Applicant Ratio: ~0.5%–0.8% raw (~1.1%–1.5% among actual Tier-1 attendees) — 85%+ syllabus overlaps across 4 parallel exams.";

  const recommendedExams: RecommendedOverlapExam[] = isDelhi
    ? [
        {
          examName: "SSC CPO (Paper 1)",
          syllabusOverlapPct: 88,
          typicalCycleVacancies: "~4,187 All-India & Delhi Police SI Posts",
          seatToApplicantRatio: "~0.55% (~7.5L applicants — 4x fewer than CGL!)",
          whyFitForStudent:
            "Direct Delhi Police Sub-Inspector home-city posting on All-India open merit (no small Delhi UT quota cap) using your exact SSC Quant, Reasoning, GK & English prep.",
          libraryUrl: "/library?exam=SSC%20CPO%20(Paper%201)",
          examGuideUrl: "/exam-guide?q=SSC%20CPO%20Delhi%20Police%20SI%20eligibility%20and%20documents",
        },
        {
          examName: "RRB NTPC Graduate (CBT 1)",
          syllabusOverlapPct: 82,
          typicalCycleVacancies: "~11,558 Posts (Northern Railway — Delhi Zone high seat share)",
          seatToApplicantRatio: "~0.45% effective attendee ratio • ₹400 fee refunded",
          whyFitForStudent:
            "Northern Railway (New Delhi HQ) consistently carries one of the largest regional RRB vacancy pools, with ZERO English section — pure Maths, Reasoning & GA.",
          libraryUrl: "/library?exam=RRB%20NTPC%20Graduate%20(CBT%201)",
          examGuideUrl: "/exam-guide?q=RRB%20NTPC%20eligibility%20fee%20refund%20and%20documents",
        },
        {
          examName: "SBI Clerk (Prelims)",
          syllabusOverlapPct: 76,
          typicalCycleVacancies: "~8,770–13,700 Bank Clerk Posts (+ IBPS Clerk ~6,000+)",
          seatToApplicantRatio: "~1.1%–1.4% (Fastest 6-month selection cycle)",
          whyFitForStudent:
            "Delhi/NCR circle carries strong clerical vacancies with no interview round and 2x better applicant-to-seat ratio than mass 50-lakh exams.",
          libraryUrl: "/library?exam=SBI%20Clerk%20(Prelims)",
          examGuideUrl: "/exam-guide?q=SBI%20Clerk%20and%20IBPS%20eligibility%20and%20documents",
        },
      ]
    : isUP
    ? [
        {
          examName: "SSC GD Constable",
          syllabusOverlapPct: 86,
          typicalCycleVacancies: "~26,000–46,000 Posts (Uttar Pradesh gets #1 highest state quota)",
          seatToApplicantRatio: "~0.9%–1.1% in UP Domicile Pool",
          whyFitForStudent:
            "Uttar Pradesh carries the single largest state-domicile vacancy allocation in SSC GD, matching UP Police Maths, Reasoning, GK & General Hindi.",
          libraryUrl: "/library?exam=SSC%20GD%20Constable",
          examGuideUrl: "/exam-guide?q=UP%20Police%20and%20SSC%20GD%20eligibility%20and%20documents",
        },
        {
          examName: "RRB NTPC Undergraduate (CBT 1)",
          syllabusOverlapPct: 84,
          typicalCycleVacancies: "~11,558 Grad/UG Posts (RRB Prayagraj & Gorakhpur Zones)",
          seatToApplicantRatio: "~0.5% effective attendee ratio • ₹400/₹250 refunded",
          whyFitForStudent:
            "Prayagraj & Gorakhpur RRBs offer major UP-region railway seats using the exact same Arithmetic, Reasoning & General Awareness syllabus.",
          libraryUrl: "/library?exam=RRB%20NTPC%20Undergraduate%20(CBT%201)",
          examGuideUrl: "/exam-guide?q=RRB%20NTPC%20eligibility%20and%20documents",
        },
        {
          examName: "SSC CHSL (Tier 1)",
          syllabusOverlapPct: 92,
          typicalCycleVacancies: "~3,712 Central Secretariat & Postal Posts",
          seatToApplicantRatio: "~0.45% • 92% identical to SSC CGL/MTS",
          whyFitForStudent:
            "Almost zero extra syllabus effort alongside SSC CGL/MTS or UP exams, doubling central ministry attempts every year.",
          libraryUrl: "/library?exam=SSC%20CHSL%20(Tier%201)",
          examGuideUrl: "/exam-guide?q=SSC%20CHSL%20eligibility%20and%20documents",
        },
      ]
    : [
        {
          examName: "SSC CHSL (Tier 1)",
          syllabusOverlapPct: 92,
          typicalCycleVacancies: "~3,712 All-India Central Posts",
          seatToApplicantRatio: "~0.5% • 92% shared syllabus with SSC CGL",
          whyFitForStudent:
            "All-India open merit with identical TCS iON Quant, Reasoning, English & GK pattern — zero extra subjects needed.",
          libraryUrl: "/library?exam=SSC%20CHSL%20(Tier%201)",
          examGuideUrl: "/exam-guide?q=SSC%20CHSL%20eligibility%20and%20documents",
        },
        {
          examName: "RRB NTPC Graduate (CBT 1)",
          syllabusOverlapPct: 82,
          typicalCycleVacancies: "~11,558 Posts across 21 Regional RRBs",
          seatToApplicantRatio: "~0.45% attendee ratio • ₹400/₹250 fee refunded",
          whyFitForStudent:
            "Lets you pick the highest-vacancy RRB zone nationwide regardless of home state, reusing 82% of your Maths, Reasoning & GK preparation.",
          libraryUrl: "/library?exam=RRB%20NTPC%20Graduate%20(CBT%201)",
          examGuideUrl: "/exam-guide?q=RRB%20NTPC%20eligibility%20and%20documents",
        },
        {
          examName: "IBPS Clerk (Prelims)",
          syllabusOverlapPct: 75,
          typicalCycleVacancies: "~6,128–11,000+ Annual Bank Posts (+ SBI Clerk)",
          seatToApplicantRatio: "~1.1%–1.4% (High conversion, fast annual result)",
          whyFitForStudent:
            "Predictable annual calendar and one of the healthiest seat-to-applicant ratios among graduate government jobs.",
          libraryUrl: "/library?exam=IBPS%20Clerk%20(Prelims)",
          examGuideUrl: "/exam-guide?q=IBPS%20Clerk%20eligibility%20and%20documents",
        },
      ];

  return {
    studentState,
    targetExam: params.targetExam,
    domicileQuotaRule,
    targetVacancyBenchmark,
    competitionRatioNote,
    recommendedExams,
  };
}
