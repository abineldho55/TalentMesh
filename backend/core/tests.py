from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase


class RegistrationRoleTests(APITestCase):
	def test_public_registration_cannot_create_coordinator(self):
		response = self.client.post('/api/auth/register/', {
			'first_name': 'Placement',
			'last_name': 'Coordinator',
			'email': 'coordinator@example.com',
			'password': 'StrongPass123!',
			'confirm_password': 'StrongPass123!',
			'role': 'coordinator',
		}, format='json')

		self.assertEqual(response.status_code, 400)
		self.assertFalse(
			get_user_model().objects.filter(email='coordinator@example.com').exists()
		)

	def test_coordinator_registration_with_valid_code_succeeds(self):
		response = self.client.post('/api/auth/register/', {
			'first_name': 'Placement',
			'last_name': 'Officer',
			'email': 'official_coordinator@example.com',
			'password': 'StrongPass123!',
			'confirm_password': 'StrongPass123!',
			'role': 'coordinator',
			'invite_code': 'COORD-2026',
			'institution': 'State Engineering College',
			'department': 'Placement Cell',
		}, format='json')

		self.assertEqual(response.status_code, 201)
		self.assertTrue(
			get_user_model().objects.filter(email='official_coordinator@example.com').exists()
		)

	def test_inactive_user_cannot_log_in(self):
		user_model = get_user_model()
		user_model.objects.create_user(
			username='inactive-user',
			email='inactive@example.com',
			password='StrongPass123!',
			is_active=False,
		)

		response = self.client.post('/api/auth/login/', {
			'email': 'inactive@example.com',
			'password': 'StrongPass123!',
		}, format='json')

		self.assertEqual(response.status_code, 401)


class RefreshCookieTests(APITestCase):
	def test_login_sets_http_only_refresh_cookie_and_refreshes_without_body_token(self):
		user_model = get_user_model()
		user_model.objects.create_user(
			username='cookie-user',
			email='cookie@example.com',
			password='StrongPass123!',
		)

		login_response = self.client.post('/api/auth/login/', {
			'email': 'cookie@example.com',
			'password': 'StrongPass123!',
		}, format='json')

		self.assertEqual(login_response.status_code, 200)
		self.assertNotIn('refresh', login_response.data)
		self.assertTrue(login_response.cookies['tm_refresh']['httponly'])

		refresh_response = self.client.post('/api/auth/token/refresh/', {}, format='json')

		self.assertEqual(refresh_response.status_code, 200)
		self.assertIn('access', refresh_response.data)
		self.assertNotIn('refresh', refresh_response.data)
