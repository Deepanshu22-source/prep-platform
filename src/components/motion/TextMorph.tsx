"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface TextMorphProps {
  phrases: string[];
  interval?: number;
  className?: string;
  gradientClassName?: string;
}

export default function TextMorph({
  phrases,
  interval = 3500,
  className = "",
  gradientClassName = "text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400",
}: TextMorphProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length);
    }, interval);

    return () => clearInterval(timer);
  }, [phrases.length, interval]);

  return (
    <span className={`inline-flex items-center justify-center relative overflow-hidden py-1 px-1 ${className}`}>
      <AnimatePresence mode="wait">
        <motion.span
          key={phrases[index]}
          initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className={`inline-block font-black ${gradientClassName}`}
        >
          {phrases[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
