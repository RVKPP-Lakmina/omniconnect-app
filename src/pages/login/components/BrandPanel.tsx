import { Inbox, Lock, ShieldCheck, Zap, type LucideIcon } from 'lucide-react';

const HIGHLIGHTS: { icon: LucideIcon; text: string }[] = [
  {
    icon: ShieldCheck,
    text: 'Channel tokens live in a server-side vault. They never touch your browser.',
  },
  {
    icon: Zap,
    text: "Replies respect Meta's 24-hour window and can never be double-sent.",
  },
  {
    icon: Lock,
    text: 'Strict workspace isolation with role-based access: Admin, Marketing, Support, Analyst.',
  },
];

/** Decorative left panel on the sign-in screen (desktop only). */
export function BrandPanel() {
  return (
    <section
      className="relative hidden overflow-hidden bg-[#1b1a4b] p-12 text-white lg:flex lg:flex-col lg:justify-between"
      aria-hidden
    >
      <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-indigo-500/30 blur-3xl" />
      <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-3xl" />

      <div className="relative flex items-center gap-2.5 text-lg font-semibold">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/15">
          <Inbox className="h-5 w-5" />
        </span>
        OmniConnect
      </div>

      <div className="relative max-w-md">
        <h2 className="text-4xl font-semibold leading-tight tracking-tight">
          Every customer conversation, one calm inbox.
        </h2>
        <p className="mt-4 text-indigo-100/80">
          Facebook comments &amp; Messenger, Instagram comments &amp; Direct, and WhatsApp Business,
          unified per workspace.
        </p>

        <ul className="mt-8 space-y-4 text-sm text-indigo-100">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-indigo-200/60">
        Technical assessment build · Meta Development Mode
      </p>
    </section>
  );
}
