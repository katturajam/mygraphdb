package com.mygraphdb

import org.apache.tinkerpop.gremlin.process.traversal.dsl.graph.GraphTraversalSource
import org.apache.tinkerpop.gremlin.structure.{Edge, Vertex, Direction}
import org.janusgraph.core.{JanusGraph, JanusGraphFactory, EdgeLabel}
import org.slf4j.LoggerFactory

import scala.jdk.CollectionConverters._
import scala.util.{Try, Success, Failure}

/**
 * Simple Graph Database wrapper using JanusGraph with Cassandra backend
 */
class GraphDatabase(configPath: String, cassandraHostOverride: Option[String] = None) {
  private val logger = LoggerFactory.getLogger(classOf[GraphDatabase])
  
  private var graph: Option[JanusGraph] = None
  private var g: Option[GraphTraversalSource] = None
  
  /**
   * Initialize the graph database connection
   */
  def initialize(): Try[Unit] = {
    Try {
      logger.info(s"Initializing JanusGraph with config: $configPath")
      
      // Override host if provided by creating a modified config
      val actualConfigPath = cassandraHostOverride match {
        case Some(host) =>
          logger.info(s"Overriding Cassandra host to: $host")
          // Create a temporary properties file with host override
          val props = new java.util.Properties()
          val configFile = new java.io.FileInputStream(configPath)
          props.load(configFile)
          configFile.close()
          props.setProperty("storage.hostname", host)
          
          val tempFile = java.io.File.createTempFile("janusgraph-", ".properties")
          tempFile.deleteOnExit()
          val out = new java.io.FileOutputStream(tempFile)
          props.store(out, "Modified config with host override")
          out.close()
          tempFile.getAbsolutePath
        case None =>
          configPath
      }
      
      val janusGraph = JanusGraphFactory.open(actualConfigPath)
      graph = Some(janusGraph)
      g = Some(janusGraph.traversal())
      logger.info("Graph database initialized successfully")
    } match {
      case Success(_) => Success(())
      case Failure(e) => 
        logger.error("Failed to initialize graph database", e)
        Failure(e)
    }
  }
  
  /**
   * Get the graph traversal source
   */
  def getTraversalSource: GraphTraversalSource = {
    g.getOrElse(throw new IllegalStateException("Graph not initialized. Call initialize() first."))
  }
  
  /**
   * Create a vertex with label and properties
   * If a vertex with the same label and "name" property already exists, returns the existing vertex
   * Otherwise creates a new vertex
   */
  def createVertex(label: String, properties: Map[String, AnyRef]): Vertex = {
    // Ensure vertex label exists before creating vertex
    ensureVertexLabel(label)
    
    val traversal = getTraversalSource
    
    // Check for duplicate: if "name" property exists, check if vertex with same label and name already exists
    properties.get("name") match {
      case Some(nameValue) =>
        val existingVertices = traversal.V()
          .hasLabel(label)
          .has("name", nameValue)
          .toList()
          .asScala
        
        if (existingVertices.nonEmpty) {
          val existingVertex = existingVertices.head
          logger.info(s"Vertex already exists: $label with name=$nameValue (ID: ${existingVertex.id()}), reusing existing vertex")
          
          // Update properties if they differ
          val needsUpdate = properties.exists { case (key, value) =>
            try {
              val currentProp = existingVertex.property(key)
              if (!currentProp.isPresent) {
                true // Property doesn't exist, needs update
              } else {
                !currentProp.value().equals(value)
              }
            } catch {
              case _: Exception => true // Property doesn't exist, needs update
            }
          }
          
          if (needsUpdate) {
            properties.foreach { case (key, value) =>
              existingVertex.property(key, value)
            }
            logger.info(s"Updated properties for existing vertex: $label with name=$nameValue")
          }
          
          return existingVertex
        }
      case None => // No "name" property, proceed with creation
    }
    
    // No duplicate found, create new vertex
    var vertex = traversal.addV(label)
    
    properties.foreach { case (key, value) =>
      vertex = vertex.property(key, value)
    }
    
    val v = vertex.next()
    logger.info(s"Created new vertex: $label with properties: $properties")
    v
  }
  
  /**
   * Create an edge between two vertices
   * If an edge with the same label already exists between these vertices, returns the existing edge
   * Otherwise creates a new edge
   */
  def createEdge(fromVertex: Vertex, edgeLabel: String, toVertex: Vertex, properties: Map[String, AnyRef] = Map.empty): Edge = {
    // Ensure edge label exists before creating edge
    ensureEdgeLabel(edgeLabel)
    
    val traversal = getTraversalSource
    
    // Check for duplicate edge: same label between same vertices
    // IMPORTANT: We need to check BOTH committed and uncommitted edges
    // Traversal queries only see committed edges, so we also check vertex.edges() directly
    var existingEdges: List[Edge] = List.empty
    
    try {
      // Method 1: Check via traversal (finds committed edges)
      // OPTIMIZATION: Use limit(1) to stop after finding first duplicate
      val committedEdges = traversal.V(fromVertex.id())
        .outE(edgeLabel)
        .as("e")
        .inV()
        .is(toVertex.id())
        .select[Edge]("e")
        .limit(1)  // Early termination: stop after first match
        .toList()
        .asScala
        .toList
      
      if (committedEdges.nonEmpty) {
        existingEdges = committedEdges
        // Found committed duplicate, skip uncommitted check
      }
      
      // Method 2: Check uncommitted edges in the current transaction
      // This is critical because edges created earlier in the same transaction
      // are NOT visible via traversal queries until commit
      // OPTIMIZATION: Use early termination - stop as soon as duplicate is found
      // Only check if we haven't found a committed duplicate yet
      if (existingEdges.isEmpty) {
        val edgeIterator = fromVertex.edges(Direction.OUT, edgeLabel).asScala
        var foundUncommitted = false
        var uncommittedEdge: Option[Edge] = None
        
        // Early termination: stop checking once we find a duplicate
        while (edgeIterator.hasNext && !foundUncommitted) {
          val edge = edgeIterator.next()
          if (edge.inVertex().id().equals(toVertex.id())) {
            uncommittedEdge = Some(edge)
            foundUncommitted = true
          }
        }
        
        if (foundUncommitted && uncommittedEdge.isDefined) {
          existingEdges = List(uncommittedEdge.get)
          logger.debug(s"Found uncommitted duplicate edge in transaction")
        }
      }
    } catch {
      case e: Exception =>
        logger.warn(s"Error checking for duplicate edge: ${e.getMessage}", e)
        // Fallback: check via vertex.edges() directly with early termination
        try {
          val edgeIterator = fromVertex.edges(Direction.OUT, edgeLabel).asScala
          var found = false
          var fallbackEdge: Option[Edge] = None
          
          while (edgeIterator.hasNext && !found) {
            val edge = edgeIterator.next()
            if (edge.inVertex().id().equals(toVertex.id())) {
              fallbackEdge = Some(edge)
              found = true
            }
          }
          
          if (found && fallbackEdge.isDefined) {
            existingEdges = List(fallbackEdge.get)
          }
        } catch {
          case e2: Exception =>
            logger.error(s"Fallback duplicate check also failed: ${e2.getMessage}", e2)
        }
    }
    
    if (existingEdges.nonEmpty) {
      val existingEdge: Edge = existingEdges.head
      logger.info(s"Edge already exists: $edgeLabel from ${fromVertex.id()} to ${toVertex.id()} (ID: ${existingEdge.id()}), reusing existing edge")
      
      // Update properties if they differ
      val needsUpdate = properties.exists { case (key, value) =>
        try {
          val currentProp = existingEdge.property(key)
          if (!currentProp.isPresent) {
            true // Property doesn't exist, needs update
          } else {
            !currentProp.value().equals(value)
          }
        } catch {
          case _: Exception => true // Property doesn't exist, needs update
        }
      }
      
      if (needsUpdate) {
        properties.foreach { case (key, value) =>
          existingEdge.property(key, value)
        }
        logger.info(s"Updated properties for existing edge: $edgeLabel from ${fromVertex.id()} to ${toVertex.id()}")
      }
      
      return existingEdge
    }
    
    // No duplicate found, create new edge
    var edge = traversal.V(fromVertex.id()).addE(edgeLabel).to(toVertex)
    
    properties.foreach { case (key, value) =>
      edge = edge.property(key, value)
    }
    
    val e = edge.next()
    logger.info(s"Created new edge: $edgeLabel from ${fromVertex.id()} to ${toVertex.id()}")
    e
  }
  
  /**
   * Find vertices by label and property
   */
  def findVertices(label: String, propertyKey: String, propertyValue: AnyRef): List[Vertex] = {
    val traversal = getTraversalSource
    val vertices = traversal.V()
      .hasLabel(label)
      .has(propertyKey, propertyValue)
      .toList()
      .asScala
      .toList
    
    logger.info(s"Found ${vertices.size} vertices with label=$label, $propertyKey=$propertyValue")
    vertices
  }
  
  /**
   * Get all vertices with a given label
   */
  def getAllVertices(label: String): List[Vertex] = {
    val traversal = getTraversalSource
    val vertices = traversal.V().hasLabel(label).toList().asScala.toList
    logger.info(s"Found ${vertices.size} vertices with label: $label")
    vertices
  }
  
  /**
   * Get neighbors of a vertex
   */
  def getNeighbors(vertex: Vertex, edgeLabel: Option[String] = None): List[Vertex] = {
    val traversal = getTraversalSource
    var query = traversal.V(vertex.id()).out()
    
    edgeLabel.foreach(label => query = query.hasLabel(label))
    
    val neighbors = query.toList().asScala.toList
    logger.info(s"Found ${neighbors.size} neighbors for vertex ${vertex.id()}")
    neighbors
  }
  
  /**
   * Commit the current transaction
   */
  def commit(): Unit = {
    graph.foreach { graphInstance =>
      Try {
        val tx = graphInstance.tx()
        if (tx.isOpen) {
          tx.commit()
          logger.info("Transaction committed")
        }
        // Get a fresh traversal source for the next operation to see committed data
        g = Some(graphInstance.traversal())
      } match {
        case Failure(e) => 
          logger.error("Failed to commit transaction", e)
          val tx = graphInstance.tx()
          if (tx.isOpen) {
            tx.rollback()
          }
        case Success(_) =>
      }
    }
  }
  
  /**
   * Rollback the current transaction
   */
  def rollback(): Unit = {
    graph.foreach { g =>
      g.tx().rollback()
      logger.info("Transaction rolled back")
    }
  }
  
  /**
   * Close the graph database connection
   */
  def close(): Unit = {
    graph.foreach { g =>
      Try {
        g.close()
        logger.info("Graph database closed")
      } match {
        case Failure(e) => logger.error("Error closing graph database", e)
        case Success(_) =>
      }
    }
    graph = None
    g = None
  }
  
  /**
   * Create schema (vertex labels, edge labels, property keys, and indices)
   */
  def createSchema(): Try[Unit] = {
    Try {
      graph.foreach { g =>
        val mgmt = g.openManagement()
        
        // Create vertex labels
        val vertexLabels = List("person", "company", "location", "university")
        vertexLabels.foreach { label =>
          if (!mgmt.containsVertexLabel(label)) {
            mgmt.makeVertexLabel(label).make()
          }
        }
        
        // Create edge labels - 10 distinct relationship types
        val edgeLabels = List(
          "knows",           // Social connections
          "works_at",        // Employment
          "lives_in",        // Location
          "studied_at",      // Education
          "manages",         // Hierarchy
          "collaborates_with", // Work collaboration
          "follows",         // Social media
          "owns",            // Ownership
          "invests_in",      // Financial
          "partners_with"    // Business partnership
        )
        
        edgeLabels.foreach { label =>
          if (!mgmt.containsEdgeLabel(label)) {
            mgmt.makeEdgeLabel(label).make()
          }
        }
        
        // Create property keys
        if (!mgmt.containsPropertyKey("name")) {
          val nameKey = mgmt.makePropertyKey("name").dataType(classOf[String]).make()
          mgmt.buildIndex("nameIndex", classOf[Vertex]).addKey(nameKey).buildCompositeIndex()
        }
        
        if (!mgmt.containsPropertyKey("age")) {
          val ageKey = mgmt.makePropertyKey("age").dataType(classOf[Integer]).make()
          mgmt.buildIndex("ageIndex", classOf[Vertex]).addKey(ageKey).buildCompositeIndex()
        }
        
        if (!mgmt.containsPropertyKey("city")) {
          mgmt.makePropertyKey("city").dataType(classOf[String]).make()
        }
        
        if (!mgmt.containsPropertyKey("industry")) {
          mgmt.makePropertyKey("industry").dataType(classOf[String]).make()
        }
        
        if (!mgmt.containsPropertyKey("since")) {
          mgmt.makePropertyKey("since").dataType(classOf[String]).make()
        }
        
        if (!mgmt.containsPropertyKey("role")) {
          mgmt.makePropertyKey("role").dataType(classOf[String]).make()
        }
        
        // Additional property keys for the expanded schema
        val additionalPropertyKeys = List(
          "type", "country", "location", "degree", "year", "gpa",
          "team_size", "project", "platform", "shares", "amount",
          "agreement", "address", "strength", "salary"
        )
        
        additionalPropertyKeys.foreach { key =>
          if (!mgmt.containsPropertyKey(key)) {
            mgmt.makePropertyKey(key).dataType(classOf[String]).make()
          }
        }
        
        mgmt.commit()
        logger.info("Schema created successfully")
      }
    } match {
      case Success(_) => Success(())
      case Failure(e) => 
        logger.error("Failed to create schema", e)
        Failure(e)
    }
  }
  
  /**
   * Ensure vertex label exists, create if it doesn't
   */
  def ensureVertexLabel(label: String): Try[Unit] = {
    Try {
      graph.foreach { g =>
        val mgmt = g.openManagement()
        if (!mgmt.containsVertexLabel(label)) {
          mgmt.makeVertexLabel(label).make()
          mgmt.commit()
          logger.info(s"Created vertex label: $label")
        } else {
          mgmt.rollback()
        }
      }
    } match {
      case Success(_) => Success(())
      case Failure(e) =>
        logger.warn(s"Failed to ensure vertex label $label exists", e)
        Success(()) // Don't fail if label already exists or creation fails
    }
  }
  
  /**
   * Ensure edge label exists, create if it doesn't
   */
  def ensureEdgeLabel(label: String): Try[Unit] = {
    Try {
      graph.foreach { g =>
        val mgmt = g.openManagement()
        if (!mgmt.containsEdgeLabel(label)) {
          mgmt.makeEdgeLabel(label).make()
          mgmt.commit()
          logger.info(s"Created edge label: $label")
        } else {
          mgmt.rollback()
        }
      }
    } match {
      case Success(_) => Success(())
      case Failure(e) =>
        logger.warn(s"Failed to ensure edge label $label exists", e)
        Success(()) // Don't fail if label already exists or creation fails
    }
  }
  
  /**
   * Get all vertex labels from the schema
   */
  def getVertexLabels(): List[String] = {
    graph.map { g =>
      val mgmt = g.openManagement()
      try {
        val labels = mgmt.getVertexLabels.asScala.map(_.name()).toList
        logger.info(s"Found ${labels.size} vertex labels: ${labels.mkString(", ")}")
        labels
      } finally {
        mgmt.rollback()
      }
    }.getOrElse(List.empty)
  }
  
  /**
   * Get all edge labels from the schema
   */
  def getEdgeLabels(): List[String] = {
    graph.map { g =>
      val mgmt = g.openManagement()
      try {
        // Use getRelationTypes to get all edge labels
        val labels = mgmt.getRelationTypes(classOf[EdgeLabel]).asScala.map(_.name()).toList
        logger.info(s"Found ${labels.size} edge labels: ${labels.mkString(", ")}")
        labels
      } finally {
        mgmt.rollback()
      }
    }.getOrElse(List.empty)
  }

  /**
   * Clear all data from the graph (delete all vertices and edges)
   * WARNING: This is a destructive operation!
   * 
   * Note: This operation may generate warnings from JanusGraph's Reflections library
   * about missing optional Hadoop classes. These warnings are harmless and can be ignored.
   */
  def clearAllData(): Try[Unit] = {
    Try {
      graph.foreach { g =>
        val traversal = g.traversal()
        logger.info("Clearing all graph data - this will delete all vertices and edges")
        
        try {
          // Delete all edges first, then vertices
          // Note: This may generate Reflections warnings about optional Hadoop classes
          // These are harmless and can be safely ignored
          traversal.E().drop().iterate()
          traversal.V().drop().iterate()
          
          commit()
          logger.info("All graph data cleared successfully")
        } catch {
          case e: Exception =>
            logger.error("Error during data deletion", e)
            throw e
        }
      }
    } match {
      case Success(_) => Success(())
      case Failure(e) =>
        logger.error("Failed to clear graph data", e)
        Failure(e)
    }
  }
}

