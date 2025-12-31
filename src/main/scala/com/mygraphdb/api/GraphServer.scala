package com.mygraphdb.api

import akka.actor.typed.ActorSystem
import akka.actor.typed.scaladsl.Behaviors
import akka.http.scaladsl.Http
import akka.http.scaladsl.server.Directives._
import com.mygraphdb.GraphDatabase
import org.slf4j.LoggerFactory

import scala.concurrent.ExecutionContextExecutor
import scala.util.{Failure, Success}
import java.util.concurrent.CountDownLatch

/**
 * Main HTTP Server for Graph Database API
 */
object GraphServer {
  private val logger = LoggerFactory.getLogger(GraphServer.getClass)
  
  def main(args: Array[String]): Unit = {
    implicit val system: ActorSystem[Nothing] = ActorSystem(Behaviors.empty, "GraphServer")
    implicit val executionContext: ExecutionContextExecutor = system.executionContext
    
    // Initialize graph database
    // Support environment variables for Docker
    val cassandraHost = sys.env.getOrElse("CASSANDRA_HOST", "127.0.0.1")
    val configPath = args.headOption.getOrElse("src/main/resources/janusgraph-cassandra-simple.properties")
    val graphDb = new GraphDatabase(configPath, Some(cassandraHost))
    
    graphDb.initialize() match {
      case scala.util.Success(_) =>
        logger.info("Graph database initialized successfully")
        
        // Create schema
        graphDb.createSchema()
        
        // Create API service
        val apiService = new GraphApiService(graphDb)
        
        // Serve static files from frontend directory
        val staticRoute = pathPrefix("") {
          getFromDirectory("frontend/build")
        }
        
        // Combine routes
        val routes = apiService.routes ~ staticRoute
        
        // Start server
        val host = "0.0.0.0"
        val port = 8080
        
        val bindingFuture = Http().newServerAt(host, port).bind(routes)
        
        logger.info(s"Server online at http://$host:$port/")
        logger.info("Server is running. Press Ctrl+C to stop...")
        
        // Latch to keep the main thread alive
        val shutdownLatch = new CountDownLatch(1)
        var serverBinding: Option[Http.ServerBinding] = None
        
        bindingFuture.onComplete {
          case Success(binding) =>
            serverBinding = Some(binding)
            logger.info(s"Server bound to ${binding.localAddress}")
          case Failure(e) =>
            logger.error("Failed to bind server", e)
            system.terminate()
            shutdownLatch.countDown()
        }
        
        // Register shutdown hook for graceful shutdown (works in Docker with SIGTERM)
        Runtime.getRuntime.addShutdownHook(new Thread {
          override def run(): Unit = {
            logger.info("Shutdown signal received, stopping server...")
            serverBinding.foreach { binding =>
              import scala.concurrent.Await
              import scala.concurrent.duration._
              try {
                Await.result(binding.unbind(), 10.seconds)
                logger.info("HTTP server unbound")
              } catch {
                case e: Exception =>
                  logger.warn("Error during unbind", e)
              }
            }
            graphDb.close()
            system.terminate()
            logger.info("Server stopped gracefully")
            shutdownLatch.countDown()
          }
        })
        
        // Wait for shutdown signal (blocks until shutdown hook is called)
        shutdownLatch.await()
          
      case scala.util.Failure(e) =>
        logger.error("Failed to initialize graph database", e)
        system.terminate()
        System.exit(1)
    }
  }
}

