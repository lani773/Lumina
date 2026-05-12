# Next.js Migration

This project has been migrated from Vite + Express to Next.js (App Router).

## Changes
- Express backend logic moved to `app/api` routes.
- Frontend components updated with `"use client"` directives where necessary.
- Main entry point moved to `app/page.tsx`.
- Global styles moved to `app/globals.css`.

## Micro-UX Improvements
- Password visibility toggle in Login is now keyboard accessible (`tabIndex={0}`).
- "Copy to Clipboard" button in Admin Dashboard provides visual feedback on success.
