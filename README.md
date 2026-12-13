# Kondapur Vegetarian Salad Counter & QR Menu App

Local-first, offline-ready Progressive Web App (PWA) built for the vegetarian salad stall outside gyms in Kondapur, Hyderabad. Designed for 4 partners operating on iPads at the counter and mobile phones.

---

## 🌟 Key Architecture & Highlights

1. **Two Distinct Views / Hash Routing:**
   - **Stall Operator App (`/#/` or `/#/pos`):** Counter billing, live digital nutrition ticket, digital scale gram adjuster, manual pre-orders, inventory stock management, and daily financial summary.
   - **Customer QR Menu (`/#/menu`):** Self-contained, customer-facing menu loaded via counter QR code. Completely isolated from operator billing and financial data. Generates 1-tap WhatsApp pre-orders without copy-pasting.

2. **Local-First & Offline Privacy:**
   - All counter transactions, inventory logs, and pre-orders are stored in the browser using **IndexedDB** (`KondapurSaladDB`).
   - Counter works 100% offline. Zero backend servers, zero database hosting costs.

3. **Live QR Menu Sync via GitHub Contents API:**
   - Update prices or seasonal ingredients directly on the iPad.
   - Tap **"Sync Menu to Live Site"** in Settings: directly commits `public/menu.json` to your GitHub repo using a scoped Personal Access Token (stored only locally in the browser).
   - Commit message: `"Update menu.json from Stall App"` (triggers static host deployment on GitHub Pages, Cloudflare Pages, or Vercel).
   - Zero-token fallback: **"Download `menu.json`"** button for drag-and-drop manual updates.

4. **Kondapur Gym-Targeted Vegetarian Seed Menu:**
   - **Chef's Signature Bowls:**
     - *Gym Beast High-Protein Bowl* (34g Protein, Malai Paneer, Tofu, Soya, Sprouts, Tandoori Hung Curd)
     - *Balanced Fit Post-Workout Bowl* (23.5g Protein, Chana, Sprouts, Paneer, Mint Hung Curd)
     - *Kondapur Lean Green & Crunch* (Low-calorie detox, EVOO lemon vinaigrette, 15g Fiber)
     - *Sprout & Seed Power Crunch* (Living enzymes, roasted garlic hung curd)
   - **100% Greek Hung Curd Dressings (No Commercial Mayo):**
     - Mint-Coriander Hung Curd
     - Tandoori Spiced Hung Curd
     - Roasted Garlic & Pepper Hung Curd
     - Cold-Pressed Lemon-Olive Oil Vinaigrette
     - Extra Virgin Olive Oil drizzle

---

## 🚀 Quick Start (Development & Local Run)

```bash
# 1. Install dependencies
npm install

# 2. Run local development server
npm run dev

# 3. Build for production (outputs to /dist)
npm run build
```

---

## 🌐 Free Deployment Options

### Option A: GitHub Pages (Recommended)
1. Push this repository to GitHub.
2. In your repository on GitHub, go to **Settings** > **Pages**.
3. Under **Build and deployment**, set Source to **GitHub Actions** (or deploy the `dist/` folder).
4. Because the app uses relative assets (`base: './'`) and **Hash Routing** (`/#/menu`), it loads cleanly without 404s on subpaths!

### Option B: Cloudflare Pages / Vercel / Netlify
1. Connect your repository.
2. Set Build Command: `npm run build`.
3. Set Output Directory: `dist`.

---

## 📱 Operating Workflows

### 1. Counter Rush Billing (iPad / Counter Screen)
1. Tap a **Chef's Preset Bowl** or tap individual ingredients.
2. If using a digital scale at the counter, tap the **Scale (⚖️)** icon on any ingredient (e.g. Paneer) to set exact grams (e.g. 65g) to recalculate macros and deduct stock accurately.
3. Select payment method: **UPI**, **Cash**, or **Prepaid**.
4. Tap **Complete Order**: records the sale, logs revenue, and deducts ingredient inventory.
5. If you made a misclick, tap the **Undo Order** banner (available for 45s) to restore inventory and cancel the sale immediately.

### 2. Manual WhatsApp Pre-Orders
1. When a gym customer messages you on WhatsApp for morning pickup, open the **Pre-Orders** tab.
2. Tap **"+ Log WhatsApp Pre-Order"**.
3. Enter Customer Name (e.g. "Rahul - Gold Gym"), Pickup Time ("07:45 AM"), select their bowl and payment status (`Paid (UPI)` or `Pay at Pickup`).
4. When the customer arrives, tap **"Deliver & Deduct Stock"** to finalize the order.

### 3. Customer QR Ordering
1. Customer scans the QR code outside the gym which opens `https://<your-domain>/#/menu`.
2. Customer selects a preset or builds their own bowl, viewing live calories and protein.
3. Customer taps **"Order on WhatsApp"**, enters their name and pickup time, and sends a pre-formatted message directly to your WhatsApp number.
