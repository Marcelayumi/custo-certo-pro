import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Carrot, 
  Package, 
  FileText, 
  Calculator,
  Menu,
  X,
  ChefHat,
  Settings,
  Target,
  BarChart3
} from 'lucide-react';
import { LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/AuthProvider';
import { useNomeUsuarioExibicao } from '@/hooks/useNomeUsuarioExibicao';
import { AppFooter } from '@/components/layout/AppFooter';

const menuItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/ingredientes', icon: Carrot, label: 'Ingredientes e Embalagens' },
  { to: '/produtos', icon: Package, label: 'Produtos' },
  { to: '/fichas-tecnicas', icon: FileText, label: 'Ficha Técnica' },
  { to: '/custos', icon: Settings, label: 'Custos Fixos e Variáveis' },
  { to: '/precificacao', icon: Calculator, label: 'Precificar Produto' },
  { to: '/metas', icon: Target, label: 'Metas & Crescimento' },
  { to: '/relatorios', icon: BarChart3, label: 'Central de Relatórios' },
];

export function AppLayout() {
  const [menuAberto, setMenuAberto] = useState(false);
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { nomeExibicao, iniciais } = useNomeUsuarioExibicao();

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-sidebar border-b border-sidebar-border h-14 flex items-center px-4">
        <button
          onClick={() => setMenuAberto(!menuAberto)}
          className="p-2 text-sidebar-foreground hover:bg-sidebar-accent rounded-lg transition-colors"
        >
          {menuAberto ? <X size={24} /> : <Menu size={24} />}
        </button>
        <div className="flex items-center gap-2 ml-3">
          <ChefHat className="text-primary" size={24} />
          <span className="font-display font-bold text-sidebar-foreground">CustoCerto</span>
        </div>
      </header>

      {menuAberto && (
        <div 
          className="lg:hidden fixed inset-0 bg-foreground/50 z-40"
          onClick={() => setMenuAberto(false)}
        />
      )}

      <aside className={cn(
        "fixed top-0 left-0 z-50 h-full w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300",
        "lg:translate-x-0",
        menuAberto ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <ChefHat className="text-primary-foreground" size={22} />
            </div>
            <div>
              <h1 className="font-display font-bold text-sidebar-foreground text-lg">CustoCerto</h1>
              <p className="text-xs text-sidebar-foreground/60">Gestão de Custos</p>
            </div>
          </div>
        </div>

        {user?.nome && nomeExibicao && (
          <div className="px-3 pt-3">
            <div className="flex items-center gap-3 rounded-lg bg-sidebar-accent/60 px-3 py-2.5">
              <div className="w-9 h-9 shrink-0 rounded-full bg-primary/20 text-sidebar-primary flex items-center justify-center text-sm font-semibold">
                {iniciais}
              </div>
              <p className="text-sm font-medium text-sidebar-foreground truncate" title={nomeExibicao}>
                {nomeExibicao}
              </p>
            </div>
          </div>
        )}

        <nav className="p-3 space-y-1">
          {menuItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuAberto(false)}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
                "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                isActive && "bg-sidebar-accent text-sidebar-primary font-medium"
              )}
            >
              <item.icon size={20} />
              <span className="text-sm">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-sidebar-border">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
            onClick={handleLogout}
          >
            <LogOut size={16} className="mr-2" />
            Sair
          </Button>
          <p className="text-[10px] text-sidebar-foreground/50 text-center mt-3">
            Versão 3.0.0
          </p>
        </div>
      </aside>

      <main className="lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <div className="flex-1 p-4 lg:p-8">
          <Outlet />
        </div>
        <AppFooter />
      </main>
    </div>
  );
}
