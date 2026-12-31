import { useCallback, useEffect, useState } from "react";
import styles from "../../styles/ChristmasPopup.module.css";

const SEEN_KEY_PREFIX = "bookstore-christmas-popup-seen";

export default function ChristmasPopup() {
  const [isOpen, setIsOpen] = useState(false);

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(`${SEEN_KEY_PREFIX}-${new Date().getFullYear()}`, "yes");
    } catch {
      // Keep the popup dismissible when browser storage is unavailable.
    }
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const now = new Date();
    // December 31 belongs to the New Year popup.
    if (now.getMonth() !== 11 || now.getDate() === 31) return;
    try {
      const seenKey = `${SEEN_KEY_PREFIX}-${now.getFullYear()}`;
      if (window.localStorage.getItem(seenKey) !== "yes") setIsOpen(true);
    } catch {
      setIsOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, dismiss]);

  if (!isOpen) return null;

  return (
    <div className={styles.backdrop} onMouseDown={dismiss}>
      <section
        className={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby="holiday-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className={styles.close} type="button" onClick={dismiss} aria-label="Close holiday message">×</button>
        <div className={styles.treeScene} aria-hidden="true">
          <span className={`${styles.snow} ${styles.snowOne}`}>✦</span>
          <span className={`${styles.snow} ${styles.snowTwo}`}>✧</span>
          <span className={`${styles.snow} ${styles.snowThree}`}>✦</span>
          <span className={`${styles.snow} ${styles.snowFour}`}>✧</span>
          <div className={styles.treeGroup}>
            <div className={styles.tree}>
              <span className={styles.star} />
              <span className={`${styles.branch} ${styles.branchTop}`} />
              <span className={`${styles.branch} ${styles.branchMiddle}`} />
              <span className={`${styles.branch} ${styles.branchBottom}`} />
              <svg className={`${styles.garland} ${styles.garlandBack}`} viewBox="0 0 225 250" aria-hidden="true">
                <path d="M105 28 C176 57 174 78 111 91" />
                <path d="M124 139 C191 154 170 174 94 188" />
              </svg>
              <svg className={`${styles.garland} ${styles.garlandFront}`} viewBox="0 0 225 250" aria-hidden="true">
                <path d="M111 91 C50 104 53 123 124 139" />
                <path d="M94 188 C48 197 70 220 119 236" />
              </svg>
              <span className={`${styles.light} ${styles.lightOne}`} />
              <span className={`${styles.light} ${styles.lightTwo}`} />
              <span className={`${styles.light} ${styles.lightThree}`} />
              <span className={`${styles.light} ${styles.lightFour}`} />
              <span className={`${styles.light} ${styles.lightFive}`} />
              <span className={`${styles.light} ${styles.lightSix}`} />
              <span className={`${styles.light} ${styles.lightSeven}`} />
              <span className={`${styles.light} ${styles.lightEight}`} />
              <span className={styles.trunk} />
            </div>
            <div className={styles.presentRow}>
              <span><i className={styles.presentBow} /></span>
              <span><i className={styles.presentBow} /></span>
              <span><i className={styles.presentBow} /></span>
            </div>
          </div>
        </div>
        <div className={styles.message}>
          <p className={styles.eyebrow}>A LITTLE HOLIDAY MAGIC</p>
          <h2 id="holiday-title">Make room for a little wonder.</h2>
          <p className={styles.copy}>Wishing you cozy days, bright stories, and a season full of good things to read.</p>
          <button className={styles.action} type="button" onClick={dismiss}>Explore the bookshelf <span aria-hidden="true">↗</span></button>
          <p className={styles.signature}>Happy holidays from The Bookshelf</p>
        </div>
      </section>
    </div>
  );
}
