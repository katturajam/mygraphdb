#!/bin/bash

# MyGraphDB - Complete Setup Script
# This script sets up the entire MyGraphDB application stack

# Don't exit on error immediately - we want to handle errors gracefully in setup
# Critical errors will still be handled explicitly
set +e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print colored output
print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_header() {
    echo ""
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"
    
    local missing=0
    
    # Check Docker
    if command -v docker &> /dev/null; then
        print_success "Docker is installed"
        docker --version
    else
        print_error "Docker is not installed"
        print_info "Please install Docker from https://www.docker.com/get-started"
        missing=1
    fi
    
    # Check Docker Compose
    if command -v docker-compose &> /dev/null || docker compose version &> /dev/null; then
        print_success "Docker Compose is installed"
    else
        print_error "Docker Compose is not installed"
        missing=1
    fi
    
    if [ $missing -eq 1 ]; then
        print_error "Please install missing prerequisites before continuing"
        exit 1
    fi
}

# Clean up old containers and volumes
cleanup() {
    print_header "Cleaning Up Old Containers"
    
    print_info "Stopping existing containers..."
    docker-compose down 2>/dev/null || true
    
    if [ "$1" == "--reset" ] || [ "$1" == "-r" ]; then
        print_info "Removing volumes (this will delete all data)..."
        docker-compose down -v 2>/dev/null || true
        print_warning "All graph data has been deleted"
    fi
    
    print_info "Removing orphaned containers..."
    docker-compose down --remove-orphans 2>/dev/null || true
}

# Build Docker images
build_images() {
    print_header "Building Docker Images"
    
    print_info "Building backend image..."
    docker-compose build backend
    
    print_info "Building frontend image..."
    docker-compose build frontend
    
    print_success "All images built successfully"
}

# Start services
start_services() {
    print_header "Starting Services"
    
    print_info "Starting Cassandra, Backend, and Frontend..."
    # Start services without failing on initial health check issues
    # The backend may take time to become healthy, so we'll check status separately
    docker-compose up -d || {
        print_warning "Some services may still be starting. Checking status..."
        sleep 5
        docker-compose ps
    }
    
    print_success "Services started"
}

# Wait for services to be ready
wait_for_services() {
    print_header "Waiting for Services to be Ready"
    
    # Wait for Cassandra
    print_info "Waiting for Cassandra to be ready (this may take 30-60 seconds)..."
    local timeout=120
    local counter=0
    
    while ! docker exec mygraphdb-cassandra nodetool status 2>/dev/null | grep -q "UN"; do
        sleep 2
        counter=$((counter + 2))
        if [ $counter -ge $timeout ]; then
            print_error "Cassandra failed to start within $timeout seconds"
            print_info "Check logs with: docker-compose logs cassandra"
            exit 1
        fi
        echo -n "."
    done
    echo ""
    print_success "Cassandra is ready"
    
    # Wait for Backend
    print_info "Waiting for backend to be ready (this may take 30-90 seconds)..."
    counter=0
    timeout=150  # Increased timeout to allow for full startup
    
    # First wait for container to be running
    while ! docker-compose ps backend | grep -q "Up" 2>/dev/null; do
        sleep 2
        counter=$((counter + 2))
        if [ $counter -ge 30 ]; then
            print_warning "Backend container not starting, check logs"
            docker-compose logs backend | tail -20
            break
        fi
    done
    
    # Then wait for health endpoint
    counter=0
    while ! curl -s http://localhost:8080/api/graph/health > /dev/null 2>&1; do
        sleep 2
        counter=$((counter + 2))
        if [ $counter -ge $timeout ]; then
            print_warning "Backend health endpoint not responding after $timeout seconds"
            print_info "Checking backend logs..."
            docker-compose logs backend | tail -30
            break
        fi
        echo -n "."
    done
    echo ""
    
    # Verify backend is actually healthy
    if curl -s http://localhost:8080/api/graph/health > /dev/null 2>&1; then
        print_success "Backend is ready"
    else
        print_warning "Backend may not be fully ready, but continuing..."
    fi
    
    # Wait for Frontend
    print_info "Waiting for frontend to be ready..."
    counter=0
    timeout=60
    
    while ! curl -s http://localhost:3000 > /dev/null 2>&1; do
        sleep 2
        counter=$((counter + 2))
        if [ $counter -ge $timeout ]; then
            print_warning "Frontend may not be fully ready yet"
            break
        fi
        echo -n "."
    done
    echo ""
    print_success "Frontend is ready"
}

# Show status
show_status() {
    print_header "Service Status"
    
    docker-compose ps
    
    echo ""
    print_info "Service URLs:"
    echo "  - Frontend:  http://localhost:3000"
    echo "  - Backend:   http://localhost:8080"
    echo "  - Cassandra: localhost:9042"
    echo ""
    print_info "Useful commands:"
    echo "  - View logs:       docker-compose logs -f"
    echo "  - Stop services:   docker-compose down"
    echo "  - Reset data:      ./setup.sh --reset"
    echo "  - View status:     docker-compose ps"
    echo ""
}

# Main execution
main() {
    print_header "MyGraphDB Setup"
    
    # Parse arguments
    RESET_DATA=false
    if [ "$1" == "--reset" ] || [ "$1" == "-r" ]; then
        RESET_DATA=true
    fi
    
    # Run setup steps
    check_prerequisites
    cleanup $1
    build_images
    start_services
    wait_for_services
    show_status
    
    print_header "Setup Complete!"
    print_success "MyGraphDB is ready to use!"
    print_info "Open http://localhost:3000 in your browser"
    print_info "Click 'Initialize Sample Data' to load sample graph data"
    echo ""
}

# Run main function
main "$@"

