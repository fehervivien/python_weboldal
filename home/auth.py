import json

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.utils.decorators import method_decorator
from django.views import View
from django.views.decorators.csrf import ensure_csrf_cookie


class AuthService:
    @staticmethod
    def serialize_user(user):
        if not user or not user.is_authenticated:
            return None
        return {
            "id": user.id,
            "username": user.username,
            "email": user.email,
        }

    @staticmethod
    def parse_json_body(request):
        try:
            data = json.loads(request.body.decode("utf-8") or "{}")
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, "Érvénytelen JSON formátum."
        if not isinstance(data, dict):
            return None, "Érvénytelen kérésadatok."
        return data, None

    @classmethod
    def register(cls, request):
        data, err = cls.parse_json_body(request)
        if err:
            return JsonResponse({"error": err}, status=400)

        username = str(data.get("username") or "").strip()
        password = str(data.get("password") or "")
        password_confirm = data.get("password_confirm")
        email = str(data.get("email") or "").strip()

        if len(username) < 3:
            return JsonResponse(
                {"error": "A felhasználónév legalább 3 karakter legyen."},
                status=400,
            )
        if len(password) < 6:
            return JsonResponse(
                {"error": "A jelszó legalább 6 karakter legyen."},
                status=400,
            )
        if password_confirm is not None and str(password_confirm) != password:
            return JsonResponse(
                {"error": "A két jelszó nem egyezik."},
                status=400,
            )
        if User.objects.filter(username__iexact=username).exists():
            return JsonResponse(
                {"error": "Ez a felhasználónév már foglalt."},
                status=409,
            )

        temp_user = User(username=username, email=email)
        try:
            validate_password(password, user=temp_user)
        except ValidationError as exc:
            return JsonResponse({"error": " ".join(exc.messages)}, status=400)

        try:
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
            )
        except IntegrityError:
            return JsonResponse(
                {"error": "A fiók létrehozása közben ütközés történt."},
                status=409,
            )

        login(request, user)
        return JsonResponse(
            {"authenticated": True, "user": cls.serialize_user(user)},
            status=201,
        )

    @classmethod
    def login_user(cls, request):
        data, err = cls.parse_json_body(request)
        if err:
            return JsonResponse({"error": err}, status=400)

        username = str(data.get("username") or "").strip()
        password = str(data.get("password") or "")

        if not username or not password:
            return JsonResponse(
                {"error": "Add meg a felhasználónevet és a jelszót."},
                status=400,
            )

        user = authenticate(request, username=username, password=password)
        if user is None:
            return JsonResponse(
                {"error": "Hibás felhasználónév vagy jelszó."},
                status=401,
            )

        login(request, user)
        return JsonResponse(
            {"authenticated": True, "user": cls.serialize_user(user)},
            status=200,
        )

    @classmethod
    def logout_user(cls, request):
        logout(request)
        return JsonResponse({"authenticated": False, "user": None}, status=200)

    @classmethod
    def me(cls, request):
        user = request.user
        return JsonResponse(
            {
                "authenticated": bool(user and user.is_authenticated),
                "user": cls.serialize_user(user),
            },
            status=200,
        )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class AuthView(View):
    action = None

    def get(self, request, *args, **kwargs):
        if self.action == "me":
            return AuthService.me(request)
        return JsonResponse({"error": "Metódus nem engedélyezett."}, status=405)

    def post(self, request, *args, **kwargs):
        if self.action == "register":
            return AuthService.register(request)
        if self.action == "login":
            return AuthService.login_user(request)
        if self.action == "logout":
            return AuthService.logout_user(request)
        return JsonResponse({"error": "Metódus nem engedélyezett."}, status=405)