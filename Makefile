.PHONY: help setup build up down logs clean restart reset

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: ## Run complete setup (builds and starts all services)
	@./setup.sh

setup-reset: ## Run setup with data reset (removes all data)
	@./setup.sh --reset

build: ## Build all Docker images
	docker-compose build

up: ## Start all services
	docker-compose up -d

down: ## Stop all services
	docker-compose down

logs: ## View logs from all services
	docker-compose logs -f

logs-backend: ## View backend logs
	docker-compose logs -f backend

logs-frontend: ## View frontend logs
	docker-compose logs -f frontend

logs-cassandra: ## View Cassandra logs
	docker-compose logs -f cassandra

restart: ## Restart all services
	docker-compose restart

clean: ## Stop services and remove volumes (resets all data)
	docker-compose down -v

reset: ## Alias for clean (reset all data)
	@make clean

rebuild: ## Rebuild and restart all services
	docker-compose down
	docker-compose build --no-cache
	docker-compose up -d

ps: ## Show running containers
	docker-compose ps

status: ## Show service status (alias for ps)
	@make ps

shell-backend: ## Open shell in backend container
	docker-compose exec backend sh

shell-frontend: ## Open shell in frontend container
	docker-compose exec frontend sh

shell-cassandra: ## Open CQL shell in Cassandra
	docker-compose exec cassandra cqlsh

