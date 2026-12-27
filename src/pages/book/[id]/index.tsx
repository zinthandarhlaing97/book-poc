import { useEffect, useRef, useState } from "react";
import Layout from "@/components/Layout";
import { getBooks } from "@/services/books.service";
import { findOpenLibraryBook, getOpenLibraryBookDetails } from "@/services/openLibrary.service";
import { IBookData } from "@/types/book";
import { GetServerSideProps } from "next";
import styles from "../../../styles/BookPage.module.css";
import { formatDate } from "@/utils/date.format.utils";
import Link from "next/link";
import BookCard from "@/components/BookCard";
import Image from "next/image";

type BookDetailsPageProps = {
  book?: IBookData | null;
  openLibrary?: { url: string; coverUrl: string | null } | null;
  recommendations?: IBookData[];
  returnHref?: string;
  currentHref?: string;
};

export default function BookDetailsPage({ book, openLibrary, recommendations = [], returnHref = "/book#library-title", currentHref = "/book" }: BookDetailsPageProps) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [descriptionCanExpand, setDescriptionCanExpand] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const returnsToBook = /^\/book\/[^/?#]+/.test(returnHref);
  const openLibraryUrl = book?.openLibraryUrl || openLibrary?.url || (book
    ? `https://openlibrary.org/search?q=${encodeURIComponent(`${book.title} ${book.author}`)}`
    : null);

  useEffect(() => {
    if (!book) return;
    try {
      const ids = JSON.parse(window.localStorage.getItem("bookstore-saved-books") || "[]");
      setSaved(Array.isArray(ids) && ids.includes(book.id));
    } catch {
      setSaved(false);
    }
  }, [book]);

  useEffect(() => {
    const description = descriptionRef.current;
    if (!description) return;
    const measure = () => {
      if (!descriptionExpanded) setDescriptionCanExpand(description.scrollHeight > description.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(description);
    return () => observer.disconnect();
  }, [book?.description, descriptionExpanded]);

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
      <Link href={returnHref} className={styles.backLink}><span aria-hidden="true">←</span> {returnsToBook ? "Back to previous book" : "All books"}</Link>
      {book ? <>
        <div className={styles.pageIntro}><p className={styles.eyebrow}>BOOK DETAILS</p><p>Take a closer look at your next read.</p></div>
        <article className={styles.container}>
          <div className={styles.cover} aria-label={`Decorative book cover for ${book.title}`}>
            {(openLibrary?.coverUrl || book.image) && !coverFailed ? <Image className={styles.apiCover} src={openLibrary?.coverUrl || book.image} fill sizes="(max-width: 600px) 90vw, (max-width: 1100px) 45vw, 32vw" alt="" aria-hidden="true" onError={() => setCoverFailed(true)} /> : <>
              <span className={styles.coverKicker}>{book.genre || "A GOOD READ"}</span>
              <span className={styles.coverTitle}>{book.title}</span>
              <span className={styles.coverAuthor}>{book.author}</span>
              <span className={styles.coverMark} aria-hidden="true">✳</span>
              <span className={styles.coverPublisher}>{book.publisher}</span>
            </>}
          </div>
          <div className={styles.content}>
            <div className={styles.titleRow}>
              <div><span className={styles.genre}>{book.genre || "From the collection"}</span><h1>{book.title}</h1><h2>by {book.author}</h2></div>
              <button type="button" className={`${styles.saveButton} ${saved ? styles.isSaved : ""}`} onClick={toggleSaved} aria-pressed={saved}>{saved ? "♥ Saved" : "♡ Save book"}</button>
            </div>
            <p ref={descriptionRef} className={`${styles.description} ${descriptionExpanded ? styles.descriptionExpanded : styles.descriptionCollapsed}`}>
              {book.description || "No description is available for this title yet."}
            </p>
            {descriptionCanExpand && <button type="button" className={styles.descriptionToggle} aria-expanded={descriptionExpanded} onClick={() => setDescriptionExpanded((expanded) => !expanded)}>{descriptionExpanded ? "See less" : "See more"}</button>}
            <div className={styles.rule} />
            <h3 className={styles.detailsHeading}>About this edition</h3>
            <dl className={styles.metadata}>
              <div><dt>Genre</dt><dd>{book.genre || "Not listed"}</dd></div>
              <div><dt>Publisher</dt><dd>{book.publisher || "Not listed"}</dd></div>
              <div><dt>Published</dt><dd>{book.published ? formatDate(new Date(book.published)) : "Not listed"}</dd></div>
              <div><dt>ISBN</dt><dd>{book.isbn || "Not listed"}{book.isbn && <button type="button" className={styles.copyButton} onClick={copyIsbn}>{copied ? "Copied" : "Copy"}</button>}</dd></div>
            </dl>
            {openLibraryUrl && <a className={styles.externalLink} href={openLibraryUrl} target="_blank" rel="noopener noreferrer">{book.openLibraryUrl || openLibrary?.url ? "View this edition on Open Library" : "Search this book on Open Library"} <span aria-hidden="true">↗</span></a>}
          </div>
        </article>
        {recommendations.length > 0 && <section className={styles.recommendations} aria-labelledby="recommendations-title">
          <div className={styles.recommendationsHeading}><div><p className={styles.eyebrow}>KEEP EXPLORING</p><h2 id="recommendations-title">You might also enjoy</h2></div><span>Picked from related Open Library subjects</span></div>
          <div className={styles.recommendationGrid}>
            {recommendations.map((recommendedBook) => <BookCard key={recommendedBook.id} book={recommendedBook} variant="recommendation" returnHref={currentHref} />)}
          </div>
        </section>}
      </> : <div className={styles.notFound}><h1>We couldn’t find that book</h1><p>It may have been removed from the collection.</p><Link href="/book" className={styles.primaryLink}>Browse all books</Link></div>}
    </Layout>
  );
}

export const config = { maxDuration: 30 };

export const getServerSideProps: GetServerSideProps = async (context) => {
  const id = String(context.params?.id || "");
  const requestedReturnHref = typeof context.query.from === "string" ? context.query.from : "";
  const returnHref = requestedReturnHref.startsWith("/book") && !requestedReturnHref.startsWith("//")
    ? requestedReturnHref
    : "/book#library-title";
  const currentHref = context.resolvedUrl || `/book/${encodeURIComponent(id)}`;
  if (id.startsWith("OL")) {
    try {
      const details = await getOpenLibraryBookDetails(id, 3);
      const apiBook = details?.book;
      const recommendations = details?.recommendations ?? [];
      const queryValue = (key: string) => {
        const value = context.query[key];
        return typeof value === "string" ? value : "";
      };
      const book = apiBook ? {
        ...apiBook,
        title: queryValue("title") || apiBook.title,
        author: queryValue("author") || apiBook.author,
        genre: queryValue("genre") || apiBook.genre,
        publisher: queryValue("publisher") || apiBook.publisher,
        published: queryValue("published") || apiBook.published,
        isbn: queryValue("isbn") || apiBook.isbn,
      } : null;
      if (book) {
        // Nothing here is user-specific, so let the CDN reuse it between visitors.
        context.res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      }
      return { props: { book, openLibrary: null, recommendations, returnHref, currentHref } };
    } catch {
      return { props: { book: null, openLibrary: null, recommendations: [], returnHref, currentHref } };
    }
  }

  const response = await getBooks();
  const book = response.data.find((item) => item.id === Number(id));
  const openLibrary = book?.isbn ? await findOpenLibraryBook(book.isbn) : null;

  return { props: { book: book || null, openLibrary, recommendations: [], returnHref, currentHref } };
};
