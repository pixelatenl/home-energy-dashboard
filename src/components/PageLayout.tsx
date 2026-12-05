import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import AvatarLink from "@/components/AvatarLink"
import BrandLogo from "@/components/BrandLogo"
import HeaderClockWeather from "@/components/HeaderClockWeather"
import NavBar from "@/components/NavBar"
import { useModeSearch } from "@/lib/mode"

// Shared page shell: the page header (logo, title, subtitle, an
// optional header note on the right of that text, and the actions on
// the far right), the tab row with a per-page toolbar on its right, the
// content area and the site footer with the secondary links. The brand
// logo always appears in the header - pages rarely pass their own
// logo, so the slot only exists to override it. The tab row's nav
// defaults to the hub's NavBar; an area (like Profile) passes its own
// nav. Pages pass their content as children; the header and toolbar
// slots keep each page's own controls (data-freshness stamp, insight
// pill, range selector, debug buttons).
function PageLayout({
  logo,
  title,
  subtitle,
  headerNote,
  actions,
  toolbar,
  nav,
  children,
}: {
  logo?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  headerNote?: ReactNode
  actions?: ReactNode
  toolbar?: ReactNode
  // The tab row's navigation: the hub's NavBar by default, an area
  // nav (the profile area's ProfileNav) when passed.
  nav?: ReactNode
  children: ReactNode
}) {
  // Footer links carry the mode param so the global mode survives
  // navigation through the utility pages too.
  const modeSearch = useModeSearch()
  return (
    <div className="min-h-screen">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-4 px-3 py-4 sm:px-6">
          {/* The left cluster: the brand logo with the title and
              subtitle, and the header note on the right of that text -
              the hub's "Updated HH:MM" freshness stamp reads here,
              next to the greeting instead of at the far right. */}
          <div className="flex items-center gap-3">
            {logo ?? <BrandLogo className="h-10 w-10" />}
            <div>
              <h1 className="text-xl font-semibold">{title}</h1>
              {subtitle != null &&
                (typeof subtitle === "string" ? (
                  <p className="text-sm text-muted-foreground">{subtitle}</p>
                ) : (
                  subtitle
                ))}
            </div>
            {headerNote != null && headerNote}
          </div>
          {/* The right cluster: the page's own actions - the debug
              page's buttons - then the clock and current outdoor
              temperature, sized for the hallway tablet in kiosk mode,
              with the profile avatar at the far right again. The
              cluster always renders so the actions and the avatar
              keep their place on pages without any. */}
          <div className="flex items-center gap-3">
            {actions != null && actions}
            <HeaderClockWeather />
            <AvatarLink />
          </div>
        </div>
      </header>

      <div className="px-3 pt-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {nav ?? <NavBar />}
          {toolbar != null && toolbar}
        </div>
      </div>

      {/* One whitespace rhythm everywhere: the space between stacked
          cards matches the stats cluster's own gap-4, so every
          card-to-card distance on every tab is the same. */}
      <main className="space-y-4 px-3 pt-4 pb-8 sm:px-6">{children}</main>

      <footer className="border-t">
        <div className="flex flex-wrap items-center gap-4 px-3 py-4 text-sm sm:px-6">
          <Link
            to={`/architecture${modeSearch}`}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Architecture
          </Link>
          <Link
            to={`/debug${modeSearch}`}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            API debug
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default PageLayout
