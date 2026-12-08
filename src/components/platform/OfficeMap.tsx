import { Icon } from "./Icon";

const placeId = "ChIJuzb86jwNCDsR0pOVvEKqQPE";
const coordinates = "9.9921131,76.3042171";
const directions = "https://www.google.com/maps/dir/?api=1&destination=" + coordinates + "&destination_place_id=" + placeId;

export function OfficeMap() {
  return <figure className="office-map google-office-map">
    <iframe
      title="Google Maps showing LR Towers, SJRRA 104, South Janatha Road, Palarivattom"
      src="https://www.google.com/maps?output=embed&q=LR+Towers+Palarivattom+Kochi+682025&z=17"
      loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen
    />
    <figcaption><div><strong>LR Towers</strong><span>Palarivattom, Kochi</span></div>
      <a className="tp-text-link" href={directions} target="_blank" rel="noreferrer">Open directions <Icon name="arrow-right" size={16}/></a>
    </figcaption>
  </figure>;
}
