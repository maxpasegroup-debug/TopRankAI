import Link from "next/link";
import { Icon } from "../Icon";
import { activityPrices } from "@/shared/activity-prices";
import { StudyAudioPlayer } from "./StudyAudioPlayer";
import { AudioUnlock } from "./AudioUnlock";

export function AudioLibraryBanner({ pro, expires, empty, canBuy, inside = false }: { pro: boolean; expires?: Date; empty: boolean; canBuy: boolean; inside?: boolean }) {
  const Title = inside ? "h1" : "h2";
  return <div className="audio-banner-wrap">
    <section className="audio-pass-banner" aria-label="Brain Audio Library">
      <div className="audio-banner-intro">
        <span className="audio-emblem" aria-hidden="true"><Icon name="headphones" size={38}/></span>
        <div><Title>Brain Audio Library</Title><p>Guided audio training to build focus, memory, speed and exam mindset.</p></div>
      </div>
      <div className="audio-banner-art" aria-hidden="true">
        <div className="audio-waveform">
          {[4, 10, 7, 23, 42, 16, 6, 32, 54, 24, 11, 6, 27, 44, 14, 6, 18, 36, 12, 4].map((height, i) =>
            <i key={i} style={{ height: height + "%" }} />
          )}
        </div>
        <div className="headphone-drawing">
          <span className="headphone-plinth"/>
          <span className="headphone-band"/>
          <span className="headphone-cup headphone-cup-left"/>
          <span className="headphone-cup headphone-cup-right"/>
        </div>
      </div>
      <div className="audio-banner-offer">
        <strong><Icon name="crown" size={20} />Pro only</strong>
        <p><b>{activityPrices.audioMonth}</b> Credits / Month</p>
        {!pro ? (
          <>
            {empty && <span className="audio-valid">Recordings coming soon</span>}
            <Link className="audio-cta" href="/app/subscriptions#pro-benefits">Explore Pro <Icon name="arrow-right" size={16}/></Link>
          </>
        ) : expires ? (inside
          ? <span className="audio-valid">Access until {expires.toLocaleDateString("en-IN", {day:"numeric", month:"short", year:"numeric", timeZone:"Asia/Kolkata"})}</span>
          : <Link className="audio-cta" href="/app/brain?view=audio">Open Audio Library <Icon name="arrow-right" size={16}/></Link>)
          : canBuy ? <AudioUnlock empty={empty} /> : <span className="audio-valid">Opens when the first recording is published</span>}
      </div>
    </section>
  </div>;
}

type Track = { id: string; title: string; topic: string; language: string; thumbnailUrl: string | null; sessions?: {position:number; completedAt:Date|null; lastPlayedAt:Date}[] };
export function AudioLibrary({ tracks }: { tracks: Track[] }) {
  if (!tracks.length) return <section className="audio-empty studio-panel" aria-labelledby="audio-empty-title">
    <div className="audio-empty-art" aria-hidden="true">
      <Icon name="headphones" size={55}/>
      <span>{[0,1,2,3,4,5,6].map(bar => <i key={bar} />)}</span>
    </div>
    <h2 id="audio-empty-title">No recordings yet</h2>
    <p>Your pass is active. New guided audio sessions will appear here when they’re published.</p>
  </section>;
  return <section className="studio-audio-library"><h2>Recordings</h2><ul>
    {tracks.map(track => <li key={track.id} className="studio-panel">
      {track.thumbnailUrl && <img src={track.thumbnailUrl} alt="" loading="lazy" className="audio-track-cover" />}
      <h3>{track.title}</h3><p>{track.topic} · {track.language}</p>
      {track.sessions?.[0] && <small>Last played {track.sessions?.[0].lastPlayedAt.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</small>}
      <StudyAudioPlayer id={track.id} title={track.title} position={track.sessions?.[0]?.position ?? 0} completed={!!track.sessions?.[0]?.completedAt}/>
    </li>)}
  </ul></section>;
}
