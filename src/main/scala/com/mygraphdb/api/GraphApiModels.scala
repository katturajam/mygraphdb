package com.mygraphdb.api

import spray.json.{DefaultJsonProtocol, JsValue, JsObject, JsArray, JsString, JsNumber, JsBoolean, JsNull, JsFalse, JsTrue, RootJsonFormat}

object GraphApiModels extends DefaultJsonProtocol {
  
  case class VertexData(id: String, label: String, properties: Map[String, Any])
  case class EdgeData(id: String, label: String, source: String, target: String, properties: Map[String, Any])
  case class GraphData(nodes: List[VertexData], edges: List[EdgeData])
  
  case class CreateVertexRequest(label: String, properties: Map[String, Any])
  case class CreateEdgeRequest(fromId: String, label: String, toId: String, properties: Map[String, Any])
  case class QueryRequest(label: Option[String], propertyKey: Option[String], propertyValue: Option[Any])
  
  case class ApiResponse(success: Boolean, message: String, data: Option[JsValue] = None)
  
  implicit val apiResponseFormat: RootJsonFormat[ApiResponse] = new RootJsonFormat[ApiResponse] {
    def write(obj: ApiResponse): JsObject = {
      val fields = Seq(
        "success" -> JsBoolean(obj.success),
        "message" -> JsString(obj.message)
      )
      val withData = obj.data match {
        case Some(d) => fields :+ ("data" -> d)
        case None => fields
      }
      JsObject(withData: _*)
    }
    
    def read(json: JsValue): ApiResponse = {
      val obj = json.asJsObject
      ApiResponse(
        success = obj.fields("success").convertTo[Boolean],
        message = obj.fields("message").convertTo[String],
        data = obj.fields.get("data")
      )
    }
  }
  
  implicit object AnyJsonFormat extends spray.json.JsonFormat[Any] {
    def write(x: Any): JsValue = x match {
      case n: Number => JsNumber(n.doubleValue())
      case s: String => JsString(s)
      case b: Boolean => JsBoolean(b)
      case m: Map[_, _] => JsObject(m.asInstanceOf[Map[String, Any]].view.mapValues(write).toMap)
      case l: List[_] => JsArray(l.map(write).toVector)
      case null => JsNull
      case _ => JsString(x.toString)
    }
    
    def read(value: JsValue): Any = value match {
      case JsNumber(n) => n.toDouble
      case JsString(s) => s
      case JsBoolean(b) => b
      case JsFalse => false
      case JsTrue => true
      case JsObject(m) => m.view.mapValues(read).toMap
      case JsArray(v) => v.map(read).toList
      case JsNull => null
    }
  }
  
  implicit val vertexDataFormat: RootJsonFormat[VertexData] = jsonFormat3(VertexData)
  implicit val edgeDataFormat: RootJsonFormat[EdgeData] = jsonFormat5(EdgeData)
  implicit val graphDataFormat: RootJsonFormat[GraphData] = jsonFormat2(GraphData)
  implicit val createVertexRequestFormat: RootJsonFormat[CreateVertexRequest] = jsonFormat2(CreateVertexRequest)
  implicit val createEdgeRequestFormat: RootJsonFormat[CreateEdgeRequest] = jsonFormat4(CreateEdgeRequest)
  implicit val queryRequestFormat: RootJsonFormat[QueryRequest] = jsonFormat3(QueryRequest)
}

