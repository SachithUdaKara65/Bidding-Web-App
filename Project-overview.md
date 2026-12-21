# Project Overview – Real-Time Goods Bidding Platform (Bidly)

## 1. Introduction

Bidly is a full-stack **Goods Bidding & Live Auction Web Application**. Users can list physical goods (vehicles, electronics, household items, lifestyle products, land, and more) for timed auctions and compete in real time using live WebSocket bidding.

## 2. User Roles

- **User (`USER`)**: Unified account role — every user can both **sell goods** (create, publish, and manage item listings) and **bid/buy** (place live bids or use Buy Now).
- **Administrator (`ADMIN`)**: Platform oversight, user status management, platform statistics, and audit logs.

## 3. Core Capabilities

1. **Goods Marketplace (`/auctions`)**: Search and filter active auctions by category, condition, price, and sort order with live countdown timers.
2. **Real-Time Auction Room (`/auctions/[itemId]`)**:
   - Powered by Socket.IO (`/auctions` namespace).
   - Instant bid updates (`bid:placed`) and auction completion notifications (`auction:closed`).
   - **Anti-sniping auto-extension**: Bids placed in the final 30 seconds automatically extend the auction by 30 seconds.
   - **Buy Now**: Optional instant purchase price that immediately closes the auction and creates an order.
3. **Unified User Dashboard (`/dashboard`)**:
   - **My Listings**: Create and publish new item listings, track current bids, or cancel listings with zero bids.
   - **My Bids**: Track active bids with real-time Winning / Outbid status.
   - **Won & Sold Orders**: View completed auctions as buyer or seller.
4. **Automated Auction Settlement**: Background scheduler settles expired auctions every 10 seconds, awarding items to the highest bidder or marking auctions with no bids as ended.
