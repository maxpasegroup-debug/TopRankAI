"use client";

import { useState } from "react";
import { Icon } from "./Icon";

const placeId = "ChIJuzb86jwNCDsR0pOVvEKqQPE";
const coordinates = "9.9921131,76.3042171";
const directions = "https://www.google.com/maps/dir/?api=1&destination=" + coordinates + "&destination_place_id=" + placeId;

export function OfficeMap() {
  const [interactive, setInteractive] = useState(false);

  return <figure className="office-map google-office-map">
    <div className="office-map-frame" id="office-map-view">
      {interactive ? <iframe
        title="Google Maps showing LR Towers, SJRRA 104, South Janatha Road, Palarivattom"
        src="https://www.google.com/maps?output=embed&q=LR+Towers+Palarivattom+Kochi+682025&z=17"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
      /> : <div className="office-map-canvas">
        <img src="/brand/palarivattom-map.webp" alt="" loading="lazy" decoding="async" />
        <span className="office-map-marker"><span>LR Towers</span><Icon name="map-pin" size={34}/></span>
        <a className="office-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      </div>}
    </div>
    <figcaption><div><strong>LR Towers</strong><span>Palarivattom, Kochi</span></div>
      <div className="office-map-actions">
        <button type="button" aria-controls="office-map-view" onClick={() => setInteractive(!interactive)}>{interactive ? "Show map preview" : "Explore map"}</button>
        <a className="tp-text-link" href={directions} target="_blank" rel="noreferrer">Open directions <Icon name="arrow-right" size={16}/></a>
      </div>
    </figcaption>
  </figure>;
}
