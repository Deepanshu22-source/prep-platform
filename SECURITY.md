# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x` (`main`) | :white_check_mark: |

## Security Architecture Highlights

- **Fail-Closed Administrator Guard:** Both Edge Middleware (`src/middleware.ts`) and Server Actions (`src/utils/auth.ts`) enforce an explicit `ADMIN_EMAILS` / `ADMIN_EMAIL` allowlist with verified Supabase Auth sessions (`email_confirmed_at`). If unset, administrative routes fail closed (`403 Forbidden`).
- **Row-Level & Per-Actor Isolation:** Student telemetry, bookmarks, study plans, oral viva turns (`/api/ai/oral-examiner`), and AI conversations are strictly scoped to authenticated Supabase UUIDs or isolated device guest UUIDs with rolling 24-hour API quota guards (`src/lib/ai/usageGuard.ts`).
- **Payload & Storage Quotas (`500 MB` PostgreSQL Guard):** File/image endpoints (`/api/board-sync`, `/api/ai/speech/stt`, and multimodal rough-sheet vision forensics in `src/lib/ai/roughSheetForensics.ts`) enforce strict MIME/byte-size caps (`<= 2.2 MB`), automatic TTL pruning, and `0`-byte raw base64 image persistence in `AiMessage` rows.
- **Zero Committed Secrets:** All credentials (`DATABASE_URL`, `GEMINI_API_KEY`, `SARVAM_API_KEY`, `ADMIN_EMAILS`, `CRON_SECRET`) are stored exclusively in encrypted runtime environment variables.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report potential security issues privately via GitHub's **Report a vulnerability** button under the repository **Security** tab (or contact the maintainers directly via GitHub profile). Include:
1. Affected route or file path.
2. Steps to reproduce without modifying production data.
3. Suggested remediation (if any).

We review all security disclosures within 48 hours and credit verified contributors upon resolution.
