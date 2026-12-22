import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';
import { useTitle } from '../hooks';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <div className="card mx-auto max-w-lg">
      <EmptyState icon={Compass} title="Page not found" text="The address may be mistyped, or the page may have moved.">
        <Link to="/" className="btn btn-primary">Go to the home page</Link>
      </EmptyState>
    </div>
  );
}
