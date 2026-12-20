import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { freshVideoUrl, videoQuery } from "../api/queries";
import type { VideoSummary } from "../api/types";
import { duration } from "../format";
import { MediaPlayer } from "../media/MediaPlayer";
import { Icon } from "../ui/Icon";

const KIND_NAME: Record<VideoSummary["kind"], string> = { opener: "Opener", main: "Video" };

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
  if (!data) return <div className="player-video player-loading muted">Loading video…</div>;
  // Opening loads only metadata; the teacher presses play (no autoplay).
  return <MediaPlayer kind="video" src={data.stream_url} renew={() => freshVideoUrl(videoId)} />;
}

/** One video player at a time: tap a row to open it, then press play. */
export function Videos({ videos }: { videos: VideoSummary[] }) {
  const [currentId, setCurrentId] = useState<number | null>(null);
  return (
    <>
      {currentId !== null && <VideoPlayer key={currentId} videoId={currentId} />}
      <ul className="media-list">
        {videos.map((video) => (
          <li key={video.id}>
            <button
              type="button"
              className="media-row"
              aria-pressed={video.id === currentId}
              onClick={() => setCurrentId(video.id)}
            >
              <span className="video-kind">{KIND_NAME[video.kind]}</span>
              <span className="media-title">{video.title}</span>
              <span className="row-icon">
                <Icon name="play" size={16} />
              </span>
              <span className="muted">{duration(video.duration_sec)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
