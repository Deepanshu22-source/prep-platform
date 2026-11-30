import { BaseClassification, matchWordBoundaryRule, normTag } from './taxonomyHelpers';

/**
 * Canonical Stage 1 + Stage 2 Taxonomy Classifier for RRB Group D.
 */

const EXACT_GROUP_D_MAP: Record<string, { subject: string; chapter: string; split?: 'NUM_SYS' | 'SIMPLIF' | 'WORK'; ai?: boolean }> = {
  // General Science (3 chapters: Physics, Chemistry, Life Sciences)
  'general science::physics': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::current, resistance and electricity': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::work power and energy': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::optics': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::ray optics': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::wave optics': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::moving charges and magnetism': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::units and measurements': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::units, dimensions and measurements': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::laws of motion': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::gravitation': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::waves': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::electromagnetic waves': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::electromagnetic induction and inductance': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::vectors': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::motion in two and three dimensions': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::motion in a straight line': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::speed and velocity': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::electric potential': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::rotational motion': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::semiconductors': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::magnetism and maxwell\'s equations': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::nuclear physics': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::mass weight and density': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::center of mass and linear momentum': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::oscillations': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },
  'general science::dual nature: photon and matter waves': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)' },

  'general science::chemistry': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::some basic concepts of chemistry': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::classification of elements and periodicity in properties': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::chemical periodicity': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::chemical bonding and molecular structure': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::chemical bonding in diatomics': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::chemical bonding': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::redox reactions': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::s - block': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::equilibrium': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::organic chemistry – some basic principles and techniques': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::common named reactions': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::solutions': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::concepts of acids and bases': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::structure of atom': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::states of matter': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::general organic chemistry': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::electrochemistry': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general science::molecular spectroscopy': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },

  'general science::biology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::reproduction': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::plant physiology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::system physiology plant': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::human physiology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::ecology and environment': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::health and disease': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::cell': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::cellular organization': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::molecular biology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::biomolecules': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::anatomy of plants': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::morphology of plants': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::anatomy of animals': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::diversity in the living world': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::diversity of life forms': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::inheritance biology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::genetics and evolution': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general science::branches of science': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)', ai: true },
  'general science::invention and discoveries': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general science::information technology': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general science::politics in india since independence': { subject: 'General Awareness & Current Affairs', chapter: 'Politics' },
  'general science::general': { subject: 'General Science', chapter: 'Physics — 10th level (CBSE)', ai: true },

  // Mathematics (20 chapters)
  'mathematics::simplification': { subject: 'Mathematics', chapter: 'BODMAS', split: 'SIMPLIF' },
  'mathematics::number system': { subject: 'Mathematics', chapter: 'Number System', split: 'NUM_SYS' },
  'mathematics::profit and loss': { subject: 'Mathematics', chapter: 'Profit and Loss' },
  'mathematics::mensuration': { subject: 'Mathematics', chapter: 'Mensuration' },
  'mathematics::algebra': { subject: 'Mathematics', chapter: 'Algebra' },
  'mathematics::quadratic equations': { subject: 'Mathematics', chapter: 'Algebra' },
  'mathematics::matrices': { subject: 'Mathematics', chapter: 'Algebra' },
  'mathematics::sets': { subject: 'Mathematics', chapter: 'Algebra' },
  'mathematics::time and work': { subject: 'Mathematics', chapter: 'Time and Work', split: 'WORK' },
  'mathematics::speed time and distance': { subject: 'Mathematics', chapter: 'Time and Distance' },
  'mathematics::percentage': { subject: 'Mathematics', chapter: 'Percentages' },
  'mathematics::ratio and proportion': { subject: 'Mathematics', chapter: 'Ratio and Proportion' },
  'mathematics::mixture problems': { subject: 'Mathematics', chapter: 'Ratio and Proportion' },
  'mathematics::unitary method': { subject: 'Mathematics', chapter: 'Ratio and Proportion' },
  'mathematics::interest': { subject: 'Mathematics', chapter: 'Simple and Compound Interest' },
  'mathematics::geometry': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'mathematics::trigonometry': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'mathematics::three dimensional geometry': { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' },
  'mathematics::average': { subject: 'Mathematics', chapter: 'Elementary Statistics' },
  'mathematics::elementary statistics': { subject: 'Mathematics', chapter: 'Elementary Statistics' },
  'mathematics::statistics': { subject: 'Mathematics', chapter: 'Elementary Statistics' },
  'mathematics::probability': { subject: 'Mathematics', chapter: 'Elementary Statistics' },
  'mathematics::permutation and combination': { subject: 'Mathematics', chapter: 'Number System' },
  'mathematics::problem on age': { subject: 'Mathematics', chapter: 'Age Calculations' },
  'mathematics::data sufficiency': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency', ai: true },
  'mathematics::number series': { subject: 'Mathematics', chapter: 'Number System', ai: true },
  'mathematics::progression': { subject: 'Mathematics', chapter: 'Number System' },
  'mathematics::sequences and series': { subject: 'Mathematics', chapter: 'Number System' },
  'mathematics::general': { subject: 'Mathematics', chapter: 'Number System', ai: true },

  // Data Interpretation -> General Intelligence & Reasoning :: Data Interpretation and Sufficiency
  'data interpretation::pie chart': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::bar graph': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::tabulation': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::caselet di': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::tabulation and line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::bar graph and line graph': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::tabulation and bar graph': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'data interpretation::general': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },

  // Reasoning
  'general intelligence and reasoning::arrangement and pattern': { subject: 'General Intelligence & Reasoning', chapter: 'Alphabetical and Number Series' },
  'general intelligence and reasoning::series': { subject: 'General Intelligence & Reasoning', chapter: 'Alphabetical and Number Series' },
  'general intelligence and reasoning::alphabet or word test': { subject: 'General Intelligence & Reasoning', chapter: 'Alphabetical and Number Series' },
  'general intelligence and reasoning::puzzle': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning' },
  'general intelligence and reasoning::seating arrangement': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning' },
  'general intelligence and reasoning::ordering and ranking': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning' },
  'general intelligence and reasoning::non verbal reasoning': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning' },
  'general intelligence and reasoning::analogy': { subject: 'General Intelligence & Reasoning', chapter: 'Analogies' },
  'general intelligence and reasoning::direction and distance': { subject: 'General Intelligence & Reasoning', chapter: 'Directions' },
  'general intelligence and reasoning::coding decoding': { subject: 'General Intelligence & Reasoning', chapter: 'Coding and Decoding' },
  'general intelligence and reasoning::syllogism': { subject: 'General Intelligence & Reasoning', chapter: 'Syllogism' },
  'general intelligence and reasoning::classification': { subject: 'General Intelligence & Reasoning', chapter: 'Classification' },
  'general intelligence and reasoning::blood relations': { subject: 'General Intelligence & Reasoning', chapter: 'Relationships' },
  'general intelligence and reasoning::venn diagram': { subject: 'General Intelligence & Reasoning', chapter: 'Venn Diagram' },
  'general intelligence and reasoning::statements and assumptions': { subject: 'General Intelligence & Reasoning', chapter: 'Statement — Arguments and Assumptions' },
  'general intelligence and reasoning::statements and arguments': { subject: 'General Intelligence & Reasoning', chapter: 'Statement — Arguments and Assumptions' },
  'general intelligence and reasoning::statements and conclusions': { subject: 'General Intelligence & Reasoning', chapter: 'Conclusions and Decision Making' },
  'general intelligence and reasoning::course of action': { subject: 'General Intelligence & Reasoning', chapter: 'Conclusions and Decision Making' },
  'general intelligence and reasoning::analytical decision making': { subject: 'General Intelligence & Reasoning', chapter: 'Conclusions and Decision Making' },
  'general intelligence and reasoning::clock and calendar': { subject: 'Mathematics', chapter: 'Calendar and Clock' },
  'general intelligence and reasoning::data sufficiency': { subject: 'General Intelligence & Reasoning', chapter: 'Data Interpretation and Sufficiency' },
  'general intelligence and reasoning::similarity and differences': { subject: 'General Intelligence & Reasoning', chapter: 'Similarities and Differences' },
  'general intelligence and reasoning::mathematical inequalities': { subject: 'General Intelligence & Reasoning', chapter: 'Mathematical Operations' },
  'general intelligence and reasoning::general': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning', ai: true },
  'general intelligence and reasoning::reasoning': { subject: 'General Intelligence & Reasoning', chapter: 'Analytical Reasoning', ai: true },
  'general intelligence and reasoning::passage based questions': { subject: 'General Intelligence & Reasoning', chapter: 'Statement — Arguments and Assumptions', ai: true },
  // Mislabelled GK inside Reasoning tag
  'general intelligence and reasoning::art and culture': { subject: 'General Awareness & Current Affairs', chapter: 'Culture' },
  'general intelligence and reasoning::famous people': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general intelligence and reasoning::plant kingdom': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general intelligence and reasoning::hydrosphere': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },
  'general intelligence and reasoning::atmosphere': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },
  'general intelligence and reasoning::terrestrial ecosystem': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },
  'general intelligence and reasoning::energy and environment': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },
  'general intelligence and reasoning::energy resources': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },
  'general intelligence and reasoning::environmental issues': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance' },

  // General Awareness & Current Affairs (7 chapters)
  'general awareness and current affairs::sports': { subject: 'General Awareness & Current Affairs', chapter: 'Sports' },
  'general awareness and current affairs::polity': { subject: 'General Awareness & Current Affairs', chapter: 'Politics' },
  'general awareness and current affairs::indian polity': { subject: 'General Awareness & Current Affairs', chapter: 'Politics' },
  'general awareness and current affairs::indian constitution': { subject: 'General Awareness & Current Affairs', chapter: 'Politics' },
  'general awareness and current affairs::government policies and schemes': { subject: 'General Awareness & Current Affairs', chapter: 'Politics' },
  'general awareness and current affairs::business and economy': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::economy': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::rbi': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::banking history or facts': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::financial organisations': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::banking abbreviations': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::rrbs and nabard': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::budget': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::banking committees and recommendations': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::financial markets': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::acquisitions and merger': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::bank headquarters': { subject: 'General Awareness & Current Affairs', chapter: 'Economics' },
  'general awareness and current affairs::art and culture': { subject: 'General Awareness & Current Affairs', chapter: 'Culture' },
  'general awareness and current affairs::films and entertainment': { subject: 'General Awareness & Current Affairs', chapter: 'Culture' },
  'general awareness and current affairs::famous places': { subject: 'General Awareness & Current Affairs', chapter: 'Culture' },
  'general awareness and current affairs::books and authors': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::famous people': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::person in news': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::appointments and resignations': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::cm and governors': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::obituaries': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::awards and honours': { subject: 'General Awareness & Current Affairs', chapter: 'Personalities' },
  'general awareness and current affairs::science and technology': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general awareness and current affairs::science technology and inventions': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general awareness and current affairs::defence': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general awareness and current affairs::introduction to computers': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general awareness and current affairs::hardware': { subject: 'General Awareness & Current Affairs', chapter: 'Science and Technology' },
  'general awareness and current affairs::biology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general awareness and current affairs::human physiology': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general awareness and current affairs::animal kingdom': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general awareness and current affairs::health and disease': { subject: 'General Science', chapter: 'Life Sciences — 10th level (CBSE)' },
  'general awareness and current affairs::chemistry': { subject: 'General Science', chapter: 'Chemistry — 10th level (CBSE)' },
  'general awareness and current affairs::general': { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance', ai: true },
};

const RE_SQRT = /\b(square\s*roots?|cube\s*roots?)\b|√|\\sqrt/i;
const RE_LCM = /\b(l\.?\s*c\.?\s*m\.?|least\s+common\s+multiple)\b/i;
const RE_HCF = /\b(h\.?\s*c\.?\s*f\.?|g\.?\s*c\.?\s*d\.?|highest\s+common\s+factor|greatest\s+common\s+(divisor|factor))\b/i;
const RE_DECIMALS = /\b(decimals?|recurring\s+decimal)\b/i;
const RE_FRACTIONS = /\b(fractions?|numerator|denominator)\b/i;
const RE_PIPES = /\b(pipes?|cisterns?|inlet|outlet|fills?\s+the\s+tank|empties?\s+the\s+tank)\b/i;

export function classifyGroupDQuestion(q: {
  subject?: string | null;
  section?: string | null;
  chapter?: string | null;
  question?: string | null;
}): BaseClassification {
  const sNorm = normTag(q.subject);
  const cNorm = normTag(q.chapter);
  const qText = String(q.question || '');
  const rawTag = `${String(q.subject || '').trim() || '(empty)'} :: ${String(q.chapter || '').trim() || '(empty)'}`;
  const key = `${sNorm}::${cNorm}`;

  const exact = EXACT_GROUP_D_MAP[key];
  if (exact) {
    if (exact.split === 'SIMPLIF' && RE_SQRT.test(qText)) {
      return { subject: 'Mathematics', chapter: 'Square Root', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'WORK' && RE_PIPES.test(qText)) {
      return { subject: 'Mathematics', chapter: 'Pipes and Cisterns', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'NUM_SYS') {
      if (RE_HCF.test(qText) && !RE_LCM.test(qText)) {
        return { subject: 'Mathematics', chapter: 'HCF', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      if (RE_LCM.test(qText)) {
        return { subject: 'Mathematics', chapter: 'LCM', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      if (RE_DECIMALS.test(qText) && !/\bfraction/i.test(qText)) {
        return { subject: 'Mathematics', chapter: 'Decimals', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      if (RE_FRACTIONS.test(qText) && !RE_DECIMALS.test(qText)) {
        return { subject: 'Mathematics', chapter: 'Fractions', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
    }
    return {
      subject: exact.subject,
      chapter: exact.chapter,
      stage: 'EXACT_MAP',
      needsAiReview: Boolean(exact.ai),
      sourceTag: rawTag,
    };
  }

  // Known GA geo/history/env/international affairs tags under General Awareness & Current Affairs
  if (sNorm === 'general awareness and current affairs') {
    const gaWords: Array<[string, RegExp]> = [
      ['Economics', /\b(econom|budget|gdp|rbi|bank|inflation|gst|tax|fiscal|monetary|sebi|nabard)\b/i],
      ['Politics', /\b(polit|constitut|parliament|lok sabha|rajya sabha|article|amendment|panchayat|policy|policies|scheme|yojana)\b/i],
      ['Sports', /\b(sport|cricket|olympic|hockey|badminton|football|tennis|chess|medal)\b/i],
      ['Culture', /\b(culture|dance|festival|temple|heritage|monument|music|architecture|films)\b/i],
      ['Personalities', /\b(author|books|award|person|appoint|governor|obituar|nobel)\b/i],
      ['Science and Technology', /\b(science|technolog|isro|space|drdo|satellite|defence|computer|robot)\b/i],
    ];
    const m = matchWordBoundaryRule(`${cNorm} ${qText}`, gaWords);
    return {
      subject: 'General Awareness & Current Affairs',
      chapter: m || 'Other subjects of national and international importance',
      stage: cNorm && cNorm !== 'general' ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK',
      needsAiReview: !cNorm || cNorm === 'general',
      sourceTag: rawTag,
    };
  }

  // Specialized engineering/trade subjects (Fitter, Electrical, Thermodynamics, Fluid, Sensors) -> Physics/Science (flag rare ones for AI)
  if (['fitter', 'engineering mechanics', 'electrical machines', 'electrical and electronics measurements', 'electrician and wireman', 'electromagnetic theory', 'electronic mechanic', 'fluid mechanics', 'heat transfer', 'power systems', 'refrigeration and ac mechanic', 'sensors and industrial instrumentation', 'thermodynamics', 'basic science and engineering'].includes(sNorm)) {
    return {
      subject: 'General Science',
      chapter: 'Physics — 10th level (CBSE)',
      stage: 'EXACT_MAP',
      needsAiReview: true,
      sourceTag: rawTag,
    };
  }
  if (['agriculture officer', 'agriculture and rural development', 'environment and ecology', 'people development and environment', 'nursing'].includes(sNorm)) {
    return {
      subject: 'General Science',
      chapter: 'Life Sciences — 10th level (CBSE)',
      stage: 'EXACT_MAP',
      needsAiReview: true,
      sourceTag: rawTag,
    };
  }
  if (['general aptitude'].includes(sNorm)) {
    return { subject: 'Mathematics', chapter: 'Number System', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (['social studies', 'empire', 'constitutional law', 'education', 'educational studies', 'child development and pedagogy', 'physical education', 'management', 'hr officer', 'income tax', 'law officer', 'banking and financial institutions', 'telangana ca', 'english', 'reading and writing'].includes(sNorm)) {
    return { subject: 'General Awareness & Current Affairs', chapter: 'Other subjects of national and international importance', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }

  return {
    subject: 'General Awareness & Current Affairs',
    chapter: 'Other subjects of national and international importance',
    stage: 'UNMAPPED',
    needsAiReview: true,
    sourceTag: rawTag,
  };
}
