"use client";
import {
  useRef,
  useState,
  type CSSProperties,
  type AudioHTMLAttributes,
} from "react";
import { Icon } from "./Icon";
import "./audio-player.css";

type Props = Pick<
  AudioHTMLAttributes<HTMLAudioElement>,
  | "src"
  | "preload"
  | "autoPlay"
  | "onLoadedMetadata"
  | "onPlay"
  | "onPause"
  | "onTimeUpdate"
  | "onEnded"
  | "onError"
> & { label: string };
function clock(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}

export function AudioPlayer({ label, ...props }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState("");
  return (
    <div className="rank-audio" role="group" aria-label={label}>
      <audio
        {...props}
        ref={audio}
        onLoadedMetadata={(e) => {
          props.onLoadedMetadata?.(e);
          setTime(e.currentTarget.currentTime);
          setLength(
            Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          );
        }}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime);
          props.onTimeUpdate?.(e);
        }}
        onPlay={(e) => {
          setError("");
          setPlaying(true);
          props.onPlay?.(e);
        }}
        onPause={(e) => {
          setPlaying(false);
          props.onPause?.(e);
        }}
        onEnded={(e) => {
          setPlaying(false);
          props.onEnded?.(e);
        }}
        onVolumeChange={(e) =>
          setVolume(e.currentTarget.muted ? 0 : e.currentTarget.volume)
        }
        onError={(e) => {
          setPlaying(false);
          setError("Audio could not load.");
          props.onError?.(e);
        }}
      />
      <button
        type="button"
        className="rank-audio-play"
        aria-label={(playing ? "Pause " : "Play ") + label}
        onClick={() => {
          const el = audio.current;
          if (!el) return;
          if (el.paused)
            void el
              .play()
              .catch(() =>
                setError("Playback could not start. Try Play again."),
              );
          else el.pause();
        }}
      >
        <Icon name={playing ? "pause" : "play"} size={20} />
      </button>
      <div className="rank-audio-position">
        <input
          type="range"
          aria-label="Playback position"
          style={
            {
              "--played": (length ? (100 * time) / length : 0) + "%",
            } as CSSProperties
          }
          aria-valuetext={clock(time)}
          min={0}
          max={length || 1}
          step={0.1}
          value={Math.min(time, length)}
          disabled={!length}
          onChange={(e) => {
            const seconds = Number(e.target.value);
            if (audio.current) audio.current.currentTime = seconds;
            setTime(seconds);
          }}
        />
        <small>
          {clock(time)} <span>/</span> {length ? clock(length) : "–:––"}
        </small>
      </div>
      <div className="rank-audio-volume">
        <button
          type="button"
          aria-label={volume ? "Mute audio" : "Unmute audio"}
          onClick={() => {
            const el = audio.current;
            if (!el) return;
            if (volume) el.muted = true;
            else {
              if (!el.volume) el.volume = 0.5;
              el.muted = false;
            }
          }}
        >
          <Icon name={volume ? "volume" : "volume-off"} size={19} />
        </button>
        <input
          type="range"
          aria-label="Volume"
          style={{ "--played": volume * 100 + "%" } as CSSProperties}
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => {
            if (audio.current) {
              audio.current.volume = Number(e.target.value);
              audio.current.muted = false;
            }
          }}
        />
      </div>
      {error && <small role="status">{error}</small>}
    </div>
  );
}
