import type { LucideIcon } from "lucide-react"
import {
  Battery,
  Calendar,
  Flame,
  Hammer,
  House,
  Map,
  Plug,
  Ruler,
  Sun,
} from "lucide-react"
import PageLayout from "@/components/PageLayout"
import PanelHeader from "@/components/PanelHeader"
import ProfileNav from "@/components/ProfileNav"
import { Card, CardContent } from "@/components/ui/card"

// The small marker chip, the shared Chip class.
const CHIP =
  "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-chip-foreground"

interface HouseFact {
  icon: LucideIcon
  label: string
  value: string
  // Optional muted sub-row beneath the main row: one line of smaller
  // muted text with the installation detail of the fact.
  detail?: string
}

// The house's fixed facts, one definition-list row each: a small
// icon + muted label on the left, the regular-weight value on the
// right. The house facts lead the list; facts with more detail carry
// a sub-row. All values are fixed house and installation facts.
const FACTS: HouseFact[] = [
  { icon: Ruler, label: "Living space", value: "182 m2" },
  { icon: Map, label: "Land", value: "336 m2" },
  { icon: Hammer, label: "Built", value: "1970" },
  {
    icon: Sun,
    label: "Solar",
    value: "8160 Wp",
    detail: "21 panels, 12 east and 9 west",
  },
  { icon: Battery, label: "Battery", value: "7.3 kWh Anker" },
  {
    icon: Flame,
    label: "Heat pump",
    value: "Daikin Altherma hybrid (8 kW class, installed December 2023)",
    detail: "Electrical draw 1.7 to 2.0 kW nominal, 18 A max (20 A fuse)",
  },
  { icon: Plug, label: "Smart plugs", value: "Connected" },
  { icon: Calendar, label: "Data since", value: "10 October 2026" },
]

// The /profile landing page: a designed, read-only house profile
// summary. The hero photo box reserves its height up front, so
// dropping public/house.jpg in later (as an <img src="/house.jpg">
// with object-cover filling this same box, referenced by URL, not
// bundled) causes no layout shift. The file is absent on purpose for
// now, so a muted placeholder with a house icon and the caption
// stands in. No editing or upload UI, no server calls.
function ProfilePage() {
  return (
    <PageLayout
      nav={<ProfileNav />}
      title="Profile"
      subtitle="Your house, estimated bill, calibration and settings"
    >
      <Card>
        {/* The hero photo slot: fixed height, full card width, flush
            against the card's rounded top corners (the Card's
            overflow-hidden clips it). Negative margins cancel the
            card's own padding so the block spans edge to edge, the
            same flush look the Card's img:first-child rule gives a
            real photo. */}
        <div className="-mx-(--card-spacing) -mt-(--card-spacing) flex h-44 items-center justify-center bg-muted/40 sm:h-56">
          <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
            <House className="size-8" aria-hidden="true" />
            <p className="text-xs">Add public/house.jpg</p>
          </div>
        </div>
        <PanelHeader
          icon={House}
          title="House profile"
          chip={<span className={CHIP}>Read-only</span>}
          description="The house this dashboard measures and how far its data history reaches."
        />
        <CardContent>
          <dl className="space-y-3">
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <fact.icon className="size-4" aria-hidden="true" />
                    {fact.label}
                  </dt>
                  <dd className="text-right text-sm text-foreground">
                    {fact.value}
                  </dd>
                </div>
                {/* The sub-row sits under the main row, aligned with
                    the label text (icon width + gap), in the same
                    smaller muted style for every fact. */}
                {fact.detail != null && (
                  <dd className="mt-0.5 pl-6 text-xs text-muted-foreground">
                    {fact.detail}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-muted-foreground">
            First full calendar month of data is November 2026
          </p>
        </CardContent>
      </Card>
    </PageLayout>
  )
}

export default ProfilePage
