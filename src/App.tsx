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
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/ingredientes" element={<Ingredientes />} />
            <Route path="/produtos" element={<Produtos />} />
            <Route path="/fichas-tecnicas" element={<FichaTecnica />} />
            <Route path="/custos" element={<Custos />} />
            <Route path="/precificacao" element={<Precificacao />} />
            <Route path="/metas" element={<MetasCrescimento />} />
            <Route path="/relatorios" element={<Relatorios />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
