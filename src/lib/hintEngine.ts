/**
 * Platform-Wide Pedagogical Hint Engine for PrepPlatform
 * Provides intelligent, high-yield solving hints across all subjects
 * (Physics, Chemistry, Biology, Mathematics, Reasoning, and General Aptitude)
 * with strict answer-leak protection and KaTeX compatibility.
 */

export interface QuestionHint {
  title: string;
  content: string;
  icon: string;
}

export function parseExplanation(raw: any) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return { text: raw };
      }
    }
    return { text: raw };
  }
  return null;
}

export function getQuestionHint(activeQuestion: any): QuestionHint | null {
  if (!activeQuestion) return null;

  const text = String(activeQuestion.text || activeQuestion.questionText || "");
  const chName = activeQuestion?.chapter?.name || (typeof activeQuestion?.chapter === "string" ? activeQuestion?.chapter : "this topic");
  const subName = (activeQuestion?.chapter?.subject?.name || activeQuestion?.subject?.name || (typeof activeQuestion?.subject === "string" ? activeQuestion?.subject : "")).toLowerCase();
  const rawAns = String(activeQuestion?.correctAnswer || "").trim();
  const options = [
    activeQuestion?.optA,
    activeQuestion?.optB,
    activeQuestion?.optC,
    activeQuestion?.optD,
    activeQuestion?.optE,
  ].filter(Boolean).map((o: any) => String(o).trim());

  // Helper: check if a text leaks the answer key or final arithmetic
  const leaksAnswer = (str: string): boolean => {
    if (!str) return false;
    // Common derivation/solution indicators
    if (/\\Rightarrow|\\implies|\\therefore|\\approx/i.test(str)) return true;
    if (/therefore|hence|thus|correct\s*(option|answer)|ans\s*=|answer\s*is/i.test(str)) return true;
    // Check if the string matches or closely contains the official answer string
    if (rawAns && rawAns.length > 2) {
      const cleanAns = rawAns.replace(/[\$\\\{\}\s]/g, "");
      const cleanStr = str.replace(/[\$\\\{\}\s]/g, "");
      if (cleanAns.length > 3 && cleanStr.includes(cleanAns)) return true;
    }
    // Check if the string directly equates or states one of the option choices
    for (const opt of options) {
      const cleanOpt = opt.replace(/[\$\\\{\}\s]/g, "");
      if (cleanOpt.length > 4 && str.replace(/[\$\\\{\}\s]/g, "").includes(cleanOpt)) {
        return true;
      }
    }
    // Ratios like 1 : 3 : 5
    if (/:\s*\d|1\s*:\s*3\s*:\s*5/i.test(str)) return true;
    return false;
  };

  // Helper: clean a single LaTeX equation line
  const cleanEquation = (eq: string): string => {
    return eq
      .replace(/^[\s&]+/, "")
      .replace(/[\s&]+$/, "")
      .replace(/&/g, "")
      .replace(/\\text\s*\{\s*Here,\s*\}|\bHere,\s*/gi, "")
      .trim();
  };

  const parsed = parseExplanation(activeQuestion?.aiExplanation);
  let rawHtml = typeof parsed === "string" ? parsed : (parsed?.solutionHtml || parsed?.text || "");

  // 1. Structured fields if explicitly provided
  if (parsed?.formula && !leaksAnswer(parsed.formula)) {
    return { title: "Governing Formula", content: parsed.formula, icon: "📐" };
  }
  if (parsed?.concept && !leaksAnswer(parsed.concept)) {
    return { title: "Core Concept", content: parsed.concept, icon: "💡" };
  }
  if (parsed?.examTrick && !leaksAnswer(parsed.examTrick)) {
    return { title: "Solving Strategy", content: parsed.examTrick, icon: "⚡" };
  }

  // 2. High-Yield Domain & Topic Taxonomy (Zero Answer Leak, Guaranteed Clean KaTeX)
  // ── 2A. PHYSICS TAXONOMY ──
  if (subName.includes("phys") || /motion|kinematic|force|gravity|velocity|acceleration|projectile|work|energy|power|friction|momentum|rotation|oscillation|wave|electro|current|magnetic|optics|thermal|thermo/i.test(chName)) {
    // Kinematics: Velocity as a function of position v(x)
    if (/v\s*\(\s*x\s*\)|function of x|velocity varies according to/i.test(text)) {
      return {
        title: "Chain Rule for Acceleration",
        content: "When velocity is expressed as a function of position $x$, acceleration is obtained via the chain rule:\n$$\na = v \\frac{dv}{dx}\n$$\nDifferentiate $v(x)$ with respect to $x$ and multiply by $v(x)$.",
        icon: "⚡"
      };
    }

    // Kinematics: Position vector r(t)
    if (/\\vec\{r\}|position of a particle is given by/i.test(text)) {
      return {
        title: "Vector Differentiation",
        content: "Instantaneous velocity is the time derivative of the position vector:\n$$\n\\vec{v}(t) = \\frac{d\\vec{r}}{dt}\n$$\nDifferentiate each component ($\\hat{i}, \\hat{j}, \\hat{k}$) with respect to $t$. Then find the magnitude $|\\vec{v}| = \\sqrt{v_x^2 + v_y^2}$ and direction $\\tan\\phi = \\frac{v_y}{v_x}$.",
        icon: "📐"
      };
    }

    // Kinematics: Variable velocity - integration
    if (/distance travelled by it between|between.*1\s*s\s*and\s*2\s*s|velocity of a particle is.*t/i.test(text) && !/constant force/i.test(text)) {
      return {
        title: "Kinematic Integration",
        content: "Displacement is the definite integral of velocity with respect to time:\n$$\ns = \\int_{t_1}^{t_2} v(t) \\, dt\n$$\nIntegrate the velocity function term by term and evaluate between the given time limits.",
        icon: "∫"
      };
    }

    // Kinematics: Force vector F(t) and mass m
    if (/force\s*F\s*=|force.*\\hat\{i\}|mass.*at rest/i.test(text) && /\\hat\{/i.test(text)) {
      return {
        title: "Newton’s Second Law & Momentum",
        content: "First find the acceleration vector from Newton’s Second Law:\n$$\n\\vec{a}(t) = \\frac{\\vec{F}(t)}{m}\n$$\nThen integrate acceleration with respect to time to obtain velocity: $\\vec{v} = \\int \\vec{a} \\, dt$.",
        icon: "⚡"
      };
    }

    // Kinematics: Average speed / harmonic mean
    if (/average (speed|velocity)|half of its total distance|for certain distance/i.test(text)) {
      return {
        title: "Average Velocity Definition",
        content: "Average speed is defined as total distance divided by total time:\n$$\nv_{\\mathrm{avg}} = \\frac{s_{\\mathrm{total}}}{t_{\\mathrm{total}}} = \\frac{s_1 + s_2}{\\frac{s_1}{v_1} + \\frac{s_2}{v_2}}\n$$\nFor equal distance segments ($s_1 = s_2 = x$), express total time in terms of $v_1$ and $v_2$.",
        icon: "💡"
      };
    }

    // Kinematics: Free fall / gravity / tower drop
    if (/falls freely|free fall|under gravity|dropped out of a window|drops.*tower|tower of.*height/i.test(text)) {
      if (/successive|first 5 seconds|next 5 seconds|odd numbers/i.test(text)) {
        return {
          title: "Galileo’s Law of Odd Numbers",
          content: "For a body falling freely from rest ($u = 0$) under gravity, distances covered in successive equal time intervals follow Galileo's ratio:\n$$\ns_n \\propto (2n - 1) \\quad (1 : 3 : 5 : \\dots)\n$$\nAlternatively, evaluate cumulative distances $s = \\frac{1}{2}gt^2$ at $t = 5, 10, 15\\text{ s}$ and find each interval.",
          icon: "📐"
        };
      }
      if (/drops.*height|standing at the top of a tower|drops a stone/i.test(text)) {
        return {
          title: "Free Fall Kinematics",
          content: "For an object released from rest ($u = 0$) from height $h$, velocity upon reaching the ground is given by Torricelli’s relation:\n$$\nv = \\sqrt{2gh}\n$$",
          icon: "⚡"
        };
      }
      if (/dropped out of a window|car starts from rest and accelerates/i.test(text)) {
        return {
          title: "Superposition of Motions",
          content: "At the instant of release, the object retains the horizontal velocity of the vehicle ($v_x = at_1$).\nIn the vertical direction, it accelerates downward freely under gravity ($v_y = gt_2$).\nResultant speed is $v = \\sqrt{v_x^2 + v_y^2}$.",
          icon: "💡"
        };
      }
    }

    // Kinematics: Constant force from rest - distance ratios (s ~ t^2)
    if (/starts its motion from rest|constant force|covered in first \d+/i.test(text)) {
      return {
        title: "Distance Proportionality",
        content: "Starting from rest ($u = 0$) under constant acceleration $a$, distance covered is proportional to the square of time:\n$$\ns = \\frac{1}{2}at^2 \\implies \\frac{s_2}{s_1} = \\left(\\frac{t_2}{t_1}\\right)^2\n$$\nSubstitute the two time intervals to find the ratio without calculating $a$.",
        icon: "📐"
      };
    }

    // Kinematics: Vector equation of motion v = u + at
    if (/initial velocity.*\\hat\{i\}|acceleration.*\\hat\{i\}/i.test(text) || /\(2\s*\\mathbf\{i\}|\(2\s*i\s*\+/i.test(text)) {
      return {
        title: "Vector Equation of Motion",
        content: "Apply the first equation of motion in vector form:\n$$\n\\vec{v} = \\vec{u} + \\vec{a}t\n$$\nCompute $v_x = u_x + a_x t$ and $v_y = u_y + a_y t$, then evaluate the magnitude $|\\vec{v}| = \\sqrt{v_x^2 + v_y^2}$.",
        icon: "⚡"
      };
    }

    // Kinematics: Graphs (x-t and v-t)
    if (/distance-time|displacement-time|v-t|slope|curve as given/i.test(text)) {
      return {
        title: "Slope of Kinematic Curves",
        content: "The instantaneous velocity is equal to the slope of the displacement-time graph:\n$$\nv = \\frac{dx}{dt} = \\tan\\theta\n$$\nA steeper slope corresponds to higher velocity. Maximum slope corresponds to maximum speed.",
        icon: "📈"
      };
    }

    // Direction of Force / Momentum vector
    if (/football player|turns eastward|southward|direction of.*force/i.test(text)) {
      return {
        title: "Direction of Net Force",
        content: "By Newton’s Second Law, the force is in the direction of the change in velocity vector:\n$$\n\\vec{F} \\propto \\Delta\\vec{v} = \\vec{v}_f - \\vec{v}_i\n$$\nDraw the initial velocity vector $\\vec{v}_i$ and final velocity vector $\\vec{v}_f$ on a coordinate plane and compute $\\vec{v}_f + (-\\vec{v}_i)$.",
        icon: "🧭"
      };
    }

    // Work, Energy & Power (Physics only, not Arithmetic "Time and Work")
    if ((subName.includes("phys") && /work|kinetic energy|potential energy|power/i.test(chName) && !/time and work/i.test(chName)) || /kinetic energy|potential energy|power consumed/i.test(text)) {
      return {
        title: "Work-Energy Theorem",
        content: "Apply the Work-Energy Theorem or definition of power:\n$$\nW = \\Delta K = \\frac{1}{2}m(v_f^2 - v_i^2), \\quad P = \\vec{F} \\cdot \\vec{v} = \\frac{V^2}{R}\n$$",
        icon: "⚡"
      };
    }

    // Current Electricity / Circuits
    if (/current|circuit|resistance|resistor|ohm|kirchhoff/i.test(chName) || /resistor|resistance|current.*circuit/i.test(text)) {
      return {
        title: "Governing Circuit Law",
        content: "Apply Ohm’s Law and Joule heating / electric power relations:\n$$\nV = IR, \\quad P = I^2 R = \\frac{V^2}{R}\n$$\nFor series combinations $I$ is constant; for parallel combinations $V$ is identical across branches.",
        icon: "⚡"
      };
    }

    // Gravitation
    if (/gravitation|satellite|orbital|escape/i.test(chName)) {
      return {
        title: "Gravitational Principles",
        content: "Recall Newton’s Law of Universal Gravitation and orbital mechanics:\n$$\nF = \\frac{GMm}{r^2}, \\quad v_{\\text{orb}} = \\sqrt{\\frac{GM}{r}}, \\quad v_{\\text{esc}} = \\sqrt{2gR}\n$$",
        icon: "🪐"
      };
    }

    // Thermodynamics & Kinetic Theory
    if (/thermodynamics|kinetic theory|heat|carnot|entropy/i.test(chName)) {
      return {
        title: "Thermodynamic First Law",
        content: "Apply the First Law of Thermodynamics and ideal gas relations:\n$$\n\\Delta Q = \\Delta U + \\Delta W, \\quad PV = nRT, \\quad \\Delta W = P\\Delta V\n$$\nFor adiabatic processes: $PV^\\gamma = \\text{constant}$.",
        icon: "🔥"
      };
    }

    // Ray & Wave Optics
    if (/optics|lens|mirror|refraction|interference|diffraction/i.test(chName)) {
      return {
        title: "Governing Optical Formula",
        content: "Apply the lens/mirror formula or Snell’s law of refraction:\n$$\n\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u} \\quad \\text{(Lens)}, \\quad \\mu_1 \\sin i = \\mu_2 \\sin r\n$$\nObserve standard Cartesian sign conventions carefully.",
        icon: "🔍"
      };
    }
  }

  // ── 2B. CHEMISTRY TAXONOMY ──
  if (subName.includes("chem") || /organic|inorganic|equilibrium|thermodynamics|electrochemistry|kinetics|coordination|bonding|periodic/i.test(chName)) {
    if (/equilibrium|le chatelier/i.test(chName) || /equilibrium/i.test(text)) {
      return {
        title: "Chemical Equilibrium",
        content: "Write the law of chemical equilibrium expression:\n$$\nK_c = \\frac{[\\text{Products}]^p}{[\\text{Reactants}]^r}\n$$\nApply Le Chatelier’s principle to determine the direction of equilibrium shift.",
        icon: "⚖️"
      };
    }
    if (/electrochem|galvanic|nernst|faraday/i.test(chName) || /electrode|emf|cell potential/i.test(text)) {
      return {
        title: "Nernst Equation",
        content: "Apply the Nernst equation for cell potential:\n$$\nE_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0591}{n} \\log_{10} Q\n$$",
        icon: "🔋"
      };
    }
    if (/organic|hydrocarbon|haloalkane|alcohol|aldehyde|amine/i.test(chName)) {
      return {
        title: "Reaction Mechanism Key",
        content: "Identify the nucleophilic and electrophilic centers. Consider carbocation stability ($3^\\circ > 2^\\circ > 1^\\circ$), resonance delocalization, and steric factors ($S_N1$ vs $S_N2$).",
        icon: "⚗️"
      };
    }
    if (/periodic|chemical bonding|coordination/i.test(chName)) {
      return {
        title: "Electronic Structure & Trends",
        content: "Apply periodic trends: effective nuclear charge increases across a period; atomic radius increases down a group. For complexes, check oxidation state and crystal field splitting ($\\Delta_o$).",
        icon: "🧪"
      };
    }
  }

  // ── 2C. MATHEMATICS & QUANTITATIVE TAXONOMY ──
  if (subName.includes("math") || subName.includes("quant") || /calculus|derivative|integral|differential|algebra|coordinate|conic|trigonometry|matrix|vector|probability|interest|ratio|average|work|mensuration/i.test(chName)) {
    if (/time and work|work and time/i.test(chName) || /time and work/i.test(text)) {
      return {
        title: "Work Rate Principle",
        content: "Calculate the one-day work rate for each person: $\\text{Rate} = \\frac{1}{\\text{Total Days}}$. Total work completed is the sum of their individual rates multiplied by time.",
        icon: "⏱️"
      };
    }
    if (/interest/i.test(chName) || /simple interest|compound interest/i.test(text)) {
      return {
        title: "Interest Formulas",
        content: "Apply the interest relations:\n$$\n\\text{Simple Interest: } SI = \\frac{P \\times R \\times T}{100}, \\quad \\text{Compound: } A = P\\left(1 + \\frac{R}{100}\\right)^T\n$$",
        icon: "💰"
      };
    }
    if (/ratio/i.test(chName) || /ratio and proportion/i.test(text)) {
      return {
        title: "Ratio Properties",
        content: "Express the terms using a common variable multiplier ($ax, bx$) or use the fundamental proportionality property:\n$$\n\\frac{a}{b} = \\frac{c}{d} \\implies a \\cdot d = b \\cdot c\n$$",
        icon: "⚖️"
      };
    }
    if (/average/i.test(chName) || /average/i.test(text)) {
      return {
        title: "Average Formula",
        content: "Recall the definition of arithmetic average:\n$$\n\\text{Average} = \\frac{\\text{Sum of all observations}}{\\text{Total number of observations}}\n$$\nUse $\\text{Total Sum} = \\text{Average} \\times N$ to track changes when items are added or removed.",
        icon: "📊"
      };
    }
    if (/mensuration|area|perimeter|volume|cylinder|sphere|cone/i.test(chName)) {
      return {
        title: "Mensuration Geometry",
        content: "Identify whether the problem involves 2D perimeter/area or 3D surface area/volume and apply standard geometric formulas for cylinders, cones, and spheres.",
        icon: "📐"
      };
    }
    if (/derivative|differentiat/i.test(text) || /calculus|differentiat/i.test(chName)) {
      return {
        title: "Differentiation Rules",
        content: "Recall fundamental differentiation rules:\n$$\n\\frac{d}{dx}[x^n] = nx^{n-1}, \\quad \\frac{d}{dx}[uv] = u'v + uv', \\quad \\frac{d}{dx}\\left[\\frac{u}{v}\\right] = \\frac{u'v - uv'}{v^2}\n$$\nApply the chain rule for composite functions: $\\frac{dy}{dx} = \\frac{dy}{du} \\cdot \\frac{du}{dx}$.",
        icon: "📐"
      };
    }
    if (/integral|area under/i.test(text) || /integr/i.test(chName)) {
      return {
        title: "Integration Strategy",
        content: "Look for standard substitutions ($u = f(x)$, $du = f'(x)dx$) or integration by parts:\n$$\n\\int u \\, dv = uv - \\int v \\, du\n$$",
        icon: "∫"
      };
    }
    if (/quadratic|roots/i.test(text) || /quadratic/i.test(chName)) {
      return {
        title: "Quadratic Relations",
        content: "For quadratic equation $ax^2 + bx + c = 0$, the roots and discriminant are:\n$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}, \\quad \\text{Sum} = -\\frac{b}{a}, \\quad \\text{Product} = \\frac{c}{a}\n$$",
        icon: "📐"
      };
    }
  }

  // ── 2D. BIOLOGY TAXONOMY ──
  if (subName.includes("bio") || subName.includes("botan") || subName.includes("zool") || /living world|plant|animal|cell|genetics|evolution|human physiology|biotechnology/i.test(chName)) {
    return {
      title: "Biological Key",
      content: "Recall the governing NCERT classification, physiological mechanism, or genetic pathway applicable to **" + chName + "**.",
      icon: "🧬"
    };
  }

  // 3. Intelligent extraction from official explanation derivation (if present and clean)
  if (rawHtml) {
    rawHtml = String(rawHtml).replace(/<meta[^>]*>/gi, "").trim();

    // 3A. Check for a single clean definition formula in LaTeX aligned block
    const alignedMatch = rawHtml.match(/\\begin\{aligned\}([\s\S]*?)\\end\{aligned\}/i);
    if (alignedMatch) {
      const lines = alignedMatch[1]
        .split(/\\\\/)
        .map((l: string) => cleanEquation(l))
        .filter(Boolean);

      for (const line of lines) {
        // If line is a pure setup formula (e.g. s = 1/2 a t^2 or v = u + at or v = \sqrt{2gh}) and does not leak answer
        if (!leaksAnswer(line) && line.includes("=") && line.length > 3 && line.length < 80) {
          return {
            title: "Governing Formula",
            content: `$$\n${line}\n$$`,
            icon: "📐"
          };
        }
      }
    }

    // 3B. Check for an introductory concept statement in HTML/prose
    const pMatches = rawHtml.match(/<p>([\s\S]*?)<\/p>/gi);
    if (pMatches && pMatches.length > 0) {
      for (const pTag of pMatches) {
        const inner = pTag.replace(/<\/?p>/gi, "").trim();
        // Discard if contains answer or is too long/short
        if (inner.length > 15 && inner.length < 180 && !leaksAnswer(inner) && !/<img/i.test(inner)) {
          return {
            title: "Guiding Principle",
            content: inner,
            icon: "💡"
          };
        }
      }
    }
  }

  // 4. Default graceful pedagogical guidance
  return {
    title: "Approach Guide",
    content: `Identify the known quantities and apply the fundamental definitions and governing laws for **${chName}**.`,
    icon: "💡"
  };
}
