# AgroSense Backend (Hedera Testnet)

Quick start:
1. Copy `.env.example` to `.env` and set `OPERATOR_KEY` and `API_KEY`.
2. `npm install`
3. `npm run seed` to seed demo users/projects
4. `npm run dev` to start in dev mode (nodemon)

Key endpoints (require header `x-api-key: <API_KEY>`):
- GET /api/projects
- POST /api/projects
- GET /api/projects/:id
- POST /api/projects/:id/invest
- POST /api/projects/:id/updates
- POST /api/tokens/create
- POST /api/tokens/:tokenId/associate
- POST /api/tokens/:tokenId/transfer
- GET /api/accounts/:accountId/balance
- POST /api/investments/distribute
