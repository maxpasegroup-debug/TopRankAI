"use client";

import { BrandPhoto } from "./BrandPhoto";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

const slides = [
  { key: "after-school", label: "After Class 12", eyebrow: "A BIG FUTURE STARTS WITH A FIRST STEP", title: "Your next chapter.", accent: "Make it yours.", body: "From entrance tests to a life in uniform. Explore your options and turn your ambition into a daily plan.", alt: "Two young adult school leavers preparing together in a bright college library", links: [{label: "NDA",href: "/exams/nda"}, {label: "Engineering",href: "/exams?category=engineering-technology"}, {label: "Medical",href: "/exams?category=medical-health"}] },
  { key: "graduate", label: "Graduates", eyebrow: "YOUR DEGREE IS JUST THE BEGINNING", title: "More possibilities.", accent: "One clear direction.", body: "Public service, banking, higher study. Find the path that builds on everything you have learned.", alt: "Two graduates walking together through a university campus with their books", links: [{label: "PSC & civil services",href: "/exams?category=civil-services-psc"}, {label: "SSC",href: "/exams?category=central-recruitment"}, {label: "Banking",href: "/exams?category=banking-insurance"}] },
  { key: "professional", label: "Working professionals", eyebrow: "MAKE ROOM FOR WHAT COMES NEXT", title: "A busy life.", accent: "A bigger ambition.", body: "Bring structure to the time you have. Explore professional qualifications, postgraduate study and your next career move.", alt: "A working professional standing at a height-adjustable desk in a modern office", links: [{label: "Management",href: "/exams?category=management"}, {label: "Professional qualifications",href: "/exams?category=professional"}] },
  { key: "returner", label: "Returning to study", eyebrow: "YOUR AMBITION DOESN’T HAVE AN EXPIRY DATE", title: "A fresh start.", accent: "At your own pace.", body: "Rediscover the satisfaction of learning. Find a suitable pathway and build a study routine that fits your next chapter.", alt: "A mature learner standing beside library shelves and choosing a book", links: [{label: "Teaching & research",href: "/exams?category=teaching-research"}, {label: "Explore all exams",href: "/exams"}] },
];

export function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive(value => (value + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, active]);
  const touch = useRef<{x: number; y: number} | null>(null);
  const slide = slides[active];
  const change = (offset: number) => setActive(value => (value + offset + slides.length) % slides.length);

  return <section className="tp-journey-carousel" role="region" aria-roledescription="carousel" aria-label="Preparation for every stage of life">
    <div className="tp-journey-stage" onTouchStart={event => { touch.current = {x:event.touches[0].clientX,y:event.touches[0].clientY}; }} onTouchEnd={event => {
      if (!touch.current) return;
      const dx = event.changedTouches[0].clientX - touch.current.x;
      const dy = event.changedTouches[0].clientY - touch.current.y;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 60) change(dx < 0 ? 1 : -1);
      touch.current = null;
    }}>
      <div className="tp-journey-media">
        {slides.map((item,index)=><div className="tp-journey-picture" data-active={index===active} aria-hidden={index!==active} key={item.key}>
          <BrandPhoto src={`/brand/journeys/${item.key}.webp`} alt={item.alt} sizes="100vw" loading="eager" fetchPriority={index===0 ? "high" : "low"} style={{objectPosition:index===0?"70% 44%":"70% top"}} />
        </div>)}
      </div>
      <div className="tp-journey-shade" aria-hidden="true"/>
      <div className="tp-journey-copy" aria-live={paused ? "polite" : "off"} aria-atomic="true" onFocusCapture={()=>setPaused(true)}>
        <div key={slide.key} className="tp-journey-copy-inner">
          <span className="tp-journey-eyebrow"><span/>{slide.eyebrow}</span>
          <h1>{slide.title}<em>{slide.accent}</em></h1>
          <p>{slide.body}</p>
          <div className="tp-journey-actions"><Link className="tp-btn tp-btn-lg" href="/register">Start preparing<Icon name="arrow-right" size={19}/></Link><a href="#find-your-exam">Find your exam<Icon name="chevron-down" size={17}/></a></div>
          <nav className="tp-journey-links" aria-label={slide.label+" exam pathways"}>{slide.links.map(link=><Link key={link.href} href={link.href}>{link.label}<Icon name="arrow-right" size={14}/></Link>)}</nav>
        </div>
      </div>
    </div>
    <div className="tp-journey-controls">
      <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused ? "Play" : "Pause"}</button>
      <div className="tp-journey-picker" role="group" aria-label="Choose your life stage">
        {slides.map((item,index)=><button key={item.key} type="button" aria-pressed={index===active} onClick={()=>setActive(index)}><span>0{index+1}</span>{item.label}</button>)}
      </div>
      <div className="tp-journey-arrows"><span aria-hidden="true">0{active+1} / 04</span><button type="button" aria-label="Previous slide" onClick={()=>change(-1)}><Icon name="arrow-left" size={20}/></button><button type="button" aria-label="Next slide" onClick={()=>change(1)}><Icon name="arrow-right" size={20}/></button></div>
    </div>
  </section>;
}
