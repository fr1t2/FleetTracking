# Serving This Documentation on GitHub Pages

Your documentation portal in `docs/` uses **Docsify**—a zero-build-step documentation engine that turns your Markdown files into a searchable, styled web portal with Mermaid diagrams and copy-to-clipboard code blocks.

Whenever you edit any `.md` file inside `docs/` and push to `main`, GitHub Pages updates automatically within ~30–60 seconds.

---

## 1. Enable GitHub Pages from `/docs`

1. Make sure `docs/` is committed and pushed to your **`main`** branch:
   ```powershell
   git add README.md docs/
   git commit -m "Add searchable Docsify documentation portal"
   git push origin main
   ```
2. Open your repository on GitHub (`https://github.com/fr1t2/FleetTracking`).
3. Click **Settings** (top repository tab) → **Pages** (in the left sidebar under *Code and automation*).
4. Under **Build and deployment**:
   * **Source:** Select **Deploy from a branch**.
   * **Branch:** Select **`main`** and change the folder dropdown from `/(root)` to **`/docs`**.
5. Click **Save**.
6. Wait ~1 minute and refresh the Pages settings screen. Your live URL will appear at the top:
   ```text
   https://fr1t2.github.io/FleetTracking/
   ```

---

## 2. Important Privacy Note for Private Repositories

* **GitHub Free:** GitHub Pages is only available on public repositories.
* **GitHub Pro / Team:** You *can* publish GitHub Pages from a private repository, **but the published Pages site is publicly accessible on the internet** to anyone with the URL.
* **GitHub Enterprise Cloud:** Supports **Private** GitHub Pages sites restricted to organization members with repository read access (*Settings → Pages → Visibility → Private*).

> **Security Best Practice:** Never put real `scriptId`s, `deploymentId`s, employee phone numbers, or internal passwords inside `docs/`. Keep real market IDs strictly in `markets.json` (which stays outside `docs/` and is never published by GitHub Pages).

---

## 3. Previewing the Docs Locally (Before Pushing)

You can preview the full searchable Docsify site on your Windows machine in one command (no permanent install required):

```powershell
npx docsify-cli serve docs
```
Then open `http://localhost:3000` in your browser.

---

## 4. Keeping the Docs Current

* **Edit any page:** Open the corresponding `.md` file in `docs/`, edit in VS Code, run `npm run format` (optional), and push to `main`.
* **Add a new page:** Create `docs/my-new-guide.md` and add a bullet link to `docs/_sidebar.md`—Docsify automatically indexes it for full-text search.
* **Delete old `_docs/` folder:** Once you verify everything in `docs/`, you can remove the legacy `_docs/` folder so there is only one source of truth.
