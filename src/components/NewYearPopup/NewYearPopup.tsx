import { useCallback, useEffect, useRef, useState } from "react";
import Fireworks from "./Fireworks";
import styles from "../../styles/NewYearPopup.module.css";

const SEEN_KEY_PREFIX = "bookstore-new-year-popup-seen";
const COUNTDOWN_SECONDS = 5;
const COUNTDOWN_MS = COUNTDOWN_SECONDS * 1000;
const LAST_DAY_SHOWN = 7;

// Seeded, so the scatter looks random but is the same on every render.
const STARS = (() => {
  let seed = 2027;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 110 }, () => ({
    x: `${(random() * 100).toFixed(2)}%`,
    y: `${(random() ** 1.4 * 78).toFixed(2)}%`,
    radius: (0.4 + random() ** 3 * 1.1).toFixed(2),
    opacity: (0.25 + random() * 0.6).toFixed(2),
  }));
})();

function hasSeen(year: number) {
  try {
    return window.localStorage.getItem(`${SEEN_KEY_PREFIX}-${year}`) === "yes";
  } catch {
    return false;
  }
}

export default function NewYearPopup() {
  // The moment the countdown reaches zero, and the year it welcomes.
  const [celebration, setCelebration] = useState<{ endsAt: number; year: number; isPreview?: boolean } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const dialogRef = useRef<HTMLElement>(null);

  const dismiss = useCallback(() => {
    if (!celebration) return;
    try {
      // A preview must not hide the real popup later.
      if (!celebration.isPreview) window.localStorage.setItem(`${SEEN_KEY_PREFIX}-${celebration.year}`, "yes");
    } catch {
      // Keep the popup dismissible when browser storage is unavailable.
    }
    setCelebration(null);
  }, [celebration]);

  useEffect(() => {
    const now = new Date();
    const isNewYearsEve = now.getMonth() === 11 && now.getDate() === 31;
    const isNewYear = now.getMonth() === 0 && now.getDate() <= LAST_DAY_SHOWN;
    const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

    // Open /book?newyear=preview to see the popup on any date.
    const isPreview = new URLSearchParams(window.location.search).get("newyear") === "preview";
    if (isPreview || (isNewYear && !hasSeen(year))) {
      setCelebration({ endsAt: Date.now() + COUNTDOWN_MS, year, isPreview });
      return;
    }

    // On New Year's Eve, wait so the countdown lands exactly on local midnight.
    if (isNewYearsEve && !hasSeen(year)) {
      const midnight = new Date(year, 0, 1).getTime();
      const timer = setTimeout(
        () => setCelebration({ endsAt: midnight, year }),
        Math.max(0, midnight - COUNTDOWN_MS - Date.now()),
      );
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!celebration) return;
    let timer: ReturnType<typeof setTimeout>;
    // Read the clock on every tick so a slow or sleeping tab cannot drift.
    const tick = () => {
      const remaining = celebration.endsAt - Date.now();
      const seconds = Math.min(COUNTDOWN_SECONDS, Math.max(0, Math.ceil(remaining / 1000)));
      setSecondsLeft(seconds);
      if (seconds > 0) timer = setTimeout(tick, Math.max(20, remaining - (seconds - 1) * 1000));
    };
    tick();
    dialogRef.current?.focus();
    return () => clearTimeout(timer);
  }, [celebration]);

  if (!celebration) return null;

  const isCounting = secondsLeft > 0;

  return (
    <section
      ref={dialogRef}
      className={styles.sky}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${celebration.year}`}
      tabIndex={-1}
    >
      <svg className={styles.stars} aria-hidden="true">
        {STARS.map((star, index) => <circle key={index} cx={star.x} cy={star.y} r={star.radius} opacity={star.opacity} />)}
      </svg>
      {!isCounting && <Fireworks className={styles.fireworks} />}
      <button className={styles.close} type="button" onClick={dismiss} aria-label="Close New Year message">×</button>

      <div className={styles.content} aria-live="assertive">
        <p className={styles.lead}>{isCounting ? "The next chapter begins in" : "Happy New Year"}</p>
        {isCounting
          ? <p key={secondsLeft} className={styles.number}>{secondsLeft}</p>
          : <h2 className={styles.year}>{celebration.year}</h2>}
        {/* Hidden, not removed, during the countdown so nothing shifts at midnight. */}
        <div className={`${styles.details} ${isCounting ? styles.waiting : ""}`}>
          <p className={styles.copy}>Here’s to a fresh first page, and a year of stories you can’t put down.</p>
          <button className={styles.action} type="button" onClick={dismiss}>Start reading</button>
        </div>
      </div>
    </section>
  );
}
