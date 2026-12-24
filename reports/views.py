"""Upload, read and delete blood reports."""

from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from predictions.access import visible_predictions
from predictions.service import predict_report
from predictions.views import IsPatient

from .models import BloodReport, MedicalIndicator
from .reader import TESTS, is_abnormal, read_report
from .serializers import BloodReportSerializer, BloodReportUploadSerializer


class BloodReportUploadView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def post(self, request):
        upload = BloodReportUploadSerializer(data=request.data)
        upload.is_valid(raise_exception=True)
        report = upload.save(patient=request.user, status="processing")
        values = read_report(report.report_file.path)
        report.ocr_extracted_data = values
        report.status = "completed" if values else "error"
        report.processed_date = timezone.now()
        report.save()
        if not values:
            message = "Report uploaded, but no test values could be read. Please try a clearer file."
            return Response({"success": True, "report": BloodReportSerializer(report).data, "message": message}, status=status.HTTP_201_CREATED)
        MedicalIndicator.objects.bulk_create(
            MedicalIndicator(
                blood_report=report,
                indicator_name=name,
                indicator_value=value,
                unit=TESTS[name][5],
                reference_range_min=TESTS[name][3],
                reference_range_max=TESTS[name][4],
                is_abnormal=is_abnormal(name, value),
            )
            for name, value in values.items()
        )
        results, skipped = predict_report(report)
        message = f"Report read. Found {len(values)} test values and made {len(results)} risk estimates."
        if skipped:
            message += " Skipped: " + " ".join(skipped.values())
        return Response(
            {
                "success": True,
                "report": BloodReportSerializer(report).data,
                "predictions_created": len(results),
                "predictions": [
                    {"id": str(p.id), "disease": p.disease_type, "result": p.prediction_result, "confidence": p.confidence_score} for p in results
                ],
                "skipped": skipped,
                "message": message,
            },
            status=status.HTTP_201_CREATED,
        )


class VisibleReports:
    """Patients see their own reports. Doctors see reports behind results shared with them."""

    serializer_class = BloodReportSerializer

    def get_queryset(self):
        if self.request.user.user_type == "patient":
            return BloodReport.objects.filter(patient=self.request.user)
        return BloodReport.objects.filter(id__in=visible_predictions(self.request.user).values("blood_report"))


class BloodReportListView(VisibleReports, generics.ListAPIView):
    pass


class BloodReportDetailView(VisibleReports, generics.RetrieveAPIView):
    pass


class BloodReportDeleteView(generics.DestroyAPIView):
    permission_classes = [IsAuthenticated, IsPatient]
    serializer_class = BloodReportSerializer

    def get_queryset(self):
        return BloodReport.objects.filter(patient=self.request.user)
