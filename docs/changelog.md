# Release Notes & Semantic Versioning (v1.1.0)

FleetTracking follows **Semantic Versioning (`MAJOR.MINOR.PATCH`)**, synchronized across `package.json`, the live dashboard version badge, GitHub Releases, and this documentation portal.

* **Major (`X.0.0`):** Substantial workflow changes or breaking schema/config updates. Prior major documentation sets are archived under `/v1/`, `/v2/`, etc.
* **Minor (`1.X.0`):** Backwards-compatible features and UI/report enhancements.
* **Patch (`1.0.X`):** Bug fixes, test/lint updates, and documentation clarifications.

---

## v1.1.0 — Direct Sign-In Allowlist & Security Hardening
* **Direct Sign-In Allowlist (Skip 2FA / OTP):** Added **`Auth_Skip_2FA_Emails`** (Schema `v15`) in **Enterprise Settings → Market & Operations** so allowlisted Google accounts shared on the Sheet can sign straight in without waiting for a 6-digit OTP email, while all other cross-domain or personal accounts continue using the standard OTP flow.
* **Security & Escaping Hardening:** Added shared `escapeHtml()` and `escapeJsAttr()` helpers in `JS_Core.html` and sanitized inline event attributes and DOM-rendered text across `JS_Dispatch.html`, `JS_Fleet_Roster.html`, and `JS_Help_Docs.html` to resolve CodeQL alerts.
* **CI/CD & Custom Docs Domain:** Updated `.github/workflows/deploy.yml` to check remote tags via `git ls-remote`, added `docs/CNAME` for `docs.fleettracker.fyi`, and pointed in-app Help Center and `README.md` links to the custom docs portal.

## v1.0.0 — Initial Portable Release
* **White-Label & Configurable Branding:** Removed hardcoded branding across the UI, emails, and documentation; added **App Brand Name** (`App_Brand_Name`) and **Brand Accent Color** (`App_Accent_Color`) in **Enterprise Settings → Market & Shifts** and initial sheet setup.
* **Gmail-Safe Branded Email & Logo Contrast:** Upgraded HTML email templates with table-based layout, white logo-badge backing for dark headers, and unified **Notifications** settings with **Test Notifications** (single or all).
* **Generic Access Gate:** Standardized unauthorized sign-in messages to `Access Denied — Contact Administrator.` with hybrid Workspace SSO + 6-digit email OTP verification.
* **Environment & Version Badge:** Added live `v1.0.0 · STAGING` / `v1.0.0 · PROD` indicator in the topbar with commit and branch tooltips.
