import { useEffect, useRef } from "react";

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string };
type Rocket = { x: number; y: number; targetY: number; vy: number };

const PALETTES = [
  ["#ffd98a", "#fff1cf"],
  ["#ff9d85", "#ffd9c7"],
  ["#8fcbee", "#e2f3ff"],
  ["#ffd98a", "#ff9d85"],
];
const GRAVITY = 70;
const DRAG = 1.9;
// Overlapping strokes, longest and faintest first, build a tapered tail:
// [seconds behind the head, width, opacity]
const TAIL = [[0.5, 0.6, 0.16], [0.32, 0.8, 0.24], [0.18, 1, 0.4], [0.07, 4, 0.13], [0.06, 1.15, 1]];
const OPENING_MS = 7000;

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

export default function Fireworks({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = 0;
    let height = 0;
    let sparks: Spark[] = [];
    let rockets: Rocket[] = [];

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = "round";
    };

    // Keep bursts beside the text on wide screens and above it on narrow ones.
    const pickSpot = () => {
      if (width < 760) return { x: between(0.15, 0.85) * width, y: between(0.1, 0.24) * height };
      const side = Math.random() < 0.5 ? between(0.08, 0.26) : between(0.74, 0.92);
      return { x: side * width, y: between(0.14, 0.5) * height };
    };

    const explode = (x: number, y: number) => {
      const palette = pick(PALETTES);
      const reach = Math.min(width, height) * between(0.42, 0.62);
      const count = width < 760 ? 110 : 190;
      for (let index = 0; index < count; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        // Square root spreads sparks evenly, like a sphere seen from the ground.
        const speed = Math.sqrt(Math.random()) * reach;
        sparks.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          life: between(1.3, 2.5),
          size: between(0.8, 2),
          color: pick(palette),
        });
      }
    };

    // Draw a line trailing `seconds` behind a moving point.
    const streak = (x: number, y: number, vx: number, vy: number, seconds: number, lineWidth: number, alpha: number) => {
      context.globalAlpha = alpha;
      context.lineWidth = lineWidth;
      context.beginPath();
      context.moveTo(x - vx * seconds, y - vy * seconds);
      context.lineTo(x, y);
      context.stroke();
    };

    const launch = () => {
      const { x, y } = pickSpot();
      rockets.push({ x, y: height + 10, targetY: y, vy: -height * between(0.75, 0.95) });
    };

    resize();
    window.addEventListener("resize", resize);
    if (width < 760) {
      explode(width * 0.3, height * 0.2);
      explode(width * 0.74, height * 0.14);
    } else {
      explode(width * 0.17, height * 0.32);
      explode(width * 0.84, height * 0.26);
    }

    const startedAt = performance.now();
    let previous = startedAt;
    let nextLaunch = startedAt + 350;
    let frame = 0;

    const draw = (now: number) => {
      const delta = Math.min((now - previous) / 1000, 0.05);
      previous = now;

      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";

      if (now >= nextLaunch) {
        launch();
        nextLaunch = now + (now - startedAt < OPENING_MS ? between(350, 800) : between(1300, 2400));
      }

      rockets = rockets.filter((rocket) => {
        rocket.y += rocket.vy * delta;
        context.strokeStyle = "#ffe7b8";
        for (const [seconds, size, alpha] of TAIL) {
          streak(rocket.x, rocket.y, 0, rocket.vy, seconds * 0.6, size * 1.3, alpha * 0.7);
        }
        if (rocket.y > rocket.targetY) return true;
        explode(rocket.x, rocket.y);
        return false;
      });

      const drag = Math.exp(-DRAG * delta);
      sparks = sparks.filter((spark) => {
        spark.age += delta;
        if (spark.age >= spark.life) return false;
        spark.vx *= drag;
        spark.vy = spark.vy * drag + GRAVITY * delta;
        spark.x += spark.vx * delta;
        spark.y += spark.vy * delta;
        const remaining = 1 - spark.age / spark.life;
        const flicker = remaining < 0.45 ? between(0.35, 1) : 1;
        context.strokeStyle = spark.color;
        const alpha = Math.min(1, remaining * 1.5) * flicker;
        for (const [seconds, size, opacity] of TAIL) {
          // Undo the drag to find where the spark was, but never before its burst.
          const behind = (Math.exp(DRAG * Math.min(seconds, spark.age)) - 1) / DRAG;
          streak(spark.x, spark.y, spark.vx, spark.vy, behind, spark.size * size, alpha * opacity);
        }
        return true;
      });

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
