import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { clearPageCache } from '@/lib/pageCache';
import InvitationManagement from '@/components/admin/InvitationManagement';
import SpotifySettings from '@/components/spotify/SpotifySettings';
import { MembrosManager } from '@/pages/Membros';
import {
  Settings,
  Loader2,
  Plus,
  Building2,
  UserPlus,
  Music,
  Users,
  Youtube,
} from 'lucide-react';

interface Setor {
  id: string;
  nome: string;
}

export default function Configuracoes() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [setores, setSetores] = useState<Setor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [novoSetorNome, setNovoSetorNome] = useState('');
  const [isCreatingSetor, setIsCreatingSetor] = useState(false);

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
      fetchSetores();
    }
  }, [user, isAdmin]);

  const fetchSetores = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('setores')
        .select('id, nome')
        .order('nome');

      if (error) {
        setSetores([]);
        return;
      }

      setSetores(data || []);
    } catch (error) {
      console.error('Error fetching ministerios:', error);
      setSetores([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSetor = async () => {
    const nome = novoSetorNome.trim();

    if (!nome) {
      toast({
        title: 'Informe o nome',
        description: 'Digite o nome do ministério.',
        variant: 'destructive',
      });
      return;
    }

    setIsCreatingSetor(true);
    try {
      const { error } = await supabase.from('setores').insert({ nome });
      if (error) throw error;

      toast({ title: 'Ministério criado!' });
      setNovoSetorNome('');
      clearPageCache('membros');
      fetchSetores();
    } catch (error: any) {
      toast({
        title: 'Erro ao criar ministério',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsCreatingSetor(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse">Carregando...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 px-3 py-4 sm:p-4 lg:p-8">
        {/* Header compacto */}
        <div className="animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Settings className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
                Configurações
              </h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                Membros, convites, ministérios e integrações
              </p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="membros" className="animate-slide-up space-y-5">
          <div className="overflow-x-auto pb-1">
            <TabsList className="h-auto w-max min-w-full justify-start rounded-xl p-1 sm:w-auto sm:min-w-0">
              <TabsTrigger value="membros" className="gap-2 rounded-lg px-4 py-2.5">
                <Users className="h-4 w-4" />
                Membros
              </TabsTrigger>
              <TabsTrigger value="convites" className="gap-2 rounded-lg px-4 py-2.5">
                <UserPlus className="h-4 w-4" />
                Novos usuários
              </TabsTrigger>
              <TabsTrigger value="ministerios" className="gap-2 rounded-lg px-4 py-2.5">
                <Building2 className="h-4 w-4" />
                Ministérios
              </TabsTrigger>
              <TabsTrigger value="integracoes" className="gap-2 rounded-lg px-4 py-2.5">
                <Music className="h-4 w-4" />
                Integrações
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab: Membros (gestão completa de pessoas) */}
          <TabsContent value="membros" className="mt-0">
            <MembrosManager embedded />
          </TabsContent>

          {/* Tab: Convites (nova forma de cadastro) */}
          <TabsContent value="convites" className="mt-0">
            <InvitationManagement />
          </TabsContent>

          {/* Tab: Ministérios */}
          <TabsContent value="ministerios" className="mt-0">
            <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
              <Card className="shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Plus className="h-5 w-5 text-primary" />
                    Novo ministério
                  </CardTitle>
                  <CardDescription>
                    Crie opções que serão usadas nos membros e nas escalas.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="novo-ministerio">Nome do ministério</Label>
                    <Input
                      id="novo-ministerio"
                      placeholder="Ex: Louvor Kids"
                      value={novoSetorNome}
                      onChange={(e) => setNovoSetorNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateSetor();
                        }
                      }}
                    />
                  </div>
                  <Button className="w-full" variant="gradient" onClick={handleCreateSetor} disabled={isCreatingSetor}>
                    {isCreatingSetor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Criar ministério
                  </Button>
                </CardContent>
              </Card>

              <Card className="shadow-md">
                <CardHeader className="border-b bg-secondary/20">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Building2 className="h-5 w-5 text-primary" />
                    Ministérios cadastrados
                  </CardTitle>
                  <CardDescription>
                    {setores.length} ministério{setores.length === 1 ? '' : 's'} disponível{setores.length === 1 ? '' : 'is'} para vínculo.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 sm:p-6">
                  {isLoading ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {[1, 2, 3, 4, 5, 6].map((item) => (
                        <Skeleton key={item} className="h-14 w-full rounded-xl" />
                      ))}
                    </div>
                  ) : setores.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-background px-4 py-12 text-center text-sm text-muted-foreground">
                      Nenhum ministério cadastrado ainda.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {setores.map((setor) => (
                        <div key={setor.id} className="flex min-h-[56px] items-center gap-3 rounded-xl border bg-background px-4 py-3">
                          <div className="rounded-lg bg-primary/10 p-2 text-primary">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <span className="min-w-0 truncate text-sm font-medium">{setor.nome}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Tab: Integrações (Spotify) */}
          <TabsContent value="integracoes" className="mt-0">
            <div className="grid gap-5 lg:grid-cols-2">
              <SpotifySettings />
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Youtube className="h-5 w-5" style={{ color: '#FF0000' }} />
                    YouTube
                  </CardTitle>
                  <CardDescription>Playlists automáticas do repertório</CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground space-y-2">
                  <p>
                    Não precisa conectar conta. Em cada escala, o botão
                    {' '}<span className="font-medium text-foreground">Criar playlist</span>{' '}
                    gera um link do YouTube com o repertório na ordem.
                  </p>
                  <p>
                    Cada música usa o link cadastrado (quando é do YouTube); as demais são
                    buscadas automaticamente. Dica: preencha o campo de link das músicas para
                    garantir o vídeo certo.
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
