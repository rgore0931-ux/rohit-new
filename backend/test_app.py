import unittest

from app import app


class RegistrationValidationTests(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def test_root_status(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["status"], "ok")

    def test_registration_requires_ids(self):
        response = self.client.post("/api/registrations", json={})
        self.assertEqual(response.status_code, 400)
        self.assertIn("required", response.get_json()["error"])

    def test_registration_rejects_blank_ids(self):
        response = self.client.post(
            "/api/registrations",
            json={"user_id": "  ", "event_id": ""},
        )
        self.assertEqual(response.status_code, 400)

    def test_event_creation_requires_fields(self):
        response = self.client.post("/api/events", json={})
        self.assertEqual(response.status_code, 400)
        self.assertIn("Missing required fields", response.get_json()["error"])

    def test_event_creation_rejects_boolean_capacity(self):
        response = self.client.post(
            "/api/events",
            json={
                "title": "Test",
                "category": "Career",
                "date": "2026-12-10",
                "location": "Hall",
                "capacity": True,
                "organizer_id": "user-1",
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("whole number", response.get_json()["error"])

    def test_event_creation_rejects_fractional_capacity(self):
        response = self.client.post(
            "/api/events",
            json={
                "title": "Test",
                "category": "Career",
                "date": "2026-12-10",
                "location": "Hall",
                "capacity": 40.5,
                "organizer_id": "user-1",
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("whole number", response.get_json()["error"])

    def test_event_creation_rejects_invalid_date(self):
        response = self.client.post(
            "/api/events",
            json={
                "title": "Test",
                "category": "Career",
                "date": "next Friday",
                "location": "Hall",
                "capacity": 40,
                "organizer_id": "user-1",
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("YYYY-MM-DD", response.get_json()["error"])

    def test_registration_rejects_boolean_ids(self):
        response = self.client.post(
            "/api/registrations",
            json={"user_id": True, "event_id": "event-1"},
        )
        self.assertEqual(response.status_code, 400)

    def test_cors_headers_are_added(self):
        response = self.client.get("/", headers={"Origin": "http://localhost:5173"})
        self.assertIn("Access-Control-Allow-Origin", response.headers)
        self.assertIn("Content-Type", response.headers["Access-Control-Allow-Headers"])


if __name__ == "__main__":
    unittest.main()
