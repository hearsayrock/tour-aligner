# TourAligner iOS and Android implementation plan

Product goal: someone using TourAligner on an iPhone or Android phone can complete every workflow available to their role in the standard web app. Use native navigation, forms, media controls, and accessibility conventions. Keep the same accounts, data, permissions, and outcomes across clients. The inventory below was checked against staging commit `4043ec2` on December 9, 2026.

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

## Week 3 handoff for Week 4

The iPhone event list puts the selected profile’s next active show first, using the phone’s calendar date and the event’s start time to order same-day shows. Invitations and past rooms remain accessible. Both the iPhone and the web chat dock acknowledge visible messages by ID. They share the existing per-user, per-event read timestamp. Opening the list leaves it untouched.

The physical iPhone walkthrough used *90s punk rock acoustic night*, May 29. Aces High Saloon posted from its venue account. The tester signed in to Expo Go as the accepted artist, Mattrix, and kept Mattrix’s desktop Booking list open with the conversation closed.

| When the venue posted | What the tester observed |
| --- | --- |
| Both artist clients on their room lists | Both showed unread. Opening the room only on the iPhone showed the first post once. The website cleared the room dot and Booking count, and the iPhone list also cleared after refresh. |
| iPhone conversation open | The second post appeared once without tapping Refresh. |
| Expo Go in the background | The artist’s website showed the third post as unread while the phone was on its Home Screen. Returning to Expo Go showed it once without a manual refresh. The web indicator cleared a few seconds later. |

Web and mobile lint and TypeScript checks passed. All 32 Backstage and show-list tests passed, including next-show ordering, membership access, duplicate sends, a newer post arriving during acknowledgement, and a delayed read from either client racing to create or advance the shared read state.

Two items carry into Week 4. Staging had zero events dated December 9 or later, so next-show ordering has automated coverage and still needs a physical check with an upcoming active show. The iPhone also asked Mattrix to sign in again once before the foreground test. Both pilot servers were running and the API returned HTTP 401. Signing back in restored access. The cause is unconfirmed.

## What counts as feature parity

For each web workflow, record the role, starting state, allowed actions, and result. Track iOS and Android independently through implementation and physical-device verification. For writes, verify that a change made on the phone appears on the web and that a web change appears on the phone. A required trip to the TourAligner website to finish editing, accepting an invitation, or another product task counts as a remaining gap. Public links should still work for recipients without the app.

| Workflow | What the phone should support | Evidence at the end of Week 2 |
| --- | --- | --- |
| Accounts and onboarding | Join the waitlist, sign up, confirm or recover an account, use supported sign-in methods, accept current Terms, set up or switch profiles, and manage account preferences. | Email sign-in, session restoration, and profile switching exercised on iPhone. Setup currently opens the web. |
| Venue events and lineup | Create and edit an event, manage its availability and settings, invite artists, review applications, accept or decline artists, and manage removal requests. | Host messages appeared on iPhone. Venue management is planned. |
| Artist events and booking | Discover an open event, apply as the selected artist, accept or decline invitations, see membership status, and use the calendar and booking actions available on the web. | Invited, accepted, applied, and removed cases checked for room access. Native application and invitation actions are planned. |
| Backstage and private chat | Use event rooms and private conversations, handle chat requests, view unread activity, send and read messages, archive or block where supported, and view or edit show logistics according to role. | iPhone Backstage reads and replies verified. Week 3 adds unread state and upcoming shows. |
| Discovery and public pages | Browse and filter artists, venues, and events, follow artists, view public pages as a visitor, share links, and start eligible contact or application flows. | Planned. |
| Artist Studio and venues | Create and edit artist profiles, media, songs, lyrics, shows, themes and layouts. Preview and share a published page. Create or claim venues, edit their profiles, and manage booking dates. | Planned. Test editing on a phone by checking the resulting public page on the web. |

Track staff-only administration separately so “everything” has an explicit scope. The web has claim approvals, account and listing controls, search, and inquiry history. Confirm whether staff need those workflows on phones before estimating admin delivery. Preserve admin-only access if included. For ordinary users, follow the website’s current release permissions, including the artist-first public rollout. Staging can exercise the full artist and venue journey. [Admin actions](../src/lib/admin/actions.ts) · [Project delivery phases](project-delivery-phases.md)

## Architecture and scope of reuse

1. **Keep the web app at the repo root.** The Expo/React Native TypeScript app lives under `apps/mobile` and uses Expo Router. The root TypeScript configuration excludes the mobile app. Keep separate web and mobile checks and use EAS Build for signed iOS and Android builds. Use the shared design tokens when building native navigation, lists, forms, and the composer. [Current TypeScript config](../tsconfig.json) · [Design tokens](../design-system/tokens.json) · [EAS Build](https://docs.expo.dev/build/introduction/)
2. **Give mobile a stable, authenticated API.** Start with Next.js route handlers under a proposed `/api/mobile/v1` prefix. Verify the Supabase access token and execute database operations as that user under row-level security. Extract event access, message writes, and read-state updates into server functions called by both web Server Actions and mobile handlers. The web adapter resolves its cookie, the mobile adapter resolves an explicit profile kind and ID, and the common code verifies ownership and membership. Reuse pure identity helpers, message cursors, types, and formatting where practical. Return structured authorization, Terms, and onboarding results so the app can resume its original destination. The current browser middleware redirects unfamiliar routes, so add explicit handling for the mobile prefix and link-association files. [Web middleware](../src/middleware.ts) · [Managed identity](../src/lib/managed-identity.ts) · [Event actions](../src/app/actions/events.ts) · [Conversation handler](../src/app/api/chat-dock/conversation/route.ts)
3. **Keep existing data semantics.** Start with API operations for session/bootstrap, managed profiles, upcoming shows, event logistics, paginated Backstage messages, send, mark read, push registration/preferences, and device removal. Use the current event group conversation, preserve read state per user and event, and keep the public event response separate from private logistics. The host venue and invited, accepted, and removal-requested artists can read logistics under the current policy. The host and accepted or removal-requested artists can post to group chat. Test the selected profile even when one user owns several profiles. [Chat permissions](../src/lib/chat-dock.ts) · [Private logistics policy](../supabase/migrations/20261106002217_separate_private_event_logistics.sql)

## Delivery milestones

Weeks 1–3 describe the agreed iPhone Expo Go pilot. Subsequent milestones are proposed in dependency order. The original 8–10 week estimate covered submission readiness for a narrower show-day app. Estimate full parity after breaking down the workflows above and delivering the first native venue-to-artist booking flow.

| Target | Owner | Deliverable and exit test |
| --- | --- | --- |
| Weeks 1–2, completed for the iPhone pilot | Mobile + backend | Expo Go connects to staging, restores the session, and shows the selected profile’s rooms. An artist reads a venue’s web post and replies once. See the walkthrough above. |
| Week 3, iPhone only | Mobile + backend | Find the next show, see an unread Backstage message, and open it on the phone. Using separate venue and artist accounts, verify the artist’s web indicator clears. Preserve past rooms, invitation-only access, and a newer message arriving during a read update. |
| Next milestone: venues create events | Mobile + backend | A venue creates an event on its phone, sets the date and artist requirements, and edits the details. Another account can find the published event under the same conditions as on the website. |
| Next milestone: fill the lineup | Mobile + backend | Test two paths with distinct accounts. A venue invites artist A, who accepts on the phone. Artist B finds the event and applies on the phone, and the venue reviews the application. Verify decline and removal paths, calendars, lineup, and Backstage access on both clients. [Event actions](../src/app/actions/events.ts) |
| Complete each role’s remaining workflows | Product + design + engineering | Deliver discovery, private chat, booking and calendar management, account setup and settings, public sharing, and Studio editing in testable pieces. Design each phone workflow as it is built. Break large areas such as Studio into publishable tasks such as adding a song, editing lyrics, or sharing a page. |
| Android and signed-build verification | Mobile + QA | After the iPhone-only milestone, schedule the first physical Android run alongside upcoming feature work. Repeat the iPhone pilot on Android, verify each new workflow on both phones, and close platform-specific gaps in navigation, keyboards, media selection, and accessibility. Test push and deep links on signed builds. |
| Device features, pilot and store release | Product + QA + release owner | Verify notification delivery and offline show-day details, complete privacy and store requirements, and run a real show cycle on each platform. Record the exact workflows delivered in any early release. Report full feature parity when the per-role inventory passes on both platforms. |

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
- **Keeping parity current.** At each weekly handoff, record the workflow completed, iOS and Android evidence, and remaining gaps. When a web feature is added or changed, update its mobile acceptance case. Use pilot feedback to order the remaining work.
