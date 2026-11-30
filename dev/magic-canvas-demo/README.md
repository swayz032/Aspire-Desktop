# Magic Canvas local demo world (development only)

Fictional "Capital Ridge Construction" fixture for Service Hub Portal One ("How is my business running?").
Served only by `server/routes/magicCanvasDemo.ts` when `MAGIC_CANVAS_DEMO_ENABLED=true` on a local/loopback
server. Never seed it into a real tenant.

- `demo_world.json`, `image_manifest.json`: copied unchanged from the Magic Canvas V1.1 spec package (`06_Demo/`).
- `assets/generated/*.webp` (8 project images, ~13 MB) are **not committed**. Restore them from the spec package:
  `cp <spec>/06_Demo/assets/generated/*.webp dev/magic-canvas-demo/assets/generated/`
  The server re-verifies every image against the manifest SHA-256 before serving it.
