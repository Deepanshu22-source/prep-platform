"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface AiMarkdownProps {
  content: string;
  className?: string;
}

export default function AiMarkdown({ content, className = "" }: AiMarkdownProps) {
  if (!content) return null;

  return (
    <div
      className={`ai-markdown text-[14.5px] sm:text-[15px] leading-[1.75] text-zinc-800 dark:text-zinc-100 space-y-3 break-words [&_.katex-display]:my-3.5 [&_.katex-display]:py-1 [&_.katex-display]:overflow-x-auto [&_.katex]:leading-[1.65] ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white pt-2 pb-0.5">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="text-[15px] sm:text-base font-bold text-zinc-950 dark:text-white pt-2 pb-0.5">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-sm sm:text-[15px] font-bold text-emerald-700 dark:text-emerald-400 pt-1.5 pb-0.5">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="leading-relaxed text-zinc-800 dark:text-zinc-200">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-zinc-800 dark:text-zinc-200">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-zinc-800 dark:text-zinc-200">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold text-zinc-950 dark:text-white">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-emerald-500 pl-3 py-1 my-2 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] rounded-r-lg text-zinc-700 dark:text-zinc-200 text-sm">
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
            <div className="overflow-x-auto my-2 rounded-xl border border-zinc-200 dark:border-white/10">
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
        {content}
      </ReactMarkdown>
    </div>
  );
}
