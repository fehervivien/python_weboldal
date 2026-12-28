from django.urls import path
from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("api/courses/", views.courses_collection, name="courses_collection"),
    path("api/courses/<int:course_id>/", views.course_detail, name="course_detail"),
]