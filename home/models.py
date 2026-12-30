from django.core.exceptions import ValidationError
from django.db import models
from django.conf import settings



class Course(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="courses",
    )
    class Day(models.IntegerChoices):
        MONDAY = 1, "Hétfő"
        TUESDAY = 2, "Kedd"
        WEDNESDAY = 3, "Szerda"
        THURSDAY = 4, "Csütörtök"
        FRIDAY = 5, "Péntek"

    class Color(models.TextChoices):
        BLUE = "blue", "Kék"
        PURPLE = "purple", "Lila"
        ORANGE = "orange", "Narancs"
        GREEN = "green", "Zöld"
        PINK = "pink", "Rózsaszín"

    name = models.CharField(max_length=40)
    code = models.CharField(max_length=12)
    day = models.IntegerField(choices=Day.choices)
    color = models.CharField(max_length=16, choices=Color.choices, default=Color.BLUE)
    start_time = models.TimeField()
    end_time = models.TimeField()
    room = models.CharField(max_length=30, blank=True)

    class Meta:
        ordering = ["day", "start_time", "code"]

    def __str__(self):
        return f"{self.code} - {self.name}"

    def clean(self):
        if self.end_time <= self.start_time:
            raise ValidationError("A befejezésnek a kezdés után kell lennie.")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "code": self.code,
            "day": self.day,
            "color": self.color,
            "start": self.start_time.strftime("%H:%M"),
            "end": self.end_time.strftime("%H:%M"),
            "room": self.room,
        }