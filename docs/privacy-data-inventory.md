# TourAligner data inventory (for the privacy policy)

Internal working document. Not legal text, and not for publishing. It lists what the app collects and who touches it, taken from the code as of December 2026. Anything marked **Confirm** is something the code can't answer; please check it with Matt or in the dashboards.

## In one paragraph

TourAligner collects account details (name, email, password or Google/Facebook sign-in), the public profile content artists and venues add (text, photos, links, show dates, music links), private messages between users, and waitlist signups. It does not use analytics, advertising or tracking tools: no Google Analytics, no Vercel Analytics, no ad pixels were found in the code or dependencies. Cookies and device storage are for sign-in and a few interface settings. Data is processed by a small set of providers listed below.

## What we collect, and where it lives

All of this is stored in Supabase (database and file storage) unless noted.

| Who it's about | What | Where in the app | Who can see it |
|---|---|---|---|
| Anyone who signs up | Name, email, password (stored by Supabase Auth, hashed), which sign-in method they used | Sign-up, login | The person, TourAligner admins. **Confirm** whether admins can view emails in the admin screens |
| Account holders | Profile record: name, email, phone, role, city and state, avatar photo, preferred contact method, notification choices (new inquiry, inquiry response, marketing), last active time, suspended/admin flags | `profiles` table | The person, admins. **Confirm** what other users can see (phone and email especially) |
| Artists | Artist page: name, tagline, bio, story, members, location, genres, set length, touring range, photos, links (Spotify, Apple Music, SoundCloud, YouTube, Bandcamp, Instagram, Facebook, X, TikTok, website), songs, lyrics, show dates and ticket links, unpublished drafts | `bands` and related tables | Published pages are public. Drafts are private to the owner |
| Venues | Venue page: name, address, ZIP, phone, booking email, capacity, age policy, photos, availability calendar | `venues` and related tables | **Confirm** which of address, phone and booking email appear on the public page |
| Users in chats | Private chat messages and requests, booking and event messages, read times, blocked and archived threads | `private_chat_*`, `contact_*`, `backstage_*`, `bookings` | The people in the conversation. **Confirm** whether admins can read messages |
| Visitors who sign up to the waitlist | Email address and the optional answer to "what part of booking needs to get easier" | `artist_waitlist_entries` | TourAligner team |
| Account holders | Which version of the Terms they accepted, and when | `legal_document_acceptances` | The team |
| Followers | Which artists a profile follows | `artist_follows` | **Confirm** whether followers are shown publicly |

Photos and uploaded images go in Supabase storage buckets (`studio-media`, `band-images`, `event-covers` and similar).

## Providers that handle data for us

| Provider | What for | What they receive |
|---|---|---|
| Supabase | Database, sign-in, file storage | Everything in the table above |
| Vercel | Website hosting | Visitors' IP address and request details in standard server logs |
| Resend | Sending email (waitlist confirmation today) | The recipient's email address and the email contents |
| Google | "Continue with Google" sign-in | Name and email from the person's Google account |
| Facebook (Meta) | "Continue with Facebook" sign-in | Name and email from the person's Facebook account |
| Google Fonts | Artist pages load the artist's chosen fonts from Google | A visitor's IP address when an artist page loads |
| Apple (iTunes Search) | Artist setup looks up the artist name; the Music tab lists songs and plays 30-second previews | The artist name typed in setup, from the person's browser. Previews play from Apple |
| Spotify, YouTube, SoundCloud, Bandcamp, Vimeo | Embedded players and videos on artist pages | Visitors' IP address, and those companies' own cookies, when a player loads |

## Cookies and device storage

- **Sign-in session cookies** set by Supabase (required to stay signed in).
- **Active profile cookie** remembering which artist or venue the person is working as.
- **Browser storage** for convenience only: last sign-in method, whether the editor tip was dismissed, a short-lived sign-in timing value, and the unfinished artist-setup answers including the chosen photo (kept on the device for up to 24 hours).
- Embedded players (Spotify, YouTube, etc.) may set their own cookies. We don't control those.
- **No analytics, advertising or tracking cookies** were found.

## Emails we send

- Waitlist confirmation, from `hello@touraligner.com`.
- Account confirmation and password reset emails, through Supabase Auth.
- **Confirm** whether any other emails go out (inquiry notifications, marketing). The profile has a "marketing" preference field, and nothing in the code appears to send marketing email yet.

## Gaps and questions for counsel

1. **Deleting data.** Is there an account deletion path today, and what happens to messages and published pages when someone leaves? A contact email for access and deletion requests is the minimum.
2. **Retention.** How long do we keep waitlist entries, messages and drafts? Nothing in the code expires them.
3. **Age.** The minimum age to use TourAligner (the Terms don't appear to state one).
4. **Visitors outside the US.** If any are expected, the policy needs the extra sections that European law expects.
5. **Sign-in consent screens.** Google and Facebook both require a published privacy policy address before sign-in can be opened to the public.
6. **Marketing email.** If emails beyond account and booking messages are planned, they need their own consent.
7. **Terms page.** The Terms mention privacy rights of third parties only. There's no privacy section and no link to a policy yet.
