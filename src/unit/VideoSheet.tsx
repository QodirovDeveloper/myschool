import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { freshVideoUrl, videoQuery } from "../api/queries";
import type { VideoSummary } from "../api/types";
import { duration } from "../format";
import { MediaPlayer } from "../media/MediaPlayer";
import { Icon } from "../ui/Icon";

const KIND_LABEL: Record<VideoSummary["kind"], string> = { opener: "Unit opener", main: "Video" };

/** One video: loads its signed URL, then the player (metadata only until the teacher taps play). */
function VideoPlayer({ videoId }: { videoId: number }) {
  const { data, error, refetch } = useQuery(videoQuery(videoId));
  if (error) {
    return (
      <div className="error-box" role="alert">
        <p>Could not load the video: {error.message}</p>
        <button type="button" className="btn" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <div className="player-video player-loading">Loading video…</div>;
  return <MediaPlayer kind="video" src={data.stream_url} renew={() => freshVideoUrl(videoId)} />;
}

type Props = { videos: VideoSummary[]; startId: number; unit: number | null; onClose: () => void };

/**
 * The unit's videos in a big panel over the page: over the book in the reader (which stays
 * where it was), and over the unit and lesson pages. One player: the buttons below switch it
 * to the unit's other video. Opens paused (metadata only); the teacher presses play, and
 * anything else playing stops.
 */
export function VideoSheet({ videos, startId, unit, onClose }: Props) {
  const [currentId, setCurrentId] = useState(startId);
  const current = videos.find((v) => v.id === currentId) ?? videos[0];
  const close = useRef(onClose);
  close.current = onClose;

  // Once, on opening: stop the audio, lock the page behind, Escape closes.
  useEffect(() => {
    document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((m) => m.pause());
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  if (!current) return null;
  return (
    <div className="sheet-layer video-layer">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="video-sheet" role="dialog" aria-modal="true" aria-labelledby="video-title">
        <header className="video-sheet-head">
          <span className="video-sheet-kind">
            <Icon name="film" size={16} />
            {unit ? `Unit ${unit} · ` : ""}
            {KIND_LABEL[current.kind]}
          </span>
          <h2 id="video-title">{current.title || KIND_LABEL[current.kind]}</h2>
          {current.duration_sec !== null && <span className="video-sheet-time">{duration(current.duration_sec)}</span>}
          <button type="button" className="video-sheet-close" onClick={onClose} aria-label="Close video">
            <Icon name="close" />
          </button>
        </header>
        <div className="video-sheet-body">
          <VideoPlayer key={current.id} videoId={current.id} />
        </div>
        {videos.length > 1 && (
          <div className="video-sheet-switch" role="group" aria-label="Videos of this unit">
            {videos.map((v) => (
              <button
                key={v.id}
                type="button"
                className={v.id === current.id ? "video-tab is-active" : "video-tab"}
                aria-pressed={v.id === current.id}
                onClick={() => setCurrentId(v.id)}
              >
                <Icon name={v.id === current.id ? "film" : "play"} size={18} />
                <span className="video-tab-text">
                  <span>{KIND_LABEL[v.kind]}</span>
                  <strong>{v.title || KIND_LABEL[v.kind]}</strong>
                </span>
                <span className="video-tab-time">{duration(v.duration_sec)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
