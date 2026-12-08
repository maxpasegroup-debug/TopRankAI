"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { ExamMarquee, type MarqueeExam } from "./ExamMarquee";
import { pathways } from "./pathway-content";
import { EvaMark } from "@/components/eva/EvaMark";

export function ExamFamilyHero({
  startHref,
  startLabel,
  exams,
  categoryCount,
  onStudy,
}: {
  startHref: string;
  startLabel: string;
  exams: MarqueeExam[];
  categoryCount: number;
  onStudy: (path: (typeof pathways)[number]) => void;
}) {
  const hero = useRef<HTMLElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const lockFocus = useRef(false);
  const intent = useRef<{ id: string | null; timer: number } | null>(null);

  function cancelIntent() {
    if (intent.current) window.clearTimeout(intent.current.timer);
    intent.current = null;
  }

  function choose(id: string | null) {
    cancelIntent();
    setOpen(id);
  }

  function schedule(id: string | null, delay: number) {
    if (intent.current?.id === id) return;
    cancelIntent();
    if (id === open) return;
    intent.current = { id, timer: window.setTimeout(() => choose(id), delay) };
  }

  useEffect(() => () => cancelIntent(), []);

  useEffect(() => {
    const root = hero.current;
    const header = root
      ?.closest(".tp-public-site")
      ?.querySelector("header.tp-site-header");
    if (!root || !header) return;
    const measure = () =>
      root.style.setProperty(
        "--masthead-size",
        header.getBoundingClientRect().height + "px",
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  function close(index: number) {
    lockFocus.current = true;
    triggers.current[index]?.focus({ preventScroll: true });
    lockFocus.current = false;
    choose(null);
  }

  return (
    <section className="exam-hero" ref={hero} aria-labelledby="goals-title">
      <div className="exam-hero-stage">
        <div className="exam-family-intro">
          <span className="folio-label">Competitive exams in India</span>
          <h1 id="goals-title">
            Different goals.
            <br />
            <em>One platform.</em>
          </h1>
          <p>
            Choose the course you want to study or the work you want to do.
            Compare entry routes, try a practice question and plan your next
            session with <a className="eva-inline-link" href="#eva-preview"><EvaMark size={25} /> EVA</a>.
          </p>
          <div className="goals-actions">
            <Link className="tp-btn" href={startHref}>
              {startLabel}
              <Icon name="arrow-right" size={18} />
            </Link>
            <Link className="tp-text-link" href="/exams">
              Explore exams
              <Icon name="chevron-right" size={16} />
            </Link>
          </div>
          <dl className="hero-inventory">
            <div>
              <dt>Exam guides</dt>
              <dd>{exams.length}</dd>
            </div>
            <div>
              <dt>Categories</dt>
              <dd>{categoryCount}</dd>
            </div>
          </dl>
        </div>
        <div className="exam-hero-gallery">
          <p className="family-picker-label">
            Explore a path
          </p>
          <div
            className="portrait-gallery"
            role="group"
            aria-label="Choose an exam family"
            data-open={open !== null}
            onPointerLeave={(event) => {
              if (
                event.pointerType === "mouse" &&
                !event.currentTarget.contains(document.activeElement)
              )
                schedule(null, 180);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                choose(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && open) {
                event.preventDefault();
                close(pathways.findIndex((path) => path.id === open));
              }
            }}
          >
            {pathways.map((path, index) => {
              const expanded = open === path.id;
              return (
                <div
                  key={path.id}
                  className={"portrait-pill tone-" + path.id}
                  data-open={expanded}
                  onPointerMove={(event) => {
                    if (
                      event.pointerType === "mouse" &&
                      matchMedia("(min-width: 900px) and (hover: hover)")
                        .matches &&
                      !hero.current?.querySelector(
                        ".family-opportunities :focus",
                      )
                    )
                      schedule(path.id, 150);
                  }}
                >
                  <button
                    ref={(el) => {
                      triggers.current[index] = el;
                    }}
                    className="portrait-trigger"
                    type="button"
                    aria-label={"Explore " + path.label}
                    aria-expanded={expanded}
                    aria-controls={"opportunities-" + path.id}
                    onFocus={(event) => {
                      if (
                        !lockFocus.current &&
                        event.currentTarget.matches(":focus-visible")
                      )
                        choose(path.id);
                    }}
                    onKeyDown={(event) => {
                      const key = event.key;
                      if (
                        !["ArrowRight", "ArrowLeft", "Home", "End"].includes(
                          key,
                        )
                      )
                        return;
                      event.preventDefault();
                      let next = key === "Home" ? 0 : pathways.length - 1;
                      if (key === "ArrowRight")
                        next = (index + 1) % pathways.length;
                      if (key === "ArrowLeft")
                        next = (index + pathways.length - 1) % pathways.length;
                      choose(pathways[next].id);
                      requestAnimationFrame(() =>
                        triggers.current[next]?.focus({ preventScroll: true }),
                      );
                    }}
                    onClick={() => choose(path.id)}
                  >
                    <span className="portrait-art">
                      <img
                        data-illustration draggable={false}
                        src={"/brand/aspirants/" + path.id + ".webp"}
                        alt=""
                        width={430}
                        height={597}
                        decoding="async"
                      />
                    </span>
                    <span className="portrait-caption">
                      <Icon name={path.icon} size={21} />
                      <strong>{path.label}</strong>
                    </span>
                  </button>
                  <div
                    className="family-opportunities"
                    id={"opportunities-" + path.id}
                    aria-hidden={!expanded}
                    inert={!expanded}
                  >
                    <button
                      type="button"
                      className="family-close"
                      aria-label={"Close " + path.label + " preview"}
                      onClick={() => close(index)}
                    >
                      <Icon name="x" size={15} />
                    </button>
                    <h2>{path.title}</h2>
                    <div className="opportunity-links">
                      {path.exams.map(([label, slug, outcome]) => (
                        <Link
                          prefetch={false}
                          key={slug}
                          href={"/exams/" + slug}
                        >
                          <span>
                            <strong>{label}</strong>
                            <small>{outcome}</small>
                          </span>
                          <Icon name="arrow-right" size={14} />
                        </Link>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="family-study"
                      onClick={() => {
                        choose(null);
                        onStudy(path);
                      }}
                    >
                      Try {path.label} practice
                      <Icon name="arrow-right" size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <ExamMarquee exams={exams} />
    </section>
  );
}
