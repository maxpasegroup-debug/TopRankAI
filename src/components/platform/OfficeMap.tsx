"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

const placeId = "ChIJuzb86jwNCDsR0pOVvEKqQPE";
const coordinates = "9.9921131,76.3042171";
const directions = "https://www.google.com/maps/dir/?api=1&destination=" + coordinates + "&destination_place_id=" + placeId;

export function OfficeMap() {
  const frame = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        disconnect();
        observer.disconnect();
        setVisible(true);
      }, 180);
    };
    const disconnect = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", schedule);
    };
    const observer = new IntersectionObserver(([entry]) => {
      disconnect();
      if (entry.isIntersecting) {
        window.addEventListener("scroll", schedule, { passive: true });
        schedule();
      }
    }, { rootMargin: "120px 0px" });
    observer.observe(frame.current);
    return () => {
      observer.disconnect();
      disconnect();
    };
  }, []);

  return <figure className="office-map google-office-map">
    <div ref={frame} className="office-map-frame">
      {visible && <iframe
        title="Google Maps showing LR Towers, SJRRA 104, South Janatha Road, Palarivattom"
        src="https://www.google.com/maps?output=embed&q=LR+Towers+Palarivattom+Kochi+682025&z=17"
        referrerPolicy="no-referrer-when-downgrade" allowFullScreen
      />}
    </div>
    <figcaption><div><strong>LR Towers</strong><span>Palarivattom, Kochi</span></div>
      <a className="tp-text-link" href={directions} target="_blank" rel="noreferrer">Open directions <Icon name="arrow-right" size={16}/></a>
    </figcaption>
  </figure>;
}
