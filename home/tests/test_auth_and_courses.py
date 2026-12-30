import json

from django.contrib.auth.models import User
from django.test import TestCase


class AuthAndCourseIsolationTests(TestCase):
    def _post_json(self, url, payload):
        return self.client.post(
            url,
            data=json.dumps(payload),
            content_type="application/json",
        )

    def test_register_creates_user_and_logs_in(self):
        response = self._post_json(
            "/api/auth/register/",
            {
                "username": "anna_dev",
                "email": "anna@example.com",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
            },
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertTrue(data["authenticated"])
        self.assertEqual(data["user"]["username"], "anna_dev")
        self.assertTrue(User.objects.filter(username="anna_dev").exists())

        me_response = self.client.get("/api/auth/me/")
        self.assertEqual(me_response.status_code, 200)
        self.assertTrue(me_response.json()["authenticated"])

    def test_login_valid_and_invalid_credentials(self):
        User.objects.create_user(username="bela", password="CorrectPassword123!")

        bad = self._post_json(
            "/api/auth/login/",
            {"username": "bela", "password": "WrongPassword!"},
        )
        self.assertEqual(bad.status_code, 401)

        ok = self._post_json(
            "/api/auth/login/",
            {"username": "bela", "password": "CorrectPassword123!"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.json()["authenticated"])
        self.assertEqual(ok.json()["user"]["username"], "bela")

    def test_logout_clears_session(self):
        user = User.objects.create_user(username="kata", password="StrongPassword123!")
        self.client.force_login(user)

        response = self.client.post("/api/auth/logout/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["authenticated"])

        me_response = self.client.get("/api/auth/me/")
        self.assertFalse(me_response.json()["authenticated"])

    def test_courses_are_isolated_between_users(self):
        user_a = User.objects.create_user(username="user_a", password="Password123!")
        user_b = User.objects.create_user(username="user_b", password="Password123!")

        self.client.force_login(user_a)
        create_res = self._post_json(
            "/api/courses/",
            {
                "name": "Adatbázisok",
                "code": "DB-101",
                "day": 1,
                "color": "blue",
                "start": "09:00",
                "end": "10:30",
                "room": "F-202",
            },
        )
        self.assertIn(create_res.status_code, (200, 201))

        list_a = self.client.get("/api/courses/").json()
        self.assertEqual(len(list_a["courses"]), 1)

        self.client.force_login(user_b)
        list_b = self.client.get("/api/courses/").json()
        self.assertEqual(len(list_b["courses"]), 0)