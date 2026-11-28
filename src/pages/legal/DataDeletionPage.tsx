import { ContactLine } from './components/ContactLine';
import { LegalLayout } from './components/LegalLayout';

const FUNCTIONS_BASE = `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`;

export function DataDeletionPage() {
  return (
    <LegalLayout title="Data deletion">
      <h2>Delete your data</h2>
      <p>You can remove your information in either of these ways:</p>

      <ul>
        <li>
          <b>From Facebook:</b> in Facebook Settings → Apps and Websites, remove OmniConnect.
          Facebook then calls our deletion endpoint and we permanently delete every connected
          channel and stored access token linked to your Facebook account. You receive a
          confirmation code and a status link.
        </li>
        <li>
          <b>From the app:</b> a workspace admin can open <b>Channels → Disconnect</b>, which
          deletes the stored token immediately.
        </li>
        <li>
          <b>By request:</b> <ContactLine />
        </li>
      </ul>

      <h2>For Meta App settings</h2>
      <p>
        Data deletion callback URL:{' '}
        <code className="break-all rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">
          {FUNCTIONS_BASE}/data-deletion
        </code>
      </p>
    </LegalLayout>
  );
}
