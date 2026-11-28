const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;

/** Contact sentence; uses the configured public address when there is one. */
export function ContactLine() {
  if (!CONTACT_EMAIL) {
    return (
      <>Contact the administrator of the workspace you use, or the operator of this deployment.</>
    );
  }

  return (
    <>
      Contact:{' '}
      <a className="text-brand underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      .
    </>
  );
}
