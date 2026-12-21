# Bidly — Real-Time Goods Bidding & Auction Platform

## Overview

A full-stack monorepo for a **Real-Time Goods Bidding & Live Auction Platform**. Any registered user can list goods for auction and place live bids on other users' items in real time via WebSockets.

## Architecture

- `apps/web`: Next.js 15, TypeScript, Tailwind CSS, and `socket.io-client` for live auction rooms (`/auctions`, `/auctions/[itemId]`, `/dashboard`).
- `apps/api`: NestJS REST API & Socket.IO WebSocket Gateway (`/auctions` namespace), Prisma ORM, PostgreSQL, JWT authentication, and scheduled auction settlement.
- `packages/shared-types`: Shared TypeScript contracts and WebSocket event types.
- `packages/shared-validation`: Shared Zod validation schemas.
- `packages/config`: Shared TypeScript and ESLint configuration.
- `apps/mobile`: Reserved for a future React Native / Expo client consuming the same API.

## Development

```bash
# Install dependencies
npm install

# Run backend API (http://localhost:3001)
npm run dev:api

# Run frontend web app (http://localhost:3000)
npm run dev:web
```
