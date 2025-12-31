# MyGraphDB Setup Guide

## Quick Start

### Option 1: Automated Setup (Recommended)

```bash
# Make setup script executable (if not already)
chmod +x setup.sh

# Run complete setup
./setup.sh
```

This will:
1. Check prerequisites (Docker, Docker Compose)
2. Clean up old containers
3. Build all Docker images
4. Start all services
5. Wait for services to be ready
6. Display status

### Option 2: Using Makefile

```bash
# Complete setup
make setup

# Or step by step
make build    # Build images
make up       # Start services
make logs     # View logs
```

### Option 3: Manual Docker Compose

```bash
# Build and start
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Reset Data

To start fresh with empty database:

```bash
# Using setup script
./setup.sh --reset

# Using Makefile
make reset

# Using Docker Compose
docker-compose down -v
docker-compose up -d
```

## Service URLs

After setup completes:

- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:8080
- **Cassandra**: localhost:9042

## First Steps

1. Open http://localhost:3000 in your browser
2. Click **"Initialize Sample Data"** button
3. Wait for data to load (few seconds)
4. Graph will automatically visualize

## Troubleshooting

### Services Not Starting

```bash
# Check status
docker-compose ps

# View logs
docker-compose logs

# Restart services
docker-compose restart
```

### Port Conflicts

If ports 3000, 8080, or 9042 are in use:

1. Stop conflicting services, OR
2. Edit `docker-compose.yml` to use different ports

### Build Failures

```bash
# Clean rebuild
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Cassandra Not Ready

```bash
# Check Cassandra status
docker exec mygraphdb-cassandra nodetool status

# View Cassandra logs
docker-compose logs cassandra

# Wait longer (Cassandra can take 60+ seconds to start)
```

## Development Mode

### Backend Development

```bash
# Run locally (requires Cassandra running)
sbt "runMain com.mygraphdb.api.GraphServer"
```

### Frontend Development

```bash
cd frontend
npm install
npm start
```

## Production Deployment

Use `docker-compose.prod.yml` for production:

```bash
docker-compose -f docker-compose.prod.yml up -d
```

Production configuration:
- Frontend served via Nginx (port 80)
- Higher memory limits
- Optimized settings

## Useful Commands

```bash
# View all logs
make logs

# View specific service logs
make logs-backend
make logs-frontend
make logs-cassandra

# Open shell in container
make shell-backend
make shell-frontend
make shell-cassandra

# Show running containers
make ps

# Stop everything
make down

# Clean everything (removes data)
make clean
```

## Next Steps

- Explore the graph visualization
- Create custom vertices and edges
- Check out the API endpoints
- Review the code structure
- Customize for your use case

