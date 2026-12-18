---
name: Vercel function module format
description: Module-format boundary for CABL's Vercel API function wrappers.
---

For this CABL Vercel deployment, keep thin `.js` API function wrappers in CommonJS (`module.exports`) and dynamically import the ESM Express bundle.

**Why:** Production request logs showed `ERR_REQUIRE_ESM` when the Vercel runtime loaded the previous `export default` handler.

**How to apply:** Preserve the CommonJS wrapper at both `/api` and `/api/*`; keep the application bundle ESM and load it with `import()`.
