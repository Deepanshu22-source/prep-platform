---
name: platform-sentinel
description: >-
  Audits PrepPlatform system health, PostgreSQL database storage against the 500 MB quota,
  verifies diagram assets, and validates question inventories across exam categories.
---

# PrepPlatform Sentinel Skill

Use this skill whenever you want to perform a comprehensive health audit of the PrepPlatform database, static assets, and system status.

## Audit Command

Execute the sentinel script:
```bash
./node_modules/.bin/tsx scripts/platform_sentinel.ts
```

## Checks Performed
1. **PostgreSQL Quota (Supabase):** Verifies database disk size is well below the 500 MB quota.
2. **Question Inventory:** Confirms counts across SSC, Railway, Banking, CBSE, and JEE/NEET.
3. **Diagram Assets:** Confirms presence of all 976 CBSE biological diagrams in `public/diagrams/cbse/`.
4. **Endpoint Responsiveness:** Verifies Next.js dev server status on port 3000.
