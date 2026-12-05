import ProjectsPage, { projectsMetadata } from "../ProjectsPage";

export function generateMetadata({ searchParams }) {
  return projectsMetadata(searchParams, true);
}

export default function VideosPage({ searchParams }) {
  return <ProjectsPage searchParams={searchParams} videoView />;
}
