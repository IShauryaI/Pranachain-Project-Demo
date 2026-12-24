"""
Serializers for authentication
"""

from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from .models import User


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Custom JWT serializer that accepts email instead of username.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['email'] = serializers.EmailField(required=True)
        self.fields['password'] = serializers.CharField(write_only=True, required=True,
                                                        style={'input_type': 'password'})
        if 'username' in self.fields:
            del self.fields['username']

    def validate(self, attrs):
        user = authenticate(request=self.context.get('request'), username=self._username(attrs['email']), password=attrs['password'])
        # The same answer for a wrong email and a wrong password, so nobody can test which emails exist.
        if user is None:
            raise serializers.ValidationError({'error': 'Invalid email or password'})
        refresh = self.get_token(user)
        return {'refresh': str(refresh), 'access': str(refresh.access_token), 'user': UserSerializer(user).data}

    @staticmethod
    def _username(email):
        user = User.objects.filter(email__iexact=email).first()
        return user.username if user else ''


class UserSerializer(serializers.ModelSerializer):
    """
    User serializer with all health fields.
    """

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'user_type',

            # Demographics
            'age',
            'sex',
            'race',

            # Physical Measurements
            'bmi',
            'sleep_hours',

            # Health Status
            'physical_health_days',
            'mental_health_days',
            'overall_health',

            # Lifestyle & Habits
            'is_smoker',
            'alcohol_drinking',
            'physical_activity',
            'difficulty_walking',

            # Medical History
            'is_diabetic',
            'previous_stroke',
            'has_asthma',
            'has_kidney_disease',
            'has_skin_cancer',

            # Timestamps
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class DoctorSerializer(serializers.ModelSerializer):
    """What a patient may see about a doctor."""

    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'email']


class RegisterSerializer(serializers.ModelSerializer):
    """
    Serializer for user registration.
    """
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = [
            'username',
            'email',
            'password',
            'password_confirm',
            'first_name',
            'last_name',
            'user_type',
        ]

    def validate_email(self, value):
        """Ensure email is unique."""
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_username(self, value):
        """Ensure username is unique."""
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("A user with this username already exists.")
        return value

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({"password": "Passwords must match."})
        validate_password(data['password'])
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')


        # Use create_user to ensure password is hashed
        return User.objects.create_user(**validated_data)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating user profile (all health fields).
    """

    class Meta:
        model = User
        fields = [
            'first_name',
            'last_name',

            # Demographics
            'age',
            'sex',
            'race',

            # Physical Measurements
            'bmi',
            'sleep_hours',

            # Health Status
            'physical_health_days',
            'mental_health_days',
            'overall_health',

            # Lifestyle & Habits
            'is_smoker',
            'alcohol_drinking',
            'physical_activity',
            'difficulty_walking',

            # Medical History
            'is_diabetic',
            'previous_stroke',
            'has_asthma',
            'has_kidney_disease',
            'has_skin_cancer',
        ]