import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { 
  cleanBarcodeNoise, 
  cleanMarkingSchemeFromText, 
  formatMatchColumns,
  cleanOcrTypos,
  stripDeadLocalDiagrams,
  normalizeNakedLatexOutsideMath,
} from '@/lib/questionSanitizer';

interface MathTextProps {
  content: string;
  className?: string;
  imageUrls?: string[];
}

function convertMarkdownTablesToHtml(text: string): string {
  if (!text || !text.includes("|")) return text;
  const tableRegex = /(?:^[ \t]*\|.+\|[ \t]*(?:\r?\n|$)){2,}/gm;
  return text.replace(tableRegex, (match) => {
    const lines = match.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return match;
    const parseRow = (line: string) => line.replace(/^[ \t]*\|/, "").replace(/\|[ \t]*$/, "").split("|").map(c => c.trim().replace(/\*\*(.*?)\*\*/g, '<b>$1</b>'));
    const headerCells = parseRow(lines[0]);
    const isSep = /^\|?\s*:?-+:?\s*\|\s*:?-+:?\s*\|?/.test(lines[1]);
    const bodyStartIndex = isSep ? 2 : 1;
    let html = `\n\n<table class="my-4 border-collapse border border-zinc-300 dark:border-zinc-700 text-left text-sm print:text-[13px] w-full max-w-xl">\n<thead><tr class="bg-zinc-100 dark:bg-zinc-800 print:bg-zinc-100">`;
    for (const cell of headerCells) {
      html += `<th class="border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 font-bold print:border-zinc-400">${cell}</th>`;
    }
    html += `</tr></thead>\n<tbody>`;
    for (let r = bodyStartIndex; r < lines.length; r++) {
      const rowCells = parseRow(lines[r]);
      html += `<tr class="border-b border-zinc-200 dark:border-zinc-800 print:border-zinc-300">`;
      for (const cell of rowCells) {
        html += `<td class="border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 print:border-zinc-400">${cell}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table>\n\n`;
    return html;
  });
}

function formatQuestionTypography(content: string): string {
  if (!content) return "";

  // 1. Strip dead local diagram paths, clean barcode noise, leaked marking schemes, OCR typos, and format match columns
  let text = stripDeadLocalDiagrams(content);
  text = cleanBarcodeNoise(text);
  text = cleanMarkingSchemeFromText(text);
  text = cleanOcrTypos(text);
  text = formatMatchColumns(text);

  // 2. Clean trailing fill-in-the-blank dashes or dots (e.g. "is -----------" or "equal to ________")
  text = text.replace(/\s*[-_]{3,}\s*(?=\n|$)/g, " ______.");
  text = text.replace(/\s*[-_]{3,}\s*$/g, " ______.");

  // 3. Protect block math ($$...$$) from line normalization
  const mathBlocks: string[] = [];
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match, inner) => {
    const trimmed = inner.trim();
    // Demote raw isolated simple scalar terms ($$20%$$, $$x$$) to inline math
    if (
      !trimmed.includes("\\begin{") &&
      !trimmed.includes("\\\\") &&
      !trimmed.includes("=") &&
      !trimmed.includes("\\frac") &&
      !trimmed.includes("\\dfrac") &&
      !trimmed.includes("\\sqrt") &&
      !trimmed.includes("\\sum") &&
      !trimmed.includes("\\int") &&
      trimmed.length <= 30
    ) {
      return `$${trimmed}$`;
    }
    mathBlocks.push(trimmed);
    return `\n\n__MATH_BLOCK_${mathBlocks.length - 1}__\n\n`;
  });

  // 4. Line-by-line normalization: join soft OCR sentence breaks with space, while strictly preserving
  // intentional paragraph breaks before subparts ((a), (b), (i), (ii)), list numbers, and OR dividers
  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  const normalizedLines: string[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line) {
      if (normalizedLines.length > 0 && normalizedLines[normalizedLines.length - 1] !== "") {
        normalizedLines.push("");
      }
      continue;
    }

    const isBlockStart =
      /^(?:\([a-z\divx]+\)|\d+[\.\)]|\*?\*?(?:Assertion|Reason|Statement|OR|\*\*OR\*\*|Note|Options|Case|Part)\b)/i.test(line) ||
      /^—\s*OR\s*—/i.test(line) ||
      line.startsWith("__MATH_BLOCK_") ||
      line.startsWith("\\begin") ||
      line.startsWith("|") ||
      line.startsWith("- ") ||
      line.startsWith("* ") ||
      line.startsWith("[IMAGE_");

    if (normalizedLines.length === 0) {
      normalizedLines.push(line);
    } else {
      const prevLine = normalizedLines[normalizedLines.length - 1];
      if (prevLine === "" || prevLine.startsWith("__MATH_BLOCK_") || isBlockStart) {
        normalizedLines.push("");
        normalizedLines.push(line);
      } else if (line.startsWith("|") && prevLine.startsWith("|")) {
        // Consecutive table rows stay tightly joined without blank lines
        normalizedLines.push(line);
      } else if (prevLine.startsWith("|") && !line.startsWith("|")) {
        // Line following a table should start as a new block
        normalizedLines.push("");
        normalizedLines.push(line);
      } else {
        if (prevLine.endsWith("-") && !prevLine.endsWith(" -")) {
          normalizedLines[normalizedLines.length - 1] = prevLine.slice(0, -1) + line;
        } else {
          normalizedLines[normalizedLines.length - 1] = prevLine + " " + line;
        }
      }
    }
  }
  text = normalizedLines.join("\n");

  // Restore protected math blocks as proper display blocks
  text = text.replace(/__MATH_BLOCK_(\d+)__/g, (_, idx) => {
    return `$$\n${mathBlocks[Number(idx)]}\n$$`;
  });

  // 5. Structure explicit statement items: (i), (ii), Assertion, Reason
  text = text.replace(/(:\s*)(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s+/gi, ":\n\n$2 ");
  text = text.replace(/([.!?])\s*(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s+/gi, "$1\n\n$2 ");
  text = text.replace(/([.:;?])\s+(\*?\*?(?:Assertion|Reason|Statement\s+[I|V|X|\d]+)\*?\*?:?)/gi, "$1\n\n$2");
  text = text.replace(/([.!?\w])\s*(Options:|Choose the correct (?:option|match|statement):?|Select the correct (?:option|statement|answer):?)/gi, "$1\n\n$2");

  // Clean redundant spaces
  text = text.replace(/ +/g, " ").trim();

  return text;
}

export default function MathText({ content, className = "", imageUrls = [] }: MathTextProps) {
  // Pre-process content:
  // 1. Format question typography, preserving math blocks
  // 2. Automatically upgrade \frac to \dfrac to ensure proper vertical clearance
  // 3. Convert LaTeX bracket blocks \[ \] and \( \) to \n$$\n and $
  // 4. Ensure $$ math blocks always have surrounding newlines so remark-math renders display block
  let sanitizedContent = formatQuestionTypography(content || "")
    .replace(/\\frac(?=\{)/g, "\\dfrac")
    .replace(/\\dfrac\{([A-Za-z]+)(\d+)?\}\{([A-Za-z]+)(\d+)?\}/g, (match, numWord, numDigit, denWord, denDigit) => {
      if (numWord.startsWith("text") || denWord.startsWith("text")) return match;
      const numPart = `\\text{${numWord}}${numDigit ? `_${numDigit}` : ''}`;
      const denPart = `\\text{${denWord}}${denDigit ? `_${denDigit}` : ''}`;
      return `\\dfrac{${numPart}}{${denPart}}`;
    })
    .replace(/\\dfrac\{([A-Za-z]+(?:\s+[A-Za-z]+)+)\}\{([A-Za-z]+(?:\s+[A-Za-z]+)+)\}/g, (match, num, den) => {
      if (num.startsWith("\\text") || den.startsWith("\\text")) return match;
      return `\\dfrac{\\text{${num}}}{\\text{${den}}}`;
    })
    .replace(/\\\(/g, '$')
    .replace(/\\\)/g, '$')
    .replace(/\\\[/g, () => '\n$$\n')
    .replace(/\\\]/g, () => '\n$$\n')
    .replace(/\$\$(?!\n)/g, () => '$$\n')
    .replace(/(?<!\n)\$\$/g, () => '\n$$');

  // Auto-wrap any naked LaTeX commands (e.g. `15\text{ cm}`, `180\text{ cm}^2`, `\frac{a}{b}`) that leaked outside `$...$`
  sanitizedContent = normalizeNakedLatexOutsideMath(sanitizedContent)
    .replace(/\\frac(?=\{)/g, "\\dfrac");

  // Fix fused LaTeX macros where a letter immediately touches a command (e.g. \pix -> \pi x, \muF -> \mu F, \omegat -> \omega t)
  sanitizedContent = sanitizedContent.replace(/\\(pi|mu|omega|theta|alpha|beta|gamma|delta|epsilon|lambda|rho|sigma|tau|phi|psi|Delta|Phi|Omega|sin|cos|tan|cot|sec|csc|log|ln|lim)(?=[a-zA-Z])/g, (_, m) => `\\${m} `);

  // 3. Process [IMAGE_1], [IMAGE_2] placeholders (ignoring dead local paths)
  const validImageUrls = (imageUrls || []).filter(
    (u) => typeof u === "string" && u.trim() !== "" && !/^\/(?:static\/)?diagrams\//i.test(u.trim())
  );
  if (validImageUrls.length > 0) {
    validImageUrls.forEach((url, idx) => {
      const regex = new RegExp(`\\[IMAGE_${idx + 1}\\]`, 'g');
      sanitizedContent = sanitizedContent.replace(regex, `\n\n![Diagram ${idx + 1}](${url})\n\n`);
    });
  }

  // Strip any unmapped or orphaned [IMAGE_X] placeholders so raw tags are never shown to the user
  sanitizedContent = sanitizedContent.replace(/\[IMAGE_\d+\]/g, '');

  // Convert markdown tables to clean HTML tables supported by rehypeRaw
  sanitizedContent = convertMarkdownTablesToHtml(sanitizedContent);

  const hasTextColor = /\btext-(zinc|gray|slate|neutral|white|black|emerald|amber|rose|blue|indigo)-\d+\b/.test(className) || className.includes('text-black') || className.includes('text-white');
  const baseTextColor = hasTextColor ? "" : "text-zinc-900 dark:text-zinc-100";

  return (
    <div dir="auto" className={`math-content font-sans text-[1.05rem] leading-relaxed break-words [overflow-wrap:anywhere] ${baseTextColor} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeKatex, { strict: false, throwOnError: false }]]}
        components={{
          table: ({node, ...props}) => (
            <div className="my-4 overflow-x-auto">
              <table className="border-collapse border border-zinc-300 dark:border-zinc-700 w-full max-w-xl text-sm print:text-[13px] text-left" {...props} />
            </div>
          ),
          thead: ({node, ...props}) => <thead className="bg-zinc-100 dark:bg-zinc-800 print:bg-zinc-100" {...props} />,
          th: ({node, ...props}) => <th className="border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 font-bold print:border-zinc-400" {...props} />,
          td: ({node, ...props}) => <td className="border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 print:border-zinc-400" {...props} />,
          img: ({node, ...props}) => (
            <span className="block my-5 text-center">
              <img 
                {...props} 
                onError={(e) => {
                  const target = e.currentTarget as HTMLElement;
                  if (target.parentElement) {
                    target.parentElement.style.display = 'none';
                  } else {
                    target.style.display = 'none';
                  }
                }}
                className="inline-block max-w-full max-h-[460px] rounded-2xl border border-white/10 shadow-2xl bg-white p-3 mx-auto object-contain transition-all hover:scale-[1.01]" 
              />
            </span>
          ),
          p: ({node, children, ...props}) => {
            const raw = React.Children.toArray(children).map(c => typeof c === 'string' ? c : (c as any)?.props?.children || '').join('').trim();
            if (/^(?:\*\*OR\*\*|OR|—\s*OR\s*—)$/i.test(raw)) {
              return (
                <div className="my-5 py-2 text-center border-y border-dashed border-zinc-300 dark:border-zinc-700 print:border-zinc-400">
                  <span className="font-sans font-bold uppercase tracking-widest text-xs px-3 py-1 bg-zinc-100 dark:bg-zinc-800 print:bg-zinc-100 text-zinc-800 dark:text-zinc-200 print:text-black rounded border border-zinc-300 dark:border-zinc-700 print:border-zinc-400">
                    — OR —
                  </span>
                </div>
              );
            }
            return <p dir="auto" {...props} className="mb-3 leading-relaxed">{children}</p>;
          }
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}
