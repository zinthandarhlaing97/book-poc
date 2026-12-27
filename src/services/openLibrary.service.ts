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

async function fetchOpenLibrary(
  url: string,
  timeoutMs = 8000,
): Promise<Response> {
  // Keep the timeout signal attached to the response body too. fetch() resolves
  // when headers arrive, while response.json() can otherwise hang indefinitely.
  return fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

function stableId(key: string): number {
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

export const OPEN_LIBRARY_SORTS = ["popular", "best-seller", "title", "new", "recommended"] as const;
export type OpenLibrarySort = (typeof OPEN_LIBRARY_SORTS)[number];

async function searchFiction(params: URLSearchParams): Promise<OpenLibrarySearchResponse> {
  const response = await fetchOpenLibrary(`https://openlibrary.org/search.json?${params}`, 15000);
  if (!response.ok) throw new Error(`Open Library search returned ${response.status}`);
  return (await response.json()) as OpenLibrarySearchResponse;
}

// The Subjects API lists the same works by edition count without the search service.
async function listFictionSubject(limit: number, page: number): Promise<OpenLibrarySearchResponse> {
  const offset = (page - 1) * limit;
  const response = await fetchOpenLibrary(
    `https://openlibrary.org/subjects/fiction.json?limit=${limit}&offset=${offset}`,
    10000,
  );
  if (!response.ok) throw new Error(`Open Library subjects returned ${response.status}`);
  const subjectData = (await response.json()) as OpenLibrarySubjectResponse;
  return {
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
}

export async function getOpenLibraryBooks(limit = 30, page = 1, sort: OpenLibrarySort = "popular"): Promise<IBookResponse> {
  const params = new URLSearchParams({
    q: "subject:fiction",
    // Do not add edition_key, isbn or publisher: they list every edition of every
    // work and grow this response from ~120 KB to ~1.7 MB. The details page has them.
    fields: "key,title,author_name,first_publish_year,subject,first_sentence,cover_i",
    limit: String(limit),
    page: String(page),
  });
  if (sort === "popular" || sort === "best-seller") params.set("sort", "editions");
  if (sort === "new") params.set("sort", "new");
  if (sort === "title") params.set("sort", "title");
  let isFallback = false;
  const data = await searchFiction(params).catch(() => {
    isFallback = true;
    return listFictionSubject(limit, page);
  });
  let books: IBookData[] = (data.docs || [])
    .filter((item) => item.key && item.title)
    .map((item) => {
      const key = item.key as string;
      const openLibraryKey = key.replace(/^\/works\//, "");
      const firstSentence = Array.isArray(item.first_sentence)
        ? item.first_sentence[0]
        : item.first_sentence;

      return {
        id: stableId(openLibraryKey),
        title: item.title as string,
        author: item.author_name?.[0] || "Unknown author",
        genre: item.subject?.[0] || "Fiction",
        description: firstSentence || "Explore this title and its editions on Open Library.",
        isbn: "",
        image: item.cover_i
          ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg`
          : "",
        published: item.first_publish_year ? String(item.first_publish_year) : "",
        publisher: "",
        openLibraryUrl: `https://openlibrary.org${key}`,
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
    code: isFallback ? "open-library-fallback" : "open-library",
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

async function fetchRecord<T>(path: string): Promise<T | null> {
  const response = await fetchOpenLibrary(`https://openlibrary.org${path}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Open Library returned ${response.status} for ${path}`);
  return (await response.json()) as T;
}

type LoadedRecord = {
  key: string;
  recordPath: string;
  record: OpenLibraryRecord;
  workKey?: string;
  workRecord: OpenLibraryRecord;
};

async function loadRecord(key: string): Promise<LoadedRecord | null> {
  if (!/^OL\w+[WM]$/.test(key)) return null;
  const recordPath = key.endsWith("M") ? `/books/${key}` : `/works/${key}`;
  const record = await fetchRecord<OpenLibraryRecord>(`${recordPath}.json`);
  if (!record?.title) return null;

  const workKey = key.endsWith("W") ? recordPath : record.works?.[0]?.key;
  const workRecord = key.endsWith("M") && workKey
    ? await fetchRecord<OpenLibraryRecord>(`${workKey}.json`).catch(() => null)
    : null;
  return { key, recordPath, record, workKey, workRecord: workRecord || record };
}

export async function getOpenLibraryBookDetails(
  key: string,
  recommendationLimit = 3,
): Promise<{ book: IBookData; recommendations: IBookData[] } | null> {
  const loaded = await loadRecord(key);
  if (!loaded) return null;
  const [book, recommendations] = await Promise.all([
    buildBook(loaded),
    getRecommendations(loaded, recommendationLimit),
  ]);
  return { book, recommendations };
}

async function findRelatedEdition({ workKey, recordPath }: LoadedRecord): Promise<OpenLibraryEdition | undefined> {
  if (workKey) {
    try {
      const editionsResponse = await fetchOpenLibrary(`https://openlibrary.org${workKey}/editions.json?limit=100`, 5000);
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
        return (exactEdition && hasUsefulInfo(exactEdition) ? exactEdition : undefined)
          || candidates.find((item) => item.isbn_13?.length && item.publishers?.length && item.publish_date)
          || candidates.find((item) => item.isbn_13?.length || item.isbn_10?.length)
          || candidates.find((item) => item.publishers?.length || item.publish_date)
          || exactEdition
          || candidates[0];
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function fetchAuthorNames({ record, workRecord }: LoadedRecord): Promise<string[]> {
  const authorKeys = (workRecord.authors || record.authors || [])
    .map((item) => item.author?.key || item.key)
    .filter((authorKey): authorKey is string => Boolean(authorKey));
  const names = await Promise.all(authorKeys.slice(0, 3).map(async (authorKey) => {
    try {
      const authorResponse = await fetchOpenLibrary(`https://openlibrary.org${authorKey}.json`, 5000);
      if (!authorResponse.ok) return null;
      const author = (await authorResponse.json()) as { name?: string };
      return author.name || null;
    } catch {
      return null;
    }
  }));
  return names.filter((name): name is string => Boolean(name));
}

async function buildBook(loaded: LoadedRecord): Promise<IBookData> {
  const { key, recordPath, record, workRecord } = loaded;
  const [relatedEdition, authorNames] = await Promise.all([
    findRelatedEdition(loaded),
    fetchAuthorNames(loaded),
  ]);
  const coverId = record.covers?.find((id) => id > 0)
    || relatedEdition?.covers?.find((id) => id > 0)
    || workRecord.covers?.find((id) => id > 0);
  const isbn = record.isbn_13?.[0] || record.isbn_10?.[0] || relatedEdition?.isbn_13?.[0] || relatedEdition?.isbn_10?.[0] || "";

  return {
    id: stableId(key),
    title: workRecord.title || record.title || "Untitled",
    author: authorNames.join(", ") || "Unknown author",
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

async function getRecommendations(
  { workKey, workRecord: work }: LoadedRecord,
  limit: number,
): Promise<IBookData[]> {
  if (!workKey) return [];
  try {
    const subjects = work.subjects || work.subject || [];
    const subject = subjects.find((item) => !/fiction|juvenile|protected daisy|accessible book/i.test(item)) || subjects[0];
    if (!subject) return [];

    const subjectKey = subject.toLowerCase().trim().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
    const subjectResponse = await fetchOpenLibrary(`https://openlibrary.org/subjects/${encodeURIComponent(subjectKey)}.json?limit=${limit + 1}`, 5000);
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
