import { SyllabusMap } from './syllabusChapterVerifier';
import { BaseClassification, matchWordBoundaryRule, normTag } from './taxonomyHelpers';

/**
 * Universal Multi-Exam Taxonomy Mapper.
 *
 * Works dynamically against ANY `ExamPhase`'s real `(Subject, Chapter[])` syllabus
 * stored in PostgreSQL — covering Banking (IBPS/SBI/RRB PO & Clerk), SSC (CGL/CHSL/CPO),
 * Railways, Boards (CBSE), Engineering/Medical (JEE/NEET), UPSC, and Admin PDF uploads.
 *
 * Strictly forbids raw `'si' | 'ci' | 'ratio' | 'art'` substring collisions.
 */

type DomainKind =
  | 'MATH'
  | 'DI'
  | 'REASONING'
  | 'ENGLISH'
  | 'HINDI'
  | 'COMPUTER'
  | 'ECONOMY_BANKING'
  | 'SCIENCE_PHYSICS'
  | 'SCIENCE_CHEMISTRY'
  | 'SCIENCE_BIOLOGY'
  | 'STATISTICS_JSO'
  | 'FINANCE_AAO'
  | 'GA';

interface ConceptRule {
  sourceChapters: string[];
  /** Candidate patterns matched ONLY against candidate DB chapter names (never against q.question!). */
  dbChapterPatterns: RegExp[];
  /** Optional scoped word-boundary question splitter when a phase separates sub-topics (e.g. SI vs CI, 2D vs 3D). */
  scopedSplitter?: Array<[RegExp, RegExp]>; // [questionRegex, preferredDbChapterNameRegex]
}

const CONCEPT_RULES: ConceptRule[] = [
  // ---- Quant & Math ----
  {
    sourceChapters: ['interest', 'simple interest', 'compound interest', 'simple and compound interest'],
    dbChapterPatterns: [/\bsimple\b.*\bcompound\b.*\binterest\b/i, /\bsimple\s+interest\b/i, /\bcompound\s+interest\b/i],
    scopedSplitter: [
      [/\b(compound(ed)?|c\.?\s*i\.?)\b/i, /\bcompound\s+interest\b/i],
      [/\b(simple\s+interest|s\.?\s*i\.?)\b/i, /\bsimple\s+interest\b/i],
    ],
  },
  {
    sourceChapters: ['mensuration', 'mensuration 2d', 'mensuration 3d'],
    dbChapterPatterns: [
      /\bmensuration\b/i,
      /\bprism|cylinder|cone|sphere|hemisphere|pyramid|parallelepiped\b/i,
      /\bplane\s+geometry\b/i,
    ],
    scopedSplitter: [
      [/\b(cone|sphere|hemisphere)\b/i, /\bcone.*sphere|mensuration.*3d|solid\s+mensuration\b/i],
      [/\b(cylinder|prism)\b/i, /\bprism.*cylinder|mensuration.*3d|solid\s+mensuration\b/i],
      [/\b(cuboid|parallelepiped|pyramid)\b/i, /\bparallelepiped|pyramid|mensuration.*3d|solid\s+mensuration\b/i],
      [/\b(volume|curved\s+surface|total\s+surface|lateral\s+surface|cone|sphere|cylinder|cuboid|cube|frustum|pyramid|prism)\b/i, /\b3d|solid|volume|cone|cylinder|sphere\b/i],
      [/\b(area|perimeter|circumference)\b/i, /\b2d|plane|mensuration\b/i],
    ],
  },
  {
    sourceChapters: ['geometry', 'circles', 'plane geometry'],
    dbChapterPatterns: [/^geometry:\s*circles|\bcircles?,\s*chords/i, /\bgeometry:\s*triangles\b/i, /\bgeometry\b/i, /\bplane\s+geometry\b/i],
    scopedSplitter: [
      [/\b(circles?|chords?|tangents?|secants?|circumference|arc|sector|cyclic\s+quadrilateral)\b/i, /^geometry:\s*circles|\bcircles?,\s*chords/i],
      [/\b(circles?|chords?|tangents?|secants?|circumference|arc|sector|cyclic\s+quadrilateral)\b/i, /\bcircles?\b/i],
      [/\b(triangles?|centroid|orthocentre|incentre|circumcentre|congruen|similar)\b/i, /\bgeometry:\s*triangles|\btriangles?\b/i],
    ],
  },
  {
    sourceChapters: ['trigonometry', 'heights and distances'],
    dbChapterPatterns: [/\bheights?\s+and\s+distances?\b/i, /\btrigonometr/i],
    scopedSplitter: [
      [/\b(angle\s+of\s+elevation|angle\s+of\s+depression|shadow|tower|lighthouse|height\s+of)\b/i, /\bheights?\s+and\s+distances?\b/i],
      [/\b(identit|complementary|90\s*[°\-]|sec²|cosec²|tan²|sin²|cos²|\^2)\b/i, /\bstandard\s+trigonometric\s+identities|\bidentities\b/i],
      [/\b(sin\s*[θa-z0-9°]|cos\s*[θa-z0-9°]|tan\s*[θa-z0-9°]|cot|sec|cosec)\b/i, /\btrigonometr.*ratio|\btrigonometr/i],
    ],
  },
  {
    sourceChapters: ['profit and loss', 'discount'],
    dbChapterPatterns: [/\bprofit\b.*\bloss\b/i, /\bcommercial\s+arithmetic\b/i, /\bdiscount\b/i],
    scopedSplitter: [
      [/\b(discount|marked\s+price|list\s+price|successive\s+discount)\b/i, /\bdiscount\b/i],
    ],
  },
  {
    sourceChapters: ['simplification', 'approximation', 'surds and indices'],
    dbChapterPatterns: [
      /\bapproximation\b/i,
      /\bsimplification\b/i,
      /\bbodmas\b/i,
      /\belementary\s+surds\b/i,
      /\bsurds?\b/i,
      /\bsquare\s+roots?\b/i,
      /\bnumber\s+system/i,
    ],
    scopedSplitter: [
      [/\bapproximate\s+value|\bwhat\s+approximate\b/i, /\bapproximation\b/i],
      [/\bsquare\s+root|√\d+|cube\s+root/i, /\bsquare\s+roots?\b/i],
      [/√|\\sqrt|\bsurd/i, /\belementary\s+surds|\bsurds\b/i],
    ],
  },
  {
    sourceChapters: ['percentage', 'percentages'],
    dbChapterPatterns: [/^percentage/i, /\bpercentage\b/i, /\bfundamental\s+arithmetic\b/i],
  },
  {
    sourceChapters: ['ratio and proportion', 'ratio and proportions', 'partnership'],
    dbChapterPatterns: [/\bratio\b.*\bproportion/i, /\bpercentage\s*&\s*ratio\b/i, /\bfundamental\s+arithmetic\b/i, /\bpartnership/i],
    scopedSplitter: [
      [/\b(partner|invested|investment|capital\s+of|profit\s+at\s+the\s+end|shared\s+the\s+profit)\b/i, /\bpartnership\b/i],
    ],
  },
  {
    sourceChapters: ['mixture problems', 'mixture and alligation'],
    dbChapterPatterns: [/\bmixtures?\s+(and|&)\s+all/i, /\bmixtures?\b/i, /\balligation\b/i],
  },
  {
    sourceChapters: ['average', 'averages'],
    dbChapterPatterns: [/^averages?$/i, /\baverages?\b/i, /\bfundamental\s+arithmetic\b/i],
  },
  {
    sourceChapters: ['problem on age', 'problems on age', 'ages'],
    dbChapterPatterns: [/\bages?\b/i, /\blinear\s+equations?\b/i, /\bfundamental\s+arithmetic\b/i],
  },
  {
    sourceChapters: ['time and work', 'pipes and cisterns'],
    dbChapterPatterns: [/\bpipes?\s+(and|&)\s+cisterns?\b/i, /\bwork\s+and\s+time\b/i, /\btime\b.*\bwork\b/i, /\btime-based\s+problems\b/i],
    scopedSplitter: [
      [/\b(pipes?|cisterns?|inlet|outlet|tank\s+in)\b/i, /\bpipes?\b/i],
    ],
  },
  {
    sourceChapters: ['speed time and distance', 'time speed and distance', 'time and distance', 'boats and streams', 'trains'],
    dbChapterPatterns: [/\bboats?\b/i, /\btrains?\b/i, /\btime\b.*\bspeed\b.*\bdistance\b/i, /\btime\s+and\s+distance\b/i, /\btime-based\s+problems\b/i],
    scopedSplitter: [
      [/\b(boats?|streams?|upstream|downstream|still\s+water)\b/i, /\bboats?\b/i],
      [/\b(trains?|railway\s+platform|pole|bridge\s+of\s+length)\b/i, /\btrains?\b/i],
    ],
  },
  {
    sourceChapters: ['algebra'],
    dbChapterPatterns: [/\bschool\s+algebra\b|\balgebra\b/i, /\blinear\s+equations?\b/i, /\bquadratic\s+equations?\b/i],
    scopedSplitter: [
      [/\bquadratic|x\^2|x²|\bI\.\s*.*\bII\.\s*/i, /\bquadratic\b/i],
      [/\bgraph\b|\bordinate\b|\babscissa\b|\bline\s+represented\b|\bintersect\s+at\b/i, /\bgraphs?\s+of\s+linear|linear\s+equations?\b/i],
    ],
  },
  {
    sourceChapters: ['quadratic equations', 'linear equations'],
    dbChapterPatterns: [/\bquadratic\s+equations?\b/i, /\bgraphs?\s+of\s+linear\s+equations?\b/i, /\blinear\s+equations?\b/i, /\balgebra\b/i],
  },
  {
    sourceChapters: ['number series', 'progression', 'sequences and series'],
    dbChapterPatterns: [/\bwrong\s+number\s+series\b/i, /\bmissing\s+number\s+series\b/i, /\bnumber\s+series\b/i, /\bsequences?\s+and\s+series\b/i, /\bnumber\s+system/i, /\balgebra\b/i],
    scopedSplitter: [
      [/\bwrong\s+number\b|\bfind\s+the\s+wrong\b|\bincorrect\s+term\b/i, /\bwrong\s+number\s+series\b/i],
      [/\bmissing\s+number\b|\?\s*$/i, /\bmissing\s+number\s+series\b/i],
    ],
  },
  {
    sourceChapters: ['number system', 'fractions', 'decimals', 'hcf and lcm', 'lcm and hcf'],
    dbChapterPatterns: [/\blcm\b|\bhcf\b/i, /\bfractions?\b/i, /\bdecimals?\b/i, /\bsquare\s+roots?\b/i, /\bnumber\s+systems?\b/i],
    scopedSplitter: [
      [/\b(l\.?\s*c\.?\s*m|h\.?\s*c\.?\s*f|g\.?\s*c\.?\s*d|least\s+common|highest\s+common)\b/i, /\bhcf.*lcm|lcm.*hcf\b/i],
      [/\b(fractions?|numerator|denominator)\b/i, /\bfractions?\b/i],
    ],
  },
  {
    sourceChapters: ['probability'],
    dbChapterPatterns: [/\bprobability\b/i, /\bdata\s+probability\b/i],
  },
  {
    sourceChapters: ['permutation and combination'],
    dbChapterPatterns: [/\bpermutation\b/i, /\bdata\s+permutation\b/i],
  },
  {
    sourceChapters: ['elementary statistics', 'statistics', 'standard deviation'],
    dbChapterPatterns: [/\bmeasures?\s+of\s+central\s+tendency\b/i, /\bmeasures?\s+of\s+dispersion\b/i, /\bstatistical\b/i, /\bdata\s+interpretation\b/i],
  },
  {
    sourceChapters: ['quantity comparison', 'data sufficiency'],
    dbChapterPatterns: [/\bquantity\s+comparison\b/i, /\bcomparison\s+of\s+quantities\b/i, /\bdata\s+sufficiency\b/i],
    scopedSplitter: [
      [/\bquantity\s+(i|1|ii|2)\b/i, /\bquantity\s+comparison|comparison\s+of\s+quantities/i],
    ],
  },

  // ---- Data Interpretation ----
  {
    sourceChapters: ['pie chart', 'tabulation and pie chart', 'bar graph and pie chart'],
    dbChapterPatterns: [/\bpie\s+chart\b/i, /\bstatistical\s+graphs\b/i, /\bdata\s+interpretation\b/i, /\bstatistical\s+charts\b/i, /\btabular\b/i],
  },
  {
    sourceChapters: ['bar graph', 'bar graph and line graph', 'tabulation and bar graph'],
    dbChapterPatterns: [/\bbar\s+(graph|chart)\b/i, /\bstatistical\s+graphs\b/i, /\bdata\s+interpretation\b/i, /\bstatistical\s+charts\b/i],
  },
  {
    sourceChapters: ['line graph', 'tabulation and line graph'],
    dbChapterPatterns: [/\bline\s+(graph|chart)\b/i, /\bstatistical\s+graphs\b/i, /\bdata\s+interpretation\b/i, /\bstatistical\s+charts\b/i],
  },
  {
    sourceChapters: ['caselet di'],
    dbChapterPatterns: [/\bcaselet\b/i, /\bmixed\s+(graph\s+)?di\b/i, /\bdata\s+interpretation\b/i],
  },
  {
    sourceChapters: ['tabulation', 'table di', 'data interpretation', 'missing di', 'radar graph'],
    dbChapterPatterns: [/\btabular\b/i, /\btable\s+di\b/i, /\bmixed\s+(graph\s+)?di\b/i, /\bdata\s+interpretation\b/i, /\bstatistical\s+graphs\b/i, /\bstatistical\s+charts\b/i],
    scopedSplitter: [
      [/\bradar\b/i, /\bradar\b/i],
      [/\bmissing\b.*\btable|missing\s+data/i, /\bmissing\s+di\b/i],
    ],
  },

  // ---- Reasoning ----
  {
    sourceChapters: ['seating arrangement', 'linear seating arrangement', 'circular seating arrangement'],
    dbChapterPatterns: [/\bseating\s+arrangements?\b/i, /\blinear\s+arrangement\b/i, /\bcircular\s+arrangement\b/i, /\badvanced\s+seating\b/i, /\bpuzzles?\b/i],
    scopedSplitter: [
      [/\b(circular|around\s+a\s+circle|round\s+table)\b/i, /\bcircular\b/i],
      [/\b(square|rectangular\s+table)\b/i, /\bsquare\b/i],
      [/\b(row|line|north|straight\s+line)\b/i, /\blinear\b/i],
    ],
  },
  {
    sourceChapters: ['puzzle', 'puzzles and seating arrangement'],
    dbChapterPatterns: [/\bpuzzles?\b/i, /\badvanced\s+puzzles?\b/i, /\bproblem\s+solving\b/i],
    scopedSplitter: [
      [/\b(floor|storey|building)\b/i, /\bfloor\b/i],
      [/\b(box|boxes|stack)\b/i, /\bbox\b/i],
      [/\b(monday|tuesday|january|february|march|month|week|day)\b/i, /\bmonth|day|scheduling/i],
    ],
  },
  {
    sourceChapters: ['syllogism'],
    dbChapterPatterns: [/\bsyllogisms?\b/i, /\blogical\s+reasoning\b/i],
  },
  {
    sourceChapters: ['mathematical inequalities', 'inequalities'],
    dbChapterPatterns: [/\bcoded\s+inequalit/i, /\binequalit/i, /\bnumerical\s*&\s*symbolic\s+operations\b/i, /\bmathematical\s+operations\b/i],
  },
  {
    sourceChapters: ['coding decoding'],
    dbChapterPatterns: [/\bcoding/i],
  },
  {
    sourceChapters: ['blood relations'],
    dbChapterPatterns: [/\bblood\s+relat/i, /\brelationship\s+concepts\b/i, /\bapplied\s+intelligence\b/i],
  },
  {
    sourceChapters: ['direction and distance'],
    dbChapterPatterns: [/\bdirection/i, /\bspatial\s+ability\b/i, /\bspatial\s+reasoning\b/i],
  },
  {
    sourceChapters: ['ordering and ranking'],
    dbChapterPatterns: [/\border\b.*\branking\b/i, /\branking\b/i, /\bproblem\s+solving\b/i],
  },
  {
    sourceChapters: ['input output'],
    dbChapterPatterns: [/\binput[- ]?output\b/i, /\bnumerical\s*&\s*symbolic\b/i],
  },
  {
    sourceChapters: ['analogy', 'similarity and differences'],
    dbChapterPatterns: [/\banalog/i],
  },
  {
    sourceChapters: ['classification'],
    dbChapterPatterns: [/\bclassification\b/i, /\bodd\s+one\s+out\b/i],
  },
  {
    sourceChapters: ['series', 'alphabet or word test', 'arrangement and pattern', 'missing number'],
    dbChapterPatterns: [/\balphanumeric\s+series\b/i, /\balphabetic\s+series\b/i, /\bseries\b/i, /\bword[- ]based\s+reasoning\b/i, /\bmissing\s+number\b/i, /\bnumerical\s*&\s*arithmetical\b/i],
    scopedSplitter: [
      [/\b(how\s+many\s+such|alphanumeric|preceded\s+by|followed\s+by|symbols?)\b/i, /\balphanumeric|alphabetical|arrangement/i],
      [/\b(letter|word|dictionary|alphabetical\s+order)\b/i, /\balphabetic|word[- ]based|word\s+formation/i],
    ],
  },
  {
    sourceChapters: ['non verbal reasoning'],
    dbChapterPatterns: [/\bpaper\s+folding\b/i, /\bfigure[- ]based\b/i, /\bvisual\s+reasoning\b/i, /\bnon[- ]verbal\b/i, /\bobservation\s*&\s*visual\b/i],
    scopedSplitter: [
      [/\b(paper|punched|fold)\b/i, /\bpaper\s+fold/i],
      [/\b(mirror|water\s+image)\b/i, /\bvisual|mirror|non[- ]verbal/i],
      [/\b(dice|cube)\b/i, /\bspatial|cube/i],
    ],
  },
  {
    sourceChapters: ['venn diagram'],
    dbChapterPatterns: [/\bvenn\s+diagrams?\b/i, /\blogical\s+reasoning\b/i],
  },
  {
    sourceChapters: ['statements and conclusions', 'statements and assumptions', 'statements and arguments', 'statements and inferences', 'cause and effect', 'course of action', 'critical reasoning', 'analytical decision making', 'assertions and reasons'],
    dbChapterPatterns: [
      /\bcourse\s+of\s+action\b/i,
      /\bcause\s+and\s+effect\b/i,
      /\bcritical\s+reasoning\b/i,
      /\bstatement\s+and\s+assumption\b/i,
      /\bstatement\s+and\s+argument\b/i,
      /\bstatement\s+and\s+conclusion\b/i,
      /\bdecision[- ]making\b/i,
      /\bproblem\s+solving\b/i,
      /\blogical\s+reasoning\b/i,
    ],
  },
  {
    sourceChapters: ['clock and calendar'],
    dbChapterPatterns: [/\bclocks?\s+and\s+calendars?\b/i, /\bproblem\s+solving\b/i, /\bnumerical\s*&\s*arithmetical\b/i],
  },

  // ---- English ----
  {
    sourceChapters: ['cloze test'],
    dbChapterPatterns: [/\bcloze\b/i, /\bfill\s+in\s+the\s+blanks?\b|\bfillers\b/i],
  },
  {
    sourceChapters: ['reading comprehension'],
    dbChapterPatterns: [/\beditorial\s+rc\b/i, /\breading\s+comprehension\b/i],
  },
  {
    sourceChapters: ['verbal ability'],
    dbChapterPatterns: [/\breading\s+comprehension\b/i, /\bpara\s+jumbles?|jumbled\b/i, /\bfundamental.*grammar\b/i, /\bvocabulary\b/i],
    scopedSplitter: [
      [/\b(rearrange|jumbled|s1\s+and\s+s6|coherent\s+paragraph|sentence\s+shuffl|sentences\s+of\s+a\s+paragraph)\b/i, /\bjumble|rearrange\b/i],
      [/\b(active\s+voice|passive\s+voice)\b/i, /\b(active.*passive|voice)\b/i],
      [/\b(direct\s+speech|indirect\s+speech|reported\s+speech)\b/i, /\b(direct.*indirect|narration|speech)\b/i],
      [/\b(passage|author|tone\s+of|suitable\s+title|blank\s+no\.)\b/i, /\breading\s+comprehension\b/i],
    ],
  },
  {
    sourceChapters: ['grammar', 'english'],
    dbChapterPatterns: [/\berror\s+(detection|spotting|correction|recognition)\b/i, /\bspotting\s+errors?\b/i, /\bsentence\s+improvement\b/i, /\bfill\b.*\bblanks?\b|\bfillers\b/i, /\bactive.*passive|voice\b/i, /\bdirect.*indirect|speech\b/i, /\bpara\s+jumbles?|jumbled\b/i, /\bgrammar\b|\bparts\s+of\s+speech\b|\blanguage\s+basics\b/i],
    scopedSplitter: [
      [/\b(active\s+voice|passive\s+voice|active\s+form|passive\s+form)\b/i, /\b(active.*passive|voice)\b/i],
      [/\b(direct\s+speech|indirect\s+speech|reported\s+speech)\b/i, /\b(direct.*indirect|narration|speech)\b/i],
      [/\b(direct\s+speech|indirect\s+speech|reported\s+speech)\b/i, /\bvoice\b/i],
      [/\b(grammatical\s+error|contains?\s+(a\s+|an\s+)?error|spot\s+the\s+error|incorrect\s+part)\b/i, /\berror|spotting\b/i],
      [/\b(improve\s+the\s+underlined|no\s+substitution|no\s+improvement|bracketed\s+segment|substitute\s+the\s+underlined)\b/i, /\bimprovement|error\s+correction\b/i],
      [/\b(fill\s+in\s+the\s+blank|appropriate\s+word\s+to\s+fill|most\s+appropriate\s+option\s+to\s+fill)\b/i, /\bfill|fillers|cloze\b/i],
      [/\b(rearrange|jumbled|s1\s+and\s+s6|coherent\s+paragraph|sentence\s+shuffl|sentences\s+of\s+a\s+paragraph)\b/i, /\bjumble|rearrange\b/i],
      [/\b(connector|starter|combine\s+the\s+two)\b/i, /\bconnector\b/i],
      [/\b(column\s+1|match\s+the\s+column)\b/i, /\bcolumn|match\b/i],
    ],
  },
  {
    sourceChapters: ['vocabulary'],
    dbChapterPatterns: [/\bsynonyms?\b.*\bantonyms?\b/i, /\bvocabulary\b/i, /\bidioms?\b/i, /\bone[- ]word\b/i, /\bspelling\b/i],
    scopedSplitter: [
      [/\b(incorrectly\s+spelt|correctly\s+spelt|misspelt|wrongly\s+spelt|spelt\s+word)\b/i, /\bspelling\b/i],
      [/\b(idiom|proverb)\b/i, /\bidioms?\b/i],
      [/\b(substituted\s+for\s+the\s+given|one[- ]word\s+substitut|group\s+of\s+words)\b/i, /\bone[- ]word\b/i],
      [/\b(substituted\s+for\s+the\s+given|one[- ]word\s+substitut|group\s+of\s+words)\b/i, /\bword\s+usage|expressions\b/i],
      [/\b(word\s+swap|interchanged|bold\s+words\s+may\s+be\s+interchanged)\b/i, /\bword\s+swap\b/i],
      [/\b(synonyms?|antonyms?|similar\s+in\s+meaning|opposite\s+in\s+meaning|nearest\s+in\s+meaning)\b/i, /\bsynonyms|antonyms|vocabulary\b/i],
    ],
  },
  {
    sourceChapters: ['idioms and phrases'],
    dbChapterPatterns: [/\bidioms?\b/i, /\bexpressions\b/i, /\bword\s+usage\b/i],
  },
  {
    sourceChapters: ['spellings'],
    dbChapterPatterns: [/\bspelling/i],
  },

  // ---- GA / GK / Banking / Economy / Science / Computer ----
  {
    sourceChapters: ['polity', 'indian polity', 'indian constitution'],
    dbChapterPatterns: [/\bconstitution\b/i, /\bpolity\b/i, /\bgeneral\s+policy\b/i],
  },
  {
    sourceChapters: ['ancient history', 'medieval history', 'modern india (national movement )', 'modern india (pre-congress phase)', 'post independence events', 'world history', 'history'],
    dbChapterPatterns: [/\bfreedom\s+movement\b/i, /\bhistory\b/i],
  },
  {
    sourceChapters: ['art and culture', 'art and architecture'],
    dbChapterPatterns: [/\bart\b.*\bculture\b/i, /\bhistory\b.*\bculture\b/i, /\bstatic\s+g/i],
  },
  {
    sourceChapters: ['indian geography'],
    dbChapterPatterns: [/\bgeography\s+of\s+india\b/i, /\bindian\s+geography\b/i, /\bgeography\b/i],
  },
  {
    sourceChapters: ['geography (world geography)', 'world geography'],
    dbChapterPatterns: [/\bworld\s+geography\b/i, /\bphysical\s+and\s+human\s+geography\b/i, /\bgeography\b/i],
  },
  {
    sourceChapters: ['geography', 'ecology and environment', 'environment'],
    dbChapterPatterns: [/\bphysical\b.*\bgeography\b/i, /\bgeography\b/i, /\bsocial\s+awareness\b/i],
  },
  {
    sourceChapters: ['economy', 'business and economy', 'budget', 'union budget', 'gdp', 'inflation', 'fiscal deficit'],
    dbChapterPatterns: [/\bbudget\b/i, /\beconomy\b|\beconomic\b/i, /\bgdp\b/i, /\binflation\b/i, /\bfiscal\b/i],
  },
  {
    sourceChapters: ['rbi', 'monetary policy', 'banking history or facts', 'banking act or policies', 'banking abbreviations', 'types of banks', 'npa', 'financial inclusion', 'financial markets', 'payment and small finance banks', 'digital banking'],
    dbChapterPatterns: [/\brbi\b|\breserve\s+bank\b/i, /\bmonetary\s+policy\b/i, /\bnpa|non-performing\b/i, /\bfinancial\s+inclusion\b/i, /\bbanking\s+awareness\b|\bstatic\s+banking\b|\bbanking\s+news\b|\bbanking\b/i, /\beconomy\b/i],
  },
  {
    sourceChapters: ['government policies and schemes', 'government schemes'],
    dbChapterPatterns: [/\bgovernment\s+schemes\b|\bgovernment\s+programmes\b/i, /\bnational\s+affairs\b|\bnational\s+news\b|\bcurrent\s+affairs\b|\bgeneral\s+policy\b/i],
  },
  {
    sourceChapters: ['sports'],
    dbChapterPatterns: [/\bsports\b/i, /\bstatic\s+general\s+knowledge\b/i, /\bcurrent\s+affairs\b/i],
  },
  {
    sourceChapters: ['books and authors'],
    dbChapterPatterns: [/\bbooks?\s+and\s+authors?\b/i, /\bstatic\s+general\s+knowledge\b/i, /\bstatic\s+gk\b/i],
  },
  {
    sourceChapters: ['awards and honours'],
    dbChapterPatterns: [/\bawards\b/i, /\bstatic\s+general\s+knowledge\b/i, /\bcurrent\s+affairs\b/i],
  },
  {
    sourceChapters: ['biology', 'chemistry', 'physics'],
    dbChapterPatterns: [/\beveryday\s+science\b/i, /\bgeneral\s+science\b/i],
  },
  {
    sourceChapters: ['science and technology', 'science technology and inventions', 'invention and discoveries', 'defence'],
    dbChapterPatterns: [/\bscientific\s+research\b/i, /\bscience\b.*\binvent/i, /\bscience\s+and\s+tech/i, /\bstatic\s+gk\b/i, /\bcurrent\s+affairs\b/i],
  },
  {
    sourceChapters: ['national affairs', 'international affairs', 'states affairs', 'appointments and resignations', 'summits and conferences', 'indexes and reports', 'agreements and mou', 'mou and agreements', 'days and events', 'person in news', 'famous people', 'famous places', 'places in news', 'world organisations', 'national organisations'],
    dbChapterPatterns: [/\bnational\s+current\s+affairs\b|\bnational\s+affairs\b|\bnational\s+news\b/i, /\binternational\s+(affairs|organisations|news)\b/i, /\bcurrent\s+affairs\b|\bcurrent\s+events\b/i, /\bappointments\b/i, /\bsummits\b/i, /\bdays\b/i],
  },
  // Computer chapters
  {
    sourceChapters: ['introduction to computers', 'computer fundamentals or terminologies', 'computer basics'],
    dbChapterPatterns: [/\bcomputer\s+basics\b|\bfundamentals\b|\bcomputer\s+architecture\b/i],
  },
  {
    sourceChapters: ['microsoft office', 'ms word', 'ms excel', 'ms powerpoint'],
    dbChapterPatterns: [/\boffice\s+productivity\b|\bmicrosoft\s+(office|excel|word)\b|\bms\s+(office|excel|word|powerpoint)\b/i],
    scopedSplitter: [
      [/\bexcel|spreadsheet|cell|formula|vlookup\b/i, /\bms\s+excel|microsoft\s+excel\b/i],
      [/\bpowerpoint|slide|presentation\b/i, /\bms\s+powerpoint|powerpoint\b/i],
      [/\bword|document|mail\s+merge\b/i, /\bms\s+word|microsoft\s+word\b/i],
    ],
  },
  {
    sourceChapters: ['operating systems'],
    dbChapterPatterns: [/\boperating\s+systems?\b|\bsoftware\s*&\s*operating\b/i],
  },
  {
    sourceChapters: ['networking', 'internet', 'cybersecurity'],
    dbChapterPatterns: [/\bnetworking\b|\bcyber\b|\binternet\b/i],
  },
  {
    sourceChapters: ['memory', 'hardware'],
    dbChapterPatterns: [/\bmemory\b|\bstorage\b|\bcomputer\s+basics\b|\bhardware\b/i],
  },
  {
    sourceChapters: ['keyboard shortcuts', 'computer abbreviations'],
    dbChapterPatterns: [/\bshortcut\b|\babbreviation\b/i],
  },
];

function detectDomain(q: { subject?: string | null; section?: string | null; chapter?: string | null }, syllabus: SyllabusMap): DomainKind {
  const s = normTag(q.subject);
  const sec = normTag(q.section);
  const c = normTag(q.chapter);
  const comb = `${s} ${sec} ${c}`;

  // Statistics JSO / Finance AAO in CGL Tier 2
  if (Object.keys(syllabus).some(k => k.includes('JSO')) && (sec.includes('statistics') || s.includes('statistics') || ['anova', 'regression', 'correlation', 'hypothesis testing', 'index numbers', 'skewness and kurtosis', 'sampling theory'].some(k => c.includes(k)))) {
    return 'STATISTICS_JSO';
  }
  if (Object.keys(syllabus).some(k => k.includes('AAO')) && (sec.includes('finance') || sec.includes('account') || s.includes('account') || s.includes('audit') || s.includes('commerce') || ['balance sheet', 'accounting', 'trial balance', 'cag', 'finance commission'].some(k => c.includes(k)))) {
    return 'FINANCE_AAO';
  }

  if (s === 'data interpretation' || ['bar graph', 'pie chart', 'line graph', 'tabulation', 'caselet di', 'table di', 'missing di', 'radar graph'].includes(c)) return 'DI';
  if (['quantitative aptitude', 'mathematics', 'maths', 'numerical ability'].includes(s)) return 'MATH';
  if (['logical reasoning', 'general intelligence and reasoning', 'general intelligence', 'verbal reasoning'].includes(s)) return 'REASONING';
  if (['english', 'spoken english', 'english language', 'english comprehension'].includes(s)) return 'ENGLISH';
  if (s.includes('हिन्दी') || s.includes('हिंदी') || s === 'hindi') return 'HINDI';
  if (['computer awareness', 'data entry', 'ict', 'computer graphics', 'computer networks', 'operating systems', 'cyber security and emerging technologies', 'digital logic', 'computer organization and architecture'].includes(s)) return 'COMPUTER';
  if (['banking and financial awareness', 'banking and financial institutions', 'economy', 'economic and social issues', 'business finance'].includes(s)) return 'ECONOMY_BANKING';
  if (['physics', 'thermodynamics', 'electromagnetic theory', 'fluid mechanics', 'heat transfer', 'network theory'].includes(s)) return 'SCIENCE_PHYSICS';
  if (['chemistry', 'chemical sciences'].includes(s)) return 'SCIENCE_CHEMISTRY';
  if (['biology', 'life sciences', 'biotechnology', 'botany', 'zoology'].includes(s)) return 'SCIENCE_BIOLOGY';
  if (s === 'general science') return 'SCIENCE_PHYSICS';

  if (comb.includes('math') || comb.includes('quant') || comb.includes('numerical')) return 'MATH';
  if (comb.includes('reason') || comb.includes('logical') || comb.includes('intelligence')) return 'REASONING';
  if (comb.includes('english')) return 'ENGLISH';
  if (comb.includes('computer')) return 'COMPUTER';
  return 'GA';
}

function pickBestDbSubject(domain: DomainKind, syllabus: SyllabusMap): string {
  const subjects = Object.keys(syllabus);
  const findSub = (...res: RegExp[]) => {
    for (const r of res) {
      const m = subjects.find(s => r.test(s));
      if (m) return m;
    }
    return undefined;
  };

  switch (domain) {
    case 'STATISTICS_JSO':
      return findSub(/Statistics/i) || subjects[0];
    case 'FINANCE_AAO':
      return findSub(/Finance and Economics/i) || subjects[0];
    case 'DI':
      return findSub(/^Data Analysis/i, /^Quantitative Aptitude$/i, /^Mathematical Abilities$/i, /^Numerical Ability$/i, /^Elementary Mathematics$/i, /^Mathematics$/i, /Reasoning/i) || subjects[0];
    case 'MATH':
      return findSub(/^Quantitative Aptitude$/i, /^Numerical Ability$/i, /^Mathematical Abilities$/i, /^Elementary Mathematics$/i, /^Mathematics$/i, /^Data Analysis/i) || subjects[0];
    case 'REASONING':
      return findSub(/^Reasoning and Computer/i, /^Reasoning.*Computer/i, /^Reasoning Ability/i, /^General Intelligence/i, /^Reasoning$/i) || subjects[0];
    case 'ENGLISH':
      return findSub(/^English/i) || subjects[0];
    case 'HINDI':
      return findSub(/Hindi|हिन्दी|हिंदी/i) || subjects[0];
    case 'COMPUTER':
      return findSub(/^Computer Knowledge/i, /Computer Aptitude/i, /^General Awareness/i, /General.*Awareness/i) || subjects[0];
    case 'SCIENCE_PHYSICS':
      return findSub(/^Physics$/i, /^General Science$/i, /General Awareness|General Knowledge/i) || subjects[0];
    case 'SCIENCE_CHEMISTRY':
      return findSub(/^Chemistry$/i, /^General Science$/i, /General Awareness|General Knowledge/i) || subjects[0];
    case 'SCIENCE_BIOLOGY':
      return findSub(/^Biology$/i, /^Botany$/i, /^Zoology$/i, /^General Science$/i, /General Awareness|General Knowledge/i) || subjects[0];
    case 'ECONOMY_BANKING':
    case 'GA':
    default:
      return findSub(/General.*Awareness/i, /General Knowledge/i, /Financial Awareness/i, /Economy/i) || subjects[0];
  }
}

function pickFallbackChapterForSubject(subjectName: string, chapters: string[]): string {
  const fallbackPriority = [
    /current\s+affairs|current\s+events|national\s+(affairs|news)|national\s+current/i,
    /static\s+gk|static\s+general|other\s+subjects/i,
    /number\s+system|simplification|fundamental\s+arithmetic/i,
    /logical\s+reasoning|analytical\s+reasoning|problem\s+solving|miscellaneous/i,
    /language\s+basics|parts\s+of\s+speech|grammar|reading\s+comprehension/i,
  ];
  for (const r of fallbackPriority) {
    const hit = chapters.find(c => r.test(c));
    if (hit) return hit;
  }
  return chapters[0];
}

/**
 * Classifies a source question dynamically against ANY ExamPhase's PostgreSQL syllabus.
 * Sets `needsAiReview = true` whenever chapter metadata is missing, generic, or fell back.
 */
export function classifyForPhaseSyllabus(
  q: { subject?: string | null; section?: string | null; chapter?: string | null; question?: string | null; passage?: string | null },
  syllabus: SyllabusMap
): BaseClassification {
  const domain = detectDomain(q, syllabus);
  const dbSubject = pickBestDbSubject(domain, syllabus);
  const dbChapters = syllabus[dbSubject] || [];
  const rawTag = `${String(q.subject || '').trim() || '(empty)'} :: ${String(q.chapter || '').trim() || '(empty)'}`;
  const cNorm = normTag(q.chapter);
  const qText = String(q.question || '');
  const pText = String(q.passage || '');

  // Explicit Reading Comprehension vs Cloze Test detection for long passages
  if (domain === 'ENGLISH' && pText.trim().length > 60 && cNorm !== 'cloze test') {
    const looksLikeCloze = /\b(blank\s+no\.|cloze|deleted|numbered\s+blank)\b/i.test(`${qText} ${pText}`);
    const rcTarget = dbChapters.find(ch => (looksLikeCloze ? /\bcloze\b/i : /\breading\s+comprehension|comprehension\b/i).test(ch));
    if (rcTarget) {
      return { subject: dbSubject, chapter: rcTarget, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
    }
  }

  const isGeneric = !cNorm || ['general', 'miscellaneous', 'mixed', 'english', 'quantitative aptitude', 'logical reasoning', 'general knowledge', 'reasoning'].includes(cNorm);

  if (!isGeneric && dbChapters.length > 0) {
    // 1. Canonical concept-rule matching + scoped word-boundary splitters FIRST so
    // exact chapter names like "Profit and Loss" or "Trigonometry" still split out
    // Discount / Partnership / Heights & Distances / Circle geometry when present.
    for (const rule of CONCEPT_RULES) {
      if (!rule.sourceChapters.includes(cNorm)) continue;

      if (rule.scopedSplitter) {
        const subHit = matchWordBoundaryRule(
          qText,
          rule.scopedSplitter.map(([qRe, chRe]) => {
            const matched = dbChapters.find(ch => chRe.test(ch));
            return [matched || '', qRe] as [string, RegExp];
          }).filter(([chName]) => Boolean(chName))
        );
        if (subHit) {
          return { subject: dbSubject, chapter: subHit, stage: 'WORD_BOUNDARY_SPLIT', needsAiReview: false, sourceTag: rawTag };
        }
      }

      const exactDbMatch = dbChapters.find(ch => normTag(ch) === cNorm);
      if (exactDbMatch) {
        return { subject: dbSubject, chapter: exactDbMatch, stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
      }

      for (const chPat of rule.dbChapterPatterns) {
        const dbMatch = dbChapters.find(ch => chPat.test(ch));
        if (dbMatch) {
          return { subject: dbSubject, chapter: dbMatch, stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
        }
      }
    }

    // 2. Direct exact case/punctuation match against target phase's DB chapters when no CONCEPT_RULE applies
    const exactDbMatch = dbChapters.find(ch => normTag(ch) === cNorm);
    if (exactDbMatch) {
      return { subject: dbSubject, chapter: exactDbMatch, stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
    }

    // 3. Whole-word token overlap against DB chapter names (only safe tokens length >= 4, excluding 'ratio'/'interest'/'si'/'ci')
    const tokens = cNorm.split(/[^a-z0-9]+/).filter(t => t.length >= 4 && !['with', 'from', 'test', 'basic', 'basics', 'general', 'problems', 'questions'].includes(t));
    if (tokens.length > 0) {
      let bestCh: string | null = null;
      let bestScore = 0;
      for (const ch of dbChapters) {
        const chLow = normTag(ch);
        let score = 0;
        for (const t of tokens) {
          if (new RegExp(`\\b${t}`, 'i').test(chLow)) score++;
        }
        if (score > bestScore) {
          bestScore = score;
          bestCh = ch;
        }
      }
      if (bestCh && bestScore > 0) {
        return { subject: dbSubject, chapter: bestCh, stage: 'EXACT_MAP', needsAiReview: false, sourceTag: rawTag };
      }
    }
  }

  // Fallback + flag for Stage 3 Gemini Batch Verifier
  const fallbackCh = pickFallbackChapterForSubject(dbSubject, dbChapters);
  return {
    subject: dbSubject,
    chapter: fallbackCh,
    stage: isGeneric ? 'WORD_BOUNDARY_FALLBACK' : 'UNMAPPED',
    needsAiReview: true,
    sourceTag: rawTag,
  };
}
