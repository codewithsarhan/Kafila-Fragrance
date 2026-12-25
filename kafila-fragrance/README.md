# NexaWorks

NexaWorks is an English-language, multi-workspace B2B operations application built with React, Vite, Tailwind CSS, Firebase, Cloudinary, and Recharts. The signed-in workspace includes business onboarding, products and stock, order management, customers, suppliers, purchases, payments, expenses, receipts, reports, staff access, notifications, and activity history.

## Local setup

1. Copy `.env.example` to `.env.local` and provide `VITE_FIREBASE_API_KEY` and `VITE_CLOUDINARY_CLOUD_NAME`. The Firebase web-app identifiers and Functions region are already set to the configured project defaults.
2. In Firebase Authentication, enable Email/Password and Google providers. Configure the authorized domains and email verification settings.
3. Install the Firebase CLI (`npm install -g firebase-tools`), sign in with `firebase login`, create the Firestore database, and deploy the rules with `firebase deploy --only firestore:rules`. The included `.firebaserc` targets `kafila-fragrance`; verify that is the intended project before deploying.
4. Configure the Cloudinary unsigned upload preset `kafila_unsigned` with overwrite disabled. Uploads are restricted in the client to JPG, JPEG, PNG, and WebP files up to 5 MB.
5. Install and start the client:

   ```sh
   npm install
   npm run dev
   ```

6. Enable the Firebase plan required for Cloud Functions, then install and deploy the callable Functions backend from the `functions` directory:

   ```sh
   cd functions
   npm install
   npm run lint
   cd ..
   firebase deploy --only functions
   ```

Use Node.js 22 for Firebase Functions. The client calls Functions in `VITE_FIREBASE_FUNCTIONS_REGION` (default `us-central1`).

## Data and access

Business records are scoped to `stores/{storeId}`. Owners and active members receive role-based access. Order creation, pending-order edits, approval, cancellation, inventory reservations, and finalized receipt snapshots are handled by callable Functions. Firestore rules deny client writes and deletes to orders and receipts; resolved orders are read-only through the application.

## Validation and deployment status

Run `npm run lint`, `npm run build`, and `npm run lint` in `functions` for local checks. Firebase credentials, the Firebase Emulator Suite, Cloudinary, deployed rules/Functions, and real multi-account behavior still need verification in the intended projects before production use. Team access currently requires an existing Firebase account UID; email invitations are not implemented.
