# SecureDrop

Responsive SecureDrop Gilgit transport booking website built with React, Vite and Firebase.

## Run locally
```bash
npm install
npm run dev
``

## Firebase setup
The app uses Firebase Authentication, Realtime Database and Storage. It expects:
- `bookings/{bookingId}` for booking enquiries
- `admins/{uid}` with `active: true` for admin dashboard access

Create the intended admin user in Firebase Authentication, then add an `admins/{uid}` record for that user's UID. Protect both paths with Realtime Database Rules. Do not grant public read access to bookings or admin records.

The public booking form requires narrowly scoped unauthenticated create permission for valid booking records. Admin reads and updates should be limited to authenticated admin accounts. Validate inputs and enforce field constraints in database rules. The UI admin check is not a substitute for database authorization.

## Business details
Main Gate KIU, Nomal Road, Gilgit, 15100 · +92 311 9933029 · +92 355 4564329 · securedrop.smc.pvt@gmail.com

Package rates, route coverage, vehicle counts and availability are intentionally not invented. Confirm these with customers before accepting a booking.
