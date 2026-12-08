import '../team-assignments.css'
import { useTeamJobsPageModel } from './jobs/useTeamJobsPageModel'
import { renderTeamJobsPage } from './jobs/renderTeamJobsPage'

export default function TeamJobsPage() {
  const model = useTeamJobsPageModel()
  return renderTeamJobsPage(model)
}
