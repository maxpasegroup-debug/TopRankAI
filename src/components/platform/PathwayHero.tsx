"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "./Icon";
import { pathways } from "./pathway-content";

const prompts = [
  "Where do I start?",
  "What should I study?",
  "How do I review?",
];
const steps = ["Plan", "Study", "Practise", "Improve"];

export function PathwayHero({
  startHref,
  startLabel,
}: {
  startHref: string;
  startLabel: string;
}) {
  const [family, setFamily] = useState(pathways[0]);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [prompt, setPrompt] = useState(0);
  const guideHeading = useRef<HTMLHeadingElement>(null);

  function selectFamily(path: typeof family, jump = false) {
    setFamily(path);
    setAnswer(null);
    if (jump) {
      guideHeading.current?.focus({ preventScroll: true });
      guideHeading.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }

  return (
    <>
      <section className="goals-hero" aria-labelledby="goals-title">
        <div className="goals-intro">
          <h1 id="goals-title">
            Different goals.
            <br />
            <em>One platform.</em>
          </h1>
          <p>
            From your first entrance test to your next career move. Choose an
            exam family to explore its papers and try a question.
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
        </div>
        <div
          className="portrait-gallery"
          role="group"
          aria-label="Choose an exam family"
        >
          {pathways.map((path) => (
            <button
              type="button"
              key={path.id}
              className={"portrait-pill tone-" + path.id}
              aria-label={"Explore " + path.label}
              aria-controls="family-guides"
              onClick={() => selectFamily(path, true)}
            >
              <span className="portrait-art">
                <img
                  src={"/brand/aspirants/" + path.id + ".webp"}
                  alt=""
                  width={330}
                  height={460}
                  decoding="async"
                />
              </span>
              <span className="portrait-caption">
                <Icon name={path.icon} size={22} />
                <strong>{path.label}</strong>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section
        id="family-guides"
        className="family-library page-pad"
        aria-labelledby="family-guides-title"
      >
        <div className="family-library-head">
          <div>
            <span className="folio-label">Exam guides</span>
            <h2 id="family-guides-title" ref={guideHeading} tabIndex={-1}>
              Find your starting line.
            </h2>
          </div>
          <form action="/exams#results" role="search" className="family-search">
            <Icon name="search" size={19} />
            <input
              type="search"
              name="q"
              aria-label="Search exam guides"
              placeholder="Exam name or state"
            />
            <button type="submit" aria-label="Search exams">
              <Icon name="arrow-right" size={18} />
            </button>
          </form>
        </div>
        <div className="family-browser">
          <div
            className="family-tabs"
            role="group"
            aria-label="Exam guide families"
          >
            {pathways.map((path) => (
              <button
                key={path.id}
                type="button"
                aria-pressed={path.id === family.id}
                onClick={() => selectFamily(path)}
              >
                <Icon name={path.icon} size={17} />
                {path.label}
              </button>
            ))}
          </div>
          <div key={family.id} className="family-spread enter-sheet">
            <div className="family-description">
              <h3>{family.title}</h3>
              <p>{family.description}</p>
            </div>
            <nav
              className="family-guide-links"
              aria-label={family.label + " exam guides"}
            >
              {family.exams.map(([label, slug]) => (
                <Link key={slug} href={"/exams/" + slug}>
                  {label}
                  <Icon name="arrow-right" size={17} />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      <section className="study-studio page-pad" aria-labelledby="studio-title">
        <div className="studio-intro" data-reveal>
          <img
            className="studio-vignette"
            src="/brand/aspirants/study-desk.webp"
            alt=""
            loading="lazy"
            width={280}
            height={190}
          />
          <span className="folio-label">Inside a study session</span>
          <h2 id="studio-title">
            Plan. Study.
            <br />
            <em>Practise. Improve.</em>
          </h2>
          <p>
            Try a sample from the {family.label} guide. Study the concept,
            answer a question and decide what to revisit.
          </p>
          <Link
            href={"/how-it-works?family=" + family.id + "#walkthrough"}
            className="tp-text-link"
          >
            Explore the full walkthrough
            <Icon name="arrow-right" size={17} />
          </Link>
        </div>
        <div className="studio-sheet">
          <div className="studio-bar">
            <span>
              <Icon name={family.icon} size={16} />
              {family.label} practice
            </span>
            <span>Sample session</span>
          </div>
          <div
            className="studio-steps"
            role="group"
            aria-label="Study session stages"
          >
            {steps.map((name, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={step === i}
                onClick={() => setStep(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <div key={family.id + step} className="studio-body enter-sheet">
            <span className="folio-label">{family.topic}</span>
            {step === 0 && (
              <>
                <h3>Set one target for this session.</h3>
                <p>{family.goal}</p>
                <button className="studio-next" onClick={() => setStep(1)}>
                  Study the concept
                  <Icon name="arrow-right" size={16} />
                </button>
              </>
            )}
            {step === 1 && (
              <>
                <h3>{family.lesson}</h3>
                <p>{family.study}</p>
                <button className="studio-next" onClick={() => setStep(2)}>
                  Try the question
                  <Icon name="arrow-right" size={16} />
                </button>
              </>
            )}
            {step === 2 && (
              <>
                <h3 id="sample-question">{family.question}</h3>
                <div
                  className="sample-options"
                  role="group"
                  aria-labelledby="sample-question"
                >
                  {family.answers.map((value, i) => (
                    <button
                      key={value}
                      aria-pressed={answer === i}
                      onClick={() => setAnswer(i)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <div role="status">
                  {answer !== null && (
                    <p className="sample-response">
                      <strong>
                        {answer === family.correct
                          ? "Correct."
                          : "The answer is " +
                            family.answers[family.correct] +
                            "."}
                      </strong>{" "}
                      {family.explanation}
                    </p>
                  )}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <h3>Take one thing into your next paper.</h3>
                <p>{family.review}</p>
                <Link className="studio-next" href="/progress-method">
                  See how progress is measured
                  <Icon name="arrow-right" size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section
        id="eva-preview"
        className="eva-section page-pad"
        aria-labelledby="eva-title"
      >
        <div className="eva-intro" data-reveal>
          <span className="folio-label">Your preparation partner</span>
          <h2 id="eva-title">
            A study question?
            <br />
            <em>Start with EVA.</em>
          </h2>
          <p>
            See how guidance can turn a broad {family.label} goal into a
            specific task. Choose a question to preview a study suggestion.
          </p>
        </div>
        <div className="eva-chat">
          <div className="eva-identity">
            <img
              src="/brand/aspirants/eva.webp"
              alt=""
              loading="lazy"
              width={55}
              height={55}
            />
            <div>
              <strong>EVA</strong>
              <small>Guidance preview · {family.label}</small>
            </div>
          </div>
          <div
            className="eva-prompts"
            role="group"
            aria-label="Ask a sample question"
          >
            {prompts.map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={prompt === i}
                onClick={() => setPrompt(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <div className="eva-bubble enter-sheet" key={family.id + prompt}>
              <p>{family.guidance[prompt]}</p>
              {prompt === 0 && (
                <Link href={"/exams/" + family.exams[0][1]}>
                  {family.exams[0][0]} guide
                  <Icon name="arrow-right" size={14} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
