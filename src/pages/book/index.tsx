import { useEffect, useMemo, useState } from "react";
import Illustration from "@/components/Illustration";
import Layout from "@/components/Layout/Layout";
import { getBooks } from "@/services/books.service";
import { IBookResponse } from "@/types/book";
import styles from "../../styles/BooksPage.module.css";
import BookCard from "@/components/BookCard";

type BookPageProps = {
  response: IBookResponse;
};

export default function Book({ response }: BookPageProps) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [sort, setSort] = useState("title");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem("bookstore-saved-books") || "[]");
      setSavedIds(Array.isArray(stored) ? stored.filter((id): id is number => typeof id === "number") : []);
    } catch {
      setSavedIds([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem("bookstore-saved-books", JSON.stringify(savedIds));
  }, [ready, savedIds]);

  const genres = useMemo(
    () => Array.from(new Set(response.data.map((book) => book.genre).filter(Boolean))).sort(),
    [response.data]
  );
  const books = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return response.data
      .filter((book) => !needle || [book.title, book.author, book.genre, book.description].some((value) => value?.toLowerCase().includes(needle)))
      .filter((book) => genre === "all" || book.genre === genre)
      .filter((book) => !savedOnly || savedIds.includes(book.id))
      .sort((a, b) => sort === "newest"
        ? (new Date(b.published || 0).getTime() || 0) - (new Date(a.published || 0).getTime() || 0)
        : a.title.localeCompare(b.title));
  }, [response.data, query, genre, sort, savedOnly, savedIds]);

  const toggleSaved = (id: number) => setSavedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return (
    <Layout>
      <div className={styles.foreground}>
        <div className={styles.content}>
          <h1 className={styles.quote}>
            {`“There is more treasure in books than in all the pirate's loot on
            Treasure Island.”`}
          </h1>
          <h3 className={styles.by}>- Walt Disney</h3>
        </div>
        <Illustration className={styles.illustration} />
      </div>

      <section className={styles.container} aria-labelledby="library-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>YOUR NEXT CHAPTER</p><h2 className={styles.title} id="library-title">The bookshelf</h2></div>
          <p className={styles.count}>{books.length} {books.length === 1 ? "book" : "books"} to explore</p>
        </div>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author, or topic" aria-label="Search books" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </label>
          <label className={styles.selectLabel}>Genre
            <select value={genre} onChange={(event) => setGenre(event.target.value)}><option value="all">All genres</option>{genres.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </label>
          <label className={styles.selectLabel}>Sort
            <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="title">Title A–Z</option><option value="newest">Newest first</option></select>
          </label>
          <button type="button" className={`${styles.savedFilter} ${savedOnly ? styles.active : ""}`} onClick={() => setSavedOnly(!savedOnly)} aria-pressed={savedOnly}>♡ Saved <span>{savedIds.length}</span></button>
        </div>
        <div className={styles.listview}>
          {books.map((book) => (
            <BookCard key={book.id} book={book} saved={savedIds.includes(book.id)} onToggleSaved={() => toggleSaved(book.id)} />
          ))}
        </div>
        {books.length === 0 && <div className={styles.empty}><span aria-hidden="true">⌕</span><h3>No books found</h3><p>Try another search or clear your filters to see the full collection.</p><button type="button" onClick={() => { setQuery(""); setGenre("all"); setSavedOnly(false); }}>Clear filters</button></div>}
      </section>
    </Layout>
  );
}

export async function getServerSideProps() {
  const response = await getBooks();

  return {
    props: { response },
  };
}
