FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN mvn -B clean package
FROM eclipse-temurin:21-jre-alpine
RUN adduser -D upself
COPY --from=build /src/target/core-java-1.0.0.jar /app/core.jar
USER upself
EXPOSE 8081
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8081/api/v1/core/health || exit 1
ENTRYPOINT ["java","-Duser.timezone=UTC","-jar","/app/core.jar"]
