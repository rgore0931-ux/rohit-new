import os
from datetime import date

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client

load_dotenv()

app = Flask(__name__)
_supabase: Client | None = None


def get_supabase() -> Client:
    """Create the database client only when an API request needs it."""
    global _supabase
    if _supabase is None:
        url = os.environ.get("SUPABASE_URL")
        key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
        if not url or not key:
            raise RuntimeError(
                "Backend is missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY."
            )
        _supabase = create_client(url, key)
    return _supabase


@app.after_request
def add_cors_headers(response):
    # The Vite frontend and Flask API are often deployed on different hosts.
    response.headers["Access-Control-Allow-Origin"] = os.environ.get(
        "FRONTEND_ORIGIN", "*"
    )
    response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Vary"] = "Origin"
    return response


@app.errorhandler(APIError)
def handle_database_error(error):
    message = getattr(error, "message", None) or str(error)
    return jsonify({"error": message}), 400


@app.errorhandler(RuntimeError)
def handle_configuration_error(error):
    return jsonify({"error": str(error)}), 503


@app.get("/")
def index():
    return jsonify({"name": "StudentHub API", "status": "ok"})


@app.get("/api/events")
def list_events():
    response = get_supabase().table("events").select("*").execute()
    return jsonify(response.data)


@app.get("/api/events/<event_id>")
def get_event(event_id):
    response = (
        get_supabase().table("events").select("*").eq("id", event_id).limit(1).execute()
    )
    if not response.data:
        return jsonify({"error": "Event not found."}), 404
    return jsonify(response.data[0])


@app.post("/api/events")
def create_event():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify({"error": "Send event details as a JSON object."}), 400
    required = ("title", "category", "date", "location", "capacity", "organizer_id")
    missing = [
        field
        for field in required
        if body.get(field) is None or (
            isinstance(body.get(field), str) and not body[field].strip()
        )
    ]
    if missing:
        return jsonify({"error": "Missing required fields: " + ", ".join(missing)}), 400
    for field in ("title", "category", "date", "location", "organizer_id"):
        if isinstance(body[field], str):
            body[field] = body[field].strip()
    if not body["title"] or not body["category"] or not body["location"]:
        return jsonify({"error": "Title, category, and location cannot be blank."}), 400
    if isinstance(body["capacity"], bool) or isinstance(body["capacity"], float):
        return jsonify({"error": "Capacity must be a whole number."}), 400
    try:
        body["capacity"] = int(body["capacity"])
    except (TypeError, ValueError):
        return jsonify({"error": "Capacity must be a whole number."}), 400
    if body["capacity"] < 1 or body["capacity"] > 5000:
        return jsonify({"error": "Capacity must be between 1 and 5000."}), 400
    try:
        date.fromisoformat(body["date"])
    except (TypeError, ValueError):
        return jsonify({"error": "Date must use the YYYY-MM-DD format."}), 400
    response = get_supabase().table("events").insert(body).execute()
    return jsonify(response.data[0] if response.data else body), 201


@app.get("/api/users")
def list_users():
    response = get_supabase().table("users").select("*").execute()
    return jsonify(response.data)


@app.get("/api/registrations")
def list_registrations():
    response = get_supabase().table("registrations").select("*").execute()
    return jsonify(response.data)


@app.get("/api/me/registrations")
def list_user_registrations():
    user_id = request.args.get("user_id")
    if not user_id or not user_id.strip():
        return jsonify({"error": "The user_id query parameter is required."}), 400
    user_id = user_id.strip()
    response = (
        get_supabase()
        .table("registrations")
        .select("*")
        .eq("user_id", user_id)
        .execute()
    )
    return jsonify(response.data)


@app.get("/api/events/<event_id>/registrations")
def list_event_registrations(event_id):
    event_id = event_id.strip()
    if not event_id:
        return jsonify({"error": "event_id is required."}), 400
    response = (
        get_supabase()
        .table("registrations")
        .select("*")
        .eq("event_id", event_id)
        .execute()
    )
    return jsonify(response.data)


@app.post("/api/registrations")
def create_registration():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify({"error": "Both user_id and event_id are required."}), 400
    user_id = body.get("user_id")
    event_id = body.get("event_id")
    if user_id is None or event_id is None:
        return jsonify({"error": "Both user_id and event_id are required."}), 400
    if isinstance(user_id, bool) or isinstance(event_id, bool):
        return jsonify({"error": "Both user_id and event_id must be valid IDs."}), 400
    user_id = str(user_id).strip()
    event_id = str(event_id).strip()
    if not user_id or not event_id:
        return jsonify({"error": "Both user_id and event_id are required."}), 400

    event_response = (
        get_supabase().table("events").select("id, capacity").eq("id", event_id).limit(1).execute()
    )
    if not event_response.data:
        return jsonify({"error": "Event not found."}), 404

    registration_response = (
        get_supabase()
        .table("registrations")
        .select("id")
        .eq("user_id", user_id)
        .eq("event_id", event_id)
        .limit(1)
        .execute()
    )
    if registration_response.data:
        return jsonify({"error": "This user is already registered for the event."}), 409

    capacity = event_response.data[0].get("capacity")
    if capacity is not None:
        try:
            capacity = int(capacity)
        except (TypeError, ValueError):
            capacity = None
        if capacity is not None:
            count_response = (
                get_supabase()
                .table("registrations")
                .select("id")
                .eq("event_id", event_id)
                .execute()
            )
            if len(count_response.data or []) >= capacity:
                return jsonify({"error": "This event is full."}), 409

    body["user_id"] = user_id
    body["event_id"] = event_id
    response = get_supabase().table("registrations").insert(body).execute()
    return jsonify(response.data[0] if response.data else body), 201


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
