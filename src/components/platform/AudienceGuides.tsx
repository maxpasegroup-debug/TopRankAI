"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";
import { pathways } from "./pathway-content";

export function AudienceGuides() {
  const [selected, setSelected] = useState(pathways[0]);
  return <section className="audience-guides" aria-labelledby="audience-title">
    <h2 id="audience-title">Who we build for</h2>
    <div className="audience-choices" role="group" aria-label="Choose an exam family">
      {pathways.map(path => <button type="button" key={path.id} aria-pressed={selected.id === path.id} onClick={() => setSelected(path)}>{path.label}</button>)}
    </div>
    <div className="audience-feature" key={selected.id}>
      <div><h3>{selected.title}</h3><p>{selected.description}</p></div>
      <img src={"/brand/aspirants/" + selected.id + ".webp"} alt="" width="156" height="200" data-scroll-art />
    </div>
    <ul>{selected.exams.map(([name, code, outcome]) => <li key={code}><Link href={"/exams/" + code}><b>{name}</b><span>{outcome}</span><Icon name="arrow-right" size={16} /></Link></li>)}</ul>
  </section>;
}
