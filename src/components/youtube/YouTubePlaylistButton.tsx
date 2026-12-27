import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { useYouTube } from '@/hooks/useYouTube';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Youtube, ExternalLink, ChevronDown, RefreshCw } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// YouTube brand color
const YOUTUBE_RED = '#FF0000';

// Tempo de espera após a última mudança no repertório antes de regenerar
// a playlist (agrupa edições em rajada numa só geração).
const AUTO_REBUILD_DELAY_MS = 2500;

interface YouTubePlaylistButtonProps {
  escalaId: string;
  /** Assinatura do repertório atual (ids das músicas na ordem). Muda => regenera. */
  repertoireSignature?: string;
  /** Liga a regeneração automática quando o repertório muda. */
  autoRebuild?: boolean;
  onSyncComplete?: () => void;
}

// Guarda a assinatura do repertório que originou a última playlist, por escala.
// Persistir sobrevive às remontagens do componente (a página recarrega os dados
// e desmonta/monta o botão a cada edição) e a reloads do navegador.
const BASELINE_KEY = (escalaId: string) => `yt_playlist_sig:${escalaId}`;

function readBaseline(escalaId: string): string | null {
  try {
    return localStorage.getItem(BASELINE_KEY(escalaId));
  } catch {
    return null;
  }
}
function writeBaseline(escalaId: string, sig: string) {
  try {
    localStorage.setItem(BASELINE_KEY(escalaId), sig);
  } catch {
    /* ignore */
  }
}

export default function YouTubePlaylistButton({
  escalaId,
  repertoireSignature = '',
  autoRebuild = false,
  onSyncComplete,
}: YouTubePlaylistButtonProps) {
  const { isSyncing, buildPlaylist, getPlaylistInfo } = useYouTube();
  const { toast } = useToast();

  const [playlistUrl, setPlaylistUrl] = useState<string | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(true);
  const [isAutoRebuilding, setIsAutoRebuilding] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runBuild = useCallback(
    async (opts: { silent: boolean }) => {
      const result = await buildPlaylist(escalaId);

      if (result.success) {
        setPlaylistUrl(result.playlistUrl || null);
        // marca este repertório como já refletido na playlist
        writeBaseline(escalaId, repertoireSignature);

        if (!opts.silent) {
          let description = `${result.videosFound} música(s) na playlist`;
          const detalhes: string[] = [];
          if (result.viaLink) detalhes.push(`${result.viaLink} do link cadastrado`);
          if (result.viaBusca) detalhes.push(`${result.viaBusca} por busca`);
          if (detalhes.length) description += ` (${detalhes.join(', ')})`;
          if (result.videosNotFound && result.videosNotFound.length > 0) {
            description += `. Sem vídeo: ${result.videosNotFound.slice(0, 3).join(', ')}${result.videosNotFound.length > 3 ? '…' : ''}`;
          }
          toast({ title: 'Playlist do YouTube atualizada', description });
        }

        onSyncComplete?.();
        return true;
      }

      if (!opts.silent) {
        toast({
          title: 'Erro ao montar a playlist',
          description: result.error,
          variant: 'destructive',
        });
      }
      return false;
    },
    [buildPlaylist, escalaId, onSyncComplete, repertoireSignature, toast],
  );

  // Carrega a URL já existente.
  useEffect(() => {
    let active = true;
    (async () => {
      setIsLoadingInfo(true);
      const info = await getPlaylistInfo(escalaId);
      if (!active) return;
      if (info?.youtube_playlist_url) setPlaylistUrl(info.youtube_playlist_url);
      setIsLoadingInfo(false);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escalaId]);

  // Regeneração automática quando o repertório difere do que originou a playlist.
  useEffect(() => {
    if (!autoRebuild || isLoadingInfo) return;

    const baseline = readBaseline(escalaId);

    // Primeira vez (sem baseline): adota a assinatura atual sem regenerar,
    // para não disparar logo que a tela abre.
    if (baseline === null) {
      writeBaseline(escalaId, repertoireSignature);
      return;
    }

    if (repertoireSignature === baseline) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      if (!repertoireSignature) {
        // repertório ficou vazio: nada a gerar, só atualiza baseline
        writeBaseline(escalaId, repertoireSignature);
        return;
      }
      setIsAutoRebuilding(true);
      await runBuild({ silent: true });
      setIsAutoRebuilding(false);
    }, AUTO_REBUILD_DELAY_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [repertoireSignature, autoRebuild, isLoadingInfo, escalaId, runBuild]);

  const busy = isSyncing || isAutoRebuilding;

  if (isLoadingInfo) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="hidden sm:inline">YouTube</span>
      </Button>
    );
  }

  // Sem playlist ainda: botão único que gera.
  if (!playlistUrl) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => runBuild({ silent: false })}
        disabled={busy}
        className="gap-2"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Youtube className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">
          {isAutoRebuilding ? 'Atualizando…' : 'Criar playlist'}
        </span>
      </Button>
    );
  }

  // Playlist existe: botão ÚNICO — o clique ABRE a playlist (função do antigo
  // ícone de link, agora unificada). O menu (⌄) guarda o "atualizar manual".
  return (
    <div className="inline-flex items-center rounded-md border border-input" style={{ borderColor: YOUTUBE_RED }}>
      <a
        href={playlistUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-9 items-center gap-2 rounded-l-md px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Youtube className="h-4 w-4" style={{ color: YOUTUBE_RED }} />
        )}
        <span className="hidden sm:inline">
          {isAutoRebuilding ? 'Atualizando…' : 'Playlist'}
        </span>
      </a>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={busy}
                aria-label="Opções da playlist"
                className="inline-flex h-9 w-8 items-center justify-center rounded-r-md border-l hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                style={{ borderColor: YOUTUBE_RED }}
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>
            <p>Opções da playlist</p>
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <a href={playlistUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-2" />
              Abrir no YouTube
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => runBuild({ silent: false })} disabled={busy}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Atualizar agora
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
