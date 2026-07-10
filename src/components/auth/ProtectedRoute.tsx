import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { ChefHat } from 'lucide-react';

import { useAuth } from '@/auth/AuthProvider';



export default function ProtectedRoute() {

  const { isAuthenticated, loading } = useAuth();

  const location = useLocation();



  if (loading) {

    return (

      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background p-4">

        <ChefHat className="text-primary animate-pulse" size={32} />

        <p className="text-sm text-muted-foreground">Verificando sessão...</p>

      </div>

    );

  }



  if (!isAuthenticated) {

    return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  }



  return <Outlet />;

}


