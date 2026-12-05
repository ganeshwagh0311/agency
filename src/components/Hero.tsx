import { motion, useMotionValue, useTransform, animate, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ThreeHeroBg } from "./ThreeHeroBg";
import vishraLogo from "../img/new-logo-vishra.png";
import img2 from "../img/img2.png";
import img3 from "../img/img3.png";
import img4 from "../img/img4.png";

function Counter({ from, to }: { from: number; to: number }) {
  const count = useMotionValue(from);
  const rounded = useTransform(count, Math.round);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false });
  const [preloaderDone, setPreloaderDone] = useState(() => {
    return typeof window !== 'undefined' && !!(window as any).preloaderDone;
  });

  useEffect(() => {
    if (preloaderDone) return;

    const handleWiped = () => {
      setPreloaderDone(true);
    };

    window.addEventListener('preloaderWiped', handleWiped);
    return () => window.removeEventListener('preloaderWiped', handleWiped);
  }, [preloaderDone]);

  useEffect(() => {
    if (isInView && preloaderDone) {
      count.set(from);
      const animation = animate(count, to, { duration: 2.0, ease: "easeOut" });
      return animation.stop;
    }
  }, [count, from, to, isInView, preloaderDone]);

  return <motion.span ref={ref}>{rounded}</motion.span>;
}

export function Hero() {
  return (
    <section id="home" className="relative min-h-screen w-full bg-slate-50 dark:bg-[#020512] text-slate-900 dark:text-white flex items-center overflow-hidden pt-24 md:pt-16 transition-colors duration-500">
      {/* 3D WebGL Background Animation matching reference image */}
      <ThreeHeroBg />

      <div className="container mx-auto px-4 md:px-8 z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-8 md:py-16 min-h-[calc(100vh-5rem)]">
        {/* Left Column: Typography & CTAs (Intact, unchanged content) */}
        <div className="lg:col-span-7 xl:col-span-6 flex flex-col items-start gap-6 text-left relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.05] backdrop-blur-md border border-slate-900/10 dark:border-white/10 text-cyan-600 dark:text-cyan-300 font-medium text-xs tracking-wider uppercase"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400"></span>
            </span>
            Leading Digital Marketing & Creative Agency
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-sans font-extrabold text-4xl md:text-5xl xl:text-6xl tracking-tight leading-[1.1] bg-clip-text text-transparent bg-gradient-to-r from-slate-900 via-slate-800 to-slate-500 dark:from-white dark:via-white dark:to-slate-300"
          >
            Top Digital Marketing Agency in{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400">
              Rahuri, Ahilyanagar
            </span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="flex items-center gap-6 md:gap-8 my-2"
          >
            <div className="flex flex-col">
              <h3 className="text-4xl md:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 tracking-tight">
                <Counter from={1} to={60} />+
              </h3>
              <div className="h-1 w-10 bg-gradient-to-r from-indigo-500 to-cyan-400 mt-2 mb-1.5 rounded-full opacity-80"></div>
              <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 font-medium">Happy Clients</p>
            </div>
            
            <div className="w-[1px] h-16 bg-slate-300 dark:bg-white/10 mx-2"></div>
            
            <div className="flex flex-col">
              <h3 className="text-4xl md:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 tracking-tight">
                <Counter from={1} to={5} />+
              </h3>
              <div className="h-1 w-10 bg-gradient-to-r from-indigo-500 to-cyan-400 mt-2 mb-1.5 rounded-full opacity-80"></div>
              <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 font-medium">Years of Experience</p>
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed font-light"
          >
            Drishak is a full-service digital marketing and creative agency. We provide end-to-end solutions spanning search engine optimization, performance advertising, social media growth, bespoke web development, and premium printing solutions to help your business thrive.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-wrap items-center gap-4 mt-2 w-full sm:w-auto"
          >
            <a
              href="https://www.behance.net/vishalwagh21"
              target="_blank"
              rel="noopener noreferrer"
              className="relative inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 text-white font-semibold text-base shadow-xl shadow-indigo-600/30 hover:shadow-indigo-600/50 hover:scale-105 active:scale-95 transition-all w-full sm:w-auto group overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <span className="relative z-10">Our Portfolio</span>
              <ArrowRight className="w-5 h-5 relative z-10 group-hover:translate-x-1 transition-transform" />
            </a>
            <a
              href="#services"
              className="relative inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] backdrop-blur-md border border-slate-900/10 dark:border-white/10 text-slate-900 dark:text-white font-semibold text-base hover:bg-slate-900/[0.08] hover:border-slate-900/20 dark:hover:bg-white/[0.08] dark:hover:border-white/20 hover:scale-105 active:scale-95 transition-all w-full sm:w-auto"
            >
              Explore Services
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="flex items-center gap-6 mt-6 border-t border-slate-200 dark:border-white/10 pt-6 w-full"
          >
            <div className="flex -space-x-3">
              {[
                { src: vishraLogo, isWhite: true },
                { src: img2, isWhite: false },
                { src: img3, isWhite: false },
                { src: img4, isWhite: false }
              ].map((item, i) => (
                <div
                  key={i}
                  className="w-10 h-10 rounded-full border-2 border-slate-300 dark:border-slate-900 bg-slate-200 dark:bg-slate-800 flex items-center justify-center overflow-hidden"
                >
                  <img
                    src={item.src}
                    alt={`Local SEO and Digital Marketing Client ${i + 1}`}
                    className={`w-8 h-8 object-contain ${item.isWhite ? 'dark:invert-0 invert' : ''}`}
                    loading="lazy"
                  />
                </div>
              ))}
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Trusted by 213+ Businesses
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                99% Client Satisfaction across all services
              </p>
            </div>
          </motion.div> 
        </div>

        {/* Right Column: Open visual stage showcasing the 3D wave and glowing spheres */}
        <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 pointer-events-none min-h-[480px]" />
      </div>
      
      {/* Scroll Down Indicator */}
      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 cursor-pointer pointer-events-auto z-10"
        onClick={() => {
          document.getElementById("services")?.scrollIntoView({ behavior: "smooth" });
        }}
      >
        <span className="text-[10px] font-mono tracking-widest uppercase text-slate-400">Scroll</span>
        <div className="w-[1px] h-6 bg-gradient-to-b from-slate-400 to-transparent dark:from-white/40" />
      </motion.div>
    </section>
  );
}
