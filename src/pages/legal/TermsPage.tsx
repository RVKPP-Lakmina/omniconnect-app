import { ContactLine } from './components/ContactLine';
import { LegalLayout } from './components/LegalLayout';

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        By using OmniConnect you agree to use it only to communicate with your own customers in line
        with Meta's Platform Terms, the WhatsApp Business Policy and applicable law, including
        customers' messaging consent.
      </p>

      <ul>
        <li>You are responsible for the accounts you connect and the messages your team sends.</li>
        <li>
          Free-form replies to direct messages are only possible within the 24-hour customer service
          window defined by Meta.
        </li>
        <li>This service is provided as a development/assessment build without warranty.</li>
      </ul>

      <p>
        <ContactLine />
      </p>
    </LegalLayout>
  );
}
