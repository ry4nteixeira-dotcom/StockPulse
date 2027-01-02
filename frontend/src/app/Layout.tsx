import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, ChartColumn, House, LogOut, Package, User, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router'

import { usePublicConfig } from '../features/auth/publicConfig'
import { useLogout, type Me } from '../features/auth/session'
import { ROLE_LABELS } from '../features/users/api'
import { navigationFor, tabFor } from './navigation'
import { prefetchScreen, WARM_SCREENS } from './prefetch'

const ICONS: Record<string, LucideIcon> = {
  '/': House,
  '/produtos': Package,
  '/movimentacoes': ArrowLeftRight,
  '/relatorios': ChartColumn,
  '/conta': User,
}

export function Layout({ me }: { me: Me }) {
  const logout = useLogout()
  const client = useQueryClient()
  // Entre apontar e clicar há tempo para os dados chegarem: a tela já abre pronta.
  const ahead = (path: string) => {
    const go = () => void prefetchScreen(client, path)
    return { onPointerEnter: go, onPointerDown: go, onFocus: go }
  }
  useEffect(() => {
    const timer = setTimeout(async () => {
      for (const path of WARM_SCREENS) await prefetchScreen(client, path)
    }, 1500)
    return () => clearTimeout(timer)
  }, [client])
  const retention = usePublicConfig().data?.retention_days
  const content = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const previous = useRef(pathname)
  const items = navigationFor(me.user.role)
  const tabs = items.filter((item) => item.tab)
  const tab = tabs.findIndex((item) => item.to === tabFor(pathname))
  const bar = useRef<HTMLElement>(null)
  const [pill, setPill] = useState('inset(0 100% 0 0)')

  // A marca da tela atual desliza até o novo item. Recorte, para não mexer no layout.
  useLayoutEffect(() => {
    const nav = bar.current
    if (!nav) return
    const place = () => {
      const current = nav.querySelector<HTMLElement>('[aria-current=page]')
      if (!current) return setPill('inset(0 100% 0 0)')
      const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = current
      setPill(
        `inset(${top}px ${nav.offsetWidth - left - width}px ${nav.offsetHeight - top - height}px ${left}px round 8px)`,
      )
    }
    place()
    const resize = new ResizeObserver(place)
    resize.observe(nav)
    void document.fonts.ready.then(place)
    return () => resize.disconnect()
  }, [pathname])

  // Ao trocar de tela, o foco vai para o conteúdo, como numa navegação comum.
  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    content.current?.focus({ preventScroll: true })
    // Ao voltar, o navegador devolve a posição em que a pessoa estava.
    if (navigation !== 'POP') scrollTo(0, 0)
  }, [pathname, navigation])
  return (
    <div className="min-h-dvh pb-28 md:pb-0">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:block focus:bg-sheet focus:px-4 focus:py-3"
      >
        Pular para o conteúdo
      </a>
      <header className="z-20 px-3 pt-3 sm:px-6 md:sticky md:top-0">
        <div className="glass mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 rounded-surface py-1.5 pr-1.5 pl-5">
          <div className="min-w-0 flex-1 md:flex-none">
            <p className="condensed text-2xl leading-tight font-bold">StockPulse</p>
            <p className="truncate text-xs text-ink/70 md:max-w-44" title={me.company.name}>
              {me.company.name}
            </p>
          </div>
          <nav ref={bar} aria-label="Principal" className="relative hidden flex-1 flex-wrap gap-1 md:flex">
            <span
              aria-hidden
              className="absolute inset-0 bg-action transition-[clip-path] duration-300 ease-out motion-reduce:transition-none"
              style={{ clipPath: pill }}
            />
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                {...ahead(item.to)}
                className={({ isActive }) =>
                  `relative flex min-h-11 items-center rounded-control px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
                    isActive ? 'text-white' : 'text-ink/75 hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <p className="hidden text-right text-sm leading-tight xl:block">
            {me.user.name}
            <span className="block text-xs text-ink/70">{ROLE_LABELS[me.user.role]}</span>
          </p>
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="flex min-h-11 items-center gap-2 rounded-control border border-ink/25 px-4 transition-colors duration-150 hover:bg-ink/10"
          >
            <LogOut aria-hidden size={16} /> Sair
          </button>
        </div>
      </header>
      {/* O aviso fica em Conta; quem pode perder os dados também o vê no Início. */}
      {(pathname === '/conta' ? me.company.is_demo || retention : pathname === '/' && !me.company.is_demo && retention) && (
        <p className="mx-auto max-w-6xl px-4 pt-3 text-sm text-ink/70 sm:px-6">
          {me.company.is_demo
            ? 'Demonstração: os dados são restaurados periodicamente. Usuários e senhas não mudam.'
            : `Empresa de teste: será apagada ${retention} dias após o cadastro.`}
        </p>
      )}
      {logout.isError && (
        <p role="alert" className="px-6 py-2 text-danger">
          Não foi possível sair. Tente novamente.
        </p>
      )}
      <div id="conteudo" ref={content} tabIndex={-1} className="outline-none">
        <Outlet />
      </div>
      <nav
        aria-label="Principal"
        className="glass fixed inset-x-2.5 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-10 rounded-surface p-1.5 md:hidden"
      >
        <div className="relative flex">
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-control bg-action transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${100 / tabs.length}%`, transform: `translateX(${100 * tab}%)`, opacity: tab < 0 ? 0 : 1 }}
          />
        {tabs.map((item) => {
            const Icon = ICONS[item.to] ?? House
            const active = tabFor(pathname) === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                {...ahead(item.to)}
                className={`relative flex min-h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-control text-xs transition-[color,transform] duration-150 select-none active:scale-95 motion-reduce:transition-none ${
                  active ? 'font-semibold text-white' : 'text-ink/75'
                }`}
              >
                <Icon aria-hidden size={19} />
                {item.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
