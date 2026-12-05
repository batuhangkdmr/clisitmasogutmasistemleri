import ProjectsPage, { projectsMetadata } from "./ProjectsPage";

export function generateMetadata({ searchParams }) {
  return projectsMetadata(searchParams);
}

export default ProjectsPage;
