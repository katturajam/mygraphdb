# MyGraphDB - Graph Database with Interactive Visualization

A full-stack graph database application built with **Scala**, **JanusGraph**, **Cassandra**, and **React.js** featuring an interactive graph visualization UI.

## 🚀 Quick Start

### Prerequisites
- **Docker** and **Docker Compose** installed
- At least **2GB** of free disk space
- Ports **3000**, **8080**, and **9042** available

### One-Command Setup

```bash
# Make setup script executable (first time only)
chmod +x setup.sh

# Run complete setup
./setup.sh
```

This will:
- ✅ Check prerequisites (Docker, Docker Compose)
- ✅ Clean up old containers
- ✅ Build all Docker images (Backend, Frontend)
- ✅ Start Cassandra, Backend, and Frontend
- ✅ Wait for all services to be ready
- ✅ Display service status and URLs

**Note**: The first build may take 5-10 minutes as it downloads dependencies and builds the backend.

### Access the Application

- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:8080
- **Cassandra**: localhost:9042

### Initialize Sample Data

1. Open http://localhost:3000 in your browser
2. Click **"Initialize Sample Data"** button
3. The graph will automatically load and visualize

## 📋 Common Commands

### Using the Setup Script

```bash
# Initial setup
./setup.sh

# Reset all data (fresh start)
./setup.sh --reset

# Or using Makefile
make up          # Start services
make down        # Stop services
make logs        # View logs
make clean       # Stop and remove volumes
make rebuild     # Rebuild and restart
```

### Using Docker Compose Directly

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Reset data (removes volumes)
docker-compose down -v
```

## 🏗️ Architecture

```
┌─────────────────┐
│   React UI      │  Port 3000
│   (Sigma.js)    │
└────────┬────────┘
         │ HTTP/REST
         ▼
┌─────────────────┐
│  Scala Backend   │  Port 8080
│  (Akka HTTP)     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   JanusGraph    │
│   (TinkerPop)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Cassandra     │  Port 9042
└─────────────────┘
```

## 📁 Project Structure

```
MyGraphDB/
├── setup.sh                    # Main setup script
├── docker-compose.yml          # Docker services configuration
├── Makefile                    # Convenience commands
├── build.sbt                   # Scala build configuration
├── Dockerfile.backend          # Backend Docker image
├── src/                        # Scala source code
│   └── main/
│       ├── scala/com/mygraphdb/
│       │   ├── GraphDatabase.scala
│       │   └── api/
│       │       ├── GraphApiService.scala
│       │       └── GraphServer.scala
│       └── resources/
│           └── janusgraph-cassandra-simple.properties
└── frontend/                   # React frontend
    ├── src/
    │   ├── App.js
    │   ├── components/
    │   ├── hooks/
    │   └── services/
    └── Dockerfile.dev
```

## 🔧 Configuration

### Backend Configuration

Edit `src/main/resources/janusgraph-cassandra-simple.properties`:

```properties
storage.backend=cql
storage.hostname=cassandra
storage.cassandra.keyspace=janusgraph
```

### Frontend Configuration

The frontend automatically connects to `http://localhost:8080/api/graph`. To change this, edit `frontend/src/services/apiService.js`.

## 📡 API Endpoints

### Graph Operations
- `GET /api/graph/health` - Health check
- `GET /api/graph/all` - Get entire graph
- `POST /api/graph/init` - Initialize sample data
- `POST /api/graph/clear` - Clear all data

### Vertex Operations
- `GET /api/graph/vertices` - Get all vertex labels
- `GET /api/graph/vertices/label/{label}` - Get vertices by label
- `POST /api/graph/vertices` - Create vertex

### Edge Operations
- `GET /api/graph/edges` - Get all edge labels
- `POST /api/graph/edges` - Create edge

### Query Operations
- `GET /api/graph/vertices/{id}/neighbors` - Get vertex neighbors
- `POST /api/graph/query` - Query vertices

## 🎨 Features

### Backend
- ✅ RESTful API with Akka HTTP
- ✅ Graph CRUD operations
- ✅ Duplicate detection (vertices & edges)
- ✅ Transaction management
- ✅ CORS enabled
- ✅ Health checks

### Frontend
- ✅ Interactive graph visualization (Sigma.js v3)
- ✅ Real-time graph updates
- ✅ Create vertices and edges via UI
- ✅ Node property display
- ✅ Neighbor edge highlighting
- ✅ Graph statistics
- ✅ Responsive design
- ✅ Multiple layout algorithms

## 🛠️ Development

### Backend Development

```bash
# Compile
sbt compile

# Run locally (requires Cassandra running)
sbt "runMain com.mygraphdb.api.GraphServer"

# Build JAR
sbt assembly
```

### Frontend Development

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm start

# Build for production
npm run build
```

## 🐛 Troubleshooting

### Services Won't Start

```bash
# Check service status
docker-compose ps

# View logs
docker-compose logs

# Restart services
docker-compose restart
```

### Reset Everything

```bash
# Stop and remove all data
./setup.sh --reset

# Or manually
docker-compose down -v
docker-compose up -d
```

### Port Conflicts

If ports are already in use:
- Change ports in `docker-compose.yml`
- Or stop conflicting services

### Cassandra Connection Issues

```bash
# Check Cassandra is running
docker exec mygraphdb-cassandra nodetool status

# View Cassandra logs
docker-compose logs cassandra
```

## 📦 Technology Stack

### Backend
- **Scala 2.13.12**
- **Akka HTTP 10.5.3** - REST API
- **JanusGraph 1.1.0** - Graph database
- **Apache TinkerPop 3.7.3** - Graph framework
- **Cassandra 5.0.5** - Storage backend

### Frontend
- **React 18.2.0**
- **Sigma.js 3.0.2** - Graph visualization
- **Graphology 0.25.4** - Graph data structure
- **ForceAtlas2** - Graph layout

## 📚 Additional Resources

- [JanusGraph Documentation](https://docs.janusgraph.org/)
- [Apache TinkerPop Documentation](https://tinkerpop.apache.org/docs/current/)
- [Sigma.js Documentation](https://www.sigmajs.org/)
- [Cassandra Documentation](https://cassandra.apache.org/doc/latest/)

## 📄 License

This is a demonstration project for educational purposes.

## 🤝 Contributing

This is a personal/educational project. Feel free to fork and modify for your own use.
