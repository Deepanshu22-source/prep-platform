import { BaseClassification, matchWordBoundaryRule, normTag } from './taxonomyHelpers';

/**
 * Canonical Stage 1 + Stage 2 Taxonomy Classifier for SSC GD Constable (32,000 Questions).
 */

const EXACT_SSC_GD_MAP: Record<string, { subject: string; chapter: string; split?: 'INTEREST' | 'PL' | 'MENS' | 'NUM_SYS' | 'PUZZLE' | 'ENGLISH' | 'NONVERBAL' | 'HINDI_VAKYA'; ai?: boolean }> = {
  // Elementary Mathematics (17 chapters)
  'quantitative aptitude::profit and loss': { subject: 'Elementary Mathematics', chapter: 'Profit and Loss', split: 'PL' },
  'quantitative aptitude::simplification': { subject: 'Elementary Mathematics', chapter: 'Simplification & BODMAS' },
  'quantitative aptitude::number system': { subject: 'Elementary Mathematics', chapter: 'Number System (Integers, Decimals & Fractions)', split: 'NUM_SYS' },
  'mathematics::number system': { subject: 'Elementary Mathematics', chapter: 'Number System (Integers, Decimals & Fractions)', split: 'NUM_SYS' },
  'quantitative aptitude::speed time and distance': { subject: 'Elementary Mathematics', chapter: 'Time, Speed and Distance (Trains, Boats & Streams)' },
  'quantitative aptitude::time and work': { subject: 'Elementary Mathematics', chapter: 'Time and Work' },
  'quantitative aptitude::interest': { subject: 'Elementary Mathematics', chapter: 'Simple Interest', split: 'INTEREST' },
  'quantitative aptitude::mensuration': { subject: 'Elementary Mathematics', chapter: 'Mensuration 2D: Area & Perimeter', split: 'MENS' },
  'mathematics::three dimensional geometry': { subject: 'Elementary Mathematics', chapter: 'Mensuration 3D: Volume & Surface Area' },
  'quantitative aptitude::ratio and proportion': { subject: 'Elementary Mathematics', chapter: 'Ratio and Proportion' },
  'quantitative aptitude::mixture problems': { subject: 'Elementary Mathematics', chapter: 'Ratio and Proportion' },
  'quantitative aptitude::unitary method': { subject: 'Elementary Mathematics', chapter: 'Ratio and Proportion' },
  'quantitative aptitude::problem on age': { subject: 'Elementary Mathematics', chapter: 'Ratio and Proportion' },
  'quantitative aptitude::percentage': { subject: 'Elementary Mathematics', chapter: 'Percentage' },
  'quantitative aptitude::average': { subject: 'Elementary Mathematics', chapter: 'Average' },
  'quantitative aptitude::elementary statistics': { subject: 'Elementary Mathematics', chapter: 'Average' },
  'quantitative aptitude::standard deviation': { subject: 'Elementary Mathematics', chapter: 'Average' },
  'mathematics::statistics': { subject: 'Elementary Mathematics', chapter: 'Average' },
  'quantitative aptitude::algebra': { subject: 'Elementary Mathematics', chapter: 'Basic Algebra & Linear Equations' },
  'quantitative aptitude::geometry': { subject: 'Elementary Mathematics', chapter: 'Geometry: Lines, Angles, Triangles & Circles' },
  'quantitative aptitude::trigonometry': { subject: 'Elementary Mathematics', chapter: 'Geometry: Lines, Angles, Triangles & Circles' },
  'quantitative aptitude::progression': { subject: 'Elementary Mathematics', chapter: 'Number System (Integers, Decimals & Fractions)' },
  'quantitative aptitude::number series': { subject: 'Elementary Mathematics', chapter: 'Number System (Integers, Decimals & Fractions)' },
  'quantitative aptitude::probability': { subject: 'Elementary Mathematics', chapter: 'Percentage' },
  'quantitative aptitude::quantitative aptitude': { subject: 'Elementary Mathematics', chapter: 'Simplification & BODMAS', ai: true },
  'quantitative aptitude::': { subject: 'Elementary Mathematics', chapter: 'Simplification & BODMAS', ai: true },
  'general aptitude::numerical ability': { subject: 'Elementary Mathematics', chapter: 'Simplification & BODMAS', ai: true },

  // Data Interpretation
  'data interpretation::tabulation': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },
  'data interpretation::pie chart': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },
  'data interpretation::bar graph': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },
  'data interpretation::line graph': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },
  'data interpretation::bar graph and pie chart': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },
  'data interpretation::': { subject: 'Elementary Mathematics', chapter: 'Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)' },

  // General Intelligence and Reasoning (22 chapters)
  'logical reasoning::series': { subject: 'General Intelligence and Reasoning', chapter: 'Series Completion (Number, Letter & Figural)' },
  'logical reasoning::missing number': { subject: 'General Intelligence and Reasoning', chapter: 'Series Completion (Number, Letter & Figural)' },
  'logical reasoning::arrangement and pattern': { subject: 'General Intelligence and Reasoning', chapter: 'Alphabet Test & Word Formation' },
  'logical reasoning::alphabet or word test': { subject: 'General Intelligence and Reasoning', chapter: 'Alphabet Test & Word Formation' },
  'logical reasoning::analogy': { subject: 'General Intelligence and Reasoning', chapter: 'Analogies (Semantic, Number & Figural)' },
  'logical reasoning::non verbal reasoning': { subject: 'General Intelligence and Reasoning', chapter: 'Visual Reasoning & Image Analysis', split: 'NONVERBAL' },
  'logical reasoning::coding decoding': { subject: 'General Intelligence and Reasoning', chapter: 'Coding-Decoding (Letter & Number Coding)' },
  'logical reasoning::seating arrangement': { subject: 'General Intelligence and Reasoning', chapter: 'Number Ranking & Sequence' },
  'logical reasoning::ordering and ranking': { subject: 'General Intelligence and Reasoning', chapter: 'Number Ranking & Sequence' },
  'logical reasoning::puzzle': { subject: 'General Intelligence and Reasoning', chapter: 'Decision-Making & Problem Solving', split: 'PUZZLE' },
  'logical reasoning::syllogism': { subject: 'General Intelligence and Reasoning', chapter: 'Syllogism (Logical Statements)' },
  'logical reasoning::blood relations': { subject: 'General Intelligence and Reasoning', chapter: 'Blood Relations (Family Tree & Relationships)' },
  'logical reasoning::classification': { subject: 'General Intelligence and Reasoning', chapter: 'Classification & Odd One Out' },
  'logical reasoning::similarity and differences': { subject: 'General Intelligence and Reasoning', chapter: 'Classification & Odd One Out' },
  'logical reasoning::venn diagram': { subject: 'General Intelligence and Reasoning', chapter: 'Venn Diagrams' },
  'logical reasoning::clock and calendar': { subject: 'General Intelligence and Reasoning', chapter: 'Logical Sequence & Relationship Concepts' },
  'logical reasoning::mathematical inequalities': { subject: 'General Intelligence and Reasoning', chapter: 'Mathematical Operations & Symbolic Logic' },
  'logical reasoning::logical reasoning': { subject: 'General Intelligence and Reasoning', chapter: 'Decision-Making & Problem Solving', ai: true },
  'logical reasoning::': { subject: 'General Intelligence and Reasoning', chapter: 'Series Completion (Number, Letter & Figural)', ai: true },
  'verbal reasoning::statements and conclusions': { subject: 'General Intelligence and Reasoning', chapter: 'Statement and Conclusion' },
  'general aptitude::verbal ability': { subject: 'General Intelligence and Reasoning', chapter: 'Statement and Assumption', ai: true },

  // English Language (12 chapters)
  'english::cloze test': { subject: 'English Language', chapter: 'Cloze Test' },
  'english::reading comprehension': { subject: 'English Language', chapter: 'Reading Comprehension Passages' },
  'english::vocabulary': { subject: 'English Language', chapter: 'Synonyms and Antonyms', split: 'ENGLISH' },
  'english::grammar': { subject: 'English Language', chapter: 'Error Detection & Spotting Errors', split: 'ENGLISH' },
  'english::verbal ability': { subject: 'English Language', chapter: 'Fill in the Blanks (Prepositions, Articles, Tenses)', split: 'ENGLISH' },
  'english::english': { subject: 'English Language', chapter: 'Synonyms and Antonyms', split: 'ENGLISH', ai: true },
  'english::': { subject: 'English Language', chapter: 'Synonyms and Antonyms', split: 'ENGLISH', ai: true },
  'english::literature': { subject: 'English Language', chapter: 'Synonyms and Antonyms', ai: true },
  'spoken english::idioms and phrases': { subject: 'English Language', chapter: 'Idioms and Phrases' },
  'spoken english::spellings': { subject: 'English Language', chapter: 'Spelling Detection (Correct & Misspelt Words)' },

  // General Hindi (8 chapters)
  'हिन्दी::वाक्य': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)', split: 'HINDI_VAKYA' },
  'हिन्दी::वाक्यांश के लिए एक शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'अनेक शब्दों के लिए एक शब्द (One Word Substitution)' },
  'हिन्दी::पाठ बोधन': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'गद्यांश पर आधारित प्रश्न (Reading Comprehension)' },
  'हिन्दी::गद्यांश': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'गद्यांश पर आधारित प्रश्न (Reading Comprehension)' },
  'हिंदी::cloze test': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'गद्यांश पर आधारित प्रश्न (Reading Comprehension)' },
  'हिन्दी::शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी साहित्य::शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::पर्यायवाची शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'विलोम एवं पर्यायवाची शब्द (Antonyms & Synonyms)' },
  'हिन्दी::विलोम शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'विलोम एवं पर्यायवाची शब्द (Antonyms & Synonyms)' },
  'हिन्दी::अनेकार्थक': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'विलोम एवं पर्यायवाची शब्द (Antonyms & Synonyms)' },
  'हिन्दी::समश्रुत भिन्नार्थक': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'विलोम एवं पर्यायवाची शब्द (Antonyms & Synonyms)' },
  'हिन्दी::मुहावरे': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'मुहावरे एवं लोकोक्तियां (Idioms & Proverbs)' },
  'हिन्दी::लोकोक्ति': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'मुहावरे एवं लोकोक्तियां (Idioms & Proverbs)' },
  'हिन्दी::वर्ण विचार': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::शब्द-भेद': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::विकारी शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::अविकारी शब्द': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::लिंग': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::कारक': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::वचन': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::काल': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::काल रूपांतरण': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::वाच्य परिवर्तन': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)' },
  'हिन्दी::रिक्त स्थानों की पूर्ति': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'रिक्त स्थान की पूर्ति (Fill in the Blanks)' },
  'हिन्दी::वाक्यगत अशुद्धियाँ': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'वर्तनी एवं वाक्य शुद्धि (Spelling & Sentence Correction)' },
  'हिन्दी::उपसर्ग': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'संधि, समास एवं उपसर्ग-प्रत्यय' },
  'हिन्दी::प्रत्यय': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'संधि, समास एवं उपसर्ग-प्रत्यय' },
  'हिन्दी::संधि': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'संधि, समास एवं उपसर्ग-प्रत्यय' },
  'हिंदी::': { subject: 'General Hindi (सामान्य हिंदी)', chapter: 'सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)', split: 'HINDI_VAKYA', ai: true },

  // General Knowledge & General Awareness (19 chapters)
  'general knowledge::polity': { subject: 'General Knowledge and General Awareness', chapter: 'Constitution of India, Fundamental Rights & Duties, DPSP' },
  'general knowledge::economy': { subject: 'General Knowledge and General Awareness', chapter: 'Basic Economics, Union Budget & Banking Basics' },
  'general knowledge::art and culture': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'general knowledge::capitals and currencies': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'legal aspects of business::goods and services tax (gst)': { subject: 'General Knowledge and General Awareness', chapter: 'Basic Economics, Union Budget & Banking Basics' },
  'general knowledge::art & culture': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'general knowledge::famous places': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'general knowledge::first in india/world': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'general knowledge::abbreviations': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols' },
  'general knowledge::sports': { subject: 'General Knowledge and General Awareness', chapter: 'Sports Events, Tournaments & Awards' },
  'general knowledge::awards and honours': { subject: 'General Knowledge and General Awareness', chapter: 'Sports Events, Tournaments & Awards' },
  'general knowledge::indian geography': { subject: 'General Knowledge and General Awareness', chapter: 'Indian Geography (Rivers, Mountains, Climate & Soil)' },
  'general knowledge::geography (world geography)': { subject: 'General Knowledge and General Awareness', chapter: 'World Geography & Natural Resources' },
  'general knowledge::ancient history': { subject: 'General Knowledge and General Awareness', chapter: 'Ancient & Medieval Indian History' },
  'general knowledge::medieval history': { subject: 'General Knowledge and General Awareness', chapter: 'Ancient & Medieval Indian History' },
  'general knowledge::modern india (national movement )': { subject: 'General Knowledge and General Awareness', chapter: 'Modern Indian History & Freedom Movement' },
  'general knowledge::modern india (pre-congress phase)': { subject: 'General Knowledge and General Awareness', chapter: 'Modern Indian History & Freedom Movement' },
  'general knowledge::post independence events': { subject: 'General Knowledge and General Awareness', chapter: 'Modern Indian History & Freedom Movement' },
  'general knowledge::world history': { subject: 'General Knowledge and General Awareness', chapter: 'Important Historical Revolutions & Personalities' },
  'general knowledge::famous people': { subject: 'General Knowledge and General Awareness', chapter: 'Important Historical Revolutions & Personalities' },
  'general knowledge::cm and governors': { subject: 'General Knowledge and General Awareness', chapter: 'Union Government: Parliament, President & Prime Minister' },
  'general knowledge::books and authors': { subject: 'General Knowledge and General Awareness', chapter: 'Books, Authors & Important National Days' },
  'general knowledge::days and events': { subject: 'General Knowledge and General Awareness', chapter: 'Books, Authors & Important National Days' },
  'general knowledge::ecology and environment': { subject: 'General Knowledge and General Awareness', chapter: 'World Geography & Natural Resources' },
  'general knowledge::government policies and schemes': { subject: 'General Knowledge and General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'general knowledge::committees and recommendation': { subject: 'General Knowledge and General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'general knowledge::science technology and inventions': { subject: 'General Knowledge and General Awareness', chapter: 'Scientific Inventions & Discoveries' },
  'general knowledge::defence': { subject: 'General Knowledge and General Awareness', chapter: 'National & International Current Affairs (Last 6–8 Months)' },
  'general knowledge::general knowledge': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols', ai: true },
  'general knowledge::': { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols', ai: true },

  'general science::biology': { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Biology Basics & Human Body' },
  'general science::chemistry': { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Physics & Chemistry Basics' },
  'general science::physics': { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Physics & Chemistry Basics' },
  'general science::invention and discoveries': { subject: 'General Knowledge and General Awareness', chapter: 'Scientific Inventions & Discoveries' },
  'general science::': { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Physics & Chemistry Basics', ai: true },

  'current affairs::sports': { subject: 'General Knowledge and General Awareness', chapter: 'Sports Events, Tournaments & Awards' },
  'current affairs::awards and honours': { subject: 'General Knowledge and General Awareness', chapter: 'Sports Events, Tournaments & Awards' },
  'current affairs::government policies and schemes': { subject: 'General Knowledge and General Awareness', chapter: 'Government Schemes & Welfare Initiatives' },
  'current affairs::polity': { subject: 'General Knowledge and General Awareness', chapter: 'Constitution of India, Fundamental Rights & Duties, DPSP' },
  'current affairs::business and economy': { subject: 'General Knowledge and General Awareness', chapter: 'Basic Economics, Union Budget & Banking Basics' },
  'current affairs::books and authors': { subject: 'General Knowledge and General Awareness', chapter: 'Books, Authors & Important National Days' },
  'current affairs::days and events': { subject: 'General Knowledge and General Awareness', chapter: 'Books, Authors & Important National Days' },
  'current affairs::world organisations': { subject: 'General Knowledge and General Awareness', chapter: 'Important National & International Organisations' },
  'current affairs::national organisations': { subject: 'General Knowledge and General Awareness', chapter: 'Important National & International Organisations' },
  'current affairs::indian geography': { subject: 'General Knowledge and General Awareness', chapter: 'Indian Geography (Rivers, Mountains, Climate & Soil)' },
  'current affairs::dams': { subject: 'General Knowledge and General Awareness', chapter: 'Indian Geography (Rivers, Mountains, Climate & Soil)' },
};

const RE_GD_ENGLISH: Array<[string, RegExp]> = [
  ['Cloze Test', /\bcloze\b|in the following passage.*some words have been deleted/i],
  ['Active and Passive Voice', /\b(active\s+voice|passive\s+voice)\b/i],
  ['Direct and Indirect Speech', /\b(direct\s+speech|indirect\s+speech|reported\s+speech)\b/i],
  ['Spelling Detection (Correct & Misspelt Words)', /\b(incorrectly\s+spelt|correctly\s+spelt|misspelt|wrongly\s+spelt|spelt\s+word)\b/i],
  ['One Word Substitution', /\b(substituted\s+for\s+the\s+given|one[- ]word\s+substitut|group\s+of\s+words)\b/i],
  ['Idioms and Phrases', /\b(idiom|proverb)\b/i],
  ['Synonyms and Antonyms', /\b(synonym|antonym|nearest\s+in\s+meaning|opposite\s+in\s+meaning|similar\s+in\s+meaning)\b/i],
  ['Error Detection & Spotting Errors', /\b(grammatical\s+error|contains?\s+(a\s+)?grammatical|segment\s+that\s+contains\s+a\s+grammatical)\b/i],
  ['Sentence Correction & Improvement', /\b(no\s+substitution\s+required|no\s+improvement|improve\s+the\s+underlined|substitute\s+the\s+underlined)\b/i],
  ['Fill in the Blanks (Prepositions, Articles, Tenses)', /\b(fill\s+in\s+the\s+blank|appropriate\s+word\s+to\s+fill|option\s+to\s+fill\s+in\s+the\s+blank)\b/i],
  ['Sentence Formation & Jumbles', /\b(jumbled\s+order|rearrange|meaningful\s+and\s+coherent)\b/i],
];

export function classifySscGdQuestion(q: {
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

  const exact = EXACT_SSC_GD_MAP[key];
  if (exact) {
    if (exact.split === 'INTEREST') {
      const ch = /\b(compound(ed)?|c\.?\s*i\.?)\b/i.test(qText) ? 'Compound Interest' : 'Simple Interest';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'PL') {
      const ch = /\b(discount|marked\s+price)\b/i.test(qText) ? 'Discount & Marked Price' : 'Profit and Loss';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'MENS') {
      const ch = /\b(volume|total\s+surface|curved\s+surface|lateral\s+surface|cylinder|cone|sphere|hemisphere|cuboid|cube|frustum)\b/i.test(qText)
        ? 'Mensuration 3D: Volume & Surface Area'
        : 'Mensuration 2D: Area & Perimeter';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'NUM_SYS') {
      const ch = /\b(l\.?\s*c\.?\s*m|h\.?\s*c\.?\s*f|g\.?\s*c\.?\s*d|least\s+common|highest\s+common|greatest\s+common)\b/i.test(qText)
        ? 'LCM and HCF'
        : 'Number System (Integers, Decimals & Fractions)';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'PUZZLE') {
      if (/\b(interchange|interchanging|correct\s+the\s+(given\s+)?equation|equation\s+correct|mathematical\s+signs?|stands\s+for|denotes|bodmas)\b|[+\-×÷=].*[+\-×÷=]/i.test(qText)) {
        return { subject: exact.subject, chapter: 'Mathematical Operations & Symbolic Logic', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      if (/\b(sitting\s+in\s+(a\s+)?(row|straight|circle|around)|facing\s+(the\s+)?(north|south|east|west|centre|center)|immediate\s+(left|right)|reach(es)?\s+.*\s+(before|after))\b/i.test(qText)) {
        return { subject: exact.subject, chapter: 'Number Ranking & Sequence', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      if (/(?<!sitting[^.]{0,50})\b(walks?\s+\d+|travels?\s+\d+|turns?\s+(to\s+)?(his|her\s+)?(left|right))\b.*\b(north|south|east|west|direction)\b/i.test(qText)) {
        return { subject: exact.subject, chapter: 'Direction Sense Test', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
      }
      return { subject: exact.subject, chapter: 'Decision-Making & Problem Solving', stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'NONVERBAL') {
      let ch = 'Visual Reasoning & Image Analysis';
      if (/\b(mirror|water\s+image)\b/i.test(qText)) ch = 'Mirror and Water Images';
      else if (/\b(embedded|hidden)\b/i.test(qText)) ch = 'Embedded Figures';
      else if (/\bpaper\b.*\b(fold|cut)/i.test(qText)) ch = 'Paper Folding and Cutting';
      else if (/\b(complete\s+the\s+figure|figure\s+pattern|pattern)\b/i.test(qText)) ch = 'Figure Completion & Pattern Assembly';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    if (exact.split === 'ENGLISH') {
      const ch = matchWordBoundaryRule(qText, RE_GD_ENGLISH) || exact.chapter;
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: Boolean(exact.ai), sourceTag: rawTag };
    }
    if (exact.split === 'HINDI_VAKYA') {
      let ch = exact.chapter;
      if (/रिक्त स्थान/.test(qText)) ch = 'रिक्त स्थान की पूर्ति (Fill in the Blanks)';
      else if (/गद्यांश/.test(qText)) ch = 'गद्यांश पर आधारित प्रश्न (Reading Comprehension)';
      else if (/अशुद्ध|शुद्ध वाक्य|वर्तनी|त्रुटि/.test(qText)) ch = 'वर्तनी एवं वाक्य शुद्धि (Spelling & Sentence Correction)';
      return { subject: exact.subject, chapter: ch, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
    return { subject: exact.subject, chapter: exact.chapter, stage: 'EXACT_MAP', needsAiReview: Boolean(exact.ai), sourceTag: rawTag };
  }

  // Domain fallbacks for SSC GD
  if (sNorm === 'current affairs') {
    return { subject: 'General Knowledge and General Awareness', chapter: 'National & International Current Affairs (Last 6–8 Months)', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['biology', 'nursing'].includes(sNorm)) {
    return { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Biology Basics & Human Body', stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
  }
  if (['physics', 'chemistry', 'basic science and engineering', 'fitter', 'power systems', 'draftsman', 'electronic devices', 'irrigation engineering'].includes(sNorm)) {
    return { subject: 'General Knowledge and General Awareness', chapter: 'General Science: Physics & Chemistry Basics', stage: 'EXACT_MAP', needsAiReview: ['draftsman', 'fitter', 'irrigation engineering'].includes(sNorm), sourceTag: rawTag };
  }
  if (['history', 'empire', 'emergence of regional powers'].includes(sNorm)) {
    const isMod = cNorm.includes('modern') || cNorm.includes('maratha');
    return { subject: 'General Knowledge and General Awareness', chapter: isMod ? 'Modern Indian History & Freedom Movement' : 'Ancient & Medieval Indian History', stage: cNorm ? 'EXACT_MAP' : 'WORD_BOUNDARY_FALLBACK', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['political science', 'constitutional law', 'crpc', 'law officer', 'andhra predesh gk'].includes(sNorm)) {
    return { subject: 'General Knowledge and General Awareness', chapter: 'Constitution of India, Fundamental Rights & Duties, DPSP', stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
  }
  if (['banking and financial awareness', 'banking and financial institutions', 'economy', 'economic and social issues', 'income tax', 'accountancy', 'बिजनेस स्टडीज', 'business environment and international business'].includes(sNorm)) {
    return { subject: 'General Knowledge and General Awareness', chapter: 'Basic Economics, Union Budget & Banking Basics', stage: 'EXACT_MAP', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (['environmental studies', 'environmental science', 'people development and environment', 'social studies', 'geography', 'madhya pradesh gk', 'madhya pradesh ca'].includes(sNorm)) {
    const ch = cNorm.includes('culture') || cNorm.includes('places') ? 'Static GK: Countries, Capitals, Currencies & National Symbols'
      : cNorm.includes('polity') ? 'Constitution of India, Fundamental Rights & Duties, DPSP'
      : cNorm.includes('econom') ? 'Basic Economics, Union Budget & Banking Basics'
      : cNorm.includes('organization') ? 'Important National & International Organisations'
      : 'World Geography & Natural Resources';
    return { subject: 'General Knowledge and General Awareness', chapter: ch, stage: 'EXACT_MAP', needsAiReview: !cNorm, sourceTag: rawTag };
  }
  if (sNorm === 'physical education') {
    return { subject: 'General Knowledge and General Awareness', chapter: 'Sports Events, Tournaments & Awards', stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
  }
  if (['sociology', 'agriculture and rural development', 'agriculture officer', 'teaching aptitude', 'higher education system', 'history, politics and economics of education', 'child development and pedagogy', 'science and technology', 'computer awareness', 'operating systems', 'insurance awareness', 'communication'].includes(sNorm)) {
    return { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols', stage: 'WORD_BOUNDARY_FALLBACK', needsAiReview: true, sourceTag: rawTag };
  }

  return { subject: 'General Knowledge and General Awareness', chapter: 'Static GK: Countries, Capitals, Currencies & National Symbols', stage: 'UNMAPPED', needsAiReview: true, sourceTag: rawTag };
}
