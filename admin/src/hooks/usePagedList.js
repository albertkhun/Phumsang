import { useCallback, useEffect, useRef, useState } from 'react';

// Loads a list a page at a time from `fetcher({ ...params, limit, offset })`.
// A response that arrives after the filters changed is dropped, so fast
// typing or filter clicks never show an older result.
export default function usePagedList(fetcher, params, pageSize = 50) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const requestId = useRef(0);
  const key = JSON.stringify(params);

  const fetchPage = useCallback(
    (offset) => fetcher({ ...JSON.parse(key), limit: pageSize, offset }).then((res) => res.data || []),
    [fetcher, key, pageSize]
  );

  const reload = useCallback(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    fetchPage(0)
      .then((data) => {
        if (id !== requestId.current) return;
        setRows(data);
        setHasMore(data.length === pageSize);
      })
      .catch((err) => id === requestId.current && setError(err.message))
      .finally(() => id === requestId.current && setLoading(false));
  }, [fetchPage, pageSize]);

  useEffect(reload, [reload]);

  const loadMore = useCallback(() => {
    const id = requestId.current;
    setLoadingMore(true);
    fetchPage(rows.length)
      .then((data) => {
        if (id !== requestId.current) return;
        setRows((prev) => [...prev, ...data]);
        setHasMore(data.length === pageSize);
      })
      .catch((err) => id === requestId.current && setError(err.message))
      .finally(() => setLoadingMore(false));
  }, [fetchPage, rows.length, pageSize]);

  return { rows, setRows, loading, loadingMore, error, hasMore, loadMore, reload };
}
