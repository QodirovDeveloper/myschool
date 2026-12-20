import { useState } from "react";
import { Link } from "react-router";
import type { Section, TrackSummary, VideoSummary } from "../api/types";
import { Exercises } from "./Exercises";
import { AudioBar, TrackList } from "./Listening";
import { Videos } from "./Videos";
import { Icon } from "../ui/Icon";

type Props = {
  bookId: string; // tracks are fetched per book
  sections: Section[];
  tracks: TrackSummary[];
  videos: VideoSummary[];
  answersAvailable: boolean;
  scope: "unit" | "lesson"; // only for the empty-state texts
  allAnswersPath?: string;
  /** Set when the book has page images: exercise pages open the reader on this unit. */
  readerUnit?: number;
};

/** Exercises, videos, track list and the one audio player: shared by unit and lesson pages. */
export function Materials({ bookId, sections, tracks, videos, answersAvailable, scope, allAnswersPath, readerUnit }: Props) {
  const [trackId, setTrackId] = useState<string | null>(null);

  return (
    <>
      <div className="unit-layout">
        <div className="unit-main">
          <div className="level-head">
            <h2>Exercises</h2>
            {allAnswersPath && (
              <Link className="btn" to={allAnswersPath}>
                <Icon name="eye" size={20} />
                All answers
              </Link>
            )}
          </div>
          {!answersAvailable && <p className="muted notice">Answers are not added for this book yet.</p>}
          <Exercises
            sections={sections}
            onPlayTrack={setTrackId}
            emptyText={`No exercises for this ${scope} yet.`}
            pageHref={readerUnit ? (page) => `/books/${bookId}/read?unit=${readerUnit}&page=${page}` : undefined}
          />
        </div>
        <aside className="unit-side">
          {videos.length > 0 && (
            <section className="unit-section">
              <h2>Videos</h2>
              <Videos videos={videos} />
            </section>
          )}
          <section className="unit-section">
            <h2>Listening</h2>
            {tracks.length > 0 ? (
              <TrackList tracks={tracks} currentId={trackId} onPlay={setTrackId} />
            ) : (
              <p className="muted">No audio for this {scope}.</p>
            )}
          </section>
        </aside>
      </div>

      {trackId && (
        <AudioBar key={trackId} bookId={bookId} trackId={trackId} onClose={() => setTrackId(null)} />
      )}
    </>
  );
}
