import { useParams, Navigate, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { TemplateForm } from '../components/templates';
import { SkeletonPage } from '../components/common';
import { canGoBack } from '../components/common/history';
import { db } from '../db';

export function TemplateEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // undefined = loading, null = not found
  const template = useLiveQuery(
    async () => (id ? (await db.templates.get(id)) ?? null : null),
    [id]
  );

  if (!id) {
    return <Navigate to="/templates" replace />;
  }

  if (template === undefined) {
    return (
      <div className="page">
        <SkeletonPage back />
      </div>
    );
  }

  if (template === null) {
    return <Navigate to="/templates" replace />;
  }

  return (
    <div className="page">
      <TemplateForm
        template={template}
        // Return to the template rather than pushing it again: pushing left the editor behind
        // it in history, so Back on the template reopened the editor.
        onSave={() => (canGoBack() ? navigate(-1) : navigate(`/templates/${id}`, { replace: true }))}
      />
    </div>
  );
}
