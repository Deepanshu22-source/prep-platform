import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  content: string;
  className?: string;
  imageUrls?: string[];
}

export default function MathText({ content, className = "", imageUrls = [] }: MathTextProps) {
  // Pre-process content:
  // 1. Unescape dollar signs that the LLM might have escaped (e.g. \$ -> $)
  // 2. Convert LaTeX bracket blocks \[ \] and \( \) to $$ and $
  let sanitizedContent = (content || "")
    .replace(/\\\$/g, '$')
    .replace(/\\\(/g, '$')
    .replace(/\\\)/g, '$')
    .replace(/\\\[/g, '$$$$') // Double $$
    .replace(/\\\]/g, '$$$$');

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
  const baseTextColor = hasTextColor ? "" : "text-zinc-100";

  return (
    <div className={`math-content font-sans text-[1.05rem] leading-relaxed ${baseTextColor} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeRaw, [rehypeKatex, { strict: false }]]}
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
