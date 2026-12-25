# Project Progress

## Current direction

The former fragrance storefront is being reshaped into NexaWorks, an English-language B2B business operations application with a blue-and-white interface and private multi-business workspaces.

## Implemented in the current revision

- Email/password and Google authentication flows, password reset, and email-verification gating.
- Four-step workspace setup and editable business profile, logo, currency, branding, and contact details.
- Store-scoped products, product images, inventory adjustments, customers, suppliers, purchases, payments, expenses, credit balances, reports, staff access, notifications, and activity views.
- Role-filtered navigation and Firestore rules for owners and active team members.
- Firebase callable Functions for server-priced order submissions, stock reservations, pending-order edits, approval/cancellation, stock movements, and immutable finalized receipt snapshots.
- Order history, printable receipt previews using saved business and order snapshots, and no UI path for deleting orders or modifying resolved orders.
- `firebase.json`, Firestore index configuration, Functions dependencies, environment template, and setup documentation.

## Local validation

- Latest `npm run lint` passed.
- Latest `npm run build` passed; Vite reports a large-chunk warning for the generated JavaScript.
- Latest `npm run lint` in `functions` passed (Node syntax check). Dependencies were installed with Node 24, which warns that the Functions runtime is configured for Node 22.
- Local browser preview displayed the NexaWorks sign-in screen.
- Firebase Functions syntax and rules have not been tested in an emulator.
- Live Firebase/Cloudinary configuration, deployed rules/Functions, and multi-account behavior have not been verified.
- Workspace creation now writes only the owner-scoped store record, avoiding a bootstrap batch that also depends on cross-document `getAfter` membership checks. If the deployed Firebase rules are still stale, the UI now explains that they must be published.

## Remaining work and limitations

- Configure the project credentials and verify the full sign-up, workspace, image upload, data, and order lifecycle against Firebase and Cloudinary.
- Run Firestore Rules and callable transaction tests in the Firebase Emulator Suite.
- Staff invitations by email are not implemented; owners currently add an existing account by UID.
- Some reporting, search, pagination, export, and account workflows remain basic and need additional product validation.
- This project is not yet verified or ready to describe as production deployed.
