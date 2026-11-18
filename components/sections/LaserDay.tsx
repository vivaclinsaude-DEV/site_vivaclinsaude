import Image from "next/image";
import { MapPin, MessageCircle, Sparkles } from "lucide-react";
import { LASER_DAY } from "@/lib/promo";

export default function LaserDay() {
  if (!LASER_DAY.enabled) return null;

  const { dateBadge, professional } = LASER_DAY;

  return (
    <section
      id={LASER_DAY.anchorId}
      aria-labelledby="laser-day-title"
      className="relative scroll-mt-28 overflow-hidden bg-bg-section px-6 py-16 sm:px-10 sm:py-20 lg:px-20"
    >
      <Image
        src={LASER_DAY.background}
        alt=""
        fill
        sizes="100vw"
        className="pointer-events-none object-cover object-right"
      />

      <div className="relative mx-auto grid max-w-[1536px] items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-6">
        {/* Texto */}
        <div>
          <span className="inline-flex items-center gap-3 font-body text-xs font-bold uppercase tracking-[0.3em] text-brand-dark sm:text-sm">
            <Sparkles className="laser-twinkle h-4 w-4 text-brand-primary" />
            {LASER_DAY.eyebrow}
          </span>
          <div className="mt-3 h-px w-20 bg-brand-primary/40" />

          <h2
            id="laser-day-title"
            className="laser-text mt-5 pb-3 font-heading text-6xl font-semibold leading-none tracking-tight sm:text-7xl lg:text-8xl"
          >
            {LASER_DAY.title}
          </h2>

          <p className="font-heading text-xl italic text-brand-primary sm:text-2xl">
            {LASER_DAY.subtitle}
          </p>

          <Image
            src={dateBadge.image}
            alt={dateBadge.alt}
            width={dateBadge.width}
            height={dateBadge.height}
            sizes="(min-width: 1024px) 36rem, 90vw"
            className="-ml-4 mt-4 h-auto w-full max-w-[34rem] sm:-ml-6 sm:max-w-[38rem]"
          />

          <div className="mt-2 border-l-4 border-brand-soft pl-4">
            <p className="font-heading text-3xl font-medium text-brand-dark sm:text-4xl">
              {LASER_DAY.highlight}
            </p>
            <p className="mt-1 font-body text-base text-brand-primary sm:text-lg">
              {LASER_DAY.highlightNote}
            </p>
          </div>

          <a
            href={LASER_DAY.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 flex w-fit max-w-full flex-wrap items-center gap-x-5 gap-y-1 rounded-full bg-gradient-to-r from-brand-dark to-[#7a2f16] px-7 py-4 font-body text-sm text-white shadow-lg shadow-brand-dark/25 ring-1 ring-white/30 transition-transform hover:scale-[1.02] sm:text-base"
          >
            <span className="inline-flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              Agende pelo WhatsApp
            </span>
            <span aria-hidden className="hidden h-6 w-px bg-white/60 sm:block" />
            <span className="font-semibold">{LASER_DAY.phoneLabel}</span>
          </a>

          <p className="mt-6 flex items-center gap-2 font-body text-sm text-brand-dark/80">
            <MapPin className="h-4 w-4 text-brand-primary" />
            {LASER_DAY.location}
          </p>
        </div>

        {/* Profissional (arco + plaquinha já na imagem) */}
        <div className="mx-auto w-full max-w-sm sm:max-w-md lg:max-w-lg">
          <Image
            src={professional.image}
            alt={professional.alt}
            width={professional.width}
            height={professional.height}
            sizes="(min-width: 1024px) 32rem, (min-width: 640px) 28rem, 90vw"
            className="h-auto w-full drop-shadow-2xl"
          />
        </div>
      </div>
    </section>
  );
}
