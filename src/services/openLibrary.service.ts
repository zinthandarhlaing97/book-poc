import { IBookData, IBookResponse } from "@/types/book";

export type OpenLibraryMatch = {
  url: string;
  coverUrl: string | null;
};

type OpenLibrarySearchResponse = {
  numFound?: number;
  docs?: Array<{
    key?: string;
    edition_key?: string[];
    cover_i?: number;
    title?: string;
    author_name?: string[];
    first_publish_year?: number;
    isbn?: string[];
    publisher?: string[];
    subject?: string[];
    first_sentence?: string | string[];
  }>;
};

type OpenLibrarySubjectResponse = {
  work_count?: number;
  works?: Array<{
    key?: string;
    title?: string;
    authors?: Array<{ name?: string }>;
    first_publish_year?: number;
    cover_id?: number;
    subject?: string[];
  }>;
};

type OpenLibraryRecord = {
  title?: string;
  description?: string | { value?: string };
  authors?: Array<{ key?: string; author?: { key?: string } }>;
  subjects?: string[];
  subject?: string[];
  covers?: number[];
  isbn_13?: string[];
  isbn_10?: string[];
  publishers?: string[];
  publish_date?: string;
  first_publish_date?: string;
  works?: Array<{ key?: string }>;
};

type OpenLibraryEdition = {
  key?: string;
  title?: string;
  isbn_13?: string[];
  isbn_10?: string[];
  publishers?: string[];
  publish_date?: string;
  covers?: number[];
  languages?: Array<{ key?: string }>;
};

type OpenLibraryEditionsResponse = { entries?: OpenLibraryEdition[] };

type OpenLibraryFetchInit = RequestInit & {
  next?: { revalidate?: number };
};

async function fetchOpenLibrary(
  url: string,
  init: OpenLibraryFetchInit = {},
  timeoutMs = 2500,
): Promise<Response> {
  // Keep the timeout signal attached to the response body too. fetch() resolves
  // when headers arrive, while response.json() can otherwise hang indefinitely.
  return fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

function stableId(key: string): number {
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

export type OpenLibrarySort = "popular" | "best-seller" | "title" | "new" | "recommended";

export async function getOpenLibraryBooks(limit = 30, page = 1, sort: OpenLibrarySort = "popular"): Promise<IBookResponse> {
  const params = new URLSearchParams({
    q: "subject:fiction",
    fields: "key,edition_key,title,author_name,first_publish_year,isbn,publisher,subject,first_sentence,cover_i",
    limit: String(limit),
    page: String(page),
  });
  if (sort === "popular" || sort === "best-seller") params.set("sort", "editions");
  if (sort === "new") params.set("sort", "new");
  if (sort === "title") params.set("sort", "title");
  let data: OpenLibrarySearchResponse | undefined;
  try {
    const response = await fetchOpenLibrary(`https://openlibrary.org/search.json?${params}`, {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
    }, 6000);
    if (response.ok) data = (await response.json()) as OpenLibrarySearchResponse;
  } catch {
    // Fall through to the lighter subject endpoint on network or timeout errors.
  }
  if (!data) {
    // Open Library's search endpoint can temporarily return 503. The Subjects API
    // provides real work records without relying on that search service.
    const offset = (page - 1) * limit;
    try {
      const subjectResponse = await fetchOpenLibrary(`https://openlibrary.org/subjects/fiction.json?limit=${limit}&offset=${offset}`, {
        next: { revalidate: 3600 },
        headers: { Accept: "application/json" },
      }, 1800);
      if (!subjectResponse.ok) throw new Error(`Open Library subjects returned ${subjectResponse.status}`);
      const subjectData = (await subjectResponse.json()) as OpenLibrarySubjectResponse;
      data = {
        numFound: subjectData.work_count,
        docs: (subjectData.works || []).map((work) => ({
          key: work.key,
          title: work.title,
          author_name: work.authors?.map((author) => author.name || "").filter(Boolean),
          first_publish_year: work.first_publish_year,
          cover_i: work.cover_id,
          subject: work.subject,
        })),
      };
    } catch {
      throw new Error("Open Library did not respond before the request deadline");
    }
  }
  let books: IBookData[] = (data.docs || [])
    .filter((item) => item.key && item.title)
    .map((item) => {
      const key = item.key as string;
      const editionKey = item.edition_key?.[0];
      const recordPath = editionKey ? `/books/${editionKey}` : key;
      const openLibraryKey = recordPath.replace(/^\/(?:works|books)\//, "");
      const firstSentence = Array.isArray(item.first_sentence)
        ? item.first_sentence[0]
        : item.first_sentence;

      return {
        id: stableId(openLibraryKey),
        title: item.title as string,
        author: item.author_name?.[0] || "Unknown author",
        genre: item.subject?.[0] || "Fiction",
        description: firstSentence || "Explore this title and its editions on Open Library.",
        isbn: item.isbn?.[0] || "",
        image: item.cover_i
          ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg`
          : "",
        published: item.first_publish_year ? String(item.first_publish_year) : "",
        publisher: item.publisher?.[0] || "Publisher not listed",
        openLibraryUrl: `https://openlibrary.org${recordPath}`,
        openLibraryKey,
      };
    });

  if (sort === "new") {
    books = books.sort((a, b) => (Number.parseInt(b.published, 10) || 0) - (Number.parseInt(a.published, 10) || 0));
  }

  if (!books.length) throw new Error("Open Library returned no book results");

  const totalCount = data.numFound || books.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  return {
    total: totalCount,
    status: "success",
    code: "open-library",
    data: books,
    pagination: {
      page,
      pageSize: limit,
      count: books.length,
      totalCount,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
    },
  };
}

export async function getOpenLibraryBookByKey(key: string): Promise<IBookData | null> {
  if (!/^OL\w+[WM]$/.test(key)) return null;
  const recordPath = key.endsWith("M") ? `/books/${key}` : `/works/${key}`;
  const response = await fetchOpenLibrary(`https://openlibrary.org${recordPath}.json`);
  if (!response.ok) return null;

  const record = (await response.json()) as OpenLibraryRecord;
  if (!record.title) return null;

  const workKey = key.endsWith("W") ? recordPath : record.works?.[0]?.key;
  let workRecord = record;
  if (key.endsWith("M") && workKey) {
    try {
      const workResponse = await fetchOpenLibrary(`https://openlibrary.org${workKey}.json`);
      if (workResponse.ok) workRecord = (await workResponse.json()) as OpenLibraryRecord;
    } catch {
      workRecord = record;
    }
  }

  let relatedEdition: OpenLibraryEdition | undefined;
  if (workKey) {
    try {
      const editionsResponse = await fetchOpenLibrary(`https://openlibrary.org${workKey}/editions.json?limit=100`);
      if (editionsResponse.ok) {
        const editions = (await editionsResponse.json()) as OpenLibraryEditionsResponse;
        const availableEditions = editions.entries || [];
        const hasUsefulInfo = (item: OpenLibraryEdition) => Boolean(
          item.isbn_13?.length || item.isbn_10?.length || item.publishers?.length || item.publish_date,
        );
        const exactEdition = availableEditions.find((item) => item.key === recordPath);
        const englishEditions = availableEditions.filter((item) =>
          !item.languages?.length || item.languages.some((language) => language.key === "/languages/eng"),
        );
        const candidates = englishEditions.length ? englishEditions : availableEditions;
        relatedEdition = (exactEdition && hasUsefulInfo(exactEdition) ? exactEdition : undefined)
          || candidates.find((item) => item.isbn_13?.length && item.publishers?.length && item.publish_date)
          || candidates.find((item) => item.isbn_13?.length || item.isbn_10?.length)
          || candidates.find((item) => item.publishers?.length || item.publish_date)
          || exactEdition
          || candidates[0];
      }
    } catch {
      relatedEdition = undefined;
    }
  }

  const authorKeys = (workRecord.authors || record.authors || [])
    .map((item) => item.author?.key || item.key)
    .filter((authorKey): authorKey is string => Boolean(authorKey));
  const authorNames = await Promise.all(authorKeys.slice(0, 3).map(async (authorKey) => {
    try {
      const authorResponse = await fetchOpenLibrary(`https://openlibrary.org${authorKey}.json`);
      if (!authorResponse.ok) return null;
      const author = (await authorResponse.json()) as { name?: string };
      return author.name || null;
    } catch {
      return null;
    }
  }));
  const coverId = record.covers?.find((id) => id > 0)
    || relatedEdition?.covers?.find((id) => id > 0)
    || workRecord.covers?.find((id) => id > 0);
  const isbn = record.isbn_13?.[0] || record.isbn_10?.[0] || relatedEdition?.isbn_13?.[0] || relatedEdition?.isbn_10?.[0] || "";

  return {
    id: stableId(key),
    title: workRecord.title || record.title,
    author: authorNames.filter(Boolean).join(", ") || "Unknown author",
    genre: workRecord.subjects?.[0] || workRecord.subject?.[0] || "Fiction",
    description: typeof workRecord.description === "string"
      ? workRecord.description
      : workRecord.description?.value || "No description is available for this edition.",
    isbn,
    image: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : "",
    published: record.publish_date || record.first_publish_date || relatedEdition?.publish_date || "",
    publisher: record.publishers?.[0] || relatedEdition?.publishers?.[0] || "Publisher not listed",
    openLibraryUrl: `https://openlibrary.org${recordPath}`,
    openLibraryKey: key,
  };
}

export async function getOpenLibraryRecommendations(key: string, limit = 3): Promise<IBookData[]> {
  try {
    const recordPath = key.endsWith("M") ? `/books/${key}` : `/works/${key}`;
    const recordResponse = await fetchOpenLibrary(`https://openlibrary.org${recordPath}.json`);
    if (!recordResponse.ok) return [];
    const record = (await recordResponse.json()) as OpenLibraryRecord;
    const workKey = key.endsWith("W") ? recordPath : record.works?.[0]?.key;
    if (!workKey) return [];

    const workResponse = await fetchOpenLibrary(`https://openlibrary.org${workKey}.json`);
    if (!workResponse.ok) return [];
    const work = (await workResponse.json()) as OpenLibraryRecord;
    const subjects = work.subjects || work.subject || [];
    const subject = subjects.find((item) => !/fiction|juvenile|protected daisy|accessible book/i.test(item)) || subjects[0];
    if (!subject) return [];

    const subjectKey = subject.toLowerCase().trim().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
    const subjectResponse = await fetchOpenLibrary(`https://openlibrary.org/subjects/${encodeURIComponent(subjectKey)}.json?limit=20`);
    if (!subjectResponse.ok) return [];
    const subjectData = (await subjectResponse.json()) as OpenLibrarySubjectResponse;
    const currentWorkId = workKey.split("/").pop();

    return (subjectData.works || [])
      .filter((item) => item.key && item.key.split("/").pop() !== currentWorkId && item.title)
      .slice(0, limit)
      .map((item) => {
        const workId = (item.key as string).split("/").pop() as string;
        return {
          id: stableId(workId),
          title: item.title as string,
          author: item.authors?.map((author) => author.name).filter(Boolean).join(", ") || "Unknown author",
          genre: item.subject?.[0] || subject,
          description: "",
          isbn: "",
          image: item.cover_id ? `https://covers.openlibrary.org/b/id/${item.cover_id}-L.jpg` : "",
          published: item.first_publish_year ? String(item.first_publish_year) : "",
          publisher: "",
          openLibraryUrl: `https://openlibrary.org${item.key}`,
          openLibraryKey: workId,
        };
      });
  } catch {
    return [];
  }
}

export async function findOpenLibraryBook(
  isbn: string,
): Promise<OpenLibraryMatch | null> {
  const normalizedIsbn = isbn.replace(/[^0-9X]/gi, "");
  if (!normalizedIsbn) return null;

  try {
    const params = new URLSearchParams({
      isbn: normalizedIsbn,
      fields: "key,edition_key,cover_i",
      limit: "1",
    });
    const response = await fetchOpenLibrary(
      `https://openlibrary.org/search.json?${params}`,
    );
    if (!response.ok) return null;

    const data = (await response.json()) as OpenLibrarySearchResponse;
    const match = data.docs?.[0];
    const editionKey = match?.edition_key?.[0];
    const recordKey = editionKey ? `/books/${editionKey}` : match?.key;
    if (!recordKey) return null;

    return {
      url: `https://openlibrary.org${recordKey}`,
      coverUrl: match?.cover_i
        ? `https://covers.openlibrary.org/b/id/${match.cover_i}-L.jpg`
        : null,
    };
  } catch {
    // Open Library is an enhancement; keep the book details page usable if it is unavailable.
    return null;
  }
}
