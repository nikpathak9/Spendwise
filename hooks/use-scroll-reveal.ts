"use client";
import { useEffect, useRef } from "react";

// Progressive enhancement: content stays visible without JS, observers or motion.
export function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!root || motion.matches || !window.IntersectionObserver) return;
    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.remove("reveal-pending");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.1 },
    );
    for (const node of nodes) {
      if (node.getBoundingClientRect().top < window.innerHeight) continue;
      node.classList.add("reveal-pending");
      observer.observe(node);
    }
    const stop = () => {
      if (!motion.matches) return;
      observer.disconnect();
      nodes.forEach((node) => node.classList.remove("reveal-pending"));
    };
    motion.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", stop);
      nodes.forEach((node) => node.classList.remove("reveal-pending"));
    };
  }, []);
  return ref;
}
