# StudentHub frontend

React + Vite app based on the three supplied StudentHub designs. It contains no login, authentication, or authorization flow.

## Run locally

```sh
npm install
npm run dev
```

The API base defaults to https://rohit-new-1.onrender.com and can be overridden with VITE_API_BASE_URL (see .env.example). The client uses the event and registration routes referenced by the designs, plus /api/users for the role/user selector. The screenshots/api.png reference was not present in the workspace, so the full route list and request schemas could not be confirmed. The attempted live checks for /api/events, /api/users, /api/registrations, and /api/me/registrations returned 404.
