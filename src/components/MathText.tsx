import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { 
  cleanBarcodeNoise, 
  cleanMarkingSchemeFromText, 
  formatMatchColumns,
  cleanOcrTypos
} from '@/lib/questionSanitizer';

interface MathTextProps {
  content: string;
  className?: string;
  imageUrls?: string[];
}

function formatQuestionTypography(content: string): string {
  if (!content) return "";

  // 1. Clean barcode noise, leaked marking schemes, OCR typos, and format match columns
  let text = cleanBarcodeNoise(content);
  text = cleanMarkingSchemeFromText(text);
  text = cleanOcrTypos(text);
  text = formatMatchColumns(text);

  // 2. Separate block math and inline math so LaTeX environments are strictly preserved
  const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);

  return parts.map((part, index) => {
    // If it is a math block (odd index), leave untouched
    if (index % 2 === 1) return part;

    let res = part;

    // A. Format statement items: (i), (ii), (iii), (iv), (v), (vi), (vii), (viii), (ix), (x)
    // When following punctuation or colons or line starts:
    res = res.replace(/(:\s*)(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s+/gi, ":\n\n$2 ");
    res = res.replace(/([.!?])\s*(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s+/gi, "$1\n\n$2 ");
    res = res.replace(/([.:;?])\s+(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s+/gi, "$1\n\n$2 ");
    res = res.replace(/(?<!\n)\n\s*(\((?:[ivxlcdm]+|[a-e]|\d+)\))\s*/gi, "\n\n$1 ");

    // Handle statement end followed immediately by next statement:
    // e.g. "in mature insulin. (ii) The insulin..." -> "in mature insulin.\n\n(ii) The insulin..."
    res = res.replace(/([.!?\w])\s*(\((?:[ivxlcdm]+)\))\s+/gi, "$1\n\n$2 ");

    // B. Format Assertion / Reason / Statement labels
    res = res.replace(/([.:;?])\s+(\*?\*?(?:Assertion|Reason|Statement\s+[I|V|X|\d]+)\*?\*?:?)/gi, "$1\n\n$2");
    res = res.replace(/(?<!\n)\n\s*(\*?\*?(?:Assertion|Reason|Statement\s+[I|V|X|\d]+)\*?\*?:?)/gi, "\n\n$1");

    // C. Format Option lead-ins (e.g. "Options:", "Choose the correct option:")
    res = res.replace(/([.!?\w])\s*(Options:|Choose the correct (?:option|match|statement):?|Select the correct (?:option|statement|answer):?)/gi, "$1\n\n$2");

    // D. Break lines before Match Column labels (e.g., P. Oxytocin, Q. Relaxin)
    res = res.replace(/([a-z0-9])\s+([P-S]\.\s+[A-Z])/g, "$1\n\n$2");

    // E. Preserve existing single newlines in markdown by appending double spaces ("  \n")
    // so Markdown does not collapse intentional line breaks into spaces!
    res = res.replace(/([^\n])\n([^\n])/g, "$1  \n$2");

    return res;
  }).join("");
}

export default function MathText({ content, className = "", imageUrls = [] }: MathTextProps) {
  // Pre-process content:
  // 1. Unescape dollar signs that the LLM might have escaped (e.g. \$ -> $)
  // 2. Ensure multi-line environments (\begin{aligned}, etc.) are always block math ($$)
  // 3. Convert LaTeX bracket blocks \[ \] and \( \) to \n$$\n and $
  // 4. Ensure $$ math blocks always have surrounding newlines so remark-math does not treat \begin as meta parameter
  // NOTE: Use replacer functions () => "..." to prevent JS from treating "$$" as an escape for single "$"
  let sanitizedContent = formatQuestionTypography(content || "")
    .replace(/\\\$/g, '$')
    .replace(/(\$|\\\()\\begin\{(aligned|array|matrix|cases|pmatrix|bmatrix)\}/gi, (_, __, env) => `\n$$\n\\begin{${env}}`)
    .replace(/\\end\{(aligned|array|matrix|cases|pmatrix|bmatrix)\}(\$|\\\))/gi, (_, env) => `\\end{${env}}\n$$\n`)
    .replace(/\\\(/g, '$')
    .replace(/\\\)/g, '$')
    .replace(/\\\[/g, () => '\n$$\n')
    .replace(/\\\]/g, () => '\n$$\n')
    .replace(/\$\$(?!\n)/g, () => '$$\n')
    .replace(/(?<!\n)\$\$/g, () => '\n$$');

  // 3. Process [IMAGE_1], [IMAGE_2] placeholders
  if (imageUrls && imageUrls.length > 0) {
    imageUrls.forEach((url, idx) => {
      const regex = new RegExp(`\\[IMAGE_${idx + 1}\\]`, 'g');
      sanitizedContent = sanitizedContent.replace(regex, `\n\n![Diagram ${idx + 1}](${url})\n\n`);
    });
  }

  // Strip any unmapped or orphaned [IMAGE_X] placeholders so raw tags are never shown to the user
  sanitizedContent = sanitizedContent.replace(/\[IMAGE_\d+\]/g, '');

  const hasTextColor = /\btext-(zinc|gray|slate|neutral|white|black|emerald|amber|rose|blue|indigo)-\d+\b/.test(className) || className.includes('text-black') || className.includes('text-white');
  const baseTextColor = hasTextColor ? "" : "text-zinc-900 dark:text-zinc-100";

  return (
    <div className={`math-content font-sans text-[1.05rem] leading-relaxed break-words [overflow-wrap:anywhere] ${baseTextColor} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeRaw, [rehypeKatex, { strict: false, throwOnError: false }]]}
        components={{
          img: ({node, ...props}) => (
            <span className="block my-5 text-center">
              <img 
                {...props} 
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
                className="inline-block max-w-full max-h-[460px] rounded-2xl border border-white/10 shadow-2xl bg-white p-3 mx-auto object-contain transition-all hover:scale-[1.01]" 
              />
            </span>
          ),
          p: ({node, ...props}) => (
            <p {...props} className="mb-3 leading-relaxed" />
          )
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}
