"use client";

import { useState } from "react";
import { Icon, type IconName } from "./Icon";
import { contactEmail } from "@/shared/company";

type Topic = { title: string; description: string; action: string; icon: IconName };

export function ContactTopics({ topics }: { topics: Topic[] }) {
  const [active, setActive] = useState(0);
  return <section className="contact-topics" aria-labelledby="contact-topic-heading">
    <h2 id="contact-topic-heading">What can we help with?</h2>
    <div className="contact-topic-list">
      {topics.map((topic, index) => <div className="contact-topic" key={topic.title}>
        <h3><button type="button" aria-expanded={index === active} aria-controls={"contact-topic-" + index} onClick={() => setActive(index === active ? -1 : index)}>
          <Icon name={topic.icon} size={21}/><span>{topic.title}</span><Icon name="chevron-down" size={18}/>
        </button></h3>
        <div className="contact-answer" id={"contact-topic-" + index} data-open={index === active} inert={index !== active} aria-hidden={index !== active}>
          <div><p>{topic.description}</p><a className="tp-text-link" href={contactEmail(topic.title)}>{topic.action} <Icon name="arrow-right" size={16}/></a></div>
        </div>
      </div>)}
    </div>
  </section>;
}
