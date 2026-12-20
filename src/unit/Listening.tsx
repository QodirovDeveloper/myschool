import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { freshTrackUrl, trackQuery } from "../api/queries";
import type { TrackSummary } from "../api/types";
import { duration } from "../format";
import { MediaPlayer } from "../media/MediaPlayer";
import { Icon } from "../ui/Icon";

type ListProps = {
  tracks: TrackSummary[];
  currentId: string | null;
  onPlay: (trackId: string) => void;
};

/** Track list: plain buttons, no player per track. The one player is the AudioBar. */
export function TrackList({ tracks, currentId, onPlay }: ListProps) {
  return (
    <ul className="media-list">
      {tracks.map((track) => (
        <li key={track.id}>
          <button
            type="button"
            className="media-row"
            aria-pressed={track.id === currentId}
            onClick={() => onPlay(track.id)}
          >
            <span className="track-id">{track.id}</span>
            <span className="media-title">{track.title}</span>
            <span className="row-icon">
              <Icon name="play" size={16} />
            </span>
            <span className="muted">{duration(track.duration_sec)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

type BarProps = { bookId: string; trackId: string; onClose: () => void };

/** The single audio player, floating at the bottom of the screen. Remount (key) per track. */
export function AudioBar({ bookId, trackId, onClose }: BarProps) {
  const { data, error, refetch } = useQuery(trackQuery(bookId, trackId));
  const [showTranscript, setShowTranscript] = useState(false);
  const media = useRef<HTMLMediaElement | null>(null);

  // Big touch buttons for what teachers do most: hear a phrase again, start over.
  function back5() {
    const el = media.current;
    if (el) el.currentTime = Math.max(0, el.currentTime - 5);
  }
  function restart() {
    const el = media.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch(() => {});
  }

  return (
    <>
    {/* Room at the end of the page, so the fixed bar never hides the last rows. */}
    <div className="audio-bar-spacer" aria-hidden="true" />
    <div className="audio-bar" role="region" aria-label="Audio player">
      {showTranscript && data?.transcript && <div className="transcript">{data.transcript}</div>}
      <div className="audio-bar-row">
        <span className="track-id">{trackId}</span>
        <span className="media-title">{data?.title ?? (error ? "" : "Loading…")}</span>
        {data && (
          <MediaPlayer
            kind="audio"
            src={data.stream_url}
            renew={() => freshTrackUrl(bookId, trackId)}
            playOnMount
            mediaRef={media}
          />
        )}
        {error && (
          <span className="error">
            {error.message}{" "}
            <button type="button" className="btn" onClick={() => refetch()}>
              Try again
            </button>
          </span>
        )}
        {data && (
          <>
            <button type="button" className="btn" onClick={back5} aria-label="Back 5 seconds">
              −5 s
            </button>
            <button type="button" className="btn" onClick={restart}>
              <Icon name="restart" size={20} />
              Restart
            </button>
          </>
        )}
        {data?.transcript && (
          <button
            type="button"
            className="btn"
            aria-pressed={showTranscript}
            onClick={() => setShowTranscript(!showTranscript)}
          >
            <Icon name="text" size={20} />
            {showTranscript ? "Hide transcript" : "Transcript"}
          </button>
        )}
        <button type="button" className="btn btn-icon" aria-label="Close player" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>
    </div>
    </>
  );
}
