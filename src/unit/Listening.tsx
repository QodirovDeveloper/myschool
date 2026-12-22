import type { TrackSummary } from "../api/types";
import { duration } from "../format";
import { Icon } from "../ui/Icon";

type ListProps = {
  tracks: TrackSummary[];
  currentId: string | null;
  onPlay: (trackId: string) => void;
};

/** Track list: plain buttons, no player per track. The one player is the PlayerBar. */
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
