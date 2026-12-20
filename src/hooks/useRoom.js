import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const POLL_MS = 3000;

/**
 * Berlangganan perubahan 1 room.
 * - Fetch awal + Realtime (postgres_changes).
 * - Kalau Realtime putus/gagal, jatuh ke polling tiap 3 detik supaya game tetap jalan.
 * - Kalau fetch gagal (project mati, salah URL/key, room tak ada), `error` terisi
 *   sehingga UI bisa menampilkan pesan, bukan "Memuat..." selamanya.
 */
export function useRoom(roomId) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    let live = false; // true selama channel Realtime SUBSCRIBED
    let timer = null;

    const fetchRoom = async () => {
      try {
        const { data, error: err } = await supabase
          .from('game_rooms')
          .select('*')
          .eq('id', roomId)
          .single();
        if (!active) return;
        if (err) {
          console.error('Gagal memuat room:', err);
          setError(
            err.code === 'PGRST116'
              ? 'Room tidak ditemukan.'
              : 'Tidak bisa terhubung ke server game. Cek koneksi internet, atau server mungkin sedang tidak aktif.'
          );
          return;
        }
        setError(null);
        setRoom(data);
      } catch (e) {
        if (!active) return;
        console.error('Gagal memuat room:', e);
        setError('Tidak bisa terhubung ke server game. Cek koneksi internet.');
      }
    };

    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_rooms', filter: `id=eq.${roomId}` },
        (payload) => active && payload.new && setRoom(payload.new)
      )
      .subscribe((status) => {
        if (!active) return;
        live = status === 'SUBSCRIBED';
        // Sinkron ulang begitu tersambung agar tidak ada update yang terlewat
        if (live) fetchRoom();
      });

    fetchRoom();
    // Cadangan: kalau Realtime tidak tersambung, tarik data berkala
    timer = setInterval(() => {
      if (!live) fetchRoom();
    }, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [roomId, attempt]);

  return { room, error, retry };
}
