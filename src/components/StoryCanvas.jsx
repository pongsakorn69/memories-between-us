import React, { useEffect, useRef } from 'react';
import { PAPER_MOOD_THEMES } from '../utils/storyEngine';

/**
 * Living Hand-Drawn Storybook Canvas Engine for "ระหว่างเรา (The Memories Between Us)"
 * Inspired by VichaCheewit's PixiJS + GSAP sprite architecture:
 * - Authentic 2.8 fps hand-drawn "boiling-line" sketch wobble (respects prefers-reduced-motion)
 * - Expressive hand-drawn illustrated character that smoothly changes posture & expression
 *   across chapters AND dynamically in response to the user's emotional answers
 * - Smooth RGB watercolor mood interpolation (warm cream -> twilight -> misty rain -> golden dawn)
 * - 7 bespoke full-card One-Shot Transitions (book_open, page_flip, door_open, rain_curtain,
 *   sunlight_part, letter_unfold, book_close) with midpoint swap & completion callbacks
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function jitter(seed, frame, amp = 1.0, reduced = false) {
  if (reduced || amp === 0) return 0;
  const x = Math.sin(seed * 12.9898 + frame * 78.233) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * amp;
}

function sketchLine(ctx, x1, y1, x2, y2, frame, seed = 1, amp = 0.9, reduced = false) {
  const mx = (x1 + x2) / 2 + jitter(seed + 1, frame, amp, reduced);
  const my = (y1 + y2) / 2 + jitter(seed + 2, frame, amp, reduced);
  ctx.beginPath();
  ctx.moveTo(
    x1 + jitter(seed + 3, frame, amp * 0.45, reduced),
    y1 + jitter(seed + 4, frame, amp * 0.45, reduced)
  );
  ctx.quadraticCurveTo(
    mx,
    my,
    x2 + jitter(seed + 5, frame, amp * 0.45, reduced),
    y2 + jitter(seed + 6, frame, amp * 0.45, reduced)
  );
  ctx.stroke();
}

function sketchRect(
  ctx,
  x,
  y,
  w,
  h,
  frame,
  seed = 10,
  fillStyle = null,
  strokeStyle = '#5E4B3E',
  lineWidth = 1.5,
  radius = 6,
  reduced = false
) {
  ctx.save();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = Math.min(radius, w / 4, h / 4);
  sketchLine(ctx, x + r, y, x + w - r, y, frame, seed + 1, 0.85, reduced);
  sketchLine(ctx, x + w, y + r, x + w, y + h - r, frame, seed + 11, 0.85, reduced);
  sketchLine(ctx, x + w - r, y + h, x + r, y + h, frame, seed + 21, 0.85, reduced);
  sketchLine(ctx, x, y + h - r, x, y + r, frame, seed + 31, 0.85, reduced);
  ctx.restore();
}

function sketchCircle(
  ctx,
  cx,
  cy,
  r,
  frame,
  seed,
  fillStyle,
  strokeStyle,
  lineWidth = 1.5,
  reduced = false
) {
  ctx.save();
  ctx.beginPath();
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = jitter(seed + i * 3, frame, 0.75, reduced);
    const px = cx + Math.cos(a) * (r + wobble);
    const py = cy + Math.sin(a) * (r + wobble);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.bezierCurveTo(-5, 1, -6, -3.5, -2.5, -4.5);
  ctx.bezierCurveTo(-0.8, -5, 0, -3.2, 0, -2.2);
  ctx.bezierCurveTo(0, -3.2, 0.8, -5, 2.5, -4.5);
  ctx.bezierCurveTo(6, -3.5, 5, 1, 0, 4.5);
  ctx.fill();
  ctx.restore();
}

/**
 * Shared expressive editorial hand-drawn character head & face
 * expression: 'calm' | 'soft_smile' | 'sad' | 'peaceful' | 'wistful' | 'happy' | 'side_profile'
 */
function drawEditorialHead(
  ctx,
  x,
  y,
  { expression = 'calm', tilt = 0, facing = 1, t = 0, frame = 0, reduced = false, seed = 100 }
) {
  const ink = '#4F3E34';
  const hairFill = '#5E4B40';
  const skinFill = '#FBF5EC';
  const blink = !reduced && (t % 4.3) > 4.14;
  const hairSway = reduced ? 0 : Math.sin(t * 1.4 + seed) * 2.2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Back hair silhouette
  ctx.fillStyle = hairFill;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -2, 23, 22, 0, Math.PI * 0.88, Math.PI * 2.12);
  ctx.quadraticCurveTo(25 + hairSway * 0.6, 12, 18 + hairSway, 21);
  ctx.quadraticCurveTo(0, 26, -18 + hairSway * 0.5, 21);
  ctx.quadraticCurveTo(-25, 12, -22, -2);
  ctx.fill();
  ctx.stroke();

  // Face oval
  sketchCircle(ctx, 0, 1, 18.5, frame, seed + 5, skinFill, ink, 1.5, reduced);

  // Soft bangs
  ctx.fillStyle = hairFill;
  ctx.beginPath();
  ctx.moveTo(-18, -3);
  ctx.quadraticCurveTo(-12, -22, 2, -21);
  ctx.quadraticCurveTo(16, -20, 19, -3);
  ctx.quadraticCurveTo(10, -10, 3, -5);
  ctx.quadraticCurveTo(-4, -12, -11, -5);
  ctx.quadraticCurveTo(-15, -8, -18, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle loose hair strand swaying in breeze
  ctx.strokeStyle = hairFill;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(15, -8);
  ctx.quadraticCurveTo(23 + hairSway, 1, 20 + hairSway * 1.3, 10);
  ctx.stroke();

  // Cheek blush
  ctx.fillStyle =
    expression === 'sad'
      ? 'rgba(130, 154, 174, 0.24)'
      : 'rgba(206, 138, 114, 0.28)';
  if (expression === 'side_profile') {
    ctx.beginPath();
    ctx.ellipse(7 * facing, 5, 4.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(-9.5, 5.5, 4, 2.3, 0, 0, Math.PI * 2);
    ctx.ellipse(9.5, 5.5, 4, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & eyebrows
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';

  if (expression === 'side_profile') {
    const ex = 7 * facing;
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, 0.5);
      ctx.lineTo(ex + 2.5, 0.5);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, 0.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // gentle contemplative brow & mouth
    ctx.beginPath();
    ctx.moveTo(ex - 3, -4.5);
    ctx.quadraticCurveTo(ex, -5.5, ex + 3.5, -4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex - 1, 9);
    ctx.quadraticCurveTo(ex + 3 * facing, 9.5, ex + 4 * facing, 8.2);
    ctx.stroke();
  } else if (expression === 'peaceful' || expression === 'happy') {
    // Warm curved closed smiling eyes (^ ^)
    [-6.8, 6.8].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, 2.2, 3.3, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    });
    // Warm smile
    ctx.beginPath();
    ctx.arc(0, 7.2, 4.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (expression === 'sad') {
    // Downcast tender eyes & worried brows
    [-6.8, 6.8].forEach((ex, i) => {
      ctx.beginPath();
      ctx.arc(ex, 1.2, 3.0, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      if (i === 0) {
        ctx.moveTo(ex - 3, -3.5);
        ctx.lineTo(ex + 2.5, -5.5);
      } else {
        ctx.moveTo(ex - 2.5, -5.5);
        ctx.lineTo(ex + 3, -3.5);
      }
      ctx.stroke();
    });
    // Tiny soft downturned mouth
    ctx.beginPath();
    ctx.arc(0, 11.5, 3.2, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    // calm / soft_smile / wistful
    [-6.8, 6.8].forEach((ex) => {
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(ex - 2.8, 1);
        ctx.lineTo(ex + 2.8, 1);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ex, 1, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(ex - 3, -4.5);
      ctx.quadraticCurveTo(ex, -5.5, ex + 3, -4.5);
      ctx.stroke();
    });
    ctx.beginPath();
    if (expression === 'soft_smile') {
      ctx.arc(0, 6.8, 4.2, 0.18 * Math.PI, 0.82 * Math.PI);
    } else if (expression === 'wistful') {
      ctx.moveTo(-3.2, 8.8);
      ctx.quadraticCurveTo(0, 9.6, 3.5, 8.3);
    } else {
      ctx.arc(0, 7.2, 3.4, 0.2 * Math.PI, 0.8 * Math.PI);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function StoryCanvas({
  theme = 'cover',
  pose = 'holding_letter',
  mood = 'warm',
  transitionSpec = null,
  onTransitionMidpoint,
  onTransitionComplete,
  dimArt = false,
}) {
  const canvasRef = useRef(null);
  const callbacksRef = useRef({ onTransitionMidpoint, onTransitionComplete });
  callbacksRef.current = { onTransitionMidpoint, onTransitionComplete };

  const initialPalette = PAPER_MOOD_THEMES[mood] || PAPER_MOOD_THEMES.warm;

  const stateRef = useRef({
    currentTheme: theme,
    prevTheme: null,
    currentPose: pose,
    prevPose: null,
    crossfade: 1,
    mood,
    topRgb: [...initialPalette.topWash],
    botRgb: [...initialPalette.botWash],
    inkRgb: [...initialPalette.frameInk],
    moteRgb: [...initialPalette.moteInk],
    artOpacity: dimArt ? 0.24 : 1,
    targetArtOpacity: dimArt ? 0.24 : 1,
    artLift: dimArt ? 28 : 0,
    targetArtLift: dimArt ? 28 : 0,
    activeTransition: null, // { id, type, progress, midpointFired }
    lastTransitionId: 0,
  });

  useEffect(() => {
    const st = stateRef.current;
    if (st.currentTheme !== theme || st.currentPose !== pose) {
      st.prevTheme = st.currentTheme;
      st.prevPose = st.currentPose;
      st.currentTheme = theme;
      st.currentPose = pose;
      st.crossfade = 0;
    }
    st.mood = mood;
    st.targetArtOpacity = dimArt ? 0.24 : 1;
    st.targetArtLift = dimArt ? 26 : 0;
  }, [theme, pose, mood, dimArt]);

  useEffect(() => {
    const st = stateRef.current;
    if (transitionSpec && transitionSpec.id && transitionSpec.id !== st.lastTransitionId) {
      st.lastTransitionId = transitionSpec.id;
      st.activeTransition = {
        id: transitionSpec.id,
        type: transitionSpec.type || 'page_flip',
        progress: 0,
        midpointFired: false,
      };
    }
  }, [transitionSpec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = Boolean(reducedMotionQuery?.matches);
    const onMotionChange = (e) => {
      reduced = e.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', onMotionChange);

    let animId;
    let width = 420;
    let height = 760;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth || 420;
      height = parent.clientHeight || 760;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // Floating memory motes & petals
    const motes = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 53) % 440,
      y: (i * 97) % 780,
      r: 1.4 + (i % 4) * 0.75,
      vx: ((i % 5) - 2) * 0.08,
      vy: -(0.16 + (i % 4) * 0.08),
      phase: i * 0.7,
      alpha: 0.14 + (i % 4) * 0.07,
      petal: i % 5 === 0,
    }));

    // Passing twilight scenery for Part 3 (train ride)
    const sceneryItems = Array.from({ length: 9 }, (_, i) => ({
      x: i * 86,
      h: 34 + (i % 3) * 16,
      w: 22 + (i % 2) * 10,
      lamp: i % 3 === 1,
    }));

    // Gliding birds for Part 5
    const birds = Array.from({ length: 4 }, (_, i) => ({
      x: i * 70,
      y: 0.24 + (i % 3) * 0.18,
      speed: 0.42 + i * 0.08,
      wing: i * 1.5,
    }));

    // Floating musical notes
    const notes = Array.from({ length: 4 }, (_, i) => ({
      xOffset: -42 + i * 32,
      progress: i * 0.25,
    }));

    // Soft rain streaks
    const raindrops = Array.from({ length: 22 }, (_, i) => ({
      x: (i * 41) % 440,
      y: (i * 79) % 780,
      len: 10 + (i % 4) * 5,
      speed: 1.7 + (i % 3) * 0.55,
    }));

    let lastTime = performance.now();
    let t = 0;

    // 1. Edge watercolor washes + dreamy mood border + subtle boiling pencil frame
    const drawAtmosphere = (st, frame) => {
      const [tr, tg, tb] = st.topRgb;
      const [br, bg, bb] = st.botRgb;
      const [ir, ig, ib] = st.inkRgb;

      // Top atmospheric watercolor wash
      const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.28);
      topGrad.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, 0.26)`);
      topGrad.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, height * 0.28);

      // Bottom stage watercolor anchor
      const botGrad = ctx.createLinearGradient(0, height * 0.56, 0, height);
      botGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0)`);
      botGrad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0.48)`);
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, height * 0.56, width, height * 0.44);

      // Soft dreamy corner vignette (like VichaCheewit's dreamy_overlay!)
      const palette = PAPER_MOOD_THEMES[st.mood];
      if (palette?.dreamyEdge) {
        const [dr, dg, db] = palette.dreamyEdge;
        const cornerR = width * 0.48;
        [
          [0, 0],
          [width, 0],
          [0, height],
          [width, height],
        ].forEach(([cx, cy]) => {
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cornerR);
          g.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0.22)`);
          g.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        });
      }

      // Hand-drawn subtle editorial pencil frame inset
      ctx.save();
      ctx.strokeStyle = `rgba(${ir}, ${ig}, ${ib}, 0.22)`;
      ctx.lineWidth = 1.2;
      const m = 11;
      sketchLine(ctx, m, m, width - m, m, frame, 101, 1.15, reduced);
      sketchLine(ctx, width - m, m, width - m, height - m, frame, 102, 1.15, reduced);
      sketchLine(ctx, width - m, height - m, m, height - m, frame, 103, 1.15, reduced);
      sketchLine(ctx, m, height - m, m, m, frame, 104, 1.15, reduced);
      ctx.restore();
    };

    // 2. Living Scene + Expressive Character Pose Stage
    const drawSceneAndCharacter = (sceneName, poseName, alpha, frame, liftY) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const s = Math.min(width / 410, 1.04) * (sceneName === 'ending' ? 0.88 : 1);
      const cx = width / 2;
      const baseY =
        sceneName === 'ending'
          ? height - 74 * s + liftY
          : height - 98 * s + liftY;
      const ink = '#5A473B';
      const blue = '#6E8A9E';
      const cream = '#FAF6F0';
      const breath = reduced ? 0 : Math.sin(t * 1.5) * 2.2;

      ctx.translate(cx, baseY);
      ctx.scale(s, s);

      // Soft radial backdrop halo anchoring the character/stage
      const haloColor =
        sceneName === 'part3' || sceneName === 'part4'
          ? 'rgba(110, 138, 158, 0.14)'
          : sceneName === 'part6' || sceneName === 'ending'
            ? 'rgba(224, 178, 132, 0.22)'
            : 'rgba(222, 206, 184, 0.34)';
      ctx.fillStyle = haloColor;
      ctx.beginPath();
      ctx.arc(0, 6, 108, Math.PI, 0);
      ctx.lineTo(108, 92);
      ctx.lineTo(-108, 92);
      ctx.closePath();
      ctx.fill();

      // --- SCENE & CHARACTER POSES ---
      if (poseName === 'holding_letter' || sceneName === 'cover') {
        // Botanical sprigs gently framing left & right
        [-94, 94].forEach((sx, idx) => {
          ctx.save();
          ctx.translate(sx, 68);
          ctx.rotate((idx === 0 ? 1 : -1) * (0.08 + (reduced ? 0 : Math.sin(t * 1.1 + idx) * 0.05)));
          ctx.strokeStyle = blue;
          ctx.lineWidth = 1.4;
          sketchLine(ctx, 0, 0, idx === 0 ? -8 : 8, -62, frame, 200 + idx * 10, 1.0, reduced);
          ctx.fillStyle = 'rgba(110, 138, 158, 0.48)';
          ctx.beginPath();
          ctx.ellipse(idx === 0 ? -12 : 12, -26, 7.5, 3, idx === 0 ? -0.45 : 0.45, 0, Math.PI * 2);
          ctx.ellipse(idx === 0 ? 2 : -2, -42, 7.5, 3, idx === 0 ? 0.45 : -0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Cozy sweater torso
        ctx.fillStyle = '#D9C8B4';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-42, 78);
        ctx.quadraticCurveTo(-40, 22 + breath * 0.5, -18, 12 + breath * 0.5);
        ctx.lineTo(18, 12 + breath * 0.5);
        ctx.quadraticCurveTo(40, 22 + breath * 0.5, 42, 78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Collar
        ctx.fillStyle = cream;
        ctx.beginPath();
        ctx.arc(0, 13 + breath * 0.5, 11, 0, Math.PI);
        ctx.fill();
        ctx.stroke();

        // Character head (gentle welcoming smile)
        drawEditorialHead(ctx, 0, -14 + breath, {
          expression: 'soft_smile',
          tilt: reduced ? 0 : Math.sin(t * 0.9) * 0.035,
          t,
          frame,
          reduced,
          seed: 210,
        });

        // Envelope held softly at chest with peeking glowing letter
        const envY = 30 + breath * 0.6;
        const letterRise = reduced ? 0 : Math.sin(t * 1.6) * 3.5;
        sketchRect(ctx, -26, envY - 14 + letterRise, 52, 30, frame, 215, '#FFFFFF', ink, 1.2, 4, reduced);
        ctx.strokeStyle = blue;
        ctx.lineWidth = 1.3;
        sketchLine(ctx, -16, envY - 4 + letterRise, 14, envY - 4 + letterRise, frame, 217, 0.6, reduced);
        sketchRect(ctx, -34, envY, 68, 40, frame, 220, cream, ink, 1.5, 6, reduced);
        ctx.strokeStyle = ink;
        sketchLine(ctx, -32, envY + 2, 0, envY + 23, frame, 222, 0.7, reduced);
        sketchLine(ctx, 32, envY + 2, 0, envY + 23, frame, 223, 0.7, reduced);
        drawHeart(ctx, 0, envY + 22, 0.95, blue);

        // Soft hands holding envelope edges
        sketchCircle(ctx, -35, envY + 22, 6.5, frame, 225, '#FBF5EC', ink, 1.4, reduced);
        sketchCircle(ctx, 35, envY + 22, 6.5, frame, 226, '#FBF5EC', ink, 1.4, reduced);
      } else if (poseName === 'opening_journal' || sceneName === 'part1') {
        // Warm tabletop & open journal with animated writing + gentle character peering above
        drawEditorialHead(ctx, -12, -32 + breath * 0.8, {
          expression: 'calm',
          tilt: 0.08,
          t,
          frame,
          reduced,
          seed: 300,
        });
        // Shoulders behind desk
        ctx.fillStyle = '#C9D6DF';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-54, 18);
        ctx.quadraticCurveTo(-48, -10 + breath * 0.5, -12, -8 + breath * 0.5);
        ctx.quadraticCurveTo(26, -10 + breath * 0.5, 32, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Open diary book on foreground desk
        sketchRect(ctx, -84, 6, 168, 72, frame, 310, cream, ink, 1.6, 8, reduced);
        ctx.strokeStyle = '#DFD3C3';
        ctx.lineWidth = 1.6;
        sketchLine(ctx, 0, 6, 0, 78, frame, 312, 0.6, reduced);

        // Left page faint notes
        ctx.strokeStyle = '#C9B9A6';
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 4; i++) {
          sketchLine(ctx, -70, 22 + i * 13, -14, 22 + i * 13, frame, 315 + i, 0.6, reduced);
        }

        // Right page live writing stroke + gliding fountain pen
        const prog = reduced ? 2.6 : (t * 0.48) % 3;
        const activeRow = Math.floor(prog);
        const rowFrac = prog - activeRow;
        ctx.strokeStyle = blue;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const ly = 22 + i * 14;
          if (i < activeRow) {
            sketchLine(ctx, 14, ly, 68, ly, frame, 322 + i, 0.6, reduced);
          } else if (i === activeRow) {
            const endX = 14 + 54 * rowFrac;
            sketchLine(ctx, 14, ly, endX, ly, frame, 322 + i, 0.6, reduced);
            // Hand + pen tip
            ctx.save();
            ctx.translate(endX, ly);
            ctx.strokeStyle = '#4A3B32';
            ctx.lineWidth = 1.7;
            sketchLine(ctx, 0, 0, 26, -28, frame, 330, 0.5, reduced);
            sketchLine(ctx, 4, -2, 30, -24, frame, 331, 0.5, reduced);
            sketchCircle(ctx, 14, -14, 6.5, frame, 332, '#FBF5EC', ink, 1.3, reduced);
            ctx.restore();
          }
        }
        // Bookmark ribbon
        ctx.fillStyle = 'rgba(110, 138, 158, 0.78)';
        ctx.beginPath();
        ctx.moveTo(54, 6);
        ctx.lineTo(54, 58);
        ctx.lineTo(60, 51);
        ctx.lineTo(66, 58);
        ctx.lineTo(66, 6);
        ctx.fill();
      } else if (poseName === 'gazing_photo' || sceneName === 'part2') {
        // Warm drifting afternoon window-blind sunbeams
        ctx.save();
        ctx.fillStyle = 'rgba(255, 248, 232, 0.36)';
        const shift = reduced ? 0 : Math.sin(t * 0.6) * 12;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-130 + i * 82 + shift, -74);
          ctx.lineTo(-92 + i * 82 + shift, -74);
          ctx.lineTo(-132 + i * 82 + shift, 90);
          ctx.lineTo(-170 + i * 82 + shift, 90);
          ctx.fill();
        }
        ctx.restore();

        // Character on left gazing fondly at floating polaroid
        ctx.fillStyle = '#D5C3AE';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-90, 82);
        ctx.quadraticCurveTo(-84, 24 + breath * 0.5, -58, 16 + breath * 0.5);
        ctx.lineTo(-26, 16 + breath * 0.5);
        ctx.quadraticCurveTo(-6, 26 + breath * 0.5, -2, 82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawEditorialHead(ctx, -44, -10 + breath, {
          expression: 'wistful',
          tilt: 0.14 + (reduced ? 0 : Math.sin(t * 0.8) * 0.02),
          t,
          frame,
          reduced,
          seed: 400,
        });

        // Back vintage polaroid
        ctx.save();
        ctx.translate(68, 22);
        ctx.rotate(0.16);
        sketchRect(ctx, -30, -36, 60, 72, frame, 410, cream, '#B8A392', 1.3, 4, reduced);
        ctx.fillStyle = '#EDE4D3';
        ctx.fillRect(-24, -30, 48, 42);
        ctx.restore();

        // Front swaying polaroid held gently
        ctx.save();
        ctx.translate(28, 24 + (reduced ? 0 : Math.sin(t * 1.3) * 3.5));
        ctx.rotate(-0.08 + (reduced ? 0 : Math.sin(t * 0.9) * 0.025));
        sketchRect(ctx, -36, -42, 72, 84, frame, 415, '#FFFFFF', ink, 1.5, 5, reduced);
        ctx.fillStyle = '#E6EDF2';
        ctx.fillRect(-29, -35, 58, 48);
        // Two tiny silhouettes & sun inside memory polaroid
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-27, 4);
        ctx.quadraticCurveTo(-8, -14, 6, -3);
        ctx.quadraticCurveTo(18, 5, 27, -7);
        ctx.stroke();
        ctx.fillStyle = '#FAF6F0';
        ctx.strokeStyle = blue;
        ctx.beginPath();
        ctx.arc(14, -20, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#B8A392';
        sketchLine(ctx, -18, 27, 18, 27, frame, 418, 0.6, reduced);
        ctx.restore();
      } else if (poseName === 'train_window' || sceneName === 'part3') {
        // VichaCheewit-inspired moving twilight train/bus window + side-profile character + cassette!
        const winW = 286;
        const winH = 98;
        const winX = -winW / 2;
        const winY = -44;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, 14);
        const skyG = ctx.createLinearGradient(0, winY, 0, winY + winH);
        skyG.addColorStop(0, '#D7E3EC');
        skyG.addColorStop(1, '#EDF1F4');
        ctx.fillStyle = skyG;
        ctx.fill();
        ctx.clip();

        // Passing twilight trees & warm glowing lampposts
        for (const item of sceneryItems) {
          if (!reduced) {
            item.x -= 0.48;
            if (item.x < -50) item.x = winW + 45;
          }
          const tx = winX + item.x;
          const ty = winY + winH;
          if (item.lamp) {
            ctx.strokeStyle = 'rgba(90, 71, 59, 0.42)';
            ctx.lineWidth = 1.4;
            sketchLine(ctx, tx, ty, tx, ty - 56, frame, 502, 0.4, reduced);
            ctx.fillStyle = 'rgba(240, 198, 128, 0.55)';
            ctx.beginPath();
            ctx.arc(tx, ty - 58, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF5DF';
            ctx.beginPath();
            ctx.arc(tx, ty - 58, 3.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(110, 138, 158, 0.22)';
            ctx.strokeStyle = 'rgba(110, 138, 158, 0.45)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(tx, ty - item.h * 0.58, item.w * 0.68, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            sketchLine(ctx, tx, ty, tx, ty - item.h * 0.35, frame, 504, 0.4, reduced);
          }
        }
        ctx.restore();

        // Train window frame & subtle vibration
        const rumble = reduced ? 0 : Math.sin(t * 9) * 0.45;
        ctx.save();
        ctx.translate(0, rumble);
        sketchRect(ctx, winX, winY, winW, winH, frame, 510, null, ink, 1.7, 14, reduced);
        // Window ledge
        sketchLine(ctx, winX - 12, winY + winH + 4, winX + winW + 12, winY + winH + 4, frame, 512, 0.8, reduced);

        // Character sitting in profile by window wearing headphones
        ctx.fillStyle = '#8FA6B7';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-108, 84);
        ctx.quadraticCurveTo(-104, 24 + breath * 0.5, -76, 16 + breath * 0.5);
        ctx.lineTo(-46, 18 + breath * 0.5);
        ctx.quadraticCurveTo(-24, 34 + breath * 0.5, -22, 84);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawEditorialHead(ctx, -64, -10 + breath * 0.7, {
          expression: 'side_profile',
          facing: 1,
          tilt: 0.06,
          t,
          frame,
          reduced,
          seed: 520,
        });
        // Vintage headphone band & earcup positioned cleanly on back-left ear (away from eyes)
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-64, -12 + breath * 0.7, 21, Math.PI * 1.05, Math.PI * 1.62);
        ctx.stroke();
        ctx.fillStyle = '#D9C8B4';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(-80, -8 + breath * 0.7, 4.5, 6.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Spinning cassette resting on window ledge (right)
        const casX = 16;
        const casY = 16;
        sketchRect(ctx, casX, casY, 96, 58, frame, 530, cream, ink, 1.5, 6, reduced);
        sketchRect(ctx, casX + 12, casY + 10, 72, 24, frame, 532, '#E6EDF2', blue, 1.2, 4, reduced);
        [casX + 30, casX + 66].forEach((rx) => {
          ctx.save();
          ctx.translate(rx, casY + 22);
          ctx.rotate(reduced ? 0 : t * 1.7);
          ctx.fillStyle = cream;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = blue;
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(5, 0);
          ctx.moveTo(0, -5);
          ctx.lineTo(0, 5);
          ctx.stroke();
          ctx.restore();
        });

        // Floating musical notes
        for (const n of notes) {
          if (!reduced) n.progress = (n.progress + 0.0042) % 1;
          const nx = 64 + n.xOffset + Math.sin(n.progress * 6) * 7;
          const ny = casY - 6 - n.progress * 48;
          const na = Math.sin(n.progress * Math.PI);
          ctx.save();
          ctx.globalAlpha = alpha * na * 0.85;
          ctx.strokeStyle = blue;
          ctx.fillStyle = blue;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(nx, ny, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(nx + 2.3, ny);
          ctx.lineTo(nx + 2.3, ny - 10);
          ctx.lineTo(nx + 7.5, ny - 8);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      } else if (poseName === 'hugging_knees') {
        // Tender melancholic pose (clearly tucked knees + wrapped arms + raindrop window)
        sketchRect(
          ctx,
          -112,
          -52,
          224,
          122,
          frame,
          640,
          'rgba(216, 229, 240, 0.58)',
          'rgba(110, 138, 158, 0.36)',
          1.3,
          12,
          reduced
        );
        // Subtle rain streaks inside windowpane
        ctx.strokeStyle = 'rgba(86, 117, 140, 0.32)';
        ctx.lineWidth = 1.2;
        [-84, -46, 52, 86].forEach((rx, idx) => {
          const ry = -36 + ((t * 28 + idx * 24) % 72);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 14);
          ctx.stroke();
        });

        // Seated back & sweater torso curled gently forward
        ctx.fillStyle = '#8FA6B8';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-48, 76);
        ctx.quadraticCurveTo(-52, 22 + breath * 0.5, -24, 14 + breath * 0.5);
        ctx.quadraticCurveTo(4, 14 + breath * 0.5, 14, 42 + breath * 0.5);
        ctx.lineTo(14, 76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Drawn-up knees tucked in front (distinct warm trousers tone)
        ctx.fillStyle = '#B8A89A';
        ctx.beginPath();
        ctx.moveTo(4, 76);
        ctx.quadraticCurveTo(10, 26 + breath * 0.4, 30, 28 + breath * 0.4);
        ctx.quadraticCurveTo(48, 30 + breath * 0.4, 42, 76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cozy sweater arm wrapping around knees
        ctx.fillStyle = '#9BB0C1';
        ctx.beginPath();
        ctx.roundRect(-24, 38 + breath * 0.4, 58, 13, 6.5);
        ctx.fill();
        ctx.stroke();
        sketchCircle(ctx, 35, 44 + breath * 0.4, 5.5, frame, 643, '#FBF5EC', ink, 1.3, reduced);

        // Head resting softly over tucked knees with tender downcast expression
        drawEditorialHead(ctx, -6, 0 + breath * 0.7, {
          expression: 'sad',
          tilt: 0.14,
          t,
          frame,
          reduced,
          seed: 645,
        });

        // Soft melancholic "..." thought bubble
        const bBob = reduced ? 0 : Math.sin(t * 1.4) * 3;
        sketchRect(ctx, 44, -34 + bBob, 68, 28, frame, 648, 'rgba(250, 246, 240, 0.88)', blue, 1.3, 12, reduced);
        for (let i = 0; i < 3; i++) {
          const dl = reduced ? 0 : Math.max(0, Math.sin(t * 3.4 - i * 0.8)) * 3;
          ctx.fillStyle = blue;
          ctx.beginPath();
          ctx.arc(62 + i * 15, -20 + bBob - dl, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (poseName === 'gentle_exhale') {
        // Peaceful relieved smile with breathing warm aura rings (like VichaCheewit's children_smile!)
        for (let i = 0; i < 2; i++) {
          const ringP = reduced ? 0.5 : (t * 0.35 + i * 0.5) % 1;
          ctx.save();
          ctx.globalAlpha = alpha * (1 - ringP) * 0.34;
          ctx.strokeStyle = '#C99666';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 6, 36 + ringP * 68, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Relaxed shoulders
        ctx.fillStyle = '#E2CEB9';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-44, 80);
        ctx.quadraticCurveTo(-40, 22 + breath * 0.6, -16, 14 + breath * 0.6);
        ctx.lineTo(16, 14 + breath * 0.6);
        ctx.quadraticCurveTo(40, 22 + breath * 0.6, 44, 80);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Peaceful smiling head
        drawEditorialHead(ctx, 0, -12 + breath, {
          expression: 'peaceful',
          tilt: reduced ? 0 : Math.sin(t * 0.8) * 0.03,
          t,
          frame,
          reduced,
          seed: 660,
        });

        // Tiny drifting hearts / sparkles
        const lift = reduced ? 0 : Math.sin(t * 1.6) * 4;
        drawHeart(ctx, 48, -22 + lift, 0.85, 'rgba(184, 118, 76, 0.65)');
        drawHeart(ctx, -46, -10 - lift, 0.7, 'rgba(110, 138, 158, 0.6)');
      } else if (poseName === 'reading_chat' || sceneName === 'part4') {
        // Character reading glowing old chat bubbles + gliding paper plane
        const bob1 = reduced ? 0 : Math.sin(t * 1.4) * 3;
        const bob2 = reduced ? 0 : Math.cos(t * 1.4) * 3;

        // Character on left holding glowing phone
        ctx.fillStyle = '#9BB0C1';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-98, 82);
        ctx.quadraticCurveTo(-92, 24 + breath * 0.5, -66, 16 + breath * 0.5);
        ctx.lineTo(-34, 16 + breath * 0.5);
        ctx.quadraticCurveTo(-14, 28 + breath * 0.5, -12, 82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawEditorialHead(ctx, -52, -10 + breath * 0.8, {
          expression: 'wistful',
          tilt: 0.13,
          t,
          frame,
          reduced,
          seed: 600,
        });

        // Soft screen glow + phone
        const phoneGlow = ctx.createRadialGradient(-20, 32, 2, -20, 32, 34);
        phoneGlow.addColorStop(0, 'rgba(255, 246, 224, 0.65)');
        phoneGlow.addColorStop(1, 'rgba(255, 246, 224, 0)');
        ctx.fillStyle = phoneGlow;
        ctx.beginPath();
        ctx.arc(-20, 32, 34, 0, Math.PI * 2);
        ctx.fill();
        sketchRect(ctx, -28, 22, 16, 26, frame, 604, '#FFFFFF', ink, 1.4, 3, reduced);

        // Floating chat bubbles on right
        sketchRect(ctx, 2, -32 + bob1, 98, 36, frame, 610, cream, ink, 1.4, 12, reduced);
        ctx.strokeStyle = '#B8A392';
        ctx.lineWidth = 1.4;
        sketchLine(ctx, 16, -18 + bob1, 80, -18 + bob1, frame, 612, 0.6, reduced);
        sketchLine(ctx, 16, -8 + bob1, 60, -8 + bob1, frame, 613, 0.6, reduced);

        sketchRect(ctx, 18, 14 + bob2, 98, 36, frame, 616, cream, blue, 1.5, 12, reduced);
        for (let i = 0; i < 3; i++) {
          const dl = reduced ? 0 : Math.max(0, Math.sin(t * 4 - i * 0.8)) * 3.5;
          ctx.fillStyle = blue;
          ctx.beginPath();
          ctx.arc(48 + i * 16, 32 + bob2 - dl, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gliding paper airplane
        const planeP = reduced ? 0.55 : (t * 0.14) % 1;
        const px = -190 + planeP * 380;
        const py = -52 - Math.sin(planeP * Math.PI) * 24;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-Math.cos(planeP * Math.PI) * 0.2);
        ctx.fillStyle = cream;
        ctx.strokeStyle = blue;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-9, -6);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-9, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (
        poseName === 'sunlit_window' ||
        poseName === 'looking_horizon' ||
        sceneName === 'part5'
      ) {
        // Arched sunlit afternoon window + billowing sheer curtain + gliding birds + character
        const winR = 56;
        const sillY = 56;
        const winCx = 36;

        ctx.save();
        ctx.beginPath();
        ctx.arc(winCx, sillY - 48, winR, Math.PI, 0);
        ctx.lineTo(winCx + winR, sillY);
        ctx.lineTo(winCx - winR, sillY);
        ctx.closePath();
        const winGrad = ctx.createLinearGradient(0, sillY - 104, 0, sillY);
        winGrad.addColorStop(0, '#E3EDF4');
        winGrad.addColorStop(1, '#FBF3E4');
        ctx.fillStyle = winGrad;
        ctx.fill();
        ctx.clip();

        // Warm afternoon sun
        ctx.fillStyle = 'rgba(255, 245, 224, 0.94)';
        ctx.beginPath();
        ctx.arc(winCx - 20, sillY - 66, 13 + (reduced ? 0 : Math.sin(t) * 1.2), 0, Math.PI * 2);
        ctx.fill();

        // Gliding birds
        ctx.strokeStyle = 'rgba(110, 88, 73, 0.52)';
        ctx.lineWidth = 1.35;
        for (const b of birds) {
          if (!reduced) {
            b.x += b.speed;
            b.wing += 0.085;
            if (b.x > 160) b.x = -20;
          }
          const bx = winCx - winR + b.x;
          const by = sillY - 82 + b.y * 55;
          const flap = reduced ? 0 : Math.sin(b.wing) * 3.2;
          ctx.beginPath();
          ctx.moveTo(bx - 6.5, by + flap);
          ctx.quadraticCurveTo(bx - 2, by - 3.2, bx, by);
          ctx.quadraticCurveTo(bx + 2, by - 3.2, bx + 6.5, by + flap);
          ctx.stroke();
        }
        ctx.restore();

        // Arch outline, panes & sill
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(winCx, sillY - 48, winR, Math.PI, 0);
        ctx.lineTo(winCx + winR, sillY);
        ctx.lineTo(winCx - winR, sillY);
        ctx.closePath();
        ctx.stroke();
        sketchLine(ctx, winCx, sillY - 104, winCx, sillY, frame, 701, 0.6, reduced);
        sketchLine(ctx, winCx - winR, sillY - 46, winCx + winR, sillY - 46, frame, 702, 0.6, reduced);
        sketchLine(ctx, winCx - 80, sillY, winCx + 80, sillY, frame, 703, 0.8, reduced);

        // Swaying sheer curtain
        const sway = reduced ? 0 : Math.sin(t * 1.25) * 6;
        ctx.fillStyle = 'rgba(250, 246, 240, 0.72)';
        ctx.strokeStyle = '#B8A392';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(winCx - winR, sillY - 48);
        ctx.quadraticCurveTo(winCx - winR + 20 + sway, sillY - 22, winCx - winR + 12 + sway * 1.2, sillY);
        ctx.lineTo(winCx - winR, sillY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Steaming warm teacup on right sill
        const cupX = winCx + 24;
        const cupY = sillY - 17;
        sketchRect(ctx, cupX, cupY, 22, 17, frame, 708, cream, ink, 1.3, 4, reduced);
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cupX + 22, cupY + 8.5, 4.5, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        for (let k = 0; k < 2; k++) {
          const sp = reduced ? 0.45 : (t * 0.45 + k * 0.5) % 1;
          ctx.save();
          ctx.globalAlpha = alpha * Math.sin(sp * Math.PI) * 0.7;
          ctx.strokeStyle = blue;
          ctx.lineWidth = 1.2;
          const sx = cupX + 7 + k * 8 + Math.sin(sp * 5) * 2.5;
          const sy = cupY - 4 - sp * 18;
          ctx.beginPath();
          ctx.moveTo(sx, sy + 6);
          ctx.quadraticCurveTo(sx - 2.5, sy + 2.5, sx + 1, sy);
          ctx.stroke();
          ctx.restore();
        }

        // Character standing peacefully on left of window
        ctx.fillStyle = '#DECBB6';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-104, 84);
        ctx.quadraticCurveTo(-98, 22 + breath * 0.5, -72, 14 + breath * 0.5);
        ctx.lineTo(-42, 14 + breath * 0.5);
        ctx.quadraticCurveTo(-20, 24 + breath * 0.5, -18, 84);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawEditorialHead(ctx, -58, -12 + breath, {
          expression: poseName === 'looking_horizon' ? 'side_profile' : 'soft_smile',
          facing: 1,
          tilt: poseName === 'looking_horizon' ? -0.05 : 0.04,
          t,
          frame,
          reduced,
          seed: 715,
        });
      } else if (poseName === 'writing_letter' || sceneName === 'part6') {
        // Golden hour letter sealing + character writing final words
        drawEditorialHead(ctx, 0, -28 + breath * 0.8, {
          expression: 'soft_smile',
          tilt: 0.05,
          t,
          frame,
          reduced,
          seed: 800,
        });
        ctx.fillStyle = '#D9BE9E';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-48, 28);
        ctx.quadraticCurveTo(-40, -4 + breath * 0.5, -14, -6 + breath * 0.5);
        ctx.lineTo(14, -6 + breath * 0.5);
        ctx.quadraticCurveTo(40, -4 + breath * 0.5, 48, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Foreground sealed letter with pulsing Dusty Blue wax seal
        const bob = reduced ? 0 : Math.sin(t * 1.3) * 2.5;
        sketchRect(ctx, -64, 10 + bob, 128, 68, frame, 810, cream, ink, 1.6, 7, reduced);
        ctx.strokeStyle = ink;
        sketchLine(ctx, -62, 13 + bob, 0, 48 + bob, frame, 812, 0.8, reduced);
        sketchLine(ctx, 62, 13 + bob, 0, 48 + bob, frame, 813, 0.8, reduced);

        const sealScale = 1 + (reduced ? 0 : Math.sin(t * 2.2) * 0.06);
        ctx.save();
        ctx.translate(0, 48 + bob);
        ctx.scale(sealScale, sealScale);
        ctx.fillStyle = blue;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        drawHeart(ctx, 0, 0.5, 1.0, cream);
        ctx.restore();
      } else {
        // Ending: 'waving_goodbye' (VichaCheewit-inspired warm farewell wave + soaring paper plane!)
        // Soft sunlit arch behind character
        ctx.fillStyle = 'rgba(235, 198, 152, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 18, 76, Math.PI, 0);
        ctx.lineTo(76, 84);
        ctx.lineTo(-76, 84);
        ctx.closePath();
        ctx.fill();

        // Cozy sweater torso
        ctx.fillStyle = '#C9D6DF';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-42, 82);
        ctx.quadraticCurveTo(-38, 22 + breath * 0.5, -16, 14 + breath * 0.5);
        ctx.lineTo(16, 14 + breath * 0.5);
        ctx.quadraticCurveTo(38, 22 + breath * 0.5, 42, 82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Gently waving right arm!
        const waveAngle = reduced ? -0.15 : Math.sin(t * 3.1) * 0.22 - 0.18;
        ctx.save();
        ctx.translate(26, 26 + breath * 0.5);
        ctx.rotate(waveAngle);
        ctx.fillStyle = '#C9D6DF';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(0, -34, 14, 38, 7);
        ctx.fill();
        ctx.stroke();
        sketchCircle(ctx, 7, -38, 7, frame, 860, '#FBF5EC', ink, 1.4, reduced);
        ctx.restore();

        // Warm smiling head
        drawEditorialHead(ctx, 0, -12 + breath, {
          expression: 'happy',
          tilt: reduced ? 0 : Math.sin(t * 1.1) * 0.04,
          t,
          frame,
          reduced,
          seed: 850,
        });

        // Soaring paper airplane & dashed memory trail
        const pProg = reduced ? 0.65 : (t * 0.16) % 1;
        const px = -140 + pProg * 280;
        const py = -52 - Math.sin(pProg * Math.PI) * 32;
        ctx.save();
        ctx.strokeStyle = 'rgba(110, 138, 158, 0.35)';
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-120, -48);
        ctx.quadraticCurveTo(0, -90, 120, -48);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(px, py);
        ctx.rotate(-Math.cos(pProg * Math.PI) * 0.24);
        ctx.fillStyle = cream;
        ctx.strokeStyle = blue;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-9, -6);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-9, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    // 3. Full-Card One-Shot Chapter Transitions (Promise-locked gate like VichaCheewit!)
    const drawOneShotTransition = (tr, frame) => {
      if (!tr) return;
      const p = tr.progress;
      const ease = easeInOutCubic(p);
      const peak = Math.sin(p * Math.PI); // 0 -> 1 at midpoint -> 0
      const ink = '#5A473B';
      const cream = '#FAF6F0';

      ctx.save();

      if (reduced) {
        // Gentle accessible dissolve
        ctx.fillStyle = `rgba(250, 246, 240, ${peak * 0.88})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }

      if (tr.type === 'book_open') {
        // Warm linen book cover parting smoothly from center seam
        const split = p < 0.45 ? 0 : easeInOutCubic((p - 0.45) / 0.55);
        const halfW = width * 0.52 * (1 - split);
        const alpha = p < 0.18 ? p / 0.18 : 1 - split * 0.7;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = '#EFE6D8';
        ctx.fillRect(0, 0, halfW, height);
        ctx.fillRect(width - halfW, 0, halfW, height);

        // Glowing golden seam down the center before opening
        const glowGrad = ctx.createLinearGradient(width / 2 - 48, 0, width / 2 + 48, 0);
        glowGrad.addColorStop(0, 'rgba(255, 244, 218, 0)');
        glowGrad.addColorStop(0.5, `rgba(255, 244, 218, ${peak * 0.85})`);
        glowGrad.addColorStop(1, 'rgba(255, 244, 218, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(width / 2 - 48, 0, 96, height);

        ctx.strokeStyle = `rgba(110, 88, 73, ${0.5 * peak})`;
        ctx.lineWidth = 2;
        sketchLine(ctx, halfW, 12, halfW, height - 12, frame, 901, 1.5, reduced);
        sketchLine(ctx, width - halfW, 12, width - halfW, height - 12, frame, 902, 1.5, reduced);
      } else if (tr.type === 'door_open') {
        // VichaCheewit-inspired doorway swinging open with expanding warm light
        const veilAlpha = peak * 0.92;
        ctx.fillStyle = `rgba(62, 54, 48, ${veilAlpha * 0.42})`;
        ctx.fillRect(0, 0, width, height);

        const doorW = Math.min(width * 0.56, 230);
        const doorH = Math.min(height * 0.58, 410);
        const dx = (width - doorW) / 2;
        const dy = (height - doorH) / 2;

        // Warm glowing light expanding from inside doorway
        const rad = ctx.createRadialGradient(width / 2, height / 2, 12, width / 2, height / 2, width * (0.35 + ease * 0.95));
        rad.addColorStop(0, `rgba(252, 232, 200, ${peak * 0.95})`);
        rad.addColorStop(0.65, `rgba(232, 218, 204, ${peak * 0.72})`);
        rad.addColorStop(1, 'rgba(232, 218, 204, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);

        // Swinging hand-drawn door panel
        const swingScale = Math.max(0.05, 1 - ease * 1.15);
        ctx.save();
        ctx.globalAlpha = peak * 0.9;
        ctx.translate(dx, dy);
        ctx.scale(swingScale, 1);
        sketchRect(ctx, 0, 0, doorW, doorH, frame, 910, '#F3E7D7', ink, 2, 8, reduced);
        sketchCircle(ctx, doorW - 24, doorH * 0.52, 5, frame, 912, '#B8895E', ink, 1.4, reduced);
        ctx.restore();
      } else if (tr.type === 'rain_curtain') {
        // Diagonal watercolor twilight mist sweep with delicate rain lines
        const sweep = ease * (width + height * 0.6);
        const grad = ctx.createLinearGradient(width - sweep, 0, width - sweep + 260, height * 0.5);
        grad.addColorStop(0, 'rgba(233, 239, 244, 0)');
        grad.addColorStop(0.5, `rgba(216, 228, 238, ${0.94 * peak})`);
        grad.addColorStop(1, 'rgba(233, 239, 244, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = `rgba(110, 138, 158, ${0.42 * peak})`;
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 16; i++) {
          const rx = ((i * 39 + p * 180) % (width + 60)) - 30;
          const ry = ((i * 67 + p * 360) % (height + 40)) - 20;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 8, ry + 26);
          ctx.stroke();
        }
      } else if (tr.type === 'sunlight_part') {
        // Sheer curtains parting + warm morning golden sunbeams
        const part = p < 0.42 ? 0 : easeInOutCubic((p - 0.42) / 0.58);
        const curW = width * 0.54 * (1 - part);
        ctx.fillStyle = `rgba(250, 246, 240, ${0.92 * peak})`;
        ctx.fillRect(0, 0, curW, height);
        ctx.fillRect(width - curW, 0, curW, height);

        const sunG = ctx.createRadialGradient(width / 2, height * 0.35, 10, width / 2, height * 0.35, width * 0.9);
        sunG.addColorStop(0, `rgba(255, 242, 212, ${0.88 * peak})`);
        sunG.addColorStop(1, 'rgba(255, 242, 212, 0)');
        ctx.fillStyle = sunG;
        ctx.fillRect(0, 0, width, height);
      } else if (tr.type === 'letter_unfold') {
        // Horizontal folded letter flaps unfolding from center crease
        const openAmt = p < 0.45 ? 0 : easeInOutCubic((p - 0.45) / 0.55);
        const flapH = height * 0.52 * (1 - openAmt);
        ctx.fillStyle = `rgba(247, 238, 224, ${0.94 * peak})`;
        ctx.fillRect(0, 0, width, flapH);
        ctx.fillRect(0, height - flapH, width, flapH);
        ctx.strokeStyle = `rgba(110, 88, 73, ${0.52 * peak})`;
        ctx.lineWidth = 1.8;
        sketchLine(ctx, 16, flapH, width - 16, flapH, frame, 930, 1.4, reduced);
        sketchLine(ctx, 16, height - flapH, width - 16, height - flapH, frame, 931, 1.4, reduced);
      } else if (tr.type === 'book_close') {
        // VichaCheewit-inspired closing book & wax seal stamp!
        const coverAlpha = peak * 0.96;
        ctx.fillStyle = `rgba(244, 235, 222, ${coverAlpha})`;
        ctx.fillRect(0, 0, width, height);

        // Drawn closing envelope diagonals
        ctx.strokeStyle = `rgba(90, 71, 59, ${peak * 0.45})`;
        ctx.lineWidth = 1.6;
        sketchLine(ctx, 24, height * 0.25, width / 2, height * 0.52, frame, 940, 1.2, reduced);
        sketchLine(ctx, width - 24, height * 0.25, width / 2, height * 0.52, frame, 941, 1.2, reduced);

        // Wax seal gentle stamp at midpoint
        const stampScale = p < 0.45 ? 1.5 - p : 1 + (p - 0.45) * 0.12;
        ctx.save();
        ctx.globalAlpha = peak;
        ctx.translate(width / 2, height * 0.52);
        ctx.scale(stampScale, stampScale);
        ctx.fillStyle = '#6E8A9E';
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        drawHeart(ctx, 0, 1, 2.0, cream);
        ctx.restore();
      } else {
        // 'page_flip': Full-card curved hand-drawn page curl sweep right -> left!
        const sweepX = width * (1.15 - ease * 1.3);
        const curlW = Math.min(width * 0.48, 190);

        // Cast shadow trailing left of page edge
        const shadowG = ctx.createLinearGradient(sweepX - 58, 0, sweepX, 0);
        shadowG.addColorStop(0, 'rgba(64, 49, 40, 0)');
        shadowG.addColorStop(1, `rgba(64, 49, 40, ${0.2 * peak})`);
        ctx.fillStyle = shadowG;
        ctx.fillRect(sweepX - 58, 0, 58, height);

        // Turning cream sheet highlight
        const pageG = ctx.createLinearGradient(sweepX, 0, sweepX + curlW, 0);
        pageG.addColorStop(0, `rgba(250, 246, 240, ${0.96 * peak})`);
        pageG.addColorStop(0.55, `rgba(241, 231, 216, ${0.9 * peak})`);
        pageG.addColorStop(1, 'rgba(250, 246, 240, 0)');
        ctx.fillStyle = pageG;
        ctx.fillRect(sweepX, 0, curlW, height);

        // Hand-drawn charcoal curved crease edge
        ctx.strokeStyle = `rgba(94, 75, 62, ${0.58 * peak})`;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(sweepX + 8, 8);
        ctx.quadraticCurveTo(sweepX - 14 * peak, height / 2, sweepX + 8, height - 8);
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawLoop = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      t += dt;

      const st = stateRef.current;
      const sketchFrame = reduced ? 0 : Math.floor(t * 2.2);

      // Smoothly interpolate atmospheric palette colors (slow, dreamy mood wash)
      const targetPal = PAPER_MOOD_THEMES[st.mood] || PAPER_MOOD_THEMES.warm;
      const colorRate = Math.min(1, dt * 1.1);
      st.topRgb = lerpRgb(st.topRgb, targetPal.topWash, colorRate);
      st.botRgb = lerpRgb(st.botRgb, targetPal.botWash, colorRate);
      st.inkRgb = lerpRgb(st.inkRgb, targetPal.frameInk, colorRate);
      st.moteRgb = lerpRgb(st.moteRgb, targetPal.moteInk, colorRate);

      if (st.crossfade < 1) {
        st.crossfade = Math.min(1, st.crossfade + dt * 0.62); // ~1.6s gentle pose/scene crossfade
      }
      st.artOpacity += (st.targetArtOpacity - st.artOpacity) * Math.min(1, dt * 2.0);
      st.artLift += (st.targetArtLift - st.artLift) * Math.min(1, dt * 2.0);

      ctx.clearRect(0, 0, width, height);

      // 1. Watercolor mood washes + sketchy pencil frame
      drawAtmosphere(st, sketchFrame);

      // 2. Floating memory motes & petals
      const [mr, mg, mb] = st.moteRgb;
      for (const p of motes) {
        if (!reduced) {
          p.x += p.vx + Math.sin(t + p.phase) * 0.16;
          p.y += p.vy;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }
        const pulse = p.alpha * (0.65 + 0.35 * Math.sin(t * 1.5 + p.phase));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = `rgba(${mr}, ${mg}, ${mb}, ${pulse})`;
        if (p.petal) {
          ctx.rotate((reduced ? 0 : t * 0.4) + p.phase);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.65, p.r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2b. Soft nostalgic rain streaks in rainy mood
      if (st.mood === 'rainy') {
        ctx.strokeStyle = 'rgba(98, 128, 152, 0.18)';
        ctx.lineWidth = 1.05;
        for (const r of raindrops) {
          if (!reduced) {
            r.y += r.speed * 0.68;
            r.x -= r.speed * 0.16;
            if (r.y > height + 20) {
              r.y = -20;
              r.x = Math.random() * (width + 60);
            }
          }
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - 4, r.y + r.len);
          ctx.stroke();
        }
      }

      // 3. Crossfading lower-stage living scenes + expressive character poses
      if (st.prevTheme && st.crossfade < 1) {
        drawSceneAndCharacter(
          st.prevTheme,
          st.prevPose,
          (1 - st.crossfade) * st.artOpacity,
          sketchFrame,
          st.artLift
        );
      }
      drawSceneAndCharacter(
        st.currentTheme,
        st.currentPose,
        st.crossfade * st.artOpacity,
        sketchFrame,
        st.artLift
      );

      // 4. One-Shot Full-Card Chapter Transition (with midpoint swap & completion callbacks)
      if (st.activeTransition) {
        const tr = st.activeTransition;
        const speed = reduced ? 1.8 : 0.56; // ~1.8s unhurried poetic sweep, ~0.55s reduced
        tr.progress = Math.min(1, tr.progress + dt * speed);

        if (!tr.midpointFired && tr.progress >= 0.48) {
          tr.midpointFired = true;
          callbacksRef.current.onTransitionMidpoint?.(tr.id);
        }

        drawOneShotTransition(tr, sketchFrame);

        if (tr.progress >= 1) {
          const doneId = tr.id;
          st.activeTransition = null;
          callbacksRef.current.onTransitionComplete?.(doneId);
        }
      }

      animId = requestAnimationFrame(drawLoop);
    };

    animId = requestAnimationFrame(drawLoop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      reducedMotionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
