"""Populate default canonical skills so fresh deployments have a ready skill catalog."""
from django.core.management.base import BaseCommand
from core.models import Skill
from core.ai_engine import SKILL_PATTERNS


class Command(BaseCommand):
    help = 'Seed default canonical skills into the database (idempotent).'

    def handle(self, *args, **options):
        created_count = 0
        for skill_name in SKILL_PATTERNS.keys():
            if not Skill.objects.filter(name__iexact=skill_name).exists():
                Skill.objects.create(name=skill_name)
                created_count += 1
        self.stdout.write(
            self.style.SUCCESS(f'Skill catalog ready ({created_count} newly added, {Skill.objects.count()} total).')
        )
