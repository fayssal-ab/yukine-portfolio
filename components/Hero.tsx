"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Link, useT } from "./I18n";
import { introDelay } from "@/lib/intro";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { Magnetic } from "./ui";
import { Hero3D } from "./three/Lazy3D";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const t = useT();
  const words = t.hero.words;
  const [i, setI] = useState(0);
  const [d] = useState(introDelay);

  // fade + sink the hero as you scroll away
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const opacity = useTransform(scrollYProgress, [0.45, 1], [1, 0]);

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), 2200);
    return () => clearInterval(t);
  }, [words.length]);

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty("--hx", `${e.clientX - r.left}px`);
    ref.current!.style.setProperty("--hy", `${e.clientY - r.top}px`);
  };

  return (
    <section
      id="top"
      ref={ref}
      onPointerMove={onMove}
      className="relative flex min-h-[100svh] items-center overflow-hidden pt-28 pb-16"
      style={{
        background:
          "radial-gradient(600px circle at var(--hx, 70%) var(--hy, 30%), rgba(255,90,74,.13), transparent 60%)",
      }}
    >
      {/* night sky and snowy treeline from the channel banner */}
      <div aria-hidden className="pixel-stars pointer-events-none absolute inset-0" />
      <div aria-hidden className="pixel-ridge pointer-events-none absolute inset-x-0 bottom-0" />

      <motion.div style={{ y, opacity }} className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,.92fr)]">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: d + 0.2, duration: 0.6 }}
            className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-line bg-ink-2/60 px-3.5 py-1.5 font-mono text-xs text-dim backdrop-blur"
          >
            <span className="live-dot h-2 w-2 rounded-full bg-brand-2" />
            {t.hero.badge}
          </motion.p>

          <h1 className="font-display text-[11.5vw] lg:text-[6.2vw] 2xl:text-[6rem] font-extrabold uppercase leading-[0.9] tracking-[-0.035em]">
            {[t.hero.line1, t.hero.line2].map((w, k) => (
              <span key={w} className="block overflow-hidden">
                <motion.span
                  className={`block ${k === 1 ? "text-outline" : ""}`}
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: d + k * 0.1, duration: 1, ease }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
            <span className="relative block h-[1em] overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={words[i]}
                  className="text-gradient absolute start-0 top-0 block whitespace-nowrap"
                  initial={{ y: "100%", rotateX: -60, opacity: 0 }}
                  animate={{ y: 0, rotateX: 0, opacity: 1 }}
                  exit={{ y: "-100%", rotateX: 60, opacity: 0 }}
                  transition={{ duration: 0.7, ease }}
                >
                  {words[i]}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: d + 0.4, duration: 0.8, ease }}
            className="mt-8 max-w-xl text-lg leading-relaxed text-dim"
          >
            {t.hero.intro}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: d + 0.55, duration: 0.8, ease }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <Magnetic>
              <Link
                href="/contact"
                className="group relative inline-flex items-center gap-3 overflow-hidden px-box bg-brand px-7 py-4 font-semibold text-on-brand"
              >
                <span className="absolute inset-0 translate-y-full rounded-full bg-brand-2 transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:translate-y-0" />
                <span className="relative">{t.hero.cta}</span>
                <span className="flip-rtl relative transition-transform duration-300 group-hover:translate-x-1">→</span>
              </Link>
            </Magnetic>
            <Magnetic strength={0.25}>
              <Link href="/work" className="inline-flex items-center gap-2 px-box px-7 py-4 font-semibold transition-colors hover:border-paper/40">
                {t.hero.see}
              </Link>
            </Magnetic>
          </motion.div>
        </div>

        {/* the 3D character; a still picture without WebGL or with reduced motion */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: d + 0.2, duration: 1.2, ease }}
          className="relative aspect-square"
          aria-hidden
        >
          <div className="absolute inset-0 lg:-inset-x-16 lg:-inset-y-14">
            <Hero3D fallback={<Image src="/character.webp" alt="" width={900} height={900} priority className="fade-bottom h-full w-full object-contain" />} />
          </div>
          <div className="pointer-events-none absolute -bottom-2 start-0 flex items-center gap-2 rounded-full border border-line bg-ink-2/90 px-4 py-2 font-mono text-xs backdrop-blur lg:-bottom-6">
            <span className="live-dot h-2 w-2 rounded-full bg-brand-2" /> {t.hero.shipped}
          </div>
        </motion.div>
      </motion.div>

      <motion.a
        href="#featured"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: d + 0.9 }}
        className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-paper md:flex"
      >
        {t.hero.scroll}
        <motion.span animate={{ y: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}>
          ↓
        </motion.span>
      </motion.a>
    </section>
  );
}
