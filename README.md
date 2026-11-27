# RecycleNow Web

The React web client mirrors the mobile app's donor and receiver workflows and
uses the same RecycleNow server API.

## Run locally

1. Install dependencies with `npm install`.
2. Start the server on `http://localhost:8080` and allow the web origin in its
   `CORS_ORIGINS` setting (defaults to `http://localhost:3000`).
3. Optionally set `REACT_APP_API_BASE_URL` to the server URL in a `.env` file.
   The development default is `http://localhost:8080`; the production default
   is `https://recyclenow-server.onrender.com`.
4. Run `npm start` and open `http://localhost:3000`.

The web app supports donor/receiver registration and login, donor pickup
creation, history, editing and cancellation, donor approval of receiver contact
requests, and receiver pickup search, contact requests, and completion.

## Checks

- `npm test -- --watchAll=false`
- `npm run build`
