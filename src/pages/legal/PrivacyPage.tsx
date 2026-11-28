import { Link } from 'react-router-dom';
import { ContactLine } from './components/ContactLine';
import { LegalLayout } from './components/LegalLayout';

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        OmniConnect is a shared inbox that lets a business read and reply to its own customers'
        messages and comments on Facebook, Instagram and WhatsApp. This policy explains what we
        process on the business's behalf.
      </p>

      <h2>Data we receive</h2>
      <ul>
        <li>
          <b>Account data:</b> your name and email from email sign-up or "Continue with Facebook"
          (identity scopes only).
        </li>
        <li>
          <b>Channel data</b> the business authorizes through Meta: Page, Instagram Professional and
          WhatsApp Business Account identifiers; customer messages and comments; customer display
          names / usernames or phone numbers that Meta includes with a message.
        </li>
        <li>
          <b>Operational data:</b> webhook delivery logs and reply records used for de-duplication
          and safety.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Solely to display conversations to authorized members of the same workspace and to send the
        replies they write. We do not sell data, run advertising, or use message content to train
        models.
      </p>

      <h2>Access tokens and security</h2>
      <p>
        Channel access tokens are stored encrypted on the server (Supabase Vault) and are never sent
        to or stored in your browser. Workspaces are isolated by database row-level security, and
        access within a workspace is limited by role.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        Disconnecting a channel permanently deletes its access token. You can ask for deletion of
        your data at any time, and Meta-initiated deletion requests are handled automatically. See{' '}
        <Link className="text-brand underline" to="/data-deletion">
          Data deletion
        </Link>
        .
      </p>

      <h2>Contact</h2>
      <p>
        <ContactLine />
      </p>
    </LegalLayout>
  );
}
