# Escrito, mas ainda não testado em um servidor.
FROM node:24-alpine AS estilo
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY src ./src
RUN npm run css

FROM node:24-alpine AS site
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts
COPY web ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS compila
WORKDIR /app
COPY src ./src
COPY --from=estilo /app/src/Plataforma.Web/wwwroot/app.css ./src/Plataforma.Web/wwwroot/app.css
RUN dotnet publish src/Plataforma.Web -c Release -o /saida

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=compila /saida .
COPY --from=site /app/dist ./site
ENV ASPNETCORE_ENVIRONMENT=Production ASPNETCORE_HTTP_PORTS=10000 Site__Pasta=/app/site
EXPOSE 10000
USER $APP_UID
ENTRYPOINT ["dotnet", "Plataforma.Web.dll"]
