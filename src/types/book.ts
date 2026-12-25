export interface IBookData {
  id: number;
  title: string;
  author: string;
  genre: string;
  description: string;
  isbn: string;
  image: string;
  published: string;
  publisher: string;
  openLibraryUrl?: string;
  openLibraryKey?: string;
}

export interface IBookResponse {
  total: number;
  status: string;
  code: string;
  data: IBookData[];
  pagination?: {
    page: number;
    pageSize: number;
    count: number;
    totalCount: number;
    totalPages: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
  };
}
