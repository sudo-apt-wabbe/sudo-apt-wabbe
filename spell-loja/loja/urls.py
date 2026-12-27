from django.urls import path

from . import views

urlpatterns = [
    path("", views.inicio, name="inicio"),
    path("camiseta/<slug:slug>/", views.camiseta, name="camiseta"),
]
