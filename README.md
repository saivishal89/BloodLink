# BloodLink

**Every Drop Counts. Every Life Matters.**

BloodLink is an emergency blood donation coordination platform connecting blood requesters, eligible voluntary donors, and hospitals with real-time Firestore sync, AI-powered blood request scanning, donor-unit allocation, and live location tracking.

## Features

- **Firebase Auth & Real-Time Firestore Sync:** Multi-user emergency request broadcasting, donor acceptance, and status updates across devices.
- **AI Blood Request Scanner:** Extracts structured request details from uploaded screenshots/photos or pasted WhatsApp/SMS messages with human review before broadcasting.
- **Dynamic Multi-Unit Management:** Reserves donor slots safely, updates remaining units in real time, and handles cancellations cleanly.
- **Consent-Based Live Tracking & Certificates:** Journey status timeline, hospital search via OpenStreetMap Nominatim, donation verification, and Hero certificates.
- **Mobile-First PWA & Capacitor Android Ready:** Installable PWA and `android/` Capacitor project included.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file in the root directory (never commit `.env` to Git):
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_AI_SCAN_ENDPOINT=/api/ai/scan-request

   # Server-only (used by Vite dev middleware or your backend API)
   GROQ_API_KEY=your_groq_api_key
   GROQ_TEXT_MODEL=openai/gpt-oss-120b
   GROQ_VISION_MODEL=meta-llama/llama-4-maverick-17b-128e-instruct
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Deployment Notes

- Add the `VITE_FIREBASE_*` environment variables in your hosting provider (Vercel, Netlify, etc.).
- Add your deployed domain under **Firebase Console -> Authentication -> Settings -> Authorized domains**.
- Enable **Cloud Firestore** and deploy `firestore.rules`.
