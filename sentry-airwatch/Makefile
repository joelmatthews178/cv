.PHONY: help dev test up down logs sim-demo

help:
	@echo "AirWatch — common tasks"
	@echo "  make dev       install shared + simulator into a local venv"
	@echo "  make test      run the test suite"
	@echo "  make up        docker compose up --build"
	@echo "  make down      docker compose down"
	@echo "  make logs      follow simulator logs"
	@echo "  make sim-demo  load + start the single_drone scenario (needs 'up')"

dev:
	python3 -m venv .venv
	. .venv/bin/activate && pip install -U pip && pip install ./shared "./sim[dev]"

test:
	. .venv/bin/activate && pytest sim -q

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f simulator

sim-demo:
	curl -sX POST localhost:8001/load/single_drone >/dev/null
	curl -sX POST localhost:8001/start | python3 -m json.tool
