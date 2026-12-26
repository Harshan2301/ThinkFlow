import { CSSProperties, useEffect, useRef, useState } from 'react';
import { LoaderCircle, Pause, Play } from 'lucide-react';
import { api } from '../services/api';
import { formatTimer } from '../lib/format';

interface AudioPlayerProps {
  token: string | null;
  recordingId: number | string;
  fallbackDuration?: number | null;
}

type PlayerState = 'loading' | 'ready' | 'error';

const AudioPlayer = ({ token, recordingId, fallbackDuration = null }: AudioPlayerProps) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<PlayerState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;

    setState('loading');
    setError(null);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setUrl(null);

    api.recordings
      .audio(token, recordingId, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setState('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const status = (err as { status?: number } | null)?.status;
        setError(
          status === 404
            ? 'No audio file is available for this recording.'
            : 'The audio for this recording could not be loaded.',
        );
        setState('error');
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, recordingId]);

  const total = duration > 0 ? duration : fallbackDuration || 0;
  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !url) return;
    if (audio.paused) {
      audio.play().catch(() => {
        setPlaying(false);
        setError('Playback could not start. Please try again.');
      });
    } else {
      audio.pause();
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrent(value);
  };

  return (
    <div className="player">
      <button
        type="button"
        className="player-play"
        onClick={togglePlay}
        disabled={state !== 'ready'}
        aria-label={playing ? 'Pause recording' : 'Play recording'}
      >
        {state === 'loading' ? (
          <LoaderCircle size={19} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
        ) : playing ? (
          <Pause size={18} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={18} fill="currentColor" aria-hidden="true" style={{ marginLeft: 2 }} />
        )}
      </button>

      <div className="player-body">
        <div className="player-top">
          <span className="player-label">Original audio</span>
          {state === 'error' ? (
            <span className="player-error" role="status">
              {error}
            </span>
          ) : (
            <span className="player-time">
              {formatTimer(current)}
              <span className="sep">/</span>
              {formatTimer(total)}
            </span>
          )}
        </div>
        <input
          type="range"
          className="player-range"
          min={0}
          max={total > 0 ? total : 0}
          step={0.1}
          value={Math.min(current, total || 0)}
          onChange={(event) => seek(Number(event.target.value))}
          disabled={state !== 'ready'}
          aria-label="Seek audio position"
          style={{ '--pct': `${pct}%` } as CSSProperties}
        />
      </div>

      {url && (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onLoadedMetadata={(event) => {
            const value = event.currentTarget.duration;
            if (Number.isFinite(value) && value > 0) setDuration(value);
          }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCurrent(0);
          }}
          onError={() => {
            setPlaying(false);
            setError('This audio file cannot be played in your browser.');
          }}
        />
      )}
    </div>
  );
};

export default AudioPlayer;
