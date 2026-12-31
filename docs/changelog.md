# Release Notes & Semantic Versioning (v1.0.0)

FleetTracking follows **Semantic Versioning (`MAJOR.MINOR.PATCH`)**, synchronized across `package.json`, the live dashboard version badge, GitHub Releases, and this documentation portal.

* **Major (`X.0.0`):** Substantial workflow changes or breaking schema/config updates. Prior major documentation sets are archived under `/v1/`, `/v2/`, etc.
* **Minor (`1.X.0`):** Backwards-compatible features and UI/report enhancements.
* **Patch (`1.0.X`):** Bug fixes, test/lint updates, and documentation clarifications.

---

## v1.0.0 — Initial Portable Release
* **White-Label & Configurable Branding:** Removed hardcoded branding across the UI, emails, and documentation; added **App Brand Name** (`App_Brand_Name`) and **Brand Accent Color** (`App_Accent_Color`) in **Enterprise Settings → Market & Shifts** and initial sheet setup.
* **Gmail-Safe Branded Email & Logo Contrast:** Upgraded HTML email templates with table-based layout, white logo-badge backing for dark headers, and unified **Notifications** settings with **Test Notifications** (single or all).
* **Generic Access Gate:** Standardized unauthorized sign-in messages to `Access Denied — Contact Administrator.` with hybrid Workspace SSO + 6-digit email OTP verification.
* **Environment & Version Badge:** Added live `v1.0.0 · STAGING` / `v1.0.0 · PROD` indicator in the topbar with commit and branch tooltips.
