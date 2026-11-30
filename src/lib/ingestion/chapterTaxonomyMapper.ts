/**
 * Canonical 3-Layer Taxonomy Classifier for Competitive Exam Questions (RRB NTPC & Siblings).
 *
 * Layer 1: Exact `(normalizedSubject, normalizedSourceChapter)` dictionary lookup.
 *          Never touches `q.question` when `q.chapter` is cleanly labelled.
 * Layer 2: Strict word-boundary (`\b...\b`) subtopic splitters for deliberate
 *          granular splits (e.g., splitting `Number System` into `LCM and HCF`,
 *          `Decimals`, `Fractions`) and fallback classification of unlabelled rows.
 * Layer 3: `needsAiVerification` flag + helper metadata so unlabelled (`(empty)`)
 *          or ambiguous questions are resolved by the Gemini Batch Verifier.
 */

export type CanonicalSubject =
  | 'Mathematics'
  | 'General Intelligence & Reasoning'
  | 'General Awareness';

export interface ClassificationResult {
  subject: CanonicalSubject;
  chapter: string;
  stage: 'EXACT_MAP' | 'WORD_BOUNDARY_SPLIT' | 'GEMINI_VERIFIED' | 'WORD_BOUNDARY_FALLBACK' | 'UNMAPPED';
  needsAiReview: boolean;
  sourceTag: string;
}

function norm(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

interface ExactTarget {
  subject: CanonicalSubject;
  chapter: string;
  splitMode?: 'NUMBER_SYSTEM' | 'SPEED_DISTANCE';
  flagForAiIfAmbiguous?: boolean;
}

/**
 * Normalize minor spelling/punctuation variants in source chapter tags before exact lookup.
 */
function normalizeSourceChapter(raw: string): string {
  return norm(raw)
    .replace(/&amp;/g, '&')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\s+/g, ' ');
}

/**
 * Normalize source subject names to canonical domain groups for exact `(subject, chapter)` keys.
 */
function normalizeSourceSubject(rawSubject: string, rawSection: string): string {
  const s = norm(rawSubject);
  if (s === 'maths' || s === 'mathematics' || s === 'quantitative aptitude' || s === 'general aptitude') {
    return 'math';
  }
  if (s === 'logical reasoning' || s === 'general intelligence and reasoning' || s === 'general intelligence & reasoning' || s === 'verbal reasoning') {
    return 'reasoning';
  }
  if (s === 'data interpretation') {
    return 'di';
  }
  if (s === 'general knowledge' || s === 'general awareness' || s === 'general studies' || s === 'social studies') {
    return 'gk';
  }
  if (s === 'current affairs') {
    return 'ca';
  }
  if (s === 'general science') {
    return 'science';
  }
  if (s === 'computer awareness' || s === 'data entry' || s === 'ict' || s === 'computer graphics' || s === 'computer networks' || s === 'digital logic' || s === 'web technologies' || s === 'computer organization and architecture' || s === 'programming and data structure' || s === 'cyber security and emerging technologies' || s === 'electronic mechanic' || s === 'mechatronics and robotics') {
    return 'computer';
  }
  if (s) return s;

  const sec = norm(rawSection);
  if (sec.includes('math') || sec.includes('quant') || sec.includes('arithmetic')) return 'math';
  if (sec.includes('reason') || sec.includes('intelligence')) return 'reasoning';
  return 'gk';
}

const EXACT_CHAPTER_BY_GROUP_AND_TAG: Record<string, ExactTarget> = {
  // -------------------- MATHEMATICS --------------------
  'math::number system': { subject: 'Mathematics', chapter: 'Number System', splitMode: 'NUMBER_SYSTEM' },
  'math::simplification': { subject: 'Mathematics', chapter: 'Simplification' },
  'math::profit and loss': { subject: 'Mathematics', chapter: 'Profit and Loss' },
  'math::mensuration': { subject: 'Mathematics', chapter: 'Mensuration' },
  'math::algebra': { subject: 'Mathematics', chapter: 'Elementary Algebra' },
  'math::matrices': { subject: 'Mathematics', chapter: 'Elementary Algebra' },
  'math::relations and functions': { subject: 'Mathematics', chapter: 'Elementary Algebra' },
  'math::time and work': { subject: 'Mathematics', chapter: 'Time and Work' },
  'math::pipes and cisterns': { subject: 'Mathematics', chapter: 'Time and Work' },
  'math::interest': { subject: 'Mathematics', chapter: 'Simple and Compound Interest' },
  'math::simple interest': { subject: 'Mathematics', chapter: 'Simple and Compound Interest' },
  'math::compound interest': { subject: 'Mathematics', chapter: 'Simple and Compound Interest' },
  'math::simple and compound interest': { subject: 'Mathematics', chapter: 'Simple and Compound Interest' },
  'math::ratio and proportion': { subject: 'Mathematics', chapter: 'Ratio and Proportions' },
  'math::ratio and proportions': { subject: 'Mathematics', chapter: 'Ratio and Proportions' },
  'math::mixture problems': { subject: 'Mathematics', chapter: 'Ratio and Proportions' },
  'math::partnership': { subject: 'Mathematics', chapter: 'Partnership' },
  'math::trigonometry': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'math::geometry': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'math::circles': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'math::speed time and distance': { subject: 'Mathematics', chapter: 'Time, Speed and Distance', splitMode: 'SPEED_DISTANCE' },
  'math::time speed and distance': { subject: 'Mathematics', chapter: 'Time, Speed and Distance', splitMode: 'SPEED_DISTANCE' },
  'math::time and distance': { subject: 'Mathematics', chapter: 'Time, Speed and Distance', splitMode: 'SPEED_DISTANCE' },
  'math::boats and streams': { subject: 'Mathematics', chapter: 'Boats and Trains' },
  'math::boats and trains': { subject: 'Mathematics', chapter: 'Boats and Trains' },
  'math::percentage': { subject: 'Mathematics', chapter: 'Percentage' },
  'math::percentages': { subject: 'Mathematics', chapter: 'Percentage' },
  'math::average': { subject: 'Mathematics', chapter: 'Average' },
  'math::elementary statistics': { subject: 'Mathematics', chapter: 'Elementary Statistics' },
  'math::decimals': { subject: 'Mathematics', chapter: 'Decimals' },
  'math::fractions': { subject: 'Mathematics', chapter: 'Fractions' },
  'math::lcm and hcf': { subject: 'Mathematics', chapter: 'LCM and HCF' },
  'math::problem on age': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::problems on age': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::progression': { subject: 'Mathematics', chapter: 'Number System' },
  'math::sequences and series': { subject: 'Mathematics', chapter: 'Number System' },
  'math::number series': { subject: 'Mathematics', chapter: 'Number System', flagForAiIfAmbiguous: true },
  'math::probability': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::permutation and combination': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::unitary method': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::sets': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'math::numerical ability': { subject: 'Mathematics', chapter: 'Number System', flagForAiIfAmbiguous: true },
  'math::general': { subject: 'Mathematics', chapter: 'Number System', flagForAiIfAmbiguous: true },
  'math::data sufficiency': { subject: 'General Intelligence & Reasoning', chapter: 'Data Sufficiency', flagForAiIfAmbiguous: true },
  'math::verbal ability': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion', flagForAiIfAmbiguous: true },
  // Graph / DI questions tagged under Quant/Math
  'math::tabulation': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'math::bar graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'math::pie chart': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'math::line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'math::data interpretation': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'math::reading comprehension': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs', flagForAiIfAmbiguous: true },

  // -------------------- DATA INTERPRETATION --------------------
  'di::tabulation': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::bar graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::pie chart': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::caselet di': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::bar graph and line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::tabulation and pie chart': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::tabulation and line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::data interpretation': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::reading comprehension': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },
  'di::': { subject: 'General Intelligence & Reasoning', chapter: 'Interpretation of Graphs' },

  // -------------------- REASONING --------------------
  'reasoning::series': { subject: 'General Intelligence & Reasoning', chapter: 'Completion of Number and Alphabetical Series' },
  'reasoning::alphabet or word test': { subject: 'General Intelligence & Reasoning', chapter: 'Completion of Number and Alphabetical Series' },
  'reasoning::arrangement and pattern': { subject: 'General Intelligence & Reasoning', chapter: 'Completion of Number and Alphabetical Series' },
  'reasoning::analogy': { subject: 'General Intelligence & Reasoning', chapter: 'Analogies' },
  'reasoning::coding decoding': { subject: 'General Intelligence & Reasoning', chapter: 'Coding and Decoding' },
  'reasoning::puzzle': { subject: 'General Intelligence & Reasoning', chapter: 'Puzzles' },
  'reasoning::seating arrangement': { subject: 'General Intelligence & Reasoning', chapter: 'Puzzles' },
  'reasoning::puzzles and seating arrangement': { subject: 'General Intelligence & Reasoning', chapter: 'Puzzles' },
  'reasoning::classification': { subject: 'General Intelligence & Reasoning', chapter: 'Classification' },
  'reasoning::blood relations': { subject: 'General Intelligence & Reasoning', chapter: 'Blood Relations' },
  'reasoning::syllogism': { subject: 'General Intelligence & Reasoning', chapter: 'Syllogism' },
  'reasoning::venn diagram': { subject: 'General Intelligence & Reasoning', chapter: 'Venn Diagrams' },
  'reasoning::missing number': { subject: 'General Intelligence & Reasoning', chapter: 'Missing Number Questions' },
  'reasoning::ordering and ranking': { subject: 'General Intelligence & Reasoning', chapter: 'Ordering and Ranking' },
  'reasoning::direction and distance': { subject: 'General Intelligence & Reasoning', chapter: 'Direction and Distance' },
  'reasoning::non verbal reasoning': { subject: 'General Intelligence & Reasoning', chapter: 'Figure-Based Questions' },
  'reasoning::statements and conclusions': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::statements and assumptions': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::statements and arguments': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::statements and inferences': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::assertions and reasons': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::cause and effect': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::critical reasoning': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::structure of arguments': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion' },
  'reasoning::course of action': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Courses of Action' },
  'reasoning::clock and calendar': { subject: 'General Intelligence & Reasoning', chapter: 'Clock and Calendar' },
  'reasoning::similarity and differences': { subject: 'General Intelligence & Reasoning', chapter: 'Similarities and Differences' },
  'reasoning::data sufficiency': { subject: 'General Intelligence & Reasoning', chapter: 'Data Sufficiency' },
  'reasoning::analytical decision making': { subject: 'General Intelligence & Reasoning', chapter: 'Decision Making' },
  'reasoning::decision making': { subject: 'General Intelligence & Reasoning', chapter: 'Decision Making' },
  'reasoning::mathematical inequalities': { subject: 'General Intelligence & Reasoning', chapter: 'Mathematical Operations' },
  'reasoning::input output': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning' },
  'reasoning::general': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning', flagForAiIfAmbiguous: true },
  'reasoning::reasoning': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning', flagForAiIfAmbiguous: true },
  // Quirky misplaced Testbook tags inside Reasoning subjects
  'reasoning::data interpretation': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion', flagForAiIfAmbiguous: true },
  'reasoning::reading comprehension': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Courses of Action', flagForAiIfAmbiguous: true },
  'reasoning::agriculture': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'reasoning::atmosphere': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'reasoning::water treatment': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },

  // -------------------- GENERAL AWARENESS / GK / CA / SCIENCE / COMPUTERS --------------------
  'gk::polity': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'gk::indian constitution': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'gk::politics in india since independence': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'ca::polity': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'political science::contemporary world politics': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'political science::indian political thought': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  'political science::indian constitution': { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },

  'gk::indian geography': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'gk::geography (world geography)': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'gk::geography': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'geography::general knowledge': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'geography::economic activities': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'geography::human settlements': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },

  'gk::modern india (national movement )': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::modern india (national movement)': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::modern india (pre-congress phase)': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::modern indian history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::ancient history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::medieval history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::post independence events': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::world history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'gk::history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::modern indian history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::art and architecture': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'history::administration and economy': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::educational institutions': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::harappa civilization': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::vedic and later vedic periods': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::emergence of regional powers': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'history::': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'harappa civilization::': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'telangana gk::history': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },
  'telangana gk::telangana movement and formation': { subject: 'General Awareness', chapter: 'History of India and Freedom Struggle' },

  'gk::economy': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::economics': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::business and economy': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::financial markets': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::rbi': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::budget': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::basel norms': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'gk::nbfcs': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'ca::business and economy': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'economy::': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'business finance::types of financing': { subject: 'General Awareness', chapter: 'Indian Economy' },

  'gk::art and culture': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'gk::art and architecture': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'ca::art and culture': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'ca::films and entertainment': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'art and architecture::': { subject: 'General Awareness', chapter: 'Art and Culture of India' },

  'gk::government policies and schemes': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'gk::committees and recommendation': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'gk::committees and recommendations': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'gk::national organisations': { subject: 'General Awareness', chapter: 'Important Government and Public Sector Organisations' },
  'ca::government policies and schemes': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'ca::committees and recommendations': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'ca::national organisations': { subject: 'General Awareness', chapter: 'Important Government and Public Sector Organisations' },
  'tamilnadu ca::government policies and schemes': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'andhra predesh gk::economy and development': { subject: 'General Awareness', chapter: 'Indian Economy' },

  'gk::world organisations': { subject: 'General Awareness', chapter: 'UN and Other Important World Organisations' },
  'ca::world organisations': { subject: 'General Awareness', chapter: 'UN and Other Important World Organisations' },
  'environmental studies::important organization': { subject: 'General Awareness', chapter: 'UN and Other Important World Organisations' },

  'gk::ecology and environment': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'gk::environment': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'ca::environment': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'ca::national park and wildlife sanctuary': { subject: 'General Awareness', chapter: 'Flora and Fauna of India' },

  'gk::science technology and inventions': { subject: 'General Awareness', chapter: 'Inventions and Discoveries' },
  'science::invention and discoveries': { subject: 'General Awareness', chapter: 'Inventions and Discoveries' },
  'gk::science and technology': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'ca::science and technology': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'gk::defence': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'ca::defence': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'gk::railway': { subject: 'General Awareness', chapter: 'Transport Systems in India' },
  'ca::railway': { subject: 'General Awareness', chapter: 'Transport Systems in India' },

  'gk::sports': { subject: 'General Awareness', chapter: 'Games and Sports' },
  'ca::sports': { subject: 'General Awareness', chapter: 'Games and Sports' },
  'gk::books and authors': { subject: 'General Awareness', chapter: 'Indian Literature and Important Books' },
  'ca::books and authors': { subject: 'General Awareness', chapter: 'Indian Literature and Important Books' },
  'english::authors and their literary works': { subject: 'General Awareness', chapter: 'Indian Literature and Important Books' },
  'tamilnadu gk::books and authors': { subject: 'General Awareness', chapter: 'Indian Literature and Important Books' },
  'english::verbal ability': { subject: 'General Intelligence & Reasoning', chapter: 'Jumbling' },

  'gk::famous people': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'gk::person in news': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'gk::cm and governors': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'gk::obituaries': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'gk::appointments and resignations': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'ca::person in news': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'ca::obituaries': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },
  'ca::appointments and resignations': { subject: 'General Awareness', chapter: 'Famous Personalities of India and the World' },

  'gk::famous places': { subject: 'General Awareness', chapter: 'Important Monuments and Places of India' },
  'gk::places in news': { subject: 'General Awareness', chapter: 'Important Monuments and Places of India' },
  'ca::places in news': { subject: 'General Awareness', chapter: 'Important Monuments and Places of India' },

  'gk::capitals and currencies': { subject: 'General Awareness', chapter: 'Countries, Capitals and Currency' },
  'gk::abbreviations': { subject: 'General Awareness', chapter: 'Common Abbreviations' },
  'gk::computer abbreviations': { subject: 'General Awareness', chapter: 'Common Abbreviations' },
  'gk::introduction to computers': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::operating systems': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::microsoft office': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::keyboard shortcuts': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::computer fundamentals or terminologies': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::memory': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::internet': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::hardware': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::software': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'gk::networking': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },

  // Science sub-fields inside GK
  'gk::biology': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'gk::physics': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'gk::chemistry': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'gk::heat and temperature': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'gk::magnetism and maxwell\'s equations': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },

  // Current events tags
  'ca::national affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::international affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::states affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::india and world': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::indexes and reports': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::awards and honours': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::summits and conferences': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::agreements and mou': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::mou and agreements': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::days and events': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'ca::acquisitions and merger': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::national affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::international affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::states affairs': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::india and world': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::international relations': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::indexes and reports': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::awards and honours': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::summits and conferences': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::agreements and mou': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::days and events': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::first in india/world': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'gk::general': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance', flagForAiIfAmbiguous: true },
  'gk::descriptive': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance', flagForAiIfAmbiguous: true },
  'gk::reading comprehension': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance', flagForAiIfAmbiguous: true },

  // Science subjects directly
  'science::biology': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'science::chemistry': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'science::physics': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'science::branches of science': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'science::geography': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'physics::nuclear physics': { subject: 'General Awareness', chapter: 'Space and Nuclear Programmes of India' },
  'chemical sciences::nuclear chemistry': { subject: 'General Awareness', chapter: 'Space and Nuclear Programmes of India' },
  'power engineering::nuclear power plant': { subject: 'General Awareness', chapter: 'Space and Nuclear Programmes of India' },
  'developments in science technology::astronomy': { subject: 'General Awareness', chapter: 'Space and Nuclear Programmes of India' },
  'biology::ecology and environment': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },

  // Env studies specifics
  'environmental studies::art and culture': { subject: 'General Awareness', chapter: 'Art and Culture of India' },
  'environmental studies::indian geography': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'environmental studies::world geography': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'environmental studies::plant kingdom': { subject: 'General Awareness', chapter: 'Flora and Fauna of India' },
  'environmental studies::human body': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
};

/**
 * Subject-wide defaults for specialized domains (e.g. Computer Awareness -> Basics of Computers)
 * when `sourceChapter` wasn't overridden above.
 */
const SUBJECT_GROUP_DEFAULT: Record<string, ExactTarget> = {
  computer: { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'banking and financial awareness': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'banking and financial institutions': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'economic and social issues': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'legal aspects of business': { subject: 'General Awareness', chapter: 'Indian Economy' },
  'business environment and international business': { subject: 'General Awareness', chapter: 'Indian Economy' },
  commerce: { subject: 'General Awareness', chapter: 'Indian Economy' },
  'law officer': { subject: 'General Awareness', chapter: 'Indian Economy' },
  law: { subject: 'General Awareness', chapter: 'Indian Polity and Governance: Constitution and Political System' },
  physics: { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  chemistry: { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  biology: { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'life sciences': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'physical sciences': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'chemical sciences': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'food technology': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'agriculture officer': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  thermodynamics: { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'basic science and engineering': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'sensors and industrial instrumentation': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  nursing: { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'production engineering (manufacturing)': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'construction materials and management': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  'communication systems': { subject: 'General Awareness', chapter: 'Space and Nuclear Programmes of India' },
  'power systems': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'power engineering': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'science and technology': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'people development and environment': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'environmental studies': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'environmental science': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'environmental engineering': { subject: 'General Awareness', chapter: 'Environmental Issues Concerning India and the World' },
  'agriculture and rural development': { subject: 'General Awareness', chapter: 'Physical, Social and Economic Geography of India and the World' },
  'library science': { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' },
  'mass media and communication': { subject: 'General Awareness', chapter: 'Current Events of National and International Importance' },
  'research aptitude': { subject: 'General Awareness', chapter: 'Scientific and Technological Developments' },
  'teaching aptitude': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'higher education system': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'history, politics and economics of education': { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'child development and pedagogy': { subject: 'General Awareness', chapter: 'General Science and Life Science (up to Class 10 CBSE)' },
  education: { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  sociology: { subject: 'General Awareness', chapter: 'Flagship Government Programmes' },
  'psycho battery test': { subject: 'General Intelligence & Reasoning', chapter: 'Decision Making' },
  'engineering mathematics': { subject: 'Mathematics', chapter: 'Basic Problems' },
  'reading and writing': { subject: 'General Intelligence & Reasoning', chapter: 'Statement and Conclusion', flagForAiIfAmbiguous: true } as ExactTarget,
};

// Strict word-boundary splitters (Stage 2)
const RE_LCM_HCF = /\b(l\.?\s*c\.?\s*m\.?|h\.?\s*c\.?\s*f\.?|g\.?\s*c\.?\s*d\.?|least common multiple|highest common factor|greatest common divisor)\b/i;
const RE_DECIMALS = /\b(decimals?|recurring decimal|terminating decimal|non-terminating)\b/i;
const RE_FRACTIONS = /\b(fractions?|numerator|denominator|proper fraction|improper fraction)\b/i;
const RE_BOATS_TRAINS = /\b(boats?|streams?|upstream|downstream|trains?|railway bridge|railway platform|pass(es|ed|ing)?\s+(a\s+)?(pole|platform|bridge|standing\s+man))\b/i;

const RE_MATH_WORDS: Array<[string, RegExp]> = [
  ['Simple and Compound Interest', /\b(simple interest|compound interest|per annum|compounded (annually|half[- ]yearly|quarterly)|rate of interest|s\.?\s*i\.?|c\.?\s*i\.?)\b/i],
  ['Mensuration', /\b(mensuration|surface area|curved surface|total surface|lateral surface|cylinder|cone|sphere|hemisphere|cuboid|cube|rhombus|trapezium|parallelogram|perimeter|circumference|volume of)\b/i],
  ['Time and Work', /\b(time and work|pipes? and cisterns?|cistern|inlet pipe|outlet pipe|empties the tank|fills the tank|working together|days to finish|complete the work|complete a piece of work)\b/i],
  ['Boats and Trains', RE_BOATS_TRAINS],
  ['Time, Speed and Distance', /\b(speed|km\/h|kmph|m\/s|distance travelled|uniform speed|average speed|relative speed)\b/i],
  ['Profit and Loss', /\b(profit|loss|cost price|selling price|marked price|discount|gain%|loss%)\b/i],
  ['LCM and HCF', RE_LCM_HCF],
  ['Decimals', RE_DECIMALS],
  ['Fractions', RE_FRACTIONS],
  ['Ratio and Proportions', /\b(ratios?|proportions?|mean proportional|third proportional|fourth proportional)\b/i],
  ['Percentage', /\b(percent|percentage|%)\b/i],
  ['Elementary Algebra', /\b(quadratic|polynomial|linear equation|algebraic|roots of the equation)\b/i],
  ['Geometry and Trigonometry', /\b(trigonometr|sin\s*[θa-z0-9°]|cos\s*[θa-z0-9°]|tan\s*[θa-z0-9°]|cosec|sec\s*[θa-z0-9°]|cot\s*[θa-z0-9°]|triangle|quadrilateral|polygon|chord|tangent to a circle|angle subtended)\b/i],
  ['Elementary Statistics', /\b(mean|median|mode|variance|standard deviation|histogram|frequency distribution)\b/i],
  ['Partnership', /\b(partnership|invested\s+.*business|profit\s+at\s+the\s+end\s+of)\b/i],
  ['Average', /\b(average)\b/i],
  ['Simplification', /\b(simplify|simplification|bodmas|evaluate|value of)\b/i],
];

const RE_REASONING_WORDS: Array<[string, RegExp]> = [
  ['Statement and Conclusion', /\b(statement[s]?\s+and\s+conclusions?|conclusions?\s+logically\s+follow|statements?\s+are\s+given\s+followed\s+by\s+.*conclusions?|assumption[s]?\s+is\/are\s+implicit|strong\s+argument)\b/i],
  ['Statement and Courses of Action', /\b(courses?\s+of\s+action)\b/i],
  ['Syllogism', /\b(syllogism|all\s+[a-z]+\s+are\s+[a-z]+|some\s+[a-z]+\s+are\s+not)\b/i],
  ['Venn Diagrams', /\b(venn\s+diagram)\b/i],
  ['Coding and Decoding', /\b(in a certain code|coded as|written as|decoding|code language)\b/i],
  ['Blood Relations', /\b(blood relation|daughter-in-law|brother-in-law|sister-in-law|paternal|maternal|how is .* related to)\b/i],
  ['Direction and Distance', /\b(facing north|facing south|facing east|facing west|turns right|turns left|kilometres towards|km towards north|km towards south|km towards east|km towards west)\b/i],
  ['Clock and Calendar', /\b(clock|minute hand|hour hand|calendar|leap year|day of the week|was monday|was tuesday|was wednesday|was thursday|was friday|was saturday|was sunday)\b/i],
  ['Data Sufficiency', /\b(data is sufficient|statements?\s+i\s+and\s+ii\s+are\s+sufficient|sufficient to answer the question)\b/i],
  ['Ordering and Ranking', /\b(from the left|from the right|from the top|from the bottom|rank from|ranking|taller than|older than|heavier than|shorter than)\b/i],
  ['Puzzles', /\b(sitting in a row|sitting around a circular|circular table|facing the centre|floor puzzle|seating arrangement)\b/i],
  ['Mathematical Operations', /\b(interchange[d]?|denoted by|stands for|means '\+'|means '×'|means '−'|correct equation)\b/i],
  ['Missing Number Questions', /\b(missing number|question mark \(\?\)|replace the question mark)\b/i],
  ['Classification', /\b(odd one out|does NOT belong|three are alike|different from the rest)\b/i],
  ['Analogies', /\b(related to the third|related to the second|related number|related word|same way as)\b/i],
  ['Completion of Number and Alphabetical Series', /\b(next term|complete the series|wrong number in the series|alphabetical series|letter-cluster|number-pair)\b/i],
  ['Interpretation of Graphs', /\b(bar graph|pie chart|line graph|following table shows|study the table)\b/i],
];

const RE_GA_WORDS: Array<[string, RegExp]> = [
  ['Basics of Computers and Computer Applications', /\b(computer|cpu|ram|rom|bios|http|html|url|ms excel|ms word|powerpoint|keyboard shortcut|operating system|malware|firewall|motherboard|byte|kilobyte|megabyte|gigabyte)\b/i],
  ['Indian Polity and Governance: Constitution and Political System', /\b(constitution|fundamental rights|fundamental duties|directive principles|lok sabha|rajya sabha|parliament|supreme court|high court|governor|panchayati raj|amendment act|article \d+|prime minister|president of india)\b/i],
  ['History of India and Freedom Struggle', /\b(harappa|indus valley|maurya|gupta|mughal|delhi sultanate|maratha|british east india|gandhi|subhas chandra bose|quit india|non-cooperation|freedom struggle|viceroy|governor[- ]general|bhagat singh|1857|revolt|dynasty|emperor)\b/i],
  ['Physical, Social and Economic Geography of India and the World', /\b(river|tributary|mountain|plateau|glacier|strait|pass|monsoon|troposphere|stratosphere|latitude|longitude|equator|tropic of cancer|soil|desert|ocean current|volcano|earthquake|census)\b/i],
  ['General Science and Life Science (up to Class 10 CBSE)', /\b(photosynthesis|mitochondria|chromosome|vitamin|enzyme|blood group|ph value|atomic number|isotope|periodic table|acid|alkali|newton|velocity|acceleration|refraction|concave|convex|resistor|volt|ampere|ohm|bacteria|virus|deficiency disease)\b/i],
  ['Indian Economy', /\b(gdp|gnp|rbi|reserve bank|repo rate|inflation|monetary policy|fiscal deficit|gst|goods and services tax|five[- ]year plan|sebi|nabard|budget|export|import|microfinance)\b/i],
  ['Art and Culture of India', /\b(classical dance|bharatanatyam|kathak|kuchipudi|odissi|manipuri|mohiniyattam|kathakali|carnatic|hindustani music|folk dance|festival|bhangra|garba|baisakhi|bihu|temple architecture|nagara|dravida)\b/i],
  ['Games and Sports', /\b(olympic|asian games|commonwealth games|world cup|cricket|badminton|hockey|chess|grandmaster|tennis|wimbledon|football|fifa|kabaddi|ipl|arjuna award|dronacharya|khel ratna)\b/i],
  ['UN and Other Important World Organisations', /\b(united nations|unesco|unicef|who\b|world health organization|imf\b|world bank|wto\b|nato\b|brics|asean|saarc|g20|g-20|international labour|icj)\b/i],
  ['Environmental Issues Concerning India and the World', /\b(greenhouse|global warming|ozone layer|climate change|kyoto protocol|paris agreement|biodiversity|pollution|ecosystem|wetland|ramsar|montreal protocol)\b/i],
  ['Flora and Fauna of India', /\b(national park|wildlife sanctuary|biosphere reserve|tiger reserve|endemic|endangered species|project tiger)\b/i],
  ['Indian Literature and Important Books', /\b(authored by|wrote the book|autobiography|novel|poem|sahitya akademi|booker prize|jnanpith)\b/i],
  ['Inventions and Discoveries', /\b(invented by|discovered by|inventor of|who discovered|who invented)\b/i],
  ['Space and Nuclear Programmes of India', /\b(isro|chandrayaan|mangalyaan|gaganyaan|aditya-l1|pslv|gslv|satellite|spacecraft|nuclear power|bhabha|barc|kalpakkam|kudankulam|tarapur)\b/i],
  ['Important Monuments and Places of India', /\b(monument|taj mahal|red fort|qutub minar|ajanta|ellora|konark|khajuraho|hampi|sanchi stupa|temple is located|fort is located)\b/i],
  ['Countries, Capitals and Currency', /\b(capital of|currency of)\b/i],
  ['Flagship Government Programmes', /\b(yojana|pradhan mantri|scheme launched|flagship programme|niti aayog|swachh bharat|ayushman bharat|mgnrega|ujjwala)\b/i],
  ['Transport Systems in India', /\b(railway zone|national highway|golden quadrilateral|waterway|metro rail|seaport|konkan railway)\b/i],
];

function matchFirstWordBoundary(text: string, rules: Array<[string, RegExp]>): string | null {
  for (const [chapter, regex] of rules) {
    if (regex.test(text)) return chapter;
  }
  return null;
}

/**
 * Splits coarse source chapters (like `Number System` or `Speed Time and Distance`) into finer DB chapters
 * using strict word-boundary rules without leaving the true domain.
 */
function applyScopedSplit(
  mode: ExactTarget['splitMode'],
  baseTarget: ExactTarget,
  questionText: string
): ClassificationResult | null {
  if (!mode) return null;
  if (mode === 'NUMBER_SYSTEM') {
    if (RE_LCM_HCF.test(questionText)) {
      return {
        subject: 'Mathematics',
        chapter: 'LCM and HCF',
        stage: 'WORD_BOUNDARY_SPLIT',
        needsAiReview: false,
        sourceTag: `split:${mode}->LCM and HCF`,
      };
    }
    if (RE_DECIMALS.test(questionText) && !/\bfraction/i.test(questionText)) {
      return {
        subject: 'Mathematics',
        chapter: 'Decimals',
        stage: 'WORD_BOUNDARY_SPLIT',
        needsAiReview: false,
        sourceTag: `split:${mode}->Decimals`,
      };
    }
    if (RE_FRACTIONS.test(questionText) && !RE_DECIMALS.test(questionText)) {
      return {
        subject: 'Mathematics',
        chapter: 'Fractions',
        stage: 'WORD_BOUNDARY_SPLIT',
        needsAiReview: false,
        sourceTag: `split:${mode}->Fractions`,
      };
    }
  } else if (mode === 'SPEED_DISTANCE') {
    if (RE_BOATS_TRAINS.test(questionText)) {
      return {
        subject: 'Mathematics',
        chapter: 'Boats and Trains',
        stage: 'WORD_BOUNDARY_SPLIT',
        needsAiReview: false,
        sourceTag: `split:${mode}->Boats and Trains`,
      };
    }
  }
  return {
    subject: baseTarget.subject,
    chapter: baseTarget.chapter,
    stage: 'EXACT_MAP',
    needsAiReview: Boolean(baseTarget.flagForAiIfAmbiguous),
    sourceTag: `split:${mode}->default`,
  };
}

export interface RawSourceQuestion {
  section?: string | null;
  subject?: string | null;
  chapter?: string | null;
  question?: string | null;
}

/**
 * Classifies a source PYQ item cleanly using Layer 1 (Exact Source Map) -> Layer 2 (Word-Boundary Split/Fallback).
 * Sets `needsAiReview = true` when source chapter is empty, generic, or unmapped so Layer 3 (Gemini) resolves it.
 */
export function classifyQuestionTaxonomy(q: RawSourceQuestion): ClassificationResult {
  const subjGroup = normalizeSourceSubject(q.subject || '', q.section || '');
  const normCh = normalizeSourceChapter(q.chapter || '');
  const qText = String(q.question || '');
  const rawTag = `${String(q.subject || '').trim() || '(empty)'} :: ${String(q.chapter || '').trim() || '(empty)'}`;

  // Layer 1A: Exact (subjectGroup, sourceChapter) lookup — only when chapter is non-empty (except DI where empty is still DI)
  const key = `${subjGroup}::${normCh}`;
  const exact = EXACT_CHAPTER_BY_GROUP_AND_TAG[key];
  if (exact && (normCh.length > 0 || subjGroup === 'di')) {
    if (exact.splitMode) {
      const splitRes = applyScopedSplit(exact.splitMode, exact, qText);
      if (splitRes) return { ...splitRes, sourceTag: rawTag };
    }
    return {
      subject: exact.subject,
      chapter: exact.chapter,
      stage: 'EXACT_MAP',
      needsAiReview: Boolean(exact.flagForAiIfAmbiguous),
      sourceTag: rawTag,
    };
  }

  // Layer 1B: Subject-level exact default (for specialized domain subjects like Computer Awareness, Banking, Physics, etc.)
  const subjGroupNoSpaces = norm(q.subject || '').replace(/&/g, 'and').replace(/\s+/g, ' ');
  const subjectDefault = SUBJECT_GROUP_DEFAULT[subjGroup] || SUBJECT_GROUP_DEFAULT[subjGroupNoSpaces];
  if (subjectDefault && normCh.length > 0) {
    return {
      subject: subjectDefault.subject,
      chapter: subjectDefault.chapter,
      stage: 'EXACT_MAP',
      needsAiReview: Boolean(subjectDefault.flagForAiIfAmbiguous),
      sourceTag: rawTag,
    };
  }

  // Layer 2: Empty/Generic chapter OR unseen tag -> Word-boundary fallback + flag for Stage 3 Gemini Batch Verifier
  const isEmptyChapter = normCh.length === 0 || normCh === 'general' || normCh === 'miscellaneous' || normCh === 'mixed';
  const combinedForFallback = `${normCh} ${qText}`.trim();

  if (subjGroup === 'math') {
    const ch = matchFirstWordBoundary(combinedForFallback, RE_MATH_WORDS) || 'Number System';
    return {
      subject: 'Mathematics',
      chapter: ch,
      stage: isEmptyChapter ? 'WORD_BOUNDARY_FALLBACK' : 'UNMAPPED',
      needsAiReview: true,
      sourceTag: rawTag,
    };
  }

  if (subjGroup === 'reasoning') {
    const ch = matchFirstWordBoundary(combinedForFallback, RE_REASONING_WORDS) || 'Analytical Reasoning';
    return {
      subject: 'General Intelligence & Reasoning',
      chapter: ch,
      stage: isEmptyChapter ? 'WORD_BOUNDARY_FALLBACK' : 'UNMAPPED',
      needsAiReview: true,
      sourceTag: rawTag,
    };
  }

  // Remaining GK / CA / Science / Computer empty or unknown tags
  if (subjectDefault) {
    return {
      subject: subjectDefault.subject,
      chapter: subjectDefault.chapter,
      stage: isEmptyChapter ? 'WORD_BOUNDARY_FALLBACK' : 'UNMAPPED',
      needsAiReview: true,
      sourceTag: rawTag,
    };
  }

  const gaMatch = matchFirstWordBoundary(combinedForFallback, RE_GA_WORDS);
  const fallbackGaChapter =
    gaMatch ||
    (subjGroup === 'science'
      ? 'General Science and Life Science (up to Class 10 CBSE)'
      : 'Current Events of National and International Importance');

  return {
    subject: 'General Awareness',
    chapter: fallbackGaChapter,
    stage: isEmptyChapter ? 'WORD_BOUNDARY_FALLBACK' : 'UNMAPPED',
    needsAiReview: true,
    sourceTag: rawTag,
  };
}

/**
 * Helper to resolve `(subject, chapter)` strings to Postgres UUIDs with strict error-loud behavior.
 */
export function resolveTaxonomyIds(
  classification: { subject: string; chapter: string },
  subMap: Map<string, string>,
  chMap: Map<string, Map<string, string>>
): { subjectId: string; chapterId: string } {
  const subjectId = subMap.get(classification.subject);
  if (!subjectId) {
    throw new Error(`Canonical subject not found in ExamPhase: "${classification.subject}"`);
  }
  const chapters = chMap.get(subjectId);
  const chapterId = chapters?.get(classification.chapter);
  if (!chapterId) {
    throw new Error(
      `Canonical chapter "${classification.chapter}" not found under subject "${classification.subject}"`
    );
  }
  return { subjectId, chapterId };
}
