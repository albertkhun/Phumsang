import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listFavoriteIds, addFavorite, removeFavorite } from '../api/favoriteApi';
import { useAuth } from '../context/AuthContext';

// Saved-homestay IDs plus an optimistic toggle. Guests who aren't signed in
// are sent to /login when they tap the heart.
export default function useFavorites() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  useEffect(() => {
    if (!isAuthenticated) return;
    listFavoriteIds()
      .then((res) => setFavoriteIds(new Set(res.data)))
      .catch(() => {});
  }, [isAuthenticated]);

  const toggleFavorite = async (homestayId) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const isFav = favoriteIds.has(homestayId);
    const flip = (add) =>
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        add ? next.add(homestayId) : next.delete(homestayId);
        return next;
      });
    flip(!isFav);
    try {
      isFav ? await removeFavorite(homestayId) : await addFavorite(homestayId);
    } catch {
      flip(isFav);
    }
  };

  return { favoriteIds, toggleFavorite };
}
