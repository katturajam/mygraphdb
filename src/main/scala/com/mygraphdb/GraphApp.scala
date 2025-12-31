package com.mygraphdb

import org.slf4j.LoggerFactory

import scala.jdk.CollectionConverters._

/**
 * Main application demonstrating graph database operations
 */
object GraphApp {
  private val logger = LoggerFactory.getLogger(GraphApp.getClass)
  
  def main(args: Array[String]): Unit = {
    logger.info("Starting Graph Database Application")
    
    // Initialize graph database
    val graphDb = new GraphDatabase("src/main/resources/janusgraph-cassandra.properties")
    
    try {
      // Initialize connection
      graphDb.initialize() match {
        case scala.util.Success(_) =>
          logger.info("Graph database initialized successfully")
          
          // Create schema
          graphDb.createSchema()
          
          // Example: Create a social network graph
          createSocialNetworkExample(graphDb)
          
          // Example: Query the graph
          queryExamples(graphDb)
          
        case scala.util.Failure(e) =>
          logger.error("Failed to initialize graph database", e)
          System.exit(1)
      }
    } finally {
      graphDb.close()
    }
  }
  
  /**
   * Create a simple social network example
   */
  def createSocialNetworkExample(graphDb: GraphDatabase): Unit = {
    logger.info("Creating social network example...")
    
    // Create person vertices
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
    
    // Create knows relationships
    graphDb.createEdge(alice, "knows", bob, Map("since" -> "2020"))
    graphDb.createEdge(alice, "knows", charlie, Map("since" -> "2018"))
    graphDb.createEdge(bob, "knows", diana, Map("since" -> "2021"))
    graphDb.createEdge(charlie, "knows", diana, Map("since" -> "2019"))
    
    // Create works_at relationships
    val company = graphDb.createVertex("company", Map(
      "name" -> "TechCorp",
      "industry" -> "Technology"
    ))
    
    graphDb.createEdge(alice, "works_at", company, Map("role" -> "Engineer", "since" -> "2020"))
    graphDb.createEdge(bob, "works_at", company, Map("role" -> "Manager", "since" -> "2021"))
    
    // Commit all changes
    graphDb.commit()
    
    logger.info("Social network example created successfully")
  }
  
  /**
   * Demonstrate various query operations
   */
  def queryExamples(graphDb: GraphDatabase): Unit = {
    logger.info("Running query examples...")
    
    // Find all persons
    val allPersons = graphDb.getAllVertices("person")
    logger.info(s"Total persons in graph: ${allPersons.size}")
    allPersons.foreach(v => {
      val name = v.property("name").orElse("Unknown")
      val age = v.property("age").orElse("Unknown")
      logger.info(s"  Person: $name, Age: $age")
    })
    
    // Find persons in New York
    val nyPersons = graphDb.findVertices("person", "city", "New York")
    logger.info(s"Persons in New York: ${nyPersons.size}")
    nyPersons.foreach(v => {
      logger.info(s"  ${v.property("name").orElse("Unknown")}")
    })
    
    // Find Alice and her connections
    val aliceList = graphDb.findVertices("person", "name", "Alice")
    if (aliceList.nonEmpty) {
      val alice = aliceList.head
      val aliceNeighbors = graphDb.getNeighbors(alice)
      logger.info(s"Alice knows ${aliceNeighbors.size} people:")
      aliceNeighbors.foreach(v => {
        logger.info(s"  ${v.property("name").orElse("Unknown")}")
      })
    }
    
    // Find all companies
    val companies = graphDb.getAllVertices("company")
    logger.info(s"Total companies: ${companies.size}")
    companies.foreach(v => {
      logger.info(s"  Company: ${v.property("name").orElse("Unknown")}")
    })
    
    // Advanced query: Find people who work at companies
    val g = graphDb.getTraversalSource
    val employees = g.V()
      .hasLabel("person")
      .out("works_at")
      .hasLabel("company")
      .in("works_at")
      .hasLabel("person")
      .values("name")
      .toList()
      .asScala
      .toList
    
    logger.info(s"People who work at companies: ${employees.size}")
    employees.foreach(name => logger.info(s"  $name"))
  }
}

