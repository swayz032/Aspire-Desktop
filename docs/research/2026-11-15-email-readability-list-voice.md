# Email readability, List canvas and economical voice search

## Local changes
- Raised primary UI text to white, secondary text to near-white, amber labels to a brighter amber, and important font weights/sizes throughout Calendar, Search, Attachments, reading, Compose and Eli.
- Calendar sender labels are 14px/600 on desktop, previews 13px, dates 16px and weekdays 14px. Small-screen calendar cells use readable initials and open the full correspondence.
- Added a premium List canvas beside the existing four modes. Shared account/folder/date scopes apply; All dates clears the date restriction. List filters: All mail, Unread and With attachments. Preserve its filter while reading and returning.
- Removed fading canvas exits to keep text opaque during mode switches.

## Current voice infrastructure found
- hooks/useElevenLabsSTT.ts and lib/elevenlabs.ts: agent speech through ElevenLabs.
- hooks/useDeepgramSTT.ts and server/routes/deepgram.ts: existing hosted Deepgram alternative, not a local/offline engine.
- ../backend/orchestrator/src/aspire_orchestrator/config/settings.py: Ollama configuration exists, while the default Ava provider is OpenAI. Configuration is not proof a local service/model is installed or running.
- No verified production local speech recognizer was found in the inspected runtime paths.

## Recommended search-only voice path (proposal; not installed)
Push to talk -> capture a short utterance -> speech-to-text -> visible editable transcript -> structured search -> results. Do not start an Eli conversational session or synthesize speech for ordinary searching. Keep the recognizable Talk to Eli action separate.

Hosted Aspire: evaluate faster-whisper as a private authenticated transcription worker, kept warm, with short utterance limits, bounded concurrency, cancellation and automatic audio cleanup. CPU int8 and GPU execution are documented. Start by benchmarking short construction search utterances, supplier names and project names before selecting model size or claiming latency/accuracy. Self-hosted avoids ElevenLabs consumption but still incurs inference/server costs.

Installed desktop/on-device option: evaluate whisper.cpp with a quantized English base/small model. Its native and WebAssembly examples establish feasibility, not uniform browser performance. Requires packaging/download and measured hardware support. No hosted model/API key is necessary for the local transcription itself.

Natural-language query interpretation is a distinct layer from transcription. Reuse Aspire's authorized search/orchestrator path, show interpreted filters and preserve mailbox/tenant scope. Existing keyword preview search is not upgraded to natural-language search by installing a recognizer.

No packages/models downloaded and no voice provider settings changed in this pass.

## Verification
- Five existing model tests pass; scoped ESLint and strict isolated TypeScript pass.
- Browser checks confirmed 14 incoming sample messages, 3 unread, 7 with attachments and 4 attachment-bearing messages in the Business Email scope. Opening/returning retains the List filter and date.
- Checked Calendar sender computed styles: white, 14px and weight 600. Pale document artwork retained dark ink rgb(44,59,61).
- Reviewed desktop, tablet and mobile screenshots. Tested 390/440/480/520/768/1024/1366/1920px widths; fixed the five-tab dock overflow by stacking mobile tab icons and labels. No page/app horizontal overflow remained in those checks.
- Independent review found no other important List/filter or document color regressions.

## Follow-up: vivid surfaces, secondary text and icons
The user still found the page dim. Browser inspection confirmed no inherited opacity or filter: list text was fully opaque white, supporting text was 13-15px, and content surfaces were transparent over rgb(8,10,11). Color-only text changes had not addressed the nearly uniform black composition and small visual scale.

Added emailClarityStyles.ts to establish visibly separate charcoal content surfaces, stronger boundaries, 18px sender names / 20px subjects / 16px previews on desktop, and vivid blue, amber and mint accents on icons, badges and sender marks. Calendar dates/senders/secondary previews also increased. PDF artwork keeps its own dark ink. The preview HTML/JS now use no-store so refresh loads current styling.

Fresh scoped lint, strict TypeScript and five model tests pass. Reviewed screenshots of List, Calendar, Search, reading, gallery and Compose; responsive List checks at 390/440/480/520/768/1024/1366/1920px passed. Verified PDF rendering and original paper ink. Compose actions stay clear of Eli at 390/768/1024/1920px. Independent review found no important regressions.

## Primary sources checked November 15, 2026
- https://github.com/SYSTRAN/faster-whisper (CPU int8, GPU execution, VAD and batching)
- https://github.com/ggml-org/whisper.cpp (local inference, quantization, model footprint and platform support)
- https://github.com/ggml-org/whisper.cpp/blob/master/examples/stream.wasm/README.md (browser WebAssembly example)
- https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md (explicit processLocally and availability model; do not assume ordinary browser recognition stays on-device)
