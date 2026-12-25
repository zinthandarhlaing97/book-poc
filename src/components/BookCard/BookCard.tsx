import { IBookData } from "@/types/book";
import { formatDate } from "@/utils/date.format.utils";
import { FC } from "react";
import styles from "../../styles/BookCard.module.css";
import Link from "next/link";

type BooksCardProps = {
  book: IBookData;
  saved?: boolean;
  onToggleSaved?: () => void;
};

const BookCard: FC<BooksCardProps> = ({ book, saved = false, onToggleSaved }) => {
  return (
    <div className={styles.card}>
      <div className={styles.cover}>
        <span className={styles.coverKicker}>{book.genre || "A GOOD READ"}</span>
        <span className={styles.coverTitle}>{book.title}</span>
        <span className={styles.coverAuthor}>{book.author}</span>
        <span className={styles.coverMark} aria-hidden="true">✳</span>
      </div>
      <div className={styles.content}>
        <div className={styles.bookHeading}><div><h3>{book.title}</h3><h6>{book.author}</h6></div>
          <button type="button" className={`${styles.saveButton} ${saved ? styles.isSaved : ""}`} onClick={onToggleSaved} aria-label={saved ? `Remove ${book.title} from saved books` : `Save ${book.title}`} aria-pressed={saved}>{saved ? "♥" : "♡"}</button>
        </div>
        <p className={styles.description}>{book.description}</p>
        <div className={styles.tags}>
          <span className="tag">{book.genre}</span>
          <span className="tag">{book.isbn}</span>
          <span className="tag">
            {book.publisher}
            {` (${
              book.published ? formatDate(new Date(book.published)) : "-"
            })`}
          </span>
        </div>
        <div className={styles.cta}>
          <Link
            href={`/book/${book.id}`}
            rel="noopener noreferrer"
            className={styles.underline}
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BookCard;
