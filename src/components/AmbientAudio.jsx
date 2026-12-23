import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/**
 * Scene-Reactive Web Audio Soundscape inspired by VichaCheewit's audio controller:
 * - Smoothly glides chord voicings as chapters & emotional moods shift
 * - Layers whisper-soft filtered rain texture when mood === 'rainy'
 * - Exposes imperative micro-foley triggers (playPageFlip, playSoftChime, enableAudio)
 * - 100% pure Web Audio API (zero external MP3 assets that can fail or lag)
 */

const MOOD_CHORDS = {
  warm: [174.61, 220.0, 261.63, 329.63], // Fmaj7 (F3, A3, C4, E4)
  nostalgic: [164.81, 220.0, 246.94, 329.63], // Am9/E (E3, A3, B3, E4)
  twilight: [146.83, 220.0, 261.63, 329.63], // Dm9 (D3, A3, C4, E4)
  rainy: [146.83, 174.61, 220.0, 261.63], // Dm7 (D3, F3, A3, C4)
  dawn: [130.81, 196.0, 246.94, 293.66], // Cmaj9 (C3, G3, B3, D4)
  golden: [196.0, 246.94, 293.66, 369.99], // Gmaj7 (G3, B3, D4, F#4)
};

export const AmbientAudioToggle = forwardRef(function AmbientAudioToggle(
  { mood = 'warm', onEnabledChange },
  ref
) {
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const ctxRef = useRef(null);
  const masterGainRef = useRef(null);
  const oscsRef = useRef([]);
  const rainGainRef = useRef(null);
  const noiseBufferRef = useRef(null);

  const ensureAudioGraph = useCallback(() => {
    if (ctxRef.current) return ctxRef.current;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.connect(ctx.destination);

    // Warm low-pass filter so harmonic pads stay soft and velvety
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(760, now);
    padFilter.Q.setValueAtTime(0.6, now);
    padFilter.connect(masterGain);

    const chord = MOOD_CHORDS[mood] || MOOD_CHORDS.warm;
    const oscs = chord.map((freq, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      // Slow breathing LFO per voice
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.07 + idx * 0.025, now);
      lfoGain.gain.setValueAtTime(0.009, now);
      lfo.connect(lfoGain);
      lfoGain.connect(oscGain.gain);

      oscGain.gain.setValueAtTime(idx === 0 ? 0.022 : 0.024, now);
      osc.connect(oscGain);
      oscGain.connect(padFilter);

      osc.start();
      lfo.start();
      return osc;
    });

    // Soft filtered pink-ish rain ambience layer (initially silent)
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.5;
    }
    noiseBufferRef.current = noiseBuffer;

    const rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(980, now);
    rainFilter.Q.setValueAtTime(0.7, now);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0001, now);

    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);
    rainSource.start();

    ctxRef.current = ctx;
    masterGainRef.current = masterGain;
    oscsRef.current = oscs;
    rainGainRef.current = rainGain;
    return ctx;
  }, [mood]);

  const setAudioEnabled = useCallback(
    (nextState) => {
      if (nextState) {
        try {
          const ctx = ensureAudioGraph();
          if (!ctx) return;
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          const now = ctx.currentTime;
          const mg = masterGainRef.current.gain;
          mg.cancelScheduledValues(now);
          mg.setValueAtTime(Math.max(mg.value, 0.0001), now);
          mg.exponentialRampToValueAtTime(0.28, now + 1.2);

          // Sync rain texture immediately if already in rainy mood
          if (rainGainRef.current) {
            const rg = rainGainRef.current.gain;
            rg.cancelScheduledValues(now);
            rg.setValueAtTime(Math.max(rg.value, 0.0001), now);
            rg.exponentialRampToValueAtTime(mood === 'rainy' ? 0.042 : 0.0001, now + 1.5);
          }

          enabledRef.current = true;
          setEnabled(true);
          onEnabledChange?.(true);
        } catch {
          enabledRef.current = false;
          setEnabled(false);
          onEnabledChange?.(false);
        }
      } else {
        if (ctxRef.current && masterGainRef.current) {
          const now = ctxRef.current.currentTime;
          const mg = masterGainRef.current.gain;
          mg.cancelScheduledValues(now);
          mg.setValueAtTime(Math.max(mg.value, 0.0001), now);
          mg.exponentialRampToValueAtTime(0.0001, now + 0.65);
        }
        enabledRef.current = false;
        setEnabled(false);
        onEnabledChange?.(false);
      }
    },
    [ensureAudioGraph, mood, onEnabledChange]
  );

  // Smoothly crossfade harmonic pad + rain layer whenever mood changes
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || oscsRef.current.length === 0) return;
    const now = ctx.currentTime;
    const targetChord = MOOD_CHORDS[mood] || MOOD_CHORDS.warm;

    oscsRef.current.forEach((osc, idx) => {
      const targetFreq = targetChord[idx] || targetChord[0];
      try {
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setValueAtTime(Math.max(osc.frequency.value, 40), now);
        osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 2.2);
      } catch {
        // Ignore ramp conflicts
      }
    });

    if (rainGainRef.current) {
      try {
        const rg = rainGainRef.current.gain;
        rg.cancelScheduledValues(now);
        rg.setValueAtTime(Math.max(rg.value, 0.0001), now);
        rg.exponentialRampToValueAtTime(
          enabledRef.current && mood === 'rainy' ? 0.042 : 0.0001,
          now + 1.8
        );
      } catch {
        // Ignore ramp conflicts
      }
    }
  }, [mood]);

  // Tactile micro-foley helpers
  const playSoftChime = useCallback(() => {
    if (!enabledRef.current || !ctxRef.current) return;
    try {
      const ctx = ctxRef.current;
      const now = ctx.currentTime;
      const notes = [523.25, 587.33, 659.25, 783.99]; // C5 D5 E5 G5 warm pentatonic
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.66);
    } catch {
      // Ignore foley error
    }
  }, []);

  const playPageFlip = useCallback(() => {
    if (!enabledRef.current || !ctxRef.current || !noiseBufferRef.current) return;
    try {
      const ctx = ctxRef.current;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBufferRef.current;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.24);
      filter.Q.setValueAtTime(1.1, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, Math.random() * 0.8, 0.28);
    } catch {
      // Ignore foley error
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      enableAudio: () => setAudioEnabled(true),
      toggleAudio: () => setAudioEnabled(!enabledRef.current),
      isEnabled: () => enabledRef.current,
      playSoftChime,
      playPageFlip,
    }),
    [setAudioEnabled, playSoftChime, playPageFlip]
  );

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => setAudioEnabled(!enabled)}
      title={enabled ? 'ปิดเสียงบรรยากาศ' : 'เปิดเสียงบรรยากาศตามฉาก'}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
        enabled
          ? 'bg-[#6E8A9E]/15 text-[#435E73] border border-[#6E8A9E]/30'
          : 'text-[#7C6556] hover:text-[#4A3B32] hover:bg-[#EDE4D3]/70 border border-transparent'
      }`}
    >
      {enabled ? (
        <>
          <Volume2 className="w-3.5 h-3.5 text-[#56758C]" />
          <span className="hidden sm:inline">เสียงคลอ: เปิด</span>
        </>
      ) : (
        <>
          <VolumeX className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">เสียงคลอ: ปิด</span>
        </>
      )}
    </button>
  );
});
