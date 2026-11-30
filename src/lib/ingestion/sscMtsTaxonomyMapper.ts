import { BaseClassification, matchWordBoundaryRule, normTag } from './taxonomyHelpers';

/**
 * Canonical Stage 1 + Stage 2 Taxonomy Classifier for SSC MTS (19,650 Questions).
 */

const EXACT_SSC_MTS_MAP: Record<string, { subject: string; chapter: string; split?: 'REASON_SERIES' | 'REASON_NONVERBAL' | 'ENGLISH'; ai?: boolean }> = {
  // Mathematical Ability (15 chapters)
  'quantitative aptitude::profit and loss': { subject: 'Numerical and Mathematical Ability', chapter: 'Profit and Loss (Discount & Marked Price)' },
  'quantitative aptitude::mensuration': { subject: 'Numerical and Mathematical Ability', chapter: 'Mensuration (Area, Perimeter & Volume)' },
  'quantitative aptitude::average': { subject: 'Numerical and Mathematical Ability', chapter: 'Average (Mean Calculation & Weighted Average)' },
  'quantitative aptitude::interest': { subject: 'Numerical and Mathematical Ability', chapter: 'Simple and Compound Interest' },
  'quantitative aptitude::speed time and distance': { subject: 'Numerical and Mathematical Ability', chapter: 'Time, Speed and Distance (Trains, Boats & Streams)' },
  'quantitative aptitude::simplification': { subject: 'Numerical and Mathematical Ability', chapter: 'Simplification (BODMAS, Fractions & Decimals)' },
  'quantitative aptitude::time and work': { subject: 'Numerical and Mathematical Ability', chapter: 'Time and Work (Work Efficiency & Wages)' },
  'quantitative aptitude::ratio and proportion': { subject: 'Numerical and Mathematical Ability', chapter: 'Ratio and Proportion (Partnership & Comparison)' },
  'quantitative aptitude::number system': { subject: 'Numerical and Mathematical Ability', chapter: 'Number System (Integers, LCM, HCF & Divisibility)' },
  'mathematics::number system': { subject: 'Numerical and Mathematical Ability', chapter: 'Number System (Integers, LCM, HCF & Divisibility)' },
  'quantitative aptitude::percentage': { subject: 'Numerical and Mathematical Ability', chapter: 'Percentage (Basic Percentage, Increase & Decrease)' },
  'quantitative aptitude::mixture problems': { subject: 'Numerical and Mathematical Ability', chapter: 'Mixture and Alligation (Ratio Mixtures)' },
  'quantitative aptitude::geometry': { subject: 'Numerical and Mathematical Ability', chapter: 'Geometry (Lines, Angles & Basic Figures)' },
  'mathematics::circles': { subject: 'Numerical and Mathematical Ability', chapter: 'Geometry (Lines, Angles & Basic Figures)' },
  'quantitative aptitude::algebra': { subject: 'Numerical and Mathematical Ability', chapter: 'Algebra (Basic Linear Equations & Identities)' },
  'quantitative aptitude::problem on age': { subject: 'Numerical and Mathematical Ability', chapter: 'Problems on Ages' },
  'quantitative aptitude::progression': { subject: 'Numerical and Mathematical Ability', chapter: 'Number System (Integers, LCM, HCF & Divisibility)' },
  'quantitative aptitude::number series': { subject: 'Numerical and Mathematical Ability', chapter: 'Number System (Integers, LCM, HCF & Divisibility)' },
  'quantitative aptitude::elementary statistics': { subject: 'Numerical and Mathematical Ability', chapter: 'Average (Mean Calculation & Weighted Average)' },
  'quantitative aptitude::standard deviation': { subject: 'Numerical and Mathematical Ability', chapter: 'Average (Mean Calculation & Weighted Average)' },
  'quantitative aptitude::tabulation': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'maths::problem solving and data analysis': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)', ai: true },
  'general aptitude::numerical ability': { subject: 'Numerical and Mathematical Ability', chapter: 'Number System (Integers, LCM, HCF & Divisibility)', ai: true },

  // Data Interpretation
  'data interpretation::tabulation': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::bar graph': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::pie chart': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::line graph': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::bar graph and pie chart': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::tabulation and bar graph': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::bar graph and line graph': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },
  'data interpretation::': { subject: 'Numerical and Mathematical Ability', chapter: 'Data Interpretation (Tables, Bar & Pie Graphs)' },

  // Reasoning Ability (15 chapters)
  'logical reasoning::series': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Number Series (Missing & Wrong Numbers)', split: 'REASON_SERIES' },
  'logical reasoning::missing number': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Number Series (Missing & Wrong Numbers)' },
  'logical reasoning::arrangement and pattern': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Alphabet & Letter Series' },
  'logical reasoning::alphabet or word test': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Alphabet & Letter Series' },
  'logical reasoning::analogy': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Analogy (Word, Number & Letter Analogy)' },
  'logical reasoning::coding decoding': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Coding-Decoding (Letter & Number Coding)' },
  'logical reasoning::non verbal reasoning': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Non-Verbal & Pattern Completion', split: 'REASON_NONVERBAL' },
  'logical reasoning::seating arrangement': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Order and Ranking (Position & Sequence)' },
  'logical reasoning::ordering and ranking': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Order and Ranking (Position & Sequence)' },
  'logical reasoning::clock and calendar': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Order and Ranking (Position & Sequence)' },
  'logical reasoning::puzzle': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Statement and Conclusion (Logical Decisions)' },
  'logical reasoning::syllogism': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Syllogism (Logical Statements & Conclusions)' },
  'logical reasoning::classification': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Classification (Odd One Out)' },
  'logical reasoning::similarity and differences': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Classification (Odd One Out)' },
  'verbal reasoning::statements and conclusions': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Statement and Conclusion (Logical Decisions)' },
  'general aptitude::verbal ability': { subject: 'Reasoning Ability and Problem Solving', chapter: 'Statement and Conclusion (Logical Decisions)', ai: true },

  // English Language (13 chapters)
  'english::cloze test': { subject: 'English Language and Comprehension', chapter: 'Cloze Test & Passage Grammar' },
  'english::reading comprehension': { subject: 'English Language and Comprehension', chapter: 'Reading Comprehension Passages' },
  'english::vocabulary': { subject: 'English Language and Comprehension', chapter: 'Synonyms & Antonyms (Vocabulary Usage)', split: 'ENGLISH' },
  'english::grammar': { subject: 'English Language and Comprehension', chapter: 'Error Detection & Spotting Grammatical Mistakes', split: 'ENGLISH' },
  'english::verbal ability': { subject: 'English Language and Comprehension', chapter: 'Parts of Speech & Fundamental Grammar', split: 'ENGLISH' },
  'spoken english::idioms and phrases': { subject: 'English Language and Comprehension', chapter: 'Idioms and Phrases' },
  'spoken english::spellings': { subject: 'English Language and Comprehension', chapter: 'Spelling Detection (Correct & Misspelt Words)' },

  // General Awareness (15 chapters)
  'general knowledge::art and culture': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'general knowledge::art & culture': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'art and culture::': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'general knowledge::famous places': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'general knowledge::capitals and currencies': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'general knowledge::first in india/world': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'general knowledge::famous people': { subject: 'General Awareness', chapter: 'National & International Awards' },
  'general knowledge::cm and governors': { subject: 'General Awareness', chapter: 'Indian Polity & Constitution of India' },
  'general knowledge::indian geography': { subject: 'General Awareness', chapter: 'Geography of India & Physical Features' },
  'general knowledge::geography (world geography)': { subject: 'General Awareness', chapter: 'Geography of India & Physical Features' },
  'general knowledge::polity': { subject: 'General Awareness', chapter: 'Indian Polity & Constitution of India' },
  'general knowledge::economy': { subject: 'General Awareness', chapter: 'Basics of Indian Economy' },
  'general knowledge::sports': { subject: 'General Awareness', chapter: 'Sports & Major Tournaments' },
  'general knowledge::ancient history': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::medieval history': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::modern india (national movement )': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::modern india (pre-congress phase)': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::post independence events': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::world history': { subject: 'General Awareness', chapter: 'Indian History (Ancient, Medieval & Modern)' },
  'general knowledge::books and authors': { subject: 'General Awareness', chapter: 'Books and Authors' },
  'general knowledge::awards and honours': { subject: 'General Awareness', chapter: 'National & International Awards' },
  'general knowledge::government policies and schemes': { subject: 'General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'general knowledge::committees and recommendation': { subject: 'General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'general knowledge::ecology and environment': { subject: 'General Awareness', chapter: 'Environment, Ecology & Biodiversity' },
  'general knowledge::days and events': { subject: 'General Awareness', chapter: 'Important National & International Days' },
  'general knowledge::science technology and inventions': { subject: 'General Awareness', chapter: 'General Science: Physics' },
  'general knowledge::defence': { subject: 'General Awareness', chapter: 'Current Affairs (National & International Events)' },

  'general science::biology': { subject: 'General Awareness', chapter: 'General Science: Biology' },
  'general science::chemistry': { subject: 'General Awareness', chapter: 'General Science: Chemistry' },
  'general science::physics': { subject: 'General Awareness', chapter: 'General Science: Physics' },
  'general science::invention and discoveries': { subject: 'General Awareness', chapter: 'General Science: Physics' },

  'current affairs::sports': { subject: 'General Awareness', chapter: 'Sports & Major Tournaments' },
  'current affairs::awards and honours': { subject: 'General Awareness', chapter: 'National & International Awards' },
  'current affairs::government policies and schemes': { subject: 'General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'current affairs::committees and recommendations': { subject: 'General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'current affairs::books and authors': { subject: 'General Awareness', chapter: 'Books and Authors' },
  'current affairs::days and events': { subject: 'General Awareness', chapter: 'Important National & International Days' },
  'current affairs::polity': { subject: 'General Awareness', chapter: 'Indian Polity & Constitution of India' },
  'current affairs::business and economy': { subject: 'General Awareness', chapter: 'Basics of Indian Economy' },
  'current affairs::art and culture': { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)' },
  'current affairs::films and entertainment': { subject: 'General Awareness', chapter: 'National & International Awards' },
  'current affairs::environment': { subject: 'General Awareness', chapter: 'Environment, Ecology & Biodiversity' },
  'current affairs::national park and wildlife sanctuary': { subject: 'General Awareness', chapter: 'Environment, Ecology & Biodiversity' },
};

const RE_ENGLISH_SPLIT: Array<[string, RegExp]> = [
  ['Cloze Test & Passage Grammar', /\bcloze\b|in the following passage.*some words have been deleted/i],
  ['Active and Passive Voice (Basic Voice Transformation)', /\b(active\s+voice|passive\s+voice)\b/i],
  ['Direct and Indirect Speech (Basic Narration)', /\b(direct\s+speech|indirect\s+speech|reported\s+speech)\b/i],
  ['Spelling Detection (Correct & Misspelt Words)', /\b(incorrectly\s+spelt|correctly\s+spelt|misspelt|wrongly\s+spelt|spelt\s+word)\b/i],
  ['One Word Substitution', /\b(substituted\s+for\s+the\s+given|one[- ]word\s+substitut|group\s+of\s+words)\b/i],
  ['Idioms and Phrases', /\b(idiom|proverb)\b/i],
  ['Synonyms & Antonyms (Vocabulary Usage)', /\b(synonym|antonym|nearest\s+in\s+meaning|opposite\s+in\s+meaning|similar\s+in\s+meaning)\b/i],
  ['Error Detection & Spotting Grammatical Mistakes', /\b(grammatical\s+error|contains?\s+(a\s+)?grammatical|segment\s+that\s+contains\s+a\s+grammatical)\b/i],
  ['Sentence Improvement & Correction', /\b(no\s+substitution\s+required|no\s+improvement|improve\s+the\s+underlined|most\s+appropriate\s+option\s+to\s+substitute)\b/i],
  ['Fill in the Blanks (Prepositions, Articles & Context)', /\b(fill\s+in\s+the\s+blank|appropriate\s+word\s+to\s+fill|select\s+the\s+most\s+appropriate\s+option\s+to\s+fill)\b/i],
  ['Sentence Structure & Correction', /\b(jumbled\s+order|rearrange|meaningful\s+and\s+coherent)\b/i],
];

export function classifySscMtsQuestion(q: {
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

  const exact = EXACT_SSC_MTS_MAP[key];
  if (exact) {
    if (exact.split === 'REASON_SERIES') {
      const ch = /\b[a-z]{2,}\s*[,:]\s*[a-z]{2,}\b/i.test(qText) && !/\b\d+,\s*\d+,\s*\d+\b/.test(qText)
        ? 'Alphabet & Letter Series'
        : 'Number Series (Missing & Wrong Numbers)';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'REASON_NONVERBAL') {
      let ch = 'Non-Verbal & Pattern Completion';
      if (/\b(mirror|water\s+image)\b/i.test(qText)) ch = 'Mirror and Water Images (Visual Reasoning)';
      else if (/\b(embedded|hidden)\b/i.test(qText)) ch = 'Embedded Figures & Hidden Shapes';
      else if (/\bpaper\b.*\b(fold|cut)/i.test(qText)) ch = 'Paper Folding and Cutting';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'ENGLISH') {
      const ch = matchWordBoundaryRule(qText, RE_ENGLISH_SPLIT) || exact.chapter;
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    return { subject: exact.subject, chapter: exact.chapter, stage: 'EXACT_MAP', needsAiReview: Boolean(exact.ai), sourceTag: rawTag };
  }

  // Domain defaults for subject families
  if (sNorm === 'current affairs') {
    return { subject: 'General Awareness', chapter: 'Current Affairs (National & International Events)', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['history', 'pastoralism and food production', 'art and architecture'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: sNorm === 'art and architecture' || cNorm === 'art and architecture' ? 'Static General Knowledge (States, Capitals & Monuments)' : 'Indian History (Ancient, Medieval & Modern)', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['biology', 'life sciences', 'biotechnology'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'General Science: Biology', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['chemistry', 'chemical sciences'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'General Science: Chemistry', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['physics', 'electromagnetic theory', 'heat transfer', 'fluid mechanics', 'network theory', 'strength of materials', 'engineering materials science', 'basic science and engineering', 'irrigation engineering', 'industrial engineering', 'draftsman'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'General Science: Physics', stage: 'EXACT_MAP', needsAiReview: !cNorm || ['industrial engineering', 'draftsman', 'irrigation engineering', 'engineering materials science'].includes(sNorm), sourceTag: rawTag };
  }
  if (['banking and financial awareness', 'banking and financial institutions', 'economic and social issues', 'economy', 'accountancy', 'business studies', 'income-tax and corporate tax planning', 'marketing management'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'Basics of Indian Economy', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['environmental studies', 'environmental science', 'people development and environment'].includes(sNorm)) {
    const ch = cNorm.includes('polity') ? 'Indian Polity & Constitution of India'
      : cNorm.includes('geography') ? 'Geography of India & Physical Features'
      : cNorm.includes('culture') ? 'Static General Knowledge (States, Capitals & Monuments)'
      : cNorm.includes('people') || cNorm.includes('places') ? 'Static General Knowledge (States, Capitals & Monuments)'
      : 'Environment, Ecology & Biodiversity';
    return { subject: 'General Awareness', chapter: ch, stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['political science', 'ipc', 'law officer'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'Indian Polity & Constitution of India', stage: 'EXACT_MAP', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['social studies', 'geography', 'telangana gk'].includes(sNorm)) {
    const ch = cNorm.includes('history') ? 'Indian History (Ancient, Medieval & Modern)' : 'Geography of India & Physical Features';
    return { subject: 'General Awareness', chapter: ch, stage: 'EXACT_MAP', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['physical education'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'Sports & Major Tournaments', stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
  }
  if (['agriculture and rural development', 'agriculture officer', 'food technology'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'Geography of India & Physical Features', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (['computer awareness', 'electronic mechanic', 'science and technology', 'library science', 'education', 'child development and pedagogy', 'educational studies', 'madhya pradesh ca'].includes(sNorm)) {
    return { subject: 'General Awareness', chapter: 'Current Affairs (National & International Events)', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }

  // Empty-chapter fallbacks by domain (all flagged for Gemini Stage 3)
  if (sNorm === 'english') {
    const ch = matchWordBoundaryRule(qText, RE_ENGLISH_SPLIT) || 'Parts of Speech & Fundamental Grammar';
    return { subject: 'English Language and Comprehension', chapter: ch, stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (sNorm === 'logical reasoning') {
    return { subject: 'Reasoning Ability and Problem Solving', chapter: 'Order and Ranking (Position & Sequence)', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (sNorm === 'quantitative aptitude') {
    return { subject: 'Numerical and Mathematical Ability', chapter: 'Simplification (BODMAS, Fractions & Decimals)', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (sNorm === 'general science') {
    return { subject: 'General Awareness', chapter: 'General Science: Biology', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }
  if (sNorm === 'general knowledge') {
    return { subject: 'General Awareness', chapter: 'Static General Knowledge (States, Capitals & Monuments)', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }

  return {
    subject: 'General Awareness',
    chapter: 'Current Affairs (National & International Events)',
    stage: 'UNMAPPED',
    needsAiReview: true,
    sourceTag: rawTag,
  };
}
