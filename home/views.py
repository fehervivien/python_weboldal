import json
from datetime import time

from django.core.exceptions import ValidationError
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .models import Course


@ensure_csrf_cookie
def index(request):
    return render(request, "index.html")


def _parse_time(value: str) -> time:
    parts = value.split(":")
    if len(parts) != 2:
        raise ValueError("Érvénytelen időformátum.")
    hours = int(parts[0])
    minutes = int(parts[1])
    return time(hour=hours, minute=minutes)


def _has_overlap(
    user,
    day: int,
    start_time: time,
    end_time: time,
    exclude_id: int | None = None,
) -> bool:
    qs = Course.objects.filter(user=user, day=day)
    if exclude_id is not None:
        qs = qs.exclude(pk=exclude_id)
    for course in qs:
        if course.start_time < end_time and course.end_time > start_time:
            return True
    return False


def _require_auth(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Bejelentkezés szükséges."}, status=401)
    return None


@require_http_methods(["GET", "POST", "DELETE"])
def courses_collection(request):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    if request.method == "GET":
        query = request.GET.get("q", "").strip().lower()
        courses = list(Course.objects.filter(user=request.user))
        if query:
            courses = [
                c
                for c in courses
                if query in c.name.lower()
                or query in c.code.lower()
                or query in c.room.lower()
            ]
        return JsonResponse({"courses": [c.to_dict() for c in courses]})

    if request.method == "DELETE":
        deleted, _ = Course.objects.filter(user=request.user).delete()
        return JsonResponse({"deleted": deleted})

    try:
        data = json.loads(request.body.decode("utf-8"))
        name = str(data.get("name", "")).strip()
        code = str(data.get("code", "")).strip()
        day = int(data.get("day"))
        color = str(data.get("color", Course.Color.BLUE)).strip()
        start_time = _parse_time(str(data.get("start", "")).strip())
        end_time = _parse_time(str(data.get("end", "")).strip())
        room = str(data.get("room", "")).strip()
    except (UnicodeDecodeError, json.JSONDecodeError, TypeError, ValueError):
        return JsonResponse({"error": "Érvénytelen bemeneti adatok."}, status=400)

    course = Course(
        user=request.user,
        name=name,
        code=code,
        day=day,
        color=color,
        start_time=start_time,
        end_time=end_time,
        room=room,
    )

    try:
        course.full_clean()
    except ValidationError as exc:
        messages = []
        for field_errors in exc.message_dict.values():
            messages.extend(field_errors)
        return JsonResponse(
            {"error": " ".join(messages) or "Érvénytelen kurzusadatok."},
            status=400,
        )

    if _has_overlap(request.user, day, start_time, end_time):
        return JsonResponse(
            {"error": "Ezen a napon már van kurzus az átfedő időszakban."},
            status=409,
        )

    course.save()
    return JsonResponse({"course": course.to_dict()}, status=201)


@require_http_methods(["PATCH", "DELETE"])
def course_detail(request, course_id: int):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    try:
        course = Course.objects.get(pk=course_id, user=request.user)
    except Course.DoesNotExist:
        return JsonResponse({"error": "Kurzus nem található."}, status=404)

    if request.method == "DELETE":
        course.delete()
        return JsonResponse({"deleted": course_id})

    try:
        data = json.loads(request.body.decode("utf-8"))
        if "name" in data:
            course.name = str(data["name"]).strip()
        if "code" in data:
            course.code = str(data["code"]).strip()
        if "day" in data:
            course.day = int(data["day"])
        if "color" in data:
            course.color = str(data["color"]).strip()
        if "start" in data:
            course.start_time = _parse_time(str(data["start"]).strip())
        if "end" in data:
            course.end_time = _parse_time(str(data["end"]).strip())
        if "room" in data:
            course.room = str(data["room"]).strip()
    except (UnicodeDecodeError, json.JSONDecodeError, TypeError, ValueError):
        return JsonResponse({"error": "Érvénytelen bemeneti adatok."}, status=400)

    try:
        course.full_clean()
    except ValidationError as exc:
        messages = []
        for field_errors in exc.message_dict.values():
            messages.extend(field_errors)
        return JsonResponse(
            {"error": " ".join(messages) or "Érvénytelen kurzusadatok."},
            status=400,
        )

    if _has_overlap(
        request.user,
        course.day,
        course.start_time,
        course.end_time,
        exclude_id=course.id,
    ):
        return JsonResponse(
            {"error": "Ezen a napon már van kurzus az átfedő időszakban."},
            status=409,
        )

    course.save()
    return JsonResponse({"course": course.to_dict()})