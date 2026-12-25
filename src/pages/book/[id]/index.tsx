import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { getBooks } from "@/services/books.service";
import { IBookData } from "@/types/book";
import { GetServerSideProps } from "next";
import styles from "../../../styles/BookPage.module.css";
import { formatDate } from "@/utils/date.format.utils";
import Link from "next/link";

type BookDetailsPageProps = {
  book?: IBookData | null;
};

export default function BookDetailsPage({ book }: BookDetailsPageProps) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!book) return;
    try {
      const ids = JSON.parse(window.localStorage.getItem("bookstore-saved-books") || "[]");
      setSaved(Array.isArray(ids) && ids.includes(book.id));
    } catch {
      setSaved(false);
    }
  }, [book]);

  const toggleSaved = () => {
    if (!book) return;
    let ids: number[] = [];
    try {
      const stored = JSON.parse(window.localStorage.getItem("bookstore-saved-books") || "[]");
      ids = Array.isArray(stored) ? stored.filter((id): id is number => typeof id === "number") : [];
    } catch {
      ids = [];
    }
    const isSaved = ids.includes(book.id);
    const next = isSaved ? ids.filter((id) => id !== book.id) : [...ids, book.id];
    window.localStorage.setItem("bookstore-saved-books", JSON.stringify(next));
    setSaved(!isSaved);
  };

  const copyIsbn = async () => {
    if (!book?.isbn || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(book.isbn);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Layout>
      <Link href="/book" className={styles.backLink}><span aria-hidden="true">←</span> All books</Link>
      {book ? <>
        <div className={styles.pageIntro}><p className={styles.eyebrow}>BOOK DETAILS</p><p>Take a closer look at your next read.</p></div>
        <article className={styles.container}>
          <div className={styles.cover} aria-label={`Decorative book cover for ${book.title}`}>
            <span className={styles.coverKicker}>{book.genre || "A GOOD READ"}</span>
            <span className={styles.coverTitle}>{book.title}</span>
            <span className={styles.coverAuthor}>{book.author}</span>
            <span className={styles.coverMark} aria-hidden="true">✳</span>
            <span className={styles.coverPublisher}>{book.publisher}</span>
          </div>
          <div className={styles.content}>
            <div className={styles.titleRow}>
              <div><span className={styles.genre}>{book.genre || "From the collection"}</span><h1>{book.title}</h1><h2>by {book.author}</h2></div>
              <button type="button" className={`${styles.saveButton} ${saved ? styles.isSaved : ""}`} onClick={toggleSaved} aria-pressed={saved}>{saved ? "♥ Saved" : "♡ Save book"}</button>
            </div>
            <p className={styles.description}>{book.description || "No description is available for this title yet."}</p>
            <div className={styles.rule} />
            <h3 className={styles.detailsHeading}>About this edition</h3>
            <dl className={styles.metadata}>
              <div><dt>Genre</dt><dd>{book.genre || "Not listed"}</dd></div>
              <div><dt>Publisher</dt><dd>{book.publisher || "Not listed"}</dd></div>
              <div><dt>Published</dt><dd>{book.published ? formatDate(new Date(book.published)) : "Not listed"}</dd></div>
              <div><dt>ISBN</dt><dd>{book.isbn || "Not listed"}{book.isbn && <button type="button" className={styles.copyButton} onClick={copyIsbn}>{copied ? "Copied" : "Copy"}</button>}</dd></div>
            </dl>
          </div>
        </article>
      </> : <div className={styles.notFound}><h1>We couldn’t find that book</h1><p>It may have been removed from the collection.</p><Link href="/book" className={styles.primaryLink}>Browse all books</Link></div>}
    </Layout>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { id } = context.params!;
  const response = await getBooks();
  const book = response.data.find((item) => item.id === Number(id));

  return { props: { book: book || null } };
};
