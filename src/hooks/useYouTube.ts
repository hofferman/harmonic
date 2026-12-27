import { useState } from 'react';
import { SUPABASE_URL } from '@/integrations/supabase/client';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

interface BuildResult {
  success: boolean;
  playlistUrl?: string;
  videosFound?: number;
  viaLink?: number;
  viaBusca?: number;
  videosNotFound?: string[];
  error?: string;
}

export function useYouTube() {
  const { session, isAdmin } = useAuth();
  const [isSyncing, setIsSyncing] = useState(false);

  // Monta (ou atualiza) a playlist do YouTube para uma escala.
  // Usa o link cadastrado na música quando é do YouTube; senão, busca pública sem API.
  const buildPlaylist = async (escalaId: string): Promise<BuildResult> => {
    if (!session?.access_token) {
      return { success: false, error: 'Você precisa estar logado.' };
    }

    setIsSyncing(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/youtube-playlist-build`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ escala_id: escalaId }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, error: data.error || 'Erro ao montar a playlist' };
      }

      return {
        success: true,
        playlistUrl: data.playlistUrl,
        videosFound: data.videosFound,
        viaLink: data.viaLink,
        viaBusca: data.viaBusca,
        videosNotFound: data.videosNotFound,
      };
    } catch (err) {
      return { success: false, error: 'Erro de conexão ao montar a playlist' };
    } finally {
      setIsSyncing(false);
    }
  };

  // Info da playlist já gerada para uma escala (se existir).
  const getPlaylistInfo = async (
    escalaId: string,
  ): Promise<{ youtube_playlist_url: string | null } | null> => {
    try {
      const { data, error } = await supabase
        .from('escala_playlists')
        .select('youtube_playlist_url')
        .eq('escala_id', escalaId)
        .maybeSingle();
      if (error || !data) return null;
      return data;
    } catch {
      return null;
    }
  };

  return {
    isAdmin,
    isSyncing,
    buildPlaylist,
    getPlaylistInfo,
  };
}
