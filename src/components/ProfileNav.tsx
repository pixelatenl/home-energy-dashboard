import { NavLink } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { useModeSearch } from "@/lib/mode"

const ITEMS = [
  { to: "/profile", label: "Profile" },
  { to: "/profile/bill", label: "Estimated bill" },
  { to: "/profile/calibration", label: "Calibration" },
  { to: "/profile/settings", label: "Settings" },
]

// The profile area's navigation, shown instead of the hub's NavBar
// while inside /profile: the same segmented-control idiom, with a
// back control on the left ("Now", pointing at the hub) and then the
// profile items in order. Every link carries the mode param, and
// every item uses NavLink's end behavior so exactly one item is
// active (aria-current lands on it). Active and inactive items share
// the same padding and height, so switching items never shifts the
// layout; the nav wraps in a max-width scroll container to stay
// within the kiosk tablet width.
function ProfileNav() {
  // Links carry the mode param so the global mode survives
  // navigation.
  const modeSearch = useModeSearch()
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap transition focus-visible:outline-none ${
      isActive
        ? "bg-white/20 text-chip-foreground shadow-card"
        : "text-muted-foreground hover:text-foreground"
    }`
  return (
    <nav
      aria-label="Profile navigation"
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-md border p-1"
    >
      <NavLink to={`/${modeSearch}`} end className={linkClass}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Now
      </NavLink>
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={`${item.to}${modeSearch}`}
          end
          className={linkClass}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default ProfileNav
