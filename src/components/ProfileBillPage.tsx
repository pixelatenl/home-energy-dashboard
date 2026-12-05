import EstimatedBillCard from "@/components/EstimatedBillCard"
import PageLayout from "@/components/PageLayout"
import ProfileNav from "@/components/ProfileNav"

// The estimated bill as its own profile-area page: the live bill card
// alone, under the profile navigation. The card carries its own month
// selector (URL-persisted), so the page has no period navigator.
function ProfileBillPage() {
  return (
    <PageLayout
      nav={<ProfileNav />}
      title="Estimated bill"
      subtitle="The estimated monthly bill from measured data"
    >
      <EstimatedBillCard />
    </PageLayout>
  )
}

export default ProfileBillPage
