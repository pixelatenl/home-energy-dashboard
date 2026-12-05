import type { LucideIcon } from "lucide-react"
import { Settings, SlidersHorizontal } from "lucide-react"
import PageLayout from "@/components/PageLayout"
import PanelHeader from "@/components/PanelHeader"
import ProfileNav from "@/components/ProfileNav"
import { Card, CardContent } from "@/components/ui/card"

// One placeholder section of the profile area.
interface ProfileSection {
  icon: LucideIcon
  title: string
  subtitle: string
  description: string
  note?: string
}

const CALIBRATION_SECTION: ProfileSection = {
  icon: SlidersHorizontal,
  title: "Calibration",
  subtitle: "Compare the estimated bill against the real Zonneplan bill",
  description:
    "Compare the estimated bill against the real Zonneplan bill and calibrate the model.",
  note: "First full calendar month of data is November 2026",
}

const SETTINGS_SECTION: ProfileSection = {
  icon: Settings,
  title: "Settings",
  subtitle: "Preferences and assumptions",
  description: "Preferences and assumptions.",
}

// One stub card: the shared panel header (icon, title, muted
// description of the intended content) over the placeholder body -
// the "Coming soon" line in the usual subtle placeholder style, plus
// an optional muted note on what is still missing.
function PlaceholderCard({ section }: { section: ProfileSection }) {
  return (
    <Card>
      <PanelHeader
        icon={section.icon}
        title={section.title}
        description={section.description}
      />
      <CardContent>
        <p className="text-sm text-subtle-foreground">Coming soon</p>
        {section.note != null && (
          <p className="mt-1 text-xs text-muted-foreground">{section.note}</p>
        )}
      </CardContent>
    </Card>
  )
}

// The calibration and settings spokes, each as its own page under the
// profile navigation, placeholder cards for now.
function ProfileCalibrationPage() {
  return (
    <PageLayout
      nav={<ProfileNav />}
      title={CALIBRATION_SECTION.title}
      subtitle={CALIBRATION_SECTION.subtitle}
    >
      <PlaceholderCard section={CALIBRATION_SECTION} />
    </PageLayout>
  )
}

function ProfileSettingsPage() {
  return (
    <PageLayout
      nav={<ProfileNav />}
      title={SETTINGS_SECTION.title}
      subtitle={SETTINGS_SECTION.subtitle}
    >
      <PlaceholderCard section={SETTINGS_SECTION} />
    </PageLayout>
  )
}

export { ProfileCalibrationPage, ProfileSettingsPage }
