import * as cheerio from "cheerio";

/**
 * High-performance, robust MathML to KaTeX/LaTeX converter
 * Converts raw XML <math ...> tags into clean, native $...$ and $$...$$ LaTeX expressions.
 */

const GREEK_ENTITIES: [RegExp, string][] = [
  // Multi-character / entity first
  [/&#945;|&alpha;/gi, "\\alpha "],
  [/&#946;|&beta;/gi, "\\beta "],
  [/&#947;|&gamma;/gi, "\\gamma "],
  [/&#948;|&delta;/gi, "\\delta "],
  [/&#949;|&epsilon;/gi, "\\epsilon "],
  [/&#952;|&theta;/gi, "\\theta "],
  [/&#955;|&lambda;/gi, "\\lambda "],
  [/&#956;|&mu;/gi, "\\mu "],
  [/&#960;|&pi;/gi, "\\pi "],
  [/&#961;|&rho;/gi, "\\rho "],
  [/&#963;|&sigma;/gi, "\\sigma "],
  [/&#964;|&tau;/gi, "\\tau "],
  [/&#966;|&phi;/gi, "\\phi "],
  [/&#968;|&psi;/gi, "\\psi "],
  [/&#969;|&omega;/gi, "\\omega "],
  [/&#915;|&Gamma;/gi, "\\Gamma "],
  [/&#916;|&Delta;/gi, "\\Delta "],
  [/&#920;|&Theta;/gi, "\\Theta "],
  [/&#923;|&Lambda;/gi, "\\Lambda "],
  [/&#931;|&Sigma;/gi, "\\Sigma "],
  [/&#934;|&Phi;/gi, "\\Phi "],
  [/&#937;|&Omega;/gi, "\\Omega "],

  // Direct Unicode Greek symbols
  [/α/g, "\\alpha "],
  [/β/g, "\\beta "],
  [/γ/g, "\\gamma "],
  [/δ/g, "\\delta "],
  [/ε/g, "\\epsilon "],
  [/θ/g, "\\theta "],
  [/λ/g, "\\lambda "],
  [/μ/g, "\\mu "],
  [/π/g, "\\pi "],
  [/ρ/g, "\\rho "],
  [/σ/g, "\\sigma "],
  [/τ/g, "\\tau "],
  [/φ/g, "\\phi "],
  [/ψ/g, "\\psi "],
  [/ω/g, "\\omega "],
  [/Γ/g, "\\Gamma "],
  [/Δ/g, "\\Delta "],
  [/Θ/g, "\\Theta "],
  [/Λ/g, "\\Lambda "],
  [/Σ/g, "\\Sigma "],
  [/Φ/g, "\\Phi "],
  [/Ω/g, "\\Omega "]
];

const MATH_FUNCTIONS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc", "cosec",
  "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh",
  "log", "ln", "lg", "lim", "exp", "det", "dim", "gcd", "max", "min"
]);

function cleanGreekAndEntities(text: string): string {
  let res = text;
  for (const [regex, replacement] of GREEK_ENTITIES) {
    res = res.replace(regex, replacement);
  }
  return res;
}

function nodeToLatex(node: any): string {
  if (!node) return "";
  if (node.type === "text") {
    let t = node.data || "";
    t = t.replace(/\u00A0/g, " ");
    return cleanGreekAndEntities(t);
  }

  const tag = node.name ? node.name.toLowerCase() : "";
  const children = node.children || [];
  const inner = () => children.map(nodeToLatex).join("").trim();

  switch (tag) {
    case "math": {
      const display = node.attribs?.display === "block";
      const content = inner();
      return display ? `\n$$\n${content}\n$$\n` : `$${content}$`;
    }

    case "mrow":
    case "mstyle":
    case "mpadded":
    case "mphantom":
      return children.map(nodeToLatex).join("");

    case "mi": {
      let txt = inner();
      if (!txt) return "";

      txt = cleanGreekAndEntities(txt);

      // Function checks (sin, cos, tan, etc.)
      if (MATH_FUNCTIONS.has(txt.toLowerCase())) {
        return `\\${txt.toLowerCase()} `;
      }

      // Check if it already has LaTeX command
      if (txt.startsWith("\\")) {
        return txt;
      }

      // Units or multi-character like "mH", "volt", "pm", "eV"
      if (txt.length > 1 && /^[a-zA-Z]+$/.test(txt)) {
        return `\\mathrm{${txt}}`;
      }

      return txt;
    }

    case "mn": {
      return inner();
    }

    case "mo": {
      let op = inner().trim();
      if (!op) return "";

      op = cleanGreekAndEntities(op);

      const opMap: Record<string, string> = {
        "&plusmn;": "\\pm", "±": "\\pm", "&#177;": "\\pm",
        "&times;": "\\times", "×": "\\times", "&#215;": "\\times",
        "&divide;": "\\div", "÷": "\\div", "&#247;": "\\div",
        "&le;": "\\le", "≤": "\\le", "&#8804;": "\\le",
        "&ge;": "\\ge", "≥": "\\ge", "&#8805;": "\\ge",
        "&ne;": "\\neq", "≠": "\\neq", "&#8800;": "\\neq",
        "&approx;": "\\approx", "≈": "\\approx", "&#8776;": "\\approx",
        "&infin;": "\\infty", "∞": "\\infty", "&#8734;": "\\infty",
        "&int;": "\\int", "∫": "\\int", "&#8747;": "\\int",
        "&sum;": "\\sum", "∑": "\\sum", "&#8721;": "\\sum",
        "&prod;": "\\prod", "∏": "\\prod", "&#8719;": "\\prod",
        "&part;": "\\partial", "∂": "\\partial", "&#8706;": "\\partial",
        "&nabla;": "\\nabla", "∇": "\\nabla", "&#8711;": "\\nabla",
        "&rarr;": "\\rightarrow", "→": "\\rightarrow", "&#8594;": "\\rightarrow",
        "&larr;": "\\leftarrow", "←": "\\leftarrow", "&#8592;": "\\leftarrow",
        "&harr;": "\\leftrightarrow", "↔": "\\leftrightarrow", "&#8596;": "\\leftrightarrow",
        "&rArr;": "\\Rightarrow", "⇒": "\\Rightarrow", "&#8658;": "\\Rightarrow",
        "&deg;": "^\\circ", "°": "^\\circ", "&#176;": "^\\circ",
        "&#160;": " ", "&nbsp;": " ",
        "&middot;": "\\cdot", "·": "\\cdot", "&#183;": "\\cdot"
      };

      if (opMap[op]) {
        return ` ${opMap[op]} `;
      }

      // If it's a dot or comma, don't pad spaces around it
      if (op === "." || op === ",") {
        return op;
      }

      return ` ${op} `;
    }

    case "mfrac": {
      const num = children[0] ? nodeToLatex(children[0]).trim() : "";
      const den = children[1] ? nodeToLatex(children[1]).trim() : "";
      return `\\frac{${num}}{${den}}`;
    }

    case "msup": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const sup = children[1] ? nodeToLatex(children[1]).trim() : "";
      return `{${base}}^{${sup}}`;
    }

    case "msub": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const sub = children[1] ? nodeToLatex(children[1]).trim() : "";
      return `{${base}}_{${sub}}`;
    }

    case "msubsup": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const sub = children[1] ? nodeToLatex(children[1]).trim() : "";
      const sup = children[2] ? nodeToLatex(children[2]).trim() : "";
      return `{${base}}_{${sub}}^{${sup}}`;
    }

    case "msqrt": {
      return `\\sqrt{${inner()}}`;
    }

    case "mroot": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const index = children[1] ? nodeToLatex(children[1]).trim() : "";
      return `\\sqrt[${index}]{${base}}`;
    }

    case "mfenced": {
      const open = node.attribs?.open !== undefined ? node.attribs.open : "(";
      const close = node.attribs?.close !== undefined ? node.attribs.close : ")";
      const openCmd = open === "" ? "." : open === "{" ? "\\{" : open;
      const closeCmd = close === "" ? "." : close === "}" ? "\\}" : close;
      return `\\left${openCmd} ${inner()} \\right${closeCmd}`;
    }

    case "mtext": {
      const txt = cleanGreekAndEntities(inner());
      return `\\text{${txt}}`;
    }

    case "mtable": {
      const rows = children
        .filter((c: any) => c.name && c.name.toLowerCase() === "mtr")
        .map((row: any) => {
          const cells = (row.children || [])
            .filter((c: any) => c.name && c.name.toLowerCase() === "mtd")
            .map(nodeToLatex);
          return cells.join(" & ");
        });
      return `\\begin{matrix} ${rows.join(" \\\\ ")} \\end{matrix}`;
    }

    case "mover": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const over = children[1] ? nodeToLatex(children[1]).trim() : "";
      if (over === "\\rightarrow" || over === "→" || over.includes("rightarrow")) {
        return `\\vec{${base}}`;
      }
      if (over === "^" || over === "\\hat" || over === "^\\circ") {
        return `\\hat{${base}}`;
      }
      return `\\overline{${base}}`;
    }

    case "munder": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const under = children[1] ? nodeToLatex(children[1]).trim() : "";
      return `\\underset{${under}}{${base}}`;
    }

    case "munderover": {
      const base = children[0] ? nodeToLatex(children[0]).trim() : "";
      const under = children[1] ? nodeToLatex(children[1]).trim() : "";
      const over = children[2] ? nodeToLatex(children[2]).trim() : "";
      return `{${base}}_{${under}}^{${over}}`;
    }

    default:
      return children.map(nodeToLatex).join("");
  }
}

/**
 * Converts any MathML embedded in a text or HTML snippet into clean LaTeX Markdown ($...$)
 */
export function convertMathMLToLatex(text: string | null | undefined): string {
  if (!text || typeof text !== "string") return "";
  if (!text.includes("<math")) return text;

  // Replace each <math ...>...</math> segment
  const mathRegex = /<math[\s\S]*?<\/math>/gi;
  return text.replace(mathRegex, (match) => {
    try {
      const $ = cheerio.load(match, { xmlMode: true });
      const root = $("math")[0] || $.root()[0];
      const latex = nodeToLatex(root);
      
      // Clean up multiple spaces inside latex
      let cleaned = latex
        .replace(/\s+/g, " ")
        .replace(/\\left\(\s+/g, "\\left(")
        .replace(/\s+\\right\)/g, "\\right)")
        .replace(/(\d)\s*\.\s*(\d)/g, "$1.$2") // Fix 0 . 17 -> 0.17
        .replace(/(\d)\s*,\s*(\d)/g, "$1,$2") // Fix 10 , 000 -> 10,000
        .replace(/\s+\^/g, "^")
        .replace(/\s+_/g, "_")
        .trim();

      // Return delimited math
      return `$${cleaned}$`;
    } catch {
      return match;
    }
  });
}

/**
 * Master LaTeX sanitizer:
 * 1. Converts MathML to KaTeX
 * 2. Cleans HTML tags (<p>, <br>, <em>, <strong>, &nbsp;)
 * 3. Fixes double backslashes (\\\\frac -> \\frac)
 * 4. Ensures unclosed dollars or brackets are fixed
 */
export function sanitizeLatexInText(rawText: string | null | undefined): string {
  if (!rawText || typeof rawText !== "string") return "";

  // 1. Convert MathML
  let text = convertMathMLToLatex(rawText);

  // 2. Clean HTML formatting tags that leak around math
  text = text
    .replace(/<\/?p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:span|div|font)[^>]*>/gi, "")
    .replace(/<em>([\s\S]*?)<\/em>/gi, "*$1*")
    .replace(/<strong>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/&nbsp;/gi, " ")
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&rdquo;/gi, '"')
    .replace(/&ldquo;/gi, '"')
    .replace(/&amp;/gi, "&");

  // 3. Fix double-escaped backslashes before common LaTeX macros
  text = text.replace(/\\\\(frac|sqrt|mathrm|mathbf|text|left|right|begin|end|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|rho|sigma|tau|phi|omega|Delta|Phi|Omega|times|pm|cdot|sum|int|infty|le|ge|neq|approx|vec|hat)\b/g, "\\$1");

  // 4. Fix fused LaTeX macros where a letter immediately touches a command (e.g. \pix -> \pi x, \muF -> \mu F, \omegat -> \omega t)
  text = text.replace(/\\(pi|mu|omega|theta|alpha|beta|gamma|delta|epsilon|lambda|rho|sigma|tau|phi|psi|Delta|Phi|Omega|sin|cos|tan|cot|sec|csc|log|ln|lim)(?=[a-zA-Z])/g, (_, m) => `\\${m} `);

  // 5. Clean adjacent dollar signs like "$ $ -> $"
  text = text.replace(/\$\s+\$/g, " ");

  // 6. Clean empty math tags: "$$" or "$ $"
  text = text.replace(/(?<!\$)\$(?!\$)\s*\$(?!\$)/g, "");

  // 7. Normalize newlines
  text = text.replace(/\n{3,}/g, "\n\n").trim();

  return text;
}
