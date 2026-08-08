import { useEffect } from "react";
import { exposeStabilizationOnWindow } from "@/lib/legacy/stabilizationMetrics";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import Dashboard from "@/pages/Dashboard";
import Ingredientes from "@/pages/Ingredientes";
import Produtos from "@/pages/Produtos";
import FichaTecnica from "@/pages/FichaTecnica";
import Precificacao from "@/pages/Precificacao";
import Custos from "@/pages/Custos";
import MetasCrescimento from "@/pages/MetasCrescimento";
import Relatorios from "@/pages/Relatorios";
import CentralImportacao from "@/pages/CentralImportacao";
import NotFound from "./pages/NotFound";
import Login from "@/pages/Login";
import Cadastro from "@/pages/Cadastro";
import RecuperarSenha from "@/pages/RecuperarSenha";
import ResetarSenha from "@/pages/ResetarSenha";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { AuthProvider } from "@/auth/AuthProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function StabilizationDevBootstrap() {
  useEffect(() => {
    exposeStabilizationOnWindow();
    if (import.meta.env.DEV) {
      console.info(
        '[CustoCerto estabilização] Relatório DEV: window.__custoCertoStabilization.report()'
      );
    }
  }, []);
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <StabilizationDevBootstrap />
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route path="/recuperar-senha" element={<RecuperarSenha />} />
            <Route path="/resetar-senha" element={<ResetarSenha />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/ingredientes" element={<Ingredientes />} />
                <Route path="/produtos" element={<Produtos />} />
                <Route path="/fichas-tecnicas" element={<FichaTecnica />} />
                <Route path="/custos" element={<Custos />} />
                <Route path="/precificacao" element={<Precificacao />} />
                <Route path="/metas" element={<MetasCrescimento />} />
                <Route path="/relatorios" element={<Relatorios />} />
                <Route path="/importacao" element={<CentralImportacao />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
