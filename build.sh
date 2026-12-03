#!/usr/bin/env bash
set -o errexit

echo "==> Building React frontend..."
npm --prefix frontend ci
npm --prefix frontend run build

echo "==> Installing Python dependencies..."
pip install -r backend/requirements.txt

echo "==> Collecting static files..."
python backend/manage.py collectstatic --no-input

echo "==> Running database migrations..."
python backend/manage.py migrate --no-input

echo "==> Seeding default skill catalog..."
python backend/manage.py seed_skills

echo "==> Build complete!"
