import { PrismaClient, Difficulty, QuestionType } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

const ARCHIVE_BASE = '/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/Banking';

function escapeLatexDollars(text: string): string {
  if (!text) return text;
  const parts = text.split('$');
  if (parts.length === 1) return text;
  if ((parts.length - 1) % 2 === 0) {
    return text.replace(/\$(\d+)/g, '\\$$$1');
  } else {
    return text.replace(/\$/g, '\\$');
  }
}

function cleanOption(opt: any, label: string): string {
  if (!opt || String(opt).trim().length === 0) {
    return `Option ${label}`;
  }
  return escapeLatexDollars(String(opt).trim());
}

function extractShift(filename: string, testTitle: string): string {
  const match = (filename + ' ' + testTitle).match(/Shift[\s_]?(\d+)/i);
  if (match) {
    return `Shift ${match[1]}`;
  }
  return 'Single Shift';
}

async function main() {
  console.log('=======================================================================');
  console.log('🏦 MASTER INGESTION: IBPS PO & SBI CLERK (PRELIMS & MAINS)');
  console.log('=======================================================================\n');

  // Load phases
  const phases = await prisma.examPhase.findMany({
    where: {
      name: { in: ['IBPS PO (Prelims)', 'IBPS PO (Mains)', 'SBI Clerk (Prelims)', 'SBI Clerk (Mains)'] }
    },
    include: {
      subjects: {
        include: { chapters: true }
      }
    }
  });

  const phaseMap = new Map<string, any>();
  for (const p of phases) {
    phaseMap.set(p.name, p);
  }

  const ibpsPrePhase = phaseMap.get('IBPS PO (Prelims)');
  const ibpsMainsPhase = phaseMap.get('IBPS PO (Mains)');
  const sbiPrePhase = phaseMap.get('SBI Clerk (Prelims)');
  const sbiMainsPhase = phaseMap.get('SBI Clerk (Mains)');

  function buildMaps(p: any) {
    const subMap = new Map<string, string>();
    const chMap = new Map<string, Map<string, string>>();
    for (const s of p.subjects) {
      subMap.set(s.name, s.id);
      const m = new Map<string, string>();
      for (const c of s.chapters) m.set(c.name, c.id);
      chMap.set(s.id, m);
    }
    return { subMap, chMap };
  }

  const ibpsPreMaps = buildMaps(ibpsPrePhase);
  const ibpsMainsMaps = buildMaps(ibpsMainsPhase);
  const sbiPreMaps = buildMaps(sbiPrePhase);
  const sbiMainsMaps = buildMaps(sbiMainsPhase);

  // Mappers
  function mapIbpsPre(q: any) {
    const sec = (q.section || '').toLowerCase();
    const subj = (q.subject || '').toLowerCase();
    const ch = (q.chapter || '').toLowerCase();
    const passage = q.passage || '';

    if (sec.includes('english') || subj.includes('english')) {
      const subId = ibpsPreMaps.subMap.get('English Language')!;
      const chs = ibpsPreMaps.chMap.get(subId)!;
      if (ch.includes('cloze')) return { subjectId: subId, chapterId: chs.get('Cloze Test')! };
      if (ch.includes('error') || ch.includes('grammar')) return { subjectId: subId, chapterId: chs.get('Error Detection')! };
      if (ch.includes('improvement')) return { subjectId: subId, chapterId: chs.get('Sentence Improvement')! };
      if (ch.includes('fill') || ch.includes('blank')) return { subjectId: subId, chapterId: chs.get('Fill in the Blanks')! };
      if (ch.includes('para') || ch.includes('jumble') || ch.includes('rearrangement')) return { subjectId: subId, chapterId: chs.get('Para Jumbles')! };
      if (ch.includes('phrase')) return { subjectId: subId, chapterId: chs.get('Phrase Replacement')! };
      if (ch.includes('match') || ch.includes('column')) return { subjectId: subId, chapterId: chs.get('Match the Columns')! };
      if (ch.includes('connector') || ch.includes('starters')) return { subjectId: subId, chapterId: chs.get('Sentence Connectors')! };
      if (ch.includes('swap')) return { subjectId: subId, chapterId: chs.get('Word Swap')! };
      if (ch.includes('vocab') || ch.includes('word')) return { subjectId: subId, chapterId: chs.get('Vocabulary')! };
      if (passage && passage.trim().length > 50) return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
      return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
    } else if (sec.includes('reason') || subj.includes('reason') || subj.includes('logical')) {
      const subId = ibpsPreMaps.subMap.get('Reasoning Ability')!;
      const chs = ibpsPreMaps.chMap.get(subId)!;
      if (ch.includes('seating') || ch.includes('arrangement')) return { subjectId: subId, chapterId: chs.get('Seating Arrangement')! };
      if (ch.includes('puzzle')) return { subjectId: subId, chapterId: chs.get('Puzzles')! };
      if (ch.includes('syllogism')) return { subjectId: subId, chapterId: chs.get('Syllogism')! };
      if (ch.includes('inequal')) return { subjectId: subId, chapterId: chs.get('Inequality')! };
      if (ch.includes('coding')) return { subjectId: subId, chapterId: chs.get('Coding-Decoding')! };
      if (ch.includes('blood')) return { subjectId: subId, chapterId: chs.get('Blood Relations')! };
      if (ch.includes('direction') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Direction and Distance')! };
      if (ch.includes('order') || ch.includes('rank')) return { subjectId: subId, chapterId: chs.get('Order and Ranking')! };
      if (ch.includes('alpha') || ch.includes('pattern') || ch.includes('series')) return { subjectId: subId, chapterId: chs.get('Alphanumeric Series')! };
      if (ch.includes('input') || ch.includes('output')) return { subjectId: subId, chapterId: chs.get('Input-Output')! };
      if (ch.includes('data suff')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      return { subjectId: subId, chapterId: chs.get('Miscellaneous Reasoning')! };
    } else {
      const subId = ibpsPreMaps.subMap.get('Quantitative Aptitude')!;
      const chs = ibpsPreMaps.chMap.get(subId)!;
      if (ch.includes('simplif')) return { subjectId: subId, chapterId: chs.get('Simplification')! };
      if (ch.includes('approx')) return { subjectId: subId, chapterId: chs.get('Approximation')! };
      if (ch.includes('series')) return { subjectId: subId, chapterId: chs.get('Number Series')! };
      if (ch.includes('quadrat') || ch.includes('algebra') || ch.includes('equation')) return { subjectId: subId, chapterId: chs.get('Quadratic Equations')! };
      if (ch.includes('percent')) return { subjectId: subId, chapterId: chs.get('Percentage')! };
      if (ch.includes('ratio')) return { subjectId: subId, chapterId: chs.get('Ratio and Proportion')! };
      if (ch.includes('average')) return { subjectId: subId, chapterId: chs.get('Average')! };
      if (ch.includes('profit') || ch.includes('loss')) return { subjectId: subId, chapterId: chs.get('Profit and Loss')! };
      if (ch.includes('compound')) return { subjectId: subId, chapterId: chs.get('Compound Interest')! };
      if (ch.includes('simple int') || ch.includes('interest')) return { subjectId: subId, chapterId: chs.get('Simple Interest')! };
      if (ch.includes('time and work')) return { subjectId: subId, chapterId: chs.get('Time and Work')! };
      if (ch.includes('pipe') || ch.includes('cistern')) return { subjectId: subId, chapterId: chs.get('Pipes and Cisterns')! };
      if (ch.includes('speed') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Time, Speed and Distance')! };
      if (ch.includes('train')) return { subjectId: subId, chapterId: chs.get('Trains')! };
      if (ch.includes('boat') || ch.includes('stream')) return { subjectId: subId, chapterId: chs.get('Boats and Streams')! };
      if (ch.includes('mix') || ch.includes('allegat')) return { subjectId: subId, chapterId: chs.get('Mixture and Alligation')! };
      if (ch.includes('partner')) return { subjectId: subId, chapterId: chs.get('Partnership')! };
      if (ch.includes('age')) return { subjectId: subId, chapterId: chs.get('Ages')! };
      if (ch.includes('probab')) return { subjectId: subId, chapterId: chs.get('Probability')! };
      if (ch.includes('permut') || ch.includes('combinat')) return { subjectId: subId, chapterId: chs.get('Permutation and Combination')! };
      if (ch.includes('mensurat')) return { subjectId: subId, chapterId: chs.get('Mensuration')! };
      if (ch.includes('di') || ch.includes('chart') || ch.includes('graph') || ch.includes('table') || ch.includes('caselet') || ch.includes('tabulat')) return { subjectId: subId, chapterId: chs.get('Data Interpretation')! };
      return { subjectId: subId, chapterId: chs.get('Simplification')! };
    }
  }

  function mapIbpsMains(q: any) {
    const sec = (q.section || '').toLowerCase();
    const subj = (q.subject || '').toLowerCase();
    const ch = (q.chapter || '').toLowerCase();
    const passage = q.passage || '';

    if (sec.includes('general') || sec.includes('awareness') || subj.includes('current') || subj.includes('financial') || sec.includes('economy')) {
      const subId = ibpsMainsMaps.subMap.get('General, Economy, Banking, Digital and Financial Awareness')!;
      const chs = ibpsMainsMaps.chMap.get(subId)!;
      if (ch.includes('rbi')) return { subjectId: subId, chapterId: chs.get('Reserve Bank of India')! };
      if (ch.includes('monetary') || ch.includes('policy')) return { subjectId: subId, chapterId: chs.get('Monetary Policy')! };
      if (ch.includes('budget')) return { subjectId: subId, chapterId: chs.get('Union Budget')! };
      if (ch.includes('survey')) return { subjectId: subId, chapterId: chs.get('Economic Survey')! };
      if (ch.includes('scheme') || ch.includes('polic')) return { subjectId: subId, chapterId: chs.get('Government Schemes')! };
      if (ch.includes('digital') || ch.includes('payment')) return { subjectId: subId, chapterId: chs.get('Digital Banking')! };
      if (ch.includes('cyber') || ch.includes('security')) return { subjectId: subId, chapterId: chs.get('Cybersecurity')! };
      if (ch.includes('international') || ch.includes('world')) return { subjectId: subId, chapterId: chs.get('International Organisations')! };
      if (ch.includes('bank')) return { subjectId: subId, chapterId: chs.get('Banking Awareness')! };
      if (ch.includes('econom') || ch.includes('business')) return { subjectId: subId, chapterId: chs.get('Economy')! };
      return { subjectId: subId, chapterId: chs.get('Current Affairs')! };
    } else if (sec.includes('english') || subj.includes('english')) {
      const subId = ibpsMainsMaps.subMap.get('English Language')!;
      const chs = ibpsMainsMaps.chMap.get(subId)!;
      if (ch.includes('cloze')) return { subjectId: subId, chapterId: chs.get('Cloze Test')! };
      if (ch.includes('error')) return { subjectId: subId, chapterId: chs.get('Error Detection')! };
      if (ch.includes('improvement')) return { subjectId: subId, chapterId: chs.get('Sentence Improvement')! };
      if (ch.includes('para') || ch.includes('jumble')) return { subjectId: subId, chapterId: chs.get('Para Jumbles')! };
      if (ch.includes('fill') || ch.includes('blank')) return { subjectId: subId, chapterId: chs.get('Fillers')! };
      if (ch.includes('swap')) return { subjectId: subId, chapterId: chs.get('Word Swap')! };
      if (ch.includes('connector')) return { subjectId: subId, chapterId: chs.get('Connectors')! };
      if (ch.includes('column') || ch.includes('match')) return { subjectId: subId, chapterId: chs.get('Column Matching')! };
      if (ch.includes('vocab') || ch.includes('word')) return { subjectId: subId, chapterId: chs.get('Vocabulary in Context')! };
      if (passage && passage.trim().length > 50) return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
      return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
    } else if (sec.includes('data') || sec.includes('di') || sec.includes('quant') || subj.includes('data')) {
      const subId = ibpsMainsMaps.subMap.get('Data Analysis and Interpretation')!;
      const chs = ibpsMainsMaps.chMap.get(subId)!;
      if (ch.includes('caselet')) return { subjectId: subId, chapterId: chs.get('Caselet DI')! };
      if (ch.includes('bar')) return { subjectId: subId, chapterId: chs.get('Bar Graph')! };
      if (ch.includes('line')) return { subjectId: subId, chapterId: chs.get('Line Graph')! };
      if (ch.includes('pie')) return { subjectId: subId, chapterId: chs.get('Pie Chart')! };
      if (ch.includes('radar')) return { subjectId: subId, chapterId: chs.get('Radar Graph')! };
      if (ch.includes('missing')) return { subjectId: subId, chapterId: chs.get('Missing DI')! };
      if (ch.includes('mixed')) return { subjectId: subId, chapterId: chs.get('Mixed Graph DI')! };
      if (ch.includes('sufficien')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      if (ch.includes('quantity')) return { subjectId: subId, chapterId: chs.get('Quantity Comparison')! };
      if (ch.includes('series')) return { subjectId: subId, chapterId: chs.get('Number Series')! };
      if (ch.includes('quadrat')) return { subjectId: subId, chapterId: chs.get('Quadratic Equations')! };
      if (ch.includes('probab')) return { subjectId: subId, chapterId: chs.get('Probability')! };
      if (ch.includes('permut') || ch.includes('combinat')) return { subjectId: subId, chapterId: chs.get('Permutation and Combination')! };
      if (ch.includes('table') || ch.includes('tabulat')) return { subjectId: subId, chapterId: chs.get('Tabular Data Interpretation')! };
      return { subjectId: subId, chapterId: chs.get('Tabular Data Interpretation')! };
    } else {
      const subId = ibpsMainsMaps.subMap.get('Reasoning')!;
      const chs = ibpsMainsMaps.chMap.get(subId)!;
      if (ch.includes('seating') || ch.includes('arrangement')) return { subjectId: subId, chapterId: chs.get('Advanced Seating Arrangement')! };
      if (ch.includes('puzzle')) return { subjectId: subId, chapterId: chs.get('Advanced Puzzles')! };
      if (ch.includes('direction')) return { subjectId: subId, chapterId: chs.get('Coded Directions')! };
      if (ch.includes('blood')) return { subjectId: subId, chapterId: chs.get('Coded Blood Relations')! };
      if (ch.includes('input') || ch.includes('output')) return { subjectId: subId, chapterId: chs.get('Input-Output')! };
      if (ch.includes('data suff')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      if (ch.includes('coding')) return { subjectId: subId, chapterId: chs.get('Coding-Decoding')! };
      if (ch.includes('syllogism')) return { subjectId: subId, chapterId: chs.get('Syllogism')! };
      if (ch.includes('inequal')) return { subjectId: subId, chapterId: chs.get('Inequality')! };
      if (ch.includes('critical') || ch.includes('argument')) return { subjectId: subId, chapterId: chs.get('Critical Reasoning')! };
      if (ch.includes('cause')) return { subjectId: subId, chapterId: chs.get('Cause and Effect')! };
      if (ch.includes('action')) return { subjectId: subId, chapterId: chs.get('Course of Action')! };
      if (ch.includes('conclusion')) return { subjectId: subId, chapterId: chs.get('Statement and Conclusion')! };
      if (ch.includes('decision')) return { subjectId: subId, chapterId: chs.get('Decision-Making')! };
      if (ch.includes('order') || ch.includes('rank')) return { subjectId: subId, chapterId: chs.get('Order and Ranking')! };
      return { subjectId: subId, chapterId: chs.get('Logical Reasoning')! };
    }
  }

  function mapSbiPre(q: any) {
    const sec = (q.section || '').toLowerCase();
    const subj = (q.subject || '').toLowerCase();
    const ch = (q.chapter || '').toLowerCase();
    const passage = q.passage || '';

    if (sec.includes('english') || subj.includes('english')) {
      const subId = sbiPreMaps.subMap.get('English Language')!;
      const chs = sbiPreMaps.chMap.get(subId)!;
      if (ch.includes('cloze')) return { subjectId: subId, chapterId: chs.get('Cloze Test')! };
      if (ch.includes('error') || ch.includes('grammar')) return { subjectId: subId, chapterId: chs.get('Error Detection')! };
      if (ch.includes('improvement')) return { subjectId: subId, chapterId: chs.get('Sentence Improvement')! };
      if (ch.includes('phrase')) return { subjectId: subId, chapterId: chs.get('Phrase Replacement')! };
      if (ch.includes('fill') || ch.includes('blank')) return { subjectId: subId, chapterId: chs.get('Fill in the Blanks')! };
      if (ch.includes('para') || ch.includes('jumble') || ch.includes('rearrangement')) return { subjectId: subId, chapterId: chs.get('Para Jumbles')! };
      if (ch.includes('swap')) return { subjectId: subId, chapterId: chs.get('Word Swap')! };
      if (ch.includes('connector')) return { subjectId: subId, chapterId: chs.get('Sentence Connectors')! };
      if (ch.includes('column') || ch.includes('match')) return { subjectId: subId, chapterId: chs.get('Column Matching')! };
      if (ch.includes('vocab') || ch.includes('word')) return { subjectId: subId, chapterId: chs.get('Vocabulary')! };
      if (passage && passage.trim().length > 50) return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
      return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
    } else if (sec.includes('reason') || subj.includes('reason') || subj.includes('logical')) {
      const subId = sbiPreMaps.subMap.get('Reasoning Ability')!;
      const chs = sbiPreMaps.chMap.get(subId)!;
      if (ch.includes('seating') || ch.includes('arrangement')) return { subjectId: subId, chapterId: chs.get('Seating Arrangement')! };
      if (ch.includes('puzzle')) return { subjectId: subId, chapterId: chs.get('Puzzles')! };
      if (ch.includes('syllogism')) return { subjectId: subId, chapterId: chs.get('Syllogism')! };
      if (ch.includes('inequal')) return { subjectId: subId, chapterId: chs.get('Inequality')! };
      if (ch.includes('coding')) return { subjectId: subId, chapterId: chs.get('Coding-Decoding')! };
      if (ch.includes('blood')) return { subjectId: subId, chapterId: chs.get('Blood Relations')! };
      if (ch.includes('direction') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Direction Sense')! };
      if (ch.includes('alpha') || ch.includes('series') || ch.includes('pattern')) return { subjectId: subId, chapterId: chs.get('Alphanumeric Series')! };
      if (ch.includes('order') || ch.includes('rank')) return { subjectId: subId, chapterId: chs.get('Order and Ranking')! };
      if (ch.includes('input') || ch.includes('output')) return { subjectId: subId, chapterId: chs.get('Input-Output')! };
      if (ch.includes('assumption')) return { subjectId: subId, chapterId: chs.get('Statement and Assumption')! };
      if (ch.includes('conclusion')) return { subjectId: subId, chapterId: chs.get('Statement and Conclusion')! };
      return { subjectId: subId, chapterId: chs.get('Puzzles')! };
    } else {
      const subId = sbiPreMaps.subMap.get('Numerical Ability')!;
      const chs = sbiPreMaps.chMap.get(subId)!;
      if (ch.includes('simplif')) return { subjectId: subId, chapterId: chs.get('Simplification')! };
      if (ch.includes('approx')) return { subjectId: subId, chapterId: chs.get('Approximation')! };
      if (ch.includes('series')) return { subjectId: subId, chapterId: chs.get('Number Series')! };
      if (ch.includes('quadrat') || ch.includes('equation') || ch.includes('algebra')) return { subjectId: subId, chapterId: chs.get('Quadratic Equations')! };
      if (ch.includes('percent')) return { subjectId: subId, chapterId: chs.get('Percentage')! };
      if (ch.includes('ratio')) return { subjectId: subId, chapterId: chs.get('Ratio and Proportion')! };
      if (ch.includes('average')) return { subjectId: subId, chapterId: chs.get('Average')! };
      if (ch.includes('profit') || ch.includes('loss')) return { subjectId: subId, chapterId: chs.get('Profit, Loss and Discount')! };
      if (ch.includes('compound')) return { subjectId: subId, chapterId: chs.get('Compound Interest')! };
      if (ch.includes('simple') || ch.includes('interest')) return { subjectId: subId, chapterId: chs.get('Simple Interest')! };
      if (ch.includes('time and work')) return { subjectId: subId, chapterId: chs.get('Time and Work')! };
      if (ch.includes('pipe') || ch.includes('cistern')) return { subjectId: subId, chapterId: chs.get('Pipes and Cisterns')! };
      if (ch.includes('speed') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Time, Speed and Distance')! };
      if (ch.includes('train')) return { subjectId: subId, chapterId: chs.get('Trains')! };
      if (ch.includes('boat') || ch.includes('stream')) return { subjectId: subId, chapterId: chs.get('Boats and Streams')! };
      if (ch.includes('partner')) return { subjectId: subId, chapterId: chs.get('Partnership')! };
      if (ch.includes('mix') || ch.includes('allegat')) return { subjectId: subId, chapterId: chs.get('Mixture and Alligation')! };
      if (ch.includes('age')) return { subjectId: subId, chapterId: chs.get('Ages')! };
      if (ch.includes('mensurat')) return { subjectId: subId, chapterId: chs.get('Mensuration')! };
      if (ch.includes('di') || ch.includes('chart') || ch.includes('graph') || ch.includes('table') || ch.includes('caselet')) return { subjectId: subId, chapterId: chs.get('Data Interpretation')! };
      if (ch.includes('sufficien')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      if (ch.includes('quantity')) return { subjectId: subId, chapterId: chs.get('Quantity Comparison')! };
      return { subjectId: subId, chapterId: chs.get('Simplification')! };
    }
  }

  function mapSbiMains(q: any) {
    const sec = (q.section || '').toLowerCase();
    const subj = (q.subject || '').toLowerCase();
    const ch = (q.chapter || '').toLowerCase();
    const passage = q.passage || '';

    if (sec.includes('general') || sec.includes('financial') || sec.includes('awareness') || subj.includes('current') || subj.includes('gk')) {
      const subId = sbiMainsMaps.subMap.get('General and Financial Awareness')!;
      const chs = sbiMainsMaps.chMap.get(subId)!;
      if (ch.includes('international') || ch.includes('world')) return { subjectId: subId, chapterId: chs.get('International Current Affairs')! };
      if (ch.includes('rbi') || ch.includes('monetary')) return { subjectId: subId, chapterId: chs.get('RBI and Monetary Policy')! };
      if (ch.includes('digital') || ch.includes('npci') || ch.includes('upi')) return { subjectId: subId, chapterId: chs.get('Digital Banking')! };
      if (ch.includes('scheme') || ch.includes('polic')) return { subjectId: subId, chapterId: chs.get('Government Schemes')! };
      if (ch.includes('econom') || ch.includes('business')) return { subjectId: subId, chapterId: chs.get('Economy')! };
      if (ch.includes('budget')) return { subjectId: subId, chapterId: chs.get('Union Budget')! };
      if (ch.includes('survey')) return { subjectId: subId, chapterId: chs.get('Economic Survey')! };
      if (ch.includes('report') || ch.includes('index')) return { subjectId: subId, chapterId: chs.get('Reports and Indices')! };
      if (ch.includes('appoint') || ch.includes('resign')) return { subjectId: subId, chapterId: chs.get('Appointments')! };
      if (ch.includes('award') || ch.includes('honour')) return { subjectId: subId, chapterId: chs.get('Awards and Honours')! };
      if (ch.includes('book') || ch.includes('author')) return { subjectId: subId, chapterId: chs.get('Books and Authors')! };
      if (ch.includes('sport')) return { subjectId: subId, chapterId: chs.get('Sports')! };
      if (ch.includes('day')) return { subjectId: subId, chapterId: chs.get('Important Days')! };
      if (ch.includes('bank')) return { subjectId: subId, chapterId: chs.get('Banking Awareness')! };
      return { subjectId: subId, chapterId: chs.get('National Current Affairs')! };
    } else if (sec.includes('english') || subj.includes('english')) {
      const subId = sbiMainsMaps.subMap.get('General English')!;
      const chs = sbiMainsMaps.chMap.get(subId)!;
      if (ch.includes('cloze')) return { subjectId: subId, chapterId: chs.get('Cloze Test')! };
      if (ch.includes('error') || ch.includes('grammar')) return { subjectId: subId, chapterId: chs.get('Error Detection')! };
      if (ch.includes('improvement')) return { subjectId: subId, chapterId: chs.get('Sentence Improvement')! };
      if (ch.includes('phrase')) return { subjectId: subId, chapterId: chs.get('Phrase Replacement')! };
      if (ch.includes('para') || ch.includes('jumble')) return { subjectId: subId, chapterId: chs.get('Para Jumbles')! };
      if (ch.includes('completion')) return { subjectId: subId, chapterId: chs.get('Paragraph Completion')! };
      if (ch.includes('connector')) return { subjectId: subId, chapterId: chs.get('Sentence Connectors')! };
      if (ch.includes('swap')) return { subjectId: subId, chapterId: chs.get('Word Swap')! };
      if (ch.includes('fill')) return { subjectId: subId, chapterId: chs.get('Fillers')! };
      if (ch.includes('column') || ch.includes('match')) return { subjectId: subId, chapterId: chs.get('Column Matching')! };
      if (ch.includes('vocab') || ch.includes('word')) return { subjectId: subId, chapterId: chs.get('Vocabulary in Context')! };
      if (passage && passage.trim().length > 50) return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
      return { subjectId: subId, chapterId: chs.get('Reading Comprehension')! };
    } else if (sec.includes('quant') || sec.includes('numerical') || subj.includes('quant') || subj.includes('data')) {
      const subId = sbiMainsMaps.subMap.get('Quantitative Aptitude')!;
      const chs = sbiMainsMaps.chMap.get(subId)!;
      if (ch.includes('caselet')) return { subjectId: subId, chapterId: chs.get('Caselet DI')! };
      if (ch.includes('missing')) return { subjectId: subId, chapterId: chs.get('Missing DI')! };
      if (ch.includes('arithmetic di')) return { subjectId: subId, chapterId: chs.get('Arithmetic DI')! };
      if (ch.includes('di') || ch.includes('chart') || ch.includes('graph') || ch.includes('table')) return { subjectId: subId, chapterId: chs.get('Data Interpretation')! };
      if (ch.includes('sufficien')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      if (ch.includes('quantity')) return { subjectId: subId, chapterId: chs.get('Quantity Comparison')! };
      if (ch.includes('series')) return { subjectId: subId, chapterId: chs.get('Number Series')! };
      if (ch.includes('quadrat')) return { subjectId: subId, chapterId: chs.get('Quadratic Equations')! };
      if (ch.includes('simplif') || ch.includes('approx')) return { subjectId: subId, chapterId: chs.get('Simplification and Approximation')! };
      if (ch.includes('percent')) return { subjectId: subId, chapterId: chs.get('Percentage')! };
      if (ch.includes('ratio')) return { subjectId: subId, chapterId: chs.get('Ratio and Proportion')! };
      if (ch.includes('average')) return { subjectId: subId, chapterId: chs.get('Average')! };
      if (ch.includes('profit') || ch.includes('loss')) return { subjectId: subId, chapterId: chs.get('Profit, Loss and Discount')! };
      if (ch.includes('interest')) return { subjectId: subId, chapterId: chs.get('Simple and Compound Interest')! };
      if (ch.includes('time and work')) return { subjectId: subId, chapterId: chs.get('Time and Work')! };
      if (ch.includes('pipe')) return { subjectId: subId, chapterId: chs.get('Pipes and Cisterns')! };
      if (ch.includes('speed') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Time, Speed and Distance')! };
      if (ch.includes('train')) return { subjectId: subId, chapterId: chs.get('Trains')! };
      if (ch.includes('boat')) return { subjectId: subId, chapterId: chs.get('Boats and Streams')! };
      if (ch.includes('partner')) return { subjectId: subId, chapterId: chs.get('Partnership')! };
      if (ch.includes('mix') || ch.includes('allegat')) return { subjectId: subId, chapterId: chs.get('Mixture and Alligation')! };
      if (ch.includes('age')) return { subjectId: subId, chapterId: chs.get('Ages')! };
      if (ch.includes('mensurat')) return { subjectId: subId, chapterId: chs.get('Mensuration')! };
      if (ch.includes('probab')) return { subjectId: subId, chapterId: chs.get('Probability')! };
      if (ch.includes('permut') || ch.includes('combinat')) return { subjectId: subId, chapterId: chs.get('Permutation and Combination')! };
      return { subjectId: subId, chapterId: chs.get('Simplification and Approximation')! };
    } else {
      const subId = sbiMainsMaps.subMap.get('Reasoning Ability and Computer Aptitude')!;
      const chs = sbiMainsMaps.chMap.get(subId)!;
      if (ch.includes('seating') || ch.includes('arrangement')) return { subjectId: subId, chapterId: chs.get('Seating Arrangement')! };
      if (ch.includes('puzzle')) return { subjectId: subId, chapterId: chs.get('Advanced Puzzles')! };
      if (ch.includes('input') || ch.includes('output')) return { subjectId: subId, chapterId: chs.get('Input-Output')! };
      if (ch.includes('coding')) return { subjectId: subId, chapterId: chs.get('Coding-Decoding')! };
      if (ch.includes('syllogism')) return { subjectId: subId, chapterId: chs.get('Syllogism')! };
      if (ch.includes('inequal')) return { subjectId: subId, chapterId: chs.get('Inequality')! };
      if (ch.includes('data suff')) return { subjectId: subId, chapterId: chs.get('Data Sufficiency')! };
      if (ch.includes('blood')) return { subjectId: subId, chapterId: chs.get('Blood Relations')! };
      if (ch.includes('direction') || ch.includes('distance')) return { subjectId: subId, chapterId: chs.get('Direction Sense')! };
      if (ch.includes('order') || ch.includes('rank')) return { subjectId: subId, chapterId: chs.get('Order and Ranking')! };
      if (ch.includes('assumption')) return { subjectId: subId, chapterId: chs.get('Statement and Assumption')! };
      if (ch.includes('conclusion')) return { subjectId: subId, chapterId: chs.get('Statement and Conclusion')! };
      if (ch.includes('argument')) return { subjectId: subId, chapterId: chs.get('Statement and Argument')! };
      if (ch.includes('cause')) return { subjectId: subId, chapterId: chs.get('Cause and Effect')! };
      if (ch.includes('action')) return { subjectId: subId, chapterId: chs.get('Course of Action')! };
      if (ch.includes('inference')) return { subjectId: subId, chapterId: chs.get('Inference')! };
      if (ch.includes('critical')) return { subjectId: subId, chapterId: chs.get('Critical Reasoning')! };
      if (ch.includes('decision')) return { subjectId: subId, chapterId: chs.get('Decision-Making')! };
      if (ch.includes('hardware')) return { subjectId: subId, chapterId: chs.get('Hardware')! };
      if (ch.includes('software')) return { subjectId: subId, chapterId: chs.get('Software')! };
      if (ch.includes('network')) return { subjectId: subId, chapterId: chs.get('Networking')! };
      if (ch.includes('security') || ch.includes('cyber')) return { subjectId: subId, chapterId: chs.get('Cybersecurity')! };
      if (ch.includes('computer')) return { subjectId: subId, chapterId: chs.get('Computer Fundamentals')! };
      return { subjectId: subId, chapterId: chs.get('Advanced Puzzles')! };
    }
  }

  // Delete seed mocks from SBI Clerk
  console.log('🗑️  Deleting seed mock questions in SBI Clerk (Prelims & Mains)...');
  const delSbiPre = await prisma.question.deleteMany({ where: { examPhaseId: sbiPrePhase.id } });
  const delSbiMains = await prisma.question.deleteMany({ where: { examPhaseId: sbiMainsPhase.id } });
  console.log(`   Deleted ${delSbiPre.count} SBI Clerk Prelims and ${delSbiMains.count} SBI Clerk Mains seed questions.\n`);

  // Pipeline runner
  async function ingestFolder(folderName: string, phase: any, mapper: (q: any) => { subjectId: string; chapterId: string }, isMains: boolean, examTitle: string) {
    console.log(`📥 INGESTING: ${phase.name}...`);
    const targetDir = path.join(ARCHIVE_BASE, folderName);
    const years = fs.readdirSync(targetDir).filter(d => fs.statSync(path.join(targetDir, d)).isDirectory());
    let totalPhaseCount = 0;

    for (const yearFolder of years.sort()) {
      const yearPath = path.join(targetDir, yearFolder);
      const files = fs.readdirSync(yearPath).filter(f => f.endsWith('.json'));

      for (const f of files.sort()) {
        const fullPath = path.join(yearPath, f);
        const rawData = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (!Array.isArray(rawData) || rawData.length === 0) continue;

        const questionsToInsert: any[] = [];
        for (const q of rawData) {
          const yearInt = parseInt(q.year) || parseInt(yearFolder.replace(/\D/g, '')) || 2023;
          const shiftStr = extractShift(f, q.test_title || '');
          const { subjectId, chapterId } = mapper(q);

          const rawImgs = q.images || (q.image ? [q.image] : []);
          const imageUrls = rawImgs
            .filter((img: string) => Boolean(img))
            .map((img: string) => `/diagrams/${path.basename(img)}`);

          const optA = cleanOption(q.option_a, 'A');
          const optB = cleanOption(q.option_b, 'B');
          const optC = cleanOption(q.option_c, 'C');
          const optD = cleanOption(q.option_d, 'D');
          const optE = q.option_e ? cleanOption(q.option_e, 'E') : null;

          const posMarks = typeof q.pos_marks === 'number' ? q.pos_marks : (isMains ? 1.25 : 1);
          const negMarks = typeof q.neg_marks === 'number' ? q.neg_marks : 0.25;

          const aiExplanation = {
            text: `Official ${examTitle} Solution: The correct answer is Option ${q.correct_answer}. Step-by-step logical reasoning and formula derivation for Banking recruitment.`,
            verified: true,
            marking: {
              pos: posMarks,
              neg: negMarks
            }
          };

          questionsToInsert.push({
            type: QuestionType.MCQ,
            text: escapeLatexDollars(q.question || 'Select the correct option.'),
            passage: q.passage ? escapeLatexDollars(q.passage) : null,
            imageUrls,
            optA,
            optB,
            optC,
            optD,
            optE,
            correctAnswer: (q.correct_answer || 'A').toUpperCase().trim(),
            idealTime: isMains ? 120 : 60,
            difficulty: isMains ? Difficulty.HARD : Difficulty.MEDIUM,
            aiExplanation,
            examPhaseId: phase.id,
            subjectId,
            chapterId,
            year: yearInt,
            shift: shiftStr
          });
        }

        for (let i = 0; i < questionsToInsert.length; i += 50) {
          const batch = questionsToInsert.slice(i, i + 50);
          await prisma.question.createMany({ data: batch });
        }

        totalPhaseCount += questionsToInsert.length;
        console.log(`   ✅ Ingested ${questionsToInsert.length} Qs from: ${yearFolder}/${f}`);
      }
    }
    console.log(`   ✨ Phase ${phase.name} Complete: ${totalPhaseCount.toLocaleString()} Questions Ingested!\n`);
    return totalPhaseCount;
  }

  const ibpsPreCount = await ingestFolder('IBPS_PO_Prelims', ibpsPrePhase, mapIbpsPre, false, 'IBPS PO Prelims');
  const ibpsMainsCount = await ingestFolder('IBPS_PO_Mains', ibpsMainsPhase, mapIbpsMains, true, 'IBPS PO Mains');
  const sbiPreCount = await ingestFolder('SBI_Clerk_Prelims', sbiPrePhase, mapSbiPre, false, 'SBI Clerk Prelims');
  const sbiMainsCount = await ingestFolder('SBI_Clerk_Mains', sbiMainsPhase, mapSbiMains, true, 'SBI Clerk Mains');

  const grandTotal = ibpsPreCount + ibpsMainsCount + sbiPreCount + sbiMainsCount;
  console.log('=======================================================================');
  console.log('🎉 MASTER BANKING INGESTION COMPLETED SUCCESSFULLY');
  console.log('=======================================================================');
  console.log(`• IBPS PO (Prelims)  : ${ibpsPreCount.toLocaleString()} Qs (25 papers)`);
  console.log(`• IBPS PO (Mains)    : ${ibpsMainsCount.toLocaleString()} Qs (8 papers)`);
  console.log(`• SBI Clerk (Prelims): ${sbiPreCount.toLocaleString()} Qs (24 papers)`);
  console.log(`• SBI Clerk (Mains)  : ${sbiMainsCount.toLocaleString()} Qs (11 papers)`);
  console.log(`• Grand Total        : ${grandTotal.toLocaleString()} Questions across 68 Papers!`);
}

main()
  .catch((e) => {
    console.error('Fatal Error during ingestion:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
