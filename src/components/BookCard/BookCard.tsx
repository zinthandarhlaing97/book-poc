import { IBookData } from "@/types/book";
import { formatDate } from "@/utils/date.format.utils";
import { FC, useState } from "react";
import styles from "../../styles/BookCard.module.css";
import Link from "next/link";
import Image from "next/image";

type BooksCardProps = {
  book: IBookData;
  saved?: boolean;
  onToggleSaved?: () => void;
  variant?: "default" | "recommendation";
  returnHref?: string;
};

const BookCard: FC<BooksCardProps> = ({
  book,
  saved = false,
  onToggleSaved,
  variant = "default",
  returnHref = "/book#library-title",
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const detailParams = new URLSearchParams();
  for (const [key, value] of Object.entries({
    title: book.title,
    author: book.author,
    genre: book.genre,
    publisher: book.publisher,
    published: book.published,
    isbn: book.isbn,
    from: returnHref,
  })) {
    if (
      value &&
      !value.toLowerCase().includes("not listed") &&
      value !== "Unknown author"
    ) {
      detailParams.set(key, value);
    }
  }
  const detailHref = book.openLibraryKey
    ? `/book/${encodeURIComponent(book.openLibraryKey)}?${detailParams.toString()}`
    : `/book/${book.id}`;
  const publisher = book.publisher && !book.publisher.toLowerCase().includes("not listed")
    ? book.publisher
    : "";
  const published = book.published ? formatDate(new Date(book.published)) : "";

  return (
    <div className={styles.card}>
      <div className={styles.cover}>
        {book.image && !imageFailed && (
          <Image
            className={`${styles.coverImage} ${imageLoaded ? styles.coverImageLoaded : ""}`}
            src={book.image}
            fill
            sizes="(max-width: 600px) 100vw, (max-width: 900px) 50vw, 25vw"
            alt=""
            aria-hidden="true"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
          />
        )}
        {!imageLoaded && (
          <>
            <span className={styles.coverKicker}>
              {book.genre || "A GOOD READ"}
            </span>
            <span className={styles.coverTitle}>{book.title}</span>
            <span className={styles.coverAuthor}>{book.author}</span>
            <span className={styles.coverMark} aria-hidden="true">
              ✳
            </span>
          </>
        )}
      </div>
      <div className={styles.content}>
        <div className={styles.bookHeading}>
          <div>
            <h3>{book.title}</h3>
            <h6>{book.author}</h6>
          </div>
          {onToggleSaved && (
            <button
              type="button"
              className={`${styles.saveButton} ${saved ? styles.isSaved : ""}`}
              onClick={onToggleSaved}
              aria-label={
                saved
                  ? `Remove ${book.title} from saved books`
                  : `Save ${book.title}`
              }
              aria-pressed={saved}
            >
              {saved ? "♥" : "♡"}
            </button>
          )}
        </div>
        {variant !== "recommendation" && (
          <p className={styles.description}>{book.description}</p>
        )}
        {variant !== "recommendation" && (book.genre || book.isbn || publisher || published) && (
          <div className={styles.tags}>
            {book.genre && <span className="tag">{book.genre}</span>}
            {book.isbn && <span className="tag">{book.isbn}</span>}
            {(publisher || published) && <span className="tag">{publisher}{publisher && published ? " · " : ""}{published}</span>}
          </div>
        )}
        <div className={styles.cta}>
          <Link href={detailHref} className={styles.underline}>
            View Details
          </Link>
          {!book.openLibraryUrl && (
            <>
              <a
                href={`https://openlibrary.org/search?q=${encodeURIComponent(`${book.title} ${book.author}`)}`}
                className={styles.externalLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Library
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookCard;
