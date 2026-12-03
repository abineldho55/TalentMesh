"""TalentMesh Backend URL Configuration"""
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.views.static import serve


def spa_index_view(request):
    """Serve the built React SPA index.html for client-side routes in production."""
    index_file = settings.FRONTEND_DIST_DIR / 'index.html'
    if index_file.is_file():
        return HttpResponse(index_file.read_text(encoding='utf-8'), content_type='text/html')
    return JsonResponse({
        'status': 'ok',
        'message': 'TalentMesh API is running. Start the Vite frontend or run npm run build.',
    })


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('core.urls')),
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
    re_path(r'^(?!api/|admin/|media/|static/|assets/).*$', spa_index_view),
]
