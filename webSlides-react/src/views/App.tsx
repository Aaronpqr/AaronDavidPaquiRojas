import { useMemo } from 'react';
import { useAuthController } from '../controllers/useAuthController';
import { useProjectController } from '../controllers/useProjectController';
import { useExportController, type ExportDeps } from '../controllers/useExportController';
import { useSlideController } from '../controllers/useSlideController';
import { AuthService } from '../infrastructure/AuthService';
import { downloadBlob } from '../infrastructure/downloadBlob';
import { HtmlExporter } from '../infrastructure/HtmlExporter';
import { HttpMicroserviceRepository } from '../infrastructure/HttpMicroserviceRepository';
import { OdpExporterAdapter } from '../infrastructure/OdpExporterAdapter';
import { PptxExporterAdapter } from '../infrastructure/PptxExporterAdapter';
import { printHtml } from '../infrastructure/printHtml';
import type { IAuthService } from '../models/Auth';
import type { IProjectRepository } from '../models/ports/IProjectRepository';
import { formatDate } from '../utils/formatDate';
import { AuthView } from './containers/AuthView';
import { EditorView } from './containers/EditorView';
import { PresentationView } from './containers/PresentationView';
import { ProjectListView } from './containers/ProjectListView';

const defaultAuthService: IAuthService = new AuthService('/api');

// Adaptadores de exportación (también inyectados: la vista no los conoce).
const exportDeps: ExportDeps = {
  exporters: {
    html: new HtmlExporter(),
    pptx: new PptxExporterAdapter(),
    odp: new OdpExporterAdapter(),
  },
  download: downloadBlob,
  print: (html) => printHtml(html),
};

interface WorkspaceProps {
  repository: IProjectRepository;
  userEmail?: string;
  onLogout?: () => void;
}

function Workspace({ repository, userEmail, onLogout }: WorkspaceProps) {
  const projectCtl = useProjectController(repository);
  const { currentProject } = projectCtl;
  const slideCtl = useSlideController({
    project: currentProject,
    saveProject: projectCtl.saveProject,
    projects: projectCtl.projects,
  });
  const exportCtl = useExportController(currentProject, exportDeps);
  const { activeSlide } = slideCtl;

  if (currentProject && activeSlide && slideCtl.isPresentation) {
    return (
      <PresentationView
        slide={activeSlide}
        index={slideCtl.activeIndex}
        total={slideCtl.slides.length}
        author={currentProject.author}
        topic={currentProject.topic}
        date={formatDate(currentProject.createdAt)}
        onNext={slideCtl.nextSlide}
        onPrev={slideCtl.prevSlide}
        onExit={slideCtl.stopPresentation}
      />
    );
  }

  if (currentProject && activeSlide) {
    return (
      <EditorView
        project={currentProject}
        slides={slideCtl.slides}
        activeSlide={activeSlide}
        activeIndex={slideCtl.activeIndex}
        onSelectSlide={slideCtl.selectSlide}
        onAddSlide={slideCtl.addSlide}
        onUpdateSlide={slideCtl.updateSlide}
        onDeleteSlide={slideCtl.deleteSlide}
        onUpdateProject={(changes) => projectCtl.saveProject({ ...currentProject, ...changes })}
        otherProjects={projectCtl.projects
          .filter((p) => p.id !== currentProject.id)
          .map((p) => ({ id: p.id, name: p.name }))}
        onCopySlide={(targetId) => slideCtl.copySlideToProject(activeSlide.id, targetId)}
        onMoveSlide={(targetId) => slideCtl.moveSlideToProject(activeSlide.id, targetId)}
        onExport={(format) => void exportCtl.exportAs(format)}
        exportError={exportCtl.error}
        onPresent={slideCtl.startPresentation}
        onBack={() => projectCtl.selectProject(null)}
      />
    );
  }

  return (
    <ProjectListView
      projects={projectCtl.projects}
      loading={projectCtl.loading}
      error={projectCtl.error}
      onCreate={() => projectCtl.createProject()}
      onOpen={projectCtl.selectProject}
      onDelete={projectCtl.deleteProject}
      userEmail={userEmail}
      onLogout={onLogout}
    />
  );
}

interface AppProps {
  repository?: IProjectRepository;
  authService?: IAuthService | null;
}

export default function App({ repository, authService }: AppProps) {
  // Si en tests se inyecta un repositorio sin authService, se omite la pantalla de login.
  const effectiveAuthService =
    authService !== undefined ? authService : repository ? null : defaultAuthService;

  const auth = useAuthController(effectiveAuthService);

  const effectiveRepository = useMemo<IProjectRepository>(
    () =>
      repository ??
      new HttpMicroserviceRepository('/api', undefined, {
        onUnauthorized: auth.handleUnauthorized,
      }),
    [repository, auth.handleUnauthorized],
  );

  if (effectiveAuthService) {
    if (auth.loading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
          <p className="text-sm font-medium">Verificando sesión…</p>
        </div>
      );
    }

    if (!auth.user) {
      return (
        <AuthView
          submitting={auth.submitting}
          error={auth.error}
          onLogin={auth.login}
          onRegister={auth.register}
          onClearError={auth.clearError}
        />
      );
    }

    return (
      <Workspace
        key={auth.user.id}
        repository={effectiveRepository}
        userEmail={auth.user.email}
        onLogout={() => void auth.logout()}
      />
    );
  }

  return <Workspace repository={effectiveRepository} />;
}
