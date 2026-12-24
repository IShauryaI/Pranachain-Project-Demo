"""
URLs for accounts app
"""

from django.urls import path
from .views import RegisterView, ProfileView, DoctorListView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('doctors/', DoctorListView.as_view(), name='doctor_list'),
]