import type { Metadata } from 'next'

// Not linked anywhere and hidden from search engines until the text is approved.
export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for TourAligner.',
  robots: { index: false, follow: false },
}

const sectionHeading = 'mt-10 text-xl font-semibold tracking-tight text-ink'
const paragraph = 'mt-4 leading-7 text-text-secondary'
const list = 'mt-4 list-disc space-y-2 pl-6 leading-7 text-text-secondary'
const note = 'mt-4 rounded-ds-lg border border-border bg-surface-2 p-3 text-sm leading-6 text-text-secondary'

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 sm:py-24">
      <article className="rounded-2xl border border-border bg-white p-7 shadow-sm sm:p-12">
        <p className="text-sm font-medium text-brand-text">TourAligner</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Privacy Policy</h1>
        <p className={note}>
          Draft for review, not published. Items in [brackets] still need to be confirmed. Delete this note
          when the text is approved.
        </p>
        <p className={paragraph}><strong>Effective Date:</strong> [date]</p>
        <p className={paragraph}><strong>Last Updated:</strong> [date]</p>

        <h2 className={sectionHeading}>1. Introduction</h2>
        <p className={paragraph}>
          This Privacy Policy explains what personal information TourAligner (&quot;TourAligner,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) collects when you use www.touraligner.com and related services (the &quot;Platform&quot;), how we use it, and the choices you have. It should be read together with our Terms and Conditions.
        </p>

        <h2 className={sectionHeading}>2. Information We Collect</h2>
        <h3 className="mt-6 text-base font-semibold text-ink">Information you give us</h3>
        <ul className={list}>
          <li>Account details: your name, email address and password, or the name and email address from your Google or Facebook account if you sign in with one of them.</li>
          <li>Profile and page content: the information you add to an artist or venue page, such as names, descriptions, locations, photos, links, show dates, music and video links, and, for venues, address, capacity and booking contact details.</li>
          <li>Messages: chat messages, booking requests and other communications you send through the Platform.</li>
          <li>Waitlist and preferences: your email address and any answer you give when joining the waitlist, and your notification and contact preferences.</li>
        </ul>
        <h3 className="mt-6 text-base font-semibold text-ink">Information collected automatically</h3>
        <ul className={list}>
          <li>Technical information in our hosting logs, such as your IP address and the pages and files requested.</li>
          <li>Cookies and similar storage described in Section 6.</li>
          <li>The time you were last active on the Platform, and the version of our Terms you accepted and when.</li>
        </ul>

        <h2 className={sectionHeading}>3. How We Use Information</h2>
        <ul className={list}>
          <li>To create and secure your account and to operate the Platform.</li>
          <li>To publish the artist and venue pages you choose to publish.</li>
          <li>To let artists and venues find each other, message each other and coordinate shows.</li>
          <li>To send account and service emails, such as confirmations and password resets, and emails about the waitlist.</li>
          <li>To prevent abuse, enforce our Terms and keep the Platform safe.</li>
          <li>To understand and improve how the Platform works, and to comply with legal obligations.</li>
        </ul>
        <p className={paragraph}>[Confirm: whether TourAligner sells or shares personal information for advertising, and the exact wording to use.]</p>

        <h2 className={sectionHeading}>4. What Is Public and What Is Private</h2>
        <p className={paragraph}>
          Artist and venue pages that you publish are public, and anyone can view them. Drafts are visible only to you. Chat messages and booking communications are visible to the people in the conversation. [Confirm: which venue details appear on public pages, whether followers are shown publicly, and whether TourAligner administrators can read messages.]
        </p>

        <h2 className={sectionHeading}>5. Who We Share Information With</h2>
        <p className={paragraph}>We use service providers to run the Platform. They receive only the information needed for their part of the service.</p>
        <ul className={list}>
          <li>Supabase: database, sign-in and file storage.</li>
          <li>Vercel: website hosting.</li>
          <li>Resend: sending email.</li>
          <li>Google and Facebook: if you choose to sign in with them.</li>
          <li>Google Fonts: artist pages load fonts from Google, which receives a visitor&apos;s IP address.</li>
          <li>Apple: during artist setup we search Apple&apos;s music catalog using the artist name you type, and artist pages can play Apple song previews.</li>
          <li>Spotify, YouTube, SoundCloud, Bandcamp and Vimeo: artist pages can embed players and videos from these services, which may receive visitor information and set their own cookies under their own policies.</li>
        </ul>
        <p className={paragraph}>
          We may also disclose information when required by law or to protect rights and safety, and as part of a merger, sale or transfer of the business.
        </p>

        <h2 className={sectionHeading}>6. Cookies and Similar Technologies</h2>
        <p className={paragraph}>
          We use cookies and browser storage to keep you signed in, to remember which artist or venue profile you are working in, and to remember small interface choices. During artist setup, unfinished answers, including a chosen photo, are kept on your device for up to 24 hours. We do not currently use advertising or analytics cookies. Embedded players from other services may set their own cookies.
        </p>

        <h2 className={sectionHeading}>7. Email</h2>
        <p className={paragraph}>
          We send account, service and waitlist emails. [Confirm: whether any marketing email will be sent, and how people can opt out.]
        </p>

        <h2 className={sectionHeading}>8. How Long We Keep Information</h2>
        <p className={paragraph}>
          [Confirm: retention periods for accounts, messages, waitlist entries and drafts.]
        </p>

        <h2 className={sectionHeading}>9. Your Choices and Rights</h2>
        <p className={paragraph}>
          You can update much of your information in your account and on your pages. You may also ask us to access, correct or delete your personal information by contacting us at the address below. [Confirm: additional rights for residents of particular states or countries, and the account deletion process.]
        </p>

        <h2 className={sectionHeading}>10. Security</h2>
        <p className={paragraph}>
          We use reasonable measures to protect your information. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.
        </p>

        <h2 className={sectionHeading}>11. Children</h2>
        <p className={paragraph}>
          The Platform is not directed to children. [Confirm: minimum age.]
        </p>

        <h2 className={sectionHeading}>12. Changes to This Policy</h2>
        <p className={paragraph}>
          We may update this Policy. When we do, we will change the date above and, for material changes, notify you through the Platform or by email.
        </p>

        <h2 className={sectionHeading}>13. Contact</h2>
        <p className={paragraph}>
          Questions or requests about this Policy may be directed to <a href="mailto:nate@touraligner.com" className="text-brand-text hover:underline">nate@touraligner.com</a>.
        </p>
      </article>
    </main>
  )
}
