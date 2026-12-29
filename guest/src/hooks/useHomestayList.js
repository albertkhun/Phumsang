import { useCallback, useEffect, useRef, useState } from 'react';
import { listHomestays } from '../api/homestayApi';

const PAGE_SIZE = 48;

// Homestays matching `filters`, a page at a time. A reply that arrives after
// the filters changed is dropped.
export default function useHomestayList(filters) {
  const key = JSON.stringify(filters || {});
  const [homestays, setHomestays] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [moreError, setMoreError] = useState(null);
  const requestId = useRef(0);
  const page = useRef(1);

  useEffect(() => {
    const id = ++requestId.current;
    page.current = 1;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setMoreError(null);
    listHomestays({ ...JSON.parse(key), limit: PAGE_SIZE, page: 1 })
      .then((res) => {
        if (id !== requestId.current) return;
        setHomestays(res.data.homestays);
        setTotal(res.data.pagination.total);
      })
      .catch((err) => id === requestId.current && setError(err.message))
      .finally(() => id === requestId.current && setLoading(false));
    return () => {
      requestId.current += 1;
    };
  }, [key]);

  const loadMore = useCallback(() => {
    const id = requestId.current;
    setLoadingMore(true);
    setMoreError(null);
    listHomestays({ ...JSON.parse(key), limit: PAGE_SIZE, page: page.current + 1 })
      .then((res) => {
        if (id !== requestId.current) return;
        page.current += 1;
        setTotal(res.data.pagination.total);
        // A homestay added meanwhile shifts the pages: skip repeats.
        setHomestays((prev) => {
          const seen = new Set(prev.map((h) => h._id));
          return [...prev, ...res.data.homestays.filter((h) => !seen.has(h._id))];
        });
      })
      .catch((err) => id === requestId.current && setMoreError(err.message))
      .finally(() => id === requestId.current && setLoadingMore(false));
  }, [key]);

  const hasMore = page.current * PAGE_SIZE < total;
  return { homestays, total, loading, loadingMore, error, moreError, hasMore, loadMore };
}
