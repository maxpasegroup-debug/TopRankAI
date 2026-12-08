"use client";

import Link from "next/link";
import { pathways } from "./pathway-content";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

const steps: {title:string; description:string; icon:IconName}[] = [
  {title:"Choose your direction",description:"An exam. A level. A plan that fits.",icon:"compass"},
  {title:"Put it into practice",description:"Try a question and make your choice.",icon:"pen"},
  {title:"Understand your result",description:"See the answer and the reason behind it.",icon:"chart"},
  {title:"Make your next move",description:"Turn what you learn into tomorrow’s focus.",icon:"book"},
];


export function PreparationDemo({ initialFamily }: { initialFamily?: string }) {
  const [step,setStep] = useState(0);
  const [direction,setDirection] = useState("forward");
  const [family,setFamily] = useState(() => pathways.find(path => path.id === initialFamily) ?? pathways[0]);
  const exam = family.exams[0][0];
  const [level,setLevel] = useState("Beginner");
  const [answer,setAnswer] = useState<number | null>(null);
  const [submitted,setSubmitted] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(()=>{
    const followHash = () => {
      const match = /^#step-([1-4])$/.exec(window.location.hash);
      if (!match) return;
      setStep(Number(match[1])-1);
      requestAnimationFrame(()=>document.getElementById("walkthrough")?.scrollIntoView({block:"start"}));
    };
    followHash();
    window.addEventListener("hashchange",followHash);
    return ()=>window.removeEventListener("hashchange",followHash);
  },[]);

  function go(index:number, focusPanel=false) {
    setDirection(index >= step ? "forward" : "back");
    setStep(index);
    if (focusPanel) requestAnimationFrame(()=>document.getElementById("demo-heading-"+index)?.focus());
  }
  const correct = submitted && answer === family.correct;

  return <section id="walkthrough" className="tp-walkthrough" data-direction={direction} aria-label="Interactive preparation walkthrough">
    <div className="tp-walkthrough-top"><span><span className="tp-demo-dot"/> YOUR PREPARATION, IN ACTION</span><span>Practice preview · {step + 1} of 4</span></div>
    <div className="method-track" aria-hidden="true"><span style={{transform:"scaleX("+((step+1)/steps.length)+")"}}/></div>
    <div className="tp-walkthrough-layout">
      <div className="tp-walkthrough-tabs" role="tablist" aria-label="Preparation steps">
        {steps.map((item,index)=><button key={item.title} type="button" role="tab" id={"demo-tab-"+index} ref={element=>{tabs.current[index]=element;}} tabIndex={step===index?0:-1} aria-selected={step===index} aria-label={item.title} aria-controls={"step-"+(index+1)} onClick={()=>go(index)} onKeyDown={event=>{
          const next = event.key==="ArrowRight"||event.key==="ArrowDown" ? (index+1)%4 : event.key==="ArrowLeft"||event.key==="ArrowUp" ? (index+3)%4 : event.key==="Home" ? 0 : event.key==="End" ? 3 : null;
          if(next!==null) {event.preventDefault();go(next);tabs.current[next]?.focus();}
        }}><span className="tp-walkthrough-step-number">0{index+1}</span><span><strong>{["Plan", "Practise", "Review", "Revise"][index]}</strong><small>{item.description}</small></span><Icon name="chevron-right" size={16}/></button>)}
        <p>Explore at your own pace.<br/>Your real plan starts when you register.</p>
      </div>
      <div className="tp-demo-workspace">
        <div className="tp-demo-toolbar"><span><Icon name={steps[step].icon} size={17}/> {["Your study plan","Sample practice","Answer review","Your next focus"][step]}</span><span className="tp-demo-tag">PREVIEW</span></div>
        <section id="step-1" role="tabpanel" aria-labelledby="demo-tab-0" hidden={step!==0} className="tp-demo-panel">
          <p className="tp-demo-overline">START WITH WHAT MATTERS TO YOU</p>
          <h2 id="demo-heading-0" tabIndex={-1}>One goal. Your own rhythm.</h2>
          <p>Choose a sample path to see how your preparation comes together.</p>
          <fieldset className="tp-demo-choices"><legend>Your exam family</legend>{pathways.map(path=><label key={path.id} data-selected={family.id===path.id}><input type="radio" name="demo-exam" value={path.id} checked={family.id===path.id} onChange={()=>{setFamily(path);setAnswer(null);setSubmitted(false);}}/><Icon name={path.icon} size={18}/><span>{path.label}</span><Icon name="check" size={15}/></label>)}</fieldset>
          <div className="tp-demo-level"><label htmlFor="demo-level">Preparation level</label><select id="demo-level" value={level} onChange={event=>setLevel(event.target.value)}>{["Beginner","Intermediate","Advanced","Extreme"].map(value=><option key={value}>{value}</option>)}</select></div>
          <div className="tp-demo-plan-strip"><Icon name="calendar" size={20}/><div><strong>{exam} · {level}</strong><span>{["Beginner","Intermediate","Advanced","Extreme"].indexOf(level)+1} {level==="Beginner"?"paper":"papers"} a day included at this level</span></div></div>
          <button type="button" className="tp-btn" onClick={()=>go(1,true)}>Try a sample question<Icon name="arrow-right" size={17}/></button>
        </section>
        <section id="step-2" role="tabpanel" aria-labelledby="demo-tab-1" hidden={step!==1} className="tp-demo-panel">
          <div className="tp-demo-question-label"><span>{family.topic}</span><span>01 / 01</span></div>
          <h2 id="demo-heading-1" tabIndex={-1}>{family.question}</h2>
          <p>This short example is untimed. Your daily papers have an exam timer and a question palette.</p>
          <fieldset className="tp-demo-answers"><legend className="tp-sr">Choose an answer</legend>{family.answers.map((value,index)=><label key={value} data-selected={answer===index}><input type="radio" name="demo-answer" checked={answer===index} onChange={()=>{setAnswer(index);setSubmitted(false);}} value={value}/><span>{String.fromCharCode(65+index)}</span>{value}</label>)}</fieldset>
          <div className="tp-demo-submit"><span>{answer===null?"Choose an answer to continue.":"Answer selected. Ready to check?"}</span><button type="button" className="tp-btn" disabled={answer===null} onClick={()=>{setSubmitted(true);go(2,true);}}>Check my answer<Icon name="arrow-right" size={17}/></button></div>
        </section>
        <section id="step-3" role="tabpanel" aria-labelledby="demo-tab-2" hidden={step!==2} className="tp-demo-panel">
          <p className="tp-demo-overline">CLARITY AFTER EVERY ATTEMPT</p>
          <h2 id="demo-heading-2" tabIndex={-1}>{submitted ? correct ? "That’s right. Keep going." : "A mistake you can learn from." : "Every answer has a reason."}</h2>
          {!submitted ? <><p>Answer the sample question first to see your feedback here.</p><button type="button" className="tp-btn" onClick={()=>go(1,true)}>Try the question<Icon name="arrow-right" size={17}/></button></> : <>
            <div className="tp-demo-result" data-correct={correct}><span><Icon name={correct?"check":"book"} size={24}/></span><div><strong>{correct?"Correct answer":"Correct answer: "+family.answers[family.correct]}</strong><p>Your answer: {answer!==null && family.answers[answer]} · Sample only</p></div></div>
            <div className="tp-demo-explanation"><span>THE WORKING</span><strong>{family.lesson}</strong><p>{family.explanation}</p></div>
            <p className="tp-demo-small">In a real paper, marks and penalties follow the stored answer key. AI does not decide your score.</p>
            <button type="button" className="tp-btn" onClick={()=>go(3,true)}>See the next step<Icon name="arrow-right" size={17}/></button>
          </>}
        </section>
        <section id="step-4" role="tabpanel" aria-labelledby="demo-tab-3" hidden={step!==3} className="tp-demo-panel">
          <p className="tp-demo-overline">SMALL STEPS. LASTING PROGRESS.</p>
          <h2 id="demo-heading-3" tabIndex={-1}>Give tomorrow a clear focus.</h2>
          <p>Your workspace connects practice, topic study and revision. Here’s an example of a focused study session.</p>
          <ol className="tp-demo-plan"><li><span><Icon name="book" size={18}/></span><div><strong>Revisit the concept</strong><p>{family.study}</p></div><small>LEARN</small></li><li><span><Icon name="pen" size={18}/></span><div><strong>Put it to work</strong><p>{family.review}</p></div><small>PRACTISE</small></li><li><span><Icon name="check" size={18}/></span><div><strong>Track what has improved</strong><p>Update your topic progress as you learn</p></div><small>REFLECT</small></li></ol>
          <p className="tp-demo-small">Wrong answers from real papers enter your revision queue. Study time and paper attempts are tracked separately.</p>
          <Link href={"/register?exam="+family.exams[0][1]} className="tp-btn">Build my real study plan<Icon name="arrow-right" size={17}/></Link>
        </section>
      </div>
    </div>
  </section>;
}
