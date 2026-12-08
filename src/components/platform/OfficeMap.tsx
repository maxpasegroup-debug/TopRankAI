"use client";

import { useState } from "react";
import { Icon } from "./Icon";

const mapUrl = "https://www.openstreetmap.org/export/embed.html?bbox=76.2999%2C9.9896%2C76.3085%2C9.9946&layer=mapnik&marker=9.9921131%2C76.3042171";
const directions = "https://www.google.com/maps/dir/?api=1&destination=9.9921131%2C76.3042171";

export function OfficeMap() {
  const [interactive, setInteractive] = useState(false);
  return <figure className="office-map">
    <div className="office-map-canvas">
      {interactive ? <iframe title="Interactive map with a pin at LR Towers, Palarivattom" src={mapUrl} referrerPolicy="no-referrer" /> :
        <><div className="office-map-marker"><span>LR Towers</span><Icon name="map-pin" size={38} /></div>
          <a className="office-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></>}
    </div>
    <figcaption><div><strong>LR Towers</strong><span>South Janatha Road, Palarivattom</span></div>
      <div className="office-map-actions"><button type="button" aria-pressed={interactive} onClick={() => setInteractive(!interactive)}>{interactive ? "Show static map" : "Explore map"}</button>
      <a href={directions} target="_blank" rel="noreferrer">Directions <Icon name="arrow-right" size={15} /></a></div></figcaption>
  </figure>;
}
