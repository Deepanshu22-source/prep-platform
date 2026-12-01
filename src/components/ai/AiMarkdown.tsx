"use client";

import React, { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface AiMarkdownProps {
  content: string;
  className?: string;
}

/**
 * 1. Expands single-line `$$ ... $$` equations (including indented ones inside list items)
 *    into proper CommonMark fenced multi-line `$$\n...\n$$` blocks so `remark-math` v6
 *    renders each equation on its own `<span class="katex-display">` line.
 * 2. Preserves intentional single-line prose/equation breaks without disturbing tables or code blocks.
 */
function normalizeAiMathAndLineBreaks(raw: string): string {
  if (!raw) return "";

  // Shield fenced code blocks first
  const codeShield: string[] = [];
  let text = raw.replace(/```[\s\S]*?```/g, (m) => {
    codeShield.push(m);
    return `__AI_CODE_SHIELD_${codeShield.length - 1}__`;
  });

  // Expand single-line $$...$$ (even when indented inside bullet/numbered lists) into fenced display math
  text = text.replace(/^([ \t]*)\$\$([^\n$]+?)\$\$[ \t]*$/gm, (_, indent, inner) => {
    return `\n${indent}$$\n${indent}${inner.trim()}\n${indent}$$\n`;
  });

  // Shield multi-line $$...$$ blocks so line-break insertion doesn't touch inside math blocks
  const mathShield: string[] = [];
  text = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
    mathShield.push(m);
    return `__AI_MATH_SHIELD_${mathShield.length - 1}__`;
  });

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const curr = lines[i];
    const next = i + 1 < lines.length ? lines[i + 1] : null;

    if (
      next !== null &&
      curr.trim() !== "" &&
      next.trim() !== "" &&
      !curr.trim().startsWith("|") &&
      !next.trim().startsWith("|") &&
      !curr.trim().startsWith("#") &&
      !next.trim().startsWith("#") &&
      !/^[-*+]\s+/.test(next.trim()) &&
      !/^\d+[\.\)]\s+/.test(next.trim()) &&
      !curr.includes("__AI_CODE_SHIELD_") &&
      !next.includes("__AI_CODE_SHIELD_") &&
      !curr.includes("__AI_MATH_SHIELD_") &&
      !next.includes("__AI_MATH_SHIELD_")
    ) {
      out.push(`${curr}  `);
    } else {
      out.push(curr);
    }
  }

  text = out
    .join("\n")
    .replace(/__AI_MATH_SHIELD_(\d+)__/g, (_, idx) => mathShield[Number(idx)] || "")
    .replace(/__AI_CODE_SHIELD_(\d+)__/g, (_, idx) => codeShield[Number(idx)] || "");

  return text;
}

export default function AiMarkdown({ content, className = "" }: AiMarkdownProps) {
  const formatted = useMemo(() => normalizeAiMathAndLineBreaks(content), [content]);

  if (!formatted) return null;

  return (
    <div
      className={`ai-markdown math-content text-[14.5px] sm:text-[15px] leading-[1.85] text-zinc-800 dark:text-zinc-100 space-y-3 break-words [&_.katex-display]:my-3 [&_.katex-display]:py-1 [&_.katex-display]:overflow-x-auto ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white pt-2 pb-0.5 leading-snug">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="text-[15px] sm:text-base font-bold text-zinc-950 dark:text-white pt-2 pb-0.5 leading-snug">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-sm sm:text-[15px] font-bold text-emerald-700 dark:text-emerald-400 pt-1.5 pb-0.5 leading-snug">
              {children}
            </h4>
          ),
          h4: ({ children }) => (
            <h5 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 pt-1 pb-0.5 leading-snug">
              {children}
            </h5>
          ),
          p: ({ children }) => (
            <p className="leading-[1.85] text-zinc-800 dark:text-zinc-200">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-2 text-zinc-800 dark:text-zinc-200">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-2 text-zinc-800 dark:text-zinc-200">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-[1.85]">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold text-zinc-950 dark:text-white">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-emerald-500 pl-3 py-1.5 my-2 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] rounded-r-lg text-zinc-700 dark:text-zinc-200 text-sm">
              {children}
            </blockquote>
          ),
          code: ({ children, className: codeClass }) => {
            const isBlock = Boolean(codeClass);
            if (isBlock) {
              return (
                <pre className="p-3 rounded-xl bg-zinc-100 dark:bg-black/40 border border-zinc-200 dark:border-white/10 overflow-x-auto text-xs font-mono">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-emerald-300 font-mono text-[13px]">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-2.5 rounded-xl border border-zinc-200 dark:border-white/10">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-zinc-100 dark:bg-white/[0.06] px-3 py-2 font-bold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-white/10">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-zinc-100 dark:border-white/[0.05] text-zinc-700 dark:text-zinc-200">
              {children}
            </td>
          ),
        }}
      >
        {formatted}
      </ReactMarkdown>
    </div>
  );
}
