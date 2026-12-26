import { ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  Music2,
  Calendar,
  Music,
  Settings,
  LogOut,
  Menu,
  ChevronRight,
  ListOrdered,
  MoreHorizontal,
  LayoutDashboard
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/ThemeToggle';

interface AppLayoutProps {
  children: ReactNode;
}

const navItems = [
  { href: '/dashboard', label: 'Início', icon: LayoutDashboard, adminOnly: false },
  { href: '/escalas', label: 'Escalas', icon: Calendar, adminOnly: false },
  { href: '/ordens-culto', label: 'Ordem de Culto', icon: ListOrdered, adminOnly: false },
  { href: '/musicas', label: 'Músicas', icon: Music, adminOnly: true },
  { href: '/configuracoes', label: 'Configurações', icon: Settings, adminOnly: true },
];

export default function AppLayout({ children }: AppLayoutProps) {
  const { profile, isAdmin, canViewOrdensCulto, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const filteredNavItems = navItems.filter((item) => {
    if (item.href === '/ordens-culto' && !isAdmin && !canViewOrdensCulto) {
      return false;
    }
    return !item.adminOnly || isAdmin;
  });
  const primaryMobileItems = filteredNavItems.filter((item) =>
    ['/dashboard', '/escalas', '/ordens-culto'].includes(item.href),
  );
  const hasMobileBottomNav = isAdmin || primaryMobileItems.length > 1;

  const NavLinks = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className={cn("space-y-1", mobile && "mt-8")}>
      {filteredNavItems.map((item) => {
        const isActive = location.pathname === item.href || location.pathname.startsWith(item.href + '/');
        return (
          <Link
            key={item.href}
            to={item.href}
            onClick={() => mobile && setIsOpen(false)}
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200",
              isActive
                ? "bg-primary text-primary-foreground shadow-md"
                : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
            )}
          >
            <item.icon className="w-5 h-5" />
            {item.label}
            {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-b">
        <div className="flex items-center justify-between px-3 h-16">
          {isAdmin && (
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Abrir menu">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-4">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center">
                    <Music2 className="w-5 h-5 text-primary-foreground" />
                  </div>
                  <div>
                    <h2 className="font-serif font-semibold">Harmonic</h2>
                  </div>
                </div>
                <NavLinks mobile />
              </SheetContent>
            </Sheet>
          )}

          <div className="flex items-center gap-2">
            <Music2 className="w-6 h-6 text-primary" />
            <span className="font-serif font-semibold">Harmonic</span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-11 w-11 rounded-full" aria-label="Abrir opções da conta">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {profile?.nome ? getInitials(profile.nome) : '?'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span>{profile?.nome}</span>
                    <span className="text-xs text-muted-foreground font-normal capitalize">
                      {isAdmin ? 'Administrador' : 'Membro'}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation keeps the most common destinations visible. */}
      {hasMobileBottomNav && (
        <nav className="fixed inset-x-0 bottom-0 z-50 flex h-[72px] items-stretch border-t bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden" aria-label="Navegação principal">
          {primaryMobileItems.map((item) => {
          const active = location.pathname === item.href || location.pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors',
                active ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="truncate">{item.href === '/escalas' ? 'Minha agenda' : item.label}</span>
            </Link>
          );
          })}
          {isAdmin && (
            <button
              type="button"
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground"
              onClick={() => setIsOpen(true)}
              aria-label="Abrir mais opções"
            >
              <MoreHorizontal className="h-5 w-5" />
              <span>Mais</span>
            </button>
          )}
        </nav>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:flex lg:flex-col bg-card border-r">
        <div className="flex items-center justify-between px-6 h-20 border-b">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
              <Music2 className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-serif font-bold text-lg">Harmonic</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex-1 px-4 py-6 overflow-y-auto">
          <NavLinks />
        </div>

        <div className="p-4 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-start gap-3 h-auto p-3"
              >
                <Avatar className="w-10 h-10">
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {profile?.nome ? getInitials(profile.nome) : '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start text-left">
                  <span className="font-medium text-sm">{profile?.nome}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {isAdmin ? 'Administrador' : 'Membro'}
                  </span>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className={cn('min-h-screen pt-16 lg:pt-0 lg:pb-0', hasMobileBottomNav && 'pb-[calc(72px+env(safe-area-inset-bottom))]')}>
          {children}
        </div>
      </main>
    </div>
  );
}
