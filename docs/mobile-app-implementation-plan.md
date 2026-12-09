# TourAligner iOS and Android implementation plan

Planning baseline: staging commit `9e9bc1d`, December 8, 2026. This is a proposed delivery plan. The estimates assume one experienced Expo engineer, one web/Supabase engineer, and part-time product, design, and device QA support.

## Week 2 staging walkthrough

The iPhone pilot uses Expo Go and the existing staging Supabase project `zdfmylywoewtncrnqvod`. The Next.js checkout serves the native API at `/api/mobile/v1`. Set `EXPO_PUBLIC_MOBILE_API_URL` in `apps/mobile/.env.local` to the origin serving those routes. For local development on trusted Wi-Fi, use the PC's private LAN IPv4 address and port. The phone sends its staging access token to that origin. Use HTTPS for a hosted API.

From the repo root, run `npm --prefix apps/mobile start` with the staging web environment configured. The launcher checks the mobile bootstrap endpoint. If the configured private LAN address belongs to this PC and the API is offline, it starts Next.js there. Once the API responds, Expo displays the QR code. Scan it on an iPhone connected to the same trusted network. Ctrl+C stops the servers the launcher started. An existing API server keeps running. The mobile account session is stored in the iOS Keychain. Reopening the app asks the signed-in user to choose a profile again.

Staging inventory checked December 8, 2026. The following existing cases use one account that manages both a venue and artists, so account-level access alone would give the wrong answer.

| Event | Selected profile | Membership and expected group-chat access |
| --- | --- | --- |
| Punk rock theater, August 21 | Capitol Theatre | Host venue, can read and post |
| Punk rock theater, August 21 | Mattrix22 | Accepted artist, can read and post |
| Punk rock theater, August 21 | Yellow F5 | Applied, room absent |
| Test meeting Event, July 10 | Yellow F5 | Invited, invitation visible with no conversation or composer |
| Friday night indie ball, June 5 | Yellow F5 | Removed, room absent |

On December 8, the physical iPhone signed in with email and password. Yellow F5 could not see *Punk rock theater*. After switching to Mattrix22, the phone displayed the Capitol Theatre website post while the room was open. The website showed one reply from Mattrix22, and a read-only staging query confirmed one saved copy under that artist.

After fully closing Expo Go, the iPhone returned to the profile picker without asking for a password. Yellow F5 had no listing for *Friday night indie ball* and saw the invitation notice for *Test meeting Event*. The test account had already accepted the current Terms. The missing and outdated Terms cases were exercised with API fixtures.

Never Donts also has a removal-requested membership on *Friday night indie ball*, which retains group-chat access. Android, signed iOS builds, and closed-app notifications are deferred for this pilot.

## What the first release should deliver

An artist can see their upcoming shows, open a show’s Backstage, receive a message from the venue while the app is closed, reply as the correct artist, and find the saved load-in and parking details when reception drops. The venue can use either the website or the app for the conversation. Both see the same messages and read state. Build this journey on a physical iPhone and Android phone before investing in the rest of the mobile product.

| Area | First mobile release | Later work |
| --- | --- | --- |
| Accounts | Existing TourAligner accounts, supported sign-in methods, current Terms, explicit artist or venue selection, sign-out and account controls | More profile management on the phone |
| Shows | Upcoming shows for the selected profile, venue, date, event details, and access to the relevant Backstage | Full calendar management, booking negotiations, discovery |
| Backstage | Event group messages, message notifications, read state, and authorized show-day logistics | Private chats, invitation workflows, native logistics editing |
| Offline | Last-synced upcoming shows and logistics, with sync time and expiry | Queued writes and conflict resolution |
| Profiles | Open the existing Studio to edit, use existing public profile links for sharing | Native editing where pilot feedback shows a frequent need |

The documented first public phase centers on artist waitlist, profiles, and sharing. Run the show-day pilot on staging with recruited artists and venues. Product ownership decides when venue workflows are ready for public distribution. If public mobile distribution must coincide with the artist-only phase, make profile setup, preview, and sharing the first native journey and re-estimate that scope. [Project delivery phases](project-delivery-phases.md)

## Architecture and scope of reuse

1. **Keep the web app at the repo root.** Add an Expo/React Native TypeScript app under `apps/mobile`. Use Expo Router for navigation and EAS Build for signed iOS and Android builds. Isolate Metro, React Native dependencies, ESLint and TypeScript configuration from Next.js. The current root TypeScript config includes every nested TS/TSX file. Give each app its own check and run both in CI. Generate native design values from the existing token source, then build native controls for navigation, lists, forms, and the composer. [Current TypeScript config](../tsconfig.json) · [Design tokens](../design-system/tokens.json) · [EAS Build](https://docs.expo.dev/build/introduction/)
2. **Give mobile a stable, authenticated API.** Start with Next.js route handlers under a proposed `/api/mobile/v1` prefix. Verify the Supabase access token and execute database operations as that user under row-level security. Extract event access, message writes, and read-state updates into server functions called by both web Server Actions and mobile handlers. The web adapter resolves its cookie, the mobile adapter resolves an explicit profile kind and ID, and the common code verifies ownership and membership. Reuse pure identity helpers, message cursors, types, and formatting where practical. Return structured authorization, Terms, and onboarding results so the app can resume its original destination. The current browser middleware redirects unfamiliar routes, so add explicit handling for the mobile prefix and link-association files. [Web middleware](../src/middleware.ts) · [Managed identity](../src/lib/managed-identity.ts) · [Event actions](../src/app/actions/events.ts) · [Conversation handler](../src/app/api/chat-dock/conversation/route.ts)
3. **Keep existing data semantics.** Start with API operations for session/bootstrap, managed profiles, upcoming shows, event logistics, paginated Backstage messages, send, mark read, push registration/preferences, and device removal. Use the current event group conversation, preserve read state per user and event, and keep the public event response separate from private logistics. The host venue and invited, accepted, and removal-requested artists can read logistics under the current policy. The host and accepted or removal-requested artists can post to group chat. Test the selected profile even when one user owns several profiles. [Chat permissions](../src/lib/chat-dock.ts) · [Private logistics policy](../supabase/migrations/20261106002217_separate_private_event_logistics.sql)

## Delivery milestones

Weeks run from kickoff. Work on store accounts and privacy can run alongside engineering. Re-estimate after the first device-to-device workflow.

| Target | Owner | Deliverable and exit test |
| --- | --- | --- |
| Week 1 | Mobile + product | Confirm pilot audience and store account ownership. Set bundle and package identifiers, signing access, staging build profiles, and supported OS versions. Seed a host, participating artist, invited artist, removed artist, and multi-profile user. Install signed staging builds on one physical phone per platform. Both builds identify staging and connect only to staging. |
| Weeks 2–3 | Backend + mobile | Implement bootstrap, sign-in/session renewal, Terms, profile selection, one event, message send/read, and the first real push. The venue posts on web. Each closed mobile app receives an alert, opens the intended Backstage, sends a reply as the selected artist, and shows that reply once on web. Test with a different profile selected before the alert arrives. |
| Weeks 4–5 | Mobile + backend | Add upcoming shows, show details, full conversation history, read state, foreground refresh, and notification controls. Finish push retries, receipts, and revoked-access handling. Test venue-to-artist and artist-to-venue on both platforms, including two participants messaging at the same time. |
| Weeks 5–6 | Mobile + QA | Add offline show details, cache expiry, stale-state display, and clearing on sign-out. Verify calendar dates across time zones, keyboard behavior, screen readers, large text, and Android Back. An artist can restart in airplane mode and retrieve a saved schedule, then see a venue edit after reconnecting. |
| Weeks 6–8 | Product + QA + engineering | Distribute through TestFlight and Google Play testing tracks. Suggested cohort: 3–5 venues and 10–20 artists, including someone managing multiple profiles. Run at least one real show cycle with each platform represented. Record missed alerts, confusing profile switches, stale details, and tasks people return to the web to finish. |
| Weeks 8–10 | Release owner + product | Allow time for fixes, store materials, reviewer access, and submission if the product phase permits. The target is submission readiness. Enrollment, external testing rules, store review, and the decision to open venue access can move the public date. |

### Sign-in and opening the right event

- Support email/password and the existing Google and Facebook accounts, including confirmation and password recovery. Implement provider-supported mobile flows and store sessions using OS-protected storage. For the iOS social-login release, plan for Sign in with Apple as an equivalent option. Test Apple private relay and explicit account linking so a returning artist can recover their existing profile. Reuse the current Terms version and acceptance record on email and social paths. For an account with no managed profile, provide a route through the existing setup flow and restore the mobile session and original destination on return. [Supabase mobile sign-in](https://supabase.com/docs/guides/auth/quickstarts/react-native) · [Apple login services](https://developer.apple.com/app-store/review/guidelines/#login-services)
- Register iOS Universal Links and Android App Links on the TourAligner domain. Configure Apple’s domain association file and Android’s Digital Asset Links with the Play app-signing fingerprint. Preserve the existing event URL and browser fallback. Limit OS link handling to supported destinations. Test a signed-out open, an expired session, a cold start, and a link to an event the active profile can no longer access. When several managed profiles qualify, show the identity choice before composing. [Current event links](../src/lib/events.ts) · [Expo linking](https://docs.expo.dev/linking/overview/)

### Messages and push delivery

- Use the same committed message to drive web updates and push. Enqueue a notification job transactionally with the message write and process it on the server. Key client sends by a request ID so retrying after a timeout creates one message. Deduplicate notification jobs per message and installation, check current eligibility before sending, suppress the sender’s own alerts, and keep private message text and logistics out of lock-screen payloads.
- Register installations per account and environment. Support opt-in, denied permission, token rotation, multiple devices, account changes, and deactivation on logout. Set up APNs credentials for iOS and FCM v1 credentials and notification channels for Android. A worker should retry transient failures, inspect push receipts, and retire invalid tokens. Provider receipts indicate a delivery attempt, so use actual phone opens in the acceptance test. [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [Sending and handling receipts](https://docs.expo.dev/push-notifications/sending-notifications/) · [Android notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- Refresh from the server on open, foreground, and reconnect. Verify that staging publishes the relevant Supabase Realtime changes, and keep cursor-based catch-up working when a subscription misses an update or notifications are off. Mark a thread read once its messages are visible. Test identical text sent twice intentionally, rapid consecutive messages, and a reply retried after the server already saved it. [Current live-message implementation](../src/lib/useLiveMessages.ts)

### Offline behavior

Store only upcoming show summaries and the authorized logistics needed at the venue. Partition private data by environment, signed-in account, and selected identity. Encrypt private snapshots at rest and store the key with OS-protected storage. Display the last successful sync time. Start the pilot with a proposed 24-hour offline access window, and confirm that window with the participating venues. Revocation takes effect on the next online authorization check or cache expiry while disconnected. Purge revoked events immediately on reconnect and clear private data on logout or account deletion. Preserve an unsent draft during a temporary disconnect and let the user send when connected.

### Store readiness and operations

| iOS | Android |
| --- | --- |
| Set up a company-controlled Apple Developer account, App Store Connect roles, bundle ID, signing, APNs, and associated domains. Distribute via TestFlight. Prepare iPhone screenshots, App Privacy answers, age rating, reviewer credentials, and a seeded Backstage. | Set up a company-controlled Play Console account, package ID, Play App Signing, Android App Bundle, FCM, and verified links. Use internal then closed testing. Prepare screenshots, Data safety, content rating, app access instructions, and review credentials. |

Confirm the required iOS SDK and Android target API at build setup and again before submission. Check the Play account type at kickoff. For personal accounts created after November 13, 2023, Google currently requires at least 12 testers opted into the closed test continuously for 14 days before applying for production access. [TestFlight](https://developer.apple.com/testflight/) · [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)

Use the recently added privacy inventory as the starting point. The current policy page contains open questions. Resolve retention, moderation access, push tokens, local caching, and any diagnostics, then publish the approved policy and complete both store disclosures. Implement in-app account deletion and the web request path for Google Play. Decide how deletion affects claimed venues, owned artist profiles, shared event records, and message history. With user-authored chat, include in-app reporting, blocking, objectionable-content filtering, a staffed moderation process, and a public contact route. Verify the behavior in event group chat as well as any existing private-chat controls. [Privacy inventory](privacy-data-inventory.md) · [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Play user-generated content](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en) · [Google Play account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)

## Verification, release, and follow-up

- **Engineering checks.** Run full repo lint, web TypeScript, existing affected tests, mobile lint/TypeScript, and signed builds for both platforms. Add contract tests for the permissions matrix, Terms changes, identity selection, and retry behavior. For schema changes, verify the staging project ref, create CLI migrations with matching rollback files, and check timestamp uniqueness under the repo instructions. Plan production deployment as a separate authorized operation.
- **Physical-device release gate.** Test the oldest supported and current OS versions across the device pool. Exercise foreground, background, cold start, reinstall, notification denial, intermittent reception, two accounts on one device, and two devices on one account. Require a successful real-show walkthrough on each OS, zero known cross-profile disclosures or duplicate message writes, and a named owner for remaining pilot issues.
- **Deployment and recovery.** Ship a backwards-compatible API before distributing the binary. Pilot by account, monitor delivery errors, app crashes, and failed conversation opens without logging message content. Give operations a server-side switch to stop push dispatch independently of chat. For the first public release, control access by cohort and widen it after observing real shows. If a release regresses, pause expansion, disable the affected feature, keep the previous client supported, and issue a corrected build.
- **What to fund next.** Use pilot interviews and failed-task reports to choose among private chat, accepting invitations, venue-side schedule edits, and deeper artist-profile work. Estimate each follow-up against observed use and the public product phase.
