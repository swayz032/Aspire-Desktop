# Aspire Living Island — Homepage-Only Scope and API Research
Date: 2026-11-19
Status: Interactive homepage visual preview added (Motion-based, mock scenarios). Live Ava/call/travel integrations not implemented. Design/API scope remains a proposal. Lightswind Pro source not available in this project.

## Latest founder direction
The island appears ONLY on the homepage where the top search placeholder currently sits. It has three primary jobs: Ava live voice, minimized incoming phone/video invitations that ring silently, and active flight/hotel journey status. No duplicate side navigation, Interaction Mode, search, tasks, calendar, Authority decisions, notifications feed, finance KPIs or second Ava conversation UI.

## Locked visual language and rotating idle
- Aspire homepage background hex: #0A0A0A. Island uses premium near-black glass with restrained edge glows.
- Only four colors are permitted for island accent/glow: Aspire blue #3B82F6, incoming green #34C759, disruption/error red #FF3B30, and white #FFFFFF for other neutral/relevant future states. ALL idle slides (clock/date/sample weather) must use Aspire-blue glow and blue label/icon accents. No violet, orange, gold or gradients involving other accent hues.
- Gloss material: 100% opaque #0A0A0A pill body, never smoky/frosted/gray, with only a crisp, thin white specular reflection at its top edge; preserve the state-colored outer ambient border glow.
- Position the pill a few pixels lower inside the existing homepage header to leave visible breathing room above it; do not move header controls or homepage cards.
- Idle rotates automatically through current browser-local CLOCK, current DATE, and WEATHER sample every 5.5 seconds. Clock/date are live; sample weather must be labeled sample until an authorized weather API/location is connected.
- Idle rotation pauses while preview mode picker is open, and any active live experience overrides idle; no duplicate homepage cards.
- Accessible status labels and reduced-motion support; minimize fake animation when user prefers reduced motion.

## Critical phone and video behavior
- Keep existing full-screen phone and video invitation popups as the initial incoming experience, with ringtone.
- When user DISMISSES the popup (separate from true DECLINE), close the popup and mute ringtone, but retain the authoritative pending call or invitation. Show it as a silently ringing pill in the homepage island, answerable until the actual caller cancels, the invitation expires, or the provider call times out.
- The island never creates a new call or invitation. It subscribes to the existing pending item. Accept opens existing communication flow and clears the island. An explicit true decline ends the item and clears the island.
- Never conflate Minimize/Silence with Decline/Reject. Twilio Voice SDK call.reject() hangs up; call.ignore() closes the pending call on that Device while the remote can still hear ringing, so neither alone preserves the same browser call for answering. A UI-only local ringtone suppression with retained call routing/state is needed, subject to actual telephony architecture.
- Concurrent experiences: call takes precedence over ongoing travel status; resume travel afterward. No phantom rings, invented states or duplicate alerts.
- Since the island is homepage ONLY, navigating away hides the island rather than showing an app-wide pill; pending events continue in existing services until actually resolved.

## Existing Aspire implementation verified through Remote Desktop Commander
- components/calls/IncomingCallOverlay.tsx has existing full call popup/ringtone, 30-second local auto-dismiss, and call suppression. Its file comments document a backend transfer-to-call_sessions ringing-row gap; production behavior needs validation.
- lib/incomingCallOverlayStore.ts dismissIncomingCallOverlay clears call and caller data. Silent minimization needs a separate retained active event.
- components/calls/IncomingVideoCallOverlay.tsx already has accept and decline. Its current decline sends an actual PATCH, not just a UI dismiss.
- lib/incomingVideoCallStore.ts stores invitation and emits state but dismissIncomingVideoCall clears invitation and tracks dismissed IDs. Implement a separate pending/minimized visual state, preserve invite expiry, and handle update/cancel.
- hooks/useRealtimeConferenceInvitations.ts subscribes to Supabase Realtime and polls as fallback.
- Conference path uses Zoom session/room tokens; Twilio voice already exists. There is no reason to add another video meeting provider.
- AvaDeskPanel owns Ava session. The island should reflect/use the existing session, never double-start chat or voice.
- User's side navigation and Interaction Mode remain authoritative destinations/actions. Today’s Plan, Calendar, Authority drawer, Ops Snapshot and bell retain their current responsibilities.

## Verified API feasibility by feature
| Feature | Provider/API | Status / boundary |
|---|---|---|
| Ava voice indicator | Existing Ava voice system | Custom shared session UI, no new provider |
| Phone silent incoming indicator | Existing Twilio Voice + Aspire call state | Feasible with new pending/minimized state; validate real backend transfers |
| Video invitation silent indicator | Existing Supabase conference invite + Zoom conference | Feasible with state separation; no decline PATCH on minimize |
| Flights search and booking | Duffel Flights Offers + Orders | Documented |
| Hotel search, booking, reservation details | Duffel Stays | Documented; requires access to Stays |
| Flight live status, estimated arrival, gate/terminal when available | FlightAware AeroAPI | Documented; per-flight field coverage and rate/cost limits |
| Airlines' order changes and eligible rebooking | Duffel webhooks + airline-initiated changes + order changes | Documented with airline/order restrictions and user confirmation |
| Flight connection risk | FlightAware data + Aspire prediction | Custom prediction, not a guaranteed airline judgment |
| Hotel check-in time/countdown | Duffel Stay booking fields | Documented; live room readiness not universal |
| Drive-to-airport traffic ETA | Google Maps Routes API | Documented; not a live rideshare driver position |
| Actual rideshare trip status/driver ETA | Uber authenticated/privileged APIs | Conditional production access; not guaranteed |
| Destination/route weather | Google Maps Weather API | Documented |
| Document send progress | Existing Aspire workflow state | Custom surface only if real operations emit state |
| Desktop-to-phone Ava handoff | Aspire shared session architecture | Engineering required; no general one-call API guarantee |

## Feature exclusions / honesty
- Duffel Cars is car rental booking, NOT on-demand Uber-style driver tracking.
- Duffel Stays booking confirmation does NOT universally mean hotel room ready or physically checked in.
- FlightAware airport gate and terminal coverage is not guaranteed on every airline/flight; boarding progress is not universally available.
- Do not auto-purchase rebookings, change reservations or charge cards without permission and final price/terms confirmation.
- Keep source timestamp, stale status, and failure/offline states truthful.
- Do not automatically expand over Ava Desk, Today’s Plan, Ops Snapshot, Calendar or Authority.
- No notification inbox, new workflow launcher, shortcut menu, mini calendar, full phone/video controls, or general app dashboard in the island.
- Respect reduced motion, keyboard, screen reader, multi-call priority and expiry.

## API documentation
- https://www.twilio.com/docs/voice/sdks/javascript/twiliocall
- https://duffel.com/docs/api/orders
- https://duffel.com/docs/guides/getting-started-with-stays
- https://duffel.com/docs/api/webhooks
- https://duffel.com/docs/guides/changing-an-order
- https://www.flightaware.com/commercial/data
- https://developers.google.com/maps/documentation/routes/
- https://developers.google.com/maps/documentation/weather/overview
- https://developer.uber.com/docs/riders/introduction

## Proposed build priority (not implemented)
1. Retain real pending call/invite on popup minimize, stop only local ringtone, resolve real end/timeout; validate existing phone transfer event gap.
2. Tie island voice to current Ava session, not a second agent.
3. Connect Duffel Flights/Stays booking state and FlightAware flight status feed.
4. Add qualified AI travel rescue, weather/traffic, and partner-approved rideshare tracking in later phases.