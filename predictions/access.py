"""The one place that decides who may see a result."""

import logging

from django.conf import settings
from django.db.models import QuerySet

from patient_blockchain import ChainError, PatientBlockchain
from predictions.models import Prediction

logger = logging.getLogger(__name__)


def access_chain() -> PatientBlockchain:
    return PatientBlockchain(settings.ACCESS_CHAIN_PATH)


def visible_predictions(user) -> QuerySet[Prediction]:
    """Patients see their own results. Doctors see only results a patient shared with them."""
    results = Prediction.objects.select_related("patient", "blood_report", "reviewed_by_doctor").order_by("-created_at")
    if user.user_type == "patient":
        return results.filter(patient=user)
    if user.user_type != "doctor":
        return results.none()
    try:
        return results.filter(id__in=access_chain().visible_to(str(user.id)))
    except ChainError:
        logger.error("The access record failed its check, so doctors cannot see any results")
        return results.none()
