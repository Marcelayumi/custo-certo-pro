const APP_VERSION = '3.0.0';

const LINKS_INSTITUCIONAIS = [
  { label: 'Política de Privacidade', href: '#' },
  { label: 'Termos de Uso', href: '#' },
  { label: 'Central de Ajuda', href: '#' },
];

/**
 * Assinatura monocromática da Connect365 (sem a versão amarela da marca).
 * Usa currentColor para herdar a cor/opacidade discreta definida via className.
 */
function Connect365Wordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 168 24"
      role="img"
      aria-label="Connect365"
      className={className}
    >
      <text
        x="84"
        y="18"
        textAnchor="middle"
        fontFamily="Poppins, Inter, system-ui, sans-serif"
        fontSize="20"
        fontWeight={700}
        letterSpacing="-0.5"
        fill="currentColor"
      >
        Connect
        <tspan fontWeight={400}>365</tspan>
      </text>
    </svg>
  );
}

export function AppFooter() {
  const ano = new Date().getFullYear();

  return (
    <footer className="mt-16 lg:mt-20 border-t border-border/60 bg-muted/30">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 py-12 text-center">
        {/* Assinatura institucional Connect365 */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground/70">
            Desenvolvido por
          </span>
          <Connect365Wordmark className="h-5 w-auto text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">Versão {APP_VERSION}</p>
        </div>

        {/* Links institucionais (placeholders preparados para futuras rotas) */}
        <nav className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
          {LINKS_INSTITUCIONAIS.map((link, i) => (
            <span key={link.label} className="flex items-center gap-x-3">
              <a
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
              {i < LINKS_INSTITUCIONAIS.length - 1 && (
                <span aria-hidden="true" className="text-muted-foreground/40">
                  •
                </span>
              )}
            </span>
          ))}
        </nav>

        {/* Direitos autorais */}
        <p className="text-[11px] leading-relaxed text-muted-foreground/70">
          © {ano} Connect365.
          <span className="hidden sm:inline"> </span>
          <br className="sm:hidden" />
          Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
