"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "./Icon";
import { pathways } from "./pathway-content";

export function PathwayHero() {
  const [selected, setSelected] = useState<(typeof pathways)[number] | null>(
    null,
  );
  const [answer, setAnswer] = useState<number | null>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const lastButton = useRef<HTMLButtonElement>(null);

  function selectPath(
    path: (typeof pathways)[number],
    button: HTMLButtonElement,
  ) {
    lastButton.current = button;
    setSelected(path);
    setAnswer(null);
    requestAnimationFrame(() => {
      panelHeading.current?.focus({ preventScroll: true });
      panelHeading.current?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    });
  }

  return (
    <section className="path-atlas" aria-labelledby="atlas-title">
      <div className="atlas-spread">
        <div className="atlas-intro">
          <h1 id="atlas-title">
            Different goals.
            <br />
            <em>One platform.</em>
          </h1>
          <p>
            Choose an exam family to compare entry routes, open a guide and try
            a question. Already have an exam in mind?
          </p>
          <form className="atlas-search" action="/exams#results" role="search">
            <Icon name="search" size={20} />
            <input
              aria-label="Search exam guides"
              type="search"
              name="q"
              placeholder="Exam name, subject or state"
            />
            <button type="submit" className="tp-btn">
              Search
            </button>
          </form>
          <Link className="tp-text-link" href="/exams">
            Browse the full exam directory <Icon name="arrow-right" size={17} />
          </Link>
        </div>
        <div className="atlas-album">
          <div className="album-heading">
            <h2>Explore by exam family</h2>
            <a
              href="/brand/pathways/SOURCES.txt"
              aria-label="India Post artwork credits"
            >
              India Post collection
            </a>
          </div>
          <div
            className="album-paths"
            role="group"
            aria-label="Choose your exam path"
          >
            {pathways.map((path) => (
              <button
                type="button"
                key={path.id}
                aria-label={path.label}
                aria-pressed={selected?.id === path.id}
                aria-controls="atlas-guide"
                onClick={(e) => selectPath(path, e.currentTarget)}
              >
                <span className="album-print">
                  <img
                    src={"/brand/pathways/" + path.id + ".webp"}
                    width={270}
                    height={174}
                    alt={path.stamp + " commemorative stamp"}
                  />
                </span>
                <strong>
                  {path.label}
                  <Icon name="arrow-right" size={14} />
                </strong>
                <small>
                  {path.exams
                    .slice(0, 2)
                    .map(([label]) => label)
                    .join(" · ")}
                </small>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div id="atlas-guide">
        {selected && (
          <div className="atlas-open">
            <div className="atlas-guide-copy">
              <h2 ref={panelHeading} tabIndex={-1}>
                {selected.title}
              </h2>
              <p>{selected.description}</p>
              <nav aria-label={selected.label + " exam guides"}>
                {selected.exams.map(([label, slug]) => (
                  <Link key={slug} href={"/exams/" + slug}>
                    {label}
                    <Icon name="arrow-right" size={14} />
                  </Link>
                ))}
              </nav>
              <button
                type="button"
                className="atlas-back"
                onClick={() => {
                  setSelected(null);
                  setAnswer(null);
                  lastButton.current?.focus();
                }}
              >
                <Icon name="arrow-left" size={14} />
                Choose another family
              </button>
            </div>
            <div className="atlas-exercise">
              <span className="atlas-topic">
                Practice preview · {selected.topic}
              </span>
              <h3 id="atlas-question">{selected.question}</h3>
              <div
                className="atlas-answers"
                role="group"
                aria-labelledby="atlas-question"
              >
                {selected.answers.map((option, index) => (
                  <button
                    type="button"
                    key={option}
                    aria-pressed={answer === index}
                    data-result={
                      answer === index
                        ? answer === selected.correct
                          ? "correct"
                          : "wrong"
                        : undefined
                    }
                    onClick={() => setAnswer(index)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div aria-live="polite">
                {answer !== null && (
                  <p className="atlas-feedback">
                    <strong>
                      {answer === selected.correct
                        ? "Correct."
                        : "Answer: " + selected.answers[selected.correct] + "."}
                    </strong>{" "}
                    {selected.explanation}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
