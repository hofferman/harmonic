import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Extrai o videoId de qualquer formato de link do YouTube; retorna null se não for YouTube.
function extractYouTubeId(url: string | null): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*?[?&]?v=)([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

// Busca o primeiro videoId na busca pública do YouTube, SEM API key.
async function searchYouTubeId(query: string): Promise<string | null> {
  try {
    const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query);
    const resp = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const m = html.match(/"videoId":"([A-Za-z0-9_-]{11})"/);
    return m ? m[1] : null;
  } catch (_e) {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error('Variaveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY sao obrigatorias.');
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Nao autorizado.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const userClient = createClient(supabaseUrl, serviceRoleKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: 'Sessao invalida.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { escala_id } = body;
    if (!escala_id) {
      return new Response(JSON.stringify({ error: 'escala_id e obrigatorio.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Músicas da escala, em ordem
    const { data: escalaMusicas, error: musicasError } = await adminClient
      .from('escala_musicas')
      .select('ordem, musica:musicas(titulo, artista, link)')
      .eq('escala_id', escala_id)
      .order('ordem');

    if (musicasError) {
      throw new Error('Erro ao buscar musicas da escala.');
    }

    const videoIds: string[] = [];
    const encontradas: Array<{ titulo: string; origem: 'link' | 'busca' }> = [];
    const naoEncontradas: string[] = [];

    for (const item of escalaMusicas || []) {
      const m = (item as { musica: { titulo: string; artista: string | null; link: string | null } | null }).musica;
      if (!m) continue;

      // 1) tenta o link cadastrado (se for YouTube)
      let vid = extractYouTubeId(m.link);
      let origem: 'link' | 'busca' = 'link';

      // 2) fallback: busca pública no YouTube (cobre Spotify / sem link)
      if (!vid) {
        const query = m.artista ? `${m.titulo} ${m.artista}` : m.titulo;
        vid = await searchYouTubeId(query);
        origem = 'busca';
      }

      if (vid) {
        videoIds.push(vid);
        encontradas.push({ titulo: m.titulo, origem });
      } else {
        naoEncontradas.push(`${m.titulo}${m.artista ? ` - ${m.artista}` : ''}`);
      }
    }

    if (videoIds.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Nenhum video encontrado para as musicas desta escala.', naoEncontradas }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Playlist anônima e tocável, sem login/API
    const playlistUrl = `https://www.youtube.com/watch_videos?video_ids=${videoIds.join(',')}`;

    // Persiste a URL na escala (regenerável, mas útil para mostrar o botão "abrir")
    const { data: existing } = await adminClient
      .from('escala_playlists')
      .select('id')
      .eq('escala_id', escala_id)
      .maybeSingle();

    if (existing) {
      await adminClient
        .from('escala_playlists')
        .update({ youtube_playlist_url: playlistUrl, updated_at: new Date().toISOString() })
        .eq('escala_id', escala_id);
    } else {
      await adminClient
        .from('escala_playlists')
        .insert({ escala_id, youtube_playlist_url: playlistUrl });
    }

    return new Response(
      JSON.stringify({
        success: true,
        playlistUrl,
        videosFound: videoIds.length,
        viaLink: encontradas.filter((e) => e.origem === 'link').length,
        viaBusca: encontradas.filter((e) => e.origem === 'busca').length,
        videosNotFound: naoEncontradas,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao montar playlist do YouTube.';
    console.error('youtube-playlist-build error:', error);
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
