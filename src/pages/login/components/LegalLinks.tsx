import { Link } from 'react-router-dom';

export function LegalLinks() {
  return (
    <p className="mt-8 text-center text-xs text-muted">
      <Link to="/privacy" className="hover:underline">
        Privacy
      </Link>
      {' · '}
      <Link to="/terms" className="hover:underline">
        Terms
      </Link>
      {' · '}
      <Link to="/data-deletion" className="hover:underline">
        Data deletion
      </Link>
    </p>
  );
}
