/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Map the public /book?page=&sort= URLs onto the cached shelf pages.
  async rewrites() {
    const page = { type: "query", key: "page", value: "(?<page>[1-9]\\d{0,5})" };
    const sort = { type: "query", key: "sort", value: "(?<sort>popular|best-seller|title|new|recommended)" };
    return [
      { source: "/book", has: [page, sort], destination: "/book/browse/:sort/:page" },
      { source: "/book", has: [sort], destination: "/book/browse/:sort/1" },
      { source: "/book", has: [page], destination: "/book/browse/popular/:page" },
      { source: "/book", destination: "/book/browse/popular/1" },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
