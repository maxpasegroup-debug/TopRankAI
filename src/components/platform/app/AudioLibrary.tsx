import { Icon, type IconName } from "../Icon";

const collections: { title: string; description: string; icon: IconName }[] = [
  { title: "Study focus", description: "Settle into one topic at the start of a study block.", icon: "target" },
  { title: "Memory & recall", description: "Practise retrieving what you learned with a guided prompt.", icon: "layers" },
  { title: "Before the exam", description: "Take a quiet moment to reset before a timed paper.", icon: "clock" },
];

export function AudioLibraryHeader() {
  return (
    <header className="studio-audio-cover">
      <div>
        <h1>Brain audio library</h1>
        <p>Guided listening for study sessions and exam day.</p>
      </div>
    </header>
  );
}

type Track = { id: string; title: string; topic:string; language:string; url:string; thumbnailUrl?:string|null };
export function AudioLibrary({ tracks = [] }: { tracks?: Track[] } = {}) {
  if(tracks.length) return <section className="studio-audio-library"><h2>Audio library</h2><ul>{tracks.map(track=><li key={track.id} className="studio-panel"><div>{track.thumbnailUrl && <img src={track.thumbnailUrl} alt="" loading="lazy" style={{width:"100%",aspectRatio:"16 / 9",objectFit:"cover",borderRadius:12}}/>}<h3>{track.title}</h3><p>{track.topic} · {track.language}</p><audio aria-label={track.title} controls preload="none" src={track.url} style={{width:"100%"}} /></div></li>)}</ul></section>;
  return (
    <section className="studio-audio-library" aria-labelledby="audio-collections">
      <h2 id="audio-collections">Upcoming collections</h2>
      <p>The first recordings will appear here when they’re ready.</p>
      <ul>
        {collections.map(({ title, description, icon }) => (
          <li className="studio-panel" key={title}>
            <Icon name={icon} size={24} aria-hidden="true" />
            <h3>{title}</h3>
            <p>{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
