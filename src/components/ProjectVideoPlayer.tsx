import { useEffect, useId, useRef, useState } from 'react';
import { claimActiveMedia, releaseActiveMedia } from '../utils/activeMediaLock';

interface ProjectVideoPlayerProps {
  id: string;
  title: string;
  mp4Src: string;
  webmSrc: string;
  vttSrc: string;
  posterSrc: string;
  basePath: string;
}

export default function ProjectVideoPlayer({
  id,
  title,
  mp4Src,
  webmSrc,
  vttSrc,
  posterSrc,
  basePath,
}: ProjectVideoPlayerProps) {
  const uid = useId();
  const cleanBase = basePath.replace(/\/$/, '');
  const asset = (p: string) => `${cleanBase}${p.startsWith('/') ? p : `/${p}`}`;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const manuallyPausedRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [statusNote, setStatusNote] = useState('Poster ready — plays automatically at 60% visibility.');

  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const syncMotion = () => {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const manual = document.documentElement.dataset.reduceMotion === 'true';
      const isReduced = mql || manual;
      setReducedMotion(isReduced);
      if (isReduced && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };
    syncMotion();
    window.addEventListener('portfolio-motion-change', syncMotion);
    return () => window.removeEventListener('portfolio-motion-change', syncMotion);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const preloadObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setNearViewport(true);
      },
      { rootMargin: '450px' },
    );
    preloadObs.observe(video);

    const pauseForYield = () => {
      if (!video.paused) {
        video.pause();
        setIsPlaying(false);
        setStatusNote('Paused automatically while another scene or video is active.');
      }
    };

    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const ratio = entry.intersectionRatio;

        if (ratio >= 0.6 && !manuallyPausedRef.current && !reducedMotion && !document.hidden) {
          claimActiveMedia(`video-${id}`, pauseForYield);
          video
            .play()
            .then(() => {
              setIsPlaying(true);
              setStatusNote('Playing muted walkthrough inline (60%+ in view).');
            })
            .catch(() => {
              setIsPlaying(false);
            });
        } else if (ratio < 0.35 && !video.paused) {
          video.pause();
          setIsPlaying(false);
          releaseActiveMedia(`video-${id}`);
          setStatusNote('Paused automatically when scrolled out of view.');
        }
      },
      { threshold: [0, 0.35, 0.6, 0.9] },
    );

    obs.observe(video);

    const onVisibility = () => {
      if (document.hidden && !video.paused) {
        video.pause();
        setIsPlaying(false);
        setStatusNote('Paused while browser tab is backgrounded.');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      preloadObs.disconnect();
      obs.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      releaseActiveMedia(`video-${id}`);
    };
  }, [id, reducedMotion]);

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    manuallyPausedRef.current = false;
    claimActiveMedia(`video-${id}`, () => {
      video.pause();
      setIsPlaying(false);
    });
    video
      .play()
      .then(() => {
        setIsPlaying(true);
        setStatusNote('Playing product walkthrough.');
      })
      .catch(() => {});
  };

  const handlePause = () => {
    const video = videoRef.current;
    if (!video) return;
    manuallyPausedRef.current = true;
    video.pause();
    setIsPlaying(false);
    releaseActiveMedia(`video-${id}`);
    setStatusNote('Paused by visitor (scroll autoplay locked until Play).');
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    manuallyPausedRef.current = false;
    video.currentTime = 0;
    handlePlay();
  };

  const handleToggleCaptions = () => {
    const video = videoRef.current;
    const next = !captionsOn;
    setCaptionsOn(next);
    if (video && video.textTracks.length > 0) {
      video.textTracks[0].mode = next ? 'showing' : 'hidden';
    }
  };

  return (
    <div className="pvp-wrap">
      <div className="pvp-stage">
        <video
          ref={videoRef}
          poster={asset(posterSrc)}
          muted
          playsInline
          loop
          preload={nearViewport ? 'metadata' : 'none'}
          aria-label={`${title} recorded live product walkthrough`}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="pvp-video"
        >
          <source src={asset(webmSrc)} type="video/webm" />
          <source src={asset(mp4Src)} type="video/mp4" />
          <track
            kind="captions"
            srcLang="en"
            label="English walkthrough captions"
            src={asset(vttSrc)}
            default={captionsOn}
          />
        </video>
      </div>

      <div className="pvp-controls" role="group" aria-label={`${title} video playback controls`}>
        <div className="pvp-btns">
          {isPlaying ? (
            <button type="button" className="btn-ghost" onClick={handlePause}>
              Pause
            </button>
          ) : (
            <button type="button" className="btn-ghost" onClick={handlePlay}>
              Play Demo
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={handleReplay}>
            Replay
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-pressed={captionsOn}
            onClick={handleToggleCaptions}
          >
            Captions: {captionsOn ? 'On' : 'Off'}
          </button>
        </div>

        <span id={uid} className="mono-code pvp-status" aria-live="polite">
          {statusNote}
        </span>
      </div>

      <style>{`
        .pvp-wrap {
          display: flex;
          flex-direction: column;
          background: var(--bg-code);
          border-bottom: 1px solid var(--border-subtle);
        }
        .pvp-stage {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #070b11;
          overflow: hidden;
        }
        .pvp-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .pvp-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          padding: 0.55rem 0.85rem;
          background: var(--bg-elevated);
          border-top: 1px solid var(--border-subtle);
        }
        .pvp-btns {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
        }
        .pvp-status {
          font-size: 0.72rem;
          color: var(--text-muted);
        }
      `}</style>
    </div>
  );
}
