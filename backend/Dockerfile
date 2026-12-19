# Bygg-steg
# Java 27 pa Eclipse Temurin. Bygget gick 2026-09-22--10-05 pa Liberica eftersom Temurin
# saknade 27-avbildningar; eclipse-temurin:27-jdk/-jre/-jre-alpine finns nu (kontrollerat 2026-10-05).
# Maven kommer fortfarande fran wrappern i repot: maven:3.9-eclipse-temurin-27 finns inte an,
# och wrappern hamtar Maven sjalv med wget, curl ELLER bara java.
FROM eclipse-temurin:27-jdk AS build
WORKDIR /app
COPY pom.xml .
COPY .mvn ./.mvn
COPY mvnw .
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B
COPY src ./src
RUN ./mvnw clean package -DskipTests
# Packar upp jar-filen (app.jar + lib/): startcachen nedan kraver den formen
RUN cp target/minipristaget-backend-1.0.0.jar /tmp/app.jar && java -Djarmode=tools -jar /tmp/app.jar extract --destination /ut

# Kör-steg
FROM eclipse-temurin:27-jre
WORKDIR /app
COPY --from=build /ut/lib ./lib
COPY --from=build /ut/app.jar app.jar
# Javas startcache (JEP 514, 2026-12-19): appen startas en gang har i bygget och det JVM:en
# laddat och lankat sparas i app.aot. Uppvaknandet pa 0,1 karna: 68 s -> 19 s, uppmatt lokalt.
# Korningen avslutas innan servern oppnar. JVM-flaggorna maste
# vara desamma har och i startraden, annars kastas cachen (appen startar anda, men langsamt).
RUN java -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:AOTCacheOutput=app.aot \
      -Dspring.context.exit=onRefresh -jar app.jar && test -s app.aot
EXPOSE 3000
ENTRYPOINT ["java", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-XX:AOTCache=app.aot", "-jar", "app.jar"]
