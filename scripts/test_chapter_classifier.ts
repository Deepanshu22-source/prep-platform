import { prisma } from "../src/lib/prisma";

const CHAPTER_RULES: { chapterName: string; keywords: RegExp }[] = [
  {
    chapterName: "Sexual Reproduction in Flowering Plants",
    keywords: /\b(angiosperm|flower|flowers|pollen|pollengrain|pollination|microspore|microsporogenesis|megaspore|megasporogenesis|anther|stamen|pistil|ovule|embryo sac|endosperm|apomixis|perisperm|cleistogamous|chasmogamous|tapetum|filiform apparatus|synergid|sporopollenin)\b/i
  },
  {
    chapterName: "Human Reproduction",
    keywords: /\b(spermatogenesis|oogenesis|spermatozoa|sperm|semen|testes|testis|ovary|ovaries|placenta|menstrual cycle|blastocyst|parturition|lactation|fallopian|corpus luteum|graafian follicle|leydig|sertoli|vas deferens|rete testis|vasa efferentia|oxytocin|relaxin|myometrium|endometrium|acrosome)\b/i
  },
  {
    chapterName: "Reproductive Health",
    keywords: /\b(contraceptive|contraception|amniocentesis|IVF|ZIFT|GIFT|ICSI|MTP|Copper-T|vasectomy|tubectomy|sterilisation|lactational amenorrhea|condom|saheli|std|stds|reproductive and child health|rch|infertility)\b/i
  },
  {
    chapterName: "Principles of Inheritance and Variation",
    keywords: /\b(mendel|mendelian|monohybrid|dihybrid|linkage|recombination|haemophilia|colour-blindness|color-blindness|thalassemia|sickle cell|klinefelter|turner's syndrome|turner syndrome|down's syndrome|down syndrome|punnett|pedigree|multiple alleles|codominance|incomplete dominance|law of segregation|independent assortment|pleiotropy|polygenic)\b/i
  },
  {
    chapterName: "Molecular Basis of Inheritance",
    keywords: /\b(replication fork|transcription|translation|lac operon|human genome project|hgp|dna fingerprinting|okazaki|trna|mrna|rrna|mrna|genetic code|codon|anticodon|rna polymerase|reverse transcription|chargaff|meselson|stahl|semiconservative|histone|nucleosome)\b/i
  },
  {
    chapterName: "Evolution",
    keywords: /\b(origin of life|darwin|darwinian|natural selection|hardy-weinberg|homologous organs|analogous organs|adaptive radiation|fossil|australopithecus|homo habilis|homo erectus|homo sapiens|big bang|oparin|haldane|miller|urey|speciation|genetic drift|founder effect|industrial melanism)\b/i
  },
  {
    chapterName: "Human Health and Disease",
    keywords: /\b(pathogen|aids|hiv|carcinogen|cancer|oncogene|malaria|plasmodium|typhoid|salmonella|pneumonia|streptococcus|amoebiasis|entamoeba|innate immunity|acquired immunity|allergy|interferon|lymphoid|b-lymphocyte|t-lymphocyte|antibody|antigen|vaccine|cannabinoid|opioid|morphine|cocaine|hallucinogen)\b/i
  },
  {
    chapterName: "Microbes in Human Welfare",
    keywords: /\b(fermentation|fermentor|fermenter|penicillin|penicillium|sewage treatment|activated sludge|bod|biochemical oxygen demand|biogas|methanogen|methanobacterium|mycorrhiza|biofertilizer|biocontrol|baculovirus|trichoderma|lactobacillus|curd|swiss cheese|propioni|streptokinase|cyclosporin a|statin|monascus)\b/i
  },
  {
    chapterName: "Biotechnology: Principles and Processes",
    keywords: /\b(restriction enzyme|restriction endonuclease|dna ligase|pbr322|gel electrophoresis|ethidium bromide|pcr|polymerase chain reaction|bioreactor|downstream processing|taq polymerase|palindromic sequence|competent host|heat shock|microinjection|biolistics|gene gun|selectable marker|origin of replication|ori)\b/i
  },
  {
    chapterName: "Biotechnology and its Applications",
    keywords: /\b(bt cotton|bt toxin|bacillus thuringiensis|cry gene|cry protein|rna interference|rnai|transgenic animal|ada deficiency|adenosine deaminase|gene therapy|humulin|pro-insulin|c-peptide|elisa|biopiracy|pest-resistant)\b/i
  },
  {
    chapterName: "Organisms and Populations",
    keywords: /\b(conformer|regulator|diapause|hibernation|aestivation|population density|natality|mortality|carrying capacity|logistic growth|exponential growth|mutualism|commensalism|parasitism|predation|amensalism|allen's rule|verhulst-pearl)\b/i
  },
  {
    chapterName: "Ecosystem",
    keywords: /\b(gross primary productivity|gpp|net primary productivity|npp|trophic level|ecological pyramid|pyramid of biomass|pyramid of energy|pyramid of numbers|detritus|decomposition|stratification|food web|standing crop)\b/i
  },
  {
    chapterName: "Biodiversity and Conservation",
    keywords: /\b(biodiversity hotspot|iucn|red list|in-situ conservation|ex-situ conservation|national park|sanctuary|biosphere reserve|sacred grove|sacred groves|rivet popper|alexander von humboldt|species-area relationship|endemic species|alien species invasion|extinction)\b/i
  }
];

async function testClassifier() {
  const chapters = await prisma.chapter.findMany({
    where: { subject: { name: { contains: "Biology", mode: "insensitive" } } },
    select: { id: true, name: true }
  });
  const chapMap = new Map(chapters.map(c => [c.name, c.id]));

  console.log("=== TESTING CHAPTER RE-CLASSIFIER ===");
  
  // Test spermatogenesis Q23 from Flowering Plants
  const q23 = await prisma.question.findFirst({
    where: { text: { contains: "Where does spermatogenesis occur in human testes" } },
    include: { chapter: true }
  });

  if (q23) {
    console.log(`Current: ID ${q23.id} in "${q23.chapter?.name}"`);
    for (const rule of CHAPTER_RULES) {
      if (rule.keywords.test(q23.text)) {
        console.log(`  -> Matches: "${rule.chapterName}" (Target ID: ${chapMap.get(rule.chapterName)})`);
        break;
      }
    }
  }

  // Test Insulin Q25 from Human Reproduction
  const qInsulin = await prisma.question.findFirst({
    where: { text: { contains: "With respect to insulin, choose the correct option" } },
    include: { chapter: true }
  });

  if (qInsulin) {
    console.log(`Current: ID ${qInsulin.id} in "${qInsulin.chapter?.name}"`);
    for (const rule of CHAPTER_RULES) {
      if (rule.keywords.test(qInsulin.text)) {
        console.log(`  -> Matches: "${rule.chapterName}" (Target ID: ${chapMap.get(rule.chapterName)})`);
        break;
      }
    }
  }
}

testClassifier().catch(console.error).finally(() => process.exit(0));
