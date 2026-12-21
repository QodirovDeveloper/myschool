import { useState } from "react";
import type { VideoSummary } from "../api/types";
import { duration } from "../format";
import { Icon } from "../ui/Icon";
import { VideoSheet } from "./VideoSheet";

const KIND_NAME: Record<VideoSummary["kind"], string> = { opener: "Opener", main: "Video" };

/** The unit's videos as a list; a row opens the big video panel (the same one as in the book). */
export function Videos({ videos }: { videos: VideoSummary[] }) {
  const [openId, setOpenId] = useState<number | null>(null);
  return (
    <>
      <ul className="media-list">
        {videos.map((video) => (
          <li key={video.id}>
            <button type="button" className="media-row" aria-haspopup="dialog" onClick={() => setOpenId(video.id)}>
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
      {openId !== null && (
        <VideoSheet videos={videos} startId={openId} unit={videos[0]?.unit ?? null} onClose={() => setOpenId(null)} />
      )}
    </>
  );
}
