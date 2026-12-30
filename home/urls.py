from django.urls import path

from . import views
from .auth import AuthView


urlpatterns = [
    path("", views.index, name="index"),
    path("api/auth/me/", AuthView.as_view(action="me"), name="auth_me"),
    path("api/auth/register/", AuthView.as_view(action="register"), name="auth_register"),
    path("api/auth/login/", AuthView.as_view(action="login"), name="auth_login"),
    path("api/auth/logout/", AuthView.as_view(action="logout"), name="auth_logout"),
    path("api/courses/", views.courses_collection, name="courses_collection"),
    path("api/courses/<int:course_id>/", views.course_detail, name="course_detail"),
]