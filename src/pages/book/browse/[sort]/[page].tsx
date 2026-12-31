import { useEffect, useMemo, useRef, useState } from "react";
import Illustration from "@/components/Illustration";
import Layout from "@/components/Layout/Layout";
import { getOpenLibraryBooks, OPEN_LIBRARY_SORTS } from "@/services/openLibrary.service";
import { IBookResponse } from "@/types/book";
import styles from "@/styles/BooksPage.module.css";
import BookCard from "@/components/BookCard";
import Link from "next/link";
import { GetStaticPaths, GetStaticProps } from "next";
import { useRouter } from "next/router";
import type { OpenLibrarySort } from "@/services/openLibrary.service";
import SoundWaveLoader from "@/components/SoundWaveLoader";
import ChristmasPopup from "@/components/ChristmasPopup/ChristmasPopup";
import NewYearPopup from "@/components/NewYearPopup/NewYearPopup";

type BookPageProps = {
  response: IBookResponse;
  dataSource: "open-library";
  loadError?: boolean;
  page: number;
  totalPages: number;
  initialSort: OpenLibrarySort;
};

export default function Book({ response, dataSource, loadError = false, page, totalPages, initialSort }: BookPageProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [sort, setSort] = useState<OpenLibrarySort>(initialSort);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const localLoadingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const routeLoadingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const routePending = useRef(false);
  const routeStartedAt = useRef(0);

  const beginLocalUpdate = () => {
    setIsUpdating(true);
    if (localLoadingTimer.current) clearTimeout(localLoadingTimer.current);
    localLoadingTimer.current = setTimeout(() => {
      if (!routePending.current) setIsUpdating(false);
      localLoadingTimer.current = null;
    }, 240);
  };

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

  useEffect(() => setSort(initialSort), [initialSort]);

  useEffect(() => {
    const handleRouteStart = () => {
      routePending.current = true;
      routeStartedAt.current = Date.now();
      if (localLoadingTimer.current) clearTimeout(localLoadingTimer.current);
      if (routeLoadingTimer.current) clearTimeout(routeLoadingTimer.current);
      setIsUpdating(true);
    };
    const handleRouteEnd = () => {
      routePending.current = false;
      const elapsed = Date.now() - routeStartedAt.current;
      const delay = Math.max(180 - elapsed, 0);
      routeLoadingTimer.current = setTimeout(() => setIsUpdating(false), delay);
    };
    router.events.on("routeChangeStart", handleRouteStart);
    router.events.on("routeChangeComplete", handleRouteEnd);
    router.events.on("routeChangeError", handleRouteEnd);
    return () => {
      router.events.off("routeChangeStart", handleRouteStart);
      router.events.off("routeChangeComplete", handleRouteEnd);
      router.events.off("routeChangeError", handleRouteEnd);
      if (localLoadingTimer.current) clearTimeout(localLoadingTimer.current);
      if (routeLoadingTimer.current) clearTimeout(routeLoadingTimer.current);
    };
  }, [router.events]);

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
      .sort((a, b) => sort === "new"
        ? (Number.parseInt(b.published, 10) || 0) - (Number.parseInt(a.published, 10) || 0)
        : sort === "title" ? a.title.localeCompare(b.title) : 0);
  }, [response.data, query, genre, sort, savedOnly, savedIds]);

  const changeSort = (nextSort: OpenLibrarySort) => {
    setSort(nextSort);
    const params = new URLSearchParams({ page: "1", sort: nextSort });
    void router.push(`/book?${params.toString()}#library-title`);
  };

  const collectionLabel = sort === "best-seller" ? "Best sellers"
    : sort === "new" ? "New books"
      : sort === "recommended" ? "Recommended reads"
        : sort === "title" ? "Books A–Z" : "Popular picks";

  const toggleSaved = (id: number) => setSavedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return (
    <Layout>
      <ChristmasPopup />
      <NewYearPopup />
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroContent}>
          <p className={styles.heroKicker}><span aria-hidden="true" /> THE OPEN LIBRARY COLLECTION</p>
          <h1 className={styles.heroTitle} id="hero-title">Find a story worth <em>staying for.</em></h1>
          <p className={styles.heroDescription}>Explore timeless fiction, meet your next favorite author, and save the books you want to come back to.</p>
          <a className={styles.heroCta} href="#library-title">Explore the collection <span aria-hidden="true">↘</span></a>
          <p className={styles.heroNote}>A little curiosity goes a long way.</p>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <span className={styles.heroOrb} />
          <Illustration className={styles.illustration} />
          <span className={styles.heroCaption}>Make room for a new chapter</span>
        </div>
      </section>

      <section className={styles.container} aria-labelledby="library-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>{dataSource === "open-library" ? "BOOKS FROM OPEN LIBRARY" : "YOUR NEXT CHAPTER"}</p><h2 className={styles.title} id="library-title">The bookshelf</h2></div>
          <p className={styles.count}>{collectionLabel} · {books.length} shown</p>
        </div>
        {!loadError && <div className={styles.toolbar}>
          <label className={styles.search}>
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => { beginLocalUpdate(); setQuery(event.target.value); }} placeholder="Search title, author, or topic" aria-label="Search books" />
            {query && <button type="button" onClick={() => { beginLocalUpdate(); setQuery(""); }} aria-label="Clear search">×</button>}
          </label>
          <label className={styles.selectLabel}>Genre
            <select value={genre} onChange={(event) => { beginLocalUpdate(); setGenre(event.target.value); }}><option value="all">All genres</option>{genres.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </label>
          <label className={styles.selectLabel}>Sort
            <select value={sort} onChange={(event) => changeSort(event.target.value as OpenLibrarySort)}><option value="popular">Popular</option><option value="best-seller">Best Seller</option><option value="title">Title A–Z</option><option value="new">New</option><option value="recommended">Recommended</option></select>
          </label>
          <button type="button" className={`${styles.savedFilter} ${savedOnly ? styles.active : ""}`} onClick={() => { beginLocalUpdate(); setSavedOnly(!savedOnly); }} aria-pressed={savedOnly}>♡ Saved <span>{savedIds.length}</span></button>
        </div>}
        {loadError ? <div className={styles.apiError} role="status"><span aria-hidden="true">↻</span><h3>Books are taking a little longer to load</h3><p>Open Library is temporarily unavailable. Your saved books are still safe.</p><button type="button" onClick={() => window.location.reload()}>Try again</button></div> : <div className={styles.resultsRegion} aria-busy={isUpdating}>
          <div className={styles.listview}>
            {books.map((book) => (
              <BookCard key={book.id} book={book} saved={savedIds.includes(book.id)} onToggleSaved={() => toggleSaved(book.id)} returnHref={`/book?page=${page}&sort=${sort}#library-title`} />
            ))}
          </div>
          {totalPages > 1 && <nav className={styles.pagination} aria-label="Book pages">
            {page > 1 ? <Link href={`/book?page=${page - 1}&sort=${sort}#library-title`} className={styles.pageButton}>← Previous</Link> : <span className={`${styles.pageButton} ${styles.disabled}`}>← Previous</span>}
            <span className={styles.pageStatus}>Page <strong>{page}</strong> of {totalPages}</span>
            {page < totalPages ? <Link href={`/book?page=${page + 1}&sort=${sort}#library-title`} className={styles.pageButton}>Next →</Link> : <span className={`${styles.pageButton} ${styles.disabled}`}>Next →</span>}
          </nav>}
          {books.length === 0 && <div className={styles.empty}><span aria-hidden="true">⌕</span><h3>No books found</h3><p>Try another search or clear your filters to see the full collection.</p><button type="button" onClick={() => { beginLocalUpdate(); setQuery(""); setGenre("all"); setSavedOnly(false); }}>Clear filters</button></div>}
          {isUpdating && <div className={styles.loadingOverlay} role="status" aria-live="polite"><SoundWaveLoader /><span>Loading books…</span></div>}
        </div>}
      </section>
    </Layout>
  );
}

// Visitors use /book?page=2&sort=new; next.config.mjs rewrites that to this route
// so each shelf page can be cached (ISR) instead of waiting on Open Library.
export const config = { maxDuration: 30 };

const PAGE_SIZE = 30;
const REVALIDATE_SECONDS = 60 * 60 * 24;
const FALLBACK_REVALIDATE_SECONDS = 60 * 10;

export const getStaticPaths: GetStaticPaths = () => ({
  paths: OPEN_LIBRARY_SORTS.map((sort) => ({ params: { sort, page: "1" } })),
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<BookPageProps> = async ({ params }) => {
  const initialSort = OPEN_LIBRARY_SORTS.find((item) => item === params?.sort);
  const page = Number(params?.page);
  if (!initialSort || !Number.isSafeInteger(page) || page < 1) return { notFound: true };

  try {
    const response = await getOpenLibraryBooks(PAGE_SIZE, page, initialSort);
    return {
      props: {
        response,
        dataSource: "open-library",
        page,
        totalPages: response.pagination?.totalPages ?? 1,
        initialSort,
      },
      // The fallback source ignores the requested sort, so replace it sooner.
      revalidate: response.code === "open-library" ? REVALIDATE_SECONDS : FALLBACK_REVALIDATE_SECONDS,
    };
  } catch (error) {
    // At runtime, throwing makes Next keep serving the last good copy of the page.
    // A build must not fail because Open Library is down, so retry soon instead.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    return {
      props: {
        response: { total: 0, status: "unavailable", code: "open-library", data: [] },
        dataSource: "open-library",
        loadError: true,
        page,
        totalPages: 1,
        initialSort,
      },
      revalidate: 10,
    };
  }
};
