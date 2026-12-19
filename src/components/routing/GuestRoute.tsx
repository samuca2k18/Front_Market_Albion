import { Navigate, Outlet, useLocation, type Location } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { hasKnownSession } from '../../api/client';
import { getSafeReturnTo } from '../../utils/returnTo';

export function GuestRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  // Só segura a tela quando este navegador já tinha login: evita mostrar a página
  // de visitante e logo depois pular para o dashboard. Quem chega pela primeira vez
  // vê a página na hora, sem esperar o /refresh (que leva segundos com a API fria);
  // se aparecer uma sessão, o redirecionamento abaixo acontece quando ela chegar.
  if (isBootstrapping && hasKnownSession()) {
    return (
      <div className="w-full py-12 text-center text-sm text-muted-foreground">
        {t('common.loadingPage')}
      </div>
    );
  }

  // Se já estiver logado, não faz sentido ver login/cadastro
  if (isAuthenticated) {
    const searchParams = new URLSearchParams(location.search);
    const returnTo = getSafeReturnTo(searchParams.get('returnTo'));
    const from = (location.state as { from?: Location } | null)?.from;
    const fromPath =
      from != null ? `${from.pathname}${from.search || ''}` : null;
    const redirectTo = returnTo ?? fromPath ?? '/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
