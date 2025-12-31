name := "MyGraphDB"

version := "1.0.0"

scalaVersion := "2.13.12"

val akkaVersion = "2.8.5"
val akkaHttpVersion = "10.5.3"
val janusGraphVersion = "1.1.0"
val tinkerPopVersion = "3.7.3"
val cassandraDriverVersion = "4.17.0"

libraryDependencies ++= Seq(
  "org.janusgraph" % "janusgraph-core" % janusGraphVersion,
  "org.janusgraph" % "janusgraph-cql" % janusGraphVersion,
  "org.apache.tinkerpop" % "gremlin-core" % tinkerPopVersion,
  "org.apache.tinkerpop" % "gremlin-driver" % tinkerPopVersion,
  "com.datastax.oss" % "java-driver-core" % cassandraDriverVersion,
  "com.typesafe.akka" %% "akka-actor-typed" % akkaVersion,
  "com.typesafe.akka" %% "akka-stream" % akkaVersion,
  "com.typesafe.akka" %% "akka-http" % akkaHttpVersion,
  "com.typesafe.akka" %% "akka-http-spray-json" % akkaHttpVersion,
  "org.slf4j" % "slf4j-api" % "1.7.36",
  "ch.qos.logback" % "logback-classic" % "1.2.13",
  "org.scalatest" %% "scalatest" % "3.2.17" % Test,
  "com.typesafe.akka" %% "akka-http-testkit" % akkaHttpVersion % Test
)

resolvers ++= Seq(
  "Sonatype Releases" at "https://oss.sonatype.org/content/repositories/releases/",
  "Sonatype Snapshots" at "https://oss.sonatype.org/content/repositories/snapshots/"
)

scalacOptions ++= Seq(
  "-deprecation",
  "-feature",
  "-unchecked",
  "-Xlint"
)

// Assembly plugin configuration
assembly / assemblyJarName := s"${name.value}-${version.value}.jar"
assembly / mainClass := Some("com.mygraphdb.api.GraphServer")
assembly / assemblyMergeStrategy := {
  case PathList("META-INF", xs @ _*) => MergeStrategy.discard
  case PathList("reference.conf") => MergeStrategy.concat
  case x => MergeStrategy.first
}

