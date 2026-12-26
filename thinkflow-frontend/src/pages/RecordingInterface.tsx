import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Circle,
  CircleX,
  LoaderCircle,
  Mic,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import { api, type RecordingDetail } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import { formatTimer } from '../lib/format';

type Phase =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'paused'
  | 'uploading'
  | 'transcribing'
  | 'analyzing'
  | 'success'
  | 'error';

type FailedStep = 'mic' | 'short' | 'upload' | 'transcribe' | 'analyze' | null;

const MAX_MS = 60000;
const MIN_MS = 700;
const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];
const POLL_MS = 700;

const extFromMime = (mime: string): string => {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mpeg')) return 'mp3';
  if (mime.includes('wav')) return 'wav';
  return 'webm';
};

const timestampForFile = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
    d.getMinutes(),
  )}${pad(d.getSeconds())}`;
};

const describeMicError = (err: unknown): string => {
  const name = (err as { name?: string } | null)?.name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone access is blocked. Allow microphone permission for this site in your browser, then try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'We couldn’t find a microphone on this device. Connect one and try again.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your microphone is busy in another app. Close it and try again.';
    case 'OverconstrainedError':
      return 'Your microphone doesn’t support the requested audio settings.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'We couldn’t start the microphone. Check your device and try again.';
  }
};

interface RecorderWaveProps {
  phase: Phase;
  analyserRef: RefObject<AnalyserNode | null>;
}

const RecorderWave = ({ phase, analyserRef }: RecorderWaveProps) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedBarsRef = useRef<number[] | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let raf = 0;
    let running = false;

    const fit = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const mid = height / 2;
      const count = Math.max(30, Math.min(88, Math.floor(width / 10)));
      const analyser = analyserRef.current;

      let bars: number[];
      let colorBase: [number, number, number];
      let alphaMin = 0.22;
      let alphaMax = 0.85;

      if (phase === 'paused' && cachedBarsRef.current && cachedBarsRef.current.length === count) {
        bars = cachedBarsRef.current;
        colorBase = [233, 163, 91];
        alphaMin = 0.2;
        alphaMax = 0.55;
      } else if (phase === 'recording' && analyser) {
        const data = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(data);
        const segment = Math.max(1, Math.floor(data.length / count));
        bars = [];
        for (let i = 0; i < count; i++) {
          let sum = 0;
          const start = i * segment;
          for (let j = 0; j < segment && start + j < data.length; j++) {
            sum += Math.abs(data[start + j] - 128) / 128;
          }
          const amp = sum / segment;
          bars.push(Math.min(1, Math.max(0.035, amp * 3.4)));
        }
        cachedBarsRef.current = bars;
        colorBase = [233, 163, 91];
        alphaMin = 0.35;
        alphaMax = 0.95;
      } else {
        bars = Array.from({ length: count }, (_, i) => {
          const p = count === 1 ? 0.5 : i / (count - 1);
          const envelope = Math.pow(Math.sin(Math.PI * p), 1.1);
          const wave =
            0.14 +
            0.08 * Math.sin(time * 1.1 + i * 0.52) +
            0.05 * Math.sin(time * 0.63 + i * 0.21 + 1.4);
          return Math.max(0.03, envelope * wave);
        });
        colorBase = phase === 'idle' || phase === 'requesting' ? [244, 240, 230] : [244, 240, 230];
        alphaMin = 0.1;
        alphaMax = phase === 'idle' ? 0.3 : 0.2;
      }

      const barWidth = Math.max(2.5, Math.min(4.5, (width / count) * 0.42));
      ctx.lineCap = 'round';
      ctx.lineWidth = barWidth;

      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) / count) * width;
        const p = count === 1 ? 0.5 : i / (count - 1);
        const envelope = Math.pow(Math.sin(Math.PI * p), 0.7);
        const barHeight = Math.max(4, bars[i] * height * 0.82);
        const alpha = alphaMin + (alphaMax - alphaMin) * (bars[i] / 0.9) * (0.45 + 0.55 * envelope);
        ctx.strokeStyle = `rgba(${colorBase[0]}, ${colorBase[1]}, ${colorBase[2]}, ${Math.min(1, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x, mid - barHeight / 2);
        ctx.lineTo(x, mid + barHeight / 2);
        ctx.stroke();
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      draw(now / 1000);
      raf = requestAnimationFrame(loop);
    };

    fit();
    const animatedPhases: Phase[] = ['idle', 'requesting', 'recording'];

    if (reduced) {
      draw(phase === 'recording' ? 0 : 0);
    } else if (animatedPhases.includes(phase)) {
      running = true;
      raf = requestAnimationFrame(loop);
    } else {
      draw(0);
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            fit();
            if (!running) draw(0);
          })
        : null;
    resizeObserver?.observe(wrap);
    window.addEventListener('resize', fit);

    return () => {
      running = false;
      window.cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [phase, analyserRef]);

  return (
    <div className="rec-wave-box" aria-hidden="true" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
};

const RecordingInterface = () => {
  const { token } = useAuth();
  const toast = useToast();

  const [phase, setPhase] = useState<Phase>('idle');
  const [failedStep, setFailedStep] = useState<FailedStep>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResult] = useState<RecordingDetail | null>(null);
  const [failedRecordingId, setFailedRecordingId] = useState<number | null>(null);

  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;
  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeRef = useRef<string>('audio/webm');
  const accumulatedRef = useRef(0);
  const startTsRef = useRef(0);
  const durationMsRef = useRef(0);
  const discardRef = useRef(false);
  const sessionRef = useRef(0);
  const pollRef = useRef<number | null>(null);
  const stopRef = useRef<() => void>(() => {});

  const releaseMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore tracks that have already ended
      }
    });
    streamRef.current = null;
    analyserRef.current = null;
    const audioCtx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => undefined);
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPolling = useCallback(
    (recordingId: number, session: number) => {
      stopPolling();
      pollRef.current = window.setInterval(async () => {
        const currentToken = tokenRef.current;
        if (!currentToken) return;
        try {
          const detail = await api.recordings.get(currentToken, recordingId);
          if (sessionRef.current !== session) return;
          const status = detail.recording.status;
          if (status === 'ANALYZING') {
            setPhase((prev) => (prev === 'analyzing' ? prev : 'analyzing'));
          } else if (status === 'TRANSCRIBING' || status === 'UPLOADED') {
            setPhase((prev) => (prev === 'uploading' ? prev : prev === 'analyzing' ? prev : 'transcribing'));
          }
        } catch {
          // The process request remains the source of truth for completion.
        }
      }, POLL_MS);
    },
    [stopPolling],
  );

  const resetToIdle = useCallback(() => {
    sessionRef.current += 1;
    stopPolling();
    discardRef.current = false;
    const activeRecorder = recorderRef.current;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      try {
        activeRecorder.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    releaseMedia();
    chunksRef.current = [];
    accumulatedRef.current = 0;
    startTsRef.current = 0;
    durationMsRef.current = 0;
    setElapsedMs(0);
    setFailedRecordingId(null);
    setFailedStep(null);
    setError(null);
    setResult(null);
    setPhase('idle');
  }, [releaseMedia, stopPolling]);

  const handleProcessed = useCallback(
    (detail: RecordingDetail, session: number) => {
      if (sessionRef.current !== session) return;
      stopPolling();
      setResult(detail);
      setFailedStep(null);
      setError(null);
      setPhase('success');
      toast.success('Your note is ready', 'Transcript, summary, and tasks are saved.');
    },
    [stopPolling, toast],
  );

  const uploadAndProcess = useCallback(
    async (blob: Blob, filename: string, durationSeconds: number) => {
      const currentToken = tokenRef.current;
      if (!currentToken) {
        setFailedStep('upload');
        setError('Your session expired before the upload could start. Sign in again and retry.');
        setPhase('error');
        return;
      }

      const session = ++sessionRef.current;
      setFailedStep(null);
      setError(null);
      setResult(null);
      setFailedRecordingId(null);
      setPhase('uploading');

      let uploadedId: number;
      try {
        const uploaded = await api.recordings.upload(
          currentToken,
          blob,
          filename,
          durationSeconds,
        );
        if (sessionRef.current !== session) return;
        uploadedId = uploaded.id;
        setFailedRecordingId(uploadedId);
      } catch (err) {
        if (sessionRef.current !== session) return;
        setFailedStep('upload');
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'The recording could not be uploaded. Please try again.',
        );
        setPhase('error');
        return;
      }

      setPhase('transcribing');
      startPolling(uploadedId, session);

      try {
        const detail = await api.recordings.process(currentToken, uploadedId);
        handleProcessed(detail, session);
      } catch (err) {
        if (sessionRef.current !== session) return;
        stopPolling();
        setFailedStep('analyze');
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'The AI pipeline could not finish this note. Your audio was saved — you can retry from the recording page.',
        );
        setPhase('error');
      }
    },
    [handleProcessed, startPolling, stopPolling],
  );

  const finalizeRecording = useCallback(() => {
    const chunks = chunksRef.current;
    const mime = mimeRef.current || 'audio/webm';
    const totalMs = durationMsRef.current;
    chunksRef.current = [];

    releaseMedia();

    if (discardRef.current) {
      return;
    }

    const blob = new Blob(chunks, { type: mime });
    if (totalMs < MIN_MS || blob.size < 800) {
      setFailedStep('short');
      setError('That clip was too short to transcribe. Hold on for at least a second and try again.');
      setPhase('error');
      return;
    }

    const filename = `thought-${timestampForFile()}.${extFromMime(mime)}`;
    const durationSeconds = Math.max(1, Math.round(totalMs / 1000));
    void uploadAndProcess(blob, filename, durationSeconds);
  }, [releaseMedia, uploadAndProcess]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;

    if (phaseRef.current === 'recording') {
      accumulatedRef.current += Date.now() - startTsRef.current;
    }
    durationMsRef.current = accumulatedRef.current;
    try {
      recorder.stop();
    } catch {
      recorderRef.current = null;
      releaseMedia();
      setFailedStep('mic');
      setError('The recorder stopped unexpectedly. Please try again.');
      setPhase('error');
    }
  }, [releaseMedia]);

  stopRef.current = stopRecording;

  const startRecording = useCallback(async () => {
    setError(null);
    setFailedStep(null);
    setResult(null);
    setFailedRecordingId(null);
    setElapsedMs(0);
    accumulatedRef.current = 0;
    durationMsRef.current = 0;
    chunksRef.current = [];
    discardRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setFailedStep('mic');
      setError(
        'Recording needs a secure connection (HTTPS or localhost) and a browser with microphone support.',
      );
      setPhase('error');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setFailedStep('mic');
      setError('This browser can’t record audio. Try a recent version of Chrome, Edge, Firefox, or Safari.');
      setPhase('error');
      return;
    }

    const session = ++sessionRef.current;
    setPhase('requesting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (err) {
      if (sessionRef.current !== session) return;
      setFailedStep('mic');
      setError(describeMicError(err));
      setPhase('error');
      return;
    }

    if (sessionRef.current !== session || discardRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;

    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        const audioCtx = new AudioCtor();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);
        audioCtxRef.current = audioCtx;
        analyserRef.current = analyser;
      }
    } catch {
      analyserRef.current = null;
    }

    let recorder: MediaRecorder;
    try {
      const supported = MIME_CANDIDATES.find((candidate) => MediaRecorder.isTypeSupported(candidate));
      mimeRef.current = supported || 'audio/webm';
      recorder = supported
        ? new MediaRecorder(stream, { mimeType: supported })
        : new MediaRecorder(stream);
    } catch {
      releaseMedia();
      setFailedStep('mic');
      setError('We couldn’t start the recorder in this browser. Try a different browser.');
      setPhase('error');
      return;
    }

    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      recorderRef.current = null;
      releaseMedia();
      if (discardRef.current) return;
      durationMsRef.current = 0;
      setFailedStep('mic');
      setError('The recording stopped unexpectedly. Please try again.');
      setPhase('error');
    };

    recorder.onstop = () => {
      recorderRef.current = null;
      finalizeRecording();
    };

    try {
      recorder.start(250);
    } catch {
      recorderRef.current = null;
      releaseMedia();
      setFailedStep('mic');
      setError('The recorder could not start. Please try again.');
      setPhase('error');
      return;
    }

    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => undefined);
    }

    startTsRef.current = Date.now();
    setPhase('recording');
  }, [finalizeRecording, releaseMedia]);

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;
    accumulatedRef.current += Date.now() - startTsRef.current;
    recorder.pause();
    setElapsedMs(accumulatedRef.current);
    setPhase('paused');
  }, []);

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'paused') return;
    startTsRef.current = Date.now();
    recorder.resume();
    setPhase('recording');
  }, []);

  useEffect(() => {
    if (phase !== 'recording') return;
    const tick = () => {
      if (phaseRef.current !== 'recording') return;
      const total = accumulatedRef.current + (Date.now() - startTsRef.current);
      setElapsedMs(total);
      if (total >= MAX_MS) {
        stopRef.current();
      }
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(
    () => () => {
      sessionRef.current += 1;
      discardRef.current = true;
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      analyserRef.current = null;
      const audioCtx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => undefined);
      }
    },
    [],
  );

  const elapsedSeconds = elapsedMs / 1000;
  const progressPct = Math.min(100, (elapsedMs / MAX_MS) * 100);
  const isProcessing =
    phase === 'uploading' ||
    phase === 'transcribing' ||
    phase === 'analyzing' ||
    (phase === 'error' && (failedStep === 'upload' || failedStep === 'transcribe' || failedStep === 'analyze'));

  const statusText =
    phase === 'requesting'
      ? 'Waiting for microphone'
      : phase === 'recording'
        ? 'Recording'
        : phase === 'paused'
          ? 'Paused'
          : 'Mic ready';

  const steps = [
    {
      key: 'upload',
      label: 'Uploading audio',
      activeLabel: 'Sending',
      doneLabel: 'Saved',
      errorLabel: 'Failed',
    },
    {
      key: 'transcribe',
      label: 'Transcribing with Whisper',
      activeLabel: 'Listening',
      doneLabel: 'Done',
      errorLabel: 'Failed',
    },
    {
      key: 'analyze',
      label: 'Extracting summary, tasks & key points',
      activeLabel: 'Reading',
      doneLabel: 'Done',
      errorLabel: 'Failed',
    },
  ];

  const activeIndex = phase === 'uploading' ? 0 : phase === 'transcribing' ? 1 : 2;
  const failedIndex =
    failedStep === 'upload' ? 0 : failedStep === 'transcribe' ? 1 : failedStep === 'analyze' ? 2 : -1;

  const stepState = (index: number): 'pending' | 'active' | 'done' | 'error' => {
    if (failedIndex >= 0) {
      if (index === failedIndex) return 'error';
      if (index < failedIndex) return 'done';
      return 'pending';
    }
    if (index < activeIndex) return 'done';
    if (index === activeIndex) return 'active';
    return 'pending';
  };

  const transcriptPreview = result?.transcript?.text?.trim() || '';

  return (
    <div className="record-page">
      <div className="record-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Voice capture
        </span>
        <h1 className="page-title">Say it while it’s fresh.</h1>
        <p className="page-sub" style={{ marginLeft: 'auto', marginRight: 'auto' }}>
          Press the amber button and talk. Up to sixty seconds of audio becomes a transcript, a
          summary, and tasks you can act on.
        </p>
      </div>

      <div
        className={`recorder-card${phase === 'recording' || phase === 'paused' ? ' is-live' : ''}`}
      >
        {isProcessing && (
          <div className="process-panel">
            <h2 className="process-title">
              {phase === 'error' ? 'That didn’t finish' : 'Working through your note'}
            </h2>
            <div className="process-steps">
              {steps.map((step, index) => {
                const state = stepState(index);
                return (
                  <div key={step.key} className={`p-step is-${state}`}>
                    <span className="p-step-icon" aria-hidden="true">
                      {state === 'done' ? (
                        <Check size={14} />
                      ) : state === 'active' ? (
                        <LoaderCircle size={14} />
                      ) : state === 'error' ? (
                        <CircleX size={14} />
                      ) : (
                        <Circle size={8} />
                      )}
                    </span>
                    <span className="p-step-label">{step.label}</span>
                    <span className="p-step-state">
                      {state === 'done'
                        ? step.doneLabel
                        : state === 'active'
                          ? step.activeLabel
                          : state === 'error'
                            ? step.errorLabel
                            : 'Waiting'}
                    </span>
                  </div>
                );
              })}
            </div>

            {phase === 'error' && error && (
              <div className="notice notice--error rec-notice" role="alert">
                <CircleX size={16} aria-hidden="true" />
                <div className="notice-body">
                  <div className="notice-title">The note needs another try</div>
                  <div className="notice-desc">{error}</div>
                </div>
              </div>
            )}

            {phase === 'error' && (
              <div className="rec-result-actions">
                {failedRecordingId && (
                  <Link to={`/recordings/${failedRecordingId}`} className="btn btn-ghost">
                    Open recording
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
                <button type="button" className="btn btn-accent" onClick={resetToIdle}>
                  <Mic size={15} aria-hidden="true" />
                  Record again
                </button>
              </div>
            )}
          </div>
        )}

        {phase === 'success' && result && (
          <div className="rec-success">
            <span className="success-mark" aria-hidden="true">
              <Check size={34} />
            </span>
            <h2>That’s in your workspace.</h2>
            <p>
              We saved the audio, transcribed it, and pulled out what matters. Review, edit, or
              share it below — the full note is ready whenever you are.
            </p>

            <div className="rec-result-preview">
              <div className="rec-result-label">Summary</div>
              <p className="rec-result-summary">
                {result.summary || 'No summary was returned for this note.'}
              </p>
              {transcriptPreview && <p className="rec-result-quote">“{transcriptPreview}”</p>}
              <div className="rec-result-meta">
                <span className="pill pill--amber">
                  <span className="pill-dot" aria-hidden="true" />
                  {result.keyPoints.length} key point{result.keyPoints.length === 1 ? '' : 's'}
                </span>
                <span className="pill pill--mint">
                  <span className="pill-dot" aria-hidden="true" />
                  {result.tasks.length} task{result.tasks.length === 1 ? '' : 's'}
                </span>
                <span className="pill pill--neutral">
                  {formatTimer(result.recording.durationSeconds || 0)} captured
                </span>
              </div>
            </div>

            <div className="rec-result-actions">
              <Link to={`/recordings/${result.recording.id}`} className="btn btn-primary">
                Open full result
                <ArrowRight size={15} className="btn-arrow" aria-hidden="true" />
              </Link>
              <button type="button" className="btn btn-ghost" onClick={resetToIdle}>
                <Mic size={15} aria-hidden="true" />
                Record another
              </button>
            </div>
          </div>
        )}

        {!isProcessing && phase !== 'success' && (
          <>
            <div className="recorder-top">
              <span className="rec-status">
                <span
                  className={`rec-status-dot${
                    phase === 'recording' ? ' is-live' : phase === 'paused' ? ' is-paused' : ''
                  }`}
                  aria-hidden="true"
                />
                {statusText}
              </span>
              <span className="rec-limit">Limit 60s</span>
            </div>

            <div
              className={`rec-timer${phase === 'recording' ? ' is-recording' : ''}`}
              role="timer"
              aria-live="off"
            >
              {formatTimer(elapsedSeconds)}
            </div>

            <RecorderWave phase={phase} analyserRef={analyserRef} />

            <div className="rec-progress" aria-hidden="true">
              <div className="rec-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            {phase === 'error' && error && (
              <div className="notice notice--error rec-notice" role="alert">
                <CircleX size={16} aria-hidden="true" />
                <div className="notice-body">
                  <div className="notice-title">Recording didn’t start</div>
                  <div className="notice-desc">{error}</div>
                </div>
              </div>
            )}

            <div className="rec-controls">
              <div className="rec-controls-row">
                {(phase === 'idle' || phase === 'requesting' || phase === 'error') && (
                  <button
                    type="button"
                    className="record-btn"
                    onClick={() => void startRecording()}
                    disabled={phase === 'requesting'}
                    aria-label={phase === 'requesting' ? 'Waiting for microphone permission' : 'Start recording'}
                  >
                    {phase === 'requesting' ? (
                      <LoaderCircle
                        size={34}
                        style={{ animation: 'spin 0.9s linear infinite' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Mic size={34} aria-hidden="true" />
                    )}
                  </button>
                )}

                {phase === 'recording' && (
                  <>
                    <button
                      type="button"
                      className="rec-round-btn"
                      onClick={pauseRecording}
                      aria-label="Pause recording"
                    >
                      <Pause size={21} fill="currentColor" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="rec-round-btn rec-round-btn--stop"
                      onClick={stopRecording}
                      aria-label="Stop and process recording"
                    >
                      <Square size={20} fill="currentColor" aria-hidden="true" />
                    </button>
                  </>
                )}

                {phase === 'paused' && (
                  <>
                    <button
                      type="button"
                      className="rec-round-btn"
                      onClick={resumeRecording}
                      aria-label="Resume recording"
                    >
                      <Play size={21} fill="currentColor" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="rec-round-btn rec-round-btn--stop"
                      onClick={stopRecording}
                      aria-label="Stop and process recording"
                    >
                      <Square size={20} fill="currentColor" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              <p className="rec-hint">
                {phase === 'recording' ? (
                  <>
                    Speaking clearly is enough — rambles are welcome. Stops automatically at{' '}
                    <strong>60 seconds</strong>.
                  </>
                ) : phase === 'paused' ? (
                  <>Paused. Resume when you’re ready, or stop to process what you have.</>
                ) : phase === 'requesting' ? (
                  <>Allow microphone access in your browser to begin.</>
                ) : (
                  <>
                    Your audio stays on your device until you stop. Then we transcribe and analyze
                    it. <strong>Up to 60 seconds</strong> per note.
                  </>
                )}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RecordingInterface;
