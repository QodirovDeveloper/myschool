import { useState } from "react";
import { Link } from "react-router";
import type { Section, TrackSummary, VideoSummary } from "../api/types";
import { Exercises } from "./Exercises";
import { TrackList } from "./Listening";
import { PlayerBar } from "./PlayerBar";
import { Videos } from "./Videos";
import { Icon } from "../ui/Icon";

type Props = {
  bookId: string; // tracks are fetched per book
  sections: Section[];
  tracks: TrackSummary[];
  videos: VideoSummary[];
  answersAvailable: boolean;
  allAnswersPath?: string;
  /** Set when the book has page images: exercise pages open the reader on this unit. */
  readerUnit?: number;
  /** The unit, for the player's colour and second line ("Elementary · Unit 1"). */
  unit: number;
  playerSubtitle?: string;
  /** Kids audio ("Class audio", 117 tracks): only the tracks, in columns across the page. */
  audioOnly?: boolean;
  /** With audioOnly: the tracks under headings, one per part of the book (Starter, Unit 1 …). */
  groups?: { title: string; tracks: TrackSummary[] }[];
};

/** The unit page's exercises, videos, track list and its one audio player. */
export function Materials(props: Props) {
  const { bookId, sections, tracks, videos, answersAvailable, allAnswersPath, readerUnit, unit, playerSubtitle, audioOnly, groups } = props;
  const [trackId, setTrackId] = useState<string | null>(null);
  const player = trackId && (
    <PlayerBar key={trackId} bookId={bookId} trackId={trackId} unit={unit} subtitle={playerSubtitle} onClose={() => setTrackId(null)} />
  );

  if (audioOnly) {
    return (
      <>
        {tracks.length === 0 ? (
          <p className="muted">No audio yet.</p>
        ) : groups ? (
          groups.map((g) => (
            <section key={g.title} className="audio-group">
              <h2 className="shelf-title">{g.title}</h2>
              <TrackList tracks={g.tracks} currentId={trackId} onPlay={setTrackId} columns />
            </section>
          ))
        ) : (
          <TrackList tracks={tracks} currentId={trackId} onPlay={setTrackId} columns />
        )}
        {player}
      </>
    );
  }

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
            emptyText="No exercises for this unit yet."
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
              <p className="muted">No audio for this unit.</p>
            )}
          </section>
        </aside>
      </div>
      {player}
    </>
  );
}
