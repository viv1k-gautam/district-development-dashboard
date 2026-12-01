import json
from pathlib import Path

from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import LoginSerializer, SignupSerializer, UserSerializer

User = get_user_model()


class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok"})


class DistrictDataView(APIView):
    """Read the imported, source-attributed NFHS-5 district observations."""

    permission_classes = [AllowAny]

    def get(self, request):
        dataset_path = Path(__file__).resolve().parent / "data" / "nfhs5Up.json"
        try:
            districts = json.loads(dataset_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            districts = []
        if not isinstance(districts, list):
            districts = []
        selected = request.query_params.get("district", "").strip().casefold()
        if selected:
            districts = [row for row in districts if str(row.get("district", "")).casefold() == selected]
        indicator_keys = ("institutional_delivery", "immunization", "stunting", "maternal_anemia")
        return Response({
            "source": "data.gov.in / Ministry of Health and Family Welfare / NFHS-5",
            "reference_period": "2019-21",
            "available": any(any(row.get(key) is not None for key in indicator_keys) for row in districts),
            "count": len(districts),
            "districts": districts,
        })


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class SignupView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {"user": UserSerializer(user).data, "tokens": tokens_for(user)},
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        identifier = serializer.validated_data["identifier"].strip()
        password = serializer.validated_data["password"]

        user = User.objects.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier)
        ).first()

        # Galat email ho ya galat password, message ek hi dete hain
        if user is None or not user.is_active or not user.check_password(password):
            return Response(
                {"detail": "Invalid email/username or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        return Response({"user": UserSerializer(user).data, "tokens": tokens_for(user)})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)
