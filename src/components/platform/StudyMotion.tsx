import type { CSSProperties } from "react";
import styles from "./StudyMotion.module.css";
import { StudyMotionSurface } from "./StudyMotionSurface";

const phases = [
  ["Choose.", "Find the exam you want to take."],
  ["Study.", "Work through your syllabus."],
  ["Practise.", "Take a timed paper."],
  ["Review.", "Learn from the answers."],
] as const;

const position = (index: number) => ({ "--index": index } as CSSProperties);

export function PreparationCycle() {
  return (
    <StudyMotionSurface className={styles.cycle}>
      <span className={styles.cycleLabel}>The preparation cycle</span>
      <div className={styles.window}>
        <div className={styles.drum}>
          {phases.map(([title, detail], index) => (
            <div className={styles.face} key={title} style={position(index)}>
              <strong>{title}</strong><span>{detail}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={styles.reelTrack}>{phases.map(([title], index) => <i key={title} style={position(index)} />)}</div>
    </StudyMotionSurface>
  );
}

export function DailyPaperLoop() {
  return (
    <StudyMotionSurface className={styles.paperStage}>
      <div className={styles.paper}>
        <span className={styles.sheetLabel}>Daily practice</span>
        <strong>Which number is prime?</strong>
        <div className={styles.answers}>
          <span>15</span><span className={styles.correct}>17</span><span>21</span>
        </div>
        <div className={styles.marker} />
      </div>
    </StudyMotionSurface>
  );
}

export function StudyWeekLoop() {
  return (
    <StudyMotionSurface className={styles.week}>
      <div className={styles.binding} />
      <span className={styles.sheetLabel}>Your study week</span>
      <div className={styles.days}>
        {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
          <div key={index} style={position(index)}>
            <span>{day}</span><i><b>✓</b></i>
          </div>
        ))}
      </div>
    </StudyMotionSurface>
  );
}
