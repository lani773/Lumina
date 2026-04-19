# Setup & Installation Guide

## Prerequisites
- Node.js (v18 or higher)
- npm or yarn

## Local Development Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Configuration**
   Copy the example environment file and configure your secrets:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a secure `JWT_SECRET`.

3. **Start the Development Server**
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:3000`.

## Production Deployment (Netlify)

This project is optimized for Netlify deployment.

1. Connect your GitHub repository to Netlify.
2. Set the Build Command to: `npm run build`
3. Set the Publish Directory to: `dist`
4. Add your Environment Variables (`JWT_SECRET`, etc.) in the Netlify dashboard.
5. Deploy!

## Running Tests
To run the Vitest test suite:
```bash
npm run test
```
