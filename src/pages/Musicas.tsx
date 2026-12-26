import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import AppLayout from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useConfirm } from '@/hooks/useConfirm';
import { Music, Plus, Trash2, ExternalLink, Edit2, FileText, Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { clearPageCache, readPageCache, writePageCache } from '@/lib/pageCache';

interface Musica {
  id: string;
  titulo: string;
  artista: string | null;
  tom: string | null;
  link: string | null;
  letra: string | null;
  created_at: string;
}

export default function Musicas() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();

  const [musicas, setMusicas] = useState<Musica[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMusica, setEditingMusica] = useState<Musica | null>(null);
  const [titulo, setTitulo] = useState('');
  const [artista, setArtista] = useState('');
  const [tom, setTom] = useState('');
  const [link, setLink] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [artistaPopoverOpen, setArtistaPopoverOpen] = useState(false);

  // Letra dialog state
  const [isLetraDialogOpen, setIsLetraDialogOpen] = useState(false);
  const [letraMusica, setLetraMusica] = useState<Musica | null>(null);
  const [letra, setLetra] = useState('');
  const [isSavingLetra, setIsSavingLetra] = useState(false);

  // Get unique artists from existing musicas
  const existingArtists = useMemo(() => {
    const artists = musicas
      .map(m => m.artista)
      .filter((a): a is string => a !== null && a.trim() !== '');
    return [...new Set(artists)].sort();
  }, [musicas]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
    if (!authLoading && user && !isAdmin) {
      navigate('/dashboard');
    }
  }, [user, isAdmin, authLoading, navigate]);

  useEffect(() => {
    if (user && isAdmin) {
      fetchMusicas();
    }
  }, [user, isAdmin]);

  const fetchMusicas = async () => {
    const cacheKey = 'musicas';
    const cached = readPageCache<Musica[]>(cacheKey);

    if (cached) {
      setMusicas(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from('musicas')
        .select('*')
        .order('titulo');

      if (error) throw error;
      const musicasData = data || [];
      setMusicas(musicasData);
      writePageCache(cacheKey, musicasData);
    } catch (error) {
      console.error('Error fetching musicas:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const openDialog = (musica?: Musica) => {
    if (musica) {
      setEditingMusica(musica);
      setTitulo(musica.titulo);
      setArtista(musica.artista || '');
      setTom(musica.tom || '');
      setLink(musica.link || '');
    } else {
      setEditingMusica(null);
      setTitulo('');
      setArtista('');
      setTom('');
      setLink('');
    }
    setIsDialogOpen(true);
  };

  const openLetraDialog = (musica: Musica) => {
    setLetraMusica(musica);
    setLetra(musica.letra || '');
    setIsLetraDialogOpen(true);
  };

  const handleSave = async () => {
    if (!titulo.trim()) {
      toast({
        title: 'Erro',
        description: 'O título é obrigatório.',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);
    try {
      const musicaData = {
        titulo: titulo.trim(),
        artista: artista.trim() || null,
        tom: tom.trim() || null,
        link: link.trim() || null,
      };

      if (editingMusica) {
        const { error } = await supabase
          .from('musicas')
          .update(musicaData)
          .eq('id', editingMusica.id);

        if (error) throw error;
        toast({ title: 'Música atualizada!' });
      } else {
        const { error } = await supabase.from('musicas').insert(musicaData);
        if (error) throw error;
        toast({ title: 'Música cadastrada!' });
      }

      setIsDialogOpen(false);
      clearPageCache('musicas');
      fetchMusicas();
    } catch (error: any) {
      toast({
        title: 'Erro',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveLetra = async () => {
    if (!letraMusica) return;

    setIsSavingLetra(true);
    try {
      const { error } = await supabase
        .from('musicas')
        .update({ letra: letra.trim() || null })
        .eq('id', letraMusica.id);

      if (error) throw error;
      
      toast({ title: 'Letra/cifra salva!' });
      setIsLetraDialogOpen(false);
      clearPageCache('musicas');
      fetchMusicas();
    } catch (error: any) {
      toast({
        title: 'Erro',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsSavingLetra(false);
    }
  };

  const handleDelete = async (musicaId: string) => {
    if (!(await confirm({
      title: 'Excluir música?',
      description: 'Esta música será removida do repertório. Esta ação não pode ser desfeita.',
      confirmText: 'Excluir',
    }))) return;

    try {
      const { error } = await supabase.from('musicas').delete().eq('id', musicaId);
      if (error) throw error;

      toast({ title: 'Música excluída' });
      clearPageCache('musicas');
      fetchMusicas();
    } catch (error: any) {
      toast({
        title: 'Erro',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const filteredMusicas = musicas.filter(m =>
    m.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.artista?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse">Carregando...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="px-3 py-4 sm:p-4 lg:p-8 space-y-5 sm:space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
          <div className="min-w-0">
            <h1 className="text-2xl lg:text-3xl font-serif font-bold text-foreground">
              Músicas
            </h1>
            <p className="text-muted-foreground mt-1">
              Gerencie o repertório do ministério
            </p>
          </div>
          
          <Button variant="gradient" className="w-full sm:w-auto" onClick={() => openDialog()}>
            <Plus className="w-4 h-4 mr-2" />
            Nova Música
          </Button>
        </div>

        {/* Search */}
        <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <Input
            placeholder="Buscar por título ou artista..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:max-w-sm"
          />
        </div>

        {/* Music List */}
        <div className="space-y-3">
          {isLoading ? (
            <>
              {[1, 2, 3, 4].map(i => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </>
          ) : filteredMusicas.length === 0 ? (
            <Card className="border-0 shadow-lg">
              <CardContent className="py-12 text-center">
                <Music className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
                <h3 className="text-lg font-semibold mb-2">
                  {searchTerm ? 'Nenhuma música encontrada' : 'Nenhuma música cadastrada'}
                </h3>
                {!searchTerm && (
                  <p className="text-muted-foreground">
                    Clique em "Nova Música" para começar.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredMusicas.map((musica, index) => (
              <Card
                key={musica.id}
                className="border-0 shadow-md hover:shadow-lg transition-shadow animate-slide-up"
                style={{ animationDelay: `${(index + 2) * 0.05}s` }}
              >
                <CardContent className="p-3 sm:p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="flex items-start sm:items-center gap-3 sm:gap-4 flex-1 min-w-0">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-primary flex items-center justify-center shrink-0">
                        <Music className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2 flex-wrap">
                          <h3 className="font-semibold leading-snug break-words min-w-0">{musica.titulo}</h3>
                          {musica.letra && (
                            <Badge variant="secondary" className="shrink-0">
                              <FileText className="w-3 h-3 mr-1" />
                              Cifra
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground leading-snug break-words">
                          {musica.artista || 'Artista desconhecido'}
                          {musica.tom && ` • Tom: ${musica.tom}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1 shrink-0 border-t border-border/50 pt-2 sm:border-0 sm:pt-0">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-9 w-9"
                        onClick={() => openLetraDialog(musica)}
                        title="Editar letra/cifra"
                      >
                        <FileText className="w-4 h-4" />
                      </Button>
                      {musica.link && (
                        <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                          <a href={musica.link} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => openDialog(musica)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(musica.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Edit Music Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-serif">
                {editingMusica ? 'Editar Música' : 'Nova Música'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="titulo">Título *</Label>
                <Input
                  id="titulo"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Nome da música"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="artista">Artista</Label>
                <Popover open={artistaPopoverOpen} onOpenChange={setArtistaPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={artistaPopoverOpen}
                      className="w-full justify-between font-normal"
                    >
                      {artista || "Selecione ou digite um artista..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput 
                        placeholder="Buscar ou adicionar artista..." 
                        value={artista}
                        onValueChange={setArtista}
                      />
                      <CommandList>
                        <CommandEmpty>
                          <div className="py-2 px-4 text-sm">
                            {artista.trim() ? (
                              <Button
                                variant="ghost"
                                className="w-full justify-start"
                                onClick={() => {
                                  setArtistaPopoverOpen(false);
                                }}
                              >
                                <Plus className="mr-2 h-4 w-4" />
                                Adicionar "{artista}"
                              </Button>
                            ) : (
                              "Digite o nome do artista"
                            )}
                          </div>
                        </CommandEmpty>
                        <CommandGroup heading="Artistas cadastrados">
                          {existingArtists.map((artist) => (
                            <CommandItem
                              key={artist}
                              value={artist}
                              onSelect={(currentValue) => {
                                setArtista(currentValue);
                                setArtistaPopoverOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  artista === artist ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {artist}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="tom">Tom</Label>
                  <Input
                    id="tom"
                    value={tom}
                    onChange={(e) => setTom(e.target.value)}
                    placeholder="Ex: G, Am, D"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="link">Link</Label>
                  <Input
                    id="link"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="YouTube, Cifra..."
                  />
                </div>
              </div>
              <Button
                className="w-full"
                variant="gradient"
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? 'Salvando...' : editingMusica ? 'Salvar Alterações' : 'Cadastrar Música'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Letra/Cifra Dialog */}
        <Dialog open={isLetraDialogOpen} onOpenChange={setIsLetraDialogOpen}>
          <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-4xl h-[88vh] sm:h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="font-serif flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Letra / Cifra - {letraMusica?.titulo}
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 flex flex-col gap-4 mt-4 min-h-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {letraMusica?.artista && (
                  <span>Artista: {letraMusica.artista}</span>
                )}
                {letraMusica?.tom && (
                  <span>Tom: {letraMusica.tom}</span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <Textarea
                  value={letra}
                  onChange={(e) => setLetra(e.target.value)}
                  placeholder={`Cole aqui a letra e/ou cifra da música...\n\nExemplo:\n\n[Intro] G  D  Em  C\n\n        G                D\nAqui começa a primeira linha\n        Em               C\nE continua a segunda linha\n\n[Refrão]\n        G        D\nEste é o refrão\n        Em       C\nQue todos cantam`}
                className="h-full min-h-[300px] sm:min-h-[400px] font-mono text-sm resize-none"
                />
              </div>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-3">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setIsLetraDialogOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  variant="gradient"
                  className="w-full sm:w-auto"
                  onClick={handleSaveLetra}
                  disabled={isSavingLetra}
                >
                  {isSavingLetra ? 'Salvando...' : 'Salvar Letra/Cifra'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
