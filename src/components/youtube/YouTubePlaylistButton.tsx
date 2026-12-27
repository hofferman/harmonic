import { useState, useEffect } from 'react';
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

interface YouTubePlaylistButtonProps {
  escalaId: string;
  onSyncComplete?: () => void;
}

export default function YouTubePlaylistButton({ escalaId, onSyncComplete }: YouTubePlaylistButtonProps) {
  const { isSyncing, buildPlaylist, getPlaylistInfo } = useYouTube();
  const { toast } = useToast();

  const [playlistUrl, setPlaylistUrl] = useState<string | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(true);

  useEffect(() => {
    loadPlaylistInfo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escalaId]);

  const loadPlaylistInfo = async () => {
    setIsLoadingInfo(true);
    const info = await getPlaylistInfo(escalaId);
    if (info?.youtube_playlist_url) {
      setPlaylistUrl(info.youtube_playlist_url);
    }
    setIsLoadingInfo(false);
  };

  const handleBuild = async () => {
    const result = await buildPlaylist(escalaId);

    if (result.success) {
      setPlaylistUrl(result.playlistUrl || null);

      let description = `${result.videosFound} música(s) na playlist`;
      const detalhes: string[] = [];
      if (result.viaLink) detalhes.push(`${result.viaLink} do link cadastrado`);
      if (result.viaBusca) detalhes.push(`${result.viaBusca} por busca`);
      if (detalhes.length) description += ` (${detalhes.join(', ')})`;
      if (result.videosNotFound && result.videosNotFound.length > 0) {
        description += `. Sem vídeo: ${result.videosNotFound.slice(0, 3).join(', ')}${result.videosNotFound.length > 3 ? '…' : ''}`;
      }

      toast({
        title: 'Playlist do YouTube pronta!',
        description,
      });

      onSyncComplete?.();
    } else {
      toast({
        title: 'Erro ao montar a playlist',
        description: result.error,
        variant: 'destructive',
      });
    }
  };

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
        onClick={handleBuild}
        disabled={isSyncing}
        className="gap-2"
        style={{ borderColor: playlistUrl ? YOUTUBE_RED : undefined }}
      >
        {isSyncing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Youtube className="h-4 w-4" style={{ color: playlistUrl ? YOUTUBE_RED : undefined }} />
        )}
        <span className="hidden sm:inline">
          {playlistUrl ? 'Atualizar playlist' : 'Criar playlist'}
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
