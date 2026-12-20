import { useEffect, useRef, useState, type RefObject } from "react";

type Props = {
  kind: "audio" | "video";
  /** Signed stream URL (valid 2 hours). */
  src: string;
  /** Returns a fresh signed URL: used after a media error. */
  renew: () => Promise<string>;
  /** Start playing once mounted: only after the teacher tapped play, never on page load. */
  playOnMount?: boolean;
  /** Gives the parent the element, e.g. for its own big buttons. */
  mediaRef?: RefObject<HTMLMediaElement | null>;
  /** Browser controls; false when the parent draws its own (the reader's player). */
  controls?: boolean;
};

/**
 * One <audio>/<video> element. On a media error (expired signed URL, dropped connection)
 * it gets a fresh URL and resumes from the same position; if that fails it shows
 * "Try again", and retries by itself when the connection comes back.
 * Starting it pauses any other player. Remount it (React `key`) to switch track or video.
 */
export function MediaPlayer({ kind, src, renew, playOnMount = false, mediaRef, controls = true }: Props) {
  const ref = useRef<HTMLMediaElement | null>(null);
  const [url, setUrl] = useState(src);
  const [failed, setFailed] = useState(false);
  const playing = useRef(false);
  const resume = useRef<{ time: number; play: boolean } | null>(null);
  const renewed = useRef(false); // one automatic renewal per working URL: no loops

  useEffect(() => {
    if (playOnMount) ref.current?.play().catch(() => {}); // blocked: the teacher taps play
  }, [playOnMount]);

  async function recover(play: boolean) {
    const el = ref.current;
    if (!el) return;
    resume.current = { time: el.currentTime || resume.current?.time || 0, play };
    try {
      const fresh = await renew();
      setFailed(false);
      if (fresh !== url) {
        setUrl(fresh); // the effect below starts it again if needed
      } else {
        el.load();
        if (play) el.play().catch(() => {});
      }
    } catch {
      setFailed(true);
    }
  }

  // After a new URL: with preload="none" nothing loads until play(), so start it here
  // if it was playing; handleLoadedMetadata then seeks back.
  useEffect(() => {
    if (resume.current?.play) ref.current?.play().catch(() => {});
  }, [url]);

  // Connection back: retry a failed player without waiting for a tap.
  useEffect(() => {
    if (!failed) return;
    const retry = () => void recover(resume.current?.play ?? false);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  });

  function handleError() {
    if (renewed.current) {
      setFailed(true);
      return;
    }
    renewed.current = true;
    void recover(playing.current);
  }

  function handleLoadedMetadata() {
    const el = ref.current;
    const r = resume.current;
    if (!el || !r) return;
    resume.current = null;
    el.currentTime = r.time;
    if (r.play) el.play().catch(() => {});
  }

  function handlePlay() {
    playing.current = true;
    renewed.current = false; // this URL works: a later expiry may renew again
    setFailed(false);
    document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((m) => {
      if (m !== ref.current) m.pause();
    });
  }

  const setRef = (el: HTMLMediaElement | null) => {
    ref.current = el;
    if (mediaRef) mediaRef.current = el;
  };

  const common = {
    ref: setRef,
    src: url,
    controls,
    onError: handleError,
    onLoadedMetadata: handleLoadedMetadata,
    onPlay: handlePlay,
    onPause: () => (playing.current = false),
    onEnded: () => (playing.current = false),
  };

  return (
    <>
      {kind === "audio" ? (
        <audio preload="none" className="player-audio" {...common} />
      ) : (
        <video preload="metadata" className="player-video" playsInline {...common} />
      )}
      {failed && (
        <p className="error player-error" role="alert">
          Could not play this {kind === "audio" ? "track" : "video"}. Check the internet connection.{" "}
          <button type="button" className="btn" onClick={() => void recover(true)}>
            Try again
          </button>
        </p>
      )}
    </>
  );
}
