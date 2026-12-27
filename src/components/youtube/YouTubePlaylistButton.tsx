import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { useYouTube } from '@/hooks/useYouTube';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Youtube, ExternalLink } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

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

  // Controle do rebuild automático
  const baselineRef = useRef<string | null>(null); // assinatura no momento em que a info carregou
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runBuild = useCallback(
    async (opts: { silent: boolean }) => {
      const result = await buildPlaylist(escalaId);

      if (result.success) {
        setPlaylistUrl(result.playlistUrl || null);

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
    [buildPlaylist, escalaId, onSyncComplete, toast],
  );

  // Carrega a URL já existente e fixa a assinatura-base do repertório.
  useEffect(() => {
    let active = true;
    (async () => {
      setIsLoadingInfo(true);
      const info = await getPlaylistInfo(escalaId);
      if (!active) return;
      if (info?.youtube_playlist_url) setPlaylistUrl(info.youtube_playlist_url);
      baselineRef.current = repertoireSignature;
      setIsLoadingInfo(false);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escalaId]);

  // Regeneração automática quando o repertório muda (com debounce).
  useEffect(() => {
    if (!autoRebuild || isLoadingInfo) return;
    // baseline ainda não definida, ou nada mudou
    if (baselineRef.current === null || repertoireSignature === baselineRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      // Sem músicas: não gera (evita playlist vazia).
      if (!repertoireSignature) {
        baselineRef.current = repertoireSignature;
        return;
      }
      setIsAutoRebuilding(true);
      const ok = await runBuild({ silent: false });
      if (ok) baselineRef.current = repertoireSignature;
      setIsAutoRebuilding(false);
    }, AUTO_REBUILD_DELAY_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [repertoireSignature, autoRebuild, isLoadingInfo, runBuild]);

  const busy = isSyncing || isAutoRebuilding;

  if (isLoadingInfo) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="hidden sm:inline">YouTube</span>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => runBuild({ silent: false })}
        disabled={busy}
        className="gap-2"
        style={{ borderColor: playlistUrl ? YOUTUBE_RED : undefined }}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Youtube className="h-4 w-4" style={{ color: playlistUrl ? YOUTUBE_RED : undefined }} />
        )}
        <span className="hidden sm:inline">
          {isAutoRebuilding ? 'Atualizando…' : playlistUrl ? 'Atualizar playlist' : 'Criar playlist'}
        </span>
      </Button>

      {playlistUrl && (
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={playlistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground"
            >
              <ExternalLink className="h-4 w-4" style={{ color: YOUTUBE_RED }} />
            </a>
          </TooltipTrigger>
          <TooltipContent>
            <p>Abrir playlist no YouTube</p>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
