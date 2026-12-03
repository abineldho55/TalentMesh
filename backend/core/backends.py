"""
TalentMesh — Custom Authentication Backend
Allows users to log in with their email address instead of username.
"""
from django.contrib.auth import get_user_model

User = get_user_model()


class EmailBackend:
    """
    Authenticate against the email field instead of username.
    This is needed because Django's default authenticate() uses username.
    """

    def authenticate(self, request, username=None, password=None, **kwargs):
        # Accept 'email' kwarg or username (can be email or username string)
        identifier = kwargs.get('email') or username
        if not identifier or not password:
            return None

        user = None
        try:
            user = User.objects.get(email__iexact=identifier.strip())
        except User.DoesNotExist:
            try:
                user = User.objects.get(username__iexact=identifier.strip())
            except User.DoesNotExist:
                return None

        if user and user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None

    def get_user(self, user_id):
        try:
            return User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return None

    @staticmethod
    def user_can_authenticate(user):
        return getattr(user, 'is_active', True)

