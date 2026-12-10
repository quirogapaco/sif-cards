import { NavLink, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { ADMIN_NAV_ITEMS } from '../../config/adminNav';
import { useAuth } from '../../context/AuthContext';
const sifGold = '/sif_gold.png';

interface AdminSidebarProps {
  expanded: boolean;
  onClose: () => void;
}

/**
 * Sidebar del Panel SuperAdmin SIF.
 *
 * Comportamiento:
 * - Mobile (<lg): drawer overlay que desliza desde la izquierda.
 * - Desktop (lg+): inline; alterna entre ancho completo (w-60)
 *   e icono-solo (w-14) con transición suave.
 *
 * USA EXCLUSIVAMENTE tokens sif-* — NUNCA card-*.
 */
export default function AdminSidebar({ expanded, onClose }: AdminSidebarProps) {
  const location = useLocation();
  const { userRole, user } = useAuth();

  return (
    <aside
      className={[
        // ── Posicionamiento base ──
        'z-[100] lg:z-30 flex h-full shrink-0 flex-col border-r border-sif-border bg-sif-surface shadow-2xl lg:shadow-none',
        'transition-all duration-300 ease-in-out',
        // ── Mobile: drawer overlay ──
        'fixed inset-y-0 left-0 lg:relative lg:inset-auto',
        // ── Ancho según estado ──
        expanded ? 'w-[280px] sm:w-72' : '-translate-x-full lg:translate-x-0 lg:w-16',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* ── Logo / Branding ── */}
      <div className="relative flex flex-col items-center justify-center border-b border-sif-border px-4 py-5">
        {expanded ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <a href="https://sifcards.com" target="_blank" rel="noopener noreferrer" className="block">
              <img
                src={sifGold}
                alt="SIF Cards"
                draggable={false}
                className="h-16 w-auto object-contain transition-transform hover:scale-105"
              />
            </a>
            <span
              className="text-[11px] font-semibold uppercase tracking-widest"
              style={{ fontFamily: '"Montserrat", sans-serif', color: 'var(--sif-gold)' }}
            >
              SHARING IS FAST
            </span>
          </div>
        ) : (
          <a href="https://sifcards.com" target="_blank" rel="noopener noreferrer" className="block">
            <img
              src={sifGold}
              alt="SIF Cards"
              draggable={false}
              className="h-9 w-9 object-contain transition-transform hover:scale-105"
            />
          </a>
        )}

        {/* Botón cerrar — solo mobile */}
        <button
          onClick={onClose}
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-sif-muted hover:text-sif-text lg:hidden"
          aria-label="Cerrar menú"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Navegación ── */}
      <nav className="flex flex-col gap-1 overflow-y-auto overflow-x-hidden p-3 pt-4">
        {expanded && (
          <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-sif-muted">
            Panel de Control
          </p>
        )}

        {ADMIN_NAV_ITEMS.filter(
          (item) => !item.allowedRoles || (userRole && item.allowedRoles.includes(userRole))
        ).map(({ id, label, path, icon: Icon }) => {
          const isPrueba = id === 'prueba';
          const isActive = location.pathname.startsWith(path);

          return (
            <NavLink
              key={id}
              to={path}
              id={`sidebar-nav-${id}`}
              onClick={() => {
                // Cierra el drawer en mobile al navegar
                if (window.innerWidth < 1024) onClose();
              }}
              title={!expanded ? label : undefined}
              className={[
                'group flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-sif-surface-subtle text-sif-text'
                  : 'text-sif-muted hover:bg-sif-surface-subtle hover:text-sif-text',
                isPrueba && expanded ? 'mt-2 border border-dashed border-sif-border' : '',
                isPrueba && !expanded ? 'mt-2' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                isActive
                  ? { boxShadow: 'inset 3px 0 0 var(--sif-gold)' }
                  : {}
              }
            >
              <Icon
                className="h-4 w-4 shrink-0 transition-colors"
                style={isActive ? { color: 'var(--sif-gold)' } : {}}
              />

              {/* Label — solo expandido */}
              <span
                className={`ml-3 flex-1 truncate transition-all duration-200 ${
                  expanded ? 'opacity-100' : 'w-0 opacity-0 overflow-hidden'
                }`}
              >
                {label}
              </span>

              {/* Badge "Dev" — solo expandido + prueba */}
              {isPrueba && expanded && (
                <span
                  className="ml-auto rounded px-1 py-px text-[8px] font-bold uppercase tracking-wider"
                  style={{
                    background: 'rgba(212,175,55,0.12)',
                    color: 'var(--sif-gold)',
                  }}
                >
                  Dev
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* ── Footer del sidebar (solo expandido) ── */}
      <div className="mt-auto border-t border-sif-border p-3">
        <div className={`flex items-center ${expanded ? 'gap-2.5' : 'justify-center'}`}>
          {user?.user_metadata?.avatar_url ? (
            <img
              src={user.user_metadata.avatar_url}
              alt={user.user_metadata?.full_name || 'Usuario'}
              className="h-8 w-8 shrink-0 rounded-full object-cover border border-sif-gold/50"
            />
          ) : (
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sif-border text-[11px] font-bold text-sif-text uppercase"
              style={{
                background:
                  'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(226,232,240,0.12))',
              }}
            >
              {user?.user_metadata?.full_name
                ? user.user_metadata.full_name.charAt(0)
                : user?.email?.charAt(0) || 'U'}
            </div>
          )}
          {expanded && user && (
            <div className="min-w-0 overflow-hidden">
              <p className="truncate text-xs font-semibold text-sif-text">
                {user.user_metadata?.full_name || 'Admin'}
              </p>
              <p className="truncate text-[10px] text-sif-muted">{user.email}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
