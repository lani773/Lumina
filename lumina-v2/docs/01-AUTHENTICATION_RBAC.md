# Feature Deep Dive: Authentication & Role-Based Access Control (RBAC)

## Overview
ChromaCore implements a strict, enterprise-grade security model to ensure that IoT devices are protected from unauthorized access while allowing flexible sharing among household members or enterprise teams.

## 1. Authentication Mechanism
*   **JWT (JSON Web Tokens):** All API requests are secured using stateless JWTs. Upon successful login, the client receives an access token (short-lived) and a refresh token (HttpOnly cookie).
*   **Password Hashing:** Passwords are never stored in plain text. The backend utilizes `bcrypt` or `Argon2` with a high work factor.

## 2. Global Roles
Users are assigned a global role that dictates their access to the Admin Dashboard and system-wide settings:
*   **Admin:** Full access. Can register new microcontrollers, compile firmware, delete users, and manage global settings.
*   **User:** Standard access. Can interact with assigned devices, create personal schedules, and view telemetry. Cannot flash firmware or delete devices.
*   **Guest:** Read-only or highly restricted access. Typically used for temporary visitors.

## 3. Granular Accessory Permissions
Beyond global roles, ChromaCore features a highly granular permission system at the individual *Accessory (Module)* level. An Admin can grant or revoke specific capabilities for any user on any specific lamp or sensor:
*   `canToggle`: Permission to turn a relay/lamp ON or OFF.
*   `canTimer`: Permission to set countdown timers.
*   `canSchedule`: Permission to create recurring cron-based schedules.
*   `canRename`: Permission to change the display name of the accessory.
*   `canFavorite`: Permission to pin the accessory to their personal dashboard.
*   `canViewStats`: Permission to view historical energy usage and sensor graphs.

## 4. Security Implementation Details
*   **Frontend:** The React UI dynamically hides or disables buttons (e.g., the Settings gear, the OTA update tab) based on the current user's JWT payload and specific accessory permissions.
*   **Backend:** Every API endpoint must verify the JWT and check the specific permission flag before executing a command (e.g., checking `canToggle` before publishing an MQTT message to turn on a light).
