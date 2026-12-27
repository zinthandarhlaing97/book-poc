import Layout from "@/components/Layout";
import styles from "@/styles/BooksPage.module.css";

export default function ServerErrorPage() {
  return (
    <Layout>
      <div className={styles.apiError} role="status">
        <span aria-hidden="true">↻</span>
        <h3>Books are taking a little longer to load</h3>
        <p>Open Library is temporarily unavailable. Your saved books are still safe.</p>
        <button type="button" onClick={() => window.location.reload()}>Try again</button>
      </div>
    </Layout>
  );
}
