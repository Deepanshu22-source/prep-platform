// ============================================================================
// MODULE: src/lib/ncertTaxonomy.ts
// PURPOSE: Authoritative NCERT Class 11 & Class 12 Syllabus Taxonomy & Ordering
//          for Physics, Chemistry, Mathematics, and Biology across JEE, NEET, Boards.
// ============================================================================

export interface NcertMeta {
  classLevel: 11 | 12;
  orderIndex: number;
  unit: string;
}

// ----------------------------------------------------------------------------
// 1. MATHEMATICS NCERT TAXONOMY
// ----------------------------------------------------------------------------
const MATH_TAXONOMY: Record<string, NcertMeta> = {
  // Class 11 (orderIndex: 101 - 199)
  "Basic of Mathematics": { classLevel: 11, orderIndex: 101, unit: "Foundation" },
  "Mathematics in Physics": { classLevel: 11, orderIndex: 101, unit: "Foundation" },
  "Sets and Relations": { classLevel: 11, orderIndex: 102, unit: "Sets & Functions" },
  "Sets": { classLevel: 11, orderIndex: 102, unit: "Sets & Functions" },
  "Trigonometric Ratios & Identities": { classLevel: 11, orderIndex: 103, unit: "Trigonometry" },
  "Trigonometric Functions": { classLevel: 11, orderIndex: 103, unit: "Trigonometry" },
  "Trigonometric Equations": { classLevel: 11, orderIndex: 104, unit: "Trigonometry" },
  "Complex Number": { classLevel: 11, orderIndex: 105, unit: "Algebra" },
  "Complex Numbers and Quadratic Equations": { classLevel: 11, orderIndex: 105, unit: "Algebra" },
  "Quadratic Equation": { classLevel: 11, orderIndex: 106, unit: "Algebra" },
  "Quadratic Equations": { classLevel: 11, orderIndex: 106, unit: "Algebra" },
  "Linear Inequalities": { classLevel: 11, orderIndex: 107, unit: "Algebra" },
  "Permutation Combination": { classLevel: 11, orderIndex: 108, unit: "Algebra" },
  "Permutations and Combinations": { classLevel: 11, orderIndex: 108, unit: "Algebra" },
  "Binomial Theorem": { classLevel: 11, orderIndex: 109, unit: "Algebra" },
  "Sequences and Series": { classLevel: 11, orderIndex: 110, unit: "Algebra" },
  "Straight Lines": { classLevel: 11, orderIndex: 111, unit: "Coordinate Geometry" },
  "Circle": { classLevel: 11, orderIndex: 112, unit: "Coordinate Geometry" },
  "Circles": { classLevel: 11, orderIndex: 112, unit: "Coordinate Geometry" },
  "Parabola": { classLevel: 11, orderIndex: 113, unit: "Coordinate Geometry" },
  "Ellipse": { classLevel: 11, orderIndex: 114, unit: "Coordinate Geometry" },
  "Hyperbola": { classLevel: 11, orderIndex: 115, unit: "Coordinate Geometry" },
  "Conic Sections": { classLevel: 11, orderIndex: 112, unit: "Coordinate Geometry" },
  "Introduction to Three Dimensional Geometry": { classLevel: 11, orderIndex: 116, unit: "Coordinate Geometry" },
  "Limits": { classLevel: 11, orderIndex: 117, unit: "Calculus (11th)" },
  "Limits and Derivatives": { classLevel: 11, orderIndex: 117, unit: "Calculus (11th)" },
  "Statistics": { classLevel: 11, orderIndex: 118, unit: "Statistics & Probability" },
  "Mathematical Reasoning": { classLevel: 11, orderIndex: 119, unit: "Mathematical Reasoning" },

  // Class 12 (orderIndex: 201 - 299)
  "Functions": { classLevel: 12, orderIndex: 201, unit: "Relations & Functions" },
  "Relations and Functions": { classLevel: 12, orderIndex: 201, unit: "Relations & Functions" },
  "Inverse Trigonometric Functions": { classLevel: 12, orderIndex: 202, unit: "Inverse Trigonometry" },
  "Matrices": { classLevel: 12, orderIndex: 203, unit: "Algebra (12th)" },
  "Determinants": { classLevel: 12, orderIndex: 204, unit: "Algebra (12th)" },
  "Matrices and Determinants": { classLevel: 12, orderIndex: 203, unit: "Algebra (12th)" },
  "Continuity and Differentiability": { classLevel: 12, orderIndex: 205, unit: "Calculus" },
  "Differentiation": { classLevel: 12, orderIndex: 206, unit: "Calculus" },
  "Application of Derivatives": { classLevel: 12, orderIndex: 207, unit: "Calculus" },
  "Indefinite Integration": { classLevel: 12, orderIndex: 208, unit: "Calculus (Integrals)" },
  "Definite Integration": { classLevel: 12, orderIndex: 209, unit: "Calculus (Integrals)" },
  "Integrals": { classLevel: 12, orderIndex: 208, unit: "Calculus (Integrals)" },
  "Area Under Curves": { classLevel: 12, orderIndex: 210, unit: "Calculus (Applications)" },
  "Application of Integrals": { classLevel: 12, orderIndex: 210, unit: "Calculus (Applications)" },
  "Differential Equations": { classLevel: 12, orderIndex: 211, unit: "Calculus (Differential Eq)" },
  "Vector Algebra": { classLevel: 12, orderIndex: 212, unit: "Vectors & 3D" },
  "Vectors": { classLevel: 12, orderIndex: 212, unit: "Vectors & 3D" },
  "Three Dimensional Geometry": { classLevel: 12, orderIndex: 213, unit: "Vectors & 3D" },
  "Linear Programming": { classLevel: 12, orderIndex: 214, unit: "Linear Programming" },
  "Probability": { classLevel: 12, orderIndex: 215, unit: "Probability" },
};

// ----------------------------------------------------------------------------
// 2. PHYSICS NCERT TAXONOMY
// ----------------------------------------------------------------------------
const PHYSICS_TAXONOMY: Record<string, NcertMeta> = {
  // Class 11 (orderIndex: 101 - 199)
  "Mathematics in Physics": { classLevel: 11, orderIndex: 101, unit: "Mathematical Tools" },
  "Units and Dimensions": { classLevel: 11, orderIndex: 102, unit: "Units & Measurements" },
  "Physical World": { classLevel: 11, orderIndex: 102, unit: "Units & Measurements" },
  "Units and Measurements": { classLevel: 11, orderIndex: 102, unit: "Units & Measurements" },
  "Motion In One Dimension": { classLevel: 11, orderIndex: 103, unit: "Kinematics" },
  "Motion in a Straight Line": { classLevel: 11, orderIndex: 103, unit: "Kinematics" },
  "Motion In Two Dimensions": { classLevel: 11, orderIndex: 104, unit: "Kinematics" },
  "Motion in a Plane": { classLevel: 11, orderIndex: 104, unit: "Kinematics" },
  "Laws of Motion": { classLevel: 11, orderIndex: 105, unit: "Newton's Laws" },
  "Work Power Energy": { classLevel: 11, orderIndex: 106, unit: "Work, Energy & Power" },
  "Work, Energy and Power": { classLevel: 11, orderIndex: 106, unit: "Work, Energy & Power" },
  "Center of Mass Momentum and Collision": { classLevel: 11, orderIndex: 107, unit: "System of Particles" },
  "System of Particles and Rotational Motion": { classLevel: 11, orderIndex: 108, unit: "System of Particles & Rotational Motion" },
  "Rotational Motion": { classLevel: 11, orderIndex: 108, unit: "System of Particles & Rotational Motion" },
  "Gravitation": { classLevel: 11, orderIndex: 109, unit: "Gravitation" },
  "Mechanical Properties of Solids": { classLevel: 11, orderIndex: 110, unit: "Properties of Bulk Matter" },
  "Properties of Solids": { classLevel: 11, orderIndex: 110, unit: "Properties of Bulk Matter" },
  "Mechanical Properties of Fluids": { classLevel: 11, orderIndex: 111, unit: "Properties of Bulk Matter" },
  "Properties of Fluids": { classLevel: 11, orderIndex: 111, unit: "Properties of Bulk Matter" },
  "Thermal Properties of Matter": { classLevel: 11, orderIndex: 112, unit: "Heat & Thermodynamics" },
  "Thermodynamics": { classLevel: 11, orderIndex: 113, unit: "Heat & Thermodynamics" },
  "Kinetic Theory of Gases": { classLevel: 11, orderIndex: 114, unit: "Kinetic Theory" },
  "Kinetic Theory": { classLevel: 11, orderIndex: 114, unit: "Kinetic Theory" },
  "Oscillations": { classLevel: 11, orderIndex: 115, unit: "Oscillations & Waves" },
  "Waves and Sound": { classLevel: 11, orderIndex: 116, unit: "Oscillations & Waves" },
  "Waves": { classLevel: 11, orderIndex: 116, unit: "Oscillations & Waves" },

  // Class 12 (orderIndex: 201 - 299)
  "Electrostatics": { classLevel: 12, orderIndex: 201, unit: "Electrostatics" },
  "Electric Charges and Fields": { classLevel: 12, orderIndex: 201, unit: "Electrostatics" },
  "Capacitance": { classLevel: 12, orderIndex: 202, unit: "Electrostatics" },
  "Electrostatic Potential and Capacitance": { classLevel: 12, orderIndex: 202, unit: "Electrostatics" },
  "Current Electricity": { classLevel: 12, orderIndex: 203, unit: "Current Electricity" },
  "Magnetic Effects of Current": { classLevel: 12, orderIndex: 204, unit: "Magnetic Effects" },
  "Moving Charges and Magnetism": { classLevel: 12, orderIndex: 204, unit: "Magnetic Effects" },
  "Magnetic Properties of Matter": { classLevel: 12, orderIndex: 205, unit: "Magnetism & Matter" },
  "Magnetism and Matter": { classLevel: 12, orderIndex: 205, unit: "Magnetism & Matter" },
  "Electromagnetic Induction": { classLevel: 12, orderIndex: 206, unit: "EMI & AC" },
  "Alternating Current": { classLevel: 12, orderIndex: 207, unit: "EMI & AC" },
  "Electromagnetic Waves": { classLevel: 12, orderIndex: 208, unit: "EM Waves" },
  "Ray Optics": { classLevel: 12, orderIndex: 209, unit: "Optics" },
  "Ray Optics and Optical Instruments": { classLevel: 12, orderIndex: 209, unit: "Optics" },
  "Wave Optics": { classLevel: 12, orderIndex: 210, unit: "Optics" },
  "Dual Nature of Matter": { classLevel: 12, orderIndex: 211, unit: "Modern Physics" },
  "Dual Nature of Radiation and Matter": { classLevel: 12, orderIndex: 211, unit: "Modern Physics" },
  "Atomic Physics": { classLevel: 12, orderIndex: 212, unit: "Modern Physics" },
  "Atoms": { classLevel: 12, orderIndex: 212, unit: "Modern Physics" },
  "Nuclear Physics": { classLevel: 12, orderIndex: 213, unit: "Modern Physics" },
  "Nuclei": { classLevel: 12, orderIndex: 213, unit: "Modern Physics" },
  "Semiconductors": { classLevel: 12, orderIndex: 214, unit: "Semiconductors" },
  "Semiconductor Electronics": { classLevel: 12, orderIndex: 214, unit: "Semiconductors" },
  "Semiconductor Electronics: Materials, Devices and Simple Circuits": { classLevel: 12, orderIndex: 214, unit: "Semiconductors" },
  "Communication Systems": { classLevel: 12, orderIndex: 215, unit: "Communication" },
  "Experimental Physics": { classLevel: 12, orderIndex: 216, unit: "Experimental Skills" },
};

// ----------------------------------------------------------------------------
// 3. CHEMISTRY NCERT TAXONOMY
// ----------------------------------------------------------------------------
const CHEM_TAXONOMY: Record<string, NcertMeta> = {
  // Class 11 (orderIndex: 101 - 199)
  "Some Basic Concepts of Chemistry": { classLevel: 11, orderIndex: 101, unit: "Physical Chemistry" },
  "Structure of Atom": { classLevel: 11, orderIndex: 102, unit: "Physical Chemistry" },
  "Classification of Elements and Periodicity in Properties": { classLevel: 11, orderIndex: 103, unit: "Inorganic Chemistry" },
  "Chemical Bonding and Molecular Structure": { classLevel: 11, orderIndex: 104, unit: "Inorganic Chemistry" },
  "States of Matter": { classLevel: 11, orderIndex: 105, unit: "Physical Chemistry" },
  "Thermodynamics (C)": { classLevel: 11, orderIndex: 106, unit: "Chemical Thermodynamics" },
  "Chemical Thermodynamics": { classLevel: 11, orderIndex: 106, unit: "Chemical Thermodynamics" },
  "Thermodynamics": { classLevel: 11, orderIndex: 106, unit: "Chemical Thermodynamics" },
  "Chemical Equilibrium": { classLevel: 11, orderIndex: 107, unit: "Equilibrium" },
  "Ionic Equilibrium": { classLevel: 11, orderIndex: 108, unit: "Equilibrium" },
  "Equilibrium": { classLevel: 11, orderIndex: 107, unit: "Equilibrium" },
  "Redox Reactions": { classLevel: 11, orderIndex: 109, unit: "Physical Chemistry" },
  "Hydrogen": { classLevel: 11, orderIndex: 110, unit: "Inorganic Chemistry" },
  "s-Block Elements": { classLevel: 11, orderIndex: 111, unit: "Inorganic Chemistry" },
  "s Block Elements": { classLevel: 11, orderIndex: 111, unit: "Inorganic Chemistry" },
  "p Block Elements (Group 13 & 14)": { classLevel: 11, orderIndex: 112, unit: "Inorganic Chemistry" },
  "The p-Block Elements (11th)": { classLevel: 11, orderIndex: 112, unit: "Inorganic Chemistry" },
  "General Organic Chemistry": { classLevel: 11, orderIndex: 113, unit: "Organic Chemistry" },
  "Organic Chemistry: Some Basic Principles": { classLevel: 11, orderIndex: 113, unit: "Organic Chemistry" },
  "Organic Chemistry - Some Basic Principles and Techniques": { classLevel: 11, orderIndex: 113, unit: "Organic Chemistry" },
  "Hydrocarbons": { classLevel: 11, orderIndex: 114, unit: "Organic Chemistry" },
  "Environmental Chemistry": { classLevel: 11, orderIndex: 115, unit: "Environmental" },

  // Class 12 (orderIndex: 201 - 299)
  "Solid State": { classLevel: 12, orderIndex: 201, unit: "Physical Chemistry" },
  "The Solid State": { classLevel: 12, orderIndex: 201, unit: "Physical Chemistry" },
  "Solutions": { classLevel: 12, orderIndex: 202, unit: "Physical Chemistry" },
  "Electrochemistry": { classLevel: 12, orderIndex: 203, unit: "Physical Chemistry" },
  "Chemical Kinetics": { classLevel: 12, orderIndex: 204, unit: "Physical Chemistry" },
  "Surface Chemistry": { classLevel: 12, orderIndex: 205, unit: "Physical Chemistry" },
  "General Principles of Isolation of Elements": { classLevel: 12, orderIndex: 206, unit: "Inorganic Chemistry" },
  "General Principles and Processes of Isolation of Metals": { classLevel: 12, orderIndex: 206, unit: "Inorganic Chemistry" },
  "Isolation of Elements": { classLevel: 12, orderIndex: 206, unit: "Inorganic Chemistry" },
  "p Block Elements (Group 15, 16, 17 & 18)": { classLevel: 12, orderIndex: 207, unit: "Inorganic Chemistry" },
  "The p-Block Elements": { classLevel: 12, orderIndex: 207, unit: "Inorganic Chemistry" },
  "d and f Block Elements": { classLevel: 12, orderIndex: 208, unit: "Inorganic Chemistry" },
  "The d- and f-Block Elements": { classLevel: 12, orderIndex: 208, unit: "Inorganic Chemistry" },
  "Coordination Compounds": { classLevel: 12, orderIndex: 209, unit: "Inorganic Chemistry" },
  "Haloalkanes and Haloarenes": { classLevel: 12, orderIndex: 210, unit: "Organic Chemistry" },
  "Alcohols Phenols and Ethers": { classLevel: 12, orderIndex: 211, unit: "Organic Chemistry" },
  "Alcohols, Phenols and Ethers": { classLevel: 12, orderIndex: 211, unit: "Organic Chemistry" },
  "Aldehydes and Ketones": { classLevel: 12, orderIndex: 212, unit: "Organic Chemistry" },
  "Aldehydes, Ketones and Carboxylic Acids": { classLevel: 12, orderIndex: 212, unit: "Organic Chemistry" },
  "Carboxylic Acid Derivatives": { classLevel: 12, orderIndex: 213, unit: "Organic Chemistry" },
  "Amines": { classLevel: 12, orderIndex: 214, unit: "Organic Chemistry" },
  "Biomolecules": { classLevel: 12, orderIndex: 215, unit: "Biochemistry" },
  "Polymers": { classLevel: 12, orderIndex: 216, unit: "Applied Chemistry" },
  "Chemistry in Everyday Life": { classLevel: 12, orderIndex: 217, unit: "Applied Chemistry" },
  "Practical Chemistry": { classLevel: 12, orderIndex: 218, unit: "Practical Chemistry" },
};

// ----------------------------------------------------------------------------
// 4. BIOLOGY NCERT TAXONOMY
// ----------------------------------------------------------------------------
const BIO_TAXONOMY: Record<string, NcertMeta> = {
  // Class 11 (orderIndex: 101 - 199)
  "The Living World": { classLevel: 11, orderIndex: 101, unit: "Diversity in Living World" },
  "Biological Classification": { classLevel: 11, orderIndex: 102, unit: "Diversity in Living World" },
  "Plant Kingdom": { classLevel: 11, orderIndex: 103, unit: "Diversity in Living World" },
  "Animal Kingdom": { classLevel: 11, orderIndex: 104, unit: "Diversity in Living World" },
  "Morphology of Flowering Plants": { classLevel: 11, orderIndex: 105, unit: "Structural Organisation" },
  "Anatomy of Flowering Plants": { classLevel: 11, orderIndex: 106, unit: "Structural Organisation" },
  "Structural Organisation in Animals": { classLevel: 11, orderIndex: 107, unit: "Structural Organisation" },
  "Cell: The Unit of Life": { classLevel: 11, orderIndex: 108, unit: "Cell Structure & Function" },
  "Cell - The Unit of Life": { classLevel: 11, orderIndex: 108, unit: "Cell Structure & Function" },
  "Biomolecules (B)": { classLevel: 11, orderIndex: 109, unit: "Cell Structure & Function" },
  "Biomolecules": { classLevel: 11, orderIndex: 109, unit: "Cell Structure & Function" },
  "Cell Division and Chromosomes": { classLevel: 11, orderIndex: 110, unit: "Cell Structure & Function" },
  "Cell Cycle and Cell Division": { classLevel: 11, orderIndex: 110, unit: "Cell Structure & Function" },
  "Transport in Plants": { classLevel: 11, orderIndex: 111, unit: "Plant Physiology" },
  "Mineral Nutrition": { classLevel: 11, orderIndex: 112, unit: "Plant Physiology" },
  "Photosynthesis in Higher Plants": { classLevel: 11, orderIndex: 113, unit: "Plant Physiology" },
  "Photosynthesis": { classLevel: 11, orderIndex: 113, unit: "Plant Physiology" },
  "Respiration in Plants": { classLevel: 11, orderIndex: 114, unit: "Plant Physiology" },
  "Plant Growth and Development": { classLevel: 11, orderIndex: 115, unit: "Plant Physiology" },
  "Plant - Growth and Development": { classLevel: 11, orderIndex: 115, unit: "Plant Physiology" },
  "Digestion and Absorption": { classLevel: 11, orderIndex: 116, unit: "Human Physiology" },
  "Breathing and Exchange of Gases": { classLevel: 11, orderIndex: 117, unit: "Human Physiology" },
  "Body Fluids and Circulation": { classLevel: 11, orderIndex: 118, unit: "Human Physiology" },
  "Circulatory System": { classLevel: 11, orderIndex: 118, unit: "Human Physiology" },
  "Excretory Products and their Elimination": { classLevel: 11, orderIndex: 119, unit: "Human Physiology" },
  "Excretory System": { classLevel: 11, orderIndex: 119, unit: "Human Physiology" },
  "Locomotion and Movement": { classLevel: 11, orderIndex: 120, unit: "Human Physiology" },
  "Neural Control and Coordination": { classLevel: 11, orderIndex: 121, unit: "Human Physiology" },
  "Nervous System": { classLevel: 11, orderIndex: 121, unit: "Human Physiology" },
  "Sense Organs": { classLevel: 11, orderIndex: 122, unit: "Human Physiology" },
  "Chemical Coordination and Integration": { classLevel: 11, orderIndex: 123, unit: "Human Physiology" },
  "Endocrine Glands": { classLevel: 11, orderIndex: 123, unit: "Human Physiology" },

  // Class 12 (orderIndex: 201 - 299)
  "Reproduction in Organisms": { classLevel: 12, orderIndex: 201, unit: "Reproduction" },
  "Sexual Reproduction in Flowering Plants": { classLevel: 12, orderIndex: 202, unit: "Reproduction" },
  "Human Reproduction": { classLevel: 12, orderIndex: 203, unit: "Reproduction" },
  "Reproductive Health": { classLevel: 12, orderIndex: 204, unit: "Reproduction" },
  "Principles of Inheritance and Variation": { classLevel: 12, orderIndex: 205, unit: "Genetics and Evolution" },
  "Molecular Basis of Inheritance": { classLevel: 12, orderIndex: 206, unit: "Genetics and Evolution" },
  "Evolution": { classLevel: 12, orderIndex: 207, unit: "Genetics and Evolution" },
  "Human Health and Disease": { classLevel: 12, orderIndex: 208, unit: "Biology in Human Welfare" },
  "Human Health and Diseases": { classLevel: 12, orderIndex: 208, unit: "Biology in Human Welfare" },
  "Strategies for Enhancement in Food Production": { classLevel: 12, orderIndex: 209, unit: "Biology in Human Welfare" },
  "Microbes in Human Welfare": { classLevel: 12, orderIndex: 210, unit: "Biology in Human Welfare" },
  "Biotechnology: Principles and Processes": { classLevel: 12, orderIndex: 211, unit: "Biotechnology" },
  "Biotechnology - Principles and Processes": { classLevel: 12, orderIndex: 211, unit: "Biotechnology" },
  "Biotechnology and its Applications": { classLevel: 12, orderIndex: 212, unit: "Biotechnology" },
  "Biotechnology and Its Applications": { classLevel: 12, orderIndex: 212, unit: "Biotechnology" },
  "Organisms and Populations": { classLevel: 12, orderIndex: 213, unit: "Ecology and Environment" },
  "Ecosystem": { classLevel: 12, orderIndex: 214, unit: "Ecology and Environment" },
  "Biodiversity and Conservation": { classLevel: 12, orderIndex: 215, unit: "Ecology and Environment" },
  "Biodiversity and its Conservation": { classLevel: 12, orderIndex: 215, unit: "Ecology and Environment" },
  "Environmental Issues": { classLevel: 12, orderIndex: 216, unit: "Ecology and Environment" },
  "General Biology": { classLevel: 12, orderIndex: 299, unit: "Comprehensive Biology" },
};

function normalizeKey(str: string): string {
  return (str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Build pre-indexed lookup maps for normalized keys
const NORMALIZED_MATH = new Map<string, NcertMeta>();
for (const [k, v] of Object.entries(MATH_TAXONOMY)) NORMALIZED_MATH.set(normalizeKey(k), v);

const NORMALIZED_PHYSICS = new Map<string, NcertMeta>();
for (const [k, v] of Object.entries(PHYSICS_TAXONOMY)) NORMALIZED_PHYSICS.set(normalizeKey(k), v);

const NORMALIZED_CHEM = new Map<string, NcertMeta>();
for (const [k, v] of Object.entries(CHEM_TAXONOMY)) NORMALIZED_CHEM.set(normalizeKey(k), v);

const NORMALIZED_BIO = new Map<string, NcertMeta>();
for (const [k, v] of Object.entries(BIO_TAXONOMY)) NORMALIZED_BIO.set(normalizeKey(k), v);

/**
 * Authoritative lookup for NCERT Chapter metadata across all subjects
 */
export function getNcertChapterMeta(chapterName: string, subjectName: string = ""): NcertMeta {
  const cleanName = (chapterName || "").trim();
  const norm = normalizeKey(cleanName);
  const subLower = (subjectName || "").toLowerCase();

  // 1. Direct Subject Match
  if (subLower.includes("math")) {
    if (MATH_TAXONOMY[cleanName]) return MATH_TAXONOMY[cleanName];
    if (NORMALIZED_MATH.has(norm)) return NORMALIZED_MATH.get(norm)!;
  } else if (subLower.includes("physic")) {
    if (PHYSICS_TAXONOMY[cleanName]) return PHYSICS_TAXONOMY[cleanName];
    if (NORMALIZED_PHYSICS.has(norm)) return NORMALIZED_PHYSICS.get(norm)!;
  } else if (subLower.includes("chem")) {
    if (CHEM_TAXONOMY[cleanName]) return CHEM_TAXONOMY[cleanName];
    if (NORMALIZED_CHEM.has(norm)) return NORMALIZED_CHEM.get(norm)!;
  } else if (subLower.includes("bio") || subLower.includes("botany") || subLower.includes("zoology")) {
    if (BIO_TAXONOMY[cleanName]) return BIO_TAXONOMY[cleanName];
    if (NORMALIZED_BIO.has(norm)) return NORMALIZED_BIO.get(norm)!;
  }

  // 2. Cross-lookup across all tables
  if (MATH_TAXONOMY[cleanName]) return MATH_TAXONOMY[cleanName];
  if (NORMALIZED_MATH.has(norm)) return NORMALIZED_MATH.get(norm)!;

  if (PHYSICS_TAXONOMY[cleanName]) return PHYSICS_TAXONOMY[cleanName];
  if (NORMALIZED_PHYSICS.has(norm)) return NORMALIZED_PHYSICS.get(norm)!;

  if (CHEM_TAXONOMY[cleanName]) return CHEM_TAXONOMY[cleanName];
  if (NORMALIZED_CHEM.has(norm)) return NORMALIZED_CHEM.get(norm)!;

  if (BIO_TAXONOMY[cleanName]) return BIO_TAXONOMY[cleanName];
  if (NORMALIZED_BIO.has(norm)) return NORMALIZED_BIO.get(norm)!;

  // 3. Normalized Fallback Keyword Heuristics for any newly added custom chapters
  const lower = cleanName.toLowerCase();
  
  // Class 11 explicit indicators
  if (
    lower.includes("basic of math") || lower.includes("unit") || lower.includes("dimension") || 
    lower.includes("motion in one") || lower.includes("motion in a straight") ||
    lower.includes("motion in two") || lower.includes("motion in a plane") ||
    lower.includes("laws of motion") || lower.includes("work power") || lower.includes("work, power") ||
    lower.includes("gravitat") || lower.includes("properties of solids") || lower.includes("properties of fluids") || 
    lower.includes("thermal properties") || lower.includes("kinetic theory") || lower.includes("oscillation") || 
    lower.includes("waves and sound") || lower.includes("collision") || lower.includes("rotational motion") ||
    lower.includes("set") || lower.includes("trigonometric ratio") || lower.includes("trigonometric equation") ||
    lower.includes("complex number") || lower.includes("quadratic equation") || lower.includes("linear inequalit") || 
    lower.includes("permutation") || lower.includes("combination") || lower.includes("binomial theorem") || 
    lower.includes("sequence") || lower.includes("series") || lower.includes("straight line") || 
    lower.includes("circle") || lower.includes("parabola") || lower.includes("ellipse") || 
    lower.includes("hyperbola") || lower.includes("conic") || lower.includes("limit") || lower.includes("statistics") || 
    lower.includes("some basic concept") || lower.includes("structure of atom") || lower.includes("periodicity") ||
    lower.includes("chemical bonding") || lower.includes("states of matter") || lower.includes("chemical thermodynamics") ||
    lower.includes("chemical equilibrium") || lower.includes("ionic equilibrium") || lower.includes("redox") ||
    lower.includes("hydrogen") || lower.includes("s-block") || lower.includes("s block") ||
    lower.includes("hydrocarbon") || lower.includes("environmental chemistry") ||
    lower.includes("living world") || lower.includes("biological classification") ||
    lower.includes("plant kingdom") || lower.includes("animal kingdom") ||
    lower.includes("morphology of flowering") || lower.includes("anatomy of flowering") ||
    lower.includes("structural organisation in animals") || lower.includes("cell") ||
    lower.includes("photosynthesis") || lower.includes("respiration in plants") ||
    lower.includes("plant growth") || lower.includes("digestion") || lower.includes("breathing") ||
    lower.includes("body fluids") || lower.includes("excretory") || lower.includes("locomotion") ||
    lower.includes("neural control") || lower.includes("chemical coordination")
  ) {
    return { classLevel: 11, orderIndex: 150, unit: "Class 11 General" };
  }

  // Class 12 explicit indicators & default
  return { classLevel: 12, orderIndex: 250, unit: "Class 12 General" };
}

/**
 * Specifically checks if an exam has Class 11 vs Class 12 curriculum division (JEE, NEET, BITSAT).
 * Government exams (SSC, RRB, Banking, UPSC) NEVER have Class 11 vs Class 12.
 */
export function hasClassLevelCurriculum(examName: string = ""): boolean {
  if (!examName) return false;
  const upper = examName.toUpperCase();

  // Explicit Government / Competitive Exams -> NEVER have class levels
  if (
    upper.includes("RRB") ||
    upper.includes("SSC") ||
    upper.includes("IBPS") ||
    upper.includes("SBI") ||
    upper.includes("RBI") ||
    upper.includes("RAILWAY") ||
    upper.includes("NTPC") ||
    upper.includes("ALP") ||
    upper.includes("CGL") ||
    upper.includes("CHSL") ||
    upper.includes("CPO") ||
    upper.includes("MTS") ||
    upper.includes("GD") ||
    upper.includes("UPSC") ||
    upper.includes("BANK") ||
    upper.includes("CLERK") ||
    upper.includes("PO ") ||
    upper.includes("PO(") ||
    upper.endsWith("PO")
  ) {
    return false;
  }

  // School Board Exams are already single-class specific (Class 10 alone or Class 12 alone)
  if (
    upper.includes("CBSE") ||
    upper.includes("ICSE") ||
    upper.includes("ISC") ||
    upper.includes("BOARD") ||
    upper.includes("CLASS 10") ||
    upper.includes("CLASS 12") ||
    upper.includes("10TH") ||
    upper.includes("12TH")
  ) {
    return false;
  }

  // Multi-year entrance exams where students explicitly study both Class 11 and Class 12 syllabi
  return (
    upper.includes("JEE") ||
    upper.includes("NEET") ||
    upper.includes("BITSAT")
  );
}
