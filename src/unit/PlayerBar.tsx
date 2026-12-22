import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { freshTrackUrl, trackQuery } from "../api/queries";
import { duration, unitGradient } from "../format";
import { markListened } from "../lib/listened";
import { MediaPlayer } from "../media/MediaPlayer";
import { Icon } from "../ui/Icon";

const RATES = [1, 0.75, 1.25];

type Props = {
  bookId: string;
  trackId: string;
  unit: number | null;
  subtitle?: string;
  /** The reader: as wide as its pages (CSS px). */
  width?: number;
  onClose: () => void;
};

/**
 * The one audio player of the reader and the unit page, floating at the bottom (like
 * headway-4th): one row on wide screens (track, title, −5 s / play / +5 s, seek bar with what is
 * loaded, speed, repeat, transcript, close), two rows on phones. Remount it (React key) for
 * another track.
 */
export function PlayerBar({ bookId, trackId, unit, subtitle, width, onClose }: Props) {
  const { data, error, refetch } = useQuery(trackQuery(bookId, trackId));
  const media = useRef<HTMLMediaElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [loadedTo, setLoadedTo] = useState(0);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [showText, setShowText] = useState(false);

  // Follow the hidden <audio>: play state, time, length and how much is loaded.
  useEffect(() => {
    const el = media.current;
    if (!el) return;
    const sync = () => {
      setPlaying(!el.paused);
      setTime(el.currentTime);
      setLength(Number.isFinite(el.duration) ? el.duration : 0);
      setLoadedTo(el.buffered.length ? el.buffered.end(el.buffered.length - 1) : 0);
    };
    const heard = () => markListened(bookId, trackId);
    const events = ["play", "pause", "ended", "timeupdate", "durationchange", "loadedmetadata", "progress"];
    events.forEach((e) => el.addEventListener(e, sync));
    el.addEventListener("playing", heard);
    sync();
    return () => {
      events.forEach((e) => el.removeEventListener(e, sync));
      el.removeEventListener("playing", heard);
    };
  }, [data?.stream_url, bookId, trackId]);

  useEffect(() => {
    if (media.current) media.current.playbackRate = rate;
  }, [rate, data?.stream_url]);
  useEffect(() => {
    if (media.current) media.current.loop = loop;
  }, [loop, data?.stream_url]);

  const toggle = () => {
    const m = media.current;
    if (!m) return;
    if (m.paused) m.play().catch(() => {});
    else m.pause();
  };
  const skip = (s: number) => {
    const m = media.current;
    if (m) m.currentTime = Math.min(Math.max(0, m.currentTime + s), m.duration || m.currentTime + s);
  };
  const played = length ? Math.min(100, (time / length) * 100) : 0;
  const loaded = length ? Math.min(100, Math.max(played, (loadedTo / length) * 100)) : 0;

  return (
    <>
      <div className="audio-bar-spacer" aria-hidden="true" />
      <div className="player" role="region" aria-label="Audio player" style={width ? { width: `min(${width}px, calc(100% - 24px))` } : undefined}>
        {showText && data?.transcript && <div className="transcript">{data.transcript}</div>}
        <div className="player-row">
          <span className="player-tile" style={{ background: unitGradient(unit) }}>
            {trackId}
          </span>
          <div className="player-title">
            <strong>{data?.title || `Track ${trackId}`}</strong>
            <span className="muted">{error ? "Could not load the track" : data ? (subtitle ?? "Listening") : "Loading…"}</span>
          </div>
          {/* Transcript and close: on the first line on phones, at the end on wide screens. */}
          <div className="player-end">
            {data?.transcript && (
              <button
                type="button"
                className={showText ? "player-btn is-on" : "player-btn"}
                onClick={() => setShowText(!showText)}
                aria-pressed={showText}
                aria-label="Transcript"
                title="Transcript"
              >
                <Icon name="text" size={18} />
              </button>
            )}
            <button type="button" className="player-btn" onClick={onClose} aria-label="Close player" title="Close">
              <Icon name="close" size={18} />
            </button>
          </div>
          <span className="player-break" aria-hidden="true" />
          <div className="player-controls">
            <button type="button" className="player-btn" onClick={() => skip(-5)} aria-label="Back 5 seconds" disabled={!data}>
              <Icon name="restart" size={20} />
              <span className="player-btn-5">5</span>
            </button>
            <button type="button" className="player-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"} disabled={!data}>
              <Icon name={playing ? "pause" : "play"} size={18} />
            </button>
            <button type="button" className="player-btn player-btn-fwd" onClick={() => skip(5)} aria-label="Forward 5 seconds" disabled={!data}>
              <Icon name="restart" size={20} />
              <span className="player-btn-5">5</span>
            </button>
          </div>
          <div className="player-seek">
            <span>{duration(time)}</span>
            <input
              type="range"
              min={0}
              max={length || 0}
              step={0.1}
              value={Math.min(time, length || 0)}
              onChange={(e) => {
                if (media.current) media.current.currentTime = Number(e.target.value);
              }}
              aria-label="Position"
              disabled={!length}
              style={{ "--played": `${played}%`, "--loaded": `${loaded}%` } as CSSProperties}
            />
            <span>{duration(length)}</span>
          </div>
          <div className="player-extra">
            <button
              type="button"
              className={rate !== 1 ? "player-btn player-rate is-on" : "player-btn player-rate"}
              onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
              aria-label={`Speed ${rate}×`}
              title="Speed"
            >
              {rate}×
            </button>
            <button
              type="button"
              className={loop ? "player-btn is-on" : "player-btn"}
              onClick={() => setLoop(!loop)}
              aria-pressed={loop}
              aria-label="Repeat"
              title="Repeat"
            >
              <Icon name="repeat" size={18} />
            </button>
          </div>
        </div>
        {error && (
          <p className="error player-error">
            {error.message}{" "}
            <button type="button" className="btn" onClick={() => refetch()}>
              Try again
            </button>
          </p>
        )}
        {data && (
          <MediaPlayer
            kind="audio"
            src={data.stream_url}
            renew={() => freshTrackUrl(bookId, trackId)}
            playOnMount
            mediaRef={media}
            controls={false}
          />
        )}
      </div>
    </>
  );
}
