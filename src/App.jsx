'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Mic, Music, Briefcase, Book, ArrowLeft, ArrowRight, Sparkles,
  Star, Lightbulb, Upload, Timer, Square, AudioLines, Wand2, Check,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const BUILTIN_SCENARIOS = [
  { id: 'stage', name: 'Stage', description: 'Give a speech on the big stage!', image: '/stage.png', accent: '#f59e0b', icon: Mic },
  { id: 'concert', name: 'Concert', description: 'Sing or speak to a huge crowd.', image: '/concert.png', accent: '#a855f7', icon: Music },
  { id: 'interview', name: 'Interview', description: 'Answer questions like a pro.', image: '/interview.png', accent: '#3b82f6', icon: Briefcase },
  { id: 'classroom', name: 'Classroom', description: 'Share an idea in class.', image: '/classroom.png', accent: '#10b981', icon: Book },
];

const DEMO_SCRIPTS = ['I speak English', 'every single day', 'to become confident', 'in any situation.'];

function speak(text) {
  if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function scoreLocal(text, duration) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  if (wordCount === 0) return { overall: 0, pronunciation: 0, correctness: 0, fluency: 0, feedback: [], alternative: '' };
  const avgLen = words.reduce((sum, word) => sum + word.length, 0) / wordCount;
  const sentences = text.split('.').filter((s) => s.trim()).length;
  const correctness = Math.min(100, 60 + wordCount * 3 + Math.floor(avgLen * 3));
  let fluency = 60;
  if (duration > 0) {
    const wpm = (wordCount / Math.max(duration, 1)) * 60;
    fluency = Math.max(40, Math.min(100, 100 - Math.abs(wpm - 120) / 2));
  } else {
    fluency = Math.min(100, 60 + wordCount * 2);
  }
  const pronunciation = Math.min(100, 70 + Math.floor(avgLen * 2));
  const overall = Math.round(pronunciation * 0.35 + correctness * 0.35 + fluency * 0.3);
  const feedback = [{ type: 'strength', label: 'Great speaking!', detail: `You used ${wordCount} words. Keep it up!` }];
  if (sentences) feedback.push({ type: 'tip', label: 'Sentences', detail: `You made ${sentences} sentence(s). Try to use full sentences to improve clarity.` });
  if (duration > 0 && wordCount / Math.max(duration, 1) < 1) feedback.push({ type: 'tip', label: 'Pace', detail: 'Try speaking a little more. Longer answers help practice fluency.' });
  return { overall, pronunciation, correctness, fluency, feedback, alternative: '' };
}

/* ── Small SVG pieces ─────────────────────────────────────────────── */

function Waveform({ className, bars = 12, height = 48 }) {
  const shapes = Array.from({ length: bars }, (_, i) => 18 + ((i * 29) % 30));
  return (
    <svg viewBox={`0 0 ${bars * 20} ${height}`} className={className} aria-hidden="true">
      {shapes.map((h, i) => (
        <rect
          key={i}
          x={i * 20 + 6}
          y={(height - h) / 2}
          width="8"
          height={h}
          rx="4"
          className="wave-rect"
          style={{ animationDelay: `${i * 0.09}s` }}
        />
      ))}
    </svg>
  );
}

function Swoosh({ className }) {
  return (
    <svg viewBox="0 0 600 200" className={className} fill="none" aria-hidden="true">
      <path
        d="M20 150 C 110 40, 180 190, 270 100 S 430 20, 580 110"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="10 12"
        className="dash-flow"
      />
    </svg>
  );
}

function ScoreRing({ score }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const value = Math.max(0, Math.min(100, score || 0));
  return (
    <div className="relative grid size-32 place-items-center">
      <svg viewBox="0 0 120 120" className="size-32 -rotate-90">
        <defs>
          <linearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.55 0.22 292)" />
            <stop offset="100%" stopColor="oklch(0.62 0.17 220)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={radius} className="fill-none stroke-muted" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="url(#ringGradient)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-3xl font-semibold tabular-nums">{value}</div>
        <div className="text-[0.65rem] uppercase tracking-widest text-muted-foreground">score</div>
      </div>
    </div>
  );
}

function StarRating({ score }) {
  const filled = Math.max(1, Math.min(5, Math.round(score / 20)));
  return (
    <div className="flex gap-1">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn('size-5', i < filled ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')}
        />
      ))}
    </div>
  );
}

function DemoTranscript() {
  const [text, setText] = useState('');
  const [showScore, setShowScore] = useState(false);
  const intervalRef = useRef(null);
  const timeoutRef = useRef(null);

  const typeScript = useCallback(() => {
    setText('');
    setShowScore(false);
    let i = 0;
    let fullText = '';
    intervalRef.current = setInterval(() => {
      if (i < DEMO_SCRIPTS.length) {
        fullText += (i > 0 ? ' ' : '') + DEMO_SCRIPTS[i];
        setText(fullText);
        i++;
      } else {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        timeoutRef.current = setTimeout(() => setShowScore(true), 800);
      }
    }, 600);
  }, []);

  useEffect(() => {
    const timeout = setTimeout(typeScript, 1000);
    return () => {
      clearTimeout(timeout);
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [typeScript]);

  return (
    <Card className="relative overflow-hidden border-0 shadow-2xl shadow-primary/10 ring-1 ring-foreground/10">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-sky-400/10" />
      <CardHeader className="relative flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary">
            <AudioLines className="size-4" />
          </span>
          <div>
            <CardTitle className="text-sm">Live feedback</CardTitle>
            <CardDescription className="text-xs">Speaking · demo</CardDescription>
          </div>
        </div>
        <Badge variant="secondary" className="gap-1">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          listening
        </Badge>
      </CardHeader>

      <CardContent className="relative space-y-4">
        <div className="rounded-xl bg-background/70 p-4 ring-1 ring-border">
          <Waveform className="h-12 w-full text-primary/70" />
          <p className="mt-3 min-h-10 text-sm leading-relaxed text-foreground">
            {text}
            <span className="caret ml-0.5 text-primary">|</span>
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Timer className="size-4" /> 00:12
          </div>
          <div
            className={cn(
              'flex items-center gap-2 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-all duration-500',
              showScore ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
            )}
          >
            <Sparkles className="size-3.5" />
            Score 92 · nice pace
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── App ──────────────────────────────────────────────────────────── */

function App() {
  const [scenarios, setScenarios] = useState(BUILTIN_SCENARIOS);
  const [view, setView] = useState('home');
  const [activeScenario, setActiveScenario] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [status, setStatus] = useState('Pick a place to practice!');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [customName, setCustomName] = useState('');
  const [customImage, setCustomImage] = useState(null);
  const [staggered, setStaggered] = useState(false);
  const startedAt = useRef(0);
  const listening = useRef(false);
  const finalTranscript = useRef('');
  const recognition = useRef(null);
  const mediaRecorder = useRef(null);
  const mediaStream = useRef(null);
  const audioChunks = useRef([]);
  const timer = useRef(null);

  useEffect(() => {
    const stored = localStorage.getItem('speakwell_custom_scenarios');
    if (stored) {
      try {
        const customs = JSON.parse(stored);
        if (Array.isArray(customs)) setScenarios((prev) => [...prev, ...customs.filter((item) => !prev.some((p) => p.id === item.id))]);
      } catch (_) { /* ignore */ }
    }
    // Functional update so custom scenes are preserved no matter
    // whether the fetch resolves before or after the stored customs load.
    fetch('/api/scenarios').then((res) => res.json()).then((data) => setScenarios((prev) => {
      const customs = prev.filter((s) => s.custom);
      const fresh = Array.isArray(data) ? data.filter((item) => !BUILTIN_SCENARIOS.some((b) => b.id === item.id)) : [];
      const known = [...BUILTIN_SCENARIOS, ...fresh];
      return [...known, ...customs.filter((c) => !known.some((s) => s.id === c.id))];
    })).catch(() => { /* keep current scenarios, including customs */ });
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => setStaggered(true), 100);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => () => {
    listening.current = false;
    clearInterval(timer.current);
    try { recognition.current?.stop(); } catch (_) { /* already stopped */ }
    mediaRecorder.current?.state === 'recording' && mediaRecorder.current.stop();
    mediaStream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    const custom = scenarios.filter((s) => s.custom);
    localStorage.setItem('speakwell_custom_scenarios', JSON.stringify(custom));
  }, [scenarios]);

  function stopEverything() {
    listening.current = false;
    clearInterval(timer.current);
    try { recognition.current?.stop(); } catch (_) { /* already stopped */ }
    recognition.current = null;
    mediaRecorder.current?.state === 'recording' && mediaRecorder.current.stop();
    mediaStream.current?.getTracks().forEach((track) => track.stop());
    mediaStream.current = null;
    setRecording(false);
  }

  function startScenario(scenario) {
    setActiveScenario(scenario);
    setTranscript('');
    setFeedback(null);
    setSeconds(0);
    setAudioUrl('');
    setStatus('Tap the mic and say your own words!');
    setView('practice');
  }

  function goHome() {
    stopEverything();
    setView('home');
    setActiveScenario(null);
    setStatus('Pick a place to practice!');
  }

  function toggleRecording() {
    if (recording) {
      stopEverything();
      setStatus('Great! Listen back or get your score.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    listening.current = true;
    startedAt.current = Date.now();
    finalTranscript.current = '';
    audioChunks.current = [];
    setSeconds(0);
    setTranscript('');
    setAudioUrl('');
    setFeedback(null);
    setRecording(true);
    setStatus(Recognition ? 'I am listening. Say anything!' : 'Recording your voice. Type your words below when done.');
    timer.current = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
        if (!listening.current) { stream.getTracks().forEach((track) => track.stop()); return; }
        mediaStream.current = stream;
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (event) => event.data.size > 0 && audioChunks.current.push(event.data);
        recorder.onstop = () => {
          setAudioUrl(URL.createObjectURL(new Blob(audioChunks.current, { type: recorder.mimeType || 'audio/webm' })));
          stream.getTracks().forEach((track) => track.stop());
        };
        mediaRecorder.current = recorder;
        recorder.start();
      }).catch(() => { if (listening.current) setStatus('Microphone access blocked. Type your words below!'); });
    }

    if (!Recognition) return;
    const instance = new Recognition();
    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = 'en-US';
    instance.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript.current += `${text} `;
        else interim += text;
      }
      setTranscript(`${finalTranscript.current}${interim}`.trim());
    };
    instance.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        listening.current = false;
        setStatus('Microphone permission is blocked. Ask a grown-up, or type your words below.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setStatus('I did not catch that. Try speaking a little louder!');
      }
    };
    instance.onend = () => { if (listening.current) { try { instance.start(); } catch (_) { /* already started */ } } };
    recognition.current = instance;
    try { instance.start(); } catch (_) { /* already started */ }
  }

  async function score() {
    if (recording) stopEverything();
    if (!transcript.trim()) { setStatus('Speak or type something first!'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transcript, duration: seconds }) });
      if (!response.ok) throw new Error('Scoring failed');
      setFeedback(await response.json());
    } catch (_) {
      setFeedback(scoreLocal(transcript, seconds));
    } finally {
      setLoading(false);
    }
  }

  function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setCustomImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function addCustomScenario() {
    if (!customName.trim() || !customImage) { setStatus('Give your scene a name and pick a picture!'); return; }
    const newScenario = { id: `custom-${Date.now()}`, name: customName.trim(), description: 'Your custom scene', image: customImage, custom: true };
    setScenarios((prev) => [...prev, newScenario]);
    setCustomName('');
    setCustomImage(null);
    setStatus('Your new scene is ready!');
  }

  /* ── Practice screen ─────────────────────────────────────────── */
  if (view === 'practice' && activeScenario) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-slate-950">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${activeScenario.image})` }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/50 to-slate-950/95" aria-hidden="true" />

        <header className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-6">
          <Button variant="secondary" size="lg" onClick={goHome} className="gap-2 bg-white/90 text-slate-900 hover:bg-white">
            <ArrowLeft className="size-4" /> Home
          </Button>
          <Badge className="h-8 gap-1.5 bg-white/15 px-3 text-white backdrop-blur">
            <Sparkles className="size-3.5" /> {activeScenario.name}
          </Badge>
          <div className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-mono text-sm text-white backdrop-blur tabular-nums">
            <Timer className="size-4" /> {formatTime(seconds)}
          </div>
        </header>

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-6">
          <div className="relative grid size-56 place-items-center sm:size-64">
            {/* pulse rings (SVG) */}
            <svg viewBox="0 0 240 240" className={cn('absolute inset-0 size-full text-white', !recording && 'opacity-0')} aria-hidden="true">
              {[0, 0.8, 1.6].map((delay) => (
                <circle
                  key={delay}
                  cx="120"
                  cy="120"
                  r="70"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={cn(recording && 'ring-out')}
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </svg>

            <button
              type="button"
              onClick={toggleRecording}
              aria-label={recording ? 'Stop recording' : 'Start recording'}
              className={cn(
                'relative grid size-32 place-items-center rounded-full text-white shadow-2xl ring-1 ring-white/25 transition-all duration-300 sm:size-36',
                'bg-gradient-to-br from-primary to-sky-500 hover:scale-105 active:scale-95',
                recording && 'from-rose-500 to-orange-400 shadow-rose-500/40',
              )}
            >
              {recording ? <Square className="size-9 fill-current" /> : <Mic className="size-12" />}
            </button>
          </div>

          <p className="mt-4 text-center text-sm text-white/80">{status}</p>
          {recording && <Waveform className="mt-3 h-8 w-48 text-white/80" bars={9} height={32} />}
        </div>

        <div className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-6">
          <Card className="gap-3 border-0 bg-white/95 p-1 shadow-2xl ring-1 ring-white/40 backdrop-blur">
            <CardContent className="space-y-3 p-3 sm:p-4">
              {audioUrl && !recording && (
                <audio controls src={audioUrl} className="w-full" />
              )}
              <div className="space-y-1.5">
                <Label htmlFor="transcript" className="text-xs text-muted-foreground">
                  Your words
                </Label>
                <Textarea
                  id="transcript"
                  className="min-h-20 resize-none bg-white"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Your words will appear here… you can also type them."
                />
              </div>
              <Button
                size="lg"
                onClick={score}
                disabled={loading}
                className="w-full gap-2 bg-gradient-to-r from-primary to-sky-500 text-white shadow-lg shadow-primary/25 hover:opacity-95"
              >
                {loading ? 'Checking…' : (<><Sparkles className="size-4" /> Get my score</>)}
              </Button>
            </CardContent>
          </Card>
        </div>

        {feedback && (
          <div className="fixed inset-0 z-30 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm">
            <Card className="relative w-full max-w-lg gap-4 shadow-2xl ring-1 ring-white/20">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close score"
                onClick={() => setFeedback(null)}
                className="absolute top-2 right-2 rounded-full text-muted-foreground"
              >
                <span className="text-lg leading-none">×</span>
              </Button>

              <CardContent className="space-y-5 p-5 sm:p-6">
                <div className="flex flex-col items-center gap-3 text-center">
                  <ScoreRing score={feedback.overall} />
                  <StarRating score={feedback.overall} />
                  <p className="text-sm text-muted-foreground">
                    {feedback.overall >= 85 ? 'Excellent work — keep that rhythm going!' : 'Good job — a little more practice and you will shine.'}
                  </p>
                </div>

                <Separator />

                <div className="space-y-3">
                  {[
                    ['Speaking', feedback.pronunciation],
                    ['Words', feedback.correctness],
                    ['Flow', feedback.fluency],
                  ].map(([label, value]) => (
                    <div key={label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{label}</span>
                        <span className="tabular-nums text-muted-foreground">{value}</span>
                      </div>
                      <Progress value={value} className="[&_[data-slot=progress-track]]:h-2" />
                    </div>
                  ))}
                </div>

                <Separator />

                <div className="space-y-2">
                  {feedback.feedback.map((note, i) => (
                    <div key={i} className="flex gap-3 rounded-xl bg-muted/60 p-3">
                      <span className="mt-0.5">
                        {note.type === 'strength'
                          ? <Star className="size-4 fill-amber-400 text-amber-400" />
                          : <Lightbulb className="size-4 text-primary" />}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{note.label}</p>
                        <p className="text-xs text-muted-foreground">{note.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" size="lg" className="flex-1" onClick={() => setFeedback(null)}>
                    Try again
                  </Button>
                  <Button size="lg" className="flex-1" onClick={goHome}>
                    New scene
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  /* ── Home screen ─────────────────────────────────────────────── */
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Animated background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="aurora aurora-a" />
        <div className="aurora aurora-b" />
        <div className="aurora aurora-c" />
        <div className="grid-overlay" />
      </div>

      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <a href="#top" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-sky-500 text-white shadow-lg shadow-primary/25">
              <Mic className="size-5" />
            </span>
            <span className="text-lg">SpeakWell</span>
          </a>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground sm:flex">
            <a className="transition-colors hover:text-foreground" href="#scenarios">Scenes</a>
            <a className="transition-colors hover:text-foreground" href="#custom">Custom scene</a>
            <a className="transition-colors hover:text-foreground" href="#stats">Why it works</a>
          </nav>
          <Button
            size="lg"
            className="gap-1.5 shadow-lg shadow-primary/20"
            onClick={() => document.getElementById('scenarios')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Start practicing <ArrowRight className="size-4" />
          </Button>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-5">
        {/* Hero */}
        <section className="grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div className="fade-up space-y-6">
            <Badge variant="secondary" className="h-7 gap-1.5 rounded-full px-3 text-xs">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Free to start · no sign-up
            </Badge>

            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Speak without fear.
              <br />
              <span className="text-gradient">Practise out loud.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Practise English speaking in real scenarios. Stage, concert, interview or
              classroom: speak your words, hear your voice and get instant feedback.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="h-11 gap-2 px-5 text-sm shadow-xl shadow-primary/25"
                onClick={() => document.getElementById('scenarios')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <Mic className="size-4" /> Start speaking
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-11 gap-2 px-5 text-sm"
                onClick={() => document.getElementById('scenarios')?.scrollIntoView({ behavior: 'smooth' })}
              >
                See the scenes
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Check className="size-4 text-emerald-500" /> Works in your browser</span>
              <span className="flex items-center gap-1.5"><Check className="size-4 text-emerald-500" /> Instant score</span>
              <span className="flex items-center gap-1.5"><Check className="size-4 text-emerald-500" /> Your own scenes</span>
            </div>
          </div>

          <div className="relative fade-up" style={{ animationDelay: '120ms' }}>
            <Swoosh className="pointer-events-none absolute -top-14 -left-10 hidden w-72 text-primary/25 lg:block" />
            <div className="float-soft">
              <DemoTranscript />
            </div>
          </div>
        </section>

        {/* Scenes */}
        <section id="scenarios" className="scroll-mt-24 py-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Choose your scene</h2>
              <p className="mt-1 text-sm text-muted-foreground">Four places to practise. Pick one and start talking.</p>
            </div>
            <Badge variant="outline" className="h-7 rounded-full px-3">{scenarios.length} scenes</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {scenarios.map((scenario, index) => (
              <button
                key={scenario.id}
                onClick={() => startScenario(scenario)}
                className={cn(
                  'group relative aspect-[3/2] overflow-hidden rounded-2xl text-left ring-1 ring-foreground/10 transition-all duration-500 sm:aspect-[4/5]',
                  'hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  staggered ? 'fade-up' : 'opacity-0',
                )}
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <span
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                  style={{ backgroundImage: `url(${scenario.image})` }}
                  aria-hidden="true"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" aria-hidden="true" />
                <span
                  className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                  style={{ background: `radial-gradient(120% 90% at 50% 100%, ${scenario.accent || '#7b61ff'}55, transparent 70%)` }}
                  aria-hidden="true"
                />

                <span className="absolute left-3 top-3">
                  <span
                    className="grid size-9 place-items-center rounded-xl text-white shadow-lg ring-1 ring-white/25 backdrop-blur"
                    style={{ backgroundColor: `${scenario.accent || '#7b61ff'}cc` }}
                  >
                    {scenario.icon ? <scenario.icon className="size-4" /> : <Sparkles className="size-4" />}
                  </span>
                </span>

                <span className="absolute inset-x-0 bottom-0 space-y-1 p-4 text-white">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold">{scenario.name}</span>
                    <span className="grid size-7 place-items-center rounded-full bg-white/15 opacity-0 transition-all duration-300 group-hover:opacity-100">
                      <ArrowRight className="size-3.5" />
                    </span>
                  </span>
                  <span className="block text-xs leading-relaxed text-white/75">{scenario.description}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Custom scene */}
        <section id="custom" className="scroll-mt-24 py-10">
          <Card className="overflow-hidden border-0 shadow-xl shadow-primary/5 ring-1 ring-foreground/10">
            <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4 p-6 sm:p-8">
                <div className="space-y-1">
                  <Badge variant="secondary" className="mb-2 gap-1.5 rounded-full">
                    <Wand2 className="size-3.5" /> Make it yours
                  </Badge>
                  <CardTitle className="text-xl">Make your own scene</CardTitle>
                  <CardDescription>Add a photo of a place you know and practise there.</CardDescription>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="scene-name">Scene name</Label>
                  <Input
                    id="scene-name"
                    className="h-10 bg-white"
                    placeholder="Scene name, like My Room"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="scene-image">Background photo</Label>
                  <Label
                    htmlFor="scene-image"
                    className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-muted/40 px-4 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                  >
                    <Upload className="size-4" />
                    {customImage ? 'Photo added — choose another' : 'Choose a background photo'}
                  </Label>
                  <input id="scene-image" type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
                </div>

                <Button size="lg" onClick={addCustomScenario} className="w-full gap-2">
                  <Sparkles className="size-4" /> Add my scene
                </Button>
              </div>

              <div className="relative min-h-56 bg-muted/40 p-6 sm:p-8">
                <div className="grid h-full place-items-center">
                  {customImage ? (
                    <img
                      src={customImage}
                      alt="Your scene preview"
                      className="h-48 w-full rounded-xl object-cover shadow-lg ring-1 ring-foreground/10"
                    />
                  ) : (
                    <div className="grid place-items-center gap-2 rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                      <Sparkles className="size-6 text-primary/60" />
                      Your photo appears here
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* Stats */}
        <section id="stats" className="scroll-mt-24 pb-14">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ['10,000+', 'sessions practised'],
              ['4.8/5', 'average confidence rating'],
              ['100%', 'free to start'],
            ].map(([big, small]) => (
              <Card key={small} className="gap-1 border-0 bg-card/70 py-5 text-center ring-1 ring-foreground/10 backdrop-blur">
                <div className="text-2xl font-semibold tracking-tight">{big}</div>
                <div className="text-xs text-muted-foreground">{small}</div>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 text-xs text-muted-foreground sm:flex-row">
          <span className="flex items-center gap-1.5">
            <Mic className="size-3.5" /> © 2024 SpeakWell
          </span>
          <span>Speak, practise, improve.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
