import React from "react";
import Link from "next/link";

import styles from "../../styles/Layout.module.css";

const Layout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className={styles.main}>
      <div style={{ width: "100%" }}>
        <div className={styles.grid}>
          <div className={styles.gradient}>
            <main id="main-editor" className={styles.content}>
              {children}
            </main>
            <footer className={styles.footer}>
              <Link className={styles.footerBrand} href="/book" aria-label="The Bookshelf home">
                <span className={styles.footerMark} aria-hidden="true">✳</span>
                <span>The Bookshelf</span>
              </Link>
              <p>Book data from <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library <span aria-hidden="true">↗</span></a></p>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Layout;
