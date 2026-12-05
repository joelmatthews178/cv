# Simulator service image.
# Build context is the repo root (sentry-airwatch/) so we can copy the
# shared library alongside the service.
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Install the shared library first (changes less often -> better caching).
COPY shared /app/shared
RUN pip install /app/shared

# Install the simulator.
COPY sim /app/sim
RUN pip install /app/sim

WORKDIR /app/sim

EXPOSE 8001
CMD ["uvicorn", "simulator.main:app", "--host", "0.0.0.0", "--port", "8001"]
