import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { freshTrackUrl, trackQuery } from "../api/queries";
import { duration } from "../format";
import { markListened } from "../lib/listened";
import { MediaPlayer } from "../media/MediaPlayer";
import { Icon } from "../ui/Icon";

const RATES = [1, 0.75, 1.25];

type Props = { bookId: string; trackId: string; unit: number | null; onClose: () => void };

/**
 * The one audio player of the book reader, floating at the bottom (like headway-4th):
 * big play button, −5 s / +5 s, seek bar, speed, repeat and the transcript.
 * Remount it (React key) for another track.
 */
export function PlayerBar({ bookId, trackId, unit, onClose }: Props) {
  const { data, error, refetch } = useQuery(trackQuery(bookId, trackId));
  const media = useRef<HTMLMediaElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [showText, setShowText] = useState(false);

  // Follow the hidden <audio>: play state, time and length.
  useEffect(() => {
    const el = media.current;
    if (!el) return;
    const sync = () => {
      setPlaying(!el.paused);
      setTime(el.currentTime);
      setLength(Number.isFinite(el.duration) ? el.duration : 0);
    };
    const heard = () => markListened(bookId, trackId);
    const events = ["play", "pause", "ended", "timeupdate", "durationchange", "loadedmetadata"];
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

  const el = () => media.current;
  const toggle = () => {
    const m = el();
    if (!m) return;
    if (m.paused) m.play().catch(() => {});
    else m.pause();
  };
  const skip = (s: number) => {
    const m = el();
    if (m) m.currentTime = Math.min(Math.max(0, m.currentTime + s), m.duration || m.currentTime + s);
  };

  return (
    <>
      <div className="audio-bar-spacer" aria-hidden="true" />
      <div className="player" role="region" aria-label="Audio player">
        {showText && data?.transcript && <div className="transcript">{data.transcript}</div>}
        <div className="player-row">
          <span className="player-tile">{unit ?? <Icon name="headphones" size={18} />}</span>
          <div className="player-title">
            <strong>{trackId}</strong>
            <span className="muted">{data?.title || (error ? "Could not load the track" : data ? "Listening" : "Loading…")}</span>
          </div>
          <div className="player-controls">
            <button type="button" className="player-btn" onClick={() => skip(-5)} aria-label="Back 5 seconds" disabled={!data}>
              <Icon name="restart" size={21} />
              <span className="player-btn-5">5</span>
            </button>
            <button type="button" className="player-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"} disabled={!data}>
              <Icon name={playing ? "pause" : "play"} size={22} />
            </button>
            <button type="button" className="player-btn player-btn-fwd" onClick={() => skip(5)} aria-label="Forward 5 seconds" disabled={!data}>
              <Icon name="restart" size={21} />
              <span className="player-btn-5">5</span>
            </button>
          </div>
          <div className="player-extra">
            <button
              type="button"
              className="player-btn player-rate"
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
              <Icon name="repeat" size={20} />
            </button>
            {data?.transcript && (
              <button
                type="button"
                className={showText ? "player-btn is-on" : "player-btn"}
                onClick={() => setShowText(!showText)}
                aria-pressed={showText}
                aria-label="Transcript"
                title="Transcript"
              >
                <Icon name="text" size={20} />
              </button>
            )}
          </div>
          {/* Its own item: on phones it stays on the first line, by the title. */}
          <button type="button" className="player-btn player-close" onClick={onClose} aria-label="Close player" title="Close">
            <Icon name="close" size={20} />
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
              const m = el();
              if (m) m.currentTime = Number(e.target.value);
            }}
            aria-label="Position"
            disabled={!length}
          />
          <span>{duration(length)}</span>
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
