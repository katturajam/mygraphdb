package com.mygraphdb.api

import akka.actor.typed.ActorSystem
import akka.http.scaladsl.model.{HttpResponse, HttpMethods, StatusCodes}
import akka.http.scaladsl.server.Directives._
import akka.http.scaladsl.server.Route
import akka.http.scaladsl.marshallers.sprayjson.SprayJsonSupport._
import com.mygraphdb.GraphDatabase
import org.apache.tinkerpop.gremlin.structure.{Edge, Vertex}
import org.slf4j.LoggerFactory
import spray.json.{JsArray, _}

import scala.jdk.CollectionConverters._
import scala.collection.mutable.ListBuffer
import scala.util.{Failure, Success, Try}

class GraphApiService(graphDb: GraphDatabase)(implicit val system: ActorSystem[_]) {
  private val logger = LoggerFactory.getLogger(classOf[GraphApiService])
  
  import GraphApiModels._
  
  // Helper to convert Vertex to VertexData
  private def vertexToData(v: Vertex): VertexData = {
    val properties = scala.collection.mutable.Map[String, Any]()
    v.properties().forEachRemaining { (p: org.apache.tinkerpop.gremlin.structure.VertexProperty[_]) =>
      properties.put(p.key(), p.value())
    }
    
    VertexData(
      id = v.id().toString,
      label = v.label(),
      properties = properties.toMap
    )
  }
  
  // Helper to convert Edge to EdgeData
  private def edgeToData(e: Edge): EdgeData = {
    val properties = scala.collection.mutable.Map[String, Any]()
    e.properties().forEachRemaining { (p: org.apache.tinkerpop.gremlin.structure.Property[_]) =>
      properties.put(p.key(), p.value())
    }
    
    EdgeData(
      id = e.id().toString,
      label = e.label(),
      source = e.outVertex().id().toString,
      target = e.inVertex().id().toString,
      properties = properties.toMap
    )
  }
  
  val routes: Route = {
    pathPrefix("api" / "graph") {
      corsHandler {
        // Health check
        path("health") {
          get {
            complete(ApiResponse(success = true, message = "Graph API is running"))
          }
        } ~
        // Get vertex labels
        path("labels" / "vertices") {
          get {
            Try {
              val vertexLabels = graphDb.getVertexLabels()
              ApiResponse(success = true, message = "Vertex labels retrieved", data = Some(JsArray(vertexLabels.map(JsString(_)).toVector)))
            } match {
              case Success(response) => complete(response)
              case Failure(e) =>
                logger.error("Error retrieving vertex labels", e)
                complete(StatusCodes.InternalServerError,
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        } ~
        // Get edge labels
        path("labels" / "edges") {
          get {
            Try {
              val edgeLabels = graphDb.getEdgeLabels()
              ApiResponse(success = true, message = "Edge labels retrieved", data = Some(JsArray(edgeLabels.map(JsString(_)).toVector)))
            } match {
              case Success(response) => complete(response)
              case Failure(e) =>
                logger.error("Error retrieving edge labels", e)
                complete(StatusCodes.InternalServerError,
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        } ~
        // Get entire graph
        path("all") {
          get {
            Try {
              // Get a fresh traversal source to ensure we see committed data
              val g = graphDb.getTraversalSource
              
              // Query all vertices
              val vertices = ListBuffer[VertexData]()
              g.V().forEachRemaining { (v: Vertex) =>
                vertices += vertexToData(v)
              }
              logger.info(s"Found ${vertices.size} vertices in database")
              
              // Query all edges
              val edges = ListBuffer[EdgeData]()
              g.E().forEachRemaining { (e: Edge) =>
                edges += edgeToData(e)
              }
              logger.info(s"Found ${edges.size} edges in database")
              
              val graphData = GraphData(nodes = vertices.toList, edges = edges.toList)
              logger.info(s"Retrieved graph: ${vertices.size} vertices, ${edges.size} edges")
              graphData
            } match {
              case Success(graphData) =>
                import GraphApiModels._
                val graphDataJson = graphDataFormat.write(graphData)
                complete(ApiResponse(success = true, message = "Graph retrieved", Some(graphDataJson)))
              case Failure(e) =>
                logger.error("Error retrieving graph", e)
                complete(StatusCodes.InternalServerError, 
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        } ~
        // Get vertices by label
        path("vertices" / "label" / Segment) { label =>
          get {
            Try {
              val vertices = graphDb.getAllVertices(label)
              val vertexData = vertices.map(vertexToData)
              import GraphApiModels._
              val vertexDataJson = JsArray(vertexData.map(vertexDataFormat.write).toVector)
              ApiResponse(success = true, message = s"Found ${vertices.size} vertices", Some(vertexDataJson))
            } match {
              case Success(response) => complete(response)
              case Failure(e) =>
                logger.error("Error retrieving vertices", e)
                complete(StatusCodes.InternalServerError,
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        } ~
        // Create vertex
        path("vertices") {
          post {
            entity(as[CreateVertexRequest]) { request =>
              Try {
                val properties = request.properties.view.mapValues {
                  case v: JsValue => v.convertTo[Any]
                  case v => v
                }.mapValues(_.asInstanceOf[AnyRef]).toMap
                
                val vertex = graphDb.createVertex(request.label, properties)
                graphDb.commit()
                val vertexData = vertexToData(vertex)
                import GraphApiModels._
                val vertexDataJson = vertexDataFormat.write(vertexData)
                vertexDataJson
              } match {
                case Success(vertexDataJson) =>
                  complete(ApiResponse(success = true, message = "Vertex created", Some(vertexDataJson)))
                case Failure(e) =>
                  logger.error("Error creating vertex", e)
                  graphDb.rollback()
                  complete(StatusCodes.InternalServerError,
                    ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
              }
            }
          }
        } ~
        // Create edge
        path("edges") {
          post {
            entity(as[CreateEdgeRequest]) { request =>
              Try {
                val g = graphDb.getTraversalSource
                val fromVertex = g.V(request.fromId).next()
                val toVertex = g.V(request.toId).next()
                
                val properties = request.properties.view.mapValues {
                  case v: JsValue => v.convertTo[Any]
                  case v => v
                }.mapValues(_.asInstanceOf[AnyRef]).toMap
                
                val edge = graphDb.createEdge(fromVertex, request.label, toVertex, properties)
                graphDb.commit()
                val edgeData = edgeToData(edge)
                import GraphApiModels._
                val edgeDataJson = edgeDataFormat.write(edgeData)
                edgeDataJson
              } match {
                case Success(edgeDataJson) =>
                  complete(ApiResponse(success = true, message = "Edge created", Some(edgeDataJson)))
                case Failure(e) =>
                  logger.error("Error creating edge", e)
                  graphDb.rollback()
                  complete(StatusCodes.InternalServerError,
                    ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
              }
            }
          }
        } ~
        // Query vertices
        path("query") {
          post {
            entity(as[QueryRequest]) { request =>
              Try {
                val g = graphDb.getTraversalSource
                var query = g.V()
                
                request.label.foreach(l => query = query.hasLabel(l))
                (request.propertyKey, request.propertyValue) match {
                  case (Some(key), Some(value)) =>
                    val convertedValue = value match {
                      case v: JsValue => v.convertTo[Any]
                      case v => v
                    }
                    query = query.has(key, convertedValue.asInstanceOf[AnyRef])
                  case _ =>
                }
                
                val vertices = query.toList().asScala.map(vertexToData).toList
                import GraphApiModels._
                val verticesJson = JsArray(vertices.map(vertexDataFormat.write).toVector)
                ApiResponse(success = true, message = s"Found ${vertices.size} vertices", Some(verticesJson))
              } match {
                case Success(response) => complete(response)
                case Failure(e) =>
                  logger.error("Error querying vertices", e)
                  complete(StatusCodes.InternalServerError,
                    ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
              }
            }
          }
        } ~
        // Get neighbors
        path("vertices" / Segment / "neighbors") { vertexId =>
          get {
            Try {
              val g = graphDb.getTraversalSource
              val vertex = g.V(vertexId).next()
              val neighbors = graphDb.getNeighbors(vertex)
              val neighborData = neighbors.map(vertexToData)
              import GraphApiModels._
              val neighborDataJson = JsArray(neighborData.map(vertexDataFormat.write).toVector)
              ApiResponse(success = true, message = s"Found ${neighbors.size} neighbors", Some(neighborDataJson))
            } match {
              case Success(response) => complete(response)
              case Failure(e) =>
                logger.error("Error getting neighbors", e)
                complete(StatusCodes.InternalServerError,
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        } ~
            // Clear all graph data
            path("clear") {
              post {
                Try {
                  graphDb.clearAllData() match {
                    case Success(_) =>
                      ApiResponse(success = true, message = "All graph data cleared successfully")
                    case Failure(e) =>
                      throw new RuntimeException(s"Failed to clear data: ${e.getMessage}", e)
                  }
                } match {
                  case Success(response) => complete(response)
                  case Failure(e) =>
                    logger.error("Error clearing graph data", e)
                    complete(StatusCodes.InternalServerError,
                      ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
                }
              }
            } ~
            // Initialize sample data
            path("init") {
              post {
                Try {
              // Create schema first (vertex labels, edge labels, property keys)
              graphDb.createSchema() match {
                case Success(_) => logger.info("Schema created/verified")
                case Failure(e) => logger.warn("Schema creation had issues", e)
              }
              
              // Clear existing data (optional - comment out if you want to keep existing data)
              // graphDb.getTraversalSource.V().drop().iterate()
              
              // Create a more complex graph with 10 distinct relationship types
              // People
              val alice = graphDb.createVertex("person", Map(
                "name" -> "Alice",
                "age" -> Integer.valueOf(30),
                "city" -> "New York"
              ))
              
              val bob = graphDb.createVertex("person", Map(
                "name" -> "Bob",
                "age" -> Integer.valueOf(25),
                "city" -> "San Francisco"
              ))
              
              val charlie = graphDb.createVertex("person", Map(
                "name" -> "Charlie",
                "age" -> Integer.valueOf(35),
                "city" -> "New York"
              ))
              
              val diana = graphDb.createVertex("person", Map(
                "name" -> "Diana",
                "age" -> Integer.valueOf(28),
                "city" -> "Boston"
              ))
              
              val eve = graphDb.createVertex("person", Map(
                "name" -> "Eve",
                "age" -> Integer.valueOf(32),
                "city" -> "Seattle"
              ))
              
              val frank = graphDb.createVertex("person", Map(
                "name" -> "Frank",
                "age" -> Integer.valueOf(40),
                "city" -> "Austin"
              ))
              
              // Companies
              val techCorp = graphDb.createVertex("company", Map(
                "name" -> "TechCorp",
                "industry" -> "Technology"
              ))
              
              val dataInc = graphDb.createVertex("company", Map(
                "name" -> "DataInc",
                "industry" -> "Data Analytics"
              ))
              
              val startupXYZ = graphDb.createVertex("company", Map(
                "name" -> "StartupXYZ",
                "industry" -> "FinTech"
              ))
              
              // Locations
              val newYork = graphDb.createVertex("location", Map(
                "name" -> "New York",
                "type" -> "City",
                "country" -> "USA"
              ))
              
              val sanFrancisco = graphDb.createVertex("location", Map(
                "name" -> "San Francisco",
                "type" -> "City",
                "country" -> "USA"
              ))
              
              // Universities
              val mit = graphDb.createVertex("university", Map(
                "name" -> "MIT",
                "location" -> "Boston"
              ))
              
              val stanford = graphDb.createVertex("university", Map(
                "name" -> "Stanford",
                "location" -> "California"
              ))
              
              // Create 10 distinct relationship types
              // 1. knows (social connections)
              graphDb.createEdge(alice, "knows", bob, Map("since" -> "2020", "strength" -> "strong"))
              graphDb.createEdge(alice, "knows", charlie, Map("since" -> "2018", "strength" -> "medium"))
              graphDb.createEdge(bob, "knows", diana, Map("since" -> "2021", "strength" -> "weak"))
              graphDb.createEdge(charlie, "knows", diana, Map("since" -> "2019", "strength" -> "strong"))
              graphDb.createEdge(eve, "knows", alice, Map("since" -> "2017", "strength" -> "strong"))
              
              // 2. works_at (employment)
              graphDb.createEdge(alice, "works_at", techCorp, Map("role" -> "Senior Engineer", "since" -> "2020", "salary" -> "150000"))
              graphDb.createEdge(bob, "works_at", techCorp, Map("role" -> "Manager", "since" -> "2021", "salary" -> "180000"))
              graphDb.createEdge(charlie, "works_at", dataInc, Map("role" -> "Data Scientist", "since" -> "2019", "salary" -> "160000"))
              graphDb.createEdge(diana, "works_at", startupXYZ, Map("role" -> "CTO", "since" -> "2022", "salary" -> "200000"))
              
              // 3. lives_in (location)
              graphDb.createEdge(alice, "lives_in", newYork, Map("since" -> "2015", "address" -> "Manhattan"))
              graphDb.createEdge(bob, "lives_in", sanFrancisco, Map("since" -> "2018", "address" -> "SOMA"))
              graphDb.createEdge(charlie, "lives_in", newYork, Map("since" -> "2012", "address" -> "Brooklyn"))
              
              // 4. studied_at (education)
              graphDb.createEdge(alice, "studied_at", mit, Map("degree" -> "Computer Science", "year" -> "2014", "gpa" -> "3.8"))
              graphDb.createEdge(bob, "studied_at", stanford, Map("degree" -> "Business", "year" -> "2017", "gpa" -> "3.9"))
              graphDb.createEdge(charlie, "studied_at", mit, Map("degree" -> "Data Science", "year" -> "2011", "gpa" -> "3.7"))
              graphDb.createEdge(diana, "studied_at", stanford, Map("degree" -> "Engineering", "year" -> "2016", "gpa" -> "4.0"))
              
              // 5. manages (hierarchy)
              graphDb.createEdge(bob, "manages", alice, Map("since" -> "2021", "team_size" -> "5"))
              graphDb.createEdge(diana, "manages", eve, Map("since" -> "2022", "team_size" -> "8"))
              graphDb.createEdge(frank, "manages", bob, Map("since" -> "2020", "team_size" -> "12"))
              
              // 6. collaborates_with (work collaboration)
              graphDb.createEdge(alice, "collaborates_with", charlie, Map("project" -> "AI Initiative", "since" -> "2021"))
              graphDb.createEdge(bob, "collaborates_with", diana, Map("project" -> "Product Launch", "since" -> "2022"))
              graphDb.createEdge(eve, "collaborates_with", alice, Map("project" -> "Open Source", "since" -> "2020"))
              
              // 7. follows (social media)
              graphDb.createEdge(alice, "follows", bob, Map("platform" -> "LinkedIn", "since" -> "2019"))
              graphDb.createEdge(bob, "follows", charlie, Map("platform" -> "Twitter", "since" -> "2020"))
              graphDb.createEdge(charlie, "follows", diana, Map("platform" -> "GitHub", "since" -> "2021"))
              graphDb.createEdge(diana, "follows", alice, Map("platform" -> "LinkedIn", "since" -> "2018"))
              
              // 8. owns (ownership)
              graphDb.createEdge(alice, "owns", startupXYZ, Map("shares" -> "15%", "since" -> "2020"))
              graphDb.createEdge(diana, "owns", startupXYZ, Map("shares" -> "25%", "since" -> "2019"))
              graphDb.createEdge(frank, "owns", techCorp, Map("shares" -> "5%", "since" -> "2018"))
              
              // 9. invests_in (financial)
              graphDb.createEdge(bob, "invests_in", startupXYZ, Map("amount" -> "50000", "since" -> "2021", "type" -> "Angel"))
              graphDb.createEdge(charlie, "invests_in", startupXYZ, Map("amount" -> "75000", "since" -> "2020", "type" -> "Seed"))
              graphDb.createEdge(eve, "invests_in", dataInc, Map("amount" -> "100000", "since" -> "2022", "type" -> "Series A"))
              
              // 10. partners_with (business partnership)
              graphDb.createEdge(techCorp, "partners_with", dataInc, Map("agreement" -> "Data Sharing", "since" -> "2021"))
              graphDb.createEdge(startupXYZ, "partners_with", techCorp, Map("agreement" -> "Technology License", "since" -> "2022"))
              graphDb.createEdge(dataInc, "partners_with", startupXYZ, Map("agreement" -> "Joint Venture", "since" -> "2023"))
              
              graphDb.commit()
              
              ApiResponse(success = true, message = "Sample data initialized")
            } match {
              case Success(response) => complete(response)
              case Failure(e) =>
                logger.error("Error initializing sample data", e)
                graphDb.rollback()
                complete(StatusCodes.InternalServerError,
                  ApiResponse(success = false, message = s"Error: ${e.getMessage}"))
            }
          }
        }
      }
    }
  }
  
  // CORS handler
  private def corsHandler(route: Route): Route = {
    import akka.http.scaladsl.model.headers._
    respondWithHeaders(
      `Access-Control-Allow-Origin`.*,
      `Access-Control-Allow-Methods`(HttpMethods.GET, HttpMethods.POST, HttpMethods.PUT, HttpMethods.DELETE, HttpMethods.OPTIONS),
      `Access-Control-Allow-Headers`("Content-Type", "Authorization")
    ) {
      route ~ options {
        complete(HttpResponse(StatusCodes.OK))
      }
    }
  }
}

