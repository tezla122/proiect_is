# Stage 1: Build React frontend into Spring static resources
FROM node:20-alpine AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./frontend/
WORKDIR /build/frontend
RUN npm ci
COPY frontend/ ./
# Vite outDir is ../src/main/resources/static
RUN mkdir -p /build/src/main/resources/static \
    && npm run build

# Stage 2: Build Spring Boot JAR
FROM maven:3.9-eclipse-temurin-17 AS backend-build
WORKDIR /app
COPY pom.xml .
COPY mvnw mvnw.cmd ./
COPY .mvn .mvn
RUN mvn -q -B dependency:go-offline || true
COPY src ./src
COPY --from=frontend-build /build/src/main/resources/static ./src/main/resources/static
RUN mvn -q -B -DskipTests package

# Stage 3: Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=backend-build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
