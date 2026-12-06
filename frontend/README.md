# StudentHub frontend

React + Vite app for the StudentHub campus events interface.

The role and user selectors are demo controls only; this project does not include login or server-side role authorization.

## Run locally

1. Install frontend dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to the Flask API address.
3. Start the backend from `backend/` with `python app.py`.
4. Start the frontend from `frontend/` with `npm run dev`.

The backend needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `backend/.env` (or its deployment environment). The API reads and writes the `users`, `events`, and `registrations` Supabase tables. Make sure these tables and their row-level security policies allow the operations the app needs.

The frontend expects these backend routes:

- `GET /api/events` and `GET /api/events/<id>`
- `POST /api/events`
- `GET /api/users`
- `GET /api/registrations` and `POST /api/registrations`
- `GET /api/me/registrations?user_id=<id>`
- `GET /api/events/<id>/registrations`

For separate frontend and backend deployments, set `VITE_API_BASE_URL` to the deployed Flask service URL when building the frontend. Set `FRONTEND_ORIGIN` on the backend to the deployed frontend origin if you want to restrict browser access to one site.

The production frontend currently uses `https://rohit-new-1.onrender.com` when no `VITE_API_BASE_URL` override is provided.
