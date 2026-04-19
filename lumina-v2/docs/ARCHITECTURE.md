# System Architecture

## Overview
Lumina Smart Control is built using a modern, scalable architecture designed for high performance and security.

## Frontend Architecture
- **Framework:** React 19 + Vite
- **Styling:** Tailwind CSS + Framer Motion for animations
- **State Management:** React Hooks (useState, useEffect, useCallback)
- **Routing:** Conditional rendering based on user roles and active pages
- **Real-time:** WebSocket integration for live device updates

## Backend Architecture
- **Runtime:** Node.js with Express
- **Language:** TypeScript
- **Authentication:** JWT (JSON Web Tokens) with Role-Based Access Control (RBAC)
- **Security:** Helmet, CORS, Express Rate Limit, Bcrypt for password hashing

## Device Communication
- **Protocol:** HTTP/REST for configuration, WebSockets for real-time telemetry
- **Firmware:** Auto-generated Arduino C++ code tailored for ESP8266/ESP32 microcontrollers
- **Security:** Pre-shared Secret Keys for device-to-server authentication

## Deployment Strategy
- **Hosting:** Designed to be easily deployable on Netlify, Vercel, or Google Cloud Run.
- **Environment:** Configuration managed via `.env` files.
