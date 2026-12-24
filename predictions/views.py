"""Results, doctor notes and patient-controlled access."""

from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .access import access_chain, visible_predictions
from .serializers import PredictionSerializer, SimplePredictionSerializer

User = get_user_model()


class IsPatient(BasePermission):
    message = "Only patients can do this."

    def has_permission(self, request, view) -> bool:
        return getattr(request.user, "user_type", None) == "patient"


class IsDoctor(BasePermission):
    message = "Only doctors can do this."

    def has_permission(self, request, view) -> bool:
        return getattr(request.user, "user_type", None) == "doctor"


class PredictionListView(generics.ListAPIView):
    serializer_class = PredictionSerializer

    def get_queryset(self):
        return visible_predictions(self.request.user)


class PredictionDetailView(generics.RetrieveAPIView):
    def get_queryset(self):
        return visible_predictions(self.request.user)

    def get_serializer_class(self):
        return PredictionSerializer if self.request.user.user_type == "doctor" else SimplePredictionSerializer


class UpdateClinicalNotesView(APIView):
    permission_classes = [IsAuthenticated, IsDoctor]

    def patch(self, request, pk):
        prediction = get_object_or_404(visible_predictions(request.user), id=pk)
        prediction.doctor_notes = str(request.data.get("doctor_notes", ""))[:10_000]
        if request.data.get("reviewed"):
            prediction.reviewed_by_doctor = request.user
        prediction.save(update_fields=["doctor_notes", "reviewed_by_doctor"])
        return Response({"success": True, "message": "Clinical notes saved successfully", "prediction": PredictionSerializer(prediction).data})


def find_doctor(request):
    email = str(request.data.get("doctor_email", "")).strip()
    return User.objects.filter(email__iexact=email, user_type="doctor").first() if email else None


class GrantAccessView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def post(self, request):
        doctor = find_doctor(request)
        if doctor is None:
            return Response({"error": "Doctor not found"}, status=404)
        results = visible_predictions(request.user)
        if chosen := request.data.get("prediction_ids"):
            results = results.filter(id__in=chosen)
        if not results.exists():
            return Response({"error": "No predictions found"}, status=404)
        chain, owner = access_chain(), str(request.user.id)
        recorded = chain.latest()
        for result in results:
            if str(result.id) not in recorded:
                chain.record(owner, str(result.id))
            chain.grant(owner, str(result.id), str(doctor.id))
        return Response(
            {
                "success": True,
                "message": f"Access granted to Dr. {doctor.first_name} {doctor.last_name}",
                "doctor_name": doctor.get_full_name(),
                "doctor_email": doctor.email,
                "predictions_shared": results.count(),
            }
        )


class RevokeAccessView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def post(self, request):
        doctor = find_doctor(request)
        if doctor is None:
            return Response({"error": "Doctor not found"}, status=404)
        chain, owner = access_chain(), str(request.user.id)
        shared = [key for key, block in chain.latest().items() if block["owner"] == owner and str(doctor.id) in block["access"]]
        for key in shared:
            chain.revoke(owner, key, str(doctor.id))
        return Response(
            {
                "success": True,
                "message": f"Access revoked from Dr. {doctor.first_name} {doctor.last_name}",
                "predictions_affected": len(shared),
            }
        )


class GetAccessListView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def get(self, request):
        owner = str(request.user.id)
        allowed = {account for block in access_chain().latest().values() if block["owner"] == owner for account in block["access"]}
        doctors = [
            {"id": doctor.id, "name": doctor.get_full_name(), "email": doctor.email, "first_name": doctor.first_name, "last_name": doctor.last_name}
            for doctor in User.objects.filter(id__in=allowed, user_type="doctor")
        ]
        return Response({"doctors": doctors, "total": len(doctors)})
